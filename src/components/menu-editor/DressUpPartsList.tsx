import React from 'react';
import { useTranslation } from 'react-i18next';
import type { VNID } from '../../types';
import type { VNProject } from '../../types/project';
import type { VNCharacter } from '../../features/character/types';
import type { UICustomizerCategory } from '../../features/ui/types';
import { DEFAULT_POSE_OWNER } from '../../features/character/poseVersions';
import { dressUpPartsOf } from '../../features/systems/dressUpParts';
import { dressUpsOffering } from '../../features/systems/dressUpLinks';

export interface PartConfig { include: boolean; label: string; pickerStyle: NonNullable<UICustomizerCategory['pickerStyle']> }

export const startingParts = (character: VNCharacter | null | undefined): Record<VNID, PartConfig> =>
    Object.fromEntries(dressUpPartsOf(character).map(({ layer, suggested }) => [layer.id, {
        include: suggested, label: layer.name.charAt(0).toUpperCase() + layer.name.slice(1), pickerStyle: 'arrows' as const,
    }]));

export const DressUpPartsList: React.FC<{
    project: VNProject;
    character: VNCharacter;
    parts: Record<VNID, PartConfig>;
    onChange: (layerId: VNID, patch: Partial<PartConfig>) => void;
}> = ({ project, character, parts, onChange }) => {
    const { t } = useTranslation('ui');
    const hints: Record<PartConfig['pickerStyle'], string> = {
        swatches: t('charCreatorWizard.pickerSwatches', 'Every option as a grid of thumbnails the player taps.'),
        arrows: t('charCreatorWizard.pickerArrows', 'One option at a time with ◀ ▶ arrows to cycle through.'),
        buttons: t('charCreatorWizard.pickerButtons', 'Each option as a labelled button.'),
        dropdown: t('charCreatorWizard.pickerDropdown', 'A dropdown list of options.'),
    };
    const rows = dressUpPartsOf(character).filter(p => parts[p.layer.id]);
    return (
        <div className="space-y-1.5">
            {rows.some(p => p.changedBy.length > 0) && (
                <p className="text-[11px] text-slate-400">{t('charCreatorWizard.partsStay', 'A checked part shows the player’s pick in every expression.')}</p>
            )}
            {rows.map(({ layer, pieces, changedBy, otherPose }) => {
                const part = parts[layer.id];
                const elsewhere = part.include ? undefined : dressUpsOffering(project, character.id, layer.id)[0];
                const note = (text: string, tone = 'text-slate-500') => <p className={`text-[10px] ${tone} ml-6 mt-0.5`}>{text}</p>;
                return (
                    <div key={layer.id} className={`rounded-lg px-3 py-2 border ${part.include ? 'bg-slate-800/60 border-slate-600/60' : 'bg-slate-800/25 border-transparent'}`}>
                        <label className="flex items-center gap-2 cursor-pointer">
                            <input type="checkbox" checked={part.include} onChange={e => onChange(layer.id, { include: e.target.checked })} className="w-4 h-4" />
                            <span className="text-sm text-white flex-1">{layer.name}</span>
                            <span className="text-[10px] text-slate-500">{pieces === 1 ? t('charCreatorWizard.optionOne', '{{count}} option', { count: 1 }) : t('charCreatorWizard.optionMany', '{{count}} options', { count: pieces })}</span>
                        </label>
                        {pieces < 2 && note(t('charCreatorWizard.onlyOneOption', "only one option — players couldn't change anything"))}
                        {changedBy.length > 0 && (part.include
                            ? note(t('charCreatorWizard.partNoLonger', 'Expressions like “{{name}}” won’t change it any more.', { name: changedBy[0] }), 'text-amber-400')
                            : note(t('charCreatorWizard.partChangedBy', 'Expressions like “{{name}}” change this part.', { name: changedBy[0] })))}
                        {otherPose !== undefined && note(t('charCreatorWizard.partOtherPose', 'Only in the “{{pose}}” pose.', { pose: otherPose === DEFAULT_POSE_OWNER ? t('ui:movement.poseDefault', 'Default') : character.poses?.[otherPose]?.name ?? '' }))}
                        {elsewhere && note(t('charCreatorWizard.partPickedOn', 'Players already pick this on “{{screen}}”.', { screen: elsewhere.screenName }))}
                        {part.include && (
                            <div className="flex items-center gap-2 ml-6 mt-1.5">
                                <input value={part.label} onChange={e => onChange(layer.id, { label: e.target.value })} aria-label={t('charCreatorWizard.labelPh', 'Label players see')}
                                    placeholder={t('charCreatorWizard.labelPh', 'Label players see')} className="flex-1 bg-slate-900 border border-slate-600 rounded px-2 py-1 text-xs outline-none focus:border-purple-500" />
                                <select value={part.pickerStyle} onChange={e => onChange(layer.id, { pickerStyle: e.target.value as PartConfig['pickerStyle'] })}
                                    title={hints[part.pickerStyle]}
                                    className="bg-slate-900 border border-slate-600 rounded px-2 py-1 text-xs">
                                    <option value="arrows">{t('charCreatorWizard.styleArrows', '◀ ▶ Arrows')}</option>
                                    <option value="swatches">{t('charCreatorWizard.styleSwatches', 'Swatches')}</option>
                                    <option value="buttons">{t('charCreatorWizard.styleButtons', 'Buttons')}</option>
                                    <option value="dropdown">{t('charCreatorWizard.styleDropdown', 'Dropdown')}</option>
                                </select>
                            </div>
                        )}
                        {part.include && <p className="text-[10px] text-slate-500 ml-6 mt-1">{hints[part.pickerStyle]}</p>}
                    </div>
                );
            })}
        </div>
    );
};
