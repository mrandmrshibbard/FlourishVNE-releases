import type { VNLight } from '../scene/types';

export interface VNGroundShadow {
    style: 'oval' | 'cast';
    size?: number;
    darkness?: number;
    softness?: number;
    lift?: number;
    direction?: 'light' | 'left' | 'right';
    lean?: number;
}
export const SHADOW_DEFAULTS = { size: 70, darkness: 0.4, softness: 10, lift: 0, lean: 35, direction: 'light' as const };
const clamp = (v: unknown, lo: number, hi: number, d: number) => typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d;

export function shadowOf(s: VNGroundShadow | undefined | null) {
    if (!s || (s.style !== 'oval' && s.style !== 'cast')) return undefined;
    return {
        style: s.style,
        size: clamp(s.size, 10, 200, SHADOW_DEFAULTS.size),
        darkness: clamp(s.darkness, 0, 1, SHADOW_DEFAULTS.darkness),
        softness: clamp(s.softness, 0, 60, SHADOW_DEFAULTS.softness),
        lift: clamp(s.lift, -20, 60, SHADOW_DEFAULTS.lift),
        lean: clamp(s.lean, 0, 70, SHADOW_DEFAULTS.lean),
        direction: s.direction === 'left' || s.direction === 'right' ? s.direction : SHADOW_DEFAULTS.direction,
    };
}
export type GroundShadow = NonNullable<ReturnType<typeof shadowOf>>;

export const LIGHT_TOUCH_DEFAULTS = { strength: 0.6, reach: 30 };
export interface TouchLight {
    x: number; y: number; rgb: [number, number, number]; brightness: number;
    id?: string; type?: VNLight['type'];
    angle?: number; length?: number; width?: number; height?: number;
}

const hexRgb = (hex: string): [number, number, number] => {
    const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(hex.trim());
    return m ? [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)] : [255, 255, 255];
};
export function lightRgb(l: Pick<VNLight, 'type' | 'color'>): [number, number, number] {
    if (l.type === 'candle') return [255, 181, 75];
    const fallback = l.type === 'star' ? '#ffffff' : l.type === 'sunbeam' ? '#ffe7b0' : l.type === 'shimmer' ? '#cfe7ff' : l.type === 'fireworks' ? '#fff1d6' : '#ff3b3b';
    return hexRgb(l.color || fallback);
}
export function touchLightsFrom(lights: VNLight[] | undefined, brightnessMultiplier = 1): TouchLight[] {
    return (lights ?? []).map(l => ({
        x: l.x, y: l.y, rgb: lightRgb(l), brightness: clamp((l.brightness ?? 1) * brightnessMultiplier, 0, 2, 1),
        ...(l.type === 'sunbeam' || l.type === 'shimmer' || l.type === 'fireworks'
            ? { id: l.id, type: l.type, angle: l.angle, length: l.length, width: l.width, height: l.height } : {}),
    }));
}

const fireworkBursts = new Map<string, Array<{ x: number; y: number; rgb: [number, number, number]; at: number }>>();
export const FIREWORK_FLASH_MS = 700;
export function noteFirework(id: string, x: number, y: number, rgb: [number, number, number], at = performance.now()) {
    const list = (fireworkBursts.get(id) ?? []).filter(b => at - b.at < FIREWORK_FLASH_MS);
    list.push({ x, y, rgb, at }); fireworkBursts.set(id, list.slice(-8));
}
export function fireworkScreenLights(lights: TouchLight[], root: Rect, reachPct: number, strength: number, behind = false, now = performance.now()): ScreenLight[] {
    const out: ScreenLight[] = [], reach = Math.max(1, reachPct / 100 * Math.min(root.width, root.height));
    for (const l of lights) {
        if (l.type !== 'fireworks' || !l.id) continue;
        for (const b of fireworkBursts.get(l.id) ?? []) {
            const age = now - b.at; if (age < 0 || age >= FIREWORK_FLASH_MS) continue;
            const fade = (1 - age / FIREWORK_FLASH_MS) ** 2;
            out.push({ x: root.left + b.x / 100 * root.width, y: root.top + b.y / 100 * root.height, reach, rgb: b.rgb, alpha: strength * l.brightness * fade, ...(behind ? { behind: true } : {}) });
        }
    }
    return out;
}

