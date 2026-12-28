import React from 'react';
import { useTranslation } from 'react-i18next';
import { FormField, Select } from '../ui/Form';
import { NumberField } from '../ui/NumberField';
import CollapsibleSection from '../ui/CollapsibleSection';
import { VNTextScroll, VNTextScrollMode } from '../../types/shared';

export interface TextScrollFieldsProps {
    value?: VNTextScroll;
    onChange: (next: VNTextScroll | undefined) => void;
    needsHeight?: boolean;
}

export const TextScrollFields: React.FC<TextScrollFieldsProps> = ({ value, onChange, needsHeight }) => {
    const { t } = useTranslation('properties');
    const mode: VNTextScrollMode = value?.mode || 'clip';
    const scrolls = mode !== 'clip';

    const patch = (p: Partial<VNTextScroll>) => {
        const next = { ...(value || { mode: 'clip' as VNTextScrollMode }), ...p };
        if (next.mode === 'clip') { onChange(undefined); return; }
        onChange(next);
    };

    const summary = mode === 'player' ? t('textScroll.modePlayer', 'The player scrolls it')
        : mode === 'crawl' ? t('textScroll.modeCrawl', 'It scrolls by itself')
        : t('textScroll.summaryOff', 'Cut off what does not fit — open to change');

    return (
        <CollapsibleSection
            title={t('textScroll.section', 'If the text is too tall')}
            defaultOpen={scrolls}
            summary={summary}
        >
        <div className="space-y-1.5">
            <FormField label={t('textScroll.mode', 'When the text is too tall for the box')}>
                <Select value={mode} onChange={e => patch({ mode: e.target.value as VNTextScrollMode })}>
                    <option value="clip">{t('textScroll.modeClip', 'Cut off what does not fit')}</option>
                    <option value="player">{t('textScroll.modePlayer', 'The player scrolls it')}</option>
                    <option value="crawl">{t('textScroll.modeCrawl', 'It scrolls by itself')}</option>
                </Select>
            </FormField>

            {scrolls && needsHeight && (
                <p className="text-[10px] text-amber-400">
                    {t('textScroll.needsHeight', 'Set a Max height above, or there is nothing to scroll — the box just grows to fit the text.')}
                </p>
            )}

            {mode === 'crawl' && (
                <>
                    <NumberField
                        label={t('textScroll.speed', 'How fast')}
                        mode="optional" value={value?.speed} default={40} min={1} max={1000}
                        onChange={n => patch({ speed: n })}
                    />
                    <NumberField
                        label={t('textScroll.startDelay', 'Wait before starting')}
                        mode="optional" value={value?.startDelayMs} default={0} min={0} max={60}
                        unit="s" storedIn="ms"
                        onChange={n => patch({ startDelayMs: n })}
                    />
                    <p className="text-[10px] text-[var(--text-muted)]">
                        {t('textScroll.speedHint', 'Pixels a second. Lower is slower.')}
                    </p>
                    <label className="flex items-start gap-1.5 cursor-pointer">
                        <input type="checkbox" className="w-4 h-4 mt-0.5 accent-purple-500"
                            checked={!!value?.holdAtEnd} disabled={!!value?.loop}
                            onChange={e => patch({ holdAtEnd: e.target.checked || undefined })} />
                        <span className="text-xs text-[var(--text-secondary)]">
                            {t('textScroll.holdAtEnd', 'Stop at the end and stay on screen')}
                            <span className="block text-[10px] text-[var(--text-muted)]">
                                {t('textScroll.holdAtEndHint', 'Scrolls until the last line shows, then stays until a Hide Text command. Off: it keeps scrolling out of sight.')}
                            </span>
                        </span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                        <input type="checkbox" className="w-4 h-4 accent-purple-500"
                            checked={!!value?.loop}
                            onChange={e => patch({ loop: e.target.checked || undefined, ...(e.target.checked ? { holdAtEnd: undefined } : {}) })} />
                        <span className="text-xs text-[var(--text-secondary)]">{t('textScroll.loop', 'Start over when it reaches the end')}</span>
                    </label>
                </>
            )}

            {mode === 'player' && (
                <label className="flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" className="w-4 h-4 accent-purple-500"
                        checked={value?.scrollbar === 'auto'}
                        onChange={e => patch({ scrollbar: e.target.checked ? 'auto' : undefined })} />
                    <span className="text-xs text-[var(--text-secondary)]">{t('textScroll.showBar', 'Show a scrollbar')}</span>
                </label>
            )}

            {scrolls && (
                <>
                    <NumberField
                        label={t('textScroll.fadeTop', 'Fade in at the top')}
                        mode="optional" value={value?.fadeTop} default={0} min={0} max={200} unit="px"
                        onChange={n => patch({ fadeTop: n })}
                    />
                    <NumberField
                        label={t('textScroll.fadeBottom', 'Fade out at the bottom')}
                        mode="optional" value={value?.fadeBottom} default={0} min={0} max={200} unit="px"
                        onChange={n => patch({ fadeBottom: n })}
                    />
                    <p className="text-[10px] text-[var(--text-muted)]">
                        {t('textScroll.fadeHint', 'Softens the edge where text scrolls out of view, instead of a hard cut. 0 turns it off.')}
                    </p>
                </>
            )}
        </div>
        </CollapsibleSection>
    );
};

export default TextScrollFields;
