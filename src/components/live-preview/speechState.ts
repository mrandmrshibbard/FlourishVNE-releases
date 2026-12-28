
const state = { characterId: null as string | null, lastRevealAt: 0 };

export const SPEECH_DECAY_MS = 150;

export const noteSpeechReveal = (characterId: string | null | undefined): void => {
    state.characterId = characterId ?? null;
    state.lastRevealAt = performance.now();
};

export const clearSpeech = (characterId?: string | null): void => {
    if (characterId === undefined || state.characterId === characterId) {
        state.characterId = null;
        state.lastRevealAt = 0;
    }
};

export const isSpeakingNow = (characterId: string, now: number = performance.now()): boolean =>
    state.characterId === characterId && now - state.lastRevealAt < SPEECH_DECAY_MS;
