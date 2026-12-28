import type {VNProjectUI} from '../features/ui/types';
import type {PlayerState} from '../components/live-preview/types/gameState';

export const phoneIsAvailable = (ui: Pick<VNProjectUI, 'phoneDisabled'>) => ui.phoneDisabled !== true;
const phoneCommands = new Set(['ShowPhone','HidePhone','ShowPhoneText','HidePhoneText','PhoneIncomingText','PhoneIncomingCall','PhoneNotify','StartPhoneCall','PhoneGroupEvent']);
const phoneActions = new Set(['ShowPhone','HidePhone','ShowPhoneText','HidePhoneText','ShowPhoneHistory','ShowPhoneContacts','OpenPhoneApp']);
export const isPhoneCommand = (type: string) => phoneCommands.has(type);
export const isPhoneAction = (type: string) => phoneActions.has(type);

export function applyPhoneAvailability(state: PlayerState|null, ui: Pick<VNProjectUI, 'phoneDisabled'>): PlayerState|null {
    const phone = state?.uiState.phone;
    if (!state || !phone || phoneIsAvailable(ui)) return state;
    if (!phone.open && !phone.waiting && !phone.pendingChoices && !phone.pendingReplies && !Object.keys(phone.chatReplies ?? {}).length && !phone.answering?.length && !phone.notification && !phone.typing && !phone.incomingCall && !phone.outgoingCall && !phone.activeCall && !phone.activeTextConvo && !phone.unread) return state;
    return {...state, uiState: {...state.uiState, phone: {...phone, open:false, waiting:false,
        waitingCommandId:undefined, waitingChat:undefined, chatReplies:undefined, answering:undefined, closeAsked:undefined,
        pendingChoices:undefined, pendingReplies:undefined, notification:null, typing:null,
        incomingCall:null, outgoingCall:null, activeCall:null, activeTextConvo:null, chatToBegin:undefined, unread:false}}};
}
