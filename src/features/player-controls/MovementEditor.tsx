import React, { Suspense, lazy, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useProject } from '../../contexts/ProjectContext';
import type { MovementControl, PlayerControls, VisualTarget } from './types';
import { movementTargets, movementLocation, type ControlOwner } from './movementTargets';
import { movementKeys, directions } from './movementModel';
import { targetKey } from './model';
import { reservedKey } from './inputDispatcher';
import { displayControlKey, bindingWarnings } from './bindingDiagnostics';
import ConditionsEditor from '../../components/ui/ConditionsEditor';
import { useRememberedState } from '../../hooks/useRememberedState';
import { resolveFieldUrl } from '../../utils/assetStore';
import ActionOrderButtons from '../../components/ui/ActionOrderButtons';
import { wanderTimes, FOLLOW_DEFAULT_DISTANCE } from './movementReactions';
import { animationChoices, animationChoiceId, type AnimationChoice } from '../character/poseVersions';
import UIActionsListEditor from '../../components/ui/UIActionsListEditor';
const TryControls = lazy(() => import('./TryControls'));
const field = 'w-full rounded border border-[var(--border-default)] bg-[var(--bg-primary)] p-2 text-sm';
const button = 'rounded border border-[var(--border-default)] bg-[var(--bg-primary)] px-3 py-2 text-sm hover:bg-[var(--bg-hover)]';

