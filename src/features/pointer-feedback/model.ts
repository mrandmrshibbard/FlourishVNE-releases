import type { PointerFeedback, ParticleRecipe } from '../player-controls/types';
import type { VNParticleConfig } from '../scene/types';
import { modernParticles, normalizeParticles } from '../particles/model';

export interface ClickFeedbackPolicy { useGlobalClickFeedback?: boolean; alsoPlayGlobalSound?: boolean; clickSoundId?: string | null;
     heard?: boolean }
export interface FeedbackPreferences { particleMotion?: 'system' | 'full' | 'reduced' | 'off'; clickFeedbackSound?: boolean }
export interface Point { x: number; y: number }
export const feedbackEnabled = (value?: PointerFeedback) => !!(value?.trail || value?.burst || value?.clickSoundId);
export const clamp = (value: number | undefined, min: number, max: number, fallback: number) => Number.isFinite(value) ? Math.max(min, Math.min(max, value!)) : fallback;
export function feedbackConfig(recipes: Record<string, ParticleRecipe> | undefined, use: PointerFeedback['burst'] | PointerFeedback['trail']) {
    const source = use && recipes?.[use.particleEffectId];
    if (!source || !modernParticles(source.config)) return null;
    return normalizeParticles({ ...source.config, ...use.overrides, emitRate: 0, emitterWidth: 0, emitterHeight: 0 });
}
export function pointConfig(config: VNParticleConfig, point: Point, size: Point, use: { offsetX?: number; offsetY?: number }): VNParticleConfig {
    return { ...config, emitterX: (point.x + clamp(use.offsetX, -4096, 4096, 0)) / size.x * 100, emitterY: (point.y + clamp(use.offsetY, -4096, 4096, 0)) / size.y * 100 };
}
export class TrailSampler {
    previous?: Point & { time: number }; remainder = 0;
    emitted: number[] = [];
    reset() { this.previous = undefined; this.remainder = 0; }
    move(point: Point, time: number, use: NonNullable<PointerFeedback['trail']>): Point[] {
        const from = this.previous; this.previous = { ...point, time };
        if (!from || time - from.time > 150 || time < from.time) { this.remainder = 0; return []; }
        const distance = Math.hypot(point.x - from.x, point.y - from.y);
        if (!distance) return [];
        const units = use.mode === 'distance' ? distance / clamp(use.spacing, 1, 4096, 12) : Math.min(100, time - from.time) / 1000 * clamp(use.rate, 0, 120, 30);
        this.emitted = this.emitted.filter(t => time - t < 1000 && t <= time);
        const total = this.remainder + units, count = Math.min(64, 120 - this.emitted.length, Math.floor(total)), points: Point[] = [];
        for (let i = 1; i <= count; i++) { const t = Math.min(1, (i - this.remainder) / units); points.push({ x: from.x + (point.x - from.x) * t, y: from.y + (point.y - from.y) * t }); }
        this.emitted.push(...points.map(() => time)); this.remainder = total % 1; return points;
    }
}
export class ClickGesture {
    down?: { id: number; x: number; y: number; slack: number; cancelled: boolean; released: boolean };
    start(id: number, x: number, y: number, primary: boolean, button: number, finger = false) { this.down = primary && button === 0 ? { id, x, y, slack: finger ? 16 : 6, cancelled: false, released: false } : undefined; }
    move(id: number, x: number, y: number) { const d = this.down; if (d?.id === id && Math.hypot(x - d.x, y - d.y) > d.slack) d.cancelled = true; }
    release(id: number) { if (this.down?.id === id) this.down.released = true; }
    cancel() { if (this.down) this.down.cancelled = true; }
    consume() { if (this.down) this.down.released = false; }
    valid(keyboard: boolean) { return keyboard || !!this.down && this.down.released && !this.down.cancelled; }
}
export function feedbackSounds(global: string | undefined, policy: ClickFeedbackPolicy): string[] {
    const local = policy.clickSoundId;
    return [...(local && !policy.heard ? [local] : []), ...(policy.useGlobalClickFeedback !== false && global && (!local || policy.alsoPlayGlobalSound) ? [global] : [])];
}
