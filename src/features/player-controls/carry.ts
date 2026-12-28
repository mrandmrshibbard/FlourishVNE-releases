import type { VNProject } from '../../types/project';
import type { VisualTarget } from './types';
import { movementTargets } from './movementTargets';
import { targetKey } from './model';

export interface CarryOption { target: VisualTarget; label: string; key: string }

export function carryOptions(project: VNProject, sceneId?: string): CarryOption[] {
    const out: CarryOption[] = [], seen = new Set<string>();
    const push = (target: VisualTarget, label: string) => { const key = targetKey(target); if (seen.has(key)) return; seen.add(key); out.push({ target, label, key }); };
    for (const c of Object.values(project.characters ?? {}) as any[]) push({ kind: 'character', characterId: c.id }, c.name || c.id);
    const scenes = sceneId ? [project.scenes[sceneId]].filter(Boolean) : Object.values(project.scenes ?? {});
    for (const scene of scenes as any[]) for (const row of movementTargets(project, { kind: 'scene', id: scene.id })) {
        if (row.target.kind !== 'command') continue;
        push(row.target, sceneId || row.target.commonEventId ? row.name : `${scene.name} · ${row.name}`);
    }
    return out;
}

export function carriedLabel(project: VNProject, target: VisualTarget | undefined): string {
    if (!target) return '?';
    if (target.kind === 'character') return (project.characters?.[target.characterId] as any)?.name || '?';
    if (target.kind === 'command') {
        for (const scene of [...Object.values(project.scenes ?? {}), ...Object.values(project.commonEvents ?? {})] as any[]) {
            const c = scene.commands?.find((x: any) => x.id === target.commandId);
            if (c) return c.name || (project.images?.[c.imageId] as any)?.name || (project.backgrounds?.[c.imageId] as any)?.name || (project.videos?.[c.videoId] as any)?.name || '🖼';
        }
    }
    return '?';
}
