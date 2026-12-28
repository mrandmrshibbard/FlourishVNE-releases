import type { VNUIElement } from '../features/ui/types';
import { UIElementType } from '../features/ui/types';

type Elements = Record<string, VNUIElement>;
export interface Box { left: number; top: number; width: number; height: number }
export type AlignMode = 'left' | 'centerX' | 'right' | 'top' | 'centerY' | 'bottom';
export type Move = { x: number; y: number };

const anchor = (n: number | undefined) => (Number.isFinite(n) ? (n as number) : 0);
const round = (n: number) => Math.round(n * 100) / 100;

export function visualBox(el: VNUIElement): Box {
    return { left: el.x - anchor(el.anchorX) * el.width, top: el.y - anchor(el.anchorY) * el.height, width: el.width, height: el.height };
}
const fromBox = (el: VNUIElement, left: number, top: number): Move => ({
    x: round(left + anchor(el.anchorX) * el.width),
    y: round(top + anchor(el.anchorY) * el.height),
});

export function boundsOf(els: VNUIElement[]): Box {
    const boxes = els.map(visualBox);
    const left = Math.min(...boxes.map(b => b.left)), top = Math.min(...boxes.map(b => b.top));
    const right = Math.max(...boxes.map(b => b.left + b.width)), bottom = Math.max(...boxes.map(b => b.top + b.height));
    return { left, top, width: right - left, height: bottom - top };
}

export function alignMoves(elements: Elements, ids: string[], mode: AlignMode): Record<string, Move> {
    const els = ids.map(id => elements[id]).filter(Boolean);
    if (!els.length) return {};
    const area: Box = els.length === 1 ? { left: 0, top: 0, width: 100, height: 100 } : boundsOf(els);
    const out: Record<string, Move> = {};
    for (const el of els) {
        if (el.locked) continue;
        const b = visualBox(el);
        let { left, top } = b;
        if (mode === 'left') left = area.left;
        if (mode === 'centerX') left = area.left + (area.width - b.width) / 2;
        if (mode === 'right') left = area.left + area.width - b.width;
        if (mode === 'top') top = area.top;
        if (mode === 'centerY') top = area.top + (area.height - b.height) / 2;
        if (mode === 'bottom') top = area.top + area.height - b.height;
        const next = fromBox(el, left, top);
        if (next.x !== el.x || next.y !== el.y) out[el.id] = next;
    }
    return out;
}

export function distributeMoves(elements: Elements, ids: string[], axis: 'x' | 'y'): Record<string, Move> {
    const els = ids.map(id => elements[id]).filter(Boolean);
    if (els.length < 3) return {};
    const key = axis === 'x' ? 'left' : 'top', size = axis === 'x' ? 'width' : 'height';
    const sorted = els.map(el => ({ el, b: visualBox(el) })).sort((a, b) => a.b[key] - b.b[key]);
    const first = sorted[0].b, last = sorted[sorted.length - 1].b;
    const span = last[key] + last[size] - first[key];
    const gap = (span - sorted.reduce((sum, s) => sum + s.b[size], 0)) / (sorted.length - 1);
    const out: Record<string, Move> = {};
    let pos = first[key];
    for (const { el, b } of sorted) {
        if (!el.locked) {
            const next = axis === 'x' ? fromBox(el, pos, b.top) : fromBox(el, b.left, pos);
            if (next.x !== el.x || next.y !== el.y) out[el.id] = next;
        }
        pos += b[size] + gap;
    }
    return out;
}

export function groupMembers(elements: Elements, id: string): string[] {
    const groupId = elements[id]?.groupId;
    if (!groupId) return [id];
    return Object.values(elements).filter(el => el.groupId === groupId).map(el => el.id);
}

export function expandToGroups(elements: Elements, ids: string[]): string[] {
    const out: string[] = [];
    for (const id of ids) for (const m of groupMembers(elements, id)) if (!out.includes(m)) out.push(m);
    return out;
}

export function ungroupUpdates(elements: Elements, ids: string[]): string[] {
    const groups = new Set(ids.map(id => elements[id]?.groupId).filter(Boolean));
    return Object.values(elements).filter(el => el.groupId && groups.has(el.groupId)).map(el => el.id);
}

export function loneGroupMembers(elements: Elements, leaving: string[]): string[] {
    const count = new Map<string, string[]>();
    for (const el of Object.values(elements)) {
        if (!el.groupId || leaving.includes(el.id)) continue;
        count.set(el.groupId, [...(count.get(el.groupId) || []), el.id]);
    }
    return [...count.values()].filter(members => members.length === 1).flat();
}

export function remapGroupIds<T extends { groupId?: string }>(items: T[], makeId: () => string): T[] {
    const map = new Map<string, string>();
    return items.map(item => {
        if (!item.groupId) return item;
        if (!map.has(item.groupId)) map.set(item.groupId, makeId());
        return { ...item, groupId: map.get(item.groupId) };
    });
}

export function panelInsertOrder(elements: Elements, panelId: string): string[] {
    const ids = Object.keys(elements);
    let at = 0;
    ids.forEach((id, i) => {
        const el = elements[id];
        if (el.type === UIElementType.Image && el.width >= 95 && el.height >= 95) at = i + 1;
    });
    return [...ids.slice(0, at), panelId, ...ids.slice(at)];
}


const STYLE_KEYS: Partial<Record<UIElementType, string[]>> = {
    [UIElementType.Button]: ['opacity', 'font', 'backgroundColor', 'hoverBackgroundColor', 'borderRadius', 'paddingX', 'frame', 'hoverTextColor', 'pressedBackgroundColor', 'image', 'hoverImage', 'hoverSoundId', 'clickSoundId', 'hoverCursor', 'hoverCursorImage'],
    [UIElementType.Text]: ['opacity', 'font', 'textAlign', 'verticalAlign', 'firstLetter'],
    [UIElementType.Image]: ['opacity', 'frame', 'objectFit', 'background'],
};
const GENERIC_STYLE = /(color|font|radius|opacity)$/i;

export interface CopiedStyle { type: UIElementType; values: Record<string, unknown> }

export function copyStyle(el: VNUIElement): CopiedStyle {
    const src = el as unknown as Record<string, unknown>;
    const keys = STYLE_KEYS[el.type] ?? Object.keys(src).filter(k => GENERIC_STYLE.test(k) || k === 'frame');
    const values: Record<string, unknown> = {};
    for (const k of keys) {
        if (k === 'background' && (src.background as { type?: string } | undefined)?.type !== 'color') continue;
        if (src[k] !== undefined) values[k] = JSON.parse(JSON.stringify(src[k]));
    }
    return { type: el.type, values };
}

export function styleUpdatesFor(target: VNUIElement, style: CopiedStyle): Record<string, unknown> {
    const allowed = target.type === style.type
        ? Object.keys(style.values)
        : Object.keys(style.values).filter(k => ['opacity', 'font', 'frame'].includes(k) && (STYLE_KEYS[target.type] ?? []).includes(k));
    if (target.type === UIElementType.Image && target.type === style.type && (target as { background?: { type?: string } }).background?.type !== 'color') {
        const i = allowed.indexOf('background'); if (i >= 0) allowed.splice(i, 1);
    }
    const out: Record<string, unknown> = {};
    for (const k of allowed) out[k] = JSON.parse(JSON.stringify(style.values[k]));
    return out;
}

export function canPasteStyle(target: VNUIElement, style: CopiedStyle | null): boolean {
    return !!style && Object.keys(styleUpdatesFor(target, style)).length > 0;
}
