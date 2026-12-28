import type { VNLookAroundSettings } from '../types/shared';
export type RoomView = { x: number; y: number };
export const finite = (n: unknown, fallback: number) => typeof n === 'number' && Number.isFinite(n) ? n : fallback;
export const clamp = (n: number, min = 0, max = 1) => Math.max(min, Math.min(max, n));
export function roomSettings(s?: VNLookAroundSettings) {
    return { enabled: s?.enabled === true, axis: s?.axis ?? 'horizontal', input: s?.input ?? 'edge',
        zoom: clamp(finite(s?.zoom, 1), 1, 4), speed: clamp(finite(s?.speed, .6), .05, 3),
        smoothing: clamp(finite(s?.smoothing, .15), 0, 1),
        startX: clamp(finite(s?.startX, .5)), startY: clamp(finite(s?.startY, .5)) };
}
export function roomExtent(width: number, height: number, imageAspect: number, settings?: VNLookAroundSettings) {
    const s = roomSettings(settings), aspect = imageAspect > 0 && Number.isFinite(imageAspect) ? imageAspect : width / height;
    const w = Math.max(width, height * aspect) * s.zoom, h = Math.max(height, width / aspect) * s.zoom;
    return { width: s.axis === 'vertical' ? width : w, height: s.axis === 'horizontal' ? height : h };
}
export function normalizeView(view: unknown, settings?: VNLookAroundSettings): RoomView {
    const v = view as Partial<RoomView> | null, s = roomSettings(settings);
    return { x: clamp(finite(v?.x, s.startX)), y: clamp(finite(v?.y, s.startY)) };
}
export function edgeVelocity(position: number) {
    return position < .2 ? -clamp((.2 - position) / .2) : position > .8 ? clamp((position - .8) / .2) : 0;
}
export function advanceRoom(view: RoomView, pointer: RoomView, dt: number, extent: {width:number;height:number}, viewport: {width:number;height:number}, settings?: VNLookAroundSettings) {
    const s = roomSettings(settings), seconds = clamp(dt, 0, .05);
    const step = (axis: 'x'|'y', travel: number, size: number) => travel <= 0 ? view[axis] : s.input === 'pointer'
        ? clamp(pointer[axis]) : clamp(view[axis] + edgeVelocity(pointer[axis]) * seconds * s.speed * size / travel);
    return { x: step('x', extent.width - viewport.width, viewport.width), y: step('y', extent.height - viewport.height, viewport.height) };
}
export class LookAroundStore {
    private views: Record<string, RoomView> = {};
    epoch = 0;
    get(id: string) { return this.views[id]; }
    set(id: string, view: RoomView, epoch = this.epoch) { if (epoch === this.epoch) this.views[id] = {...view}; }
    clear() { this.epoch++; this.views = {}; }
    close(id: string) { delete this.views[id]; }
    snapshot() { return structuredClone(this.views); }
    restore(value: unknown) {
        this.clear();
        if (!value || typeof value !== 'object' || Array.isArray(value)) return;
        for (const [key, v] of Object.entries(value)) if (/^(scene|screen):/.test(key)) this.set(key, normalizeView(v));
    }
}
