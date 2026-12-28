import { VNID } from '../types';
import { VNProject } from '../types/project';
import { VNCondition, VNUIAction, UIActionType, RESET_ALL_VARIABLES } from '../types/shared';
import { CommandType, VNCommand } from '../features/scene/types';
import { VNVariable } from '../features/variables/types';
import { sortedBands, isBandOperator, bandById } from '../features/variables/bands';
import { describeSetVariable, variableLabel } from './variableLanguage';
import { startOfText } from '../features/dialogue-effects/model';

function asList<T>(v: unknown): T[] {
    if (Array.isArray(v)) return v as T[];
    if (v && typeof v === 'object') return Object.values(v as Record<string, T>);
    return [];
}

export type UsageKind =
    | 'reference'
    | 'set'
    | 'check'
    | 'show'
    | 'ask';

export interface UsageLocation {
    area: 'scene' | 'screen' | 'commonEvent' | 'map' | 'miniGame' | 'systems' | 'phone' | 'gallery' | 'script' | 'project' | 'character';
    sceneId?: VNID;
    commandIndex?: number;
    screenId?: VNID;
    elementId?: VNID;
    commonEventId?: VNID;
    mapId?: VNID;
    miniGameId?: VNID;
    itemId?: VNID;
    statId?: VNID;
    characterId?: VNID;
}

export interface VariableUsage {
    variableId: VNID;
    kind: UsageKind;
    direction?: 'up' | 'down' | 'set';
    what: string;
    where: string;
    location: UsageLocation;
    canJump: boolean;
    condition?: VNCondition;
}

export interface VariableHealth {
    neverChanged: boolean;
    neverUsed: boolean;
    orphan: boolean;
    impossible: string[];
}

export interface VariableUsageIndex {
    byVariable: Map<VNID, VariableUsage[]>;
    health: Map<VNID, VariableHealth>;
}

export interface UsageCounts { set: number; check: number; show: number; reference: number; up: number; down: number; total: number }

export function countUsages(usages: VariableUsage[]): UsageCounts {
    const c: UsageCounts = { set: 0, check: 0, show: 0, reference: 0, up: 0, down: 0, total: usages.length };
    for (const u of usages) {
        if (u.kind === 'set' || u.kind === 'ask') c.set++;
        else if (u.kind === 'check') c.check++;
        else if (u.kind === 'reference') c.reference++;
        else c.show++;
        if (u.direction === 'up') c.up++;
        if (u.direction === 'down') c.down++;
    }
    return c;
}


interface Ctx {
    project: VNProject;
    out: VariableUsage[];
    nameToId: Map<string, VNID>;
    seen: Set<string>;
}

const add = (ctx: Ctx, u: VariableUsage) => {
    if (!u.variableId) return;
    const key = `${u.variableId}|${u.kind}|${u.what}|${u.where}|${JSON.stringify(u.location)}`;
    if (ctx.seen.has(key)) return;
    ctx.seen.add(key);
    ctx.out.push(u);
};

function scanText(ctx: Ctx, text: unknown, where: string, location: UsageLocation): void {
    if (typeof text !== 'string' || !text.includes('{')) return;
    const seen = new Set<VNID>();
    for (const m of text.matchAll(/\{([^}]+)\}/g)) {
        const token = m[1].trim();
        const id = ctx.nameToId.get(token) ?? (ctx.project.variables[token] ? (token as VNID) : undefined);
        if (!id || seen.has(id)) continue;
        seen.add(id);
        add(ctx, {
            variableId: id, kind: 'show',
            what: `Its value is shown in the text: “${text.length > 48 ? startOfText(text, 47) + '…' : text}”`,
            where, location, canJump: canJump(location),
        });
    }
}

function scanConditions(ctx: Ctx, conditions: unknown, where: string, location: UsageLocation, what = 'Checked'): void {
    for (const c of asList<VNCondition>(conditions)) {
        if (!c?.variableId) continue;
        add(ctx, {
            variableId: c.variableId, kind: 'check',
            what: `${what}: ${describeOneCondition(ctx.project, c)}`,
            condition: { ...c },
            where, location, canJump: canJump(location),
        });
        if (c.compareVariableId) {
            add(ctx, {
                variableId: c.compareVariableId, kind: 'check',
                what: `Compared against: ${describeOneCondition(ctx.project, c)}`,
                where, location, canJump: canJump(location),
            });
        }
    }
}

