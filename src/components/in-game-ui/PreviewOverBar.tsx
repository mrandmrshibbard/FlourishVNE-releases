import React from 'react';
import { useTranslation } from 'react-i18next';
import type { VNProject } from '../../types/project';
import type { VNCharacter } from '../../features/character/types';

export interface InGamePreviewChoice { bg: string; character: string; speaker: string }
export const DEFAULT_PREVIEW_CHOICE: InGamePreviewChoice = { bg: '', character: '', speaker: '' };

export const previewBackgrounds = (project: VNProject) =>
    (Object.values(project.backgrounds || {}) as any[]).filter(b => !b?.isPlaceholder && b?.imageUrl);

export const previewCharacters = (project: VNProject) =>
    (Object.values(project.characters || {}) as VNCharacter[]).filter(c => c?.baseImageUrl || Object.keys(c?.expressions || {}).length > 0);

export function previewBackgroundAsset(project: VNProject, choice: InGamePreviewChoice): any | null {
    if (choice.bg === 'none') return null;
    if (choice.bg && project.backgrounds?.[choice.bg]?.imageUrl) return project.backgrounds[choice.bg];
    const title = (project.uiScreens as any)?.[(project.ui as any)?.titleScreenId]?.background;
    const titleBg = title?.type === 'image' && title.assetId ? (project.backgrounds as any)?.[title.assetId] : null;
    if (titleBg?.imageUrl) return titleBg;
    return previewBackgrounds(project)[0] ?? null;
}

const selectCls = 'bg-[var(--bg-primary)] border border-[var(--border-default)] rounded px-2 py-1 text-xs text-white max-w-[11rem]';

export default function PreviewOverBar({ project, value, onChange }: { project: VNProject; value: InGamePreviewChoice; onChange: (v: InGamePreviewChoice) => void }) {
    const { t } = useTranslation('ui');
    const backgrounds = previewBackgrounds(project);
    const characters = previewCharacters(project);
    const speakers = Object.values(project.characters || {}) as VNCharacter[];
    return (
        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-[var(--text-secondary)]" data-preview-over>
            <span className="font-medium">{t('inGameUi.previewOver', 'Preview over')}</span>
            <label className="flex items-center gap-1">
                {t('inGameUi.previewBackground', 'Background')}
                <select className={selectCls} value={value.bg} onChange={e => onChange({ ...value, bg: e.target.value })}>
                    <option value="">{t('inGameUi.previewTitleBackground', 'Title screen background')}</option>
                    <option value="none">{t('inGameUi.previewNone', 'None')}</option>
                    {backgrounds.map(b => <option key={b.id} value={b.id}>{b.name || b.id}</option>)}
                </select>
            </label>
            <label className="flex items-center gap-1">
                {t('inGameUi.previewCharacter', 'Character')}
                <select className={selectCls} value={value.character} onChange={e => onChange({ ...value, character: e.target.value })}>
                    <option value="">{t('inGameUi.previewNone', 'None')}</option>
                    {characters.map(c => <option key={c.id} value={c.id}>{c.name || c.id}</option>)}
                </select>
            </label>
            <label className="flex items-center gap-1" title={t('inGameUi.previewSpeakerHint', 'Shown in the name tag and in Try in play')}>
                {t('inGameUi.previewSpeaker', 'Speaker')}
                <select className={selectCls} value={value.speaker} onChange={e => onChange({ ...value, speaker: e.target.value })}>
                    <option value="">{t('inGameUi.previewSampleName', 'Sample name')}</option>
                    {speakers.map(c => <option key={c.id} value={c.id}>{c.name || c.id}</option>)}
                </select>
            </label>
        </div>
    );
}
