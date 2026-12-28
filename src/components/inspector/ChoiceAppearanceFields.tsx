import React from 'react';
import { useTranslation } from 'react-i18next';
import { VNProject } from '../../types/project';
import { ChoiceOption } from '../../features/scene/types';
import { VNID } from '../../types';
import { FormField, Select, ColorInput } from '../ui/Form';
import { NumberField } from '../ui/NumberField';
import AssetSelector from '../ui/AssetSelector';
import { CollapsibleSection } from '../ui/CollapsibleSection';

export type ChoiceLayout = 'vertical' | 'horizontal' | 'free';

export const ChoiceLayoutSelect: React.FC<{ layout?: ChoiceLayout; onChange: (l: ChoiceLayout | undefined) => void }> = ({ layout, onChange }) => {
    const { t } = useTranslation('properties');
    return (
        <>
            <FormField label={t('choice.layout')}>
                <Select value={layout ?? ''} onChange={e => onChange(e.target.value === '' ? undefined : (e.target.value as ChoiceLayout))}>
                    <option value="">{t('f06.choice.inherit', 'Use the In-Game UI layout')}</option>
                    <option value="vertical">{t('choice.layoutVertical')}</option>
                    <option value="horizontal">{t('choice.layoutHorizontal')}</option>
                    <option value="free">{t('choice.layoutFree')}</option>
                </Select>
            </FormField>
            {layout === 'free' && <p className="text-[10px] text-[var(--text-muted)] -mt-2 mb-2">{t('choice.freeHint')}</p>}
        </>
    );
};

export const ChoiceOptionAppearance: React.FC<{
    option: ChoiceOption;
    layout?: ChoiceLayout;
    project: VNProject;
    onChange: (patch: Partial<ChoiceOption>) => void;
}> = ({ option, layout, project, onChange }) => {
    const { t } = useTranslation('properties');
    const ui: any = (project as any).ui || {};
    const fallbackBg = ui.choiceButtonColor ?? '#1e293b';
    const fallbackHoverBg = ui.choiceHoverColor ?? '#334155';
    const fallbackText = ui.choiceTextFont?.color ?? '#ffffff';
    const hasOverrides = !!(option.image || option.hoverImage || option.backgroundColor
        || option.hoverBackgroundColor || option.textColor || option.fontSize != null
        || option.borderRadius != null || option.x != null || option.y != null
        || option.width != null || option.height != null);
    return (
        <CollapsibleSection
            title={t('choice.appearance')}
            defaultOpen={hasOverrides}
            summary={hasOverrides
                ? t('choice.appearanceCustom', 'Custom look')
                : t('choice.appearanceDefault', 'Default look — open to customize')}
        >
        <div className="space-y-1.5">
            <p className="text-[10px] text-[var(--text-muted)]">{t('choice.appearanceHint')}</p>
            <AssetSelector label={t('choice.image')} assetType="images" value={option.image?.id || null}
                onChange={(id: VNID | null) => onChange({ image: id ? { type: 'image', id } : null })} />
            <AssetSelector label={t('choice.hoverImage')} assetType="images" value={option.hoverImage?.id || null}
                onChange={(id: VNID | null) => onChange({ hoverImage: id ? { type: 'image', id } : null })} />
            <div className="space-y-1.5">
                <FormField label={t('choice.bgColor')}><ColorInput value={option.backgroundColor || fallbackBg} onChange={v => onChange({ backgroundColor: v })} /></FormField>
                <FormField label={t('choice.hoverBgColor')}><ColorInput value={option.hoverBackgroundColor || fallbackHoverBg} onChange={v => onChange({ hoverBackgroundColor: v })} /></FormField>
                <FormField label={t('choice.textColor')}><ColorInput value={option.textColor || fallbackText} onChange={v => onChange({ textColor: v })} /></FormField>
            </div>
            <div className="space-y-1.5">
                <FormField label={t('choice.fontSize')}><NumberField mode="optional" value={option.fontSize} onChange={n => onChange({ fontSize: n })} /></FormField>
                <FormField label={t('choice.radius')}><NumberField mode="optional" value={option.borderRadius} onChange={n => onChange({ borderRadius: n })} /></FormField>
            </div>
            {layout === 'free' && (
                <div className="grid grid-cols-2 gap-1 items-end">
                    <FormField label={t('choice.xPct')}><NumberField mode="optional" value={option.x} onChange={n => onChange({ x: n })} /></FormField>
                    <FormField label={t('choice.yPct')}><NumberField mode="optional" value={option.y} onChange={n => onChange({ y: n })} /></FormField>
                    <FormField label={t('choice.wPct')}><NumberField mode="optional" value={option.width} onChange={n => onChange({ width: n })} /></FormField>
                    <FormField label={t('choice.hPct')}><NumberField mode="optional" value={option.height} onChange={n => onChange({ height: n })} /></FormField>
                </div>
            )}
        </div>
        </CollapsibleSection>
    );
};
