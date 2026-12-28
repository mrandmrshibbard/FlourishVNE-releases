import { UIActionType, type VNUIAction } from '../../types/shared';
import type { PlayerState } from '../../components/live-preview/types/gameState';
import { restoreEventCaller } from '../../components/live-preview/runtime/eventReturn';

const boundaries = new Set<UIActionType>([
    UIActionType.JumpToScene, UIActionType.JumpToLabel, UIActionType.GoToScreen,
    UIActionType.CloseScreen, UIActionType.ToggleScreen, UIActionType.StartNewGame,
    UIActionType.QuitToTitle, UIActionType.ExitGame, UIActionType.LoadGame,
    UIActionType.ContinueGame, UIActionType.ReturnToGame, UIActionType.ReturnToPreviousScreen,
    UIActionType.OpenPauseMenu, UIActionType.SkipBackward,
]);
export const orderedActionEndsOwner = (action: VNUIAction) => boundaries.has(action.type);

export function unwindCancelledOrderedEvents(state: PlayerState, active: (id: string) => boolean): PlayerState {
    const first = state.commandStack.findIndex(frame => frame.pendingUIActions?.some(item => item.orderedRunId && !active(item.orderedRunId)));
    if (first < 0) return state;
    let next = state;
    while (next.commandStack.length > first) next = restoreEventCaller(next);
    return { ...next,
        pendingUIActions: next.pendingUIActions?.filter(item => !item.orderedRunId || active(item.orderedRunId)),
        uiState: state.commandStack[first].resumeWaitingForInput ? next.uiState
            : { ...next.uiState, isWaitingForInput: false, dialogue: null, choices: null },
    };
}