export default function MovementEditor({ owner, target }: { owner: ControlOwner; target?: VisualTarget }) {
    const { project, dispatch } = useProject(), { t } = useTranslation('ui');
    const tr = (key: string, values?: Record<string, unknown>) => t('movement.' + key, values);
    const [selected, setSelected] = useRememberedState<string | null>(project.id,'controls.'+(owner.kind==='global'?'global':owner.kind+':'+owner.id)+'.movementSelection',v=>v??null);
    const [search, setSearch] = useState(''), [tryId, setTryId] = useState<string | null>(null), [capture, setCapture] = useState<string | null>(null);
    const controls = owner.kind === 'scene' ? project.scenes[owner.id!]?.playerControls : owner.kind === 'screen' ? project.uiScreens[owner.id!]?.playerControls : project.playerControls;
    const movements = controls?.movements ?? [], targets = movementTargets(project, owner);
    const label = (target: VisualTarget) => { const name = targets.find(r => targetKey(r.target) === targetKey(target))?.name ?? 'missingTarget'; return ['playerCharacter', 'missingTarget'].includes(name) ? tr(name) : name; };
    const save = (next: MovementControl[], separate = false) => {
        const value: PlayerControls = { ...controls, movements: next };
        const action: any = owner.kind === 'scene' ? { type: 'UPDATE_SCENE_CONFIG', payload: { sceneId: owner.id, updates: { playerControls: value } } }
            : owner.kind === 'screen' ? { type: 'UPDATE_UI_SCREEN', payload: { screenId: owner.id, updates: { playerControls: value } } } : { type: 'UPDATE_PROJECT', payload: { playerControls: value } };
        dispatch(separate ? { type: 'APPLY_PROJECT_TRANSACTION', payload: { label: tr('title'), actions: [action] } } : action);
    };
    const update = (m: MovementControl, patch: Partial<MovementControl>) => save(movements.map(v => v.id === m.id ? { ...v, ...patch } : v));
    const add = () => { const chosen = target ?? targets[0]?.target; if (!chosen) return; const id = crypto.randomUUID(); save([...movements, { id, target: chosen, preset: 'wasd', speed: 240, axes: 'both' }], true); setSelected(id); };
    const addWander = () => { const chosen = target ?? targets[0]?.target; if (!chosen) return; const id = crypto.randomUUID(); save([...movements, { id, target: chosen, preset: 'wasd', speed: 120, axes: 'horizontal', driver: 'wander' }], true); setSelected(id); };
    const addFollow = (driver: 'follow' | 'chase') => { const chosen = target ?? targets[0]?.target; if (!chosen) return; const id = crypto.randomUUID(); const other = targets.find(r => r.target.kind === 'character' && targetKey(r.target) !== targetKey(chosen))?.target;
        save([...movements, { id, target: chosen, preset: 'wasd', speed: 160, axes: 'horizontal', driver, ...(other ? { followTarget: other } : {}) }], true); setSelected(id); };
    const shown = movements.filter(m => (!target || targetKey(m.target) === targetKey(target)) && (!search || (m.name || label(m.target)).toLowerCase().includes(search.toLowerCase())));
    return <section className="space-y-3 p-3 border border-[var(--border-default)] rounded" aria-label={tr('title')}>
        <h3 className="font-semibold">{tr('title')}</h3>
        {!target && <input className={field} aria-label={tr('search')} placeholder={tr('search')} value={search} onChange={e => setSearch(e.target.value)} />}
        <div className="flex flex-wrap gap-2"><button type="button" className={button} disabled={!target && !targets.length} onClick={add}>{tr('add')}</button>
            <button type="button" className={button} disabled={!target && !targets.length} onClick={addWander}>{tr('addWander')}</button>
            <button type="button" className={button} disabled={!target && !targets.length} onClick={() => addFollow('follow')}>{tr('addFollow')}</button>
            <button type="button" className={button} disabled={!target && !targets.length} onClick={() => addFollow('chase')}>{tr('addChase')}</button></div>
        {!target && !targets.length && <p className="text-sm">{tr('noTargets')}</p>}
        {shown.map(m => { const row = targets.find(r => targetKey(r.target) === targetKey(m.target)); const image: any = row?.imageId && (project.images[row.imageId] || project.backgrounds[row.imageId]);
            return <div key={m.id} className="space-y-2 border border-[var(--border-default)] rounded p-2">
                <div className="flex items-center gap-2"><input type="checkbox" aria-label={t('playerControls.enabled')} checked={m.enabled !== false} onChange={e => update(m, { enabled: e.target.checked })} />
                    {image?.imageUrl && <img alt="" src={resolveFieldUrl(project.id, image.imageUrl) || image.imageUrl} className="w-8 h-8 object-contain" />}
                    <button type="button" className="flex-1 text-left" aria-expanded={selected === m.id || !!target} onClick={() => setSelected(selected === m.id ? null : m.id)}>{m.name || label(m.target)}</button>
                    {!target && <ActionOrderButtons<MovementControl> values={movements} index={movements.indexOf(m)} onChange={next => save(next, true)} />}
                </div>
                {(selected === m.id || target) && <>
                    <label className="block text-sm">{t('playerControls.name')}<input className={field} value={m.name ?? ''} placeholder={label(m.target)} onChange={e => update(m, { name: e.target.value })} /></label>
                    {!target && <label className="block text-sm">{tr('object')}<select className={field} value={targetKey(m.target)} onChange={e => { const row = targets.find(r => targetKey(r.target) === e.target.value); if (row) update(m, { target: row.target }); }}>
                        {!row && <option value={targetKey(m.target)}>{tr('missingTarget')}</option>}{targets.map(r => <option key={targetKey(r.target)} value={targetKey(r.target)}>{label(r.target)}</option>)}
                    </select></label>}
                    <label className="block text-sm">{tr('driver')}<select className={field} value={m.driver ?? 'keys'} onChange={e => { const v = e.target.value; update(m, v === 'wander' || v === 'follow' || v === 'chase' ? { driver: v, touch: undefined } : { driver: undefined }); }}>
                        <option value="keys">{tr('driverKeys')}</option><option value="wander">{tr('driverWander')}</option><option value="follow">{tr('driverFollow')}</option><option value="chase">{tr('driverChase')}</option></select></label>
                    {m.driver === 'wander' ? <WanderFields value={m} onChange={wander => update(m, { wander })} />
                    : m.driver === 'follow' || m.driver === 'chase' ? <FollowFields value={m} onChange={patch => update(m, patch)} targets={targets.filter(r => r.target.kind === 'character' && targetKey(r.target) !== targetKey(m.target))} label={label} /> : <>
                    <label className="block text-sm">{tr('keys')}<select className={field} value={m.preset} onChange={e => update(m, { preset: e.target.value as MovementControl['preset'], ...(e.target.value === 'custom' ? { keys: movementKeys(m) } : {}) })}>{['wasd', 'arrows', 'custom'].map(v => <option key={v} value={v}>{tr(v)}</option>)}</select></label>
                    <p className="text-xs">{tr('physicalHint')}</p>
                    {m.preset === 'custom' && directions.map(d => <div className="flex gap-2 items-center" key={d}><span>{tr(d)}</span>
                        <select className={field} aria-label={tr(d) + ' ' + t('playerControls.keyMode')} value={m.keys?.[d]?.mode ?? 'code'} onChange={e => update(m, { keys: { ...m.keys, [d]: { mode: e.target.value as 'key' | 'code', value: '' } } })}><option value="code">{t('playerControls.physical')}</option><option value="key">{t('playerControls.typed')}</option></select>
                        <button className={button} type="button" onClick={() => setCapture(m.id + d)} onBlur={() => setCapture(null)} onKeyDown={e => {
                            if (capture !== m.id + d) return; if (e.key === 'Tab') { setCapture(null); return; } e.preventDefault(); e.stopPropagation();
                            if (e.key === 'Escape') { setCapture(null); return; } if (e.nativeEvent.isComposing || e.repeat || e.ctrlKey || e.metaKey || e.altKey || reservedKey(e.key)) return;
                            const mode = m.keys?.[d]?.mode ?? 'code'; update(m, { keys: { ...m.keys, [d]: { mode, value: mode === 'code' ? e.code : e.key } } }); setCapture(null);
                        }}>{capture === m.id + d ? t('playerControls.pressKey') : displayControlKey(m.keys?.[d] ?? { value: '', mode: 'code' }, t('playerControls.space')) || t('playerControls.setKey')}</button>
                    </div>)}
                    </>}
                    <label className="block text-sm">{tr('speed')}<input className={field} type="number" min={0} max={10000} step={10} value={m.speed} onChange={e => { if (e.target.value !== '') update(m, { speed: Math.max(0, Math.min(10000, Number(e.target.value) || 0)) }); }} /></label>
                    <label className="block text-sm">{tr('axes')}<select className={field} value={m.axes} onChange={e => update(m, { axes: e.target.value as MovementControl['axes'] })}>{['both', 'horizontal', 'vertical'].map(v => <option key={v} value={v}>{tr(v)}</option>)}</select></label>
                    <MoveLookFields value={m} onChange={patch => update(m, patch)} />
                    {!m.driver && <label className="flex gap-2 text-sm"><input type="checkbox" checked={!!m.touch} onChange={e => update(m, { touch: e.target.checked })} />{tr('touch')}</label>}
                    {!m.driver && <RunFields value={m} onChange={patch => update(m, patch)} />}
                    <details><summary>{tr('area')}</summary><label className="flex gap-2 text-sm"><input type="checkbox" checked={!!m.bounds} onChange={e => update(m, { bounds: e.target.checked ? { x: 0, y: 0, width: 100, height: 100 } : undefined })} />{tr('customArea')}</label>
                        {m.bounds ? <><BoundsEditor value={m.bounds} onChange={bounds => update(m, { bounds })} /><div className="grid grid-cols-2 gap-2">{(['x', 'y', 'width', 'height'] as const).map(k => <label key={k}>{tr(k)} %<input className={field} type="number" min={0} max={100} value={m.bounds![k]} onChange={e => { const b = { ...m.bounds!, [k]: Math.max(k === 'width' || k === 'height' ? 1 : 0, Math.min(k === 'x' || k === 'y' ? 99 : 100, Number(e.target.value))) }; b.width = Math.min(b.width, 100 - b.x); b.height = Math.min(b.height, 100 - b.y); update(m, { bounds: b }); }} /></label>)}</div></> : <p className="text-xs">{tr('visibleArea')}</p>}
                        <p className="text-xs">{tr('oversized')}</p>
                    </details>
                    <PoseFields value={m} onChange={patch => update(m, patch)} />
                    <ConditionsEditor project={project} conditions={m.conditions} onChange={conditions => update(m, { conditions })} collapsible />
                    {m.target.kind === 'command' && <p className="text-xs">{tr('latest')}</p>}
                    <p className="text-xs">{tr('takeover')}</p>
                    {[...new Set(Object.values(movementKeys(m)).flatMap(key => bindingWarnings(project, owner.kind + ':' + owner.id, { id: m.id, name: '', key, trigger: 'press', actions: [] }, controls).map(w => w.key)))].map(key => <p role="status" className="text-xs text-amber-300" key={key}>{key === 'conflict' ? tr('conflict') : t('playerControls.' + key)}</p>)}
                    {movements.some(other => other.id !== m.id && other.enabled !== false && Object.values(movementKeys(other)).some(k => Object.values(movementKeys(m)).some(key => key.mode === k.mode && key.value === k.value))) && <p role="status" className="text-xs text-amber-300">{tr('conflict')}</p>}
                    <div className="flex flex-wrap gap-2"><button className={button} type="button" onClick={() => setTryId(m.id)}>{tr('try')}</button>
                        {!target && row && movementLocation(project,row) && <button className={button} type="button" onClick={() => window.dispatchEvent(new CustomEvent('flourish:reference-location', { detail: movementLocation(project,row) }))}>{t('referenceUx.showEditor')}</button>}
                        <button className={button} type="button" onClick={() => { const copy = { ...structuredClone(m), id: crypto.randomUUID(), name: t('playerControls.copyName', { name: m.name || label(m.target) }) }; save([...movements, copy], true); setSelected(copy.id); }}>{t('playerControls.duplicate')}</button>
                        <button className={button} type="button" onClick={() => save(movements.filter(v => v.id !== m.id), true)}>{t('playerControls.remove')}</button></div>
                </>}
            </div>;
        })}
        {tryId && <Suspense fallback={null}><TryControls owner={owner} movementId={tryId} onClose={() => setTryId(null)} /></Suspense>}
    </section>;
}

