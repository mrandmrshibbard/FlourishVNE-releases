import { CommandType, type VNCommand } from './types';

export function branchEnds(commands: readonly VNCommand[]): Map<number, number> {
    const ends = new Map<number, number>(), nextEnd = new Map<string, number>();
    for (let i = commands.length - 1; i >= 0; i--) {
        const command = commands[i];
        if (command.type === CommandType.BranchEnd) nextEnd.set(command.branchId, i);
        else if (command.type === CommandType.BranchStart && nextEnd.has(command.branchId)) ends.set(i, nextEnd.get(command.branchId)!);
    }
    return ends;
}

export function ownRows(ends: ReadonlyMap<number, number>, from: number, to: number): number[] {
    const rows: number[] = [];
    for (let i = from; i < to; i++) {
        rows.push(i);
        const end = ends.get(i);
        if (end !== undefined && end < to) i = end;
    }
    return rows;
}
