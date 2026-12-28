import { CommandType } from '../../features/scene/types';
import type { VNCommand } from '../../features/scene/types';

export type InspectorGroupId =
    | 'content'
    | 'transform'
    | 'appearance'
    | 'effects'
    | 'media'
    | 'animation'
    | 'audio'
    | 'logic'
    | 'conditions';

export interface InspectorGroupMeta {
    id: InspectorGroupId;
    i18nKey: string;
    label: string;
    glyph: string;
}

export const INSPECTOR_GROUPS: Record<InspectorGroupId, InspectorGroupMeta> = {
    content:    { id: 'content',    i18nKey: 'inspectorGroups.content',    label: 'Content',    glyph: '✎' },
    transform:  { id: 'transform',  i18nKey: 'inspectorGroups.transform',  label: 'Transform',  glyph: '✣' },
    appearance: { id: 'appearance', i18nKey: 'inspectorGroups.appearance', label: 'Appearance', glyph: '🎨' },
    effects:    { id: 'effects',    i18nKey: 'inspectorGroups.effects',    label: 'Effects',    glyph: '✦' },
    media:      { id: 'media',      i18nKey: 'inspectorGroups.media',      label: 'Media',      glyph: '🖼' },
    animation:  { id: 'animation',  i18nKey: 'inspectorGroups.animation',  label: 'Animation',  glyph: '↗' },
    audio:      { id: 'audio',      i18nKey: 'inspectorGroups.audio',      label: 'Audio',      glyph: '♪' },
    logic:      { id: 'logic',      i18nKey: 'inspectorGroups.logic',      label: 'Logic',      glyph: '⚙' },
    conditions: { id: 'conditions', i18nKey: 'inspectorGroups.conditions', label: 'Conditions', glyph: '⚑' },
};

export const GROUP_ORDER: InspectorGroupId[] = [
    'content', 'transform', 'appearance', 'effects', 'media', 'animation', 'audio', 'logic', 'conditions',
];

