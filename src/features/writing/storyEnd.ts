import type { VNProject } from '../../types/project';
import type { VNCommand, VNScene } from '../scene/types';
import { CommandType } from '../scene/types';
import { UIActionType } from '../../types/shared';

const always = (c: { conditions?: unknown[] }) => !c.conditions?.length;
const played = (actions: unknown): any[] => Array.isArray(actions)
    ? actions.filter(a => a && always(a)).flatMap(a => a.type === UIActionType.RunActionList ? played(a.actions) : [a]) : [];

export function runsOffEnd(scene: VNScene | undefined): boolean {
    const cmds = (scene?.commands ?? []) as any[], seen = new Set<number>(), open = [0];
    const label = (id: string) => cmds.flatMap((c, i) => c.type === CommandType.Label && c.labelId === id ? [i] : []).slice(0, 1);
    const leaves = (a: any) => a.type === UIActionType.QuitToTitle || (a.type === UIActionType.JumpToScene
        && !(a.targetSceneId === scene?.id && a.sameScene && a.sameScene !== 'restart'));
    const after = (actions: unknown, next: number): number[] => {
        const list = played(actions), jump = list.find(a => a.type === UIActionType.JumpToLabel);
        return list.some(leaves) ? [] : jump ? label(jump.targetLabel) : [next];
    };
    while (open.length) {
        const i = open.pop()!, c = cmds[i];
        if (!c) return true;
        if (seen.has(i)) continue;
        seen.add(i);
        if (c.type === CommandType.BranchStart || c.type === CommandType.BranchElseIf || c.type === CommandType.BranchElse) {
            const marks = cmds.flatMap((p, k) => k >= i && p.branchId === c.branchId ? [k] : []), end = marks.find(k => cmds[k].type === CommandType.BranchEnd) ?? cmds.length;
            if (c.type !== CommandType.BranchStart) { open.push(end + 1); continue; }
            const parts = marks.filter(k => k < end), last = parts.findIndex(k => cmds[k].type === CommandType.BranchElse || always(cmds[k]));
            open.push(...(last < 0 ? [...parts, end] : parts.slice(0, last + 1)).map(k => k + 1));
            continue;
        }
        if (!always(c)) open.push(i + 1);
        if (c.type === CommandType.Jump || (c.type === CommandType.CreditRoll && c.onComplete === 'title')) continue;
        if (c.type === CommandType.JumpToLabel) open.push(...label(c.labelId));
        else if (c.type === CommandType.Choice && c.options?.length) {
            for (const o of c.options) open.push(...(o.actions ? after(o.actions, i + 1) : o.targetSceneId ? [] : [i + 1]));
            if (c.timeLimit > 0 && c.timeoutBehavior === 'actions') open.push(...after(c.timeoutActions, i + 1));
            if (c.emptyChoice && c.options.every((o: any) => !always(o))) open.push(...(c.emptyChoice.type === 'continue' ? [i + 1] : after(c.emptyChoice.option?.actions, i + 1)));
        } else open.push(i + 1);
    }
    return false;
}

export function sceneThatRunsOn(project: VNProject): VNScene | null {
    const last = Object.values(project.scenes ?? {}).at(-1);
    return last && runsOffEnd(last) ? last : null;
}

export const endStoryCommand = (id: string): VNCommand => ({
    id, type: CommandType.CreditRoll, entries: [], duration: 0.1, scrollSpeed: 100000, backgroundColor: '#00000000', textColor: '#FFFFFF', allowSkip: false, onComplete: 'title',
} as VNCommand);
