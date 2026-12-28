export type SoundChannel = 'sfx' | 'ambient';

const safe = (v: unknown, fallback: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : fallback);

export function soundChannelVolume(base: number | undefined, channel: SoundChannel | undefined, settings: { sfxVolume?: number; ambientVolume?: number }): number {
    const slider = channel === 'ambient' ? safe(settings.ambientVolume, 0.8) : safe(settings.sfxVolume, 0.8);
    return safe(base, 1) * slider;
}
