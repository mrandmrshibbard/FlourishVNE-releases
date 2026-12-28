import type { VNID } from '../../types';
import type { VNProject } from '../../types/project';
import type { VNCharacter, VNCharacterAnimation, VNCharacterExpression, VNCharacterLayer, VNCharacterPose } from './types';
import { CLIP_BASE } from './clipping';
import { DEFAULT_POSE_OWNER } from './poseVersions';

export function removeLayerLinks(character: VNCharacter, ids: ReadonlySet<VNID>): VNCharacter {
    if (!ids.size) return character;
    let next: VNCharacter = character;
    const edit = () => (next === character ? (next = { ...character }) : next);

    let expressions: Record<VNID, VNCharacterExpression> | null = null;
    for (const [id, e] of Object.entries(character.expressions ?? {})) {
        const config = e?.layerConfiguration;
        if (!config || !Object.keys(config).some(k => ids.has(k))) continue;
        (expressions ??= { ...character.expressions })[id] = { ...e, layerConfiguration: Object.fromEntries(Object.entries(config).filter(([k]) => !ids.has(k))) };
    }
    if (expressions) edit().expressions = expressions;

    let animations: Record<VNID, VNCharacterAnimation> | null = null;
    for (const [id, a] of Object.entries(character.animations ?? {})) {
        if (!a?.tracks?.some(t => t?.layerId && ids.has(t.layerId))) continue;
        (animations ??= { ...character.animations })[id] = { ...a, tracks: a.tracks.filter(t => !(t?.layerId && ids.has(t.layerId))) };
    }
    if (animations) edit().animations = animations;

    let layers: Record<VNID, VNCharacterLayer> | null = null;
    for (const [id, l] of Object.entries(character.layers ?? {})) {
        if (!l?.clipTo?.some(c => ids.has(c))) continue;
        const clipTo = l.clipTo.filter(c => !ids.has(c));
        const copy: VNCharacterLayer = { ...l, clipTo };
        if (!clipTo.length) delete copy.clipTo;
        (layers ??= { ...character.layers })[id] = copy;
    }
    if (layers) edit().layers = layers;

    let poses: Record<VNID, VNCharacterPose> | null = null;
    for (const [id, p] of Object.entries(character.poses ?? {})) {
        const inOrder = p?.layerOrder?.some(l => ids.has(l)), inHidden = p?.hiddenLayers?.some(l => ids.has(l));
        if (!inOrder && !inHidden) continue;
        const copy: VNCharacterPose = { ...p };
        if (inOrder) { const order = p.layerOrder!.filter(l => !ids.has(l)); if (order.length) copy.layerOrder = order; else delete copy.layerOrder; }
        if (inHidden) { const hidden = p.hiddenLayers!.filter(l => !ids.has(l)); if (hidden.length) copy.hiddenLayers = hidden; else delete copy.hiddenLayers; }
        (poses ??= { ...character.poses })[id] = copy;
    }
    if (poses) edit().poses = poses;

    return next;
}

export function removeLayersFromCharacter(character: VNCharacter, ids: ReadonlySet<VNID>): VNCharacter {
    const gone = new Set([...ids].filter(id => character.layers?.[id]));
    if (!gone.size) return character;
    const linked = removeLayerLinks(character, gone);
    return { ...linked, layers: Object.fromEntries(Object.entries(linked.layers).filter(([id]) => !gone.has(id))) };
}

export function leftoverLayerIds(character: VNCharacter): Set<VNID> {
    const has = (id: string) => !!character.layers?.[id];
    const out = new Set<VNID>();
    for (const e of Object.values(character.expressions ?? {})) for (const id of Object.keys(e?.layerConfiguration ?? {})) if (!has(id)) out.add(id);
    for (const a of Object.values(character.animations ?? {})) for (const t of a?.tracks ?? []) if (t?.layerId && !has(t.layerId)) out.add(t.layerId);
    for (const l of Object.values(character.layers ?? {})) for (const id of l?.clipTo ?? []) if (id !== CLIP_BASE && !has(id)) out.add(id);
    for (const p of Object.values(character.poses ?? {})) for (const id of [...(p?.layerOrder ?? []), ...(p?.hiddenLayers ?? [])]) if (!has(id)) out.add(id);
    return out;
}

