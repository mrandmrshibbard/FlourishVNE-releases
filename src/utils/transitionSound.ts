import type { VNAudioAdjust } from '../features/scene/types';
import { applyAudioAdjust, resolveAudioAdjust } from './audioAdjust';
import { getReversedUrl, peekReversedUrl } from '../components/live-preview/reversedAudio';

export function createTransitionSoundPlayer() {
    const active = new Map<HTMLAudioElement, () => void>();
    const stopAll = () => { for (const stop of [...active.values()]) stop(); };
    return {
        stopAll,
        play(url: string | null | undefined, adjust: VNAudioAdjust | null | undefined, volume: number) {
            if (!url) return;
            let stop: (() => void) | undefined;
            try {
                const shaped = resolveAudioAdjust(null, adjust);
                let playUrl = url;
                if (shaped?.reverse) {
                    const cached = peekReversedUrl(url);
                    if (cached === undefined) void getReversedUrl(url);
                    else if (cached) playUrl = cached;
                }
                const audio = new Audio(playUrl);
                applyAudioAdjust(audio, shaped);
                audio.volume = Number.isFinite(volume) ? volume : 0.8;
                const release = () => {
                    audio.removeEventListener('ended', release);
                    audio.removeEventListener('error', stop!);
                    active.delete(audio);
                };
                stop = () => {
                    release();
                    try { audio.pause(); audio.currentTime = 0; } catch {  }
                };
                active.set(audio, stop);
                audio.addEventListener('ended', release);
                audio.addEventListener('error', stop);
                void audio.play().catch(stop);
            } catch { stop?.();  }
        },
    };
}