export function getCommandGroups(
    command: VNCommand | null | undefined,
    opts?: { branchIf?: boolean },
): InspectorGroupId[] {
    if (!command) return [];
    if (command.type === CommandType.BranchStart) {
        return opts?.branchIf ? order(['conditions']) : order(['content']);
    }
    switch (command.type) {
        case CommandType.Dialogue:
            return order(['content', 'effects', 'conditions']);
        case CommandType.ShowButton:
            return order(['content', 'transform', 'appearance', 'media', 'animation', 'audio', 'logic', 'conditions']);
        case CommandType.ShowItem:
            return order(['content', 'transform', 'appearance', 'media', 'animation', 'audio', 'logic', 'conditions']);
        case CommandType.ShowText:
            return order(['content', 'transform', 'appearance', 'effects', 'animation', 'conditions']);
        case CommandType.ShowImage:
            return order(['content', 'transform', 'appearance', 'animation', 'conditions']);
        case CommandType.ShowCharacter:
            return order(['content', 'transform', 'effects', 'animation', 'conditions']);
        case CommandType.SetCharacterLayer:
            return order(['content', 'animation', 'conditions']);
        case CommandType.SetCharacterPose:
            return order(['content', 'animation', 'conditions']);
        case CommandType.PlayCharacterAnimation:
            return order(['content', 'conditions']);
        case CommandType.CharacterMovement:
        case CommandType.ChangeMovementSpeed:
        case CommandType.ChangeAnimationSpeed:
            return order(['content', 'conditions']);
        case CommandType.PickUp:
        case CommandType.PutDown:
            return order(['content', 'conditions']);
        case CommandType.HideCharacter:
        case CommandType.HideText:
        case CommandType.HideImage:
        case CommandType.HideButton:
            return order(['content', 'animation', 'conditions']);
        case CommandType.HideHotSpot:
        case CommandType.StopMovie:
            return order(['content', 'conditions']);
        case CommandType.PlayMovie:
            return order(['content', 'transform', 'appearance', 'conditions']);
        case CommandType.ShowHotSpot:
            return order(['content', 'transform', 'appearance', 'logic', 'conditions']);
        case CommandType.ShowPhoneText:
        case CommandType.ShowPhone:
        case CommandType.HidePhone:
        case CommandType.HidePhoneText:
        case CommandType.PhoneIncomingText:
        case CommandType.PhoneIncomingCall:
        case CommandType.StartPhoneCall:
        case CommandType.ShowMap:
        case CommandType.ShowMiniGame:
        case CommandType.PhoneNotify:
        case CommandType.PhoneGroupEvent:
            return order(['content', 'conditions']);
        case CommandType.CreditRoll:
            return order(['content', 'appearance', 'media', 'logic', 'conditions']);
        case CommandType.SpawnParticles:
            return order(['content', 'effects', 'conditions']);
        case CommandType.TweenElement:
            return order(['content', 'transform', 'appearance', 'conditions']);
        case CommandType.MoveCharacter:
            return order(['content', 'conditions']);
        case CommandType.StartTimer:
            return order(['content', 'conditions']);
        case CommandType.GiveItem:
        case CommandType.DestroyItem:
        case CommandType.RestockCollection:
            return order(['content', 'conditions']);
        case CommandType.UseItem:
        case CommandType.BuyItem:
        case CommandType.SellItem:
            return order(['content', 'logic', 'conditions']);
        case CommandType.StopTimer:
        case CommandType.UnlockAchievement:
            return order(['content', 'conditions']);
        case CommandType.SetTimeOfDay:
            return order(['content', 'conditions']);
        case CommandType.SetBackground:
            return order(['content', 'animation', 'conditions']);
        case CommandType.PlayMusic:
        case CommandType.StopMusic:
        case CommandType.ChangeMusic:
        case CommandType.PlaySoundEffect:
        case CommandType.StopSoundEffect:
            return order(['audio', 'conditions']);
        case CommandType.SetVariable:
            return order(['logic', 'conditions']);
        case CommandType.Choice:
            return order(['content', 'conditions']);
        case CommandType.Jump:
        case CommandType.Wait:
        case CommandType.TextInput:
        case CommandType.ShakeScreen:
        case CommandType.TintScreen:
        case CommandType.ColorGrade:
        case CommandType.PanZoomScreen:
        case CommandType.ResetScreenEffects:
        case CommandType.AutoSave:
        case CommandType.FlashScreen:
        case CommandType.Lightning:
        case CommandType.Flashlight:
        case CommandType.RemoveFlashlight:
        case CommandType.Spotlight:
        case CommandType.Fireworks:
        case CommandType.PlaceLights:
        case CommandType.ClearLights:
        case CommandType.SetScreenOverlayEffect:
        case CommandType.ShowScreen:
        case CommandType.HideScreen:
        case CommandType.Label:
        case CommandType.JumpToLabel:
        case CommandType.Group:
        case CommandType.RunScript:
        case CommandType.StopParticles:
        case CommandType.CallCommonEvent:
        case CommandType.BranchElseIf:
            return order(['content', 'conditions']);
        case CommandType.BranchElse:
        case CommandType.BranchEnd:
            return order(['content']);
        default:
            return [];
    }
}

export function isCommandGrouped(command: VNCommand | null | undefined): boolean {
    return getCommandGroups(command).length > 0;
}

export function commandGroupLabel(commandType: CommandType | string, groupId: InspectorGroupId): { i18nKey: string; fallback: string } {
    if (groupId === 'logic' && (commandType === CommandType.UseItem || commandType === CommandType.BuyItem || commandType === CommandType.SellItem)) {
        return { i18nKey: 'inspectorGroups.itemOutcome', fallback: 'What happens next' };
    }
    if (groupId === 'animation' && commandType === CommandType.SetBackground) {
        return { i18nKey: 'inspectorGroups.transitionBg', fallback: 'Transition' };
    }
    if (groupId === 'conditions' && commandType === CommandType.BranchStart) {
        return { i18nKey: 'inspectorGroups.branchIf', fallback: 'If' };
    }
    if (groupId === 'conditions' && commandType === CommandType.BranchElseIf) {
        return { i18nKey: 'inspectorGroups.branchElseIf', fallback: 'Otherwise if' };
    }
    const meta = INSPECTOR_GROUPS[groupId];
    return { i18nKey: meta.i18nKey, fallback: meta.label };
}

function order(ids: InspectorGroupId[]): InspectorGroupId[] {
    return GROUP_ORDER.filter(id => ids.includes(id));
}
