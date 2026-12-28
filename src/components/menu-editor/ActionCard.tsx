import React from 'react';
import type { OwnedDialogueList } from '../../features/dialogue-actions/DialogueActionEditor';
import { useTranslation } from 'react-i18next';
import { useProject } from '../../contexts/ProjectContext';
import { VNUIAction } from '../../types/shared';
import { CollapsibleSection } from '../ui/CollapsibleSection';
import { XMarkIcon } from '../icons';
import ActionEditor from './ActionEditor';
import { actionLabel, actionSummaryDetail } from '../../utils/actionMeta';

export const ActionCard: React.FC<{
    action: VNUIAction;
    index: number;
    onActionChange: (a: VNUIAction) => void;
    onRemove: () => void;
    defaultOpen?: boolean;
    ownedList?: OwnedDialogueList;
    inChoice?: boolean;
}> = ({ action, index, onActionChange, onRemove, defaultOpen = true, ownedList, inChoice }) => {
    const { t } = useTranslation('ui');
    const { project } = useProject();

    const summary = React.useMemo(() => {
        if (!action) return '';
        const label = actionLabel(action.type, t);
        const detail = actionSummaryDetail(action, project, t);
        return detail ? `${label}: ${detail}` : label;
    }, [action, project, t]);

    return (
        <CollapsibleSection
            title={t('actionEditor.actionN', { n: index + 1 })}
            summary={summary}
            defaultOpen={defaultOpen}
            action={
                <button onClick={onRemove} title={t('actionEditor.removeAction')}
                    className="text-red-400 hover:text-red-300 p-1">
                    <XMarkIcon className="w-4 h-4" />
                </button>
            }
        >
            <ActionEditor action={action} onActionChange={onActionChange} ownedList={ownedList} inChoice={inChoice} />
        </CollapsibleSection>
    );
};

export default ActionCard;
