import { VNCommand, CommandModifiers, BLOCKING_COMMAND_TYPES, UNPREDICTABLE_ASYNC_COMMANDS } from './types';

export function canRunAsync(commandType: string): boolean {
    return !BLOCKING_COMMAND_TYPES.includes(commandType as any);
}

export function hasUnpredictableAsyncBehavior(commandType: string): boolean {
    return UNPREDICTABLE_ASYNC_COMMANDS.includes(commandType as any);
}

export interface CommandStack {
    stackId: string | null;
    commands: VNCommand[];
    isStacked: boolean;
}

export function groupCommandsIntoStacks(commands: VNCommand[]): CommandStack[] {
    const stacks: CommandStack[] = [];
    const stackMap = new Map<string, { commands: VNCommand[], firstIndex: number }>();
    const processedCommands = new Set<VNCommand>();
    
    commands.forEach((command, index) => {
        const stackId = command.modifiers?.stackId;
        
        if (stackId) {
            if (!stackMap.has(stackId)) {
                stackMap.set(stackId, { commands: [], firstIndex: index });
            }
            stackMap.get(stackId)!.commands.push(command);
            processedCommands.add(command);
        }
    });
    
    commands.forEach((command, index) => {
        const stackId = command.modifiers?.stackId;
        
        if (stackId) {
            const stackData = stackMap.get(stackId);
            if (stackData && stackData.firstIndex === index) {
                const stackCommands = stackData.commands.sort((a, b) => {
                    const orderA = a.modifiers?.stackOrder ?? 0;
                    const orderB = b.modifiers?.stackOrder ?? 0;
                    return orderA - orderB;
                });
                
                stacks.push({
                    stackId,
                    commands: stackCommands,
                    isStacked: true,
                });
            }
        } else {
            stacks.push({
                stackId: null,
                commands: [command],
                isStacked: false,
            });
        }
    });
    
    return stacks;
}

export function generateStackId(): string {
    return `stack-${Math.random().toString(36).substring(2, 9)}`;
}

export function canStackCommands(commands: VNCommand[]): { canStack: boolean; reason?: string } {
    if (commands.length < 2) {
        return { canStack: false, reason: 'Need at least 2 commands to stack' };
    }
    
    for (const cmd of commands) {
        if (!canRunAsync(cmd.type)) {
            return { 
                canStack: false, 
                reason: `"${cmd.type}" cannot run in parallel as it blocks execution` 
            };
        }
    }
    
    return { canStack: true };
}

const OWN_TICK_ON_A_ROW = new Set<string>(['ShowMiniGame', 'ShowMap', 'CreditRoll']);

export function stackCommands(commands: VNCommand[], existingStackId?: string): VNCommand[] {
    const stackId = existingStackId || generateStackId();
    
    return commands.map((cmd, index) => ({
        ...cmd,
        modifiers: {
            ...cmd.modifiers,
            ...(OWN_TICK_ON_A_ROW.has(cmd.type) ? {} : { runAsync: true }),
            stackId,
            stackOrder: index,
        },
    }));
}

export function unstackCommand(command: VNCommand): VNCommand {
    const { modifiers, ...rest } = command;
    if (!modifiers) return command;
    
    const { stackId, stackOrder, runAsync, ...remainingModifiers } = modifiers;
    
    return {
        ...rest,
        modifiers: Object.keys(remainingModifiers).length > 0 ? remainingModifiers : undefined,
    };
}

export function isCommandStacked(command: VNCommand): boolean {
    return !!command.modifiers?.stackId;
}