function PoseFields({ value, onChange }: { value: MovementControl; onChange: (patch: Partial<MovementControl>) => void }) {
    const { project } = useProject(), { t } = useTranslation('ui'), tr = (key: string) => t('movement.' + key);
    const target = value.target;
    const character = target.kind === 'character' && target.characterSource !== 'player' ? project.characters[target.characterId] : undefined;
    const poses = Object.values(character?.poses ?? {}) as Array<{ id: string; name: string }>;
    if (!character || !poses.length) return null;
    const rows = [{ id: 'default', name: tr('poseDefault') }, ...poses];
    const still = new Set((value.stillPoseIds ?? []).filter(id => rows.some(r => r.id === id)));
    const toggle = (id: string, moves: boolean) => {
        const next = new Set(still);
        if (moves) next.delete(id); else next.add(id);
        onChange({ stillPoseIds: next.size ? [...next] : undefined });
    };
    return <fieldset className="space-y-1" data-testid="movement-poses">
        <legend className="text-sm">{tr('posesTitle')}</legend>
        <div className="flex flex-wrap gap-x-3 gap-y-1">{rows.map(r => <label key={r.id} className="flex items-center gap-1.5 text-sm">
            <input type="checkbox" checked={!still.has(r.id)} onChange={e => toggle(r.id, e.target.checked)} />{r.name}</label>)}</div>
        {still.size === rows.length ? <p role="status" className="text-xs text-amber-400">{tr('posesNone')}</p> : <p className="text-xs">{tr('posesHint')}</p>}
    </fieldset>;
}

