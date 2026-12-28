import { VNID } from '../types';

export function moveLayer(order: VNID[], fromIndex: number, toIndex: number): VNID[] | null {
    if (!order || fromIndex < 0 || fromIndex >= order.length) return null;
    const clamped = Math.max(0, Math.min(order.length - 1, toIndex));
    if (clamped === fromIndex) return null;
    const next = [...order];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(clamped, 0, moved);
    return next;
}

export function stepLayer(order: VNID[], index: number, dir: -1 | 1): VNID[] | null {
    return moveLayer(order, index, index + dir);
}

export function moveLayers(order: VNID[], selected: ReadonlySet<VNID>, toIndex: number): VNID[] | null {
    if (!order || selected.size === 0) return null;
    const moving = order.filter(id => selected.has(id));
    if (moving.length === 0 || moving.length === order.length) return null;
    const rest = order.filter(id => !selected.has(id));
    const before = order.slice(0, toIndex).filter(id => !selected.has(id)).length;
    const next = [...rest.slice(0, before), ...moving, ...rest.slice(before)];
    return next.every((id, i) => id === order[i]) ? null : next;
}
