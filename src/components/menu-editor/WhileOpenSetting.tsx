import React, { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { useProject } from '../../contexts/ProjectContext';
import type { VNID } from '../../types';
import type { VNProject } from '../../types/project';
import type { VNUIScreen } from '../../features/ui/types';
import { Select } from '../ui/Form';
import HelpTip from '../ui/HelpTip';

export type WhileOpen = 'wait' | 'keep' | 'pause';

export const whileOpenOf = (screen: Pick<VNUIScreen, 'hudNonBlocking' | 'pauseSceneWhileOpen'>): WhileOpen =>
    screen.pauseSceneWhileOpen ? 'pause' : screen.hudNonBlocking ? 'keep' : 'wait';

export const whileOpenUpdates = (value: WhileOpen): Partial<VNUIScreen> => ({
    hudNonBlocking: value === 'keep' || undefined,
    pauseSceneWhileOpen: value === 'pause' || undefined,
});

export function isMenuOrHudScreen(project: Pick<VNProject, 'ui'>, screenId: VNID): boolean {
    const ui = project.ui;
    return [ui.titleScreenId, ui.saveScreenId, ui.loadScreenId, ui.settingsScreenId, ui.pauseScreenId, ui.gameHudScreenId, ui.languageScreenId]
        .some(id => !!id && id === screenId);
}

export function offersWhileOpen(project: Pick<VNProject, 'ui' | 'uiScreens'>, screenId: VNID | null | undefined): boolean {
    const screen = screenId ? project.uiScreens[screenId] : undefined;
    return !!screen && (!isMenuOrHudScreen(project, screenId!) || !!screen.hudNonBlocking || !!screen.pauseSceneWhileOpen);
}

const WhileOpenSetting: React.FC<{ screenId: VNID;  shared?: boolean }> = ({ screenId, shared }) => {
    const { t } = useTranslation('ui');
    const { project, dispatch } = useProject();
    const id = useId();
    const screen = project.uiScreens[screenId];
    if (!screen) return null;
    const value = whileOpenOf(screen);
    const hint = value === 'pause' ? t('screenInspector.whileOpenPauseHint', 'The story, timers and Parallel events freeze until it closes.')
        : value === 'keep' ? t('screenInspector.whileOpenKeepHint', 'The story goes on behind it. Good for an HP bar or status display.')
        : t('screenInspector.whileOpenWaitHint', 'The story waits for it to close. Timers and Parallel events keep going.');
    return (
        <div className="space-y-1 mb-4" data-testid="while-open-setting">
            <div className="flex items-center gap-1.5 mb-1">
                <label htmlFor={id} className="text-sm font-semibold" style={{ color: 'var(--text-secondary)' }}>{t('screenInspector.whileOpen', 'While it’s open')}</label>
                <HelpTip topic={t('screenInspector.whileOpen', 'While it’s open')}>
                    <p>{t('screenInspector.whileOpenHelp', 'Pick “The game pauses” for an inventory or stats popup: the scene stays visible, but nothing moves on until it closes. The game’s Save, Load, Settings and Pause screens always pause the game.')}</p>
                </HelpTip>
            </div>
            <Select id={id} className="block w-full" value={value}
                onChange={e => dispatch({ type: 'UPDATE_UI_SCREEN', payload: { screenId, updates: whileOpenUpdates(e.target.value as WhileOpen) } })}>
                <option value="wait">{t('screenInspector.whileOpenWait', 'The story waits')}</option>
                <option value="keep">{t('screenInspector.whileOpenKeep', 'The story keeps playing')}</option>
                <option value="pause">{t('screenInspector.whileOpenPause', 'The game pauses')}</option>
            </Select>
            <p className="text-[10px] text-[var(--text-muted)]">{hint}</p>
            {shared && <p className="text-[10px] text-[var(--text-muted)]">{t('screenInspector.whileOpenShared', 'A screen setting: it applies wherever this screen opens.')}</p>}
        </div>
    );
};

export default WhileOpenSetting;
