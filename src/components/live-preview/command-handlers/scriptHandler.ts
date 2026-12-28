import { musicPlaybackVolume } from '../../../utils/renderingRules';

import { RunScriptCommand } from '../../../features/scene/types';
import { CommandContext, CommandResult } from './types';
import { executeScript, ScriptRuntimeContext } from '../../../features/scripting/ScriptExecutor';
import { MAX_CALL_DEPTH } from './commonEventHandler';
import { VNScript, ScriptParam } from '../../../types/scripting';
import { resolveCharacterDisplayName, findCharacterBySpokenName } from '../../../utils/variableInterpolation';
import { applyAudioAdjust, resolveAudioAdjust } from '../../../utils/audioAdjust';
import { musicChannelAdjust, musicStops, type MusicStopper } from './audioHandler';
import { VNProject } from '../../../types/project';
import { VNID } from '../../../types';

const MAX_SCRIPT_DEPTH = 16;

type VarValue = string | number | boolean;

function findScript(project: VNProject, nameOrId: string): VNScript | undefined {
    const scripts = project.scripts || {};
    if (scripts[nameOrId]) return scripts[nameOrId];
    const lower = nameOrId.toLowerCase();
    return Object.values(scripts).find(s => s.name.toLowerCase() === lower);
}

function coerceValue(value: VarValue, type: ScriptParam['type']): VarValue {
    if (type === 'number') {
        const n = typeof value === 'number' ? value : parseFloat(String(value));
        return isNaN(n) ? 0 : n;
    }
    if (type === 'boolean') {
        if (typeof value === 'boolean') return value;
        return value === 'true' || value === 1 || value === '1';
    }
    return String(value);
}

function resolveArgs(script: VNScript, supplied?: Record<string, VarValue>): Record<string, VarValue> {
    const out: Record<string, VarValue> = {};
    for (const p of script.params || []) {
        let v: VarValue | undefined;
        if (supplied) {
            if (p.id in supplied) v = supplied[p.id];
            else if (p.name in supplied) v = supplied[p.name];
        }
        out[p.name] = v !== undefined ? coerceValue(v, p.type) : p.defaultValue;
    }
    return out;
}

