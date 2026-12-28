import { VNID } from '../../types';
import { VNCommand } from '../../features/scene/types';
import { HistoryEntry, PlayerState } from './types/gameState';

export interface RewindTarget {
    historyIndex: number;
    entry: HistoryEntry;
    sceneId: VNID;
    commands: VNCommand[];
    commandIndex: number;
    commandStack: PlayerState['commandStack'];
}

export type RewindRefusal =
    | 'no-previous-line'
    | 'scene-missing'
    | 'out-of-bounds';

export interface RewindResult {
    target: RewindTarget | null;
    reason?: RewindRefusal;
}

type RewindState = Pick<PlayerState,
    'history' | 'currentSceneId' | 'currentCommands' | 'currentIndex' | 'commandStack'>;

export function resolveRewind(
    p: RewindState,
    scenes: Record<VNID, { commands: VNCommand[] }>,
): RewindResult {
    if (!p.history || p.history.length === 0) return { target: null, reason: 'no-previous-line' };

    let historyIndex = p.history.length - 1;
    while (historyIndex >= 0 && (p.history[historyIndex].type !== 'dialogue'
        || p.history[historyIndex].actionDialogue && !p.history[historyIndex].runtimeSnapshot?.actionDialogue?.active)) historyIndex--;
    if (historyIndex < 0) return { target: null, reason: 'no-previous-line' };

    const entry = p.history[historyIndex];
    const sceneId = entry.sceneId || p.currentSceneId;
    const commandIndex = entry.commandIndex ?? p.currentIndex;

    let commands: VNCommand[];
    let commandStack: PlayerState['commandStack'];

    if (entry.commandsSnapshot) {
        commands = entry.commandsSnapshot;
        commandStack = entry.commandStackSnapshot ?? [];
    } else {
        const scene = scenes[sceneId];
        if (scene) {
            commands = scene.commands;
            commandStack = p.commandStack;
        } else if (entry.sceneId && entry.sceneId !== p.currentSceneId) {
            return { target: null, reason: 'scene-missing' };
        } else {
            commands = p.currentCommands;
            commandStack = p.commandStack;
        }
    }

    if (commandIndex < 0 || commandIndex > commands.length || commandIndex === commands.length && !entry.actionDialogue) {
        return { target: null, reason: 'out-of-bounds' };
    }

    return { target: { historyIndex, entry, sceneId, commands, commandIndex, commandStack } };
}
