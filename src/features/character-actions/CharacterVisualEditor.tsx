import React, { useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { VNProject } from '../../types/project';
import type { CharacterShowContent, CharacterClickArea } from './contracts';
import { prepareCharacterShow } from './preparation';
import { characterAreaBox, characterCustomPosition } from './geometry';
import { EffectDialog } from '../dialogue-effects/TextEffectEditor';
import CharacterComposite from '../../components/ui/CharacterComposite';
import { PositionInputs } from '../../components/inspector/fields';
import { NumberField } from '../../components/ui/NumberField';
import { PolygonShapeSVG, PolygonTraceOverlay, PolygonVertexEditor, DEFAULT_POLY_POINTS } from '../../components/interactive-elements/HotSpotDrawTools';
import { resolveFieldUrl } from '../../utils/assetStore';
import { characterEncounterIssue } from './validation';
import { CharacterAreaOutline } from './CharacterAreaOutline';
export { CharacterAreaOutline } from './CharacterAreaOutline';

export const characterButton = 'rounded border border-[var(--border-default)] bg-[var(--bg-tertiary)] px-3 py-2 text-sm text-[var(--text-primary)] disabled:opacity-50';
export const characterInput = 'w-full rounded border border-[var(--border-default)] bg-[var(--bg-primary)] px-2 py-2 text-sm';
const variables = (p: VNProject) => Object.fromEntries(Object.values(p.variables).map(v => [v.id, v.defaultValue]));
const drawn = (n: number) => Math.round(n * 100) / 100;
export function CharacterArt({ project, content }: { project: VNProject; content: CharacterShowContent }) {
    const { t } = useTranslation('ui');
    const prepared = prepareCharacterShow(project, { ...content, encounter: undefined }, variables(project), undefined, { previewFallback: true });
    if (!prepared.ok) return <p className="p-2 text-sm">{t('characterAction.chooseCharacter')}</p>;
    return <CharacterComposite character={project.characters[prepared.characterId]} poseId={prepared.look.poseId}
        selection={id => prepared.look.layerSelections[id]} bottom resolveUrl={url => resolveFieldUrl(project.id, url) || url} />;
}
export function CharacterPlacementEditor({ project, content, onApply, onClose }: {
    project: VNProject; content: CharacterShowContent; onApply: (patch: Partial<CharacterShowContent>) => void; onClose: () => void;
}) {
    const { t } = useTranslation('ui'), [position, setPosition] = useState(content.transition === 'slide' ? content.endPosition ?? content.position : content.position);
    const stage = { width: project.gameResolution?.width || 1920, height: project.gameResolution?.height || 1080 };
    const ref = useRef<HTMLDivElement>(null), drag = useRef<{ x: number; y: number; origin: { x: number; y: number }; before: typeof position; id: number } | undefined>(undefined);
    const custom = characterCustomPosition(position, stage), width = .9 * stage.height * .75 / stage.width * 100;
    const up = () => { drag.current = undefined; };
    return <EffectDialog title={t('characterAction.place')} preview onClose={onClose} footer={<>
        <button className={characterButton} onClick={onClose}>{t('textEffects.cancel')}</button>
        <button className={characterButton} onClick={() => { onApply(content.transition === 'slide' ? { endPosition: position } : { position }); onClose(); }}>{t('textEffects.apply')}</button></>}>
        <p className="text-sm">{t('characterAction.dragHint')}</p>
        <div ref={ref} data-character-placement-stage className="relative w-full overflow-hidden rounded border border-slate-500 bg-slate-950"
            style={{ aspectRatio: `${stage.width}/${stage.height}`, touchAction: 'none' }} onPointerMove={e => {
                const d = drag.current, rect = ref.current?.getBoundingClientRect(); if (!d || !rect?.width || e.pointerId !== d.id) return;
                setPosition({ x: drawn(d.origin.x + (e.clientX - d.x) / rect.width * 100), y: drawn(d.origin.y + (e.clientY - d.y) / rect.height * 100) });
            }} onPointerUp={up} onPointerCancel={() => { if (drag.current) setPosition(drag.current.before); up(); }}>
            <div data-character-placement-sprite role="button" tabIndex={0} aria-label={t('characterAction.moveCharacter')}
                onKeyDown={e => { const delta = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!delta) return; e.preventDefault(); setPosition({ x: custom.x + delta[0], y: custom.y + delta[1] }); }}
                onPointerDown={e => { if (e.button !== 0) return; e.preventDefault(); drag.current = { x: e.clientX, y: e.clientY, origin: custom, before: position, id: e.pointerId }; ref.current?.setPointerCapture(e.pointerId); }}
                style={{ position: 'absolute', left: custom.x + '%', top: custom.y + '%', width: width + '%', height: '90%', cursor: 'move', outline: '1px dashed #fff',
                    transformOrigin: 'center bottom', transform: `rotate(${content.rotation ?? 0}deg) scale(${(content.scale ?? 1) * (content.inverted ? -1 : 1)},${(content.scale ?? 1) * (content.flipY ? -1 : 1)})` }}>
                <CharacterArt project={project} content={content} /><CharacterAreaOutline area={content.encounter?.interaction?.area} contentBox={content.contentBox} />
            </div>
        </div>
        <PositionInputs label={t('properties:shared.position')} position={position} customPosition={custom} onChange={setPosition} />
        <p className="text-sm text-[var(--text-secondary)]">{t('characterAction.previewHint')}</p>
    </EffectDialog>;
}
export function CharacterAreaEditor({ project, content, onApply, onClose }: { project: VNProject; content: CharacterShowContent;
    onApply: (area: CharacterClickArea | undefined) => void; onClose: () => void }) {
    const { t } = useTranslation('ui'), [area, setArea] = useState<CharacterClickArea | undefined>(() => structuredClone(content.encounter?.interaction?.area));
    const [trace, setTrace] = useState(false), ref = useRef<HTMLDivElement>(null), [size, setSize] = useState({ width: 300, height: 400 });
    const drag = useRef<{ x: number; y: number; id: number; before: CharacterClickArea | undefined } | undefined>(undefined);
    useLayoutEffect(() => { const el = ref.current; if (!el) return; const resize = () => setSize({ width: el.clientWidth, height: el.clientHeight }); resize();
        const observer = new ResizeObserver(resize); observer.observe(el); return () => observer.disconnect(); }, []);
    const box = characterAreaBox(area, content.contentBox), invalid = characterEncounterIssue({ version: 1, interaction: { actions: [], area } });
    const point = (e: React.PointerEvent) => { const r = ref.current!.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * 100, y: (e.clientY - r.top) / r.height * 100 }; };
    const patch = (value: object) => setArea({ ...box, ...value } as CharacterClickArea);
    return <EffectDialog title={t('characterAction.editArea')} preview onClose={onClose} footer={<>
        <button className={characterButton} onClick={onClose}>{t('textEffects.cancel')}</button>
        <button className={characterButton} disabled={!!invalid || trace} onClick={() => { onApply(area); onClose(); }}>{t('textEffects.apply')}</button></>}>
        <label className="block text-sm">{t('characterAction.area')}<select className={characterInput} value={area?.shape ?? 'bounds'} onChange={e => {
            setTrace(false); if (e.target.value === 'bounds') setArea(undefined);
            else setArea({ ...box, shape: e.target.value, ...(e.target.value === 'poly' ? { points: [...DEFAULT_POLY_POINTS] } : {}) } as CharacterClickArea);
        }}><option value="bounds">{t('characterAction.bounds')}</option><option value="rect">{t('characterAction.rectangle')}</option><option value="circle">{t('characterAction.circle')}</option><option value="poly">{t('characterAction.polygon')}</option></select></label>
        <p className="text-sm">{t('characterAction.areaHint')}</p>
        <div ref={ref} data-character-area-stage className="relative mx-auto overflow-hidden rounded border border-slate-500 bg-slate-950"
            style={{ width: 'min(100%, 330px)', aspectRatio: '3/4', touchAction: 'none' }}
            onPointerDown={e => { if (trace || !area || !['rect', 'circle'].includes(area.shape) || e.button !== 0) return;
                e.preventDefault(); const p = point(e); drag.current = { ...p, id: e.pointerId, before: area }; e.currentTarget.setPointerCapture(e.pointerId); }}
            onPointerMove={e => { const d = drag.current; if (!d || d.id !== e.pointerId) return; const p = point(e);
                setArea({ shape: d.before!.shape as 'rect' | 'circle', x: drawn(Math.min(d.x, p.x)), y: drawn(Math.min(d.y, p.y)), width: drawn(Math.max(.1, Math.abs(p.x - d.x))), height: drawn(Math.max(.1, Math.abs(p.y - d.y))) }); }}
            onPointerUp={() => { drag.current = undefined; }} onPointerCancel={() => { if (drag.current) setArea(drag.current.before); drag.current = undefined; }}>
            <CharacterArt project={project} content={content} />
            {area?.shape === 'poly' && !trace ? <div style={{ position: 'absolute', left: box.x + '%', top: box.y + '%', width: box.width + '%', height: box.height + '%', zIndex: 100 }}>
                <PolygonVertexEditor points={area.points} parentSize={{ width: size.width * box.width / 100, height: size.height * box.height / 100 }} selected onCommit={points => patch({ points })} />
            </div> : <CharacterAreaOutline area={area} contentBox={content.contentBox} />}
            {trace && <PolygonTraceOverlay getStageRect={() => ref.current?.getBoundingClientRect() ?? null} onCancel={() => setTrace(false)}
                onCommit={result => { setArea({ shape: 'poly', x: drawn(result.x), y: drawn(result.y), width: drawn(result.width), height: drawn(result.height), points: result.points.map(drawn) }); setTrace(false); }} />}
        </div>
        <div className="flex flex-wrap gap-2"><button className={characterButton} onClick={() => { setArea(undefined); setTrace(false); }}>{t('characterAction.resetBounds')}</button>
            <button className={characterButton} onClick={() => setTrace(true)}>{t('characterAction.draw')}</button></div>
        {area && area.shape !== 'bounds' && <div className="grid grid-cols-2 gap-2">{(['x', 'y', 'width', 'height'] as const).map(key =>
            <NumberField key={key} label={t('characterAction.' + key)} mode="required" unit="pct" value={area[key]} min={key === 'width' || key === 'height' ? .1 : undefined} step={.1} onChange={n => { if (n !== undefined) patch({ [key]: n }); }} />)}</div>}
        {invalid && <p role="alert">{t('characterAction.invalid')}</p>}
    </EffectDialog>;
}
