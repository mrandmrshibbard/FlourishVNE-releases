
import { VNProject } from '../../../types/project';
import { dialogueTranslationCopy } from '../../dialogue-actions/copying';
import {duplicateCommonEventContent, duplicateControlVisuals} from '../../../utils/duplicateContent';
import { VNCommonEvent, CommonEventParameter } from '../../../types/commonEvents';
import { VNCommand, CommandType } from '../../scene/types';
import { VNID } from '../../../types';

export type CommonEventAction =
    | { type: 'ADD_COMMON_EVENT'; payload: { commonEvent: VNCommonEvent } }
    | { type: 'UPDATE_COMMON_EVENT'; payload: { commonEventId: VNID; updates: Partial<VNCommonEvent> } }
    | { type: 'DELETE_COMMON_EVENT'; payload: { commonEventId: VNID } }
    | { type: 'DUPLICATE_COMMON_EVENT'; payload: { commonEventId: VNID } }
    | { type: 'ADD_COMMON_EVENT_COMMAND'; payload: { commonEventId: VNID; command: VNCommand; index?: number } }
    | { type: 'UPDATE_COMMON_EVENT_COMMAND'; payload: { commonEventId: VNID; commandIndex: number; updates: Partial<VNCommand> } }
    | { type: 'DELETE_COMMON_EVENT_COMMAND'; payload: { commonEventId: VNID; commandIndex: number } }
    | { type: 'REORDER_COMMON_EVENT_COMMANDS'; payload: { commonEventId: VNID; fromIndex: number; toIndex: number } }
    | { type: 'ADD_COMMON_EVENT_PARAMETER'; payload: { commonEventId: VNID; parameter: CommonEventParameter } }
    | { type: 'UPDATE_COMMON_EVENT_PARAMETER'; payload: { commonEventId: VNID; parameterId: VNID; updates: Partial<CommonEventParameter> } }
    | { type: 'DELETE_COMMON_EVENT_PARAMETER'; payload: { commonEventId: VNID; parameterId: VNID } };

const generateId = (): string => Math.random().toString(36).substring(2, 9);

