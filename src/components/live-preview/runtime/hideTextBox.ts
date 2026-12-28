export interface TextBoxHideState {
    playing: boolean;
    menuOpen: boolean;
    dialogue: boolean;
    choices: boolean;
    textInput: boolean;
    history: boolean;
    blockingOverlay: boolean;
    phoneOpen: boolean;
    confirm: boolean;
    actionDialogue: boolean;
    carrying: boolean;
}

export function canHideTextBox(s: TextBoxHideState): boolean {
    return s.playing && s.dialogue && !s.menuOpen && !s.choices && !s.textInput && !s.history
        && !s.blockingOverlay && !s.phoneOpen && !s.confirm && !s.actionDialogue && !s.carrying;
}

export function mouseHidesTextBox(button: number, ui: { rightClickHidesTextBox?: boolean } | null | undefined): boolean {
    return (button === 1 || button === 2) && ui?.rightClickHidesTextBox !== false;
}

export const PRESS_SWALLOW_MS = 3000;

export const isModifierKey = (key: string) => key === 'Shift' || key === 'Control' || key === 'Alt' || key === 'Meta';
