import type { VNID } from '../../types';
import type { VNProject } from '../../types/project';
import type { VNCharacter } from './types';
import { characterEffectLabel, editGroupText } from '../dialogue-effects/groups';

const gid = () => Math.random().toString(36).substring(2, 9);

export function uniqueCharacterName(name: string, existingNames: string[]): string {
    const taken = new Set(existingNames.map(n => n.trim().toLowerCase()));
    const base = name.trim() || 'Character';
    if (!taken.has(base.toLowerCase())) return base;
    let n = 2;
    while (taken.has(`${base} (${n})`.toLowerCase())) n++;
    return `${base} (${n})`;
}

const INNER_REF_KEYS = ['animationId', 'poseId', 'layerId'] as const;

export function remapCharacterIds(
    character: VNCharacter,
    existingIds: Set<string>,
    newCharacterId?: string,
): { character: VNCharacter; idMap: Map<string, string> } {
    const c = structuredClone(character) as any;
    const idMap = new Map<string, string>();

    const mint = (prefix: string, oldId: string): string => {
        let id: string;
        do { id = `${prefix}-${gid()}`; } while (existingIds.has(id) || idMap.has(id));
        existingIds.add(id);
        idMap.set(oldId, id);
        return id;
    };
    const remapRecord = <T extends { id?: string }>(rec: Record<string, T> | undefined, prefix: string): Record<string, T> | undefined => {
        if (!rec) return rec;
        const out: Record<string, T> = {};
        for (const [oldId, entry] of Object.entries(rec)) {
            const nid = mint(prefix, oldId);
            out[nid] = entry;
            if (entry && typeof entry === 'object' && 'id' in (entry as any)) (entry as any).id = nid;
        }
        return out;
    };
    const mapped = (oldId: string | null | undefined): string | null =>
        (oldId && idMap.get(oldId)) || null;

    const oldCharacterId = c.id;
    if (newCharacterId && !existingIds.has(newCharacterId)) { existingIds.add(newCharacterId); idMap.set(c.id, newCharacterId); c.id = newCharacterId; }
    else c.id = mint('char', c.id);

    c.layers = remapRecord(c.layers, 'layer') ?? {};
    for (const layer of Object.values(c.layers) as any[]) {
        layer.assets = remapRecord(layer.assets, 'asset') ?? {};
    }
    if (c.expressions) c.expressions = remapRecord(c.expressions, 'expr');
    if (c.poses) c.poses = remapRecord(c.poses, 'pose');
    if (c.animations) c.animations = remapRecord(c.animations, 'anim');

    const remapKeys = (rec: Record<string, any> | undefined): Record<string, any> | undefined => {
        if (!rec) return rec;
        const out: Record<string, any> = {};
        for (const [k, v] of Object.entries(rec)) {
            const nk = idMap.get(k);
            if (nk) out[nk] = v;
        }
        return out;
    };
    for (const layer of Object.values(c.layers) as any[]) {
        if (layer.poseBoxes) layer.poseBoxes = remapKeys(layer.poseBoxes);
        for (const asset of Object.values(layer.assets) as any[]) {
            if (asset.poseArt) asset.poseArt = remapKeys(asset.poseArt);
            if (asset.poseBoxes) asset.poseBoxes = remapKeys(asset.poseBoxes);
        }
        if (Array.isArray(layer.clipTo)) {
            const clipTo = layer.clipTo.map((id: string) => id === '__base__' ? id : idMap.get(id)).filter(Boolean);
            if (clipTo.length) layer.clipTo = clipTo; else delete layer.clipTo;
        }
    }
    for (const expr of Object.values((c.expressions ?? {}) as Record<string, any>)) {
        const cfg: Record<string, any> = {};
        for (const [layerId, assetId] of Object.entries(expr.layerConfiguration ?? {})) {
            const nl = idMap.get(layerId);
            if (!nl) continue;
            cfg[nl] = assetId == null ? null : mapped(assetId as string);
        }
        expr.layerConfiguration = cfg;
    }
    for (const pose of Object.values((c.poses ?? {}) as Record<string, any>)) {
        if (pose.layerOrder) pose.layerOrder = pose.layerOrder.map((id: string) => idMap.get(id)).filter(Boolean);
        if (pose.hiddenLayers) pose.hiddenLayers = pose.hiddenLayers.map((id: string) => idMap.get(id)).filter(Boolean);
    }
    const owner = (o: any) => { if (!o.poseId || o.poseId === 'default') return; const n = idMap.get(o.poseId); if (n) o.poseId = n; else delete o.poseId; };
    for (const layer of Object.values(c.layers) as any[]) owner(layer);
    for (const expr of Object.values((c.expressions ?? {}) as Record<string, any>)) owner(expr);
    for (const anim of Object.values((c.animations ?? {}) as Record<string, any>)) owner(anim);
    if (c.startPoseId) { const n = idMap.get(c.startPoseId); if (n) c.startPoseId = n; else delete c.startPoseId; }
    for (const anim of Object.values((c.animations ?? {}) as Record<string, any>)) {
        for (const track of anim.tracks ?? []) {
            track.layerId = idMap.get(track.layerId) ?? '';
            for (const key of track.keys ?? []) {
                if (key.assetId != null) key.assetId = mapped(key.assetId);
            }
        }
    }
    const selfRefs = (node: any): void => {
        if (Array.isArray(node)) { node.forEach(selfRefs); return; }
        if (!node || typeof node !== 'object') return;
        if (node.characterId === oldCharacterId) {
            node.characterId = c.id;
            for (const k of INNER_REF_KEYS) if (typeof node[k] === 'string' && idMap.has(node[k])) node[k] = idMap.get(node[k]);
        }
        for (const v of Object.values(node)) if (v && typeof v === 'object') selfRefs(v);
    };
    for (const anim of Object.values((c.animations ?? {}) as Record<string, any>)) if (anim.clickActions) selfRefs(anim.clickActions);

    return { character: c as VNCharacter, idMap };
}

export function duplicateCharacterInProject(project: VNProject, characterId: VNID, name: string, newCharacterId?: VNID): { project: VNProject; characterId: VNID } | null {
    const original = project.characters?.[characterId];
    if (!original) return null;
    const taken = new Set<string>(Object.keys(project.characters));
    for (const ch of Object.values(project.characters) as VNCharacter[]) {
        for (const rec of [ch.layers, ch.expressions, ch.poses, ch.animations]) for (const id of Object.keys(rec ?? {})) taken.add(id);
    }
    const { character } = remapCharacterIds(original, taken, newCharacterId);
    for (const layer of Object.values(character.layers)) if (layer.outfitVariableId) delete layer.outfitVariableId;
    const others = (Object.values(project.characters) as VNCharacter[]).map(ch => characterEffectLabel(ch));
    const finalName = uniqueCharacterName(name, others);
    if (original.nameTextEffectGroups) {
        const edited = editGroupText(original.name, original.nameTextEffectGroups, finalName);
        character.name = edited.text;
        character.nameTextEffectGroups = edited.textEffectGroups;
    } else {
        character.name = finalName;
    }
    const characters: Record<VNID, VNCharacter> = {};
    for (const [id, ch] of Object.entries(project.characters)) {
        characters[id] = ch;
        if (id === characterId) characters[character.id] = character;
    }
    return { project: { ...project, characters }, characterId: character.id };
}
