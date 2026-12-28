
import { CallCommonEventCommand } from '../../../features/scene/types';
import { CommandContext, CommandResult } from './types';
import { eventArguments } from '../../../utils/eventExecution';

export const MAX_CALL_DEPTH = 32;

export function handleCallCommonEvent(
  command: CallCommonEventCommand,
  context: CommandContext
): CommandResult {
  const { project, playerState } = context;

  const commonEvents = project.commonEvents || {};
  const commonEvent = commonEvents[command.commonEventId];

  if (!commonEvent) {
    console.warn(`[CallCommonEvent] Common event not found: ${command.commonEventId}`);
    return { advance: true };
  }

  if (!commonEvent.enabled) {
    console.warn(`[CallCommonEvent] Common event is disabled: ${commonEvent.name}`);
    return { advance: true };
  }

  if (!commonEvent.commands || commonEvent.commands.length === 0) {
    console.warn(`[CallCommonEvent] Common event has no commands: ${commonEvent.name}`);
    return { advance: true };
  }

  if (playerState.commandStack.length >= MAX_CALL_DEPTH) {
    console.error(`[CallCommonEvent] Max call depth (${MAX_CALL_DEPTH}) reached calling "${commonEvent.name}"`);
    if (!context.isStandalone) context.notify?.(`Common Event call depth limit reached ("${commonEvent.name}")`, 'error');
    return { advance: true };
  }
  if (playerState.commandStack.some(frame => frame.commonEventId === commonEvent.id)) {
    console.error(`[CallCommonEvent] Cycle detected — "${commonEvent.name}" is already on the call stack`);
    if (!context.isStandalone) context.notify?.(`Common Event cycle blocked ("${commonEvent.name}")`, 'error');
    return { advance: true };
  }

  const variableOverrides: Record<string, string | number | boolean> = {};
  const savedVariables: Record<string, string | number | boolean> = {};
  const clearedVariables: string[] = [];
  const typedArguments = eventArguments(commonEvent, command, context.runtimeVariables ?? playerState.variables);
  if (commonEvent.parameters && commonEvent.parameters.length > 0) {
    for (const param of commonEvent.parameters) {
      const raw = command.argumentVariables?.[param.id] !== undefined ? (context.runtimeVariables ?? playerState.variables)[command.argumentVariables[param.id]] : command.arguments?.[param.id];
      const value = typedArguments ? typedArguments[param.id] : raw !== undefined ? coerceParam(raw, param.type) : param.defaultValue;
      variableOverrides[param.id] = value;
      if (Object.prototype.hasOwnProperty.call(playerState.variables, param.id)) {
        savedVariables[param.id] = playerState.variables[param.id];
      } else {
        clearedVariables.push(param.id);
      }
    }
  }

  const newStack = [
    ...playerState.commandStack,
    {
      sceneId: playerState.currentSceneId,
      commands: playerState.currentCommands,
      index: playerState.currentIndex + 1,
      commonEventId: commonEvent.id,
      ...(Object.keys(savedVariables).length > 0 ? { savedVariables } : {}),
      ...(clearedVariables.length > 0 ? { clearedVariables } : {}),
    },
  ];

  return {
    advance: false,
    updates: {
      currentCommands: commonEvent.commands,
      currentIndex: 0,
      commandStack: newStack,
      ...(Object.keys(variableOverrides).length > 0
        ? { variables: { ...playerState.variables, ...variableOverrides } }
        : {}),
    },
  };
}

export function coerceParam(value: string | number | boolean, type: 'string' | 'number' | 'boolean'): string | number | boolean {
  if (type === 'number') {
    const n = typeof value === 'number' ? value : parseFloat(String(value));
    return isNaN(n) ? 0 : n;
  }
  if (type === 'boolean') {
    if (typeof value === 'boolean') return value;
    return value === 'true' || value === 1 || value === '1';
  }
  return String(value);
}