export function removePoseArt(character: VNCharacter, poseIds: ReadonlySet<string>): VNCharacter {
    if (!poseIds.size) return character;
    const without = <T,>(rec: Record<string, T> | undefined) => {
        if (!rec || !Object.keys(rec).some(k => poseIds.has(k))) return null;
        const kept = Object.fromEntries(Object.entries(rec).filter(([k]) => !poseIds.has(k)));
        return Object.keys(kept).length ? kept : undefined;
    };
    let layers: Record<VNID, VNCharacterLayer> | null = null;
    for (const [id, layer] of Object.entries(character.layers ?? {})) {
        if (!layer) continue;
        let next: VNCharacterLayer = layer;
        const boxes = without(layer.poseBoxes);
        if (boxes !== null) { next = { ...next }; if (boxes) next.poseBoxes = boxes; else delete next.poseBoxes; }
        let assets: VNCharacterLayer['assets'] | null = null;
        for (const [assetId, asset] of Object.entries(layer.assets ?? {})) {
            const art = without(asset?.poseArt), assetBoxes = without(asset?.poseBoxes);
            if (art === null && assetBoxes === null) continue;
            const copy = { ...asset };
            if (art !== null) { if (art) copy.poseArt = art; else delete copy.poseArt; }
            if (assetBoxes !== null) { if (assetBoxes) copy.poseBoxes = assetBoxes; else delete copy.poseBoxes; }
            (assets ??= { ...layer.assets })[assetId] = copy;
        }
        if (assets) next = { ...next, assets };
        if (next !== layer) (layers ??= { ...character.layers })[id] = next;
    }
    return layers ? { ...character, layers } : character;
}

export function leftoverPoseIds(character: VNCharacter): Set<string> {
    const out = new Set<string>();
    const check = (rec?: Record<string, unknown>) => { for (const k of Object.keys(rec ?? {})) if (k !== DEFAULT_POSE_OWNER && !character.poses?.[k]) out.add(k); };
    for (const layer of Object.values(character.layers ?? {})) {
        if (!layer) continue;
        check(layer.poseBoxes);
        for (const asset of Object.values(layer.assets ?? {})) { check(asset?.poseArt); check(asset?.poseBoxes); }
    }
    return out;
}

export function migrateCharacterLeftovers(project: VNProject): VNProject {
    let characters: Record<VNID, VNCharacter> | null = null;
    for (const [id, c] of Object.entries(project.characters ?? {})) {
        if (!c || typeof c !== 'object' || !c.layers) continue;
        const layersGone = leftoverLayerIds(c), posesGone = leftoverPoseIds(c);
        if (!layersGone.size && !posesGone.size) continue;
        (characters ??= { ...project.characters })[id] = removePoseArt(removeLayerLinks(c, layersGone), posesGone);
    }
    return characters ? { ...project, characters } : project;
}

export function isOwnPoseArtPath(path: ReadonlyArray<string | number>): boolean {
    if (path[0] !== 'characters' || path[2] !== 'layers') return false;
    if (path.length === 6) return path[4] === 'poseBoxes';
    return path.length === 8 && path[4] === 'assets' && (path[6] === 'poseArt' || path[6] === 'poseBoxes');
}

export function isOwnLayerLinkPath(path: ReadonlyArray<string | number>): boolean {
    if (path[0] !== 'characters') return false;
    const [, , field, , sub, , leaf, , leaf2] = path;
    if (field === 'expressions') return sub === 'layerConfiguration' && path.length === 6;
    if (field === 'animations') return sub === 'tracks' && ((path.length === 7 && leaf === 'layerId') || (path.length === 9 && leaf === 'keys' && leaf2 === 'assetId'));
    if (field === 'poses') return (sub === 'layerOrder' || sub === 'hiddenLayers') && path.length === 6;
    return false;
}