function describeOneCondition(project: VNProject, c: VNCondition): string {
    const v = project.variables[c.variableId];
    const name = variableLabel(v);
    if (isBandOperator(c.operator)) {
        const band = bandById(v, c.value);
        const word = c.operator === 'inBand' ? 'is' : c.operator === 'atLeastBand' ? 'is at least' : 'is below';
        return `${name} ${word} ${band?.name ?? '…'}`;
    }
    if (c.compareVariableId !== undefined) {
        const other = project.variables[c.compareVariableId];
        return `${name} ${c.operator} ${other ? variableLabel(other) : 'a missing variable'}`;
    }
    if (typeof c.value === 'string' && c.value.startsWith('char-')) {
        const char = project.characters?.[c.value];
        return `${name} ${c.operator} ${char?.name ?? 'a missing character'}`;
    }
    return `${name} ${c.operator} ${c.value ?? ''}`.trim();
}

function scanSetVariableSources(ctx: Ctx, spec: any, where: string, location: UsageLocation): void {
    const target = variableLabel(ctx.project.variables[spec.variableId], 'a variable');
    const seen = new Set<string>();
    const addRead = (id: unknown) => {
        if (typeof id !== 'string' || !id || seen.has(id)) return;
        seen.add(id);
        add(ctx, {
            variableId: id as VNID, kind: 'check',
            what: `Its value is used to work out ${target}`,
            where, location, canJump: canJump(location),
        });
    };
    if (spec.valueSource === 'variable') addRead(spec.valueVariableId);
    if (spec.valueSource === 'calc' && spec.calc) {
        if (spec.calc.first?.source === 'variable') addRead(spec.calc.first.variableId);
        for (const step of (spec.calc.steps ?? [])) {
            if (step?.source === 'variable') addRead(step.variableId);
        }
    }
}

function scanActions(ctx: Ctx, actions: unknown, where: string, location: UsageLocation, ancestors = new Set<object>()): void {
    const list: VNUIAction[] = Array.isArray(actions)
        ? actions
        : (actions && typeof actions === 'object' && 'type' in (actions as object))
            ? [actions as VNUIAction]
            : asList<VNUIAction>(actions);
    for (const action of list) {
        if (!action || typeof action !== 'object' || ancestors.has(action)) continue;
        const nestedAncestors = new Set(ancestors);
        nestedAncestors.add(action);
        const a = action as any;

        scanConditions(ctx, a.conditions, where, location, 'Only when');

        switch (action.type) {
            case UIActionType.SetVariable: {
                if (!a.variableId) break;
                add(ctx, {
                    variableId: a.variableId, kind: 'set',
                    direction: operationDirection(a.operator),
                    what: describeSetVariable(ctx.project, a),
                    where, location, canJump: canJump(location),
                });
                scanSetVariableSources(ctx, a, where, location);
                break;
            }
            case UIActionType.ResetVariable: {
                if (!a.variableId) break;
                const targets = a.variableId === RESET_ALL_VARIABLES ? Object.keys(ctx.project.variables ?? {}) : [a.variableId];
                for (const id of targets) add(ctx, {
                    variableId: id, kind: 'set', direction: 'set',
                    what: `Put ${variableLabel(ctx.project.variables[id])} back to how it started${a.variableId === RESET_ALL_VARIABLES ? ' (Reset All)' : ''}`,
                    where, location, canJump: canJump(location),
                });
                break;
            }
            case UIActionType.CycleLayerAsset: {
                if (!a.variableId) break;
                add(ctx, {
                    variableId: a.variableId, kind: 'set', direction: 'set',
                    what: 'Changes which outfit/layer piece is worn',
                    where, location, canJump: canJump(location),
                });
                break;
            }
            case UIActionType.StartTimer: {
                if (a.variableId) {
                    add(ctx, {
                        variableId: a.variableId, kind: 'set', direction: 'set',
                        what: 'A timer counts into it',
                        where, location, canJump: canJump(location),
                    });
                }
                scanActions(ctx, a.onComplete, `${where} → when the timer finishes`, location, nestedAncestors);
                break;
            }
            case UIActionType.PlayVideo:
                scanActions(ctx, a.onEndActions, `${where} → when the video ends`, location, nestedAncestors);
                break;
            default:
                break;
        }
    }
}

