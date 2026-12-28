import React, { useEffect, useRef, useState } from 'react';
import HelpTip from './HelpTip';
import { useTranslation } from 'react-i18next';
import { VNID } from '../../types';
import { VNProject } from '../../types/project';
import { VNCustomTransition, VNTransitionAnimation } from '../../features/scene/types';
import { transitionHalfDuration, transitionHalfHasContent, transitionFrameRate, transitionTimingDetails } from '../../utils/sceneTransition';
import { NumberField } from './NumberField';
import { createTransitionSoundPlayer } from '../../utils/transitionSound';
import { useProject } from '../../contexts/ProjectContext';
import { FormField, Select, TextInput } from './Form';
import AssetSelector from './AssetSelector';
import { resolveFieldUrl } from '../../utils/assetStore';
import { TrashIcon, PlusIcon } from '../icons';

const genId = () => `ctrans-${Math.random().toString(36).slice(2, 9)}`;

export function resolveTransitionMediaUrl(project: VNProject, assetId: VNID | null | undefined): { url: string | null; isVideo: boolean } {
    if (!assetId) return { url: null, isVideo: false };
    const bg = project.backgrounds?.[assetId] as any;
    const img = project.images?.[assetId] as any;
    const vid = project.videos?.[assetId] as any;
    const rawVideo = vid?.videoUrl || bg?.videoUrl || img?.videoUrl || null;
    if (rawVideo) return { url: resolveFieldUrl(project.id, rawVideo), isVideo: true };
    const rawImage = bg?.imageUrl || img?.imageUrl || null;
    return { url: resolveFieldUrl(project.id, rawImage), isVideo: false };
}


const HalfMedia: React.FC<{ project: VNProject; half: VNTransitionAnimation; fit: VNCustomTransition['fit'] }> = ({ project, half, fit }) => {
    const frameUrls = (half.frameIds && half.frameIds.length > 0)
        ? half.frameIds.map(id => resolveTransitionMediaUrl(project, id).url).filter((u): u is string => !!u)
        : null;
    const [frameIdx, setFrameIdx] = useState(0);
    useEffect(() => {
        if (!frameUrls || frameUrls.length <= 1) return;
        const fps = transitionFrameRate(half.fps);
        const iv = window.setInterval(() => setFrameIdx(i => Math.min(i + 1, frameUrls.length - 1)), 1000 / fps);
        return () => window.clearInterval(iv);
    }, []);
    const objectFit: React.CSSProperties['objectFit'] = (fit ?? 'stretch') === 'stretch' ? 'fill' : (fit as 'cover' | 'contain');
    const style: React.CSSProperties = { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, width: '100%', height: '100%', objectFit };
    if (frameUrls && frameUrls.length > 0) {
        return <img src={frameUrls[Math.min(frameIdx, frameUrls.length - 1)]} alt="" style={style} draggable={false} />;
    }
    const media = resolveTransitionMediaUrl(project, half.assetId);
    if (!media.url) return null;
    return media.isVideo
        ? <video src={media.url} autoPlay muted playsInline style={style} />
        : <img src={media.url} alt="" style={style} draggable={false} />;
};

