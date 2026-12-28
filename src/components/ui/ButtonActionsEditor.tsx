import React from 'react';
import { OwnedActionListContext } from '../../features/dialogue-actions/OwnedActionList';
import { useTranslation } from 'react-i18next';
import { UIActionType, type VNUIAction } from '../../types/shared';
import type { VNProject } from '../../types/project';
import { orderedActions } from '../../features/player-controls/model';
import ActionOrderMode from './ActionOrderMode';
import ActionEditor from '../menu-editor/ActionEditor';
import UIActionsListEditor from './UIActionsListEditor';

export default function ButtonActionsEditor({ action, actions = [], project, label, onChange, legacyAdditional }: {
    action?: VNUIAction; actions?: VNUIAction[]; project: VNProject; label?: string;
    onChange: (patch: { action: VNUIAction; actions: VNUIAction[] }) => void;
    legacyAdditional: React.ReactNode;
}) {
    const { t } = useTranslation('ui');
    const group = action?.type === UIActionType.RunActionList && actions.length === 0 ? action as import('../../types/shared').RunActionListAction : undefined;
    const effectiveActions = [action ?? {type:UIActionType.None}, ...actions];
    const commit = (next:VNUIAction[]) => onChange({action:next[0],actions:next.slice(1)});
    return <>
        <ActionOrderMode disabledReason={group?.actions.some(a=>a.type===UIActionType.DisplayDialogue)?t('dialogueAction.needsOrder'):undefined} canDisable={!group?.conditions?.length && !group?.actions.some(a=>a.type===UIActionType.DisplayDialogue)} enabled={!!group} label={label} onChange={enabled => {
            if (enabled) onChange({ action: orderedActions([...(action ? [action] : []), ...actions])[0], actions: [] });
            else if (group) onChange({ action: group.actions[0] ?? { type: UIActionType.None }, actions: group.actions.slice(1) });
        }} />
        {group ? <UIActionsListEditor orderedParent project={project} actions={[group]} onChange={next => onChange({ action: next[0], actions: [] })} /> : <>
            <h4 className="font-bold mb-1 text-slate-400 text-xs">{t('elementInspector.primaryAction')}</h4>
            <ActionEditor ownedList={{actions:effectiveActions,index:0,onChange:commit}} action={action ?? { type: UIActionType.None }} allowOrderedGroup={false} onActionChange={next => onChange({ action: next, actions })} />
            <h4 className="font-bold my-2 text-slate-400 text-xs">{t('elementInspector.additionalActions')}</h4>
            <OwnedActionListContext.Provider value={entry=>{const index=actions.indexOf(entry);return index<0?undefined:{actions:effectiveActions,index:index+1,onChange:commit};}}>{legacyAdditional}</OwnedActionListContext.Provider>
        </>}
    </>;
}
