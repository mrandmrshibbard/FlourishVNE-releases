import type { PlayerState, StageState } from '../types/gameState';

export function settledUiState<T>(uiState: T): T {
    if (!uiState || typeof uiState !== 'object' || Array.isArray(uiState)) return uiState;
    const { arrivingBackground: _arriving, movieExiting: _exiting, ...rest } = uiState as any;
    return { ...rest, isTransitioning: false, transitionElement: null };
}

export function settledStage(state: Pick<PlayerState, 'stageState' | 'uiState' | 'currentCommands' | 'currentIndex'>): StageState {
    const arriving = state.uiState?.arrivingBackground;
    if (!arriving || state.currentCommands?.[state.currentIndex]?.id === arriving.commandId) return state.stageState;
    return { ...state.stageState, ...arriving.stage };
}
