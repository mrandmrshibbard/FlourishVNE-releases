import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';
import type { VNProject } from '../../types/project';
import { useProject } from '../../contexts/ProjectContext';
import { useToast } from '../../contexts/ToastContext';
import { useTranslation } from 'react-i18next';
import { isCtrlLetter, isEditorShortcutBlocked } from '../../utils/editorShortcuts';
import { copySceneSelection, prepareScenePaste, readSceneClipboard, writeSceneClipboard, type SceneListTarget, type SceneListSelection } from '../../features/scene/sceneClipboard';

export interface SceneListRow { rowKey: string; selectionKey: string; target: SceneListTarget }

export function useSceneListTools(project: VNProject, rows: SceneListRow[], activate: (id: string) => void,
    expand: (row: SceneListRow, direction?: 'open' | 'close') => void) {
    const { dispatch } = useProject(), toast = useToast(), { t } = useTranslation(['scenes', 'common']);
    const owner = useRef<HTMLDivElement>(null);
    const [selected, setSelected] = useState<Set<string>>(new Set());
    const [focused, setFocused] = useState<string | null>(null);
    const anchor = useRef<string | null>(null);
    const pendingPaste = useRef<ReturnType<typeof prepareScenePaste> | null>(null);
    const [clip, setClip] = useState(() => readSceneClipboard(project.id));
    const insideAct = (key: string) => key.startsWith('scene:') && !!project.acts?.[project.scenes[key.slice(6)]?.actId || ''];
    const compatible = (keys: Iterable<string>, scenesOnly: boolean) => new Set([...keys].filter(key => scenesOnly ? !key.startsWith('act:') : !insideAct(key)));
    const selection: SceneListSelection = {
        sceneIds: Object.keys(project.scenes).filter(id => selected.has(`scene:${id}`)),
        actIds: Object.keys(project.acts || {}).filter(id => selected.has(`act:${id}`)),
    };
    const count = selection.sceneIds.length + selection.actIds.length;
    useEffect(() => { setSelected(new Set()); setFocused(null); anchor.current = null; pendingPaste.current = null; setClip(readSceneClipboard(project.id)); }, [project.id]);
    useEffect(() => {
        const removed = [...selected].some(key => key.startsWith('scene:') ? !project.scenes[key.slice(6)] : !project.acts?.[key.slice(4)]);
        if (removed && document.activeElement === document.body) owner.current?.focus();
        setSelected(previous => {
            let next = new Set([...previous].filter(key => key.startsWith('scene:') ? !!project.scenes[key.slice(6)] : !!project.acts?.[key.slice(4)]));
            if ([...next].some(key => key.startsWith('act:'))) next = compatible(next, false);
            return next.size === previous.size && [...next].every(key => previous.has(key)) ? previous : next;
        });
        const pasted = pendingPaste.current;
        if (pasted && pasted.scenes.every(s => project.scenes[s.id]) && pasted.acts.every(a => project.acts?.[a.id])) {
            pendingPaste.current = null;
            setSelected(compatible([...pasted.scenes.map(s => `scene:${s.id}`), ...pasted.acts.map(a => `act:${a.id}`)], !pasted.acts.length));
            if (pasted.scenes[0]) activate(pasted.scenes[0].id);
            owner.current?.focus();
        }
    }, [project.scenes, project.acts]);
    const focusRow = (row: SceneListRow) => {
        setFocused(row.rowKey);
        const element = [...owner.current?.querySelectorAll<HTMLElement>('[data-scene-list-row]') || []].find(el => el.dataset.sceneListRow === row.rowKey);
        element?.focus({ preventScroll: true }); element?.scrollIntoView?.({ block: 'nearest' });
    };
    const choose = (row: SceneListRow, modifiers: { shiftKey?: boolean; ctrlKey?: boolean; metaKey?: boolean } = {}) => {
        const additive = modifiers.ctrlKey || modifiers.metaKey;
        const from = rows.findIndex(r => r.rowKey === anchor.current), to = rows.findIndex(r => r.rowKey === row.rowKey);
        if (modifiers.shiftKey && from >= 0 && to >= 0) {
            const range = rows.slice(Math.min(from, to), Math.max(from, to) + 1).map(r => r.selectionKey);
            const scenesOnly = insideAct(rows[from].selectionKey) || rows[from].target.kind === 'scene' && row.target.kind !== 'act';
            setSelected(previous => compatible([...(additive ? previous : []), ...range], scenesOnly));
        } else {
            setSelected(previous => {
                if (!additive) return new Set([row.selectionKey]);
                if (previous.has(row.selectionKey)) { const next = new Set(previous); next.delete(row.selectionKey); return next; }
                const next = row.target.kind === 'act' ? compatible(previous, false) : insideAct(row.selectionKey) ? compatible(previous, true) : new Set(previous);
                next.add(row.selectionKey); return next;
            });
            anchor.current = row.rowKey;
        }
        focusRow(row);
        if (row.target.kind === 'scene' && !additive) activate(row.target.id);
    };
    const click = (row: SceneListRow, event: MouseEvent) => choose(row, event);
    const context = (row: SceneListRow) => {
        if (!selected.has(row.selectionKey)) { setSelected(new Set([row.selectionKey])); anchor.current = row.rowKey; }
        focusRow(row);
    };
    const dragSelection = (row: SceneListRow): SceneListSelection => {
        setFocused(row.rowKey);
        if (selected.has(row.selectionKey)) return selection;
        setSelected(new Set([row.selectionKey])); anchor.current = row.rowKey;
        return row.target.kind === 'scene' ? { sceneIds: [row.target.id], actIds: [] } : { sceneIds: [], actIds: [row.target.id] };
    };
    const copy = () => {
        if (!count) return;
        const value = copySceneSelection(project, selection); writeSceneClipboard(value); setClip(value);
        toast.success(t('selection.copied', 'Copied {{scenes}} scenes and {{acts}} acts.', { scenes: value.scenes.length, acts: value.acts.length }));
    };
    const paste = (target = rows.find(r => r.rowKey === focused)?.target ?? null, value = readSceneClipboard(project.id)) => {
        if (!value) return;
        const payload = prepareScenePaste(value, target, name => t('selection.copyName', '{{name}} (Copy)', { name }));
        pendingPaste.current = payload;
        const result = dispatch({ type: 'PASTE_SCENE_SELECTION', payload }) as unknown;
        if (result === false) { pendingPaste.current = null; return; }
        owner.current?.focus();
    };
    const duplicate = () => {
        if (count) paste(rows.filter(r => selected.has(r.selectionKey)).at(-1)?.target ?? null, copySceneSelection(project, selection));
    };
    const remove = () => {
        if (!count) return;
        if (selection.sceneIds.length >= Object.keys(project.scenes).length) { toast.warning(t('cannotDeleteLast')); return; }
        dispatch({ type: 'DELETE_SCENE_SELECTION', payload: selection });
    };
    const selectAll = () => {
        const row = rows.find(r => r.rowKey === focused);
        setSelected(compatible(rows.map(r => r.selectionKey), row?.target.kind === 'scene'));
        owner.current?.focus();
    };
    const keyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        if ((event.target as Element).closest('[data-scene-command-list]') || isEditorShortcutBlocked(event.nativeEvent, owner.current)) return;
        const key = event.key.toLowerCase(), mod = event.ctrlKey || event.metaKey;
        const stop = () => { event.preventDefault(); event.stopPropagation(); };
        const letter = ['c', 'v', 'a', 'd'].find(l => isCtrlLetter(event.nativeEvent, l));
        if (letter) {
            stop(); if (!event.repeat) { if (letter === 'c') copy(); else if (letter === 'v') paste(); else if (letter === 'd') duplicate(); else selectAll(); } return;
        }
        if (key === 'delete' || key === 'backspace') { stop(); if (!event.repeat) remove(); return; }
        if (key === 'escape') { stop(); setSelected(new Set()); anchor.current = null; return; }
        if ((key === ' ' || key === 'enter') && (event.target as Element).closest('button')) return;
        const index = rows.findIndex(row => row.rowKey === focused);
        const row = rows[index];
        if (['arrowup', 'arrowdown', 'home', 'end'].includes(key) && rows.length) {
            stop();
            const next = key === 'home' ? 0 : key === 'end' ? rows.length - 1 : Math.max(0, Math.min(rows.length - 1, index + (key === 'arrowup' ? -1 : 1)));
            if (mod && !event.shiftKey) focusRow(rows[next]); else choose(rows[next], event); return;
        }
        if (row && (key === ' ' || key === 'enter')) {
            stop(); if (event.repeat) return;
            if (key === 'enter' && row.target.kind === 'act') expand(row); else choose(row, event);
        } else if (row && (key === 'arrowleft' || key === 'arrowright')) { stop(); expand(row, key === 'arrowright' ? 'open' : 'close'); }
    };
    return { owner, selected, focused, selection, count, canPaste: !!clip, focusRow, click, context, dragSelection, copy, paste, remove, selectAll, keyDown };
}