export interface Rect { left: number; top: number; width: number; height: number }
export function lightBackground(lights: TouchLight[], el: Rect, scale: number, root: Rect, reachPct: number, strength: number): string {
    const k = scale > 0 ? scale : 1, reach = Math.max(1, reachPct / 100 * Math.min(root.width, root.height));
    const parts: string[] = [];
    for (const l of lights) {
        const lx = root.left + l.x / 100 * root.width, ly = root.top + l.y / 100 * root.height;
        const dx = Math.max(el.left - lx, 0, lx - (el.left + el.width)), dy = Math.max(el.top - ly, 0, ly - (el.top + el.height));
        if (Math.hypot(dx, dy) >= reach) continue;
        const a = Math.max(0, Math.min(1, strength * l.brightness)), [r, g, b] = l.rgb;
        if (a <= 0) continue;
        parts.push(`radial-gradient(circle ${(reach / k).toFixed(1)}px at ${((lx - el.left) / k).toFixed(1)}px ${((ly - el.top) / k).toFixed(1)}px, rgba(${r},${g},${b},${a.toFixed(3)}) 0%, rgba(${r},${g},${b},${(a * 0.45).toFixed(3)}) 45%, rgba(${r},${g},${b},0) 100%)`);
    }
    return parts.join(', ');
}

export const LEAN_SPREAD = 25;
export function shadowLean(direction: GroundShadow['direction'], amount: number, centerX: number, lights: Array<{ x: number; brightness: number; distance: number }>): number {
    if (direction === 'left') return -amount;
    if (direction === 'right') return amount;
    let sum = 0, weight = 0;
    for (const l of lights) {
        if (!(l.brightness > 0)) continue;
        const w = l.brightness / (1 + Math.max(0, l.distance)) ** 2, t = Math.max(-1, Math.min(1, (centerX - l.x) / LEAN_SPREAD));
        sum += w * t * (2 - Math.abs(t)); weight += w;
    }
    return weight > 0 ? amount * (sum / weight) : amount;
}
export function shadowShape(centerX: number, lights: Array<{ x: number; brightness: number; distance: number; behind?: boolean }>) {
    let weight = 0, side = 0, offset = 0, near = 0;
    for (const l of lights) {
        if (!(l.brightness > 0)) continue;
        const w = l.brightness / (1 + Math.max(0, l.distance)) ** 2, dx = Math.abs(centerX - l.x);
        weight += w; side += w * (l.behind ? -1 : 1); offset += w * dx;
        near = Math.max(near, Math.min(1, l.brightness) * (1 - smooth(0, 35, dx)));
    }
    if (!(weight > 0)) return { length: 1, dark: 1, soft: 1 };
    const length = 0.55 + 0.85 * smooth(0, 35, offset / weight);
    return { length: length * (side / weight), dark: 0.45 + 0.55 * near, soft: 1.5 - 0.8 * near };
}
export function easeLean(current: number | undefined, target: number, seconds: number): number {
    if (current === undefined || !Number.isFinite(current)) return target;
    return current + (target - current) * (1 - Math.exp(-Math.max(0, seconds) / 0.15));
}

export function layerMapping(o: { x: number; y: number }, a: { x: number; y: number }, b: { x: number; y: number }, width: number, height: number) {
    if (!(width > 0) || !(height > 0)) return undefined;
    const ux = (a.x - o.x) / width, uy = (a.y - o.y) / width, vx = (b.x - o.x) / height, vy = (b.y - o.y) / height, det = ux * vy - uy * vx;
    if (!Number.isFinite(det) || Math.abs(det) < 1e-6) return undefined;
    return {
        scale: Math.sqrt(Math.abs(det)),
        mirrored: det < 0,
        toLocal: (x: number, y: number): [number, number] => {
            const dx = x - o.x, dy = y - o.y;
            return [(dx * vy - dy * vx) / det, (ux * dy - uy * dx) / det];
        },
    };
}
export type LayerMapping = NonNullable<ReturnType<typeof layerMapping>>;

export interface ScreenLight { x: number; y: number; reach: number; rgb: [number, number, number]; alpha: number; behind?: boolean }

export const SHAPED_LIGHT_DEFAULTS = {
    sunbeam: { color: '#ffe7b0', angle: 20, length: 70, width: 24 },
    shimmer: { color: '#cfe7ff', width: 26, height: 30, sparkles: true },
    fireworks: { spread: 30, every: 1.2 },
};
export function placedScreenLights(lights: TouchLight[], root: Rect, reachPct: number, strength: number, behind = false): ScreenLight[] {
    const reach = Math.max(1, reachPct / 100 * Math.min(root.width, root.height)), b = behind ? { behind: true } : {};
    return lights.flatMap((l): ScreenLight[] => {
        if (l.type === 'fireworks') return [];
        if (l.type === 'sunbeam') {
            const d = SHAPED_LIGHT_DEFAULTS.sunbeam, width = l.width ?? d.width;
            return spotlightScreenLights({ sourceX: l.x, sourceY: l.y, angle: l.angle ?? d.angle, height: l.length ?? d.length, beamWidth: width, sourceWidth: width * 0.24 }, root, strength * l.brightness)
                .map(s => ({ ...s, rgb: l.rgb, ...b }));
        }
        if (l.type === 'shimmer') {
            const d = SHAPED_LIGHT_DEFAULTS.shimmer, w = (l.width ?? d.width) / 100 * root.width, h = (l.height ?? d.height) / 100 * root.height;
            const cx = root.left + l.x / 100 * root.width, cy = root.top + l.y / 100 * root.height;
            return [-1 / 3, 0, 1 / 3].map(k => ({ x: cx + k * w, y: cy, reach: Math.max(8, Math.max(w, h) * 0.55), rgb: l.rgb, alpha: strength * l.brightness * 0.55, ...b }));
        }
        return [{ x: root.left + l.x / 100 * root.width, y: root.top + l.y / 100 * root.height, reach, rgb: l.rgb, alpha: strength * l.brightness, ...b }];
    });
}

