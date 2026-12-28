import React from 'react';
import { useCharacterAuthoring } from '../../features/character-actions/AuthoringGate';
import { CharacterActionDraft, type CharacterAction } from '../../features/character-actions/CharacterActionEditor';
import { isCharacterAction } from '../../features/character-actions/authoring';
import { OwnedActionListContext } from '../../features/dialogue-actions/OwnedActionList';
import { useDialogueAuthoring } from '../../features/dialogue-actions/AuthoringGate';
import { DialogueActionDraft, type OwnedDialogueList } from '../../features/dialogue-actions/DialogueActionEditor';
import { ORDERED_ACTION_AUTHORING_ENABLED } from '../../features/player-controls/authoring';
import { useTranslation } from 'react-i18next';
import { VNUIAction, UIActionType, GoToScreenAction, JumpToSceneAction, JumpToLabelAction, SetVariableAction, CycleLayerAssetAction } from '../../types/shared';
import { VNScene, CommandType, LabelCommand } from '../../features/scene/types';
import { VNVariable } from '../../features/variables/types';
import { useProject } from '../../contexts/ProjectContext';
import { FormField, Select } from '../ui/Form';
import SearchableSelect from '../ui/SearchableSelect';
import ConditionsEditor from '../ui/ConditionsEditor';
import ActionFields from '../ui/actionFields';
import UIActionsListEditor from '../ui/UIActionsListEditor';
import { actionLabel, defaultActionForType } from '../../utils/actionMeta';

const MENU_ACTION_TYPES: UIActionType[] = [
    UIActionType.None, UIActionType.StartNewGame, UIActionType.ContinueGame, UIActionType.GoToScreen,
    UIActionType.LoadGame, UIActionType.SaveGame, UIActionType.QuickSave, UIActionType.QuickLoad, UIActionType.DeleteSave, UIActionType.SaveSlotsNextPage, UIActionType.SaveSlotsPrevPage, UIActionType.ReturnToGame, UIActionType.ReturnToPreviousScreen,
    UIActionType.QuitToTitle, UIActionType.ExitGame, UIActionType.JumpToScene, UIActionType.JumpToLabel,
    UIActionType.SetVariable, UIActionType.ResetVariable, UIActionType.PlaySound, UIActionType.StopSound, UIActionType.PlayMusic, UIActionType.StopMusic, UIActionType.ChangeMusic, UIActionType.PlayVideo, UIActionType.CycleLayerAsset, UIActionType.ToggleScreen, UIActionType.CloseScreen, UIActionType.OpenURL, UIActionType.SetLanguage, UIActionType.OpenLanguageScreen, UIActionType.SetFullscreen, UIActionType.HideTextBox,
    UIActionType.ChangePose, UIActionType.ChangeCharacter, UIActionType.PlayCharacterAnimation, UIActionType.CharacterMovement, UIActionType.ChangeMovementSpeed, UIActionType.ChangeAnimationSpeed, UIActionType.PickUp, UIActionType.PutDown, UIActionType.PlayAnimation,
    UIActionType.ShowElement, UIActionType.HideElement, UIActionType.HideImage,
    ...(ORDERED_ACTION_AUTHORING_ENABLED ? [UIActionType.ChangeBackground, UIActionType.ShowImage] : []),
    UIActionType.CallCommonEvent,
    UIActionType.GiveItem, UIActionType.UseItem, UIActionType.DestroyItem, UIActionType.UseSelectedItem, UIActionType.RestockCollection,
    UIActionType.BuyItem, UIActionType.SellItem, UIActionType.BuySelectedItem, UIActionType.SellSelectedItem,
    UIActionType.ShowLog, UIActionType.ToggleAutoAdvance, UIActionType.ToggleSkip, UIActionType.SkipBackward,
    UIActionType.OpenPauseMenu,
    UIActionType.StartTimer, UIActionType.StopTimer, UIActionType.SetTimeOfDay, UIActionType.UnlockAchievement,
    UIActionType.ShowSpotlight, UIActionType.HideSpotlight, UIActionType.ShowFlashlight, UIActionType.HideFlashlight, UIActionType.RemoveFlashlight,
    UIActionType.ShowPhone, UIActionType.HidePhone, UIActionType.ShowPhoneText, UIActionType.HidePhoneText, UIActionType.ShowPhoneHistory, UIActionType.ShowPhoneContacts, UIActionType.OpenPhoneApp, UIActionType.ShowMap, UIActionType.ShowMiniGame,
    UIActionType.ClearUiPalette,
];

