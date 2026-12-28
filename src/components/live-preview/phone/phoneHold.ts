import type { PlayerState } from '../types/gameState';
import type { VNProjectUI } from '../../../features/ui/types';
import type { Phone } from './phoneQuestions';

type Ui = Pick<VNProjectUI, 'phoneWhileOpen'>;
type Moment = Pick<PlayerState, 'commandStack' | 'uiState'>;

export const holdForCall = (ui: Ui, state: Pick<PlayerState, 'commandStack'>, own?: 'wait' | 'keep'): { holdDepth?: number } =>
    (own ?? (ui.phoneWhileOpen === 'calls' || ui.phoneWhileOpen === 'wait' ? 'wait' : 'keep')) === 'wait' ? { holdDepth: state.commandStack.length } : {};

export const holdForPhone = (ui: Ui, state: Pick<PlayerState, 'commandStack'>, phone: Phone | undefined): { holdDepth?: number } =>
    ui.phoneWhileOpen === 'wait' && !phone?.open ? { holdDepth: state.commandStack.length } : {};

export function phoneHolds(state: Moment | null | undefined): 'call' | 'open' | null {
    const phone = state?.uiState.phone;
    if (!phone) return null;
    const at = (depth: number | undefined) => depth !== undefined && state!.commandStack.length <= depth;
    return at(phone.activeCall?.holdDepth) ? 'call' : phone.open && at(phone.holdDepth) ? 'open' : null;
}
