import React from 'react';
import { useCharacterAuthoring } from '../../features/character-actions/AuthoringGate';
import { CharacterActionDraft, type CharacterAction } from '../../features/character-actions/CharacterActionEditor';
import { isCharacterAction, needsOwnedOrder } from '../../features/character-actions/authoring';
import { useDialogueAuthoring } from '../../features/dialogue-actions/AuthoringGate';
import { DialogueActionDraft } from '../../features/dialogue-actions/DialogueActionEditor';
import ActionOrderMode from './ActionOrderMode';
import { orderedActions } from '../../features/player-controls/model';
import ActionOrderButtons from './ActionOrderButtons';
import { useTranslation } from 'react-i18next';
import { VNProject } from '../../types/project';
import { VNID } from '../../types';
import { VNUIAction, UIActionType, VNCondition } from '../../types/shared';
import { CollapsibleSection } from './CollapsibleSection';
import ConditionsEditor from './ConditionsEditor';
import { PlusIcon, TrashIcon } from '../icons';
import ActionFields from './actionFields';
import { actionLabel, actionSummaryDetail, defaultActionForType, AUTHORABLE_UI_ACTION_TYPES } from '../../utils/actionMeta';
import SearchableSelect from './SearchableSelect';

export interface ActionTargetableElement {
    id: VNID;
    name: string;
}

interface UIActionsListEditorProps {
    actions: VNUIAction[];
    project: VNProject;
    targetableElements?: ActionTargetableElement[];
    onChange: (actions: VNUIAction[]) => void;
    label?: string;
    orderedParent?: boolean;
    inChoice?: boolean;
    quickAdd?: { type: UIActionType; label: string; disabledHint?: string }[];
}

