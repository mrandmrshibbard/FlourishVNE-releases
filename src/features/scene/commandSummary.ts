import type { VNProject } from '../../types/project';
import { characterEffectLabel } from '../dialogue-effects/groups';
import { startOfText } from '../dialogue-effects/model';
import { findPhoneGroup, fillGroupLine, GROUP_LINE_DEFAULTS } from '../../components/live-preview/phone/groupChats';
import { describePosition } from './describeCommand';
import { carriedLabel } from '../player-controls/carry';

const trunc = (s: unknown, n = 32): string => {
    const v = String(s ?? '').replace(/\s+/g, ' ').trim();
    return v.length > n ? `${startOfText(v, n - 1)}…` : v;
};
const quoted = (s: unknown, n?: number) => { const v = trunc(s, n); return v ? `"${v}"` : ''; };
const join = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(' · ');

export function movementSpeedSummary(c: { how?: string; amount?: number; seconds?: number }, who: string): string {
    const how = c.how ?? 'faster', n = Number.isFinite(c.amount) ? c.amount : how === 'set' ? 100 : 50;
    const what = how === 'normal' ? '100%' : how === 'set' ? `${n}%` : `${how === 'slower' ? '−' : '+'}${n}%`;
    return `${who} ${what}${how !== 'normal' && Number(c.seconds) > 0 ? ` · ${c.seconds}s` : ''}`;
}
export function extraCommandSummary(command: any, project: VNProject, sceneCommands?: any[]): string | null {
    const p: any = project;
    const charName = (id: unknown) => (typeof id === 'string' && id && id !== 'player') ? (characterEffectLabel(p.characters?.[id]) || '?') : '';
    const named = (coll: any, id: unknown) => (typeof id === 'string' && id) ? (coll?.[id]?.name || '?') : '';
    const qty = (n: unknown) => (typeof n === 'number' && n > 1 ? ` ×${n}` : '');
    const groupName = (id: unknown) => findPhoneGroup(p.ui, id as string)?.name || '';
    switch (command?.type) {
        case 'ShowPhoneText':
        case 'PhoneIncomingText': {
            const body = command.text ? quoted(command.text) : (command.image ? '📷' : '');
            const line = command.senderId === 'player' ? `→ ${body}` : `${charName(command.senderId) || '?'}: ${body}`;
            return join(line.trim(), groupName(command.chatGroupId));
        }
        case 'PhoneGroupEvent': {
            const ui = p.ui || {};
            const g = findPhoneGroup(ui, command.chatGroupId);
            const who = command.characterId === 'player' ? (ui.phoneGroupYouLabel || GROUP_LINE_DEFAULTS.you) : charName(command.characterId);
            const line = command.event === 'joined' ? fillGroupLine(ui.phoneGroupJoinedText || GROUP_LINE_DEFAULTS.joined, { name: who, group: g?.name })
                : command.event === 'left' ? fillGroupLine(ui.phoneGroupLeftText || GROUP_LINE_DEFAULTS.left, { name: who, group: g?.name })
                : command.event === 'renamed' ? fillGroupLine(ui.phoneGroupRenamedText || GROUP_LINE_DEFAULTS.renamed, { name: who, group: command.newName || '' })
                : String(command.text || '');
            return join(g?.name || '?', trunc(line.trim(), 40));
        }
        case 'PhoneIncomingCall': return `📞 ${charName(command.callerId) || '?'}`;
        case 'StartPhoneCall': return `📞 ${charName(command.contactId) || '?'}`;
        case 'PhoneNotify': return `🔔 ${trunc(command.title || command.text) || '…'}`;
        case 'ShowPhone':
        case 'HidePhone':
        case 'HidePhoneText':
            return '';
        case 'ShowMap': return named(p.maps, command.mapId);
        case 'ShowMiniGame': return named(p.miniGames, command.gameId);
        case 'CallCommonEvent': return named(p.commonEvents, command.commonEventId);
        case 'HideScreen': return command.all ? '' : named(p.uiScreens, command.screenId);
        case 'HideHotSpot': {
            const id = command.targetCommandId;
            const all = sceneCommands || [...Object.values(p.scenes || {}), ...Object.values(p.commonEvents || {})].flatMap((s: any) => s?.commands || []);
            const target = id ? all.find((c: any) => c?.id === id) : undefined;
            return trunc(target?.name || '');
        }
        case 'AutoSave': return typeof command.slotNumber === 'number' ? `#${command.slotNumber}` : '';
        case 'MoveCharacter': return `${charName(command.characterId) || '?'} → ${describePosition(command.toPosition)}`;
        case 'PickUp': return `${command.characterSource === 'player' ? '⟨★⟩' : charName(command.characterId) || '?'} ✋ ${carriedLabel(project, command.carried)}`;
        case 'PutDown': return `↓ ${carriedLabel(project, command.carried)}`;
        case 'ChangeMusic': return `${Number.isFinite(command.speed) ? command.speed : 100}% ${command.backwards ? '◀◀' : '▶'}`;
        case 'ChangeMovementSpeed': return movementSpeedSummary(command, command.characterSource === 'player' ? '⟨★⟩' : charName(command.characterId) || '?');
        case 'ChangeAnimationSpeed': return movementSpeedSummary(command, (command.characterSource === 'player' ? '⟨★⟩' : charName(command.characterId) || '?') + (command.animationId ? ' · ' + (p.characters?.[command.characterId]?.animations?.[command.animationId]?.name || '?') : ''));
        case 'CharacterMovement': return `${command.characterSource === 'player' ? '⟨★⟩' : charName(command.characterId) || '?'} ${command.moving === 'start' ? '▶' : '■'}`;
        case 'GiveItem':
        case 'UseItem': return `${named(p.items, command.itemId) || '?'}${qty(command.quantity)}`;
        case 'DestroyItem': return `${named(p.items, command.itemId) || '?'}${command.all ? ' ×∞' : qty(command.quantity)}`;
        case 'BuyItem':
        case 'SellItem': return join(`${named(p.items, command.itemId) || '?'}${qty(command.quantity)}`, named(p.itemCollections, command.collectionId));
        case 'RestockCollection': return named(p.itemCollections, command.collectionId);
        case 'StartTimer': return join(trunc(command.timerId, 24), typeof command.duration === 'number' ? `${command.duration}s` : '');
        case 'StopTimer': return trunc(command.timerId, 24);
        case 'UnlockAchievement': return trunc(p.achievements?.[command.achievementId]?.name || '?', 28);
        case 'SetTimeOfDay': return command.mode === 'advance' ? `+${command.hours ?? 0}h` : `${command.hour ?? 0}:00`;
        case 'ColorGrade': return command.clear ? '' : join(command.preset && command.preset !== 'none' ? String(command.preset) : '', command.tintColor || '', charName(command.characterId));
        case 'Lightning': return command.storm ? '⚡ ∞' : `⚡${qty(command.flashes ?? 1) || ''}`;
        case 'Fireworks': return `✦${qty(command.bursts) || ''}`;
        case 'PlaceLights': return `💡 ×${(command.lights || []).length}`;
        case 'Spotlight': return command.enabled === false ? '' : trunc(command.spotlightId, 20);
        case 'Flashlight':
        case 'RemoveFlashlight':
        case 'ClearLights':
            return '';
        case 'StopSoundEffect': return command.audioId ? `■ ${named(p.audio, command.audioId)}` : '■';
        case 'CreditRoll': return `${(command.entries || []).length} ≡`;
        default: return null;
    }
}