export const handleRunScript = async (
    command: RunScriptCommand,
    context: CommandContext & MusicStopper
): Promise<CommandResult> => {
    const { project, playerState } = context;

    const script = (project.scripts || {})[command.scriptId];

    if (!script) {
        console.warn(`[RunScript] Script not found: ${command.scriptId}`);
        return { advance: true };
    }

    if (!script.enabled) {
        console.log(`[RunScript] Script "${script.name}" is disabled, skipping.`);
        return { advance: true };
    }

    const sceneNameToId: Record<string, VNID> = {};
    for (const [id, scene] of Object.entries(project.scenes)) {
        sceneNameToId[scene.name.toLowerCase()] = id;
    }

    const resolveAudioId = (nameOrId: string): string => {
        if (project.audio[nameOrId]) return nameOrId;
        const lower = nameOrId.toLowerCase();
        for (const [id, audio] of Object.entries(project.audio)) {
            if (audio.name.toLowerCase() === lower) return id;
        }
        return nameOrId;
    };

    const resolveVarId = (nameOrId: string): VNID => {
        if (project.variables[nameOrId]) return nameOrId;
        const lower = nameOrId.toLowerCase();
        for (const [id, variable] of Object.entries(project.variables)) {
            if (variable.name.toLowerCase() === lower) return id;
        }
        return nameOrId;
    };

    const live = context.scriptValues;
    const own: Record<VNID, VarValue> = {};
    const atStart = live ? undefined : context.readVariables?.();
    const values = (): Record<VNID, VarValue> => {
        if (live) return live.read();
        const now = { ...playerState.variables };
        if (atStart) for (const [id, value] of Object.entries(context.readVariables!())) if (atStart[id] !== value) now[id] = value;
        return Object.assign(now, own);
    };
    const setValue = (id: VNID, value: VarValue) => { if (live) live.write(id, value); else own[id] = value; };

    let dialogueUpdate: { characterName: string; characterColor: string; characterId: VNID | null; text: string } | undefined;
    let musicStateUpdate: Record<string, any> | undefined;
    let navigationRequest: { type: 'scene' | 'label'; target: string; keepStage?: boolean; ignoreConditions?: boolean } | undefined;
    let pendingCommonEvent: { commonEventId: VNID; variableOverrides: Record<string, VarValue> } | undefined;

    const playMusicImperative = (nameOrId: string, loop?: boolean, volume?: number) => {
        const audioId = resolveAudioId(nameOrId);
        const url = context.assetResolver(audioId, 'audio');
        const audio = context.musicAudioRef.current;
        if (!url || !audio) {
            console.warn(`[Script] playMusic: no audio for "${nameOrId}"`);
            return;
        }
        const currentSrcPath = audio.src ? new URL(audio.src, window.location.href).pathname : null;
        const newSrcPath = new URL(url, window.location.href).pathname;
        const isNewTrack = currentSrcPath !== newSrcPath;
        const target = musicPlaybackVolume(project,volume,context.settings.musicVolume);
        const targetNow=(()=>musicPlaybackVolume(project,volume,context.getMusicVolume?.() ?? context.settings.musicVolume));
        const stops = musicStops(audio);
        const startPlayback = () => {
            if (musicStops(audio) !== stops) return;
            audio.loop = !!loop;
            audio.volume = 0;
            audio.play().then(() => context.fadeAudio(audio, target, 1, undefined,targetNow)).catch(e => console.error('[Script] playMusic failed:', e));
        };
        if (isNewTrack) {
            audio.src = url;
            audio.load();
            applyAudioAdjust(audio, musicChannelAdjust(resolveAudioAdjust(undefined, (project.audio as any)?.[audioId]?.audioAdjust)));
            audio.addEventListener('canplaythrough', startPlayback, { once: true });
        } else if (audio.paused) {
            startPlayback();
        } else {audio.loop=!!loop;context.fadeAudio(audio,target,0);}
        musicStateUpdate = { audioId, loop: !!loop, currentTime: 0, isPlaying: true, volume: (typeof volume === 'number') ? volume : undefined };
    };

    const runScriptInternal = async (scr: VNScript, args: Record<string, VarValue>, depth: number): Promise<void> => {
        if (depth > MAX_SCRIPT_DEPTH) {
            console.error(`[RunScript] Recursion limit (${MAX_SCRIPT_DEPTH}) reached at "${scr.name}"`);
            if (!context.isStandalone) context.notify?.(`Script recursion limit reached ("${scr.name}")`, 'error');
            return;
        }

        const runtimeContext: ScriptRuntimeContext = {
            project,
            get variables() { return values(); },
            currentSceneId: playerState.currentSceneId || project.startSceneId,
            args,

            onSetVariable: (nameOrId, value) => {
                setValue(resolveVarId(nameOrId), value);
            },
            alive: context.scriptAlive,
            onJumpToScene: () => {  },
            onJumpToLabel: () => {  },

            onShowDialogue: (characterName, text) => {
                const now = values();
                const match = findCharacterBySpokenName(characterName || '', project, now);
                const displayName = match
                    ? resolveCharacterDisplayName(match.name, now, project)
                    : (characterName || '');
                dialogueUpdate = {
                    characterName: displayName || 'Narrator',
                    characterColor: match?.color || '#FFFFFF',
                    characterId: match?.id || null,
                    text,
                };
            },

            onPlaySFX: (nameOrId, volume) => {
                context.playSound(resolveAudioId(nameOrId), volume);
            },

            onPlayMusic: (nameOrId, loop, volume) => {
                playMusicImperative(nameOrId, loop, volume);
            },

            onStopMusic: (fadeDuration) => {
                const seconds = fadeDuration ?? 1;
                musicStateUpdate = { audioId: null, loop: false, currentTime: 0, isPlaying: false };
                if (context.stopMusic) {
                    const silent = musicStateUpdate; musicStateUpdate = undefined;
                    context.stopMusic(seconds);
                    context.setPlayerState(p => p ? { ...p, musicState: { ...p.musicState, ...silent } } : p);
                } else if (context.musicAudioRef.current) context.fadeAudio(context.musicAudioRef.current, 0, seconds);
            },

            onNotify: (message, type) => {
                context.notify?.(message, type);
            },

            onRunScript: (nameOrId, a) => {
                const target = findScript(project, nameOrId);
                if (!target) {
                    console.warn(`[Script] runScript: script not found "${nameOrId}"`);
                    return undefined;
                }
                if (!target.enabled) return undefined;
                return runScriptInternal(target, resolveArgs(target, a), depth + 1);
            },

            onCallCommonEvent: (nameOrId, a) => {
                const events = project.commonEvents || {};
                let ce = events[nameOrId];
                if (!ce) {
                    const lower = nameOrId.toLowerCase();
                    ce = Object.values(events).find(e => e.name.toLowerCase() === lower) as any;
                }
                if (!ce || !ce.enabled) {
                    console.warn(`[Script] callCommonEvent: not found/disabled "${nameOrId}"`);
                    return;
                }
                const overrides: Record<string, VarValue> = {};
                for (const param of ce.parameters || []) {
                    let v: VarValue | undefined;
                    if (a) {
                        if (param.id in a) v = a[param.id];
                        else if (param.name in a) v = a[param.name];
                    }
                    overrides[param.id] = v !== undefined ? v : param.defaultValue;
                }
                pendingCommonEvent = { commonEventId: ce.id, variableOverrides: overrides };
            },

            onRunCommand: context.runCommand
                ? (type, params) => context.runCommand!(type, params)
                : undefined,
            onRunUIAction: context.runUIAction
                ? (actionType, params) => context.runUIAction!(actionType, params)
                : undefined,
            isStandalone: context.isStandalone,
        };

        const result = await executeScript(scr, runtimeContext);
        if (!result.success) {
            console.error(`[RunScript] Script "${scr.name}" failed:`, result.error);
            if (result.stack) console.error(result.stack);
            if (!context.isStandalone) context.notify?.(`Script "${scr.name}" error: ${result.error}`, 'error');
        } else {
            console.log(`[RunScript] Script "${scr.name}" completed in ${result.duration.toFixed(1)}ms`);
        }
        if (result.navigationRequest) navigationRequest = result.navigationRequest;
    };

    await runScriptInternal(script, resolveArgs(script, command.arguments), 0);

    const updates: NonNullable<CommandResult['updates']> = {};

    if (Object.keys(own).length > 0) updates.variables = own;
    if (dialogueUpdate) updates.uiState = { ...(updates.uiState || {}), dialogue: dialogueUpdate };
    if (musicStateUpdate) updates.musicState = musicStateUpdate;

    if (pendingCommonEvent && context.storyWaitsHere?.() === false) {
        return { advance: true, updates, goTo: { event: pendingCommonEvent.commonEventId, arguments: pendingCommonEvent.variableOverrides } };
    }
    if (pendingCommonEvent) {
        const ce = (project.commonEvents || {})[pendingCommonEvent.commonEventId];
        const onStack = playerState.commandStack.some(f => f.commonEventId === pendingCommonEvent!.commonEventId);
        if (playerState.commandStack.length >= MAX_CALL_DEPTH || onStack) {
            console.error(`[Script] callCommonEvent blocked (depth/cycle): "${ce?.name || pendingCommonEvent.commonEventId}"`);
            if (!context.isStandalone) context.notify?.(`Common Event call blocked (depth/cycle): "${ce?.name || ''}"`, 'error');
        } else if (ce && ce.commands && ce.commands.length > 0) {
            const savedVariables: Record<VNID, VarValue> = {};
            const clearedVariables: VNID[] = [];
            const now = values();
            for (const k of Object.keys(pendingCommonEvent.variableOverrides)) {
                if (Object.prototype.hasOwnProperty.call(now, k)) savedVariables[k] = now[k];
                else clearedVariables.push(k);
            }
            for (const [id, value] of Object.entries(pendingCommonEvent.variableOverrides)) setValue(id, value);
            const newStack = [
                ...playerState.commandStack,
                {
                    sceneId: playerState.currentSceneId,
                    commands: playerState.currentCommands,
                    index: playerState.currentIndex + 1,
                    commonEventId: ce.id,
                    ...(Object.keys(savedVariables).length > 0 ? { savedVariables } : {}),
                    ...(clearedVariables.length > 0 ? { clearedVariables } : {}),
                },
            ];
            return {
                advance: false,
                updates: {
                    ...updates,
                    currentCommands: ce.commands,
                    currentIndex: 0,
                    commandStack: newStack,
                    ...(Object.keys(own).length > 0 ? { variables: own } : {}),
                },
            };
        }
    }

    if (navigationRequest) {
        if (navigationRequest.type === 'scene') {
            const target = navigationRequest.target;
            const sceneId = project.scenes[target] ? target : sceneNameToId[target.toLowerCase()] || target;
            return { advance: true, updates, goTo: { scene: sceneId, ...(navigationRequest.keepStage ? { keepStage: true } : {}), ...(navigationRequest.ignoreConditions ? { ignoreConditions: true } : {}) } };
        }
        return { advance: true, updates, goTo: { label: navigationRequest.target } };
    }

    return { advance: true, updates };
};
