import { movementSpeedSummary } from '../features/scene/commandSummary';
import { characterEffectLabel } from '../features/dialogue-effects/groups';
import { startOfText } from '../features/dialogue-effects/model';
import { ORDERED_ACTION_AUTHORING_ENABLED } from '../features/player-controls/authoring';
import { DIALOGUE_ACTION_AUTHORING_ENABLED } from '../features/dialogue-actions/availability';
import { CHARACTER_ACTION_AUTHORING_ENABLED } from '../features/character-actions/availability';
import { newCharacterAction, characterActionSummary } from '../features/character-actions/authoring';
import { stripDialogueTextCodes } from '../components/live-preview/dialogueTextCodes';
import type { TFunction } from 'i18next';
import { VNID } from '../types';
import { VNProject } from '../types/project';
import { VNUIAction, UIActionType } from '../types/shared';
import { VNScene, CommandType, LabelCommand } from '../features/scene/types';
import { summarizeSetVariable } from './variableLanguage';
import { startingValue } from './runtimeRules';

const pendingPlayerActions = new Set<UIActionType>([
    ...(CHARACTER_ACTION_AUTHORING_ENABLED ? [] : [UIActionType.ShowCharacter, UIActionType.HideCharacter]),
    ...(DIALOGUE_ACTION_AUTHORING_ENABLED ? [] : [UIActionType.DisplayDialogue]),
    UIActionType.RunActionList, ...(ORDERED_ACTION_AUTHORING_ENABLED ? [] : [UIActionType.ChangeBackground, UIActionType.ShowImage]),
]);
export const AUTHORABLE_UI_ACTION_TYPES = Object.values(UIActionType).filter(type => !pendingPlayerActions.has(type));


export function actionLabel(type: string, t: TFunction): string {
    const key = 'actions.' + (type.charAt(0).toLowerCase() + type.slice(1));
    const translated = t(key);
    return translated === key ? type : translated;
}

