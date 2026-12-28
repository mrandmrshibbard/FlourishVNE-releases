import React from 'react';
import { useTranslation } from 'react-i18next';
import { useProject } from '../../contexts/ProjectContext';
import type { VNID } from '../../types';
import type { VNCharacterLayer } from '../../features/character/types';
import { playerPicksLayer } from '../../features/systems/dressUpParts';
import { dressUpsOffering, giveBackActions, stillPicked } from '../../features/systems/dressUpLinks';
import { projectTransaction } from '../../state/projectTransaction';

const PlayerPartStrip: React.FC<{ characterId: VNID; layer: VNCharacterLayer }> = ({ characterId, layer }) => {
    const { t } = useTranslation('characters');
    const { project, dispatch } = useProject();
    if (!playerPicksLayer(project, layer)) return null;
    const screens = [...new Set(dressUpsOffering(project, characterId, layer.id).map(d => d.screenName))].join(', ');
    return (
        <div className="flex items-center gap-2 px-3 py-1.5 border-b text-xs" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
            <span className="flex-1">{screens ? t('editor.playersPickOn', 'Players pick this on “{{screens}}”, so expressions can’t change it.', { screens })
                : stillPicked(project, layer.outfitVariableId!) ? t('editor.variablePicks', 'A variable picks this, so expressions can’t change it.')
                    : t('editor.dressUpGone', 'Its dress-up is gone, but expressions still can’t change it.')}</span>
            <button type="button" onClick={() => projectTransaction(dispatch, 'Let expressions change a part', d => giveBackActions(project, characterId, layer.id).forEach(d))}
                title={screens ? t('editor.letExpressionsHint', 'Takes it out of the dress-up too.') : undefined}
                className="flex-shrink-0 px-2 py-0.5 rounded-md border hover:bg-[var(--bg-tertiary)]" style={{ borderColor: 'var(--border-default)', color: 'var(--accent-cyan)' }}>
                {t('editor.letExpressions', 'Let expressions change it')}
            </button>
        </div>
    );
};

export default PlayerPartStrip;
