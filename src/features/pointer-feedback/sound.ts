import { applyAudioAdjust } from '../../utils/audioAdjust';
import type { VNAudioAdjust } from '../scene/types';
import { getReversedUrl, peekReversedUrl } from '../../components/live-preview/reversedAudio';

export class FeedbackAudio {
    voices: HTMLAudioElement[] = []; last = -Infinity;
    prepare(url: string, adjust?: VNAudioAdjust | null) { if (adjust?.reverse) void getReversedUrl(url); }
    play(sounds: { url: string; adjust?: VNAudioAdjust | null }[], volume: number, now: number) {
        if (!Number.isFinite(volume)) volume = .8;
        if (!sounds.length || volume <= 0 || now - this.last < 40) return;
        this.last = now;
        for (const { url, adjust } of sounds.slice(0, 2)) {
            const reversed = adjust?.reverse ? peekReversedUrl(url) : null;
            if (adjust?.reverse && reversed === undefined) { this.prepare(url, adjust); continue; }
            while (this.voices.length >= 4) this.stop(this.voices[0]);
            const audio = new Audio(reversed || url); this.voices.push(audio);
            audio.volume = Math.max(0, Math.min(1, volume)); applyAudioAdjust(audio, adjust ?? null);
            audio.addEventListener('ended', () => this.stop(audio), { once: true });
            void audio.play().catch(() => this.stop(audio));
        }
    }
    stop(audio: HTMLAudioElement) { this.voices = this.voices.filter(a => a !== audio); audio.pause(); audio.removeAttribute('src'); audio.load(); }
    finish() { setTimeout(() => this.dispose(), 3000); }
    dispose() { [...this.voices].forEach(a => this.stop(a)); this.last = -Infinity; }
}
