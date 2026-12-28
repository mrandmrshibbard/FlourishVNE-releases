export function countToNextLine({ delayMs, voice, moveOn }: {
    delayMs: number;
    voice?: () => HTMLAudioElement | null;
    moveOn: () => boolean;
}): () => void {
    let timer = 0, clip: HTMLAudioElement | null = null, lengthKnown = false;
    const after = (ms: number, then: () => void) => { window.clearTimeout(timer); timer = window.setTimeout(then, ms); };
    const go = () => { if (!moveOn()) after(100, go); };
    const breathe = () => after(400, go);
    const waitForClip = () => {
        const known = Number.isFinite(clip!.duration) && clip!.duration > 0;
        lengthKnown = known;
        const left = known ? Math.max(0, clip!.duration - clip!.currentTime) / (clip!.playbackRate || 1) * 1000 : delayMs;
        after(left + 2000, () => { if (!lengthKnown && playing() && Number.isFinite(clip!.duration)) waitForClip(); else go(); });
    };
    const playing = () => !!clip && !clip.ended && !clip.paused && !clip.error;
    const hear = (): boolean => {
        const now = voice?.() ?? null;
        if (!now || now.ended || now === clip) return false;
        clip = now;
        clip.addEventListener('ended', breathe, { once: true });
        waitForClip();
        return true;
    };
    if (!hear()) after(delayMs, () => { if (!hear()) go(); });
    return () => { window.clearTimeout(timer); clip?.removeEventListener('ended', breathe); };
}
