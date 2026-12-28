import type { VNProject } from '../types/project';
import type { ProjectAction } from '../state/actions';
import type { VNCommand } from '../features/scene/types';
export interface BranchRemoval { before: VNProject; keep: ProjectAction; remove?: ProjectAction; beforeCommands: VNCommand[]; keepCommands: VNCommand[]; removeCommands?: VNCommand[]; }
export function reviewBranchRemoval(before: VNProject, candidate: VNProject, action: ProjectAction): BranchRemoval | undefined {
    if (action.type !== 'DELETE_COMMAND' && action.type !== 'DELETE_COMMON_EVENT_COMMAND') return;
    const scene = action.type === 'DELETE_COMMAND', id = scene ? action.payload.sceneId : action.payload.commonEventId;
    const original = scene ? before.scenes[id] : before.commonEvents?.[id], next = scene ? candidate.scenes[id] : candidate.commonEvents?.[id];
    if (!original || !next) return;
    const commands = Object.values(original.commands), index = action.payload.commandIndex, c = commands[index] as any;
    if (!c || !['BranchStart','BranchElseIf','BranchElse','BranchEnd'].includes(c.type)) return;
    const update = (list: VNCommand[]): ProjectAction => scene
        ? { type:'UPDATE_SCENE_COMMANDS',payload:{sceneId:id,commands:list} }
        : { type:'UPDATE_COMMON_EVENT',payload:{commonEventId:id,updates:{commands:list}} };
    let from = index, to = -1;
    if (c.type === 'BranchEnd') from = commands.findIndex((v:any,i)=>i<index&&v.type==='BranchStart'&&v.branchId===c.branchId);
    if (from >= 0) to = commands.findIndex((v:any,i)=>i>from&&v.branchId===c.branchId&&(v.type==='BranchEnd'||c.type!=='BranchStart'&&c.type!=='BranchEnd'&&['BranchElseIf','BranchElse'].includes(v.type)));
    const removeCommands = from >= 0 && to >= 0 ? commands.filter((_,i)=>i<from||i>=(['BranchStart','BranchEnd'].includes(c.type)?to+1:to)) : undefined;
    return { before, beforeCommands:commands, keepCommands:Object.values(next.commands), keep:update(Object.values(next.commands)), ...(removeCommands ? { removeCommands,remove:update(removeCommands) } : {}) };
}