function operationDirection(operator: unknown): VariableUsage['direction'] {
    return operator === 'add' || operator === 'addRandom' ? 'up'
        : operator === 'subtract' || operator === 'subtractRandom' ? 'down' : 'set';
}

function scanCommand(ctx: Ctx, command: VNCommand, where: string, location: UsageLocation): void {
    const c = command as any;

    scanConditions(ctx, c.conditions, where, location, 'Only runs when');
    scanConditions(ctx, c.liveConditions, where, location, 'Only shows while');

    switch (command.type) {
        case CommandType.SetVariable:
            if (c.variableId) {
                add(ctx, {
                    variableId: c.variableId, kind: 'set',
                    direction: operationDirection(c.operator),
                    what: describeSetVariable(ctx.project, c),
                    where, location, canJump: canJump(location),
                });
                scanSetVariableSources(ctx, c, where, location);
            }
            break;

        case CommandType.TextInput:
            if (c.variableId) {
                add(ctx, {
                    variableId: c.variableId, kind: 'ask',
                    what: 'The player types the value here',
                    where, location, canJump: canJump(location),
                });
            }
            scanText(ctx, c.prompt, where, location);
            scanText(ctx, c.placeholder, where, location);
            break;

        case CommandType.StartTimer:
            if (c.variableId) {
                add(ctx, {
                    variableId: c.variableId, kind: 'set', direction: 'set',
                    what: 'A timer counts into it',
                    where, location, canJump: canJump(location),
                });
            }
            scanActions(ctx, c.onComplete, `${where} → when the timer finishes`, location);
            break;


        case CommandType.Choice:
            for (const [i, opt] of asList<any>(c.options).entries()) {
                const optWhere = `${where} → option ${i + 1}`;
                scanText(ctx, opt.text, optWhere, location);
                scanConditions(ctx, opt.conditions, optWhere, location, 'Option only appears when');
                scanActions(ctx, opt.actions, optWhere, location);
            }
            break;

        case CommandType.Wait:
            scanConditions(ctx, c.waitConditions, where, location, 'Waits until');
            break;

        default:
            break;
    }

    scanActions(ctx, c.onClick, where, location);
    scanActions(ctx, c.actions, where, location);
    scanConditions(ctx, c.showConditions, where, location, 'Only shows when');
    scanActions(ctx, c.acceptActions, `${where} → if answered`, location);
    scanActions(ctx, c.declineActions, `${where} → if declined`, location);
    scanActions(ctx, c.timeoutActions, `${where} → if missed`, location);
    scanActions(ctx, c.tapActions, `${where} → if tapped`, location);
    scanActions(ctx, c.endActions, `${where} → at the end`, location);
    scanText(ctx, c.text, where, location);
    scanText(ctx, c.title, where, location);
    scanText(ctx, c.name, where, location);

    scanPhoneReplies(ctx, c.replies, where, location);
    scanPhoneConversation(ctx, c.conversation, where, location);
    for (const line of asList<any>(c.lines)) {
        scanText(ctx, line?.text, where, location);
        scanConditions(ctx, line?.conditions, where, location, 'Line only plays when');
        scanPhoneReplies(ctx, line?.replies, where, location);
    }
    for (const [i, opt] of asList<any>(c.choices).entries()) {
        const optWhere = `${where} → reply ${i + 1}`;
        scanText(ctx, opt?.text, optWhere, location);
        scanConditions(ctx, opt?.conditions, optWhere, location, 'Only appears when');
        scanActions(ctx, opt?.actions, optWhere, location);
    }
    for (const r of asList<any>(c.draggableImageElementRegions)) {
        scanConditions(ctx, r?.conditions, where, location, 'Only when');
        scanActions(ctx, r?.actions, where, location);
    }
    for (const e of asList<any>(c.entries)) {
        scanText(ctx, e?.label, where, location);
        scanText(ctx, e?.value, where, location);
    }

    for (const key of Object.keys(c)) {
        if (!key.endsWith('VariableId') || key === 'variableId' || key === 'valueVariableId') continue;
        const id = c[key];
        if (!id || typeof id !== 'string' || !ctx.project.variables[id]) continue;
        add(ctx, {
            variableId: id as VNID, kind: 'show',
            what: `Its value drives this effect (${humanizeFxField(key)})`,
            where, location, canJump: canJump(location),
        });
    }
}

function humanizeFxField(key: string): string {
    return key
        .replace(/VariableId$/, '')
        .replace(/([A-Z])/g, ' $1')
        .trim()
        .toLowerCase();
}

