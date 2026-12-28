import { resolveFieldUrl } from '../../utils/assetStore';
import MovementEditor from './MovementEditor';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useProject } from '../../contexts/ProjectContext';
import type { VNProject } from '../../types/project';
import { UIActionType, type VNUIAction } from '../../types/shared';
import type { ControlVisual } from './types';
import { validControlVisual } from './model';
import { inventoryProjectReferences } from '../../utils/projectReferences';

function contains(root: unknown, value: object): boolean {
    if (root === value) return true;
    return !!root && typeof root === 'object' && Object.values(root).some(child => contains(child, value));
}
const input = 'w-full rounded border border-[var(--border-default)] bg-[var(--bg-primary)] p-1 text-sm';
export default function VisualActionFields({ action, project, onChange, ordered = false }: { action: VNUIAction; project: VNProject; onChange: (action: VNUIAction) => void; ordered?: boolean }) {
    const { t } = useTranslation('ui');
    const { dispatch } = useProject();
    const [draft, setDraft] = useState<ControlVisual | null>(null);
    const a = action as any, bg = action.type === UIActionType.ChangeBackground;
    const set = (patch: object) => onChange({ ...action, ...patch });
    const tr = (key: string) => t('visualActions.' + key);
    const field = (key: string, control: React.ReactNode) => <label className="block space-y-1"><span>{tr(key)}</span>{control}</label>;
    const select = (value: string, change: (s: string) => void, choices: [string, string][]) => <select className={input} value={value} onChange={e => change(e.target.value)}>{choices.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select>;
    const number = (value: number, change: (n: number) => void, min?: number, max?: number) => <input className={input} type="number" step="any" min={min} max={max} value={value} onChange={e => { const n = e.currentTarget.valueAsNumber; if (Number.isFinite(n)) change(Math.min(max ?? Infinity, Math.max(min ?? -Infinity, n))); }} />;
    const check = (key: string, value: boolean, change: (b: boolean) => void) => <label className="flex gap-2 items-center"><input type="checkbox" checked={value} onChange={e => change(e.target.checked)} />{tr(key)}</label>;
    const videoOnly = action.type === UIActionType.PlayVideo;
    const assets: [string, string][] = [['', tr('choose')], ...Object.values({ ...project.backgrounds, ...project.images, ...project.videos }).filter((v: any) => !videoOnly || !!project.videos[v.id] || v.videoUrl || v.isVideo).map(v => [v.id, v.name] as [string, string])];
    const fit: [string, string][] = ['contain', 'cover', 'fill'].map(v => [v, tr(v)]);
    const sourceScreen = React.useMemo(() => Object.values(project.uiScreens).find(s => contains(s, action)), [project.uiScreens, action]);
    const sourceScene = React.useMemo(() => Object.values(project.scenes).find(s => contains(s, action)), [project.scenes, action]);
    const titleOnly = sourceScreen?.id === project.ui.titleScreenId && !!sourceScreen;
    const targetScreen = a.destination === 'screen' ? project.uiScreens[a.screenId] : a.destination !== 'scene' ? sourceScreen : undefined;
    const targetScene = a.destination !== 'screen' && !targetScreen ? sourceScene : undefined;
    const layers = targetScreen ? (targetScreen.additionalBackgrounds ?? []).map((b: any, i) => b.name || tr('layer') + ' ' + (i + 1))
        : (targetScene?.commands ?? []).filter((c: any) => c.type === 'SetBackground' && (c.liveConditions || c.stack)).map((c: any) => c.name || project.backgrounds[c.backgroundId]?.name || tr('layer'));
    const selected = project.controlVisuals?.[a.visualId];
    const uses = draft ? inventoryProjectReferences(project).references.filter(r => r.target.category === 'controlVisuals' && r.target.id === draft.id).length : 0;
    const changeDraft = (patch: Partial<ControlVisual>) => setDraft(draft && { ...draft, ...patch });
    const ownerKind = draft?.owner.kind ?? 'project';
    const ownerField = ownerKind === 'scene' ? 'sceneId' : ownerKind === 'screen' ? 'screenId' : 'commonEventId';
    const owners = ownerKind === 'scene' ? project.scenes : ownerKind === 'screen' ? project.uiScreens : project.commonEvents;
    const make = () => setDraft({ id: crypto.randomUUID(), name: tr('picture'), kind: 'picture', owner: { kind: 'project' }, x: 50, y: 50, width: 40, height: 40, anchorX: .5, anchorY: .5, opacity: 1, layer: 2, objectFit: 'contain' });
    const definitionAsset = draft?.kind === 'movie' ? draft.videoId : draft?.imageId;
    const previewAsset: any = definitionAsset && (project.images[definitionAsset] || project.backgrounds[definitionAsset] || project.videos[definitionAsset]);
    const previewUrl = resolveFieldUrl(project.id, previewAsset?.videoUrl || previewAsset?.imageUrl);
    const bgAsset: any = project.images[a.backgroundId] || project.backgrounds[a.backgroundId] || project.videos[a.videoId];
    const backgroundVideo = !!a.videoId || !!bgAsset?.videoUrl || !!bgAsset?.isVideo;
    const saveDraft = () => { if (!draft || !validControlVisual(draft) || !definitionAsset) return;
        dispatch({ type: 'UPDATE_PROJECT', payload: { controlVisuals: { ...project.controlVisuals, [draft.id]: draft } } });
        set({ visualId: draft.id }); setDraft(null);
    };
    return <div className="space-y-2 rounded border border-sky-500/40 p-2 text-sm">
        {field('where', select(a.destination ?? 'owner', destination => set({ destination, screenId: undefined }), [['owner', tr('owner')], ...(!titleOnly || a.destination === 'scene' ? [['scene', tr('scene')] as [string, string]] : []), ['screen', tr('screen')]]))}
        {a.destination === 'screen' && field('screen', select(a.screenId ?? '', screenId => set({ screenId }), [['', tr('choose')], ...Object.values(project.uiScreens).map(s => [s.id, s.name] as [string, string])] ))}
        {bg ? <>
            {check('reset', !!a.reset, reset => set({ reset }))}
            {!a.reset && <>
                {field('media', select(a.videoId || a.backgroundId || '', id => set({ backgroundId: project.videos[id] ? undefined : id || undefined, videoId: project.videos[id] ? id : undefined, color: undefined }), assets))}
                {field('color', <input className={input} type="color" value={a.color || '#000000'} onChange={e => set({ color: e.target.value, backgroundId: undefined, videoId: undefined })} />)}
                {field('fit', select(a.objectFit ?? 'cover', objectFit => set({ objectFit }), fit))}
                {field('layer', number(a.layer ?? -1000, layer => set({ layer })))}
                {(bgAsset || a.color) && <div className="h-28 overflow-hidden rounded border border-slate-500" style={{ background: a.color || '#000' }}>
                    {bgAsset && (backgroundVideo ? <video controls muted src={resolveFieldUrl(project.id, bgAsset.videoUrl || bgAsset.imageUrl) || undefined} style={{ width:'100%',height:'100%',objectFit:a.objectFit ?? 'cover' }} /> : <img alt={bgAsset.name} src={resolveFieldUrl(project.id, bgAsset.imageUrl) || undefined} style={{ width:'100%',height:'100%',objectFit:a.objectFit ?? 'cover' }} />)}
                </div>}
                {check('replaceLayers', !!a.replaceLayers, replaceLayers => set({ replaceLayers }))}
                {a.replaceLayers && <p role="note">{tr('layersHint')} {layers.join(', ')}</p>}
                {check('resetCamera', !!a.resetCamera, resetCamera => set({ resetCamera }))}
                {backgroundVideo && <>{check('loop', a.loop ?? true, loop => set({ loop }))}
                {field('start', number(a.trimStart ?? bgAsset?.trimStart ?? 0, trimStart => set({ trimStart }), 0))}
                {field('end', number(a.trimEnd ?? bgAsset?.trimEnd ?? 0, trimEnd => set({ trimEnd }), 0))}</>}
            </>}
        </> : <>
            {field('picture', select(a.visualId ?? '', visualId => set({ visualId, targetCommandId: '' }), [['', tr('choose')], ...Object.values(project.controlVisuals ?? {}).filter(v => !videoOnly || v.kind === 'movie' || (project.images[v.imageId ?? ''] as any)?.videoUrl || (project.backgrounds[v.imageId ?? ''] as any)?.videoUrl).map(v => [v.id, v.name + ' · ' + (v.owner.kind === 'project' ? tr('project') : v.owner.kind === 'scene' ? project.scenes[v.owner.sceneId]?.name ?? tr('scene') : v.owner.kind === 'screen' ? project.uiScreens[v.owner.screenId]?.name ?? tr('screen') : project.commonEvents[v.owner.commonEventId]?.name ?? tr('event'))] as [string, string])]))}
            <div className="flex gap-2"><button type="button" className={input} onClick={make}>{tr('new')}</button><button type="button" className={input} disabled={!selected} onClick={() => setDraft(structuredClone(selected!))}>{tr('edit')}</button></div>
            {selected && <p>{tr('replaceHint')}</p>}
        </>}
        {field('transition', select(a.transition ?? 'instant', transition => set({ transition }), [['instant', tr('instant')], ['fade', tr('fade')]]))}
        {a.transition === 'fade' && field('duration', number(a.duration ?? .3, duration => set({ duration }), 0, 60))}
        <label className="flex gap-2 items-center"><input type="checkbox" checked={!!a.waitForTransition} disabled={!ordered} onChange={e => set({ waitForTransition: e.target.checked })} />{tr('wait')}</label>
        {!ordered && <p>{tr('orderHint')}</p>}
        {!bg && selected && !draft && (targetScreen || targetScene) && <MovementEditor owner={targetScreen ? {kind:'screen',id:targetScreen.id} : {kind:'scene',id:targetScene!.id}} target={{kind:'visual',visualId:selected.id}} />}
        {draft && <fieldset className="space-y-2 border border-sky-500 p-2"><legend>{tr('picture')}</legend>
            {uses > 0 && <p role="note">{t('visualActions.shared', { count: uses })}</p>}
            {field('name', <input className={input} value={draft.name} onChange={e => changeDraft({ name: e.target.value })} />)}
            {field('scope', select(ownerKind, kind => changeDraft({ owner: kind === 'project' ? { kind } : { kind, [kind === 'scene' ? 'sceneId' : kind === 'screen' ? 'screenId' : 'commonEventId']: '' } as ControlVisual['owner'] }), ['project','scene','screen','event'].map(v => [v, tr(v)])))}
            {ownerKind !== 'project' && field('scope', select((draft.owner as any)[ownerField] ?? '', id => changeDraft({ owner: { kind: ownerKind, [ownerField]: id } as ControlVisual['owner'] }), [['', tr('choose')], ...Object.values(owners ?? {}).map(v => [v.id, v.name] as [string, string])] ))}
            {field('media', select(definitionAsset ?? '', id => { const asset: any = project.images[id] || project.backgrounds[id] || project.videos[id]; const video = !!project.videos[id]; changeDraft({ kind: video ? 'movie' : 'picture', imageId: video ? undefined : id, videoId: video ? id : undefined, loop: !!asset?.loop }); }, assets))}
            <div className="grid grid-cols-2 gap-2">{(['x','y','width','height','layer','opacity','anchorX','anchorY'] as const).map(key => <React.Fragment key={key}>{field(key, number(draft[key] ?? (key === 'opacity' ? 1 : key.startsWith('anchor') ? .5 : 0), value => changeDraft({ [key]: value }), key === 'width' || key === 'height' ? .01 : key === 'opacity' || key.startsWith('anchor') ? 0 : undefined, key === 'opacity' || key.startsWith('anchor') ? 1 : undefined))}</React.Fragment>)}</div>
            {field('fit', select(draft.objectFit ?? 'contain', objectFit => changeDraft({ objectFit: objectFit as ControlVisual['objectFit'] }), fit))}
            {(draft.kind === 'movie' || previewAsset?.videoUrl || previewAsset?.isVideo) && <>{check('muted', !!draft.muted, muted => changeDraft({ muted }))}{check('loop', !!draft.loop, loop => changeDraft({ loop }))}
            {field('start', number(draft.trimStart ?? previewAsset?.trimStart ?? 0, trimStart => changeDraft({ trimStart }), 0))}
            {field('end', number(draft.trimEnd ?? previewAsset?.trimEnd ?? 0, trimEnd => changeDraft({ trimEnd }), 0))}</>}
            {previewUrl && <div aria-label={tr('picture')} className="relative overflow-hidden rounded border border-slate-500 bg-slate-900" style={{ aspectRatio: String((project.gameResolution?.width || 16) / (project.gameResolution?.height || 9)) }}>
                <div style={{ position: 'absolute', left: draft.x+'%', top: draft.y+'%', width: draft.width+'%', height: draft.height+'%', opacity: draft.opacity ?? 1, transform: 'translate('+(-100*(draft.anchorX ?? .5))+'%, '+(-100*(draft.anchorY ?? .5))+'%)' }}>
                    {(draft.kind === 'movie' || previewAsset?.videoUrl || previewAsset?.isVideo) ? <video controls muted src={previewUrl} style={{ width:'100%',height:'100%',objectFit:draft.objectFit ?? 'contain' }} /> : <img alt={draft.name} src={previewUrl} style={{ width:'100%',height:'100%',objectFit:draft.objectFit ?? 'contain' }} />}
                </div>
            </div>}
            <div className="flex flex-wrap gap-2"><button type="button" className={input} disabled={!validControlVisual(draft) || !definitionAsset} onClick={saveDraft}>{tr('save')}</button>
                <button type="button" className={input} onClick={() => setDraft(null)}>{tr('cancel')}</button>
                {project.controlVisuals?.[draft.id] && <button type="button" className={input} onClick={() => { const next = { ...project.controlVisuals }; delete next[draft.id]; dispatch({ type: 'UPDATE_PROJECT', payload: { controlVisuals: next } }); setDraft(null); }}>{tr('remove')}</button>}
                {project.controlVisuals?.[draft.id] && <button type="button" className={input} onClick={() => setDraft({ ...draft, id: crypto.randomUUID(), name: draft.name + ' ' + tr('copy') })}>{tr('copy')}</button>}
            </div>
        </fieldset>}
    </div>;
}
