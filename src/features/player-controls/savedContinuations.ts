import type { InteractionSnapshot } from './types';
import { validateDialogueWaits } from '../dialogue-actions/controller';
import { validateCharacterWaits } from '../character-actions/persistence';

export function validateSavedContinuations(interactions: InteractionSnapshot | undefined, state: any,
    capabilities: { actionDialogues?: boolean } = {}) {
    if (!interactions) return;
    validateCharacterWaits(interactions);
    if (!capabilities.actionDialogues && (interactions.dialogues !== undefined || interactions.runs.some(run => run.waiting?.kind === 'dialogue')))
        throw Error('This save has an incomplete action sequence. Your current game was kept.');
    validateDialogueWaits(interactions.dialogues, interactions.runs);
    const tickets = [state.pendingUIActions, ...(state.commandStack ?? []).map((f: any) => f.pendingUIActions)]
        .flatMap(q => Array.isArray(q) ? q : []).filter(item => item?.orderedRunId);
    const runs = new Map(interactions.runs.map(run => [run.id, run]));
    const used = new Set<string>();
    const fail = () => { throw Error('This save has an incomplete action sequence. Your current game was kept.'); };
    for (const ticket of tickets) {
        const run = runs.get(ticket.orderedRunId);
        if (!run || run.waiting?.kind !== 'event' || used.has(run.id) || ticket.action?.type !== 'None'
            || (ticket.ownerScreenId ?? undefined) !== (run.owner.kind === 'screen' ? run.owner.id : undefined)) fail();
        used.add(ticket.orderedRunId);
    }
    for (const run of interactions.runs) if (run.waiting?.kind === 'event' && !used.has(run.id)) fail();
}
