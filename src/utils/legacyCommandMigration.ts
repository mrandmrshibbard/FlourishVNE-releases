
import { VNProject } from '../types/project';

const RETIRED_COMMAND_TYPES = new Set<string>(['ShowdraggableImageElement', 'HidedraggableImageElement']);

function stripCommands<T extends { type: string }>(commands: T[] | undefined): T[] | undefined {
    if (!commands || commands.length === 0) return commands;
    let hasRetired = false;
    for (const c of commands) {
        if (RETIRED_COMMAND_TYPES.has(c.type)) { hasRetired = true; break; }
    }
    if (!hasRetired) return commands;
    return commands.filter(c => !RETIRED_COMMAND_TYPES.has(c.type));
}

export function migrateProjectRemoveLegacyCommands(project: VNProject): VNProject {
    if (!project) return project;
    let changed = false;

    let scenes = project.scenes;
    if (scenes) {
        const next: typeof scenes = {} as any;
        for (const [id, scene] of Object.entries(scenes)) {
            if (!scene || typeof scene !== 'object') { next[id as keyof typeof scenes] = scene as any; continue; }
            const stripped = stripCommands((scene as any).commands);
            if (stripped !== (scene as any).commands) {
                changed = true;
                next[id as keyof typeof scenes] = { ...(scene as any), commands: stripped } as any;
            } else {
                next[id as keyof typeof scenes] = scene as any;
            }
        }
        scenes = next;
    }

    let commonEvents = (project as any).commonEvents;
    if (commonEvents) {
        const next: Record<string, any> = {};
        for (const [id, ce] of Object.entries(commonEvents as Record<string, any>)) {
            const stripped = stripCommands(ce?.commands);
            if (stripped !== ce?.commands) {
                changed = true;
                next[id] = { ...ce, commands: stripped };
            } else {
                next[id] = ce;
            }
        }
        commonEvents = next;
    }

    if (!changed) return project;
    return { ...project, scenes, ...(commonEvents ? { commonEvents } : {}) } as VNProject;
}
