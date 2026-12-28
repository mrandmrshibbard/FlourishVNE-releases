import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ORDERED_ACTION_AUTHORING_ENABLED } from '../../features/player-controls/authoring';

export default function ActionOrderMode({ enabled, onChange, label, canDisable = true, disabledReason }: { enabled: boolean; onChange: (enabled: boolean) => void; label?: string; canDisable?: boolean; disabledReason?: string }) {
    const { t } = useTranslation('ui');
    const [pending, setPending] = useState<boolean | null>(null);
    if (!ORDERED_ACTION_AUTHORING_ENABLED) return null;
    return <div className="my-2 rounded border border-[var(--border-default)] p-2 text-sm">
        <label className="flex items-center gap-2">
            <input type="checkbox" checked={enabled} disabled={enabled && !canDisable} onChange={e => setPending(e.target.checked)} />
            {t('orderedActions.toggle', 'Run in order')}
        </label>
        {enabled && pending === null && <p className="mt-1 text-[var(--text-secondary)]">{t('orderedActions.hint', 'Top to bottom. Called events finish first. Put navigation last.')}</p>}
        {enabled && !canDisable && <p className="mt-1 text-[var(--text-secondary)]">{disabledReason || t('orderedActions.conditionHint')}</p>}
        {pending !== null && <div className="mt-2" role="group" aria-label={t('orderedActions.review', 'Change action order')}>
            {label && <p className="font-semibold">{label}</p>}
            <p>{pending ? t('orderedActions.enableReview', 'Run this whole list from top to bottom?') : t('orderedActions.disableReview', "Use the game’s usual action order?")}</p>
            <div className="mt-2 flex gap-2">
                <button type="button" className="rounded bg-sky-700 px-3 py-1 text-white" onClick={() => { onChange(pending); setPending(null); }}>{t('orderedActions.apply', 'Apply')}</button>
                <button type="button" className="rounded border px-3 py-1" onClick={() => setPending(null)}>{t('orderedActions.cancel', 'Cancel')}</button>
            </div>
        </div>}
    </div>;
}
