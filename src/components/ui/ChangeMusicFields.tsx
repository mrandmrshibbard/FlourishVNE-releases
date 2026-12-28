import React from 'react';
import { useTranslation } from 'react-i18next';
import type { VNProject } from '../../types/project';
import { useProject } from '../../contexts/ProjectContext';
import HelpTip from './HelpTip';
import { backwardsCopyOf, copyStatus, isBackwardsCopy, makeBackwardsCopy, songsPlayedIn, useCopyStatusVersion } from '../../features/audio/backwardsCopies';
import { MIN_AUDIO_SPEED, MAX_AUDIO_SPEED } from '../../utils/audioAdjust';

export interface ChangeMusicValue { speed?: number; keepPitch?: boolean; backwards?: boolean; glide?: number }

const box = 'w-full rounded p-1 text-sm bg-[var(--bg-primary)] border border-[var(--border-default)]';

const ChangeMusicFields: React.FC<{
    value: ChangeMusicValue;
    onChange: (patch: Partial<ChangeMusicValue>) => void;
    project: VNProject;
    where?: { sceneId?: string; commonEventId?: string };
}> = ({ value, onChange, project, where }) => {
    const { t } = useTranslation('properties');
    const { project: live, dispatch } = useProject();
    const liveRef = React.useRef(live); liveRef.current = live;
    useCopyStatusVersion();
    const speed = Number.isFinite(value.speed) ? value.speed! : 100;
    const backwards = !!value.backwards;
    const played = React.useMemo(() => songsPlayedIn(project, where), [project, where?.sceneId, where?.commonEventId]);
    const withCopies = Object.values(project.audio ?? {}).filter((a: any) => a && !a.reverseOf && backwardsCopyOf(project, a.id)).map((a: any) => a.id as string);
    const [added, setAdded] = React.useState<string[]>([]);
    const listed = [...new Set([...played, ...withCopies, ...added])].filter(id => (project.audio as any)?.[id]);
    const make = React.useCallback((id: string) => { void makeBackwardsCopy(liveRef.current, id, dispatch, () => liveRef.current); }, [dispatch]);
    React.useEffect(() => {
        if (!backwards) return;
        for (const id of played) if (!backwardsCopyOf(liveRef.current, id) && !copyStatus(liveRef.current.id, id)) make(id);
    }, [backwards, played.join(','), make]);
    const addable = Object.values(project.audio ?? {}).filter((a: any) => a?.audioUrl && !isBackwardsCopy(project, a.id) && !listed.includes(a.id));
    const statusLine = (id: string) => {
        if (backwardsCopyOf(project, id)) return <span className="text-emerald-400">✓ {t('changeMusic.ready', 'Ready')}</span>;
        const s = copyStatus(project.id, id);
        if (s?.state === 'making') return <span className="text-[var(--text-muted)]">{t('changeMusic.making', 'Making the copy…')}</span>;
        if (s?.state === 'failed') return <span className="text-amber-400" title={s.reason === 'changed' ? undefined : t('changeMusic.failedFormat', 'This song type can’t be read. Try an MP3, OGG or WAV.')}>
            {t('changeMusic.failed', 'Couldn’t make it')} · <button type="button" className="underline" onClick={() => make(id)}>{t('changeMusic.tryAgain', 'Try again')}</button></span>;
        return <button type="button" className="underline text-[var(--text-secondary)]" onClick={() => make(id)}>{t('changeMusic.makeOne', 'Make the copy')}</button>;
    };
    return <div className="space-y-2">
        <div className="text-[11px] text-[var(--text-muted)] flex items-start gap-1.5">
            <span>{t('changeMusic.short', 'Changes the song that’s playing, from where it is.')}</span>
            <HelpTip topic={t('changeMusic.title', 'Change Music')}><p>{t('changeMusic.help', 'A new Change Music is back to normal: 100% and forwards. Backwards plays the song backwards from the same moment, and going forwards again carries on from there. It works on whatever song is playing. Without “Keep the pitch”, slower sounds lower, like a record.')}</p></HelpTip>
        </div>
        <div className="grid grid-cols-2 gap-2">
            <label className="text-xs text-[var(--text-secondary)]">{t('changeMusic.speed', 'Speed (%)')}
                <input type="number" className={box} aria-label={t('changeMusic.speed', 'Speed (%)')} min={MIN_AUDIO_SPEED * 100} max={MAX_AUDIO_SPEED * 100} step={5} value={speed}
                    onChange={e => { const n = Number(e.target.value); onChange({ speed: Number.isFinite(n) && n !== 100 ? Math.min(MAX_AUDIO_SPEED * 100, Math.max(MIN_AUDIO_SPEED * 100, n)) : undefined }); }} />
            </label>
            <label className="text-xs text-[var(--text-secondary)]">{t('changeMusic.direction', 'Direction')}
                <select className={box} aria-label={t('changeMusic.direction', 'Direction')} value={backwards ? 'backwards' : 'forwards'} onChange={e => onChange({ backwards: e.target.value === 'backwards' || undefined })}>
                    <option value="forwards">{t('changeMusic.forwards', 'Forwards')}</option>
                    <option value="backwards">{t('changeMusic.backwards', 'Backwards')}</option>
                </select>
            </label>
        </div>
        <p className="text-[10px] text-[var(--text-muted)] -mt-1">{t('changeMusic.speedHint', '100 is normal. 50 is half speed.')}</p>
        {speed !== 100 && <>
            <label className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)]"><input type="checkbox" checked={!!value.keepPitch} onChange={e => onChange({ keepPitch: e.target.checked || undefined })} /> {t('changeMusic.keepPitch', 'Keep the pitch')}</label>
        </>}
        <label className="block text-xs text-[var(--text-secondary)]">{t('changeMusic.glide', 'Slide to the new speed (seconds)')}
            <input type="number" className={box} aria-label={t('changeMusic.glide', 'Slide to the new speed (seconds)')} min={0} max={30} step={0.5} value={value.glide ?? 0}
                onChange={e => { const n = Number(e.target.value); onChange({ glide: Number.isFinite(n) && n > 0 ? Math.min(30, n) : undefined }); }} />
        </label>
        {backwards && <div className="rounded border border-[var(--border-subtle)] p-2 space-y-1" data-testid="change-music-songs">
            <div className="text-xs font-semibold text-[var(--text-secondary)] flex items-center gap-1.5">{t('changeMusic.songsTitle', 'Songs that can play backwards')}
                <HelpTip topic={t('changeMusic.songsTitle', 'Songs that can play backwards')}><p>{t('changeMusic.songsHelp', 'Each song gets a backwards copy, made once here and kept with your sounds as “(reversed)”. The game switches to it at the same moment, so playing backwards costs nothing while the game runs. Each copy adds about one song’s size to your game.')}</p></HelpTip></div>
            {listed.length === 0 && <p className="text-[11px] text-[var(--text-muted)]">{t('changeMusic.none', 'No songs yet. Add the ones that might be playing.')}</p>}
            {listed.map(id => <div key={id} className="flex items-center justify-between gap-2 text-[11px]">
                <span className="truncate">{(project.audio as any)[id]?.name}</span>{statusLine(id)}
            </div>)}
            {addable.length > 0 && <select className={box} aria-label={t('changeMusic.addSong', 'Add a song…')} value="" onChange={e => { const id = e.target.value; if (!id) return; setAdded(a => [...a, id]); make(id); }}>
                <option value="">{t('changeMusic.addSong', 'Add a song…')}</option>
                {addable.map((a: any) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>}
        </div>}
    </div>;
};

export default ChangeMusicFields;
