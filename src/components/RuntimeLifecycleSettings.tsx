import React, { useId } from 'react';
import { useTranslation } from 'react-i18next';
import type { VNProject } from '../types/project';
import HelpTip from './ui/HelpTip';

export default function RuntimeLifecycleSettings({ project, onUpdate }: { project: VNProject; onUpdate: (patch: Partial<VNProject>) => void }) {
    const { t } = useTranslation('settings');
    const persistentId = useId(), thumbnailId = useId();
    return <section className="space-y-2 rounded border border-[var(--border-default)] p-3">
        <h4 className="font-semibold">{t('lifecycle.title', 'Player saves')}</h4>
        <div className="block text-sm"><span className="inline-flex items-center gap-1.5"><label htmlFor={persistentId}>{t("clarity.lifecycle.persistentLoad", "When loading an older save, which permanent progress should be used?")}</label><HelpTip topic={t("clarity.lifecycle.persistentTopic", "Permanent progress")}><p>{t("clarity.permanentExample", "Permanent variables remember progress between playthroughs, such as an unlocked ending. Say an ending was unlocked after the player made a save: “Keep the latest permanent progress” leaves it unlocked when that older save is loaded, while “Use values from the saved game” locks it again.")}</p></HelpTip></span>
            <select id={persistentId} className="block w-full bg-[var(--bg-secondary)]" value={project.persistentLoadPolicy ?? 'snapshot'} onChange={e => onUpdate({ persistentLoadPolicy: e.target.value as 'snapshot' | 'latest' })}>
                <option value="snapshot">{t('lifecycle.snapshotValues', 'Use values from the saved game')}</option>
                <option value="latest">{t('lifecycle.latestValues', 'Keep the latest permanent progress')}</option>
            </select>
        </div>
        <div className="block text-sm"><span className="inline-flex items-center gap-1.5"><label htmlFor={thumbnailId}>{t('lifecycle.thumbnail', 'Saved-game thumbnail')}</label><HelpTip topic={t('lifecycle.thumbnail', 'Saved-game thumbnail')}><p>{t('lifecycle.gameViewHint', '“Game view” takes a picture of the game behind the pause or save menu. Some videos, fonts or effects may look different in it, and if no picture can be taken, the save still works.')}</p><p>{t('clarity.lifecycle.thumbnailHint', 'An illustration uses the background and characters only, without videos, screens or effects. The scene name and save time are always shown.')}</p></HelpTip></span>
            <select id={thumbnailId} className="block w-full bg-[var(--bg-secondary)]" value={project.playerSaveThumbnail?.mode ?? 'game-view'} onChange={e => onUpdate({ playerSaveThumbnail: { ...project.playerSaveThumbnail, mode: e.target.value as 'game-view' | 'scene-reference' | 'image' | 'none' } })}>
                <option value="game-view">{t('lifecycle.gameViewThumbnail', 'Game view (includes gameplay screens)')}</option>
                <option value="scene-reference">{t("clarity.lifecycle.referenceThumbnail", "Background and character illustration")}</option>
                <option value="image">{t('lifecycle.imageThumbnail', 'Use my chosen illustration')}</option>
                <option value="none">{t('lifecycle.noThumbnail', 'No image; keep scene and save time')}</option>
            </select>
        </div>
        {project.playerSaveThumbnail?.mode === 'image' && <label className="block text-sm">{t('lifecycle.thumbnailImage', 'Save illustration')}
            <select className="block w-full bg-[var(--bg-secondary)]" value={project.playerSaveThumbnail.imageId ?? ''} onChange={e => onUpdate({ playerSaveThumbnail: { mode:'image', imageId:e.target.value || null } })}>
                <option value="">{t('lifecycle.chooseImage', 'Choose an image')}</option>
                {Object.values(project.images ?? {}).map(image => <option key={image.id} value={image.id}>{image.name}</option>)}
            </select>
        </label>}
    </section>;
}