export function defaultActionForType(type: UIActionType, project: VNProject): VNUIAction {
    const base = { type } as any;
    const firstKey = (rec?: Record<string, unknown>) => (rec ? Object.keys(rec)[0] || '' : '');
    switch (type) {
        case UIActionType.ShowCharacter:
        case UIActionType.HideCharacter:
            return newCharacterAction(type, project);
        case UIActionType.DisplayDialogue:
            return { type, id: crypto.randomUUID(), characterId: null, text: '' };
        case UIActionType.ChangeBackground:
            return { type, destination: 'owner', color: '#000000', transition: 'instant', duration: .3 };
        case UIActionType.ShowImage:
            return { type, visualId: '', destination: 'owner', transition: 'instant', duration: .3 };
        case UIActionType.RunActionList:
            return { type, id: crypto.randomUUID(), execution: 'ordered-v1', actions: [] };
        case UIActionType.GoToScreen:
        case UIActionType.ToggleScreen:
            return { ...base, targetScreenId: firstKey(project.uiScreens) };
        case UIActionType.JumpToScene:
            return { ...base, targetSceneId: project.startSceneId || firstKey(project.scenes), sameScene: 'restart' };
        case UIActionType.JumpToLabel: {
            let firstLabel = '';
            for (const scene of Object.values(project.scenes) as VNScene[]) {
                const labelCmd = scene.commands.find(cmd => cmd.type === CommandType.Label);
                if (labelCmd) { firstLabel = (labelCmd as LabelCommand).labelId; break; }
            }
            return { ...base, targetLabel: firstLabel };
        }
        case UIActionType.SetVariable: {
            const first = Object.values(project.variables).find(v => !v.isInternal);
            return { ...base, variableId: first?.id ?? '', operator: 'set', value: startingValue(first?.type) };
        }
        case UIActionType.OpenPhoneApp:
            return { ...base, appId: 'chat' };
        case UIActionType.ShowMap:
            return { ...base, mapId: firstKey((project as any).maps) };
        case UIActionType.ShowMiniGame:
            return { ...base, gameId: firstKey((project as any).miniGames) };
        case UIActionType.ResetVariable:
            return { ...base, variableId: firstKey(project.variables) };
        case UIActionType.PlaySound:
            return { ...base, audioId: firstKey(project.audio), volume: 1, loop: false };
        case UIActionType.PlayMusic:
            return { ...base, audioId: firstKey(project.audio), volume: 1, loop: true, fadeDuration: 1 };
        case UIActionType.StopMusic:
            return { ...base, fadeDuration: 1 };
        case UIActionType.StopSound:
            return { ...base, audioId: null, fadeDuration: 0 };
        case UIActionType.SaveSlotsNextPage:
        case UIActionType.SaveSlotsPrevPage:
            return { ...base, targetElementId: null };
        case UIActionType.PlayVideo:
            return { ...base, videoId: firstKey(project.videos), loop: false, blockInput: false, onEndActions: [] };
        case UIActionType.CycleLayerAsset: {
            const firstCharId = firstKey(project.characters);
            const firstChar = (project.characters as any)[firstCharId];
            return { ...base, characterId: firstCharId, layerId: firstChar ? firstKey(firstChar.layers) : '', variableId: firstKey(project.variables), direction: 'next' };
        }
        case UIActionType.ChangePose:
            return { ...base, characterId: firstKey(project.characters), poseId: null, transition: 'instant', duration: 0.3 };
        case UIActionType.ChangeCharacter: {
            const ids = Object.keys(project.characters || {});
            return { ...base, fromCharacterId: ids[0] || '', toCharacterId: ids[1] || ids[0] || '', expressionId: null, poseId: null };
        }
        case UIActionType.PlayCharacterAnimation:
            return { ...base, characterId: firstKey(project.characters), animationId: null };
        case UIActionType.PickUp:
            return { ...base, characterId: firstKey(project.characters) };
        case UIActionType.ChangeMusic:
            return { ...base };
        case UIActionType.PutDown:
            return { ...base };
        case UIActionType.ChangeMovementSpeed:
        case UIActionType.ChangeAnimationSpeed:
            return { ...base, characterId: firstKey(project.characters), how: 'faster', amount: 50 };
        case UIActionType.CharacterMovement:
            return { ...base, characterId: firstKey(project.characters) };
        case UIActionType.OpenURL:
            return { ...base, url: 'https://', newTab: true };
        case UIActionType.CloseScreen:
            return { ...base };
        case UIActionType.SetFullscreen:
            return { ...base, mode: 'toggle' };
        case UIActionType.OpenLanguageScreen:
        case UIActionType.HideTextBox:
        case UIActionType.QuickSave:
        case UIActionType.QuickLoad:
            return { ...base };
        case UIActionType.UnlockAchievement:
            return { ...base, achievementId: firstKey((project as any).achievements) };
        case UIActionType.SetLanguage:
            return { ...base, languageCode: (project as any).localization?.languages?.[0]?.code || '' };
        case UIActionType.CallCommonEvent:
            return { ...base, commonEventId: firstKey((project as any).commonEvents) };
        case UIActionType.ShowElement:
        case UIActionType.HideElement:
            return { ...base, targetElementId: '' };
        case UIActionType.HideImage:
            return { ...base, targetCommandId: '' };
        case UIActionType.ChangeImage:
            return { ...base, targetElementId: '', newImageId: '' as VNID };
        case UIActionType.PlayAnimation:
            return { ...base, targetElementId: '', animation: 'shake', duration: 500 };
        case UIActionType.GiveItem:
        case UIActionType.DestroyItem:
            return { ...base, itemId: firstKey(project.items), quantity: 1 };
        case UIActionType.UseItem:
        case UIActionType.CarryItem:
            return { ...base, itemId: firstKey(project.items) };
        case UIActionType.RestockCollection:
            return { ...base, collectionId: firstKey(project.itemCollections) };
        case UIActionType.BuyItem:
        case UIActionType.SellItem:
            return { ...base, itemId: firstKey(project.items), collectionId: firstKey(project.itemCollections) };
        case UIActionType.BuySelectedItem:
        case UIActionType.SellSelectedItem:
            return { ...base, collectionId: firstKey(project.itemCollections) };
        case UIActionType.SaveGame:
        case UIActionType.LoadGame:
        case UIActionType.DeleteSave:
            return { ...base, slotNumber: 1 };
        case UIActionType.StartTimer:
            return { ...base, timerId: '', mode: 'countdown', duration: 10, from: 0, interval: 1, loop: false, onComplete: [] };
        case UIActionType.StopTimer:
            return { ...base, timerId: '' };
        case UIActionType.SetTimeOfDay:
            return { ...base, mode: 'set', hour: 18, hours: 1, transitionDuration: 2 };
        case UIActionType.ShowFlashlight:
            return { ...base, radius: 22, softness: 0.6, darkness: 0.85, color: '#000000', toggleKey: 'f', affectsDialogue: true };
        case UIActionType.ShowSpotlight:
            return { ...base, intensity: 0.85, beamWidth: 45, sourceWidth: 8, height: 100, falloff: 0.5, color: '#fff3d6', followMouse: true, swivelMax: 30, toggleKey: 'f', affectsDialogue: true };
        default:
            return base;
    }
}

export function collectTimerIds(project: VNProject): string[] {
    const ids = new Set<string>();
    for (const m of JSON.stringify(project).matchAll(/"timerId"\s*:\s*"([^"]*)"/g)) {
        const id = m[1].trim();
        if (id) ids.add(id);
    }
    return [...ids].sort((a, b) => a.localeCompare(b));
}

export const timerNameKey = (timerId?: string | null) => (timerId || '').trim().toLowerCase() || 'default';

