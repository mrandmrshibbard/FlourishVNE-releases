import type { VNProject } from '../types/project';
import type { ReferenceReadinessIssue } from './referenceReadiness';
import { eventVariableDefinitions } from './eventExecution';
import { fieldValue, typedValue } from './runtimeRules';
import { winPolicy } from '../components/live-preview/runtime/screenWins';
import { runsInParallel, neverEndsInParallel } from '../components/live-preview/runtime/parallelExecution';

export function logicReadiness(project: VNProject): ReferenceReadinessIssue[] {
    const issues: ReferenceReadinessIssue[] = [], definitions = eventVariableDefinitions(project);
    const add = (path: (string | number)[], message: string, severity: 'error' | 'warning' = 'error') => issues.push({ severity, message, referencePath: path, location: path.map(String).join(' → ') });
    function walk(node: any, path: (string | number)[], depth = 0) {
        if (!node || typeof node !== 'object' || depth > 80) return;
        if (Array.isArray(node) && /actions$/i.test(String(path.at(-1)))) {
            const navigation = new Set(['JumpToScene','JumpToLabel','GoToScreen','ReturnToGame','ReturnToPreviousScreen','StartNewGame','QuitToTitle','DeleteSave','LoadGame','CloseScreen','ToggleScreen']);
            if (node.slice(0,-1).some(a => navigation.has(a?.type))) add(path, 'Place navigation, closing, loading and confirmation actions last. Move actions that must happen before leaving above them.');
        }
        if (node.type === 'Choice') {
            const options = Object.values(node.options ?? {}) as any[];
            const needsRecovery = !options.length || options.every(o => !!o.conditions?.length);
            const recovery = node.emptyChoice;
            if (needsRecovery && (!recovery || !['continue', 'option'].includes(recovery.type))) add(path, 'Every choice option could be hidden. Configure “When no options are available” with an authored recovery.');
            if (recovery?.type === 'option' && !recovery.option?.text?.trim()) add(path, 'The fallback choice needs player-facing text.');
            if (recovery?.option?.conditions?.length) add(path, 'A fallback option must remain available. Remove its conditions.');
        }
        if (node.type === 'TextInput' && definitions[node.variableId]?.type !== 'string') add(path, 'Text Input needs a Text variable. Choose a compatible destination; existing data has not been converted.');
        if (node.type === 'SettingsSlider' && node.variableId) {
            const def = definitions[node.variableId], min = node.minValue ?? 0, max = node.maxValue ?? 100;
            if (def?.type !== 'number') add(path, 'A variable slider needs a Number variable.');
            if (!Number.isFinite(min) || !Number.isFinite(max) || min >= max || node.valueStep !== undefined && (!Number.isFinite(node.valueStep) || node.valueStep <= 0)) add(path, 'The slider needs an increasing finite range and a positive value increment.');
            if (def && (Number(def.defaultValue) < min || Number(def.defaultValue) > max || (def.min ?? -Infinity) < min || (def.max ?? Infinity) > max)) add(path, 'This variable can leave the slider range. Align the variable bounds and slider range so its thumb can represent the actual value.', 'warning');
        }
        if (node.type === 'Dropdown') {
            const def = definitions[node.variableId], seen = new Set<string>();
            for (const option of node.options ?? []) {
                const value = def && typedValue(option.value, def.type), key = String(value);
                if (value === undefined) add(path, 'Dropdown option values must match their destination variable type.');
                if (seen.has(key)) add(path, 'Dropdown option values must be distinct after type conversion.');
                seen.add(key);
            }
        }
        if (node.type === 'SetVariable' && ['random', 'addRandom', 'subtractRandom'].includes(node.operator)) {
            const def = definitions[node.variableId], min = node.randomMin ?? (node.operator === 'random' ? def?.min ?? 0 : 0), max = node.randomMax ?? (node.operator === 'random' ? def?.max ?? 100 : 100);
            if (!Number.isFinite(min) || !Number.isFinite(max) || min > max || node.randomMode !== 'continuous' && (!Number.isInteger(min) || !Number.isInteger(max))) add(path, 'The random range needs ordered finite endpoints. Choose Decimals for fractional endpoints.', 'error');
        }
        if (node.type === 'CallCommonEvent') {
            const event = project.commonEvents?.[node.commonEventId];
            for (const p of event?.parameters ?? []) {
                const source = node.argumentVariables?.[p.id], other = source !== undefined ? definitions[source] : undefined;
                if (source !== undefined ? !other || other.type !== p.type : typedValue(node.arguments?.[p.id] ?? p.defaultValue, p.type) === undefined) add(path, `Event input “${p.name}” needs a ${p.type} value or compatible variable.`);
            }
        }
        if (node.winCondition && !node.winCondition.repeat && winPolicy(node.winCondition) === 'legacy') add([...path,'winCondition'], 'This screen retains legacy win repetition and can run rewards again on unrelated updates. Choose a repetition policy explicitly.', 'warning');
        if (node.operator && typeof node.variableId === 'string' && !node.type && !node.group) {
            const def = definitions[node.variableId];
            const operators: Record<string, string[]> = { number: ['==','!=','>','<','>=','<=','inBand','atLeastBand','belowBand'], boolean: ['==','!=','is true','is false'], string: ['==','!=','contains','startsWith'] };
            const other = node.compareVariableId !== undefined ? definitions[node.compareVariableId] : undefined;
            if (!def || node.compareVariableId !== undefined && !other) add(path, 'This condition has an incomplete or missing variable selection.');
            else if (!operators[def.type]?.includes(node.operator) || other && other.type !== def.type
                || !other && !['is true','is false','inBand','atLeastBand','belowBand'].includes(node.operator) && fieldValue(node.value, def.type) === undefined) {
                add(path, 'This comparison does not match the variable type. Review it before changing logic rules.', 'error');
            }
        }
        if (node.group && false) add(path, 'Grouped conditions require Consistent rules in Settings.');
        for (const [key, child] of Object.entries(node)) {
            if (['scripts','plugins','extensions','code','source','imageUrl','videoUrl','audioUrl'].includes(key)) continue;
            if (child && typeof child === 'object') walk(child, [...path, Array.isArray(node) ? Number(key) : key], depth + 1);
        }
    }
    walk(project, []);
    for (const root of ['scenes', 'commonEvents'] as const) for (const [id, owner] of Object.entries(project[root] ?? {})) {
        const labels = new Set<string>();
        for (const [i, command] of (Object.values(owner.commands ?? {}) as import('../features/scene/types').VNCommand[]).entries()) if (command.type === 'Label') {
            const name = command.labelId;
            if (labels.has(name)) add([root, id, 'commands', i], `The label “${name}” occurs more than once here. Give each destination a distinct name.`);
            labels.add(name);
        }
    }
    const parameterIds = new Set(Object.keys(project.variables));
    for (const [id, event] of Object.entries(project.commonEvents ?? {})) {
        if (event.conditionVariableId && project.variables[event.conditionVariableId]?.type !== 'boolean') add(['commonEvents',id,'conditionVariableId'], 'An event activation condition needs a Boolean variable.', 'error');
        const names = new Set<string>();
        for (const [i, p] of (event.parameters ?? []).entries()) {
            if (!p.name.trim() || typedValue(p.defaultValue, p.type) === undefined) add(['commonEvents', id, 'parameters', i], 'An event input needs a name and a default matching its type.');
            if (parameterIds.has(p.id)) add(['commonEvents', id, 'parameters', i], 'This event input shares an identity with another input or variable. Duplicate the event through the editor or repair the imported identities before building.');
            if (names.has(p.name)) add(['commonEvents', id, 'parameters', i], 'Event input names must be distinct within this event.');
            parameterIds.add(p.id); names.add(p.name);
        }
        if (event.trigger === 'parallel') {
            const visited = new Set<string>();
            const inspect = (eventId: string) => {
                if (visited.has(eventId)) return; visited.add(eventId);
                for (const [i, c] of Object.values(project.commonEvents?.[eventId]?.commands ?? {}).entries()) {
                    if (!runsInParallel(c.type)) add(['commonEvents', eventId, 'commands', i], `Parallel event “${event.name}” skips this command: Parallel events only run background commands.`);
                    if (neverEndsInParallel(c)) add(['commonEvents', eventId, 'commands', i], 'Parallel events cannot wait for story input. Use time, items, conditions, or a called event.');
                    if (c.type === 'CallCommonEvent') inspect(c.commonEventId);
                }
            };
            inspect(id);
        }
    }
    return issues;
}
