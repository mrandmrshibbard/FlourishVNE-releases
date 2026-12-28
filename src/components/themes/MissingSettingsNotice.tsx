import React from 'react';
import { useTranslation } from 'react-i18next';
import { useProject } from '../../contexts/ProjectContext';
import type { VNID } from '../../types';
import { addMissingSettingsActions, missingSettings } from '../../features/themes/starterScreens';

export default function MissingSettingsNotice({ screenId }: { screenId: VNID }) {
    const { t } = useTranslation('ui');
    const { project, dispatch } = useProject();
    if (project.ui.settingsScreenId !== screenId) return null;
    const missing = missingSettings(project, screenId);
    if (!missing.length) return null;
    const names = missing.map(m => t(`starterSettings.${m.setting ?? m.kind}`, m.label)).join(', ');
    const add = () => {
        const actions = addMissingSettingsActions(project, screenId);
        if (actions.length) (dispatch as any)({ type: 'APPLY_PROJECT_TRANSACTION', payload: { label: t('starterSettings.addLabel', 'Add missing settings'), actions } });
    };
    return (
        <div className="rounded-lg border border-sky-500/40 bg-sky-500/10 p-2.5 space-y-1.5" data-missing-settings>
            <p className="text-xs text-[var(--text-primary)]">{t('starterSettings.missing', 'Players often look for these: {{names}}.', { names })}</p>
            <button type="button" onClick={add} className="text-xs px-2.5 py-1 rounded bg-sky-700 hover:bg-sky-600 text-white">
                {t('starterSettings.add', 'Add missing settings')}
            </button>
            <p className="text-[10px] text-[var(--text-muted)]">{t('starterSettings.addHint', 'They go below what’s there; move them where you like.')}</p>
        </div>
    );
}