export const SceneTransitionCanvasPreview: React.FC<{
    project: VNProject;
    def: VNCustomTransition;
    nonce: number;
}> = ({ project, def, nonce }) => {
    const { t } = useTranslation('ui');
    const [stage, setStage] = useState<'idle' | 'closing' | 'opening'>('idle');
    const [sceneB, setSceneB] = useState(false);
    const timeoutsRef = useRef<number[]>([]);
    const [sounds] = useState(createTransitionSoundPlayer);
    const [muted, setMuted] = useState(false);
    const mutedRef = useRef(false);
    const lastRequest = useRef({ nonce, def });
    useEffect(() => {
        timeoutsRef.current.forEach(id => window.clearTimeout(id));
        timeoutsRef.current = [];
        sounds.stopAll();
        const editedWithoutReplay = lastRequest.current.nonce === nonce && lastRequest.current.def !== def;
        lastRequest.current = { nonce, def };
        if (nonce <= 0 || editedWithoutReplay) { setStage('idle'); setSceneB(false); return; }
        const playSound = (half: VNTransitionAnimation) => {
            if (mutedRef.current) return;
            const asset = half.sfxId ? project.audio?.[half.sfxId] : undefined;
            sounds.play(resolveFieldUrl(project.id, asset?.audioUrl), asset?.audioAdjust, project.ui?.defaultGameSettings?.sfxVolume ?? 0.8);
        };
        const hasClose = transitionHalfHasContent(def.close);
        const hasOpen = transitionHalfHasContent(def.open);
        const closeS = hasClose ? transitionHalfDuration(def.close) : 0;
        const openS = hasOpen ? transitionHalfDuration(def.open) : 0;
        const holdS = Math.max(0, def.holdDuration ?? 0);
        setSceneB(false);
        const swap = () => {
            setSceneB(true);
            if (hasOpen) {
                playSound(def.open);
                setStage('opening');
                timeoutsRef.current.push(window.setTimeout(() => setStage('idle'), openS * 1000));
            } else {
                setStage('idle');
            }
        };
        if (hasClose) {
            playSound(def.close);
            setStage('closing');
            timeoutsRef.current.push(window.setTimeout(swap, (closeS + holdS) * 1000));
        } else {
            swap();
        }
        return () => { timeoutsRef.current.forEach(id => window.clearTimeout(id)); timeoutsRef.current = []; sounds.stopAll(); };
    }, [nonce, def, project.id, sounds]);

    return (
        <div className="absolute inset-0 overflow-hidden">
            <button type="button" className="absolute top-2 right-2 z-10 rounded bg-black/80 text-white px-3 py-2 text-sm" aria-pressed={muted}
                onClick={() => { const next = !mutedRef.current; mutedRef.current = next; setMuted(next); if (next) sounds.stopAll(); }}>
                {muted ? t('f06.sound.unmute', 'Unmute preview sound') : t('f06.sound.mute', 'Mute preview sound')}
            </button>
            <div className="absolute inset-0 flex items-center justify-center" style={{ background: sceneB ? 'linear-gradient(135deg,#134e4a,#1e3a8a)' : 'linear-gradient(135deg,#7c2d12,#831843)' }}>
                <span className="text-white/60 text-3xl font-bold select-none">
                    {sceneB ? t('sceneTransitions.previewSceneB', 'Next scene') : t('sceneTransitions.previewSceneA', 'Current scene')}
                </span>
            </div>
            {stage !== 'idle' && (
                <HalfMedia key={`${stage}-${nonce}`} project={project} half={stage === 'closing' ? def.close : def.open} fit={def.fit} />
            )}
        </div>
    );
};


