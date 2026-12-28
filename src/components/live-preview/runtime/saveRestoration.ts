import {validateSavedParticles} from '../../../features/particles/model';
import { validateSavedContinuations } from '../../../features/player-controls/savedContinuations';
import type { VNProject } from '../../../types/project';
import { validateInteractionSnapshot, validateActionLists, validRuntimeOwner } from '../../../features/player-controls/model';
import { normalizeVariableWrite } from '../../../utils/runtimeRules';
import { validateDialogueSave } from '../../../features/dialogue-actions/persistence';
import { groupedTextIssue, textEffectGroupsIssue } from '../../../features/dialogue-effects/groups';
import { dropClosedVisits, validateCharacterSave } from '../../../features/character-actions/persistence';
import { repairSwappedCharacters } from '../../../features/character-actions/characterSwap';
import { unpackLog } from './savedLog';
import { settledUiState } from './settledState';

export type SaveLoadPolicy = 'restore' | 'restart';
export const restoresRuntime = (_project?: Pick<VNProject, 'runtimeLifecycle'>) => true;

export function restoredVariables(saved: Record<string, any>, project: Pick<VNProject, 'variables' | 'runtimeLifecycle' | 'persistentLoadPolicy'>, permanent: Record<string, any>) {
    const usable = Object.values(project.variables).filter(v => v.defaultValue !== undefined && (!v.type || normalizeVariableWrite(v, v.defaultValue) !== undefined));
    const values = { ...Object.fromEntries(usable.map(v => [v.id, v.defaultValue])), ...Object.fromEntries(Object.entries(saved).filter(([, value]) => value !== undefined)) };
    if (project.persistentLoadPolicy === 'latest') for (const v of Object.values(project.variables)) if (v.scope === 'persistent' && Object.prototype.hasOwnProperty.call(permanent, v.id)) values[v.id] = permanent[v.id];
    return values;
}

export function validateRestoredVariables(values: Record<string, any>, project: VNProject): void {
    
    for (const [id, value] of Object.entries(values)) {
        const def = project.variables[id];
        if (def && normalizeVariableWrite(def, value) === undefined) throw Error(`This save's value for "${def.name}" no longer matches the project's variable definition. Your current game and saved slot have been kept.`);
    }
}

export function relinkSavedPosition<T extends { currentSceneId: string; currentCommands?: any[]; currentIndex: number; commandStack?: any[] }>(
    state: T, project: Pick<VNProject, 'scenes'> & { commonEvents?: Record<string, { commands?: any[] }> },
): T {
    const found = new Map<string, { list: any[]; at: number }>();
    const eventLists = new Set<any[]>();
    const add = (list: any[] | undefined) => list?.forEach((command, at) => { if (typeof command?.id === 'string' && !found.has(command.id)) found.set(command.id, { list, at }); });
    for (const scene of Object.values(project.scenes ?? {})) add(scene?.commands);
    for (const event of Object.values(project.commonEvents ?? {})) if (Array.isArray(event?.commands)) { add(event.commands); eventLists.add(event.commands); }
    const relink = (list: any[] | undefined, position: number, allowed: (current: any[]) => boolean) => {
        if (!Array.isArray(list)) return null;
        const here = found.get(list[position]?.id);
        if (here && allowed(here.list)) return { list: here.list, position: here.at };
        const before = position > 0 ? found.get(list[position - 1]?.id) : undefined;
        if (before && allowed(before.list)) return { list: before.list, position: before.at + 1 };
        return null;
    };
    const sceneList = (sceneId: string) => (current: any[]) => current === project.scenes[sceneId]?.commands;
    const inEvent = (current: any[]) => eventLists.has(current);
    const stack = (state.commandStack ?? []).map((frame: any, depth: number) => {
        const next = relink(frame?.commands, frame?.index, depth === 0 ? sceneList(frame.sceneId ?? state.currentSceneId) : inEvent);
        return next ? { ...frame, commands: next.list, index: next.position } : frame;
    });
    const running = state.currentCommands && relink(state.currentCommands, state.currentIndex, stack.length ? inEvent : sceneList(state.currentSceneId));
    return {
        ...state,
        ...(running ? { currentCommands: running.list, currentIndex: running.position } : {}),
        ...(state.commandStack ? { commandStack: stack } : {}),
    };
}

