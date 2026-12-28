
export interface DialogueLogLine {
    text: string;
    name?: string;
    color?: string;
}

export interface DialogueLogSource {
    type: 'dialogue' | 'choice' | 'textInput';
    text?: string;
    displayText?: string;
    characterName?: string;
    characterColor?: string;
    sceneId?: string;
}

export interface DialogueLogOptions {
    currentSceneId?: string;
    clearOn?: 'scene' | 'never';
    maxLines?: number;
    showNames?: boolean;
    stripCodes: (raw: string) => string;
}

const NARRATOR = 'Narrator';

export function selectDialogueLog(
    history: readonly DialogueLogSource[] | undefined,
    opts: DialogueLogOptions,
): DialogueLogLine[] {
    if (!history || history.length === 0) return [];
    const clearOn = opts.clearOn || 'scene';
    const maxLines = Math.max(0, opts.maxLines ?? 20);
    if (maxLines === 0) return [];
    const showNames = opts.showNames !== false;

    const out: DialogueLogLine[] = [];
    for (let i = history.length - 1; i >= 0 && out.length < maxLines; i--) {
        const e = history[i];
        if (!e || e.type !== 'dialogue') continue;
        if (clearOn === 'scene' && e.sceneId !== opts.currentSceneId) continue;
        const text = e.displayText ?? opts.stripCodes(e.text || '');
        if (!text) continue;
        const named = showNames && e.characterName && e.characterName !== NARRATOR;
        out.push({
            text,
            ...(named ? { name: e.characterName } : {}),
            ...(named && e.characterColor ? { color: e.characterColor } : {}),
        });
    }
    return out.reverse();
}
