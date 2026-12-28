import React from 'react';
import { useTranslation } from 'react-i18next';
import HelpTip from '../ui/HelpTip';

const EffectStyleSwitch: React.FC<{
    value: 'classic' | 'enhanced';
    onChange: (style: 'classic' | 'enhanced') => void;
    compact?: boolean;
}> = ({ value, onChange, compact }) => {
    const { t } = useTranslation('ui');
    const seg = (key: 'classic' | 'enhanced', label: string) => (
        <button
            type="button"
            onClick={() => onChange(key)}
            className={`flex-1 px-2 ${compact ? 'py-0.5' : 'py-1'} text-xs rounded transition-colors ${
                value === key
                    ? 'bg-[var(--accent-purple)] text-white font-semibold'
                    : 'text-slate-300 hover:bg-white/10'
            }`}
        >
            {label}
        </button>
    );
    return (
        <div className={compact ? '' : 'mb-2'}>
            <div className="flex items-center gap-2">
                <span className={`text-xs ${compact ? 'text-slate-400' : 'font-bold text-slate-300'} flex-shrink-0`}>
                    {t('effectStyle.label', 'Effect style')}
                </span>
                {!compact && <HelpTip topic={t('effectStyle.label', 'Effect style')}><p>{t('effectStyle.hint', 'Classic — the standard look · Enhanced — richer light and glow (uses Classic on older devices)')}</p></HelpTip>}
                <div className="flex flex-1 gap-0.5 p-0.5 rounded-md bg-black/30">
                    {seg('classic', t('effectStyle.classic', 'Classic'))}
                    {seg('enhanced', t('effectStyle.enhanced', 'Enhanced'))}
                </div>
            </div>
        </div>
    );
};

export default EffectStyleSwitch;