export function preparePlayerSave(value: unknown, project: Pick<VNProject, 'scenes'> & Partial<Pick<VNProject,'uiScreens' | 'characters'>>): any {
    const save = structuredClone(value) as any;
    const p = save?.playerStateData;
    if (!p || !project.scenes[p.currentSceneId] || !Number.isInteger(p.currentIndex) || p.currentIndex < 0
        || !p.variables || typeof p.variables !== 'object' || Array.isArray(p.variables)
        || !p.stageState || typeof p.stageState !== 'object') throw Error('This save cannot be loaded. Its scene or game state is missing. Your current game and saved slot have been kept.');
    const commands = p.currentCommands ?? project.scenes[p.currentSceneId].commands;
    if (!Array.isArray(commands) || p.currentIndex > commands.length || p.commandStack !== undefined && !Array.isArray(p.commandStack))
        throw Error('This save has an invalid story position. Your current game and saved slot have been kept.');
    const record = (v: any) => !!v && typeof v === 'object' && !Array.isArray(v);
    const invalid = () => { throw Error('This save contains invalid interaction state. Your current game and saved slot have been kept.'); };
    if (p.phone != null) {
        if (!record(p.phone)) invalid();
        for (const key of ['messages','pendingReplies','callHistory','answering']) if (p.phone[key] !== undefined && (!Array.isArray(p.phone[key]) || p.phone[key].some((entry: unknown) => !record(entry)))) invalid();
        if (p.phone.chatReplies !== undefined && (!record(p.phone.chatReplies) || Object.values(p.phone.chatReplies).some(list => !Array.isArray(list) || list.some(entry => !record(entry))))) invalid();
        if (p.phone.answering?.some((a: any) => typeof a.run !== 'string' || typeof a.chat !== 'string' || !Array.isArray(a.followUps) || a.followUps.some((f: unknown) => !record(f)))) invalid();
    }
    for (const frame of p.commandStack ?? []) if (!record(frame) || !Array.isArray(frame.commands) || !Number.isInteger(frame.index) || frame.index < 0 || frame.index > frame.commands.length) invalid();
    const runtime = save.runtime;
    if (runtime !== undefined && (!record(runtime) || runtime.version !== 1)) invalid();
    if (runtime?.historyPacked !== undefined) { runtime.history = unpackLog(runtime.historyPacked); delete runtime.historyPacked; }
    if (record(runtime?.uiState)) runtime.uiState = settledUiState(runtime.uiState);
    if (Array.isArray(runtime?.history)) for (const line of runtime.history) if (record(line?.runtimeSnapshot?.uiState)) line.runtimeSnapshot.uiState = settledUiState(line.runtimeSnapshot.uiState);
    if (runtime?.history !== undefined && !Array.isArray(runtime.history)) invalid();
    dropClosedVisits(runtime?.interactions, p.stageState);
    for (const line of runtime?.history ?? []) dropClosedVisits(line?.runtimeSnapshot?.interactions, line?.stageSnapshot);
    for (const dialogue of [runtime?.uiState?.dialogue, ...(runtime?.history ?? []).map((h:any)=>h?.runtimeSnapshot?.uiState?.dialogue)]) {
        if (!dialogue) continue;
        if (dialogue.textEffectGroups !== undefined && (typeof dialogue.text !== 'string' || groupedTextIssue(dialogue.text,dialogue.textEffectGroups))
            || dialogue.nameEffectSpans !== undefined && (!Array.isArray(dialogue.nameEffectSpans)
                || dialogue.nameEffectSpans.some((s:any)=>!record(s) || s.group !== undefined && textEffectGroupsIssue({version:1,groups:[s.group]})))) invalid();
    }
    if (runtime?.version === 1) {
        if (runtime.interactions !== undefined) validateInteractionSnapshot(runtime.interactions);
        for (const key of ['screens','timers','elementVisibility','uiState','savedInputs','presentation','waits']) if (runtime[key] !== undefined && !record(runtime[key])) invalid();
        for (const key of ['screenStack','hudStack','history']) if (runtime[key] !== undefined && !Array.isArray(runtime[key])) invalid();
        if (runtime.uiState?.choices != null && !Array.isArray(runtime.uiState.choices)) invalid();
        if (runtime.callRingRemaining !== undefined && (!Number.isFinite(runtime.callRingRemaining) || runtime.callRingRemaining < 0)) invalid();
        for (const state of Object.values(runtime.screens ?? {}) as any[]) {
            if (!record(state)) invalid();
            for (const [key, value] of Object.entries(state) as [string, any][]) {
                if (['elementPositions','placedElements','imageOverrides','persistentEffects'].includes(key) && !record(value)) invalid();
                if (key === 'elementPositions') for (const position of Object.values(value) as any[]) if (!record(position) || !Number.isFinite(position.x) || !Number.isFinite(position.y)) invalid();
                if (key.startsWith('timer:') && (!record(value) || !Number.isFinite(value.elapsedMs) || value.elapsedMs < 0 || typeof value.completed !== 'boolean')) invalid();
            }
        }
        for (const wait of Object.values(runtime.waits ?? {}) as any[]) if (!record(wait) || wait.remainingMs !== undefined && (!Number.isFinite(wait.remainingMs) || wait.remainingMs < 0)) invalid();
        for (const timer of Object.values(runtime.timers ?? {}) as any[]) if (!record(timer) || timer.actionOwner !== undefined && !validRuntimeOwner(timer.actionOwner) || !['countdown','stopwatch'].includes(timer.mode) || ![timer.value,timer.accMs,timer.intervalSec,timer.target,timer.resetTo].every(Number.isFinite) || timer.intervalSec <= 0 || timer.accMs < 0 || timer.onComplete !== undefined && !Array.isArray(timer.onComplete)) invalid();
        if (runtime.promptClocks && (!record(runtime.promptClocks) || !record(runtime.promptClocks.clocks))) invalid();
        for (const clock of Object.values(runtime.promptClocks?.clocks ?? {}) as any[]) if (!record(clock) || !Number.isFinite(clock.elapsedMs) || clock.elapsedMs < 0 || typeof clock.completed !== 'boolean') invalid();
        if (runtime.tweens && (!record(runtime.tweens) || !record(runtime.tweens.resting) || !Array.isArray(runtime.tweens.active))) invalid();
        for (const tween of runtime.tweens?.active ?? []) if (!record(tween) || !Number.isFinite(tween.duration) || tween.duration < 0 || !Number.isFinite(tween.elapsedMs) || tween.elapsedMs < 0 || typeof tween.targetId !== 'string' || !['character','image','text','button','screen','movie'].includes(tween.targetType) || !record(tween.from) || !record(tween.to) || !record(tween.current)) invalid();
    }
    validateDialogueSave(runtime?.actionDialogue, runtime?.interactions, project as any);
    validateSavedContinuations(runtime?.interactions, p, { actionDialogues: true });
    validateCharacterSave(runtime?.interactions, p, project);
    const stage = p.stageState;
    const actionBudget = { remaining: 16384 };
    for (const history of runtime?.history ?? []) if (history?.runtimeSnapshot?.interactions !== undefined || history?.runtimeSnapshot?.actionDialogue !== undefined) {
        if (history.runtimeSnapshot.interactions !== undefined) validateInteractionSnapshot(history.runtimeSnapshot.interactions);
        validateDialogueSave(history.runtimeSnapshot.actionDialogue, history.runtimeSnapshot.interactions, project as any);
        validateSavedContinuations(history.runtimeSnapshot.interactions, { commandStack: history.commandStackSnapshot, pendingUIActions: history.runtimeSnapshot.pendingUIActions }, { actionDialogues: true });
        validateCharacterSave(history.runtimeSnapshot.interactions, { currentSceneId: history.sceneId, currentCommands: history.commandsSnapshot,
            commandStack: history.commandStackSnapshot, stageState: history.stageSnapshot }, project);
        if (history.actionDialogue) {
            const request = history.runtimeSnapshot.interactions?.dialogues?.active?.request;
            if (!request || request.id !== history.actionDialogue.requestId || request.actionId !== history.actionDialogue.actionId
                || ['kind','id','visitId'].some(key => request.owner[key] !== history.actionDialogue.owner?.[key])) invalid();
        }
    }
    for (const queue of [p.pendingUIActions, runtime?.pendingUIActions, ...(p.commandStack ?? []).map((frame: any) => frame.pendingUIActions),
        ...(runtime?.history ?? []).map((entry: any) => entry?.runtimeSnapshot?.pendingUIActions)]) {
        if (Array.isArray(queue)) for (const item of queue) {
            if (item?.orderedRunId !== undefined && (typeof item.orderedRunId !== 'string' || !item.orderedRunId || item.orderedRunId.length > 512)) invalid();
            if (item?.action?.type === 'RunActionList') validateActionLists([item.action], 0, actionBudget);
        }
    }
    for (const key of ['textOverlays', 'imageOverlays', 'buttonOverlays', 'movieOverlays', 'hotSpotOverlays']) {
        if (stage[key] === undefined) stage[key] = [];
        else if (!Array.isArray(stage[key]) || stage[key].some((item: unknown) => !record(item))) throw Error('This save has invalid stage data. Your current game and saved slot have been kept.');
    }
    stage.characters ??= {}; stage.particleEffects ??= {};
    stage.screen ??= { tint: 'transparent', zoom: 1, panX: 0, panY: 0, transitionDuration: 0, overlayEffects: [] };
    stage.screen.overlayEffects ??= [];
    if (!record(stage.characters) || !record(stage.particleEffects) || !record(stage.screen) || !Array.isArray(stage.screen.overlayEffects)) invalid();
    if ([...Object.values(stage.characters), ...Object.values(stage.particleEffects), ...stage.screen.overlayEffects].some(entry => !record(entry))) invalid();
    for(const entry of [...Object.values(stage.characters),...stage.imageOverlays,...stage.movieOverlays] as any[]) {
        if(entry.controlContentBox!==undefined && (!record(entry.controlContentBox) || !['left','right','top','bottom'].every(k=>Number.isFinite(entry.controlContentBox[k]) && entry.controlContentBox[k]>=0 && entry.controlContentBox[k]<=1) || entry.controlContentBox.left+entry.controlContentBox.right>=1 || entry.controlContentBox.top+entry.controlContentBox.bottom>=1))invalid();
        if(entry.controlInstanceId!==undefined && (typeof entry.controlInstanceId!=='string' || entry.controlInstanceId.length>512))invalid();
        if(entry.controlOwner!==undefined && (!record(entry.controlOwner) || !['scene','screen'].includes(entry.controlOwner.kind) || typeof entry.controlOwner.id!=='string' || entry.controlOwner.kind==='scene' && !project.scenes[entry.controlOwner.id]))invalid();
    }
    try { validateSavedParticles(stage.particleEffects, project); } catch { invalid(); }
    repairSwappedCharacters(stage, runtime?.interactions, runtime?.tweens, project.characters);
    for (const history of runtime?.history ?? []) if (history && typeof history === 'object') repairSwappedCharacters(history.stageSnapshot, history.runtimeSnapshot?.interactions, history.runtimeSnapshot?.tweens, project.characters);
    return save;
}