const UIActionsListEditor: React.FC<UIActionsListEditorProps> = ({
    actions: storedActions,
    project,
    targetableElements,
    onChange: storeChange,
    label,
    orderedParent = false,
    inChoice = false,
    quickAdd,
}) => {
    const { t } = useTranslation('ui');
    const dialogueEnabled=useDialogueAuthoring();
    const characterEnabled=useCharacterAuthoring();
    const [pendingCharacter,setPendingCharacter]=React.useState<{index:number;action:CharacterAction}|null>(null);
    const [pendingDialogue,setPendingDialogue]=React.useState<{index:number;action:import('../../types/shared').DisplayDialogueAction}|null>(null);
    const listLabel = label ?? t('actionsList.actions');
    const group = storedActions.length === 1 && storedActions[0].type === UIActionType.RunActionList ? storedActions[0] as import('../../types/shared').RunActionListAction : undefined;
    const actions = group?.actions ?? storedActions;
    const onChange = (next: VNUIAction[]) => storeChange(group ? [{ ...group, actions: next }] : next);

    const addAction = () => onChange([...actions, { type: UIActionType.None }]);
    const removeAction = (index: number) => onChange(actions.filter((_, i) => i !== index));
    const replaceAction = (index: number, next: VNUIAction) => {
        const arr = [...actions];
        arr[index] = next;
        onChange(arr);
    };
    const changeActionType = (index: number, newType: UIActionType) => {
        if(isCharacterAction({type:newType})){if(characterEnabled)setPendingCharacter({index,action:{...defaultActionForType(newType,project),...(actions[index].conditions?{conditions:structuredClone(actions[index].conditions)}:{})} as CharacterAction});return;}
        if(newType===UIActionType.DisplayDialogue){if(dialogueEnabled)setPendingDialogue({index,action:{...defaultActionForType(newType,project),...(actions[index].conditions?{conditions:structuredClone(actions[index].conditions)}:{})} as import('../../types/shared').DisplayDialogueAction});return;}
        replaceAction(index, defaultActionForType(newType, project));
    };

    return (
        <div>
            {pendingCharacter&&<CharacterActionDraft action={pendingCharacter.action} project={project} list={{actions:storedActions,index:pendingCharacter.index,ordered:orderedParent,onChange:storeChange}} onClose={()=>setPendingCharacter(null)} renderActions={(acts,onCh,label,ordered)=><UIActionsListEditor actions={acts} project={project} onChange={onCh} label={label} orderedParent={ordered}/>}/>}
            {pendingDialogue&&<DialogueActionDraft action={pendingDialogue.action} project={project} list={{actions:storedActions,index:pendingDialogue.index,ordered:orderedParent,onChange:storeChange}} onClose={()=>setPendingDialogue(null)}/>}
            {!orderedParent && <ActionOrderMode disabledReason={group?.actions.some(needsOwnedOrder)?t(group.actions.some(isCharacterAction)?'characterAction.needsOrder':'dialogueAction.needsOrder'):undefined} canDisable={!group?.conditions?.length && !group?.actions.some(needsOwnedOrder)} enabled={!!group} label={listLabel} onChange={enabled => storeChange(enabled ? orderedActions(storedActions) : group?.actions ?? storedActions)} />}
            {group && <ConditionsEditor collapsible title={t('actionEditor.runOnlyIf')} conditions={group.conditions} project={project} onChange={conditions => storeChange([{ ...group, conditions }])} />}
            
            <div className="flex items-center justify-between mb-1">
                <span className="text-[var(--text-secondary)] text-xs font-semibold">{listLabel}</span>
                <button onClick={addAction} className="text-sky-400 hover:text-sky-300 text-xs flex items-center gap-0.5">
                    <PlusIcon className="w-3 h-3" /> {t('actionsList.add')}
                </button>
            </div>
            {!!quickAdd?.length && (
                <div className="flex flex-wrap gap-1.5 mb-1.5">
                    {quickAdd.map(q => (
                        <button key={q.type} type="button" disabled={!!q.disabledHint} title={q.disabledHint}
                            onClick={() => onChange([...actions, defaultActionForType(q.type, project)])}
                            className="px-2 py-1 rounded-full border border-dashed border-sky-500/60 text-[11px] text-sky-300 hover:text-white hover:border-sky-300 disabled:opacity-40 disabled:cursor-not-allowed">
                            + {q.label}
                        </button>
                    ))}
                </div>
            )}
            {!group && !orderedParent && actions.length > 1 && <p className="text-sm text-[var(--text-secondary)] mb-2">{t('actionsList.orderConsistent', 'Actions run from top to bottom. Called events finish before later actions. Place navigation and confirmation actions last.')}</p>}
            {actions.length === 0 && (
                <p className="text-[10px] text-slate-500 italic">{t('actionsList.noActions')}</p>
            )}
            <div className="space-y-1">
                {actions.map((action, i) => {
                    const detail = actionSummaryDetail(action, project, t);
                    const summary = detail ? `${actionLabel(action.type, t)}: ${detail}` : actionLabel(action.type, t);
                    return (
                        <CollapsibleSection
                            key={i}
                            title={t('actionEditor.actionN', { n: i + 1 })}
                            summary={summary}
                            defaultOpen={true}
                            action={
                                <><ActionOrderButtons values={actions} index={i} onChange={onChange} /><button onClick={() => removeAction(i)} title={t('actionEditor.removeAction')} className="text-red-400 hover:text-red-300 p-0.5">
                                    <TrashIcon className="w-3 h-3" />
                                </button></>
                            }
                        >
                            <SearchableSelect
                                value={action.type}
                                onChange={v => changeActionType(i, v as UIActionType)}
                                options={[...AUTHORABLE_UI_ACTION_TYPES.filter(at => at !== UIActionType.DisplayDialogue && !isCharacterAction({type:at})),...(dialogueEnabled?[UIActionType.DisplayDialogue]:[]),...(characterEnabled?[UIActionType.ShowCharacter,UIActionType.HideCharacter]:[])].map(at => ({ value: at, label: actionLabel(at, t) }))}
                                className="mb-1 text-[10px]"
                            />
                            <ActionFields
                                action={action}
                                project={project}
                                onChange={next => replaceAction(i, next)}
                                options={{
                                    targetableElements,
                                    variant: 'compact',
                                    ordered: !!group || orderedParent,
                                    inChoice,
                                    renderActionList: (acts, onCh, lbl, ordered) => (
                                        <UIActionsListEditor actions={acts} project={project} targetableElements={targetableElements} onChange={onCh} label={lbl} orderedParent={ordered} />
                                    ),
                                }}
                            />
                            {action.type !== UIActionType.None && (
                                <div className="mt-1">
                                    <ConditionsEditor
                                        collapsible
                                        title={t('actionsList.runOnlyIf', 'Run only if…')}
                                        conditions={(action as { conditions?: VNCondition[] }).conditions}
                                        project={project}
                                        onChange={(conds: VNCondition[]) => replaceAction(i, { ...action, conditions: conds } as VNUIAction)}
                                    />
                                </div>
                            )}
                        </CollapsibleSection>
                    );
                })}
            </div>
        </div>
    );
};

export default UIActionsListEditor;
