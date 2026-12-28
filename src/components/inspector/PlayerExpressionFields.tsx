import React from 'react';
import { useTranslation } from 'react-i18next';
import type { VNProject } from '../../types/project';
import { FormField } from '../ui/Form';
import SearchableSelect from '../ui/SearchableSelect';
import CollapsibleSection from '../ui/CollapsibleSection';
import { chosenExpression, playerExpressionNames, type ExpressionChoice } from '../../features/character/playerExpression';
import PlayerCharacterTargets from './PlayerCharacterTargets';
import type { VNCharacter } from '../../features/character/types';
import { partsExpressionsCannotChange } from '../../features/systems/dressUpParts';

export function PlayerPicksNote({ project, character, player }: { project: VNProject; character: VNCharacter | undefined; player?: boolean }) {
    const { t } = useTranslation('properties');
    const names = [...new Set((player ? Object.values(project.characters) : character ? [character] : []).flatMap(c => partsExpressionsCannotChange(project, c)).map(p => p.layer.name))];
    if (!names.length) return null;
    return <p className="text-[11px] text-amber-400 -mt-1">{t('character.playersPick', 'Players pick {{parts}}, so expressions can’t change it. See the Characters tab.', { parts: names.join(', ') })}</p>;
}

export default function PlayerExpressionFields({ project, value, onChange, perCharacter = true }: {
    project: VNProject; value: ExpressionChoice; onChange: (patch: Partial<ExpressionChoice>) => void; perCharacter?: boolean;
}) {
    const { t } = useTranslation('properties');
    const names = playerExpressionNames(project, value.characterId);
    const chosen = chosenExpression(project, value)?.name.trim().toLowerCase();
    if (!names.length) return null;
    return <>
        <FormField label={t('shared.expression')}>
            <SearchableSelect options={names.map(n => ({ value: n.expressionId, label: n.name }))}
                value={names.find(n => n.name.trim().toLowerCase() === chosen)?.expressionId ?? ''}
                onChange={id => { const pick = names.find(n => n.expressionId === id); if (pick) onChange({ characterId: pick.characterId, expressionId: pick.expressionId }); }}
                placeholder={t('shared.selectExpression')} />
        </FormField>
        <p className="text-[11px] text-[var(--text-muted)] -mt-1">{t('character.playerExpressionHint', 'Each character shows their own one with this name.')}</p>
        {perCharacter && Object.keys(project.characters).length > 1 && (
            <CollapsibleSection title={t('character.playerExpressionEach', 'Different for some characters')}>
                <PlayerCharacterTargets project={project} kind="expressions" values={value.playerExpressionIds}
                    onChange={ids => onChange({ playerExpressionIds: Object.keys(ids).length ? ids : undefined })} />
            </CollapsibleSection>
        )}
    </>;
}
