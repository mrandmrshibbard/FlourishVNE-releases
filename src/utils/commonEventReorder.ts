import { VNCommand, CommandType } from '../features/scene/types';

export function isReorderableCommand(cmd: VNCommand): boolean {
    return cmd.type !== CommandType.BranchElseIf && cmd.type !== CommandType.BranchElse;
}

export function commandBlockRange(commands: VNCommand[], index: number): [number, number] {
    const cmd = commands[index] as any;
    if (!cmd) return [index, index];
    if (cmd.type === CommandType.BranchStart && cmd.branchId) {
        const end = commands.findIndex((c: any, i) => i > index && c.type === CommandType.BranchEnd && c.branchId === cmd.branchId);
        return end === -1 ? [index, index] : [index, end];
    }
    if (cmd.type === CommandType.BranchEnd && cmd.branchId) {
        const start = commands.findIndex((c: any) => c.type === CommandType.BranchStart && c.branchId === cmd.branchId);
        return (start === -1 || start > index) ? [index, index] : [start, index];
    }
    return [index, index];
}

export function moveCommonEventCommand(commands: VNCommand[], fromIndex: number, toIndex: number): VNCommand[] | null {
    if (fromIndex < 0 || fromIndex >= commands.length) return null;
    if (!isReorderableCommand(commands[fromIndex])) return null;
    const [start, end] = commandBlockRange(commands, fromIndex);
    const blockLen = end - start + 1;
    const target = Math.max(0, Math.min(commands.length, toIndex));
    if (target >= start && target <= end + 1) return null;
    const next = commands.slice();
    const block = next.splice(start, blockLen);
    const insertAt = target > end ? target - blockLen : target;
    next.splice(insertAt, 0, ...block);
    return next;
}

export function stepCommonEventCommand(commands: VNCommand[], index: number, dir: 1 | -1): VNCommand[] | null {
    const [start, end] = commandBlockRange(commands, index);
    if (dir === -1) {
        if (start === 0) return null;
        const [prevStart] = commandBlockRange(commands, start - 1);
        return moveCommonEventCommand(commands, index, prevStart);
    }
    if (end === commands.length - 1) return null;
    const [, nextEnd] = commandBlockRange(commands, end + 1);
    return moveCommonEventCommand(commands, index, nextEnd + 1);
}