export const commonEventReducer = (state: VNProject, action: CommonEventAction): VNProject => {
    switch (action.type) {
        case 'ADD_COMMON_EVENT': {
            const { commonEvent } = action.payload;
            return {
                ...state,
                commonEvents: {
                    ...(state.commonEvents || {}),
                    [commonEvent.id]: commonEvent,
                },
            };
        }

        case 'UPDATE_COMMON_EVENT': {
            const { commonEventId, updates } = action.payload;
            const commonEvents = state.commonEvents || {};
            const existing = commonEvents[commonEventId];
            if (!existing) return state;

            return {
                ...state,
                commonEvents: {
                    ...commonEvents,
                    [commonEventId]: {
                        ...existing,
                        ...updates,
                        updatedAt: new Date().toISOString(),
                    },
                },
            };
        }

        case 'DELETE_COMMON_EVENT': {
            const {[action.payload.commonEventId]:removed,...commonEvents}=state.commonEvents||{};
            return removed ? {...state,commonEvents} : state;
        }

        case 'DUPLICATE_COMMON_EVENT': {
            const { commonEventId } = action.payload;
            const commonEvents = state.commonEvents || {};
            const original = commonEvents[commonEventId];
            if (!original) return state;

            const now = new Date().toISOString();
            const newId = `ce-${generateId()}`;
            const visualCopy = duplicateControlVisuals(state.controlVisuals, { events: new Map([[commonEventId, newId]]) }, duplicateCommonEventContent(original,newId,()=>`cmd-${generateId()}`), () => `visual-${generateId()}`);
            const duplicate: VNCommonEvent = {
                ...visualCopy.content,
                id: newId,
                name: `${original.name} (copy)`,
                createdAt: now,
                updatedAt: now,
            };

            return {
                ...state,
                commonEvents: {
                    ...commonEvents,
                    [newId]: duplicate,
                },
                ...dialogueTranslationCopy(state, original, duplicate),
                ...(visualCopy.visuals ? { controlVisuals: { ...state.controlVisuals, ...visualCopy.visuals } } : {}),
            };
        }

        case 'ADD_COMMON_EVENT_COMMAND': {
            const { commonEventId, command, index } = action.payload;
            const commonEvents = state.commonEvents || {};
            const existing = commonEvents[commonEventId];
            if (!existing) return state;

            const newCmd = { ...command, id: command.id || `cmd-${generateId()}` };
            const commands = [...existing.commands];
            if (index !== undefined && index >= 0 && index <= commands.length) {
                commands.splice(index, 0, newCmd);
            } else {
                commands.push(newCmd);
            }

            return {
                ...state,
                commonEvents: {
                    ...commonEvents,
                    [commonEventId]: {
                        ...existing,
                        commands,
                        updatedAt: new Date().toISOString(),
                    },
                },
            };
        }

        case 'UPDATE_COMMON_EVENT_COMMAND': {
            const { commonEventId, commandIndex, updates } = action.payload;
            const commonEvents = state.commonEvents || {};
            const existing = commonEvents[commonEventId];
            if (!existing || commandIndex < 0 || commandIndex >= existing.commands.length) return state;

            const commands = [...existing.commands];
            commands[commandIndex] = { ...commands[commandIndex], ...updates } as VNCommand;

            return {
                ...state,
                commonEvents: {
                    ...commonEvents,
                    [commonEventId]: {
                        ...existing,
                        commands,
                        updatedAt: new Date().toISOString(),
                    },
                },
            };
        }

        case 'DELETE_COMMON_EVENT_COMMAND': {
            const { commonEventId, commandIndex } = action.payload;
            const commonEvents = state.commonEvents || {};
            const existing = commonEvents[commonEventId];
            if (!existing || commandIndex < 0 || commandIndex >= existing.commands.length) return state;

            const commandToDelete = existing.commands[commandIndex];

            if (commandToDelete?.type === CommandType.BranchStart) {
                const branchId = (commandToDelete as { branchId?: VNID }).branchId;
                const isBranchMarker = (cmd: VNCommand) =>
                    (cmd.type === CommandType.BranchStart ||
                     cmd.type === CommandType.BranchElseIf ||
                     cmd.type === CommandType.BranchElse ||
                     cmd.type === CommandType.BranchEnd) &&
                    (cmd as { branchId?: VNID }).branchId === branchId;
                return {
                    ...state,
                    commonEvents: {
                        ...commonEvents,
                        [commonEventId]: {
                            ...existing,
                            commands: existing.commands.filter(cmd => !isBranchMarker(cmd)),
                            updatedAt: new Date().toISOString(),
                        },
                    },
                };
            }
            if (commandToDelete?.type === CommandType.BranchEnd) {
                return state;
            }

            const commands = [...existing.commands];
            commands.splice(commandIndex, 1);

            return {
                ...state,
                commonEvents: {
                    ...commonEvents,
                    [commonEventId]: {
                        ...existing,
                        commands,
                        updatedAt: new Date().toISOString(),
                    },
                },
            };
        }

        case 'REORDER_COMMON_EVENT_COMMANDS': {
            const { commonEventId, fromIndex, toIndex } = action.payload;
            const commonEvents = state.commonEvents || {};
            const existing = commonEvents[commonEventId];
            if (!existing) return state;

            const commands = [...existing.commands];
            const [moved] = commands.splice(fromIndex, 1);
            commands.splice(toIndex, 0, moved);

            return {
                ...state,
                commonEvents: {
                    ...commonEvents,
                    [commonEventId]: {
                        ...existing,
                        commands,
                        updatedAt: new Date().toISOString(),
                    },
                },
            };
        }

        case 'ADD_COMMON_EVENT_PARAMETER': {
            const { commonEventId, parameter } = action.payload;
            const commonEvents = state.commonEvents || {};
            const existing = commonEvents[commonEventId];
            if (!existing) return state;

            return {
                ...state,
                commonEvents: {
                    ...commonEvents,
                    [commonEventId]: {
                        ...existing,
                        parameters: [...existing.parameters, parameter],
                        updatedAt: new Date().toISOString(),
                    },
                },
            };
        }

        case 'UPDATE_COMMON_EVENT_PARAMETER': {
            const { commonEventId, parameterId, updates } = action.payload;
            const commonEvents = state.commonEvents || {};
            const existing = commonEvents[commonEventId];
            if (!existing) return state;

            const parameters = existing.parameters.map(p =>
                p.id === parameterId ? { ...p, ...updates } : p
            );

            return {
                ...state,
                commonEvents: {
                    ...commonEvents,
                    [commonEventId]: {
                        ...existing,
                        parameters,
                        updatedAt: new Date().toISOString(),
                    },
                },
            };
        }

        case 'DELETE_COMMON_EVENT_PARAMETER': {
            const { commonEventId, parameterId } = action.payload;
            const commonEvents = state.commonEvents || {};
            const existing = commonEvents[commonEventId];
            if (!existing) return state;

            const stripArg = (cmd: any) => {
                if (cmd.type === 'CallCommonEvent' && cmd.commonEventId === commonEventId && cmd.arguments && parameterId in cmd.arguments) {
                    const { [parameterId]: _drop, ...restArgs } = cmd.arguments;
                    return { ...cmd, arguments: restArgs };
                }
                return cmd;
            };

            const newScenes: typeof state.scenes = {};
            for (const sceneId in state.scenes) {
                const scene = state.scenes[sceneId];
                newScenes[sceneId] = { ...scene, commands: scene.commands.map(stripArg) };
            }

            const updatedEvents: typeof commonEvents = {};
            for (const ceId in commonEvents) {
                const ce = commonEvents[ceId];
                updatedEvents[ceId] = { ...ce, commands: ce.commands.map(stripArg) };
            }
            updatedEvents[commonEventId] = {
                ...updatedEvents[commonEventId],
                parameters: existing.parameters.filter(p => p.id !== parameterId),
                updatedAt: new Date().toISOString(),
            };

            return {
                ...state,
                scenes: newScenes,
                commonEvents: updatedEvents,
            };
        }

        default:
            return state;
    }
};
