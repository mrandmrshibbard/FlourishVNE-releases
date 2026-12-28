import { GiveItemCommand, UseItemCommand, DestroyItemCommand, RestockCollectionCommand, BuyItemCommand, SellItemCommand, CommandType } from '../../../features/scene/types';
import { UIActionType } from '../../../types/shared';
import { CommandContext, CommandResult } from './types';
import { diceOf } from '../../../utils/dice';
import { normalizeSetVariableOperatorByType, calculateVariableValue, resolveSetVariableValue } from '../../../utils/variableUtils';
import { computeCollectionRestock } from '../../../features/items/restock';
import type {VNUIAction} from '../../../types/shared';

const checkedActionResult = (command: UseItemCommand | BuyItemCommand | SellItemCommand): CommandResult => ({
    advance: true,
    updates: {pendingUIActions: [{action: {...command, type: command.type as unknown as UIActionType} as unknown as VNUIAction, resumeAtCurrent: true}]},
});

type ItemCommand = GiveItemCommand | UseItemCommand | DestroyItemCommand;

export const handleItemCommand = (command: ItemCommand, context: CommandContext): CommandResult => {
    const { project, playerState } = context;
    if (command.type === CommandType.UseItem) return checkedActionResult(command);
    const item = project.items?.[command.itemId];
    if (!item) return { advance: true, updates: {} };

    const vars: Record<string, string | number | boolean> = { ...playerState.variables };
    const countVar = project.variables[item.countVariableId];
    const clamp = (n: number): number => {
        const min = (countVar as any)?.min ?? 0;
        const max = (countVar as any)?.max;
        let v = Math.max(min, n);
        if (max !== undefined) v = Math.min(max, v);
        return v;
    };
    const cur = Number(vars[item.countVariableId] ?? 0);

    if (command.type === CommandType.GiveItem) {
        vars[item.countVariableId] = item.unique ? 1 : clamp(cur + ((command as GiveItemCommand).quantity ?? 1));
    } else if (command.type === CommandType.DestroyItem) {
        const c = command as DestroyItemCommand;
        vars[item.countVariableId] = c.all ? clamp(0) : clamp(cur - (c.quantity ?? 1));
    } else {
        if (item.consumeOnUse !== false) vars[item.countVariableId] = clamp(cur - 1);
        for (const eff of (item.useEffect || [])) {
            if (eff.type === UIActionType.SetVariable) {
                const ea = eff as any;
                const ev = project.variables[ea.variableId];
                if (!ev) continue;
                const { effectiveOperator } = normalizeSetVariableOperatorByType(ev.type, ev.name, ea.operator);
                const changeValue = resolveSetVariableValue(ea, vars);
                vars[ea.variableId] = calculateVariableValue(effectiveOperator, ev.type, vars[ea.variableId], changeValue, ea.randomMin, ea.randomMax, undefined, ev.min, ev.max, diceOf(ea as any));
            } else if (eff.type === UIActionType.ResetVariable) {
                const ev = project.variables[(eff as any).variableId];
                if (ev) vars[(eff as any).variableId] = ev.defaultValue;
            }
        }
    }

    return { advance: true, updates: { variables: vars } };
};

export const handleRestockCollectionCommand = (command: RestockCollectionCommand, context: CommandContext): CommandResult => {
    const { project, playerState } = context;
    const collection = project.itemCollections?.[command.collectionId];
    if (!collection) return { advance: true, updates: {} };
    const restocked = computeCollectionRestock(collection, project.variables);
    return { advance: true, updates: { variables: { ...playerState.variables, ...restocked } } };
};

export const handleBuyItemCommand = (command: BuyItemCommand, _context: CommandContext): CommandResult => checkedActionResult(command);

export const handleSellItemCommand = (command: SellItemCommand, _context: CommandContext): CommandResult => checkedActionResult(command);
