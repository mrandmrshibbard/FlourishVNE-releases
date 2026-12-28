import { VNAudioAdjust } from '../features/scene/types';

export const MIN_AUDIO_SPEED = 0.25;
export const MAX_AUDIO_SPEED = 4;

export const clampSpeed = (speed: number): number =>
    Math.min(MAX_AUDIO_SPEED, Math.max(MIN_AUDIO_SPEED, speed));

export function resolveAudioAdjust(
    perUse: VNAudioAdjust | undefined | null,
    assetDefault: VNAudioAdjust | undefined | null
): VNAudioAdjust | null {
    const speed = perUse?.speed ?? assetDefault?.speed;
    const reverse = perUse?.reverse ?? assetDefault?.reverse;
    const keepPitch = perUse?.keepPitch ?? assetDefault?.keepPitch;
    if (speed === undefined && reverse === undefined && keepPitch === undefined) return null;
    const out: VNAudioAdjust = {};
    if (speed !== undefined) out.speed = speed;
    if (reverse !== undefined) out.reverse = reverse;
    if (keepPitch !== undefined) out.keepPitch = keepPitch;
    return out;
}

export function applyAudioAdjust(
    el: { playbackRate: number; defaultPlaybackRate: number } & Record<string, any>,
    adjust: VNAudioAdjust | null | undefined
): void {
    try {
        const rate = adjust?.speed !== undefined ? clampSpeed(adjust.speed) : 1;
        const keepPitch = adjust?.speed !== undefined ? !!adjust.keepPitch : true;
        el.defaultPlaybackRate = rate;
        el.playbackRate = rate;
        if ('mozPreservesPitch' in el) el.mozPreservesPitch = keepPitch;
        if ('webkitPreservesPitch' in el) el.webkitPreservesPitch = keepPitch;
        if ('preservesPitch' in el) el.preservesPitch = keepPitch;
    } catch {  }
}

const rateSlides = new WeakMap<object, number>();

export function slideAudioAdjust(
    el: { playbackRate: number; defaultPlaybackRate: number } & Record<string, any>,
    adjust: VNAudioAdjust | null | undefined,
    seconds = 0,
): void {
    const running = rateSlides.get(el);
    if (running !== undefined) { clearInterval(running); rateSlides.delete(el); }
    if (!(seconds > 0) || typeof window === 'undefined') { applyAudioAdjust(el, adjust); return; }
    const from = el.playbackRate || 1, to = adjust?.speed !== undefined ? clampSpeed(adjust.speed) : 1;
    const t0 = Date.now();
    const id = window.setInterval(() => {
        const p = Math.min(1, (Date.now() - t0) / (seconds * 1000));
        const eased = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
        applyAudioAdjust(el, { speed: from + (to - from) * eased, keepPitch: adjust?.keepPitch });
        if (p >= 1) { clearInterval(id); rateSlides.delete(el); applyAudioAdjust(el, adjust); }
    }, 40);
    rateSlides.set(el, id);
}
