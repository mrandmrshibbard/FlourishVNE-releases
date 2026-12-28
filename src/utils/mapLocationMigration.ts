import { VNProject } from '../types/project';
import { UIActionType } from '../types/shared';

export function migrateMapLocationActions(project: VNProject): VNProject {
    const maps = project.maps;
    if (!maps) return project;
    let anyChanged = false;
    const nextMaps: Record<string, any> = {};
    for (const [mapId, map] of Object.entries(maps)) {
        const locations = (map as any)?.locations;
        if (!Array.isArray(locations)) { nextMaps[mapId] = map; continue; }
        let mapChanged = false;
        const nextLocations = locations.map((loc: any) => {
            if (!loc || !loc.targetSceneId) return loc;
            const actions = Array.isArray(loc.actions) ? [...loc.actions] : [];
            const alreadyJumps = actions.some((a: any) => a && a.type === UIActionType.JumpToScene && a.targetSceneId === loc.targetSceneId);
            if (!alreadyJumps) actions.push({ type: UIActionType.JumpToScene, targetSceneId: loc.targetSceneId });
            mapChanged = true;
            const { targetSceneId, ...rest } = loc;
            return { ...rest, actions };
        });
        if (mapChanged) { anyChanged = true; nextMaps[mapId] = { ...(map as any), locations: nextLocations }; }
        else nextMaps[mapId] = map;
    }
    return anyChanged ? ({ ...project, maps: nextMaps } as VNProject) : project;
}