function scanPhoneReplies(ctx: Ctx, replies: unknown, where: string, location: UsageLocation, depth = 0): void {
    if (depth > 6) return;
    for (const r of asList<any>(replies)) {
        if (!r) continue;
        scanText(ctx, r.text, where, location);
        scanConditions(ctx, r.conditions, where, location, 'Reply only offered when');
        scanActions(ctx, r.actions, where, location);
        for (const f of asList<any>(r.followUps)) scanText(ctx, f?.text, where, location);
    }
}

function scanPhoneConversation(ctx: Ctx, conv: unknown, where: string, location: UsageLocation): void {
    if (!conv || typeof conv !== 'object') return;
    const c = conv as any;
    for (const line of asList<any>(c.lines)) {
        scanText(ctx, line?.text, where, location);
        scanConditions(ctx, line?.conditions, where, location, 'Line only plays when');
        scanPhoneReplies(ctx, line?.replies, where, location);
    }
    scanActions(ctx, c.endActions, `${where} → at the end`, location);
}

function scanElement(ctx: Ctx, el: any, screenName: string, screenId: VNID): void {
    if (!el) return;
    const location: UsageLocation = { area: 'screen', screenId, elementId: el.id };
    const where = `Screen “${screenName}” → ${el.name || el.type}`;

    scanConditions(ctx, el.conditions, where, location, 'Only shows when');
    scanConditions(ctx, el.disabledConditions, where, location, 'Greyed out when');
    for (const st of asList<any>(el.appearanceStates)) {
        scanConditions(ctx, st?.conditions, `${where} → look “${st?.name ?? ''}”`, location, 'Changes look when');
    }
    scanActions(ctx, el.actions, where, location);
    scanActions(ctx, el.action, where, location);
    scanActions(ctx, el.slotButtonActions, `${where} → item button`, location);

    if (el.variableId) {
        const bindingKind: UsageKind =
            el.type === 'Meter' ? 'show' :
            (el.type === 'TextInput' || el.type === 'Dropdown' || el.type === 'Checkbox' ||
             el.type === 'SettingsSlider' || el.type === 'SettingsToggle' || el.type === 'AssetCycler') ? 'ask' : 'show';
        add(ctx, {
            variableId: el.variableId, kind: bindingKind,
            what: bindingKind === 'show' ? 'Shown by this element' : 'The player sets it with this element',
            where, location, canJump: true,
        });
    }
    for (const cat of asList<any>(el.categories)) {
        if (cat?.variableId) {
            add(ctx, {
                variableId: cat.variableId, kind: 'ask',
                what: `The player picks “${cat.label || cat.name || 'an option'}” with this dress-up element`,
                where, location, canJump: true,
            });
        }
    }
    for (const meta of Object.values((el.optionMeta ?? {}) as Record<string, any>)) {
        scanConditions(ctx, (meta as any)?.conditions, `${where} → an option`, location, 'Option only available when');
    }
    for (const varId of Object.values((el.layerVariableMap ?? {}) as Record<string, string>)) {
        if (varId) {
            add(ctx, {
                variableId: varId as VNID, kind: 'show',
                what: 'Chooses which layer art this preview wears',
                where, location, canJump: true,
            });
        }
    }
    for (const ac of asList<any>(el.assetConditions)) {
        scanConditions(ctx, ac?.conditions, where, location, 'Uses this art when');
    }
    for (const id of asList<VNID>(el.filterVariableIds)) {
        if (id) add(ctx, { variableId: id, kind: 'check', what: 'Filters which options are offered', where, location, canJump: true });
    }
    if (el.filterVariableId) {
        add(ctx, { variableId: el.filterVariableId, kind: 'check', what: 'Filters which options are offered', where, location, canJump: true });
    }

    for (const key of ['text', 'label', 'placeholder', 'useButtonText', 'emptyText', 'lockedText', 'randomizeLabel', 'resetLabel']) {
        scanText(ctx, el[key], where, location);
    }
    for (const opt of asList<any>(el.options)) scanText(ctx, opt?.label, where, location);
}


function canJump(loc: UsageLocation): boolean {
    return loc.area === 'scene' || loc.area === 'screen' || loc.area === 'commonEvent'
        || loc.area === 'map' || loc.area === 'miniGame' || loc.area === 'systems' || loc.area === 'character';
}

