import type { VNID } from '../../types';
import type { VNCharacter, VNLayerBox } from './types';

export const CLIP_BASE = '__base__';

type Layers = Pick<VNCharacter, 'layers'>;

export function clipTargets(char: Layers, layerId: VNID): VNID[] {
    const raw = char.layers?.[layerId]?.clipTo;
    if (!raw?.length) return [];
    return raw.filter((id, i) => raw.indexOf(id) === i && id !== layerId && (id === CLIP_BASE || !!char.layers?.[id]));
}

export function hasClipping(char: Layers | null | undefined): boolean {
    return !!char && Object.values(char.layers || {}).some(l => (l.clipTo?.length ?? 0) > 0);
}

export function clipsOnto(char: Layers, from: VNID, onto: VNID, seen: Set<VNID> = new Set()): boolean {
    if (from === CLIP_BASE || seen.has(from)) return false;
    seen.add(from);
    return (char.layers?.[from]?.clipTo ?? []).some(id => id === onto || clipsOnto(char, id, onto, seen));
}

export interface ClipSource { layerId: VNID | null; url: string; box?: VNLayerBox | null }

export interface ClipGroup { box: VNLayerBox | null; urls: string[] }

const boxKey = (b?: VNLayerBox | null) =>
    b ? [b.x, b.y, b.width, b.height, b.rotation || 0, b.flipH ? 1 : 0].join(',') : 'full';

export function clipGroupsFor(char: Layers, layerId: VNID | null | undefined, sources: ClipSource[]): ClipGroup[] | null {
    if (!layerId) return null;
    const targets = clipTargets(char, layerId);
    if (!targets.length) return null;
    const groups: ClipGroup[] = [];
    for (const target of targets) {
        const src = sources.find(s => (target === CLIP_BASE ? s.layerId === null : s.layerId === target));
        if (!src?.url) continue;
        const key = boxKey(src.box);
        let group = groups.find(g => boxKey(g.box) === key);
        if (!group) groups.push(group = { box: src.box ?? null, urls: [] });
        group.urls.push(src.url);
    }
    return groups;
}

export function clipGroupsForStack(char: Layers | null | undefined, pieces: ClipSource[]): Array<ClipGroup[] | null> | null {
    if (!char || !hasClipping(char)) return null;
    return pieces.map(p => clipGroupsFor(char, p.layerId, pieces));
}
