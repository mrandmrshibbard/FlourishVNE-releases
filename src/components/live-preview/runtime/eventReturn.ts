import { CommandType } from '../../../features/scene/types';
import type { PlayerState } from '../types/gameState';
import { frameIdentity, waitsForNothing } from './storyHold';
import type { CommandSignature } from './commandScheduler';
export function restoreEventCaller(state: PlayerState): PlayerState {
    const frame = state.commandStack.at(-1);
    if (!frame) return state;
    const variables = { ...state.variables, ...frame.savedVariables };
    for (const id of frame.clearedVariables ?? []) delete variables[id];
    return { ...state, currentSceneId: frame.sceneId, currentCommands: frame.commands, currentIndex: frame.index,
        commandStack: state.commandStack.slice(0, -1), variables, pendingUIActions: frame.pendingUIActions,
        uiState: waitsAgain(state) ? { ...state.uiState, isWaitingForInput: true,
            dialogue: frame.resumeDialogue !== undefined ? frame.resumeDialogue : state.uiState.dialogue } : state.uiState };
}
function waitsAgain(state: PlayerState): boolean {
    const frame = state.commandStack.at(-1);
    return !!frame?.resumeWaitingForInput && !waitsForNothing(frame.commands[frame.index], state.uiState);
}
export const eventRunsOverLine = (state: PlayerState | null | undefined): boolean => !!state?.commandStack.some(f => f.resumeWaitingForInput)
    && state.currentCommands[state.currentIndex]?.type !== CommandType.Dialogue;
export function returnsToWaiting(state: PlayerState): CommandSignature | null {
    const frame = state.commandStack.at(-1), command = frame?.commands[frame.index];
    if (!frame || !command || !(frame.resumeHeld || waitsAgain(state))) return null;
    return { sceneId: frame.sceneId, index: frame.index, commandId: command.id, callFrame: frameIdentity(state.commandStack.at(-2)) };
}
