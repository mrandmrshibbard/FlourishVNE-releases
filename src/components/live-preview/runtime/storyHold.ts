import { VNCommand, BLOCKING_COMMAND_TYPES, CommandType } from '../../../features/scene/types';
import type { PlayerState } from '../types/gameState';

type Command = VNCommand | undefined;
type Frame = PlayerState['commandStack'][number];

const HOLDING = new Set<string>([
    CommandType.ShowMiniGame, CommandType.ShowMap, CommandType.CreditRoll, CommandType.StartTimer, CommandType.ShowButton,
    CommandType.PhoneIncomingText, CommandType.ShowPhoneText, CommandType.PhoneIncomingCall, CommandType.StartPhoneCall, CommandType.PlayMovie,
]);

export function holdsStory(command: VNCommand, advanced: boolean): boolean {
    if (advanced || !HOLDING.has(command.type)) return false;
    return command.type !== CommandType.ShowButton || !!(command as { waitForClick?: boolean }).waitForClick;
}

export const tickedByHand = (command: VNCommand): boolean => command.modifiers?.runAsync === true && !command.modifiers.stackId;

export const overlayGoesOn = (command: VNCommand): boolean =>
    (command.type === CommandType.ShowMiniGame || command.type === CommandType.ShowMap || command.type === CommandType.CreditRoll)
    && command.modifiers?.runAsync === true;

export function holdsWhenTicked(command: VNCommand): boolean {
    const c = command as unknown as Record<string, any>;
    if (!command.modifiers?.runAsync && !command.modifiers?.stackId) return false;
    switch (command.type) {
        case CommandType.CallCommonEvent: return true;
        case CommandType.ShowMiniGame: case CommandType.ShowMap: case CommandType.CreditRoll: return !overlayGoesOn(command);
        case CommandType.StartTimer: return !!c.blockEngine;
        case CommandType.ShowButton: return !!c.waitForClick && !tickedByHand(command);
        case CommandType.StartPhoneCall: return c.blocking !== false && !tickedByHand(command);
        case CommandType.PhoneIncomingCall: return (c.mode || 'modal') === 'modal';
        case CommandType.ShowPhoneText: return !!c.choices?.length;
        case CommandType.PhoneIncomingText: return c.presentation === 'open' && !!c.replies?.length;
        case CommandType.PlayMovie: return c.displayMode !== 'overlay' && !!c.waitsForCompletion;
        default: return false;
    }
}

const sharesStack = (command: VNCommand, next: Command): boolean =>
    !!command.modifiers?.stackId && next?.modifiers?.stackId === command.modifiers.stackId;

function canStartBeside(command: VNCommand): boolean {
    if ((BLOCKING_COMMAND_TYPES as readonly string[]).includes(command.type)) return false;
    switch (command.type) {
        case CommandType.Wait: case CommandType.CallCommonEvent: case CommandType.RunScript:
        case CommandType.ShowMiniGame: case CommandType.ShowMap: case CommandType.CreditRoll:
        case CommandType.PhoneIncomingCall: case CommandType.PhoneIncomingText: case CommandType.ShowPhoneText: case CommandType.StartPhoneCall:
            return false;
        case CommandType.PlayMovie: return (command as { displayMode?: string }).displayMode === 'overlay';
        case CommandType.StartTimer: return !(command as { blockEngine?: boolean }).blockEngine;
        case CommandType.ShowButton: return !(command as { waitForClick?: boolean }).waitForClick;
        default: return true;
    }
}

export function startsBeside(command: VNCommand, next: Command): boolean {
    if (!next) return false;
    return sharesStack(command, next) || tickedByHand(command) && canStartBeside(next);
}

export function holdEnd(commands: readonly VNCommand[], index: number, holderId: string): number {
    for (let from = Math.min(index, commands.length - 1); from >= 0; from--) {
        if (commands[from]?.id !== holderId) continue;
        let to = from;
        while (startsBeside(commands[to], commands[to + 1])) to++;
        if (index <= to) return to;
    }
    return -1;
}

const originals = new WeakMap<object, object>();
export const frameIdentity = (frame: Frame | undefined): object | undefined => frame && (originals.get(frame) ?? frame);
export function withFrameIdentity(frame: Frame, changed: Frame): Frame {
    originals.set(changed, originals.get(frame) ?? frame);
    return changed;
}
export function framedAs(identity: object, frame: Frame): Frame {
    originals.set(frame, identity);
    return frame;
}

export function stepPastHold(state: PlayerState, holderId: string, uiPatch?: Partial<PlayerState['uiState']>): PlayerState {
    const here = holdEnd(state.currentCommands, state.currentIndex, holderId);
    if (here !== -1) return { ...state, currentIndex: here + 1, ...(uiPatch ? { uiState: { ...state.uiState, ...uiPatch } } : {}) };
    for (let i = state.commandStack.length - 1; i >= 0; i--) {
        const frame = state.commandStack[i], end = holdEnd(frame.commands, frame.index, holderId);
        if (end === -1) continue;
        const { resumeWaitingForInput, resumeHeld, resumeDialogue, ...rest } = frame;
        const commandStack = state.commandStack.slice();
        commandStack[i] = withFrameIdentity(frame, { ...rest, index: end + 1 });
        return { ...state, commandStack };
    }
    return { ...state };
}

export interface CommandPlace { sceneId: string; depth: number; frame: object | undefined; index: number; commandId: string }

export const standsAt = (state: PlayerState | null | undefined, at: CommandPlace): state is PlayerState => !!state
    && state.currentSceneId === at.sceneId && state.commandStack.length === at.depth && frameIdentity(state.commandStack.at(-1)) === at.frame
    && state.currentIndex === at.index && state.currentCommands[at.index]?.id === at.commandId;

export function stepPastCommand(state: PlayerState, at: CommandPlace): PlayerState {
    if (standsAt(state as PlayerState | null, at)) return { ...state, currentIndex: at.index + 1 };
    const frame = state.commandStack[at.depth];
    if (!frame || frame.sceneId !== at.sceneId || frame.index !== at.index || frame.commands[at.index]?.id !== at.commandId
        || frameIdentity(state.commandStack[at.depth - 1]) !== at.frame) return state;
    const { resumeWaitingForInput, resumeHeld, resumeDialogue, ...rest } = frame;
    const commandStack = state.commandStack.slice();
    commandStack[at.depth] = withFrameIdentity(frame, { ...rest, index: at.index + 1 });
    return { ...state, commandStack };
}

export function isHeldBy(state: PlayerState, holderId: string): boolean {
    return holdEnd(state.currentCommands, state.currentIndex, holderId) !== -1 || state.commandStack.some(f => holdEnd(f.commands, f.index, holderId) !== -1);
}

export function waitsForNothing(command: Command, ui: PlayerState['uiState']): boolean {
    switch (command?.type) {
        case CommandType.ShowMiniGame: return !ui.miniGameOverlay;
        case CommandType.ShowMap: return !ui.mapOverlay;
        case CommandType.PlayMovie: return (command as { displayMode?: string }).displayMode !== 'overlay' && !ui.movieUrl && !ui.movieMissing;
        default: return false;
    }
}

export function screensUnderEvents(frames: readonly Frame[]): Set<string> {
    return new Set(frames.flatMap(f => [...(f.eventOwnerScreenId ? [f.eventOwnerScreenId] : []), ...(f.underScreens ?? [])]));
}

export interface StoryRun {
    state: PlayerState;
    together: boolean;
    held: boolean;
    holders: string[];
    events: VNCommand[];
}
