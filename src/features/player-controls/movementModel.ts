import type { ControlKey, MovementControl } from './types';
import { keyMatches } from './model';

export type Direction = 'up' | 'down' | 'left' | 'right';
export const directions: Direction[] = ['up', 'down', 'left', 'right'];
export function movementKeys(control: MovementControl): Partial<Record<Direction, ControlKey>> {
    if (control.driver === 'wander') return {};
    if (control.preset === 'custom') return control.keys ?? {};
    const values = control.preset === 'arrows' ? ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'] : ['KeyW', 'KeyS', 'KeyA', 'KeyD'];
    return Object.fromEntries(directions.map((d, i) => [d, { mode: 'code', value: values[i] }]));
}
export function keyDirection(control: MovementControl, event: Pick<KeyboardEvent, 'key' | 'code'>): Direction | undefined {
    const keys = movementKeys(control);
    return directions.find(d => (control.axes !== 'horizontal' || d === 'left' || d === 'right') && (control.axes !== 'vertical' || d === 'up' || d === 'down') && keys[d]?.value && keyMatches(keys[d]!, event));
}
export interface Point { x: number; y: number }
export interface Rect extends Point { width: number; height: number }
export interface Affine { a: number; b: number; c: number; d: number; e: number; f: number }
export const transformPoint = (m: Affine, p: Point): Point => ({ x: m.a * p.x + m.c * p.y + m.e, y: m.b * p.x + m.d * p.y + m.f });
export function inverse(m: Affine): Affine | null {
    const det = m.a * m.d - m.b * m.c;
    return Math.abs(det) < 1e-8 ? null : { a: m.d / det, b: -m.b / det, c: -m.c / det, d: m.a / det, e: (m.c * m.f - m.d * m.e) / det, f: (m.b * m.e - m.a * m.f) / det };
}
export const rectPoints = (r: Rect) => [{ x: r.x, y: r.y }, { x: r.x + r.width, y: r.y }, { x: r.x + r.width, y: r.y + r.height }, { x: r.x, y: r.y + r.height }];
export function enclosing(points: Point[]): Rect {
    const x = Math.min(...points.map(p => p.x)), y = Math.min(...points.map(p => p.y));
    return { x, y, width: Math.max(...points.map(p => p.x)) - x, height: Math.max(...points.map(p => p.y)) - y };
}
export function clipPolygon(subject: Point[], clip: Point[]): Point[] {
    const cross = (a: Point, b: Point, p: Point) => (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
    const area = clip.reduce((sum, p, i) => { const q = clip[(i + 1) % clip.length]; return sum + p.x * q.y - q.x * p.y; }, 0);
    const sign = area >= 0 ? 1 : -1; let output = subject;
    for (let i = 0; i < clip.length && output.length; i++) {
        const a = clip[i], b = clip[(i + 1) % clip.length], input = output; output = [];
        let previous = input.at(-1)!;
        for (const point of input) {
            const prev = cross(a, b, previous) * sign, next = cross(a, b, point) * sign;
            if ((prev >= 0) !== (next >= 0)) { const fraction = prev / (prev - next); output.push({ x: previous.x + (point.x - previous.x) * fraction, y: previous.y + (point.y - previous.y) * fraction }); }
            if (next >= 0) output.push(point); previous = point;
        }
    }
    return output;
}
export function boundedDelta(footprint: Rect, area: Rect, delta: Point): Point {
    const axis = (start: number, size: number, lo: number, span: number, step: number) => size > span
        ? 0 : Math.min(Math.max(0, lo + span - size - start), Math.max(Math.min(0, lo - start), step));
    return { x: axis(footprint.x, footprint.width, area.x, area.width, delta.x), y: axis(footprint.y, footprint.height, area.y, area.height, delta.y) };
}
export function alongAxes(axes: MovementControl['axes'], delta: Point): Point {
    return axes === 'horizontal' ? { x: delta.x, y: 0 } : axes === 'vertical' ? { x: 0, y: delta.y } : delta;
}
export function oversizedFor(axes: MovementControl['axes'], footprint: { width: number; height: number }, width: number, height: number): boolean {
    return axes !== 'vertical' && footprint.width > width + .5 || axes !== 'horizontal' && footprint.height > height + .5;
}
export function fittedRect(width: number, height: number, naturalWidth: number, naturalHeight: number, fit: string, position = '50% 50%'): Rect {
    if (!naturalWidth || !naturalHeight || !['contain', 'scale-down', 'none'].includes(fit)) return { x: 0, y: 0, width, height };
    const scale = fit === 'none' ? 1 : Math.min(width / naturalWidth, height / naturalHeight, fit === 'scale-down' ? 1 : Infinity);
    const w = naturalWidth * scale, h = naturalHeight * scale;
    const parts = position.split(/\s+/); const fraction = (v: string | undefined) => v === 'left' || v === 'top' ? 0 : v === 'right' || v === 'bottom' ? 1 : v?.endsWith('%') ? parseFloat(v) / 100 : .5;
    const x = Math.max(0, (width - w) * fraction(parts[0])), y = Math.max(0, (height - h) * fraction(parts[1]));
    return { x, y, width: Math.min(w, width - x), height: Math.min(h, height - y) };
}
