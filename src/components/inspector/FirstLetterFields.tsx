import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useProject } from '../../contexts/ProjectContext';
import type { VNFirstLetter } from '../../features/ui/types';
import type { VNProjectFont } from '../../types/project';
import { FormField, Select, ColorInput } from '../ui/Form';
import { NumberField } from '../ui/NumberField';
import { popularFonts } from '../ui/FontEditor';
import { FIRST_LETTER_SCALE } from '../../utils/firstLetter';

export default function FirstLetterFields({ value, onChange }: { value: VNFirstLetter | null | undefined; onChange: (next: VNFirstLetter | undefined) => void }) {
    const { t } = useTranslation('properties');
    const { project } = useProject();
    const options = useMemo(() => {
        const opts = Object.values((project.fonts || {}) as Record<string, VNProjectFont>).map(f => f.fontFamily).filter(Boolean);
        for (const f of popularFonts) if (!opts.includes(f)) opts.push(f);
        if (value?.family && !opts.includes(value.family)) opts.unshift(value.family);
        return opts;
    }, [project.fonts, value?.family]);
    const patch = (p: Partial<VNFirstLetter>) => value?.family && onChange({ ...value, ...p });

    return (
        <div className="space-y-2 mt-3 pt-2 border-t border-[var(--border-subtle)]">
            <FormField label={t('firstLetter.label', 'Fancy first letter')}>
                <Select value={value?.family || ''} onChange={e => onChange(e.target.value ? { ...(value || {}), family: e.target.value } : undefined)}>
                    <option value="">{t('firstLetter.off', 'Off')}</option>
                    {options.map(f => <option key={f} value={f}>{f.split(',')[0]}</option>)}
                </Select>
            </FormField>
            {value?.family ? (
                <div className="grid grid-cols-2 gap-2">
                    <FormField label={t('firstLetter.size', 'Size (× text)')}>
                        <NumberField mode="optional" value={value.scale} default={FIRST_LETTER_SCALE} min={1} max={4} step={0.1}
                            onChange={n => patch({ scale: n === undefined ? undefined : Math.min(4, Math.max(1, n)) })} />
                    </FormField>
                    <FormField label={t('firstLetter.color', 'Color')}>
                        <ColorInput value={value.color || ''} onChange={c => patch({ color: c || undefined })} />
                    </FormField>
                </div>
            ) : (
                <p className="text-[10px] text-[var(--text-muted)]">{t('firstLetter.hint', 'Draws the first letter big, in its own font, like an old book.')}</p>
            )}
        </div>
    );
}
