import { VNProject } from '../types/project';
import { VNID } from '../types';
import { CommandType, VNCommand, BranchStartCommand, BranchEndCommand } from '../features/scene/types';

export function migrateItemCountVariableBounds(project: VNProject): VNProject {
    if (!project || !project.variables) return project;
    if (!project.items && !project.itemCollections) return project;

    let changed = false;
    const variables = { ...project.variables };

    const ensureNumberVar = (id: VNID | undefined, name: string, internal: boolean) => {
        if (!id) return;
        const existing = variables[id];
        if (!existing) return;
        if (existing.type === 'number' && existing.min === undefined) {
            variables[id] = { ...existing, min: 0 };
            changed = true;
        }
    };

    for (const item of Object.values(project.items || {})) {
        if (item?.countVariableId) ensureNumberVar(item.countVariableId, item.name || 'Item', false);
    }
    for (const collection of Object.values(project.itemCollections || {})) {
        const entryList = (Array.isArray(collection?.entries)
            ? collection.entries
            : Object.values(collection?.entries || {})) as typeof collection.entries;
        for (const entry of entryList) {
            if (entry?.countVariableId) {
                const itemName = project.items?.[entry.itemId]?.name || 'Item';
                ensureNumberVar(entry.countVariableId, `${itemName} — ${collection.name || 'List'}`, true);
            }
        }
    }

    return changed ? { ...project, variables } : project;
}

export function migrateStatVariables(project: VNProject): VNProject { return project; }

export function repairOrphanBranchMarkers(project: VNProject): VNProject {
    if (!project?.scenes) return project;
    let changedAny = false;
    const newScenes = { ...project.scenes };
    for (const sceneId in project.scenes) {
        const scene = project.scenes[sceneId];
        const cmds = Object.values(scene?.commands??{});
        if (!cmds.length) continue;
        const endIds = new Set<VNID>();
        for (const c of cmds) {
            if (c.type === CommandType.BranchEnd) endIds.add((c as BranchEndCommand).branchId);
        }
        let changed = false;
        const out: VNCommand[] = [];
        for (const c of cmds) {
            out.push(c);
            if (c.type === CommandType.BranchStart) {
                const bid = (c as BranchStartCommand).branchId;
                if (bid && !endIds.has(bid)) {
                    out.push({ id: `cmd-${Math.random().toString(36).substring(2, 9)}`, type: CommandType.BranchEnd, branchId: bid } as VNCommand);
                    endIds.add(bid);
                    changed = true;
                }
            }
        }
        if (changed) { newScenes[sceneId] = { ...scene, commands: out }; changedAny = true; }
    }
    return changedAny ? { ...project, scenes: newScenes } : project;
}

export function migrateVariableDefaults(project: VNProject): VNProject {
    if (!project?.variables) return project;
    let changed = false;
    const variables: typeof project.variables = { ...project.variables };
    for (const [id, v] of Object.entries(project.variables)) {
        if (!v || typeof v !== 'object') continue;
        if ((v as any).defaultValue !== undefined) continue;
        const t = (v as any).type;
        const raw = (v as any).initialValue;
        let def: string | number | boolean;
        if (t === 'boolean') {
            def = typeof raw === 'boolean' ? raw
                : typeof raw === 'string' ? ['true', '1', 'yes'].includes(raw.trim().toLowerCase())
                : typeof raw === 'number' ? raw !== 0
                : false;
        } else if (t === 'number') {
            const n = typeof raw === 'number' ? raw : parseFloat(String(raw));
            def = Number.isFinite(n) ? n : 0;
        } else {
            def = raw === undefined || raw === null ? '' : String(raw);
        }
        variables[id] = { ...(v as any), defaultValue: def };
        changed = true;
    }
    return changed ? { ...project, variables } : project;
}