export function buildVariableUsageIndex(project: VNProject): VariableUsageIndex {
    const ctx: Ctx = {
        project,
        out: [],
        nameToId: new Map(),
        seen: new Set(),
    };
    for (const v of Object.values(project.variables ?? {}) as VNVariable[]) {
        if (!ctx.nameToId.has(v.name)) ctx.nameToId.set(v.name, v.id);
    }

    for (const scene of Object.values(project.scenes ?? {}) as any[]) {
        const sceneWhere = `Scene “${scene.name}”`;
        scanConditions(ctx, scene.conditions, sceneWhere, { area: 'scene', sceneId: scene.id }, 'Scene only plays when');
        for (const [i, command] of asList<VNCommand>(scene.commands).entries()) {
            scanCommand(ctx, command, `${sceneWhere} → step ${i + 1}`, { area: 'scene', sceneId: scene.id, commandIndex: i });
        }
    }

    for (const ce of Object.values(project.commonEvents ?? {}) as any[]) {
        const where = `Common event “${ce.name}”`;
        if (ce.conditionVariableId) {
            add(ctx, {
                variableId: ce.conditionVariableId, kind: 'check',
                what: 'This common event only runs while it is on',
                where, location: { area: 'commonEvent', commonEventId: ce.id }, canJump: true,
            });
        }
        for (const [i, command] of asList<VNCommand>(ce.commands).entries()) {
            scanCommand(ctx, command, `${where} → step ${i + 1}`, { area: 'commonEvent', commonEventId: ce.id, commandIndex: i });
        }
    }

    for (const screen of Object.values(project.uiScreens ?? {}) as any[]) {
        const loc: UsageLocation = { area: 'screen', screenId: screen.id };
        const where = `Screen “${screen.name}”`;
        scanActions(ctx, screen.onCloseActions, `${where} → when closed`, loc);
        if (screen.winCondition) {
            if (screen.winCondition.variableId) {
                add(ctx, {
                    variableId: screen.winCondition.variableId, kind: 'check',
                    what: 'Decides when this screen is “won”',
                    where, location: loc, canJump: true,
                });
            }
            scanActions(ctx, screen.winCondition.actions, `${where} → on winning`, loc);
        }
        for (const el of Object.values((screen.elements ?? {}) as Record<string, any>)) {
            scanElement(ctx, el, screen.name, screen.id);
        }
    }

    for (const ch of Object.values(project.characters ?? {}) as any[]) {
        scanText(ctx, ch?.name, `Character “${ch?.name}”`, { area: 'character', characterId: ch?.id });
        for (const link of asList<any>(ch?.variables)) {
            if (!link?.variableId) continue;
            const sets = link.onPickValue !== undefined;
            add(ctx, {
                variableId: link.variableId,
                kind: sets ? 'set' : 'check',
                direction: sets ? 'set' : undefined,
                what: sets
                    ? `Set to ${String(link.onPickValue)} when the player picks ${ch?.name}`
                    : `Attached to ${ch?.name}`,
                where: `Character “${ch?.name}”`,
                location: { area: 'character', characterId: ch?.id },
                canJump: canJump({ area: 'character', characterId: ch?.id }),
            });
        }
    }
    for (const ch of Object.values(project.characters ?? {}) as any[]) {
        for (const anim of asList<any>(ch?.animations)) {
            if (!anim || typeof anim !== 'object') continue;
            const where = `Character “${ch?.name}” → Animation “${anim.name}”`, loc: UsageLocation = { area: 'character', characterId: ch?.id };
            scanConditions(ctx, anim.conditions, where, loc, 'Plays only when');
            scanActions(ctx, anim.clickActions, where, loc);
            for (const fx of asList<any>(anim.effects)) if (fx?.kind === 'variable' && fx.action) scanActions(ctx, [fx.action], where, loc);
        }
    }
    for (const contact of asList<any>((project as any).ui?.phoneContacts)) {
        scanText(ctx, contact?.displayName, 'Phone contact name', { area: 'phone' });
    }

    for (const map of Object.values(project.maps ?? {}) as any[]) {
        const loc: UsageLocation = { area: 'map', mapId: map.id };
        const where = `Map “${map.name}”`;
        scanText(ctx, map.confirmText, where, loc);
        for (const place of asList<any>(map.locations)) {
            const pWhere = `${where} → “${place?.label || 'a place'}”`;
            scanConditions(ctx, place?.conditions, pWhere, loc, 'Only unlocked when');
            scanActions(ctx, place?.actions, pWhere, loc);
            scanText(ctx, place?.label, pWhere, loc);
            scanText(ctx, place?.lockedLabel, pWhere, loc);
        }
    }

    for (const game of Object.values(project.miniGames ?? {}) as any[]) {
        const loc: UsageLocation = { area: 'miniGame', miniGameId: game.id };
        const where = `Mini game “${game.name}”`;
        const score = game.score ?? {};
        for (const [field, label] of [['hitsVariableId', 'hits'], ['missesVariableId', 'misses'], ['accuracyVariableId', 'how accurate the player was'], ['timeLeftVariableId', 'the seconds left on the clock'], ['stagesClearedVariableId', 'how many stages were cleared']] as const) {
            if (score[field]) {
                add(ctx, {
                    variableId: score[field], kind: 'set', direction: 'set',
                    what: `The score writes ${label} into it`,
                    where, location: loc, canJump: true,
                });
            }
        }
        for (const tier of asList<any>(score.tiers)) {
            scanActions(ctx, tier?.actions, `${where} → result “${tier?.name ?? ''}”`, loc);
            scanText(ctx, tier?.message, where, loc);
        }
        for (const [field, what] of [['timeLimitVariableId', 'Sets the time limit'], ['mistakeLimitVariableId', 'Sets how many mistakes are allowed'], ['difficultyVariableId', 'Picks Easy, Normal or Hard']] as const) {
            if (game[field]) add(ctx, { variableId: game[field], kind: 'reference', what, where, location: loc, canJump: true });
        }
        (game.stages ?? []).forEach((st: any, i: number) => {
            const sWhere = `${where} → stage ${i + 1}`;
            scanConditions(ctx, st?.conditions, sWhere, loc, 'Decides whether this stage plays');
            if (st?.resultVariableId) add(ctx, { variableId: st.resultVariableId, kind: 'set', direction: 'set', what: 'A dice roll writes its total into it', where: sWhere, location: loc, canJump: true });
            if (st?.codeVariableId) add(ctx, { variableId: st.codeVariableId, kind: 'reference', what: 'The code lock reads its code from it', where: sWhere, location: loc, canJump: true });
            scanActions(ctx, st?.clearActions, `${sWhere} → when cleared`, loc);
            for (const h of asList<any>(st?.hotspots)) scanActions(ctx, h?.foundActions, `${sWhere} → when “${h?.name ?? ''}” is found`, loc);
            asList<any>(st?.faces).forEach((f, fi) => scanActions(ctx, f?.matchActions, `${sWhere} → when pair ${fi + 1} is matched`, loc));
        });
        scanActions(ctx, game.winActions, `${where} → on winning`, loc);
        scanActions(ctx, game.failActions, `${where} → on failing`, loc);
        scanActions(ctx, game.skipActions, `${where} → if skipped`, loc);
        for (const key of ['title', 'instructions', 'introText']) scanText(ctx, game[key], where, loc);
    }

    for (const item of Object.values(project.items ?? {}) as any[]) {
        const loc: UsageLocation = { area: 'systems', itemId: item.id };
        const where = `Item “${item.name}”`;
        if (item.countVariableId) {
            add(ctx, {
                variableId: item.countVariableId, kind: 'reference',
                what: 'Counts how many of this item the player is carrying',
                where, location: loc, canJump: true,
            });
        }
        scanActions(ctx, item.useEffect, `${where} → when used`, loc);
        scanActions(ctx, item.slotButtonActions, `${where} → its button`, loc);
    }
    for (const col of Object.values((project as any).itemCollections ?? {}) as any[]) {
        const loc: UsageLocation = { area: 'systems' };
        const where = `Item list “${col.name}”`;
        if (col.currencyVariableId) {
            add(ctx, { variableId: col.currencyVariableId, kind: 'check', what: 'The money this shop spends', where, location: loc, canJump: true });
            add(ctx, { variableId: col.currencyVariableId, kind: 'set', direction: 'set', what: 'May change when this collection is used for buying or selling', where, location: loc, canJump: true });
        }
        for (const entry of asList<any>(col.entries)) {
            if (entry?.countVariableId) add(ctx, { variableId: entry.countVariableId, kind: 'reference', what: 'Stores stock for an item in this collection', where, location: loc, canJump: true });
        }
        if (col.restock?.watchVariableId) {
            add(ctx, { variableId: col.restock.watchVariableId, kind: 'check', what: 'Restocks the shop when this changes', where, location: loc, canJump: true });
        }
        scanConditions(ctx, col.restock?.condition, where, loc, 'Restocks when');
    }

    for (const stat of Object.values((project as any).stats ?? {}) as any[]) {
        for (const varId of Object.values((stat.variableIds ?? {}) as Record<string, string>)) {
            if (!varId) continue;
            add(ctx, {
                variableId: varId as VNID, kind: 'reference',
                what: `Tracks the “${stat.name}” stat`,
                where: `Stat “${stat.name}”`,
                location: { area: 'systems', statId: stat.id }, canJump: true,
            });
        }
    }

    for (const entry of asList<any>((project as any).cgGallery?.entries)) {
        if (entry?.unlockVariableId) {
            add(ctx, {
                variableId: entry.unlockVariableId, kind: 'check',
                what: `Unlocks the gallery picture “${entry.name || ''}”`,
                where: 'CG gallery',
                location: { area: 'gallery' }, canJump: false,
            });
        }
    }

    for (const song of asList<any>((project as any).musicGallery?.entries)) {
        if (song?.unlockVariableId) {
            add(ctx, {
                variableId: song.unlockVariableId, kind: 'check',
                what: `Unlocks the song “${song.name || ''}”`,
                where: 'Music gallery',
                location: { area: 'gallery' }, canJump: false,
            });
        }
    }

    const ui = (project as any).ui ?? {};
    const uiLoc: UsageLocation = { area: 'project' };
    for (const [field, what] of [['playerCharacterVarId', 'Holds the player’s chosen character'], ['playerCharacterNameVarId', 'Holds the player’s chosen name']] as const) {
        if (ui[field]) add(ctx, { variableId: ui[field], kind: 'set', direction: 'set', what, where: 'Player character setup', location: uiLoc, canJump: false });
    }
    for (const st of asList<any>(ui.dialogueReactiveStates)) {
        scanConditions(ctx, st?.conditions, 'Text box (reacts to the story)', uiLoc, 'Changes look when');
    }
    for (const st of asList<any>(ui.quickMenuReactiveStates)) {
        scanConditions(ctx, st?.conditions, 'Quick menu (reacts to the story)', uiLoc, 'Changes look when');
    }
    for (const b of asList<any>(ui.quickMenuCustomButtons)) {
        scanActions(ctx, b?.action, `Quick menu → “${b?.label ?? 'a button'}”`, uiLoc);
        scanActions(ctx, b?.actions, `Quick menu → “${b?.label ?? 'a button'}”`, uiLoc);
    }
    const phoneLoc: UsageLocation = { area: 'phone' };
    for (const b of asList<any>(ui.phoneButtons)) {
        scanConditions(ctx, b?.conditions, 'Phone → a button', phoneLoc, 'Only shows when');
        scanActions(ctx, b?.action, 'Phone → a button', phoneLoc);
    }
    for (const contact of asList<any>(ui.phoneContacts)) {
        const where = `Phone → contact “${contact?.name ?? ''}”`;
        scanConditions(ctx, contact?.conditions, where, phoneLoc, 'Only appears when');
        scanText(ctx, contact?.statusText, where, phoneLoc);
        scanActions(ctx, contact?.callAction, where, phoneLoc);
        scanPhoneConversation(ctx, contact?.callConversation, where, phoneLoc);
        for (const c of asList<any>(contact?.callConversations)) {
            scanConditions(ctx, c?.conditions, where, phoneLoc, 'This call happens when');
            scanPhoneConversation(ctx, c?.conversation, where, phoneLoc);
        }
        for (const c of asList<any>(contact?.textConversations)) {
            scanConditions(ctx, c?.conditions, where, phoneLoc, 'This chat happens when');
            scanPhoneConversation(ctx, c?.conversation, where, phoneLoc);
        }
    }
    for (const group of asList<any>(ui.phoneGroups)) {
        const where = `Phone → group chat “${group?.name ?? ''}”`;
        scanConditions(ctx, group?.conditions, where, phoneLoc, 'Only appears when');
        scanText(ctx, group?.name, where, phoneLoc);
        for (const c of asList<any>(group?.textConversations)) {
            scanConditions(ctx, c?.conditions, where, phoneLoc, 'This chat happens when');
            scanPhoneConversation(ctx, c?.conversation, where, phoneLoc);
        }
    }
    scanConditions(ctx, ui.saving?.when === 'conditions' ? ui.saving.conditions : undefined, 'Settings → Player Controls', { area: 'project' }, 'Players can save when');
    scanConditions(ctx, ui.goingBack?.when === 'conditions' ? ui.goingBack.conditions : undefined, 'Settings → Player Controls', { area: 'project' }, 'Players can go back when');
    for (const w of asList<any>(ui.phoneWallpapers)) scanConditions(ctx, w?.conditions, 'Phone → wallpapers', phoneLoc, 'Only offered when');
    for (const w of asList<any>(ui.phoneHomeWidgets)) {
        scanConditions(ctx, w?.conditions, 'Phone → home screen', phoneLoc, 'Only shows when');
        scanText(ctx, w?.text, 'Phone → home screen', phoneLoc);
    }
    scanConditions(ctx, ui.phoneMapTravelConditions, 'Phone → map travel', phoneLoc, 'Travel allowed when');

    const scriptNameToId = new Map((Object.entries(project.variables ?? {}) as [VNID, VNVariable][])
        .map(([id, variable]) => [variable.name.toLowerCase(), id]));
    for (const script of Object.values((project as any).scripts ?? {}) as any[]) {
        const code: string = script?.code ?? '';
        if (!code) continue;
        const loc: UsageLocation = { area: 'script' };
        const where = `Script “${script.name}”`;
        for (const m of code.matchAll(/(get|set)Variable\s*\(\s*['"]([^'"]+)['"]/g)) {
            const id = project.variables[m[2]] ? (m[2] as VNID) : scriptNameToId.get(m[2].toLowerCase());
            if (!id) continue;
            add(ctx, {
                variableId: id,
                kind: m[1] === 'set' ? 'set' : 'check',
                direction: m[1] === 'set' ? 'set' : undefined,
                what: m[1] === 'set' ? 'A literal script call may change it' : 'A literal script call may read it',
                where, location: loc, canJump: false,
            });
        }
    }

    const byVariable = new Map<VNID, VariableUsage[]>();
    for (const v of Object.keys(project.variables ?? {})) byVariable.set(v as VNID, []);
    for (const u of ctx.out) {
        if (!byVariable.has(u.variableId)) byVariable.set(u.variableId, []);
        byVariable.get(u.variableId)!.push(u);
    }

    const health = new Map<VNID, VariableHealth>();
    for (const [id, usages] of byVariable) {
        const variable = project.variables[id];
        const counts = countUsages(usages);
        health.set(id, {
            neverChanged: counts.set === 0,
            neverUsed: counts.check === 0 && counts.show === 0,
            orphan: counts.total === 0,
            impossible: variable ? findImpossibleConditions(project, variable, usages) : [],
        });
    }

    return { byVariable, health };
}

function findImpossibleConditions(project: VNProject, variable: VNVariable, usages: VariableUsage[]): string[] {
    if (variable.type !== 'number') return [];
    const { min, max } = variable;
    if (min === undefined && max === undefined && !variable.bands?.length) return [];

    const problems = new Set<string>();
    const name = variableLabel(variable);

    for (const band of sortedBands(variable)) {
        if (max !== undefined && band.min > max) {
            problems.add(`“${band.name}” starts at ${band.min}, above the configured maximum of ${max} for ${name}. Review the band and bounds.`);
        }
    }

    for (const u of usages) {
        if (u.kind !== 'check') continue;
        const clause = u.condition;
        if (!clause || clause.variableId !== variable.id || clause.compareVariableId !== undefined || typeof clause.value !== 'number' || !Number.isFinite(clause.value)) continue;
        const op = clause.operator;
        const n = clause.value;
        let dead = false;
        if (max !== undefined && (op === '>' && n >= max)) dead = true;
        if (max !== undefined && (op === '>=' && n > max)) dead = true;
        if (min !== undefined && (op === '<' && n <= min)) dead = true;
        if (min !== undefined && (op === '<=' && n < min)) dead = true;
        if (op === '==' && ((max !== undefined && n > max) || (min !== undefined && n < min))) dead = true;
        if (dead) {
            problems.add(`At ${u.where}, the check “${name} ${op} ${n}” cannot be true within its configured bounds (${min ?? '−∞'} to ${max ?? '∞'}). Other conditions may still allow this route.`);
        }
    }
    return [...problems];
}
