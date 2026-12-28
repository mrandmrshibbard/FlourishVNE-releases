import { characterEffectLabel } from '../dialogue-effects/groups';
import type { VNProject } from '../../types/project';
import type { VNID } from '../../types';

export interface AssetOption { value: string; label: string }
export interface AssetOptionGroup { label: string; options: AssetOption[] }

const byLabel = (a: AssetOption, b: AssetOption) => a.label.localeCompare(b.label);

const collectionGroup = (
    label: string,
    collection: Record<string, { id: VNID; name?: string }> | undefined,
): AssetOptionGroup | null => {
    const options = Object.values(collection || {})
        .map(a => ({ value: a.id, label: a.name || a.id }))
        .sort(byLabel);
    return options.length ? { label, options } : null;
};

export function assetOptionGroups(project: VNProject): AssetOptionGroup[] {
    const groups: AssetOptionGroup[] = [];

    for (const character of Object.values(project.characters || {}) as any[]) {
        for (const layer of Object.values(character?.layers || {}) as any[]) {
            const options = Object.values(layer?.assets || {})
                .map((a: any) => ({ value: a.id, label: a.name || a.id }))
                .sort(byLabel);
            if (options.length) groups.push({ label: `${characterEffectLabel(character)} — ${layer.name}`, options });
        }
    }

    for (const [label, collection] of [
        ['Backgrounds', project.backgrounds],
        ['Images', project.images],
        ['Videos', project.videos],
        ['Audio', project.audio],
    ] as const) {
        const group = collectionGroup(label, collection as any);
        if (group) groups.push(group);
    }

    return groups;
}

export function findAssetById(project: VNProject, id: unknown): { id: VNID; name: string } | null {
    if (typeof id !== 'string' || !id) return null;
    for (const collection of [project.backgrounds, project.images, project.videos, project.audio]) {
        const hit = (collection as any)?.[id];
        if (hit) return { id: hit.id, name: hit.name || hit.id };
    }
    for (const character of Object.values(project.characters || {}) as any[]) {
        for (const layer of Object.values(character?.layers || {}) as any[]) {
            const hit = layer?.assets?.[id];
            if (hit) return { id: hit.id, name: hit.name || hit.id };
        }
    }
    return null;
}

export const isAssetId = (project: VNProject, value: unknown): boolean => !!findAssetById(project, value);
