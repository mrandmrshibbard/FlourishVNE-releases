import { resolveVariableWrite } from '../../../utils/variableWrite';
import { eventVariableDefinitions } from '../../../utils/eventExecution';

import { SetVariableCommand } from '../../../features/scene/types';
import { CommandContext, CommandResult } from './types';
import { VNID } from '../../../types';
import {
    normalizeSetVariableOperatorByType,
    calculateVariableValue,
    resolveSetVariableValue
} from '../../../utils/variableUtils';

export const handleSetVariable = (
    command: SetVariableCommand,
    context: CommandContext
): CommandResult => {
    const { project, playerState } = context;
    
    console.log('[DEBUG SetVariable] Executing - Variable:', command.variableId, 'Operator:', command.operator, 'Value:', command.value);
    
    const variable = eventVariableDefinitions(project)[command.variableId];
    if (!variable) {
        console.warn(`SetVariable command failed: Variable with ID ${command.variableId} not found.`);
        return {
            advance: true,
            updates: {}
        };
    }
    
    const currentVal = (context.runtimeVariables ?? playerState.variables)[command.variableId];
    const originalOperator = command.operator;
    const { effectiveOperator, wasCoerced } = normalizeSetVariableOperatorByType(
        variable.type, 
        variable.name, 
        originalOperator
    );
    
    const changeValue = resolveSetVariableValue(
        command,
        context.runtimeVariables ?? playerState.variables
    );

    const newVal = resolveVariableWrite(project, command, context.runtimeVariables ?? playerState.variables) ?? currentVal ?? variable.defaultValue;
    
    console.log('[DEBUG SetVariable] New value:', newVal, '| operator:', `${command.operator} => ${effectiveOperator}`);
    
    return {
        advance: true,
        writtenVariableIds: [command.variableId],
        updates: {
            variables: {
                ...playerState.variables,
                [command.variableId]: newVal
            }
        }
    };
};
