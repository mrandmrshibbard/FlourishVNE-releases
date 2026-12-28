import { TextInputCommand } from '../../../features/scene/types';
import { CommandContext, CommandResult } from './types';
import { normalizeVariableWrite } from '../../../utils/runtimeRules';

type AnswerValue = string | number | boolean;

export function resolveTextInputAnswer(
  def: { type: string; min?: number; max?: number } | undefined,
  raw: string,
  defaultValue: string | undefined,
  current: AnswerValue | undefined,
): AnswerValue {
  const typed = (text: string | undefined): AnswerValue | undefined => {
    const t = (text ?? '').trim();
    if (!t) return undefined;
    return def && def.type !== 'string' ? normalizeVariableWrite(def as any, t) : t;
  };
  return typed(raw) ?? typed(defaultValue) ?? current ?? '';
}

export function handleTextInput(
  command: TextInputCommand,
  context: CommandContext
): CommandResult {
  const { playerState } = context;
  
  return {
    advance: false,
    updates: {
      uiState: {
        ...playerState.uiState,
        isWaitingForInput: true,
        textInput: {
          variableId: command.variableId,
          prompt: command.prompt,
          placeholder: command.placeholder || '',
          maxLength: command.maxLength || 50,
          ...(command.defaultValue ? { defaultValue: command.defaultValue } : {}),
        },
      },
    },
  };
}