function FollowFields({ value, onChange, targets, label }: { value: MovementControl; onChange: (patch: Partial<MovementControl>) => void; targets: Array<{ target: VisualTarget }>; label: (t: VisualTarget) => string }) {
    const { project } = useProject(), { t } = useTranslation('ui'), tr = (key: string) => t('movement.' + key);
    const chosen = value.followTarget && targets.find(r => targetKey(r.target) === targetKey(value.followTarget!));
    return <div className="space-y-2" data-testid="movement-follow">
        <label className="block text-sm">{value.driver === 'chase' ? tr('chaseWho') : tr('followWho')}
            <select className={field} value={value.followTarget ? targetKey(value.followTarget) : ''} onChange={e => { const row = targets.find(r => targetKey(r.target) === e.target.value); onChange({ followTarget: row?.target }); }}>
                <option value="">{tr('followPick')}</option>
                {value.followTarget && !chosen && <option value={targetKey(value.followTarget)}>{tr('missingTarget')}</option>}
                {targets.map(r => <option key={targetKey(r.target)} value={targetKey(r.target)}>{label(r.target)}</option>)}
            </select></label>
        {!targets.length && <p className="text-xs text-amber-400">{tr('followNoOthers')}</p>}
        {value.driver === 'follow' ? <>
            <label className="block text-sm">{tr('followDistance')}
                <input className={field} type="number" min={0} max={100} step={1} value={value.followDistance ?? FOLLOW_DEFAULT_DISTANCE} onChange={e => { if (e.target.value === '') return; onChange({ followDistance: Math.max(0, Math.min(100, Number(e.target.value) || 0)) }); }} /></label>
            <p className="text-xs">{tr('followHint')}</p>
        </> : <>
            <p className="text-xs">{tr('chaseHint')}</p>
            <UIActionsListEditor project={project} actions={value.catchActions ?? []} orderedParent label={tr('catchActions')} onChange={acts => onChange({ catchActions: acts.length ? acts : undefined })} />
        </>}
    </div>;
}

