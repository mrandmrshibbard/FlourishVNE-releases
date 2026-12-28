import type { VNProject } from '../../types/project';
import type { VisualTarget } from './types';
import { targetKey } from './model';
import { inventoryProjectReferences } from '../../utils/projectReferences';
import { actionSites } from '../dialogue-actions/actionWalk';
export type ControlOwner = { kind: 'global' | 'scene' | 'screen'; id?: string };
export function projectHasMovement(project: VNProject): boolean {
    return !!project.playerControls?.movements?.length || Object.values(project.scenes).some(s => s.playerControls?.movements?.length) || Object.values(project.uiScreens).some(s => s.playerControls?.movements?.length)
        || trackedTargets(project).anyMovement || trackedTargets(project).carry;
}

const trackedCache = new WeakMap<object, { byOwner: Map<string, Set<string>>; anyMovement: boolean; carry: boolean }>();
export function trackedTargets(project: VNProject) {
    const cached = trackedCache.get(project); if (cached) return cached;
    const byOwner = new Map<string, Set<string>>(); let anyMovement = false, carry = false;
    const add = (slot: string, target: unknown) => { if (!validVisualTarget(target)) return; if (!byOwner.has(slot)) byOwner.set(slot, new Set()); byOwner.get(slot)!.add(targetKey(target)); };
    const picks = (c: any, slot: string) => { if (c?.type !== 'PickUp') return; carry = true; if (c.characterId) add(slot, { kind: 'character', characterId: c.characterId }); if (c.carried) add(slot, c.carried); };
    const scan = (commands: any[] | undefined, slot: string) => { for (const c of commands ?? []) picks(c, slot); for (const c of commands ?? []) if (c?.type === 'ShowHotSpot') {
        if (c.follow && c.trigger !== 'drag-drop') add(slot, c.follow);
        if (c.trigger === 'arrival' && c.arrival?.anyMovement) { anyMovement = true; add(slot, c.arrival.target); }
    } };
    const followed = (movements: any[] | undefined, slot: string) => { for (const m of movements ?? []) if ((m?.driver === 'follow' || m?.driver === 'chase') && m.followTarget) add(slot, m.followTarget); };
    for (const scene of Object.values(project.scenes ?? {})) followed(scene.playerControls?.movements, 'scene:' + scene.id);
    followed(project.playerControls?.movements, 'scene:*');
    for (const screen of Object.values(project.uiScreens ?? {})) followed((screen as any).playerControls?.movements, 'screen:' + screen.id);
    for (const scene of Object.values(project.scenes ?? {})) scan(scene.commands, 'scene:' + scene.id);
    for (const event of Object.values(project.commonEvents ?? {})) scan(event.commands, 'scene:*');
    for (const screen of Object.values(project.uiScreens ?? {})) for (const el of Object.values<any>(screen.elements ?? {}))
        if (el?.type === 'HotSpot' && el.trigger === 'arrival' && el.arrival?.anyMovement) { anyMovement = true; add('screen:' + screen.id, el.arrival.target); }
    for (const site of actionSites(project)) picks(site.action, 'scene:*');
    const result = { byOwner, anyMovement, carry }; trackedCache.set(project, result); return result;
}
export function isTrackedTarget(project: VNProject, owner: { kind: 'scene' | 'screen'; id: string }, target: VisualTarget) {
    const { byOwner } = trackedTargets(project), key = targetKey(target);
    return !!byOwner.get(owner.kind + ':' + owner.id)?.has(key) || owner.kind === 'scene' && !!byOwner.get('scene:*')?.has(key);
}
export function commandTarget(project: VNProject, commandId: string, sceneId: string): VisualTarget {
    const event = Object.values(project.commonEvents ?? {}).find(e => e.commands.some(c => c.id === commandId));
    return { kind: 'command', commandId, ...(event ? { commonEventId: event.id } : { sceneId }) };
}
export function movementTargets(project: VNProject, owner: ControlOwner) {
    const rows: { target: VisualTarget; name: string; imageId?: string; commandIndex?: number; location?: (string|number)[] }[] = [];
    if (owner.kind === 'scene') for (const site of actionSites(project)) {
        const a = site.action as any;
        if (a.type !== 'ShowCharacter' || a.destination !== 'scene' || site.path[0] === 'scenes' && site.path[1] !== owner.id) continue;
        const target: VisualTarget = { kind: 'character', characterId: a.characterId ?? '', ...(a.characterSource === 'player' ? { characterSource: 'player' } : {}) };
        if (!rows.some(r => targetKey(r.target) === targetKey(target))) rows.push({ target,
            name: a.characterSource === 'player' ? 'playerCharacter' : project.characters[a.characterId]?.name ?? 'missingTarget', location: site.path });
    }
    if (owner.kind === 'scene' || owner.kind === 'screen') {
        const add = (commands: any[], source: { sceneId?: string; commonEventId?: string }, prefix = '') => commands.forEach((c, index) => {
            if (c.type === 'ShowCharacter' || c.type === 'PlayCharacterAnimation') {
                const target: VisualTarget = { kind: 'character', characterId: c.characterId ?? '', ...(c.characterSource === 'player' ? { characterSource: 'player' } : {}) };
                if (!rows.some(r => targetKey(r.target) === targetKey(target))) rows.push({ target, name: c.characterSource === 'player' ? 'playerCharacter' : project.characters[c.characterId]?.name ?? 'missingTarget', commandIndex: source.sceneId ? index : undefined, location: [source.commonEventId?'commonEvents':'scenes',source.commonEventId ?? source.sceneId!, 'commands',index] });
            }
            if (c.type === 'ShowImage' || c.type === 'PlayMovie' && c.displayMode === 'overlay') rows.push({ target: { kind: 'command', commandId: c.id, ...source }, name: `${prefix}${index + 1}. ${c.name || (c.type === 'ShowImage' ? project.images[c.imageId]?.name || project.backgrounds[c.imageId]?.name : project.videos[c.videoId]?.name) || c.type}`, imageId: c.imageId, commandIndex: source.sceneId ? index : undefined, location: [source.commonEventId?'commonEvents':'scenes',source.commonEventId ?? source.sceneId!,'commands',index] });
        });
        if(owner.kind==='scene')add(project.scenes[owner.id!]?.commands ?? [], { sceneId: owner.id });
        for (const event of Object.values(project.commonEvents ?? {})) add(event.commands, { commonEventId: event.id }, event.name + ' · ');
    }
    if (owner.kind === 'screen') for (const el of Object.values(project.uiScreens[owner.id!]?.elements ?? {})) {
        if (['Image', 'CharacterPreview', 'draggableImageElement'].includes(el.type)) rows.push({ target: { kind: 'element', screenId: owner.id!, elementId: el.id }, name: el.name, imageId: (el as any).image?.id, location:['uiScreens',owner.id!,'elements',el.id] });
    }
    for (const v of Object.values(project.controlVisuals ?? {})) if (v.owner.kind === 'project' || v.owner.kind === 'event' || v.owner.kind === owner.kind && (v.owner.kind === 'scene' ? v.owner.sceneId : v.owner.kind === 'screen' ? v.owner.screenId : '') === owner.id) rows.push({ target: { kind: 'visual', visualId: v.id }, name: v.name, imageId: v.imageId });
    return rows;
}
export function movementLocation(project:VNProject, row:ReturnType<typeof movementTargets>[number]) {
    if(row.location)return row.location;
    if(row.target.kind!=='visual')return undefined;
    const visualId=row.target.visualId;
    return inventoryProjectReferences(project).references.find(r=>r.target.category==='controlVisuals' && r.target.id===visualId && !r.path.includes('movements') && ['scenes','uiScreens','commonEvents','playerControls'].includes(String(r.path[0])))?.path;
}
export function validVisualTarget(value: any): value is VisualTarget {
    const id = (v: any) => typeof v === 'string' && !!v && v.length <= 512 && !['__proto__', 'constructor', 'prototype'].includes(v);
    return !!value && (value.kind === 'character' && (id(value.characterId) || value.characterSource === 'player') && (value.characterSource === undefined || ['fixed', 'player'].includes(value.characterSource))
        || value.kind === 'command' && id(value.commandId) && (id(value.sceneId) || id(value.commonEventId))
        || value.kind === 'element' && id(value.elementId) && id(value.screenId)
        || value.kind === 'visual' && id(value.visualId));
}
export function targetExists(project: VNProject, target: VisualTarget): boolean {
    switch (target.kind) {
        case 'character': return target.characterSource === 'player' || !!project.characters[target.characterId];
        case 'element': return !!project.uiScreens[target.screenId]?.elements[target.elementId];
        case 'visual': return !!project.controlVisuals?.[target.visualId];
        case 'command': return !!(target.commonEventId ? project.commonEvents?.[target.commonEventId] : project.scenes[target.sceneId ?? ''])?.commands.some(c => c.id === target.commandId);
    }
}
