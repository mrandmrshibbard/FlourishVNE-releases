import type { VNPosition } from '../../types';

export function describePosition(pos: VNPosition | null | undefined): string {
    if (pos == null) return 'center';
    if (typeof pos === 'string') return pos;
    if (typeof pos === 'object' && typeof (pos as { x?: unknown }).x === 'number') {
        const p = pos as { x: number; y: number };
        return `${Math.round(p.x)}%, ${Math.round(p.y)}%`;
    }
    return 'center';
}