function WanderFields({ value, onChange }: { value: MovementControl; onChange: (wander: NonNullable<MovementControl['wander']>) => void }) {
    const { t } = useTranslation('ui'), tr = (key: string) => t('movement.' + key), times = wanderTimes(value);
    const num = (k: 'walkMin' | 'walkMax' | 'restMin' | 'restMax', label: string) => <label className="block text-xs">{label}
        <input className={field} type="number" min={0.1} max={600} step={0.5} value={value.wander?.[k] ?? times[k]} onChange={e => { if (e.target.value === '') return; onChange({ ...value.wander, [k]: Math.max(0.1, Math.min(600, Number(e.target.value) || 0.1)) }); }} /></label>;
    return <div className="space-y-2" data-testid="movement-wander">
        <p className="text-xs">{tr('wanderHint')}</p>
        <div className="text-sm">{tr('walkFor')}<div className="grid grid-cols-2 gap-2">{num('walkMin', tr('shortest'))}{num('walkMax', tr('longest'))}</div></div>
        <div className="text-sm">{tr('restFor')}<div className="grid grid-cols-2 gap-2">{num('restMin', tr('shortest'))}{num('restMax', tr('longest'))}</div></div>
    </div>;
}

function MoveLookFields({ value, onChange }: { value: MovementControl; onChange: (patch: Partial<MovementControl>) => void }) {
    const { project } = useProject(), { t } = useTranslation('ui'), tr = (key: string) => t('movement.' + key);
    const target = value.target;
    const preview = target.kind === 'element' ? project.uiScreens[target.screenId]?.elements[target.elementId] as any : undefined;
    const isPreview = preview?.type === 'CharacterPreview', playerPreview = isPreview && preview.characterSource === 'player';
    const character = target.kind === 'character' && target.characterSource !== 'player' ? project.characters[target.characterId]
        : isPreview && !playerPreview ? project.characters[preview.characterId] : undefined;
    const animations = animationChoices(character), perPose = animations.some(a => a.ids.length > 1);
    const picker = (key: 'walkAnimationId' | 'stopAnimationId', label: string) => <label className="block text-sm">{label}
        <select className={field} value={animationChoiceId(animations, value[key]) ?? value[key] ?? ''} onChange={e => onChange({ [key]: e.target.value || undefined })}>
            <option value="">{tr('noAnim')}</option>
            {value[key] && !character?.animations?.[value[key]!] && <option value={value[key]}>{tr('missingAnim')}</option>}
            {animations.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select></label>;
    return <details data-testid="movement-look" open={!!(value.walkAnimationId || value.stopAnimationId || value.facing || value.altAnimations?.length)}><summary className="text-sm">{tr('whileMoving')}</summary><div className="space-y-2 mt-2">
        {character ? <>{picker('walkAnimationId', tr('walkAnim'))}{picker('stopAnimationId', tr('stopAnim'))}
            {perPose && <p className="text-xs" data-testid="movement-per-pose">{tr('animPerPose')}</p>}<p className="text-xs">{tr('animHint')}</p></>
            : target.kind === 'character' || playerPreview ? <p className="text-xs">{tr('playerAnimNote')}</p> : null}
        {character && target.kind === 'character' && <OtherWalkStand value={value} onChange={onChange} animations={animations} project={project} tr={tr} />}
        <label className="block text-sm">{tr('facing')}<select className={field} value={value.facing ?? ''} onChange={e => onChange({ facing: (e.target.value || undefined) as MovementControl['facing'] })}>
            <option value="">{tr('facingOff')}</option><option value="right">{tr('facingRight')}</option><option value="left">{tr('facingLeft')}</option></select></label>
        <p className="text-xs">{tr('facingHint')}</p>
    </div></details>;
}

function OtherWalkStand({ value, onChange, animations, project, tr }: { value: MovementControl; onChange: (patch: Partial<MovementControl>) => void; animations: AnimationChoice[]; project: any; tr: (key: string) => string }) {
    const rows = value.altAnimations ?? [];
    const set = (next: typeof rows) => onChange({ altAnimations: next.length ? next : undefined });
    const patchRow = (id: string, p: Partial<(typeof rows)[number]>) => set(rows.map(r => r.id === id ? { ...r, ...p } : r));
    const pick = (row: (typeof rows)[number], key: 'walkAnimationId' | 'stopAnimationId', label: string) => <label className="block text-sm">{label}
        <select className={field} value={animationChoiceId(animations, row[key]) ?? row[key] ?? ''} onChange={e => patchRow(row.id, { [key]: e.target.value || undefined })}>
            <option value="">{tr('altKeep')}</option>
            {animations.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select></label>;
    return <div className="space-y-2" data-testid="movement-other-walk">
        {rows.map((row, i) => <div key={row.id} className="border border-[var(--border-default)] rounded p-2 space-y-1.5">
            <div className="flex items-center justify-between text-sm"><span>{tr('altTitle')} {i + 1}</span>
                <button type="button" className="text-xs text-red-400" onClick={() => set(rows.filter(r => r.id !== row.id))}>{tr('altRemove')}</button></div>
            <ConditionsEditor project={project} conditions={row.conditions} onChange={conditions => patchRow(row.id, { conditions: conditions?.length ? conditions : undefined })} />
            {!row.conditions?.length && <p className="text-xs text-amber-400">{tr('altNeedsCondition')}</p>}
            {pick(row, 'walkAnimationId', tr('walkAnim'))}{pick(row, 'stopAnimationId', tr('stopAnim'))}
            <label className="block text-sm">{tr('altSpeed')}<input className={field} type="number" min={0} max={1000} step={10} aria-label={tr('altSpeed')} placeholder="100" value={row.speed ?? ''}
                onChange={e => { const n = Number(e.target.value); patchRow(row.id, { speed: e.target.value !== '' && Number.isFinite(n) && n !== 100 ? Math.max(0, Math.min(1000, n)) : undefined }); }} /></label>
            <p className="text-xs">{tr('altSpeedHint')}</p>
        </div>)}
        <button type="button" className={button} onClick={() => set([...rows, { id: crypto.randomUUID() }])}>{tr('altAdd')}</button>
        <p className="text-xs">{tr('altHint')}</p>
    </div>;
}

function BoundsEditor({ value, onChange }: { value: NonNullable<MovementControl['bounds']>; onChange: (value: NonNullable<MovementControl['bounds']>) => void }) {
    const { t } = useTranslation('ui'), start = React.useRef<{ x: number; y: number } | null>(null);
    const {project}=useProject(), ratio=(project.gameResolution?.height || 1080)/(project.gameResolution?.width || 1920);
    const point = (e: React.PointerEvent<SVGSVGElement>) => { const r = e.currentTarget.getBoundingClientRect(); return { x: Math.max(0, Math.min(100, (e.clientX - r.left) / r.width * 100)), y: Math.max(0, Math.min(100, (e.clientY - r.top) / r.height * 100)) }; };
    return <svg aria-label={t('movement.drawArea')} viewBox={`0 0 100 ${100*ratio}`} className="w-full bg-slate-800 border border-white/60 my-2" style={{ touchAction: 'none' }} onPointerDown={e => { start.current = point(e); e.currentTarget.setPointerCapture(e.pointerId); }} onPointerUp={e => { const a = start.current; if (!a) return; const b = point(e); start.current = null; if (Math.abs(a.x - b.x) < 1 || Math.abs(a.y - b.y) < 1) return; onChange({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), width: Math.abs(a.x - b.x), height: Math.abs(a.y - b.y) }); }} onPointerCancel={() => { start.current = null; }}>
        <rect x={value.x} y={value.y * ratio} width={value.width} height={value.height * ratio} fill="#38bdf833" stroke="#38bdf8" strokeWidth={1} /><text x={50} y={50*ratio} textAnchor="middle" fill="white" fontSize={4}>{t('movement.drawArea')}</text>
    </svg>;
}

function RunFields({ value, onChange }: { value: MovementControl; onChange: (patch: Partial<MovementControl>) => void }) {
    const { t } = useTranslation('ui'), tr = (key: string) => t('movement.' + key);
    const [capturing, setCapturing] = React.useState(false);
    return <div className="space-y-1.5" data-testid="movement-run">
        <label className="flex gap-2 text-sm"><input type="checkbox" checked={!!value.runKey} onChange={e => onChange(e.target.checked ? { runKey: { value: 'Shift', mode: 'key' } } : { runKey: undefined, runSpeed: undefined })} />{tr('run')}</label>
        {value.runKey && <>
            <div className="flex gap-2 items-center text-sm"><span>{tr('runKey')}</span>
                <button className={button} type="button" aria-label={tr('runKey')} onClick={() => setCapturing(true)} onBlur={() => setCapturing(false)} onKeyDown={e => {
                    if (!capturing) return; if (e.key === 'Tab') { setCapturing(false); return; } e.preventDefault(); e.stopPropagation();
                    if (e.key === 'Escape') { setCapturing(false); return; }
                    if (e.nativeEvent.isComposing || e.repeat || /^(Control|Meta|Alt|AltGraph|CapsLock|Dead|Process|Unidentified|F\d+)$/.test(e.key)) return;
                    onChange({ runKey: e.key === 'Shift' ? { value: 'Shift', mode: 'key' } : { value: e.code || e.key, mode: e.code ? 'code' : 'key' } }); setCapturing(false);
                }}>{capturing ? t('playerControls.pressKey') : displayControlKey(value.runKey, t('playerControls.space'))}</button></div>
            <label className="block text-sm">{tr('runSpeed')}<input className={field} type="number" min={10} max={1000} step={10} aria-label={tr('runSpeed')} value={value.runSpeed ?? 200}
                onChange={e => { const n = Number(e.target.value); if (e.target.value !== '' && Number.isFinite(n)) onChange({ runSpeed: n === 200 ? undefined : Math.max(10, Math.min(1000, n)) }); }} /></label>
            <p className="text-xs">{tr('runHint')}</p>
        </>}
    </div>;
}
