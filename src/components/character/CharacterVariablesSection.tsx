import React from 'react';
import { useTranslation } from 'react-i18next';
import type { VNProject } from '../../types/project';
import type { VNCharacter, VNCharacterVariableLink } from '../../features/character/types';
import type { VNVariable } from '../../features/variables/types';
import type { VNID } from '../../types';
import VariablePicker from '../variables/VariablePicker';
import { resolveBoolLabels } from '../../features/variables/booleanLabels';
import { Select, TextInput } from '../ui/Form';
import { XMarkIcon } from '../icons';

const CharacterVariablesSection: React.FC<{
    character: VNCharacter;
    project: VNProject;
    onUpdate: (updates: Partial<VNCharacter>) => void;
}> = ({ character, project, onUpdate }) => {
    const { t } = useTranslation('characters');
    const links = character.variables || [];

    const commit = (next: VNCharacterVariableLink[]) =>
        onUpdate({ variables: next.length > 0 ? next : undefined });

    const add = (variableId: VNID) => {
        if (!variableId || links.some(l => l.variableId === variableId)) return;
        commit([...links, { variableId }]);
    };
    const update = (index: number, patch: Partial<VNCharacterVariableLink>) =>
        commit(links.map((l, i) => (i === index ? { ...l, ...patch } : l)));
    const remove = (index: number) => commit(links.filter((_, i) => i !== index));

    const renderOnPick = (variable: VNVariable | undefined, link: VNCharacterVariableLink, index: number) => {
        if (!variable) return null;
        const clear = () => update(index, { onPickValue: undefined });
        if (variable.type === 'boolean') {
            const { yes, no } = resolveBoolLabels(variable, t('charVars.yes', 'Yes'), t('charVars.no', 'No'));
            return (
                <Select
                    value={link.onPickValue === undefined ? '' : String(link.onPickValue)}
                    onChange={e => (e.target.value === '' ? clear() : update(index, { onPickValue: e.target.value === 'true' }))}
                >
                    <option value="">{t('charVars.dontSet', "Don't set it")}</option>
                    <option value="true">{yes}</option>
                    <option value="false">{no}</option>
                </Select>
            );
        }
        return (
            <TextInput
                type={variable.type === 'number' ? 'number' : 'text'}
                value={link.onPickValue === undefined ? '' : String(link.onPickValue)}
                placeholder={t('charVars.dontSet', "Don't set it")}
                onChange={e => {
                    const raw = e.target.value;
                    if (raw === '') return clear();
                    update(index, { onPickValue: variable.type === 'number' ? (parseFloat(raw) || 0) : raw });
                }}
            />
        );
    };

    return (
        <div className="space-y-2">
            <p className="text-[11px] text-[var(--text-muted)]">
                {t('charVars.intro', "Variables that belong to this character. Make a new one or attach one you already have. Either way it works like any variable: check it in a Branch, change it with Set Variable or show it in text.")}
            </p>

            {links.length === 0 && (
                <p className="text-xs text-[var(--text-muted)] italic">{t('charVars.empty', 'No variables attached yet.')}</p>
            )}

            <div className="space-y-1.5">
                {links.map((link, index) => {
                    const variable = project.variables[link.variableId] as VNVariable | undefined;
                    return (
                        <div key={link.variableId || index} className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-secondary)]/40 p-2 space-y-1.5">
                            <div className="flex items-center gap-2">
                                <span className="flex-1 truncate text-sm text-[var(--text-primary)]">
                                    {variable
                                        ? variable.name
                                        : <span className="text-amber-400">{t('charVars.missing', 'This variable was deleted')}</span>}
                                </span>
                                <button
                                    onClick={() => remove(index)}
                                    title={t('charVars.remove', 'Remove from this character')}
                                    className="text-[var(--text-muted)] hover:text-red-400 p-0.5"
                                >
                                    <XMarkIcon className="w-4 h-4" />
                                </button>
                            </div>
                            {variable && (
                                <label className="block">
                                    <span className="text-[11px] text-[var(--text-secondary)]">
                                        {t('charVars.onPick', 'When the player picks this character, set it to')}
                                    </span>
                                    {renderOnPick(variable, link, index)}
                                </label>
                            )}
                        </div>
                    );
                })}
            </div>

            <div>
                <span className="text-[11px] text-[var(--text-secondary)]">{t('charVars.attach', 'Attach a variable')}</span>
                <VariablePicker value="" onChange={add} placeholder={t('charVars.attachPlaceholder', 'Pick or create a variable…')} />
            </div>

            <p className="text-[10px] text-[var(--text-muted)]">
                {t('charVars.onPickHint', 'The value is applied whenever this character becomes the player\'s character — however they were picked. Leave it blank to just group the variable here.')}
            </p>
        </div>
    );
};

export default CharacterVariablesSection;
