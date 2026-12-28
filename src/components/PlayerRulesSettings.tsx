import React from 'react';
import { useTranslation } from 'react-i18next';
import type { VNProject } from '../types/project';
import type { VNProjectUI } from '../features/ui/types';
import { FormField, Select, TextInput } from './ui/Form';
import { PLAYER_CONTROL_DEFAULTS } from './ui/PlayerControlsEditor';
import ConditionsEditor from './ui/ConditionsEditor';

type Props = { project: VNProject; onUpdate: (patch: Partial<VNProjectUI>) => void };

const PlayerRulesSettings: React.FC<Props> = ({ project, onUpdate }) => {
    const { t } = useTranslation('settings');
    const saving = project.ui.saving ?? {}, back = project.ui.goingBack ?? {};
    const store = <T extends object>(rule: T): T | undefined => { const own = JSON.parse(JSON.stringify(rule)); return Object.keys(own).length ? own : undefined; };
    const setSaving = (patch: Partial<typeof saving>) => onUpdate({ saving: store({ ...saving, ...patch }) });
    const setBack = (patch: Partial<typeof back>) => onUpdate({ goingBack: store({ ...back, ...patch }) });
    const hint = 'text-xs text-[var(--text-secondary)] -mt-1';
    return (
        <div className="my-5 space-y-5" data-player-rules>
            <div className="space-y-2">
                <FormField label={t('playerRules.saving', 'When players can save')}>
                    <Select aria-label={t('playerRules.saving', 'When players can save')} value={saving.when ?? ''} onChange={e => setSaving({ when: (e.target.value || undefined) as typeof saving.when })}>
                        <option value="">{t('playerRules.saveAlways', 'Any time')}</option>
                        <option value="calm">{t('playerRules.saveCalm', 'Not at choices and mini games')}</option>
                        <option value="conditions">{t('playerRules.onlyWhen', 'Only when…')}</option>
                        <option value="never">{t('playerRules.never', 'Never')}</option>
                    </Select>
                </FormField>
                <p className={hint}>{saving.when === 'calm' ? t('playerRules.saveCalmHint', 'Also not at text inputs, maps, phone questions and calls.')
                    : saving.when === 'conditions' ? t('playerRules.saveOnlyHint', 'For example in a safe room. Without a condition, players can always save.')
                    : saving.when === 'never' ? t('playerRules.saveNeverHint', 'F5 doesn’t save, and the Quick Menu has no Save buttons.')
                    : t('playerRules.saveAlwaysHint', 'With F5 and the Quick Menu.')}</p>
                {saving.when === 'conditions' && <ConditionsEditor project={project} conditions={saving.conditions} onChange={next => setSaving({ conditions: next?.length ? next : undefined })} />}
                {saving.when && <>
                    <label className="flex items-start gap-2 text-sm text-[var(--text-primary)]">
                        <input type="checkbox" className="mt-0.5" checked={!!saving.onSaveScreens} onChange={e => setSaving({ onSaveScreens: e.target.checked || undefined })} />
                        <span>{t('playerRules.saveScreens', 'Also on Save screens')}</span>
                    </label>
                    <FormField label={t('playerRules.saveMessage', 'Message when they can’t save')}>
                        <TextInput value={project.ui.playerControls?.saveBlockedLabel ?? PLAYER_CONTROL_DEFAULTS.saveBlockedLabel} placeholder={t('playerRules.noMessage', 'No message')}
                            onChange={e => onUpdate({ playerControls: { ...project.ui.playerControls, saveBlockedLabel: e.target.value } })} />
                    </FormField>
                    <p className={hint}>{t('playerRules.saveOwn', 'Auto Save and save buttons you place yourself always work.')}</p>
                </>}
            </div>
            <div className="space-y-2">
                <FormField label={t('playerRules.back', 'When players can go back')}>
                    <Select aria-label={t('playerRules.back', 'When players can go back')} value={back.when ?? ''} onChange={e => setBack({ when: (e.target.value || undefined) as typeof back.when })}>
                        <option value="always">{t('playerRules.backAlways', 'Always')}</option>
                        <option value="">{t('playerRules.backReplay', 'Always, answers replay by themselves')}</option>
                        <option value="keep">{t('playerRules.backKeep', 'Always, but answers stay')}</option>
                        <option value="answers">{t('playerRules.backAnswers', 'Not past an answer')}</option>
                        <option value="conditions">{t('playerRules.onlyWhen', 'Only when…')}</option>
                        <option value="never">{t('playerRules.never', 'Never')}</option>
                    </Select>
                </FormField>
                <p className={hint}>{back.when === 'keep' ? t('playerRules.backKeepHint', 'Choices and typed answers can’t be changed. Mini games, maps and replies stop the way back.')
                    : back.when === 'answers' ? t('playerRules.backAnswersHint', 'Choices, text inputs, mini games, maps and replies are final.')
                    : back.when === 'conditions' ? t('playerRules.backOnlyHint', 'Without a condition, players can always go back.')
                    : back.when === 'never' ? t('playerRules.backNeverHint', 'The Quick Menu has no Back button.')
                    : back.when === 'always' ? t('playerRules.backAlwaysHint', 'Players can read earlier lines again and answer differently.')
                    : t('playerRules.backReplayHint', 'Going on again gives the same choices and typed answers by themselves. Mini games, maps and replies play again.')}</p>
                {back.when === 'conditions' && <ConditionsEditor project={project} conditions={back.conditions} onChange={next => setBack({ conditions: next?.length ? next : undefined })} />}
                {(back.when === 'conditions' || back.when === 'never') && <p className={hint}>{t('playerRules.backOwn', 'Skip Backward buttons you place yourself always work, for example to turn back time.')}</p>}
            </div>
        </div>
    );
};
export default PlayerRulesSettings;
