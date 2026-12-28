import React from 'react';
import { useTranslation } from 'react-i18next';
import { FormField } from '../ui/Form';
import { NumberField } from '../ui/NumberField';

export const LayerControl: React.FC<{
    value: number | undefined;
    siblings?: number[];
    unsetMeans?: number;
    backAbove?: number;
    backgroundHides?: boolean;
    onChange: (n: number | undefined) => void;
}> = ({ value, siblings, unsetMeans, backAbove, backgroundHides, onChange }) => {
    const { t } = useTranslation('ui');
    const cur = value ?? unsetMeans ?? 0;
    const hasPool = !!(siblings && siblings.length);
    const pool = hasPool ? [cur, ...siblings!] : [cur];
    const max = Math.max(...pool);
    const under = backAbove !== undefined && cur < backAbove;
    const back = backAbove === undefined || under ? Math.min(...pool) - 1
        : Math.min(cur, Math.max(backAbove + 1, Math.min(...pool.filter(n => n > backAbove || n === cur)) - 1));
    const btn = 'px-1.5 py-0.5 rounded bg-[var(--bg-tertiary)] hover:bg-[var(--bg-secondary)] text-[var(--text-secondary)] text-[11px] whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed';
    return (
        <FormField label={t('hc.layerStackingOrder', 'Layer (stacking order)')}>
            <div className="flex items-center gap-1 flex-wrap">
                <div style={{ width: '96px' }}>
                    <NumberField mode="optional" value={value} default={unsetMeans}
                        step={1} onChange={onChange} />
                </div>
                <button type="button" className={btn} disabled={!hasPool}
                    title={hasPool ? t('hc.bringToFront', 'Bring to front') : t('hc.nothingElseInFrontOf', 'Nothing else on this surface to go in front of')}
                    onClick={() => onChange(max + 1)}>{t('hc.front', '⤒ Front')}</button>
                <button type="button" className={btn} title={t('hc.forwardOneStep', 'Forward one step')} onClick={() => onChange(cur + 1)}>↑</button>
                <button type="button" className={btn} title={t('hc.backwardOneStep', 'Backward one step')} onClick={() => onChange(cur - 1)}>↓</button>
                <button type="button" className={btn} disabled={!hasPool}
                    title={hasPool ? t('hc.sendToBack', 'Send to back') : t('hc.nothingElseToGoBehind', 'Nothing else on this surface to go behind')}
                    onClick={() => { if (back !== value) onChange(back); }}>{t('hc.backButton', '⤓ Back')}</button>
            </div>
            {under && backgroundHides && <p role="note" className="text-xs text-amber-300 mt-1">{t('hc.behindBackground', 'This lies behind the background, so it may be hidden.')}</p>}
        </FormField>
    );
};

export const ParallaxDepthControl: React.FC<{
    value: number | undefined;
    onChange: (n: number | undefined) => void;
}> = ({ value, onChange }) => {
    const { t } = useTranslation('ui');
    return (
        <NumberField label={t('hc.parallaxDepth', 'Parallax depth')} mode="optional" value={value} default={0}
            slider={{ min: 0, max: 2, step: 0.05 }} min={0} max={2} step={0.05}
            onChange={onChange} />
    );
};

export default LayerControl;