export function countStartTimers(project: VNProject): Map<string, number> {
    const counts = new Map<string, number>();
    const walk = (value: unknown, depth: number) => {
        if (!value || typeof value !== 'object' || depth > 64) return;
        if (Array.isArray(value)) { for (const item of value) walk(item, depth + 1); return; }
        const o = value as Record<string, unknown>;
        if (o.type === 'StartTimer') { const key = timerNameKey(typeof o.timerId === 'string' ? o.timerId : ''); counts.set(key, (counts.get(key) ?? 0) + 1); }
        for (const item of Object.values(o)) walk(item, depth + 1);
    };
    walk(project, 0);
    return counts;
}

export function actionSummaryDetail(action: VNUIAction, project: VNProject, t?: TFunction): string {
    const a = action as any;
    if (a.visualId) return project.controlVisuals?.[a.visualId]?.name ?? '';
    if (action.type === UIActionType.ChangeBackground) return a.reset ? (t?.('visualActions.reset') ?? '') : project.backgrounds[a.backgroundId]?.name || project.images[a.backgroundId]?.name || project.videos[a.videoId]?.name || a.color || '';
    switch (action.type) {
        case UIActionType.ShowCharacter:
        case UIActionType.HideCharacter:
            return characterActionSummary(a, project, t);
        case UIActionType.DisplayDialogue: {
            const speaker = a.characterSource === 'player' ? t?.('dialogueAction.player') || "Player's Character" : characterEffectLabel(project.characters[a.characterId]) || t?.('dialogueAction.narrator') || 'Narrator';
            const text = stripDialogueTextCodes(typeof a.text === 'string' ? a.text : '', a.textEffectGroups).replace(/\s+/g,' ').trim();
            return `${speaker}: ${text.length > 70 ? startOfText(text, 67) + '…' : text}`;
        }
        case UIActionType.SetVariable:
            return summarizeSetVariable(project, a);
        case UIActionType.ResetVariable:
            return a.variableId ? (project.variables[a.variableId]?.name || '') : 'every variable';
        case UIActionType.GoToScreen:
        case UIActionType.ToggleScreen:
            return (project.uiScreens[a.targetScreenId] as any)?.name || '';
        case UIActionType.JumpToScene:
            return (project.scenes[a.targetSceneId] as any)?.name || '';
        case UIActionType.JumpToLabel:
            return a.targetLabel || '';
        case UIActionType.OpenPhoneApp:
            return a.appId || '';
        case UIActionType.SaveSlotsNextPage:
        case UIActionType.SaveSlotsPrevPage: {
            if (!a.targetElementId) return '';
            for (const screen of Object.values(project.uiScreens || {}) as any[]) {
                const gridEl = screen?.elements?.[a.targetElementId];
                if (gridEl) return gridEl.name || '';
            }
            return '';
        }
        case UIActionType.ShowMap:
            return ((project as any).maps?.[a.mapId] as any)?.name || '';
        case UIActionType.ShowMiniGame:
            return ((project as any).miniGames?.[a.gameId] as any)?.name || '';
        case UIActionType.PlaySound:
        case UIActionType.PlayMusic:
            return (project.audio[a.audioId] as any)?.name || '';
        case UIActionType.ChangeMusic:
            return `${Number.isFinite(a.speed) ? a.speed : 100}% ${a.backwards ? '◀◀' : '▶'}`;
        case UIActionType.ChangeMovementSpeed:
        case UIActionType.ChangeAnimationSpeed:
            return movementSpeedSummary(a, (a.characterSource === 'player' ? '⟨★⟩' : (project.characters?.[a.characterId] as any)?.name || '?')
                + (a.animationId ? ' · ' + ((project.characters?.[a.characterId] as any)?.animations?.[a.animationId]?.name || '?') : ''));
        case UIActionType.StopSound:
            return a.audioId ? ((project.audio[a.audioId] as any)?.name || '') : 'all sounds';
        case UIActionType.PlayVideo:
            return (project.videos[a.videoId] as any)?.name || (project.backgrounds[a.videoId] as any)?.name || (project.images?.[a.videoId] as any)?.name || '';
        case UIActionType.CallCommonEvent:
            return ((project as any).commonEvents?.[a.commonEventId])?.name || '';
        case UIActionType.GiveItem:
        case UIActionType.UseItem:
        case UIActionType.DestroyItem:
        case UIActionType.CarryItem:
        case UIActionType.BuyItem:
        case UIActionType.SellItem:
            return (project.items?.[a.itemId] as any)?.name || '';
        case UIActionType.RestockCollection:
        case UIActionType.BuySelectedItem:
        case UIActionType.SellSelectedItem:
            return (project.itemCollections?.[a.collectionId] as any)?.name || '';
        case UIActionType.StartTimer:
            return `${a.mode === 'stopwatch' ? '⏱' : '⏳'} ${a.timerId || 'default'} · ${a.duration ?? 0}s`;
        case UIActionType.StopTimer:
            return a.timerId || 'default';
        case UIActionType.SetTimeOfDay:
            return a.mode === 'advance' ? `+${a.hours ?? 0}h` : `→ ${a.hour ?? 0}h`;
        default:
            return '';
    }
}