export const HalfEditor: React.FC<{
    project: VNProject;
    title: string;
    hint: string;
    half: VNTransitionAnimation;
    onChange: (patch: Partial<VNTransitionAnimation>) => void;
}> = ({ project, title, hint, half, onChange }) => {
    const { t } = useTranslation('ui');
    const [switchTo,setSwitchTo]=useState<'file'|'sequence'|null>(null);
    useEffect(()=>setSwitchTo(null),[half]);
    const isSequence = half.frameIds !== undefined;
    const assetName = (id: VNID) => (project.images?.[id] as any)?.name || (project.backgrounds?.[id] as any)?.name || (project.videos?.[id] as any)?.name || t('sceneTransitions.missingFrame', 'Missing image');
    const frames = half.frameIds ?? [];
    const moveFrame = (idx: number, dir: -1 | 1) => {
        const next = [...frames];
        const j = idx + dir;
        if (j < 0 || j >= next.length) return;
        [next[idx], next[j]] = [next[j], next[idx]];
        onChange({ frameIds: next });
    };
    const timing=transitionTimingDetails(half);
    const switchMode=(mode:'file'|'sequence')=>{
        if(mode==='file'?frames.length>0:!!half.assetId){setSwitchTo(mode);return;}
        onChange(mode==='file'?{frameIds:undefined}:{assetId:null,frameIds:[]});
    };
    return (
        <div className="p-2 border border-[var(--border-subtle)] rounded space-y-2">
            <h4 className="text-xs font-bold text-[var(--accent-cyan)]">{title}</h4>
            <p className="text-[10px] text-[var(--text-muted)]">{hint}</p>
            <div className="flex gap-3 text-xs text-[var(--text-primary)]">
                <label className="flex items-center gap-1">
                    <input type="radio" checked={!isSequence} onChange={() => switchMode('file')} />
                    {t('sceneTransitions.oneFile', 'One animated file')}
                </label>
                <label className="flex items-center gap-1">
                    <input type="radio" checked={isSequence} onChange={() => switchMode('sequence')} />
                    {t('sceneTransitions.frameSequence', 'Frame sequence')}
                </label>
            </div>
            {switchTo&&<div role="group" aria-label={t('f06.transition.switchReview','Review animation format change')} className="border rounded p-3 text-sm space-y-2">
                <p>{switchTo==='file'?t('f06.transition.removeFrames','Switching to one file removes this half’s selected frame list. The image assets stay in your project.'):t('f06.transition.removeFile','Switching to frames removes this half’s selected animation file. The asset stays in your project.')}</p>
                <p>{t('f06.transition.keepTiming','Sound and timing settings are kept. Review the duration after switching; you can undo the change.')}</p>
                <button className="border rounded px-2 py-1" onClick={()=>setSwitchTo(null)}>{t('f06.transition.cancel','Keep current format')}</button>{' '}
                <button className="border rounded px-2 py-1" onClick={()=>{onChange(switchTo==='file'?{frameIds:undefined}:{assetId:null,frameIds:[]});setSwitchTo(null);}}>{t('f06.transition.switch','Switch format and clear selection')}</button>
            </div>}
            {!isSequence && <>
                <AssetSelector label={t('sceneTransitions.animationFile', 'Animation')} assetType="images" allowVideo value={half.assetId ?? null} onChange={id => onChange({ assetId: id })} />
                <p className="text-[10px] text-[var(--text-muted)]">{t('sceneTransitions.oneFileHint', 'An animated PNG / animated WebP / GIF set to play once, or a video. It stays on its final image when it finishes.')}</p>
                <FormField label={t('sceneTransitions.halfDuration', 'How long it plays (seconds)')}>
                    <NumberField mode="optional" unit="s" min={0.1} max={30} step={0.1} value={half.duration} default={1}
                        onChange={duration => onChange({ duration })} />
                </FormField>
                <p className="text-[10px] text-[var(--text-muted)]">{t('sceneTransitions.halfDurationHint', 'Set this to match the animation’s own length.')}</p>
            </>}
            {isSequence && <>
                {frames.length === 0 && <p className="text-xs text-[var(--text-muted)] italic">{t('sceneTransitions.noFrames', 'No frames yet — add your images in play order.')}</p>}
                <div className="space-y-1">
                    {frames.map((fid, i) => (
                        <div key={`${fid}-${i}`} className="flex items-center gap-1 text-xs bg-[var(--bg-secondary)] rounded px-2 py-1">
                            <span className="text-[var(--text-muted)] w-5 text-right">{i + 1}.</span>
                            <span className="flex-1 truncate text-[var(--text-primary)]">{assetName(fid)}</span>
                            <button onClick={() => moveFrame(i, -1)} disabled={i === 0} className="px-1 text-[var(--text-muted)] hover:text-white disabled:opacity-30" title={t('sceneTransitions.moveUp', 'Earlier')}>↑</button>
                            <button onClick={() => moveFrame(i, 1)} disabled={i === frames.length - 1} className="px-1 text-[var(--text-muted)] hover:text-white disabled:opacity-30" title={t('sceneTransitions.moveDown', 'Later')}>↓</button>
                            <button onClick={() => onChange({ frameIds: frames.filter((_, j) => j !== i) })} className="p-0.5 text-red-400 hover:text-red-300" title={t('sceneTransitions.removeFrame', 'Remove frame')}>
                                <TrashIcon className="w-3 h-3" />
                            </button>
                        </div>
                    ))}
                </div>
                <AssetSelector label={t('sceneTransitions.addFrame', 'Add a frame')} assetType="images" value={null} onChange={id => { if (id) onChange({ frameIds: [...frames, id] }); }} />
                <FormField label={t('sceneTransitions.fps', 'Speed (frames per second)')}>
                    <NumberField mode="optional" min={1} max={60} step={0.1} value={half.fps} default={12}
                        onChange={fps => onChange({ fps })} />
                </FormField>
                <NumberField label={t('f06.transition.durationOverride','Duration override (optional)')} mode="optional" unit="s" value={half.duration} default={frames.length/Math.max(1,half.fps??12)} min={0.1} step={0.1} onChange={duration=>onChange({duration})}/>
                <div className="text-sm flex items-start gap-1.5"><span>{t('f06.transition.durationShort', 'Leave empty to play every frame at the speed above.')}</span><HelpTip topic={t('f06.transition.durationOverride','Duration override (optional)')}><p>{t('f06.transition.durationHelp', 'A shorter time cuts the animation off early. A longer time holds the last frame on screen. The speed doesn’t change either way.')}</p></HelpTip></div>
                {half.duration!==undefined&&<button className="underline text-sm" onClick={()=>onChange({duration:undefined})}>{t('f06.transition.useFrames','Use frame count and speed')}</button>}
            </>}
            <div className="text-sm border rounded p-2 space-y-1" aria-label={t('f06.transition.timing','Current timing')}>
                <p>{t('f06.transition.phaseTime','Time allotted to this half:')} {t('f06.transition.about','about')} {Number(timing.durationSeconds.toPrecision(6))} {t('f06.transition.seconds','seconds')}.</p>
                {timing.count>0&&<p>{t('f06.transition.frameTime','Time to play every frame:')} {t('f06.transition.about','about')} {Number(timing.sequenceSeconds.toPrecision(6))} {t('f06.transition.seconds','seconds')} ({timing.count} / {timing.fps} {t('f06.transition.fpsUnit','frames per second')}).</p>}
                {timing.count>0&&Math.abs(timing.durationSeconds-timing.sequenceSeconds)>0.00001&&<p>{t('f06.transition.mismatch','These times don’t match, so the animation may end early or hold its last frame. Nothing was changed — pick the duration and speed you want.')}</p>}
                {half.duration!=null&&half.duration<=0&&<p>{t('f06.transition.nonpositive','A saved duration of zero or less uses automatic timing; it does not mean Instant. Editing this value is optional.')}</p>}
                {half.fps!=null&&half.fps!==timing.fps&&<p>{t('f06.transition.rateLimit','Playback uses a speed between 1 and 60 frames per second. The saved speed is outside that range and has not been changed.')}</p>}
                {timing.count > 0 && <button className="underline" onClick={() => onChange({fps:timing.fps,duration:undefined})}>{t('f06.transition.matchFrames', 'Set the duration to play every frame at the displayed speed')}</button>}
            </div>
            <AssetSelector label={t('sceneTransitions.sound', 'Sound effect (optional)')} assetType="audio" value={half.sfxId ?? null} onChange={id => onChange({ sfxId: id })} />
        </div>
    );
};


