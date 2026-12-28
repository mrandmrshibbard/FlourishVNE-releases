import React from 'react';
import { useTranslation } from 'react-i18next';
import HelpTip from './HelpTip';
import { VNAudioAdjust } from '../../features/scene/types';
import { VNProject } from '../../types/project';
import { applyAudioAdjust, clampSpeed, resolveAudioAdjust } from '../../utils/audioAdjust';
import { MAX_REVERSE_BYTES } from '../live-preview/reversedAudio';
import { bakeReversedWav } from '../../utils/reverseAudioAsset';
import { resolveFieldUrl } from '../../utils/assetStore';
import { useToast } from '../../contexts/ToastContext';

export const writeAudioAdjust = (next: VNAudioAdjust): VNAudioAdjust | undefined => {
    const out: VNAudioAdjust = { ...next };
    for (const key of Object.keys(out)) if ((out as any)[key] === undefined) delete (out as any)[key];
    return Object.keys(out).length ? out : undefined;
};

export const AudioAdjustFields: React.FC<{
    value: VNAudioAdjust | undefined;
    onChange: (next: VNAudioAdjust | undefined) => void;
    allowReverse?: boolean;
    allowKeepPitch?: boolean;
    project?: VNProject;
    audioId?: string | null;
    isAssetDefault?: boolean;
}> = ({ value, onChange, allowReverse = true, allowKeepPitch = true, project, audioId, isAssetDefault = false }) => {
    const { t } = useTranslation('ui');
    const toast = useToast();
    const inherited = !isAssetDefault && audioId ? project?.audio[audioId]?.audioAdjust : undefined;
    const effective = resolveAudioAdjust(value, inherited);
    const speed = effective?.speed ?? 1;
    const previewRef = React.useRef<{ token: number; stop?: () => void }>({ token: 0 });
    React.useEffect(() => () => { previewRef.current.token++; previewRef.current.stop?.(); }, [audioId, project?.id, value, inherited]);

    const commit = (patch: Partial<VNAudioAdjust>) => onChange(writeAudioAdjust({ ...value, ...patch }));

    const speedLabel = speed === 1 ? t('audioAdjust.normal', '1× normal')
        : speed < 1 ? t('audioAdjust.slower', '{{x}}× (slower)', { x: speed }) : t('audioAdjust.faster', '{{x}}× (faster)', { x: speed });

    const preview = async () => {
        if (!project || !audioId) return;
        previewRef.current.stop?.();
        const token = ++previewRef.current.token;
        const asset: any = project.audio[audioId];
        const url = asset ? resolveFieldUrl(project.id, asset.audioUrl) || asset.audioUrl : null;
        if (!url) return;
        let playUrl = url;
        let revokeUrl: string | null = null;
        if (allowReverse && effective?.reverse) {
            try {
                const res = await fetch(url);
                const buf = await res.arrayBuffer();
                const baked = await bakeReversedWav(buf);
                if (baked.ok) {
                    revokeUrl = URL.createObjectURL(new Blob([baked.wav], { type: 'audio/wav' }));
                    playUrl = revokeUrl;
                    if (buf.byteLength > MAX_REVERSE_BYTES) {
                        toast.warning(t('audioAdjust.previewCapNote', 'This file is over 4 MB, so in the game it will play FORWARD. Tip: use "Save a reversed copy" in Assets — the copy plays backwards everywhere.'), { duration: 8000 });
                    }
                } else {
                    toast.warning(t('audioAdjust.previewNoReverse', "This sound can't be reversed here — playing it forward. Convert it to a WAV file to reverse it."), { duration: 6000 });
                }
            } catch {  }
        }
        if (token !== previewRef.current.token) { if (revokeUrl) URL.revokeObjectURL(revokeUrl); return; }
        const a = new Audio(playUrl);
        applyAudioAdjust(a, effective);
        a.volume = 0.9;
        let timer: number | undefined;
        let stopped = false;
        const stop = () => {
            if (stopped) return;
            stopped = true;
            window.clearTimeout(timer);
            a.removeEventListener('ended', stop);
            try { a.pause(); } catch {  }
            if (revokeUrl) { try { URL.revokeObjectURL(revokeUrl); } catch {  } }
        };
        previewRef.current.stop = stop;
        a.addEventListener('ended', stop);
        a.play().catch(stop);
        timer = window.setTimeout(stop, 4000);
    };

    return (
        <div className="space-y-1.5">
            {!isAssetDefault && project && audioId && <div className="text-[10px] text-[var(--text-muted)] space-y-1">
                <p className="flex items-center gap-1">{t('f06.audio.inheritShort', 'Follows the sound’s own settings until you change one.')}
                    <HelpTip topic={t('audio.shaping', 'Sound shaping')}><p>{t('f06.audio.inheritance', 'Unchanged settings follow the audio asset. Editing a setting overrides it here, including normal speed and unchecked options.')}</p></HelpTip></p>
                {value && <button type="button" className="underline" onClick={() => onChange(writeAudioAdjust({...value, speed:undefined, reverse:undefined, keepPitch:undefined}))}>{t('f06.audio.inherit', 'Use all settings from the audio asset')}</button>}
            </div>}
            <div>
                <div className="flex items-center justify-between">
                    <span className="text-[10px] text-[var(--text-muted)]">{t('audioAdjust.speed', 'Speed')}</span>
                    <span className="text-[10px] tabular-nums text-[var(--text-secondary)]">{speedLabel}</span>
                </div>
                <input type="range" min={0.25} max={4} step={0.05} value={speed}
                    onChange={e => { const v = clampSpeed(parseFloat(e.target.value) || 1); commit({ speed: Math.abs(v - 1) < 0.026 ? 1 : Math.round(v * 100) / 100 }); }}
                    className="w-full" aria-label={t('audioAdjust.speed', 'Speed')} />
            </div>
            {allowKeepPitch && (
                <label className="flex items-center gap-1.5 text-[10px] text-[var(--text-secondary)]">
                    <input type="checkbox" checked={!!effective?.keepPitch} onChange={e => commit({ keepPitch: e.target.checked })} className="w-3.5 h-3.5" />
                    {t('audioAdjust.keepPitch', 'Keep the original pitch (no chipmunk / slow-motion voice)')}
                </label>
            )}
            {allowReverse && (
                <label className="flex items-center gap-1.5 text-[10px] text-[var(--text-secondary)]">
                    <input type="checkbox" checked={!!effective?.reverse} onChange={e => commit({ reverse: e.target.checked })} className="w-3.5 h-3.5" />
                    {t('audioAdjust.reverse', 'Play backwards - .wav format only')}
                </label>
            )}
            <div className="flex items-center justify-between">
                <p className="text-[10px] text-[var(--text-muted)] italic">
                    {allowReverse
                        ? t('audioAdjust.hint', 'One file, many sounds — slow it, speed it, or flip it.')
                        : t('audioAdjust.hintMusic', 'Music can change speed; playing backwards is for sound effects and voices.')}
                </p>
                {project && audioId ? (
                    <button onClick={preview}
                        className="px-2 py-1 rounded border border-[var(--border-default)] text-[10px] text-[var(--text-secondary)] hover:text-white hover:border-[var(--accent-lavender)] flex-shrink-0"
                        title={t('audioAdjust.previewTitle', 'Hear a few seconds with these settings')}>
                        ▶ {t('audioAdjust.preview', 'Preview')}
                    </button>
                ) : null}
            </div>
        </div>
    );
};

export default AudioAdjustFields;
