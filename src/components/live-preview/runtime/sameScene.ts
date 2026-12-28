import { UIActionType, type JumpToSceneAction, type VNUIAction } from '../../../types/shared';
import type { PlayerState } from '../types/gameState';
import type { CommandSignature } from './commandScheduler';

export type SameScene = NonNullable<JumpToSceneAction['sameScene']>;
export const SAME_SCENE: readonly SameScene[] = ['restart', 'carryOn', 'clear'];

export const sameSceneOf = (action: Pick<JumpToSceneAction, 'sameScene'>, startsAgain = false): SameScene =>
    action.sameScene && SAME_SCENE.includes(action.sameScene) ? action.sameScene : startsAgain ? 'restart' : 'clear';

export const staysHere = (action: VNUIAction | null | undefined, sceneId: string | null | undefined): boolean =>
    !!action && action.type === UIActionType.JumpToScene && !!sceneId
    && (action as JumpToSceneAction).targetSceneId === sceneId && (action as JumpToSceneAction).sameScene === 'carryOn';

export function indexAfterClearing(state: PlayerState, last: CommandSignature | null): number {
    const call = state.commandStack[0];
    if (call) return call.index + (call.resumeWaitingForInput || call.resumeHeld ? 1 : 0);
    const ran = state.uiState.isWaitingForInput || last?.sceneId === state.currentSceneId && last.index === state.currentIndex
        && last.commandId === state.currentCommands[state.currentIndex]?.id;
    return state.currentIndex + (ran ? 1 : 0);
}
