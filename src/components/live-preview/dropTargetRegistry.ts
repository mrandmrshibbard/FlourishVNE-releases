
import { pointInPolygon } from '../../utils/polygon';

export interface RegistryDropTarget {
    actions?: import('../../types/shared').VNUIAction[];
    ownerScreenId?: string;
    id: string;
    rectPct: { x: number; y: number; width: number; height: number };
    fromViewport?: (point: {x:number;y:number}) => {x:number;y:number};
    toViewport?: (point: {x:number;y:number}) => {x:number;y:number};
    rotationAspect?: () => number;
    rotation?: number;
    polygonPct?: number[];
    acceptedElementIds?: string[];
    acceptTag?: string;
    order: number;
    onDrop: (draggedId: string, draggedTag?: string) => void;
}

const targets = new Map<string, RegistryDropTarget>();
let seq = 1;

export function registerDropTarget(target: Omit<RegistryDropTarget, 'order'> & { order?: number }): () => void {
    const order = target.order ?? seq++;
    const entry: RegistryDropTarget = { ...target, order };
    targets.set(entry.id, entry);
    return () => {
        if (targets.get(entry.id) === entry) targets.delete(entry.id);
    };
}

export function hitTestDropTarget(
    point: { x: number; y: number },
    draggedId: string,
    draggedTag?: string,
): RegistryDropTarget | null {
    let best: RegistryDropTarget | null = null;
    for (const t of targets.values()) {
        if (t.acceptedElementIds && t.acceptedElementIds.length > 0 && !t.acceptedElementIds.includes(draggedId)) continue;
        if (t.acceptTag && t.acceptTag !== draggedTag) continue;
        const { x, y, width, height } = t.rectPct;
        const local = t.fromViewport?.(point) ?? point;
        let px = local.x, py = local.y;
        if (t.rotation) {
            const cx = x + width / 2, cy = y + height / 2;
            const rad = (-t.rotation * Math.PI) / 180;
            const measuredAspect = t.rotationAspect?.() ?? 1;
            const aspect = Number.isFinite(measuredAspect) && measuredAspect > 0 ? measuredAspect : 1;
            const dx = (local.x - cx) * aspect, dy = local.y - cy;
            px = cx + (dx * Math.cos(rad) - dy * Math.sin(rad)) / aspect;
            py = cy + dx * Math.sin(rad) + dy * Math.cos(rad);
        }
        if (px >= x && px <= x + width && py >= y && py <= y + height) {
            if (t.polygonPct && t.polygonPct.length >= 6) {
                const lx = width > 0 ? ((px - x) / width) * 100 : 0;
                const ly = height > 0 ? ((py - y) / height) * 100 : 0;
                if (!pointInPolygon(lx, ly, t.polygonPct)) continue;
            }
            if (!best || t.order > best.order) best = t;
        }
    }
    return best;
}