const smooth = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function behindAmount(lx: number, ly: number, box: { left: number; top: number; right: number; bottom: number }): number {
    const hw = Math.max(1, (box.right - box.left) / 2), h = Math.max(1, box.bottom - box.top), m = h * 0.12;
    const across = 1 - smooth(0.55, 1.45, Math.abs(lx - (box.left + box.right) / 2) / hw);
    const along = smooth(box.top - m, box.top + m, ly) * (1 - smooth(box.bottom - m, box.bottom + m, ly));
    return across * along;
}
export const RIM_BOOST = 1.6;
export const rimReach = (lightReach: number, bodyHalfWidth: number) => Math.min(lightReach, Math.max(8, bodyHalfWidth * 2));
export const RIM_STOPS: Array<[number, number]> = [[0, 1], [0.5, 0.9], [0.75, 0.3], [0.9, 0.08], [1, 0]];
export const GLOW_SIZE = 1.9, GLOW_STRENGTH = 0.75;
export const GLOW_STOPS: Array<[number, number]> = [[0, 1], [0.4, 0.55], [0.7, 0.16], [1, 0]];
export const rimWidth = (bodyWidth: number) => Math.max(2, Math.min(18, bodyWidth * 0.045));
export const RIM_BASE = 'linear-gradient(rgba(0,0,0,0.03), rgba(0,0,0,0.03))';

export function spotlightScreenLights(beam: { sourceX: number; sourceY: number; angle: number; height: number; beamWidth: number; sourceWidth: number; color?: string }, root: Rect, strength: number): ScreenLight[] {
    const rad = beam.angle * Math.PI / 180, dx = Math.sin(rad), dy = Math.cos(rad);
    const sx = root.left + beam.sourceX / 100 * root.width, sy = root.top + beam.sourceY / 100 * root.height;
    const length = beam.height / 100 * root.height, rgb = hexRgb(beam.color || '#fff3d6'), out: ScreenLight[] = [];
    for (const t of [0.25, 0.45, 0.65, 0.85, 1]) {
        const width = (beam.sourceWidth + (beam.beamWidth - beam.sourceWidth) * t) / 100 * root.width;
        out.push({ x: sx + dx * length * t, y: sy + dy * length * t, reach: Math.max(8, width * 0.6), rgb, alpha: strength * 0.75 });
    }
    return out;
}

export function screenLightBackground(lights: ScreenLight[], el: Rect, scale: number, map?: LayerMapping, stops?: Array<[number, number]>): string {
    const k = map ? map.scale : scale > 0 ? scale : 1, parts: string[] = [];
    for (const l of lights) {
        const dx = Math.max(el.left - l.x, 0, l.x - (el.left + el.width)), dy = Math.max(el.top - l.y, 0, l.y - (el.top + el.height));
        const a = Math.max(0, Math.min(1, l.alpha));
        if (a <= 0 || Math.hypot(dx, dy) >= l.reach) continue;
        const [r, g, b] = l.rgb, [px, py] = map ? map.toLocal(l.x, l.y) : [(l.x - el.left) / k, (l.y - el.top) / k];
        const fade = stops ? stops.map(([at, share]) => `rgba(${r},${g},${b},${(a * share).toFixed(3)}) ${Math.round(at * 100)}%`).join(', ')
            : `rgba(${r},${g},${b},${a.toFixed(3)}) 0%, rgba(${r},${g},${b},${(a * 0.45).toFixed(3)}) 45%, rgba(${r},${g},${b},0) 100%`;
        parts.push(`radial-gradient(circle ${(l.reach / k).toFixed(1)}px at ${px.toFixed(1)}px ${py.toFixed(1)}px, ${fade})`);
    }
    return parts.join(', ');
}
export const rgbOf = (color: string | undefined) => hexRgb(color || '#ffffff');

const providers = new Map<object, { element: () => Element | null; lights: () => ScreenLight[] }>();
export const lightRegistry = {
    add(key: object, element: () => Element | null, lights: () => ScreenLight[]) { providers.set(key, { element, lights }); return () => { providers.delete(key); }; },
    collect(root: Element): ScreenLight[] { const out: ScreenLight[] = []; for (const p of providers.values()) { const el = p.element(); if (el && root.contains(el)) out.push(...p.lights()); } return out; },
    any(root: Element) { for (const p of providers.values()) { const el = p.element(); if (el && root.contains(el)) return true; } return false; },
};
