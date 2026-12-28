import type { PhoneAnswering, PlayerState } from '../types/gameState';
import type { PhoneNotification } from '../types/gameState';
import type { PhoneReply } from '../../../features/scene/types';
import type { VNProjectUI } from '../../../features/ui/types';
import type { VNUIAction } from '../../../types/shared';

export type Phone = NonNullable<PlayerState['uiState']['phone']>;
export type OnClose = VNProjectUI['phoneOnCloseBehavior'];

export const MISC_CHAT = '__misc__';
export const chatKey = (contactId: string | null | undefined): string => !contactId || contactId === MISC_CHAT ? '' : contactId;

export const storyAsksIn = (phone: Phone, chat: string): boolean => !!phone.waiting && (phone.waitingChat === undefined || phone.waitingChat === chat);

export function repliesIn(phone: Phone, chat: string): PhoneReply[] {
    if (phone.pendingChoices?.length && (phone.waitingChat === undefined || phone.waitingChat === chat)) {
        return phone.pendingChoices.map(o => ({ id: o.id, text: o.text, conditions: o.conditions, actions: o.actions as unknown as VNUIAction[] }));
    }
    const own = phone.chatReplies?.[chat];
    return own?.length ? own : phone.pendingReplies ?? [];
}

const without = (replies: Phone['chatReplies'], chat: string): Phone['chatReplies'] => {
    if (!replies || !(chat in replies)) return replies;
    const { [chat]: _gone, ...rest } = replies;
    return rest;
};
const nothingAsked = { waiting: false, waitingCommandId: undefined, waitingChat: undefined, pendingChoices: undefined, closeAsked: undefined } satisfies Partial<Phone>;

export const askIn = (phone: Phone, chat: string, replies: PhoneReply[], commandId?: string): Partial<Phone> => ({
    chatReplies: { ...phone.chatReplies, [chat]: replies },
    ...(commandId ? { ...nothingAsked, waiting: true, waitingCommandId: commandId, waitingChat: chat } : {}),
});

export function questionOver(phone: Phone, chat: string): Phone {
    const story = storyAsksIn(phone, chat);
    const shown = !(story && phone.pendingChoices?.length) && !phone.chatReplies?.[chat]?.length;
    return { ...phone, chatReplies: without(phone.chatReplies, chat), ...(shown || story ? { pendingReplies: undefined } : {}), ...(story ? nothingAsked : {}) };
}

export const answersBegin = (phone: Phone, answering: PhoneAnswering): Phone => ({ ...phone, answering: [...(phone.answering ?? []), answering] });
export const answerCame = (phone: Phone, run: string): Phone => ({ ...phone, answering: phone.answering?.map(a => a.run === run ? { ...a, followUps: a.followUps.slice(1) } : a) });
export function answersOver(phone: Phone, run: string): Phone {
    const left = phone.answering?.filter(a => a.run !== run);
    return { ...phone, answering: left?.length ? left : undefined };
}
export const answersComeIn = (phone: Phone, chat: string): boolean => !!phone.answering?.some(a => a.chat === chat);

export const onACall = (phone: Phone | null | undefined): boolean => !!(phone?.activeCall || phone?.outgoingCall);

export function closePhone(phone: Phone, onClose: OnClose, byCreator = false): Phone {
    if (onACall(phone)) return byCreator
        ? { ...phone, open: false, notification: null, closeAsked: true, ...(phone.activeCall ? { activeCall: { ...phone.activeCall, hidden: true } } : {}) }
        : { ...phone, closeAsked: true };
    if (phoneStays(phone, onClose)) return { ...phone, open: true, ...showQuestion(phone), closeAsked: true };
    return { ...phone, open: false, notification: null, holdDepth: undefined, ...(phone.waiting && onClose === 'banner' ? { closeAsked: undefined } : nothingAsked) };
}
export const phoneStays = (phone: Phone | null | undefined, onClose: OnClose): boolean => onACall(phone) || !!phone?.waiting && onClose !== 'advance' && onClose !== 'banner';

const showQuestion = (phone: Phone): Partial<Phone> => ({ view: 'chat', ...(phone.waitingChat === undefined ? {} : { activeContactId: phone.waitingChat || MISC_CHAT }) });
export const firstView = (phone: Phone | null | undefined): Partial<Phone> => phone?.waiting && !phone.open ? showQuestion(phone) : { view: 'home' };

export function questionBanner(phone: Phone, keyOf: (message: Phone['messages'][number]) => string, isGroup: (chat: string) => boolean): PhoneNotification | null {
    if (!phone.waiting || phone.open) return null;
    const theirs = phone.messages.filter(m => m.senderId !== 'player' && (phone.waitingChat === undefined || keyOf(m) === phone.waitingChat)).at(-1);
    return {
        visible: true, text: theirs?.text || (theirs?.image ? '📷' : '…'), ...(theirs ? { senderId: theirs.senderId, portrait: theirs.portrait } : {}),
        ...(phone.waitingChat && isGroup(phone.waitingChat) ? { chatGroupId: phone.waitingChat } : {}),
    };
}

export function phoneAfterJump(before: Phone | null | undefined): Phone | null | undefined {
    const phone = before && letGo(before);
    if (!phone?.waiting) return phone;
    const closes = phone.closeAsked && !onACall(phone);
    const left = phone.waitingChat === undefined ? { ...phone, pendingReplies: undefined, ...nothingAsked } : questionOver(phone, phone.waitingChat);
    return closes ? { ...left, open: false } : left;
}
const letGo = (phone: Phone): Phone => phone.holdDepth === undefined && phone.activeCall?.holdDepth === undefined ? phone
    : { ...phone, holdDepth: undefined, ...(phone.activeCall ? { activeCall: { ...phone.activeCall, holdDepth: undefined } } : {}) };

export const foundPhone = (phone: Phone): { phoneBefore: { open: boolean; view?: Phone['view'] } } => ({ phoneBefore: { open: phone.open, view: phone.view } });

export function phoneAfterCall(phone: Phone, after?: VNProjectUI['phoneAfterCall'], onClose?: OnClose): Phone {
    const rest = { ...phone, activeCall: null, closeAsked: undefined }, before = phone.activeCall?.phoneBefore;
    const opened = !!phone.view && phone.view !== 'call';
    const closes = !!phone.closeAsked || !opened && (after === 'close' || after === 'before' && before?.open === false);
    if (phone.waiting && !(closes && onClose === 'banner')) return { ...rest, open: true, ...showQuestion(phone) };
    const view = opened ? phone.view : after === 'before' && before?.open && before.view && before.view !== 'call' ? before.view : 'home';
    return { ...rest, view, ...(closes ? { open: false, holdDepth: undefined } : {}) };
}
