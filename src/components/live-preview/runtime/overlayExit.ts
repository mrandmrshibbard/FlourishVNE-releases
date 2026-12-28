import { UIActionType } from '../../../types/shared';

export type OverlayActionClass = 'navigates' | 'opens-blocking-overlay' | 'plain';

const NAVIGATES = new Set<string>([
    UIActionType.JumpToScene,
    UIActionType.JumpToLabel,
    UIActionType.StartNewGame,
    UIActionType.LoadGame,
    UIActionType.QuitToTitle,
    UIActionType.ExitGame,
]);

const OPENS_BLOCKING = new Set<string>([
    UIActionType.ShowMiniGame,
    UIActionType.ShowMap,
]);

export function classifyOverlayAction(a: { type: string } | null | undefined): OverlayActionClass {
    if (!a || !a.type) return 'plain';
    if (NAVIGATES.has(a.type)) return 'navigates';
    if (OPENS_BLOCKING.has(a.type)) return 'opens-blocking-overlay';
    return 'plain';
}

export const actionsNavigate = (acts: ReadonlyArray<{ type: string }> | null | undefined): boolean =>
    !!acts && acts.some(a => classifyOverlayAction(a) === 'navigates');

export const actionsOpenBlockingOverlay = (acts: ReadonlyArray<{ type: string }> | null | undefined): boolean =>
    !!acts && acts.some(a => classifyOverlayAction(a) === 'opens-blocking-overlay');

export interface BlockingOverlayUiState {
    miniGameOverlay?: unknown;
    mapOverlay?: unknown;
    phone?: {
        waiting?: boolean;
        incomingCall?: unknown;
    } | null;
}

export const callHoldsStory = (call: { modal?: boolean } | null | undefined): boolean => !!call && call.modal !== false;

export function isBlockingOverlayOpen(
    ui: BlockingOverlayUiState | null | undefined,
    extras: { blockingCreditRoll: boolean; blockingTimer: boolean },
): boolean {
    if (extras.blockingCreditRoll || extras.blockingTimer) return true;
    if (!ui) return false;
    if (ui.miniGameOverlay || ui.mapOverlay) return true;
    const phone = ui.phone;
    return !!phone && (!!phone.waiting || callHoldsStory(phone.incomingCall));
}