export class ScreenRuntimeStore {
    private values: Record<string, Record<string, any>> = {};
    read(screen: string, key: string, initial: any) { return this.values[screen]?.[key] ?? initial; }
    write(screen: string, key: string, value: any) { (this.values[screen] ??= {})[key] = value; }
    close(screen: string) { delete this.values[screen]; }
    clear() { this.values = {}; }
    snapshot() { return structuredClone(this.values); }
    restore(snapshot: any, project: Pick<VNProject, 'uiScreens'>) {
        this.values = {};
        if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot)) return;
        for (const [id, state] of Object.entries(snapshot)) if (project.uiScreens[id] && project.uiScreens[id].saveLoadPolicy !== 'restart') this.values[id] = structuredClone(state) as any;
    }
}

export function restoredScreenStack(stack: unknown, project: Pick<VNProject, 'uiScreens'>): string[] {
    return Array.isArray(stack) ? [...new Set(stack.filter((id): id is string => typeof id === 'string' && !!project.uiScreens[id]))] : [];
}

export function withoutGameMenus(stack: string[], project: { ui?: any }, keep?: string | null): string[] {
    const ui = project.ui ?? {};
    const menus = new Set([ui.saveScreenId, ui.loadScreenId, ui.settingsScreenId, ui.pauseScreenId].filter(Boolean));
    return menus.size ? stack.filter(id => !menus.has(id) || id === keep) : stack;
}

export function savedGameplayScreens(save: any, project: VNProject): string[] {
    const state = save.playerStateData;
    const commands = state?.currentCommands ?? project.scenes[state?.currentSceneId]?.commands;
    const command = commands?.[state?.currentIndex];
    const waitedOn = command?.type === 'ShowScreen' ? command.screenId : null;
    if (Array.isArray(save.runtime?.hudStack)) return withoutGameMenus(restoredScreenStack(save.runtime.hudStack, project), project, waitedOn);
    if (Array.isArray(save.gameplayScreens)) return withoutGameMenus(restoredScreenStack(save.gameplayScreens, project), project, waitedOn);
    return command?.type === 'ShowScreen' && project.uiScreens[command.screenId] ? [command.screenId] : [];
}
