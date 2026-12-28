import React from 'react';
import { useTranslation } from 'react-i18next';

const VideoTrimFields: React.FC<{
    start?: number | null;
    end?: number | null;
    onChange: (patch: { trimStart?: number; trimEnd?: number }) => void;
    label?: string;
    className?: string;
}> = ({ start, end, onChange, label, className }) => {
    const { t } = useTranslation('ui');
    const effLabel = label ?? t('hc.trimSeconds', 'Trim (seconds)');
    const parse = (v: string): number | undefined => {
        if (v === '') return undefined;
        const n = parseFloat(v);
        return Number.isFinite(n) && n >= 0 ? n : undefined;
    };
    const inputCls = 'w-full bg-[var(--bg-secondary)] border border-[var(--border-subtle)] rounded px-2 py-1 text-xs text-[var(--text-primary)]';
    return (
        <div className={className}>
            <div className="text-[10px] uppercase tracking-wide text-[var(--text-muted)] mb-1">{effLabel}</div>
            <div className="grid grid-cols-2 gap-2">
                <label className="block">
                    <span className="block text-[10px] text-[var(--text-secondary)] mb-0.5">{t('hc.start', 'Start')}</span>
                    <input type="number" step="0.1" min="0" className={inputCls}
                        value={start ?? ''} placeholder="0"
                        onChange={e => onChange({ trimStart: parse(e.target.value) })} />
                </label>
                <label className="block">
                    <span className="block text-[10px] text-[var(--text-secondary)] mb-0.5">{t('hc.end', 'End')}</span>
                    <input type="number" step="0.1" min="0" className={inputCls}
                        value={end ?? ''} placeholder={t('hc.endOfVideo', '(end of video)')}
                        onChange={e => onChange({ trimEnd: parse(e.target.value) })} />
                </label>
            </div>
            <p className="text-[10px] text-[var(--text-muted)] mt-1">{t('hc.playsOnlyThisSlice', 'Plays only this slice. If the surface loops, it loops the slice.')}</p>
        </div>
    );
};

export default VideoTrimFields;
