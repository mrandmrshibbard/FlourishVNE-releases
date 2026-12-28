import type { VNID } from '../../types';
import { duplicateSceneContent } from '../../utils/duplicateContent';
import { unstackCommand } from './commandStackUtils';
import { CommandType, type VNCommand, type VNScene } from './types';

const branchOf = (command: VNCommand) => (command as { branchId?: string }).branchId;
const isBranchPart = (command: VNCommand) => command.type === CommandType.BranchElseIf || command.type === CommandType.BranchElse || command.type === CommandType.BranchEnd;

export function commandsToCopy(commands: readonly VNCommand[], selected: ReadonlySet<string>): VNCommand[] {
    const out: VNCommand[] = [];
    let wholeUntil = -1;
    commands.forEach((command, index) => {
        if (index <= wholeUntil) { out.push(command); return; }
        if (!selected.has(command.id) || isBranchPart(command)) return;
        out.push(command);
        if (command.type === CommandType.BranchStart) {
            wholeUntil = commands.findIndex((other, i) => i > index && other.type === CommandType.BranchEnd && branchOf(other) === branchOf(command));
        }
    });
    return out;
}

export function copyCommands(commands: readonly VNCommand[], fresh: () => string = () => `cmd-${crypto.randomUUID()}`): VNCommand[] {
    const scene = { id: 'copied-commands' as VNID, name: '', commands: [...commands] } as VNScene;
    const copies = duplicateSceneContent(scene, scene.id, fresh).commands;
    const members = new Map<string, number>();
    for (const { modifiers } of copies) if (modifiers?.stackId) members.set(modifiers.stackId, (members.get(modifiers.stackId) ?? 0) + 1);
    return copies.map(copy => members.get(copy.modifiers?.stackId ?? '') === 1 ? unstackCommand(copy) : copy);
}

export function placeBelow(commands: readonly VNCommand[], originals: readonly VNCommand[]): number {
    const last = originals[originals.length - 1], stack = last?.modifiers?.stackId;
    let at = commands.findIndex(command => command.id === last?.id);
    if (stack) commands.forEach((command, i) => { if (command.modifiers?.stackId === stack) at = Math.max(at, i); });
    return at < 0 ? commands.length : at + 1;
}