const SceneTransitionManager: React.FC<{
    project: VNProject;
    selectedId: VNID | null;
    onSelect: (id: VNID | null) => void;
    onPreview: () => void;
}> = ({ project, selectedId, onSelect, onPreview }) => {
    const { t } = useTranslation('ui');
    const { dispatch } = useProject();
    const transitions = Object.values(project.customTransitions || {}) as VNCustomTransition[];
    const selected = selectedId ? project.customTransitions?.[selectedId] : undefined;

    const add = () => {
        const id = genId();
        dispatch({ type: 'ADD_CUSTOM_TRANSITION', payload: { id, name: t('sceneTransitions.defaultName', 'Transition {{n}}', { n: transitions.length + 1 }) } });
        onSelect(id);
    };
    const update = (updates: Partial<VNCustomTransition>) => {
        if (selected) dispatch({ type: 'UPDATE_CUSTOM_TRANSITION', payload: { transitionId: selected.id, updates } });
    };

    return (
        <div className="p-4 space-y-3">
            <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white">{t('sceneTransitions.title', 'Scene Transitions')}</h3>
                <button onClick={add} className="text-xs px-2 py-1 rounded bg-sky-600 hover:bg-sky-500 text-white flex items-center gap-1">
                    <PlusIcon className="w-3 h-3" /> {t('sceneTransitions.new', 'New')}
                </button>
            </div>
            <div className="text-[10px] text-[var(--text-muted)] flex items-start gap-1.5">
                <span>{t('sceneTransitions.introShort', 'Your own scene-change animations, like a theatre curtain.')}</span>
                <HelpTip topic={t('sceneTransitions.introTopic', 'How scene transitions work')}><p>{t('sceneTransitions.intro','The closing animation covers the screen, the scene changes behind it, then the opening animation reveals the new scene. Choose one in a scene’s Scene Settings, or on a single Jump or choice.')}</p></HelpTip>
            </div>

            {transitions.length === 0 && (
                <p className="text-xs text-[var(--text-muted)] italic py-2">{t('sceneTransitions.empty', 'None yet. Click “New” to make one.')}</p>
            )}

            <div className="space-y-1">
                {transitions.map(tr => (
                    <div
                        key={tr.id}
                        onClick={() => onSelect(tr.id)}
                        className={`flex items-center gap-2 px-2 py-1.5 rounded cursor-pointer ${selectedId === tr.id ? 'bg-sky-500/20 border border-sky-500/40' : 'hover:bg-[var(--bg-secondary)] border border-transparent'}`}
                    >
                        <span className="flex-1 text-xs text-[var(--text-primary)] truncate">{tr.name}</span>
                        <button
                            onClick={e => { e.stopPropagation(); dispatch({ type: 'DELETE_CUSTOM_TRANSITION', payload: { transitionId: tr.id } }); if (selectedId === tr.id) onSelect(null); }}
                            className="text-red-400 hover:text-red-300 p-0.5"
                            title={t('sceneTransitions.delete', 'Delete transition')}
                        >
                            <TrashIcon className="w-3.5 h-3.5" />
                        </button>
                    </div>
                ))}
            </div>

            {selected && (
                <div className="pt-2 border-t border-[var(--border-subtle)] space-y-3">
                    <FormField label={t('sceneTransitions.name', 'Name')}>
                        <TextInput value={selected.name} onChange={e => update({ name: e.target.value })} />
                    </FormField>
                    <button
                        onClick={onPreview}
                        disabled={!transitionHalfHasContent(selected.close) && !transitionHalfHasContent(selected.open)}
                        className="w-full text-xs px-2 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-medium"
                    >
                        ▶ {t('sceneTransitions.preview', 'Preview on the canvas')}
                    </button>
                    <HalfEditor
                        project={project}
                        title={t('sceneTransitions.closing', 'Closing animation')}
                        hint={t('sceneTransitions.closingHint', 'Plays over the current scene. Its final image should cover the whole screen — that’s when the scene switches.')}
                        key={`${selected.id}-close`} half={selected.close || {}}
                        onChange={patch => update({ close: { ...(selected.close || {}), ...patch } })}
                    />
                    <HalfEditor
                        project={project}
                        title={t('sceneTransitions.opening', 'Opening animation')}
                        hint={t('sceneTransitions.openingHint', 'Plays over the new scene, revealing it. Its first image should cover the whole screen; its last should show the scene fully.')}
                        key={`${selected.id}-open`} half={selected.open || {}}
                        onChange={patch => update({ open: { ...(selected.open || {}), ...patch } })}
                    />
                    <label className="flex items-start gap-2 text-sm">
                        <input type="checkbox" checked={selected.soundOnAllUses === true} onChange={e => update({ soundOnAllUses: e.target.checked })} />
                        {t('f06.sound.allUses', 'Play sounds on the first scene and on screens too')}
                    </label>
                    <div className="text-sm text-[var(--text-muted)] flex items-start gap-1.5"><span>{t('f06.sound.compatibilityShort', 'Off: sounds play only when changing scenes.')}</span><HelpTip topic={t('f06.sound.allUses', 'Play sounds on the first scene and on screens too')}><p>{t('f06.sound.compatibility', 'On: the opening sound also plays when the game starts, and the matching sound plays when a screen opens or closes. Animation timing stays the same. Preview plays both sounds either way.')}</p></HelpTip></div>
                    <FormField label={t('sceneTransitions.hold', 'Pause while covered (seconds)')}>
                        <NumberField mode="optional" unit="s" min={0} max={10} step={0.1} value={selected.holdDuration} default={0}
                            onChange={holdDuration => update({ holdDuration })} />
                    </FormField>
                    <p className="text-sm">{t('f06.transition.previewTotal','Full scene-pair preview:')} {t('f06.transition.about','about')} {Number((transitionTimingDetails(selected.close).durationSeconds+(transitionHalfHasContent(selected.close)?Math.max(0,selected.holdDuration??0):0)+transitionTimingDetails(selected.open).durationSeconds).toPrecision(6))} {t('f06.transition.seconds','seconds')}.</p>
                    <div className="text-sm flex items-start gap-1.5"><span>{t('f06.transition.holdShort', 'Only used between scenes, while the screen is covered.')}</span><HelpTip topic={t('sceneTransitions.hold', 'Pause while covered (seconds)')}><p>{t('f06.transition.holdHelp', 'The game’s first scene plays only the opening half. Screens play their chosen half without this pause. A destination scene can choose a different opening.')}</p></HelpTip></div>
                    <FormField label={t('sceneTransitions.fit', 'How it fills the screen')}>
                        <Select value={selected.fit ?? 'stretch'} onChange={e => update({ fit: e.target.value as VNCustomTransition['fit'] })}>
                            <option value="stretch">{t('sceneTransitions.fitStretch', 'Stretch to fill')}</option>
                            <option value="cover">{t('sceneTransitions.fitCover', 'Fill (crop edges if needed)')}</option>
                            <option value="contain">{t('sceneTransitions.fitContain', 'Fit inside (may leave gaps)')}</option>
                        </Select>
                    </FormField>
                </div>
            )}
        </div>
    );
};

export default SceneTransitionManager;
