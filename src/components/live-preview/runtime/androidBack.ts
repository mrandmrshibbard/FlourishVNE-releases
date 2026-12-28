import { UIActionType, type VNUIAction } from '../../../types/shared';

export type BackStep = 'cancelConfirm' | 'showTextBox' | 'closeHistory' | 'closePhone' | 'pauseBack' | 'resume'
    | 'screenBackButton' | 'pause' | 'nothing' | 'previousScreen' | 'askQuit';

export interface BackState {
    confirm: boolean;
    textBoxHidden: boolean;
    inGame: boolean;
    paused: boolean;
    history: boolean;
    phoneOpen: boolean;
    phoneBusy: boolean;
    screenDepth: number;
    screenHasBackButton: boolean;
    hasPauseMenu: boolean;
}

export function androidBackStep(s: BackState): BackStep {
    if (s.confirm) return 'cancelConfirm';
    if (s.textBoxHidden) return 'showTextBox';
    if (!s.inGame) return s.screenDepth > 1 ? 'previousScreen' : 'askQuit';
    if (s.history) return 'closeHistory';
    if (s.paused) return s.screenDepth > 1 ? 'pauseBack' : 'resume';
    if (s.phoneOpen && !s.phoneBusy) return 'closePhone';
    if (s.screenHasBackButton) return 'screenBackButton';
    return s.hasPauseMenu ? 'pause' : 'nothing';
}

export function ownBackAction(screen: { id: string; elements?: Record<string, any> } | null | undefined): VNUIAction | null {
    if (!screen) return null;
    for (const el of Object.values(screen.elements ?? {}) as any[]) {
        for (const a of [el?.action, ...(Array.isArray(el?.actions) ? el.actions : [])]) {
            if (a?.type === UIActionType.ReturnToPreviousScreen && !a.conditions?.length) return a;
            if (a?.type === UIActionType.CloseScreen && (!a.targetScreenId || a.targetScreenId === screen.id) && !a.conditions?.length) return a;
        }
    }
    return null;
}