const ActionEditor: React.FC<{
    action: VNUIAction;
    allowOrderedGroup?: boolean;
    ownedList?: OwnedDialogueList;
    inChoice?: boolean;
    onActionChange: (newAction: VNUIAction) => void;
}> = ({ action, onActionChange, allowOrderedGroup = false, ownedList, inChoice }) => {
    const { project } = useProject();
    const { t } = useTranslation('ui');
    const dialogueEnabled=useDialogueAuthoring();
    const characterEnabled=useCharacterAuthoring();
    const [pendingCharacter,setPendingCharacter]=React.useState<CharacterAction|null>(null);
    const inheritedList=React.useContext(OwnedActionListContext)?.(action);
    action = action ?? { type: UIActionType.None };
    const [pendingDialogue,setPendingDialogue]=React.useState<import('../../types/shared').DisplayDialogueAction|null>(null);
    const actionTypes=[...MENU_ACTION_TYPES,...(dialogueEnabled?[UIActionType.DisplayDialogue]:[]),...(characterEnabled?[UIActionType.ShowCharacter,UIActionType.HideCharacter]:[])];
    const chooseType=(type:UIActionType)=>{
        if(isCharacterAction({type})){if(characterEnabled)setPendingCharacter({...defaultActionForType(type,project),...(action?.conditions?{conditions:structuredClone(action.conditions)}:{})} as CharacterAction);return;}
        if(type===UIActionType.DisplayDialogue){if(dialogueEnabled)setPendingDialogue({...defaultActionForType(type,project),...(action?.conditions?{conditions:structuredClone(action.conditions)}:{})} as import('../../types/shared').DisplayDialogueAction);return;}
        onActionChange(defaultActionForType(type,project));
    };

    const allLabels = React.useMemo(() => {
        const labels: Array<{ labelId: string; sceneName: string; sceneId: string }> = [];
        Object.values(project.scenes).forEach((scene: VNScene) => {
            scene.commands.forEach(cmd => {
                if (cmd.type === CommandType.Label) {
                    labels.push({ labelId: (cmd as LabelCommand).labelId, sceneName: scene.name, sceneId: scene.id });
                }
            });
        });
        return labels;
    }, [project.scenes]);

    const numericVariables = React.useMemo(() => (
        Object.values(project.variables).filter((v: VNVariable) => v.type === 'number')
    ), [project.variables]);

    if (action.type === UIActionType.RunActionList) return <UIActionsListEditor orderedParent actions={[action]} project={project} onChange={next => onActionChange(next[0])} />;

    return (
        <div>
            {pendingCharacter&&<CharacterActionDraft action={pendingCharacter} project={project} list={inheritedList??ownedList??{actions:[action],index:0,onChange:actions=>onActionChange(actions[0])}} onClose={()=>setPendingCharacter(null)} renderActions={(acts,onCh,label,ordered)=><UIActionsListEditor actions={acts} project={project} onChange={onCh} label={label} orderedParent={ordered}/>}/>}
            {pendingDialogue&&<DialogueActionDraft action={pendingDialogue} project={project} list={inheritedList??ownedList??{actions:[action],index:0,onChange:actions=>onActionChange(actions[0])}} onClose={()=>setPendingDialogue(null)}/>}
            {ORDERED_ACTION_AUTHORING_ENABLED && allowOrderedGroup && <button type="button" className="mb-2 text-sm text-sky-300 underline" onClick={() => onActionChange({ type: UIActionType.RunActionList, id: crypto.randomUUID(), execution: 'ordered-v1', actions: [action] })}>{t('orderedActions.addList', 'Add an ordered list')}</button>}
            <FormField label={t('actionEditor.actionType')}>
                <SearchableSelect
                    value={action.type}
                    onChange={v => chooseType(v as UIActionType)}
                    options={actionTypes.map(at => ({ value: at, label: actionLabel(at, t) }))}
                    placeholder={t('actionEditor.actionType')}
                />
            </FormField>
            <ActionFields action={action} project={project} onChange={onActionChange} options={{ variant: 'form', inChoice, renderActionList: (acts, onCh, lbl, ordered) => (
                <UIActionsListEditor actions={acts} project={project} onChange={onCh} label={lbl} orderedParent={ordered} />
            ) }} />
            {action.type !== UIActionType.None && (
                <div className="mt-2">
                    <ConditionsEditor
                        collapsible
                        title={t('actionEditor.runOnlyIf')}
                        conditions={action.conditions}
                        project={project}
                        onChange={newConditions => onActionChange({ ...action, conditions: newConditions })}
                    />
                </div>
            )}
        </div>
    );
};

export default ActionEditor;
