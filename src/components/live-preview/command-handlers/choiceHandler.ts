import { ChoiceCommand } from '../../../features/scene/types';
import { evaluateConditions } from '../systems/conditionEvaluator';
import { CommandContext, CommandResult } from './types';
import { eventVariableDefinitions } from '../../../utils/eventExecution';

export function handleChoice(command: ChoiceCommand, context: CommandContext): CommandResult {
  const { playerState } = context;

  let availableChoices = command.options.filter(opt => 
    evaluateConditions(opt.conditions, context.runtimeVariables ?? playerState.variables, eventVariableDefinitions(context.project))
  );
  const recovering = availableChoices.length === 0;
  if (availableChoices.length === 0) {
    if (command.emptyChoice?.type === 'continue') return { advance: true, updates: { uiState: { ...playerState.uiState, choices: null } } };
    if (command.emptyChoice?.type === 'option' && command.emptyChoice.option?.text?.trim()) {
      availableChoices = [{ ...command.emptyChoice.option, conditions: undefined }];
    } else if (!context.isStandalone) {
      context.notify?.('No choices are available. Configure “When no options are available” on this Choice command.', 'error');
    }
  }

  const timeLimit = !recovering && command.timeLimit && command.timeLimit > 0 ? command.timeLimit : undefined;

  return {
    advance: false,
    updates: {
      uiState: {
        ...playerState.uiState,
        choices: availableChoices,
        choiceLayout: command.layout,
        choiceTimeLimit: timeLimit,
        choiceShowTimer: timeLimit ? (command.showTimer !== false) : undefined,
        choiceTimeoutBehavior: timeLimit ? (command.timeoutBehavior || 'option') : undefined,
        choiceTimeoutOptionId: timeLimit ? command.timeoutOptionId : undefined,
        choiceTimeoutActions: timeLimit ? command.timeoutActions : undefined,
      }
    }
  };
}
