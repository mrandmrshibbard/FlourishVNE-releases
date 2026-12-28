import { VNID } from '../../types';
import { VNCommand, CommandType, CallCommonEventCommand } from '../../features/scene/types';
import { VNCommonEvent } from '../../types/commonEvents';

export interface CeMeta {
    eventId: VNID;
    eventName: string;
    callCommandId: string;
    ceIndex: number;
}

export interface FlatEntry {
    cmd: VNCommand;
    ce?: CeMeta;
}

const MAX_DEPTH = 4;

export function flattenStagingCommands(
    cmds: VNCommand[],
    commonEvents: Record<VNID, VNCommonEvent> | undefined,
): FlatEntry[] {
    return Array.from(walkStagingCommands(cmds, commonEvents, () => true));
}

export function* walkStagingCommands(
    cmds: VNCommand[],
    commonEvents: Record<VNID, VNCommonEvent> | undefined,
    canEnterCall: (call: CallCommonEventCommand) => boolean,
): Generator<FlatEntry> {
    const expandedEvents = new Set<VNID>();

    function* expand(list: VNCommand[], depth: number, branch: Set<VNID>, outerCall: { id: string } | null, eventCtx: { id: VNID; name: string } | null): Generator<FlatEntry> {
        for (let i = 0; i < list.length; i++) {
            const cmd = list[i];
            if (cmd?.type === CommandType.CallCommonEvent) {
                const call = cmd as CallCommonEventCommand;
                const ce = call.commonEventId ? commonEvents?.[call.commonEventId] : undefined;
                if (
                    ce && ce.enabled && Array.isArray(ce.commands) && ce.commands.length > 0 &&
                    depth < MAX_DEPTH && !branch.has(ce.id) && !expandedEvents.has(ce.id) &&
                    canEnterCall(call)
                ) {
                    expandedEvents.add(ce.id);
                    const nextBranch = new Set(branch);
                    nextBranch.add(ce.id);
                    yield* expand(ce.commands, depth + 1, nextBranch, outerCall ?? { id: cmd.id }, { id: ce.id, name: ce.name });
                }
                continue;
            }
            yield eventCtx
                ? { cmd, ce: { eventId: eventCtx.id, eventName: eventCtx.name, callCommandId: (outerCall as { id: string }).id, ceIndex: i } }
                : { cmd };
        }
    }

    yield* expand(cmds, 0, new Set(), null, null);
}
