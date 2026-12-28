import type { VNProjectUI } from '../../../features/ui/types';
import type { HistoryEntry, KeptAnswer, PlayerState } from '../types/gameState';

type Back = VNProjectUI['goingBack'];
type Saving = VNProjectUI['saving'];
export type RuleConditions = NonNullable<NonNullable<Saving>['conditions']> | undefined;

export const mustAnswer = (ui: PlayerState['uiState']): boolean => !!(ui.choices || ui.textInput || ui.miniGameOverlay || ui.mapOverlay
    || ui.phone?.waiting || ui.phone?.incomingCall || ui.phone?.activeCall || ui.phone?.outgoingCall);

export function saveAllowed(rule: Saving, state: PlayerState | null | undefined, met: (conditions: RuleConditions) => boolean): boolean {
    if (!state || !rule?.when) return true;
    if (rule.when === 'never') return false;
    return rule.when === 'calm' ? !mustAnswer(state.uiState) : met(rule.conditions);
}

export function markAnswered(history: HistoryEntry[], jump = false): HistoryEntry[] {
    const last = history.at(-1);
    if (!last || last.answered || jump && last.type === 'choice') return history;
    return [...history.slice(0, -1), { ...last, answered: true }];
}

const RAN_OUT = '__timeout__';
export function backAllowed(rule: Back, history: HistoryEntry[], target: number, met: (conditions: RuleConditions) => boolean, own = false): boolean {
    const when = rule?.when;
    if (!when || when === 'always') return true;
    if (when === 'never') return own;
    if (when === 'conditions') return own || met(rule!.conditions);
    return !history.slice(target).some(line => line.answered
        || (when === 'answers' ? line.type !== 'dialogue' : line.type === 'choice' && line.choiceOption?.id === RAN_OUT));
}

export const answersComeBack = (rule: Back): boolean => !rule?.when;
export const keepsAnswers = (rule: Back): boolean => !rule?.when || rule.when === 'keep';

export const answersSince = (history: HistoryEntry[], target: number): KeptAnswer[] => history.slice(target).flatMap(line =>
    line.type === 'dialogue' || !line.commandId ? [] : [{ commandId: line.commandId, ...(line.type === 'choice' ? { choiceId: line.choiceOption?.id } : { value: line.inputValue ?? '' }) }]);

export const keptAnswerAt = (state: PlayerState | null | undefined): KeptAnswer | undefined => {
    const id = state?.keptAnswers?.length ? state.currentCommands[state.currentIndex]?.id : undefined;
    return id ? state!.keptAnswers!.find(a => a.commandId === id) : undefined;
};
export const keptAfterAnswer = (kept: KeptAnswer[] | undefined, commandId: string | undefined): KeptAnswer[] | undefined => {
    const at = kept?.findIndex(a => a.commandId === commandId) ?? -1;
    return at === -1 || at === kept!.length - 1 ? undefined : kept!.slice(at + 1);
};
