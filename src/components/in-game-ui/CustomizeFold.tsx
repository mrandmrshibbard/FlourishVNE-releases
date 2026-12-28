import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';

export default function CustomizeFold({ customized, onReset, children }: { customized: boolean; onReset: () => void; children: React.ReactNode }) {
    const { t } = useTranslation('ui');
    const [open, setOpen] = useState(false);
    return (
        <div className="space-y-1.5">
            <div className="flex items-center gap-2">
                <button type="button" aria-expanded={open} onClick={() => setOpen(o => !o)}
                    className="text-xs text-sky-300 hover:text-sky-200 underline">
                    {open ? '▾' : '▸'} {t('inGameUi.qmCustomize', 'Customize')}
                </button>
                {customized && <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300">{t('inGameUi.qmCustomized', 'Own style')}</span>}
            </div>
            {open && (
                <div className="space-y-1.5">
                    {children}
                    {customized && (
                        <button type="button" onClick={onReset} className="text-xs text-[var(--text-secondary)] hover:text-white underline">
                            {t('inGameUi.qmResetStyle', 'Reset to shared style')}
                        </button>
                    )}
                </div>
            )}
        </div>
    );
}
