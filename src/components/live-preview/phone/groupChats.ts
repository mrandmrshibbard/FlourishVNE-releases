import type { VNProjectUI, PhoneGroupChat } from '../../../features/ui/types';
import type { VNProject } from '../../../types/project';

type PhoneGroupState = { groupNames?: Record<string, string>; groupMembers?: Record<string, string[]> } | null | undefined;

export const findPhoneGroup = (ui: Pick<VNProjectUI, 'phoneGroups'> | undefined, id: string | null | undefined): PhoneGroupChat | undefined =>
    id ? (ui?.phoneGroups || []).find(g => g.id === id) : undefined;

export const isPhoneGroupThread = (ui: Pick<VNProjectUI, 'phoneGroups'> | undefined, key: string | null | undefined): boolean =>
    !!findPhoneGroup(ui, key);

export const phoneGroupName = (group: PhoneGroupChat, phone: PhoneGroupState): string =>
    phone?.groupNames?.[group.id] ?? group.name;

export const phoneGroupMembers = (group: PhoneGroupChat, phone: PhoneGroupState): string[] =>
    phone?.groupMembers?.[group.id] ?? group.memberIds ?? [];

export const fillGroupLine = (template: string, values: { name?: string; group?: string }): string =>
    template.split('[name]').join(values.name ?? '').split('[group]').join(values.group ?? '');

export const GROUP_LINE_DEFAULTS = {
    joined: '[name] joined the group',
    left: '[name] left the group',
    renamed: '[name] named the group “[group]”',
    you: 'You',
} as const;

export const groupMemberName = (project: Pick<VNProject, 'characters' | 'ui'>, id: string | null | undefined): string =>
    id === 'player' ? ((project.ui as any)?.phoneGroupYouLabel || GROUP_LINE_DEFAULTS.you)
        : (id ? (project.characters as any)?.[id]?.name ?? '' : '');
