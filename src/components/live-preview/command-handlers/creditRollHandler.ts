
import { CreditRollCommand } from '../../../features/scene/types';
import { CommandContext, CommandResult } from './types';

export function handleCreditRoll(
    command: CreditRollCommand,
    _ctx: CommandContext
): CommandResult {
    return { advance: false };
}
