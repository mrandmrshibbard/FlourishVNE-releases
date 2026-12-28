
import {
    ShowPhoneCommand,
    HidePhoneCommand,
    ShowPhoneTextCommand,
    HidePhoneTextCommand,
    PhoneGroupEventCommand,
} from '../../../features/scene/types';
import { CommandContext, CommandResult } from './types';
import { PhoneMessage, PhoneCameraRollEntry } from '../types/gameState';
import {phoneIsAvailable} from '../../../utils/phoneAvailability';
import { closePhone, MISC_CHAT } from '../phone/phoneQuestions';
import { findPhoneGroup, phoneGroupName, phoneGroupMembers, fillGroupLine, groupMemberName, GROUP_LINE_DEFAULTS } from '../phone/groupChats';

const basePhone = (context: CommandContext) => ({
    open: false,
    messages: [],
    ...(context.playerState.uiState.phone || {}),
});

export const phoneThreadKey = (m: PhoneMessage): string => {
    const k = (m.contactId as string) ?? (m.senderId !== 'player' ? (m.senderId as string) : '');
    return k === '__misc__' ? '' : k;
};

export const countPhoneThread = (messages: PhoneMessage[], key: string): number =>
    messages.filter(m => phoneThreadKey(m) === key).length;

export const collectToCameraRoll = (roll: PhoneCameraRollEntry[] | undefined, msg: PhoneMessage): PhoneCameraRollEntry[] | undefined => {
    if (!msg.image) return roll;
    const cur = roll || [];
    if (cur.some(e => e.id === msg.id)) return roll;
    return [...cur, { id: msg.id, image: msg.image, senderId: msg.senderId, contactId: msg.contactId, caption: msg.text || undefined, order: cur.length }];
};

export const handleShowPhone = (_command: ShowPhoneCommand, context: CommandContext): CommandResult => {
    if (!phoneIsAvailable(context.project.ui)) return {advance:true};
    return {
        advance: true,
        updates: { uiState: { phone: { ...basePhone(context), open: true, view: 'home', notification: null } } },
    };
};

export const handleHidePhone = (_command: HidePhoneCommand, context: CommandContext): CommandResult => {
    if (!phoneIsAvailable(context.project.ui)) return {advance:true};
    return {
        advance: true,
        updates: { uiState: { phone: closePhone(basePhone(context), context.project.ui.phoneOnCloseBehavior === 'banner' ? 'banner' : 'resume', true) } },
    };
};

export const handleShowPhoneText = (command: ShowPhoneTextCommand, context: CommandContext): CommandResult => {
    if (!phoneIsAvailable(context.project.ui)) return {advance:true};
    const prev = basePhone(context);
    const messages = prev.messages;
    const groupId = findPhoneGroup(context.project.ui, command.chatGroupId)?.id;
    const msg: PhoneMessage = {
        id: `${command.id}-${messages.length}`,
        senderId: command.senderId,
        text: command.text,
        ...(command.portrait ? { portrait: command.portrait } : {}),
        ...(command.image ? { image: command.image } : {}),
        ...(groupId ? { contactId: groupId }
            : command.senderId !== 'player'
            ? { contactId: command.senderId }
            : ((prev as any).activeContactId && (prev as any).activeContactId !== '__misc__' ? { contactId: (prev as any).activeContactId } : {})),
    };
    const hasChoices = !!(command.choices && command.choices.length > 0);
    const nextMessages = [...messages, msg];
    const threadKey = phoneThreadKey(msg);
    const behind = !!(prev as any).waiting && !hasChoices;
    return {
        advance: !hasChoices,
        updates: {
            uiState: {
                phone: {
                    ...prev,
                    open: true,
                    view: behind ? (prev as any).view : 'chat',
                    activeContactId: behind ? (prev as any).activeContactId : groupId ?? (command.senderId !== 'player' ? command.senderId : (prev as any).activeContactId || (hasChoices ? MISC_CHAT : (prev as any).activeContactId)),
                    messages: nextMessages,
                    cameraRoll: collectToCameraRoll((prev as any).cameraRoll, msg),
                    ...(behind ? {} : { threadLastRead: { ...((prev as any).threadLastRead || {}), [threadKey]: countPhoneThread(nextMessages, threadKey) } }),
                    ...(hasChoices ? { waiting: true, waitingCommandId: command.id, waitingChat: threadKey, pendingChoices: command.choices, closeAsked: undefined,
                        chatReplies: Object.fromEntries(Object.entries((prev as any).chatReplies ?? {}).filter(([chat]) => chat !== threadKey)) as any } : {}),
                    typing: null,
                },
            },
        },
    };
};

export const handleHidePhoneText = (_command: HidePhoneTextCommand, context: CommandContext): CommandResult => {
    if (!phoneIsAvailable(context.project.ui)) return {advance:true};
    return {
        advance: true,
        updates: { uiState: { phone: { ...basePhone(context), messages: [], pendingChoices: undefined, pendingReplies: undefined, chatReplies: undefined, activeTextConvo: null, typing: null } } },
    };
};

export const handlePhoneGroupEvent = (command: PhoneGroupEventCommand, context: CommandContext): CommandResult => {
    const ui = context.project.ui as any;
    if (!phoneIsAvailable(ui)) return { advance: true };
    const group = findPhoneGroup(ui, command.chatGroupId);
    if (!group) return { advance: true };
    const prev = basePhone(context) as any;
    const who = groupMemberName(context.project, command.characterId);
    const members = phoneGroupMembers(group, prev);
    let groupMembers = prev.groupMembers;
    let groupNames = prev.groupNames;
    let text = '';
    if (command.event === 'joined') {
        if (command.characterId && command.characterId !== 'player' && !members.includes(command.characterId)) groupMembers = { ...(prev.groupMembers || {}), [group.id]: [...members, command.characterId] };
        text = fillGroupLine(ui.phoneGroupJoinedText || GROUP_LINE_DEFAULTS.joined, { name: who, group: phoneGroupName(group, prev) });
    } else if (command.event === 'left') {
        if (command.characterId && command.characterId !== 'player') groupMembers = { ...(prev.groupMembers || {}), [group.id]: members.filter(m => m !== command.characterId) };
        text = fillGroupLine(ui.phoneGroupLeftText || GROUP_LINE_DEFAULTS.left, { name: who, group: phoneGroupName(group, prev) });
    } else if (command.event === 'renamed') {
        const newName = (command.newName || '').trim();
        if (newName) groupNames = { ...(prev.groupNames || {}), [group.id]: newName };
        text = fillGroupLine(ui.phoneGroupRenamedText || GROUP_LINE_DEFAULTS.renamed, { name: who, group: newName || phoneGroupName(group, prev) });
    } else {
        text = command.text || '';
    }
    text = text.trim();
    if (!text) return { advance: true };
    const msg: PhoneMessage = { id: `${command.id}-${prev.messages.length}`, senderId: command.characterId || 'player', text, contactId: group.id, system: true };
    const messages = [...prev.messages, msg];
    const watching = prev.open && prev.activeContactId === group.id;
    return {
        advance: true,
        updates: {
            uiState: {
                phone: {
                    ...prev, messages,
                    ...(groupMembers ? { groupMembers } : {}),
                    ...(groupNames ? { groupNames } : {}),
                    ...(watching ? { threadLastRead: { ...(prev.threadLastRead || {}), [group.id]: countPhoneThread(messages, group.id) } } : {}),
                },
            },
        },
    };
};
