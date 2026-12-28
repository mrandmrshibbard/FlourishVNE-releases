import { useEffect, useRef, useState, type DragEvent, type HTMLAttributes, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { useProject } from '../../contexts/ProjectContext';
import type { VNProject } from '../../types/project';
import { moveSceneSelection, type SceneDrop } from '../../features/scene/sceneMove';
import type { SceneListSelection } from '../../features/scene/sceneClipboard';
import type { SceneListRow } from './useSceneListTools';

type Drag = { projectId: string; selection: SceneListSelection };
type Over = { drop: SceneDrop; rowKey: string; name: string; section: boolean };
export type SceneDragProps = HTMLAttributes<HTMLDivElement> & { 'data-scene-drop'?: string; 'data-scene-moving'?: boolean };
const marker = (position?: string) => position === 'inside' ? { outline: '3px solid #38bdf8', outlineOffset: -2 }
    : position ? { boxShadow: `inset 0 ${position === 'before' ? 3 : -3}px 0 #38bdf8` } : {};

export function useSceneListDrag(project: VNProject, owner: RefObject<HTMLDivElement>,
    select: (row: SceneListRow) => SceneListSelection, revealAct: (id: string) => void) {
    const { dispatch } = useProject(), { t } = useTranslation('scenes');
    const [drag, setDrag] = useState<Drag | null>(null), [over, setOver] = useState<Over | null>(null);
    const current = useRef<Drag | null>(null), scroll = useRef(0), frame = useRef(0);
    const stopScroll = () => { scroll.current = 0; cancelAnimationFrame(frame.current); frame.current = 0; };
    const clear = () => { current.current = null; setDrag(null); setOver(null); stopScroll(); };
    useEffect(() => { clear(); }, [project.id]);
    useEffect(() => {
        const escape = (e: KeyboardEvent) => { if (e.key === 'Escape' && current.current) { e.stopPropagation(); clear(); } };
        document.addEventListener('dragend', clear); document.addEventListener('drop', clear);
        window.addEventListener('blur', clear); window.addEventListener('keydown', escape, true);
        return () => { document.removeEventListener('dragend', clear); document.removeEventListener('drop', clear); window.removeEventListener('blur', clear); window.removeEventListener('keydown', escape, true); stopScroll(); };
    }, []);
    const movedIds = new Set(Object.values(project.scenes).filter(s => drag?.selection.sceneIds.includes(s.id) || drag?.selection.actIds.includes(s.actId!)).map(s => s.id));
    const destination = (event: DragEvent, row?: SceneListRow): Over => {
        if (!row) return { rowKey: 'end', drop: { target: null, position: 'end' }, name: '', section: false };
        let target = row.target, rowKey = row.rowKey;
        if (target.kind === 'scene' && current.current?.selection.actIds.length) {
            const scene = project.scenes[target.id], act = scene?.actId && project.acts?.[scene.actId];
            if (act) {
                const ids = Object.keys(project.scenes); let start = ids.indexOf(scene.id);
                while (start > 0 && project.scenes[ids[start - 1]].actId === act.id) start--;
                target = { kind: 'act', id: act.id, sectionSceneId: ids[start] }; rowKey = `act:${act.id}:${ids[start]}`;
            }
        }
        const section = current.current?.selection.actIds.length && target.kind === 'act'
            ? event.currentTarget.closest('[data-scene-act-section]') : null;
        const rect = (section || event.currentTarget).getBoundingClientRect();
        const position = target.kind === 'act' && !current.current?.selection.actIds.length ? 'inside'
            : event.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
        return { rowKey, drop: { target, position }, section: target.kind === 'act' && position !== 'inside',
            name: target.kind === 'act' ? project.acts?.[target.id]?.name || '' : project.scenes[target.id]?.name || '' };
    };
    const autoScroll = (event: DragEvent) => {
        const tree = owner.current?.querySelector<HTMLElement>('[role="tree"]'); if (!tree) return;
        const rect = tree.getBoundingClientRect();
        scroll.current = event.clientY < rect.top + 28 ? -10 : event.clientY > rect.bottom - 28 ? 10 : 0;
        if (!scroll.current) { stopScroll(); return; }
        if (frame.current) return;
        const tick = () => { if (!current.current || !scroll.current) { frame.current = 0; return; } tree.scrollTop += scroll.current; frame.current = requestAnimationFrame(tick); };
        frame.current = requestAnimationFrame(tick);
    };
    const hover = (event: DragEvent, row?: SceneListRow) => {
        if (!current.current || current.current.projectId !== project.id) return;
        event.stopPropagation(); autoScroll(event);
        const next = destination(event, row);
        if (moveSceneSelection(project, { ...current.current, drop: next.drop }) === project) {
            event.dataTransfer.dropEffect = 'none'; setOver(null); return;
        }
        event.preventDefault(); event.dataTransfer.dropEffect = 'move';
        setOver(old => old?.rowKey === next.rowKey && old.drop.position === next.drop.position ? old : next);
    };
    const drop = (event: DragEvent, row?: SceneListRow) => {
        if (!current.current) return;
        event.preventDefault(); event.stopPropagation();
        const next = destination(event, row), payload = { ...current.current, drop: next.drop };
        clear();
        if (moveSceneSelection(project, payload) === project) return;
        const accepted = dispatch({ type: 'MOVE_SCENE_SELECTION', payload }) as unknown;
        if (accepted !== false && next.drop.position === 'inside' && next.drop.target.kind === 'act') revealAct(next.drop.target.id);
        owner.current?.focus();
    };
    const leave = (event: DragEvent) => {
        if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) { setOver(null); stopScroll(); }
    };
    const rowProps = (row: SceneListRow): SceneDragProps => {
        const position = over?.rowKey === row.rowKey && !over.section ? over.drop.position : undefined;
        const moving = row.target.kind === 'act' ? !!drag?.selection.actIds.includes(row.target.id) : movedIds.has(row.target.id);
        return { 'data-scene-drop': position, 'data-scene-moving': moving,
            style: { ...marker(position), ...(moving ? { opacity: 0.45 } : {}) },
            onDragStart: event => {
                if ((event.target as Element).closest('input,textarea,button,[contenteditable="true"]')) { event.preventDefault(); return; }
                event.stopPropagation(); const selected = select(row), value = { projectId: project.id, selection: selected };
                event.dataTransfer.effectAllowed = 'move';
                event.dataTransfer.setData('application/x-flourish-scene-selection', project.id);
                current.current = value; setDrag(value); setOver(null);
            },
            onDragEnd: clear, onDragOver: e => hover(e, row), onDragLeave: leave, onDrop: e => drop(e, row),
        };
    };
    const sectionProps = (row: SceneListRow) => {
        const position = over?.rowKey === row.rowKey && over.section ? over.drop.position : undefined;
        return { 'data-scene-act-section': row.rowKey, 'data-scene-drop': position, style: marker(position),
            onDragOver: (event: DragEvent) => hover(event, row), onDrop: (event: DragEvent) => drop(event, row), onDragLeave: leave };
    };
    const message = over ? over.drop.position === 'end' ? t('drag.end', 'Move to the end (outside acts)')
        : t(`drag.${over.drop.position}`, { name: over.name }) : t('drag.destination', 'Choose a destination outside the selection. Empty acts can move beside any act or scene outside an act.');
    return { active: !!drag, rowProps, sectionProps, leave,
        endProps: { onDragOver: (e: DragEvent) => hover(e), onDragLeave: leave, onDrop: (e: DragEvent) => drop(e), style: marker(over?.rowKey === 'end' ? 'inside' : undefined) },
        message, movingText: drag ? t('drag.moving', 'Moving — Scenes: {{scenes}} · Acts: {{acts}}', { scenes: movedIds.size, acts: drag.selection.actIds.length }) : '',
    };
}
