import React, { useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import type { VNUIElement } from '../../features/ui/types';
import {
    AlignMode, alignMoves, distributeMoves, loneGroupMembers, ungroupUpdates,
    CopiedStyle, copyStyle, styleUpdatesFor, canPasteStyle,
} from '../../utils/screenArrange';


let copied: CopiedStyle | null = null;
const listeners = new Set<() => void>();
const setCopied = (next: CopiedStyle | null) => { copied = next; listeners.forEach(l => l()); };
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
export const resetStyleClipboard = () => setCopied(null);

type Updates = Record<string, Partial<VNUIElement>>;

const Icon: React.FC<{ d: string }> = ({ d }) => (
    <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true"><path d={d} /></svg>
);
const ALIGN_ICONS: Record<AlignMode, string> = {
    left: 'M2 1v14M4 4h9M4 11h6',
    centerX: 'M8 1v14M3 4h10M5 11h6',
    right: 'M14 1v14M3 4h9M6 11h6',
    top: 'M1 2h14M4 4v9M11 4v6',
    centerY: 'M1 8h14M4 3v10M11 5v6',
    bottom: 'M1 14h14M4 3v9M11 6v6',
};
const DIST_X = 'M1 2v12M15 2v12M6 4v8M10 4v8';
const DIST_Y = 'M2 1h12M2 15h12M4 6h8M4 10h8';

export default function SelectionToolbar({ elements, selectedIds, onApply }: {
    elements: Record<string, VNUIElement>;
    selectedIds: string[];
    onApply: (label: string, updates: Updates) => void;
}) {
    const { t } = useTranslation('ui');
    const style = useSyncExternalStore(subscribe, () => copied);
    const selected = selectedIds.map(id => elements[id]).filter(Boolean);
    const last = selected[selected.length - 1];
    const movable = selected.filter(el => !el.locked);
    const anyGrouped = selected.some(el => el.groupId);
    const oneGroup = selected.length > 1 && !!selected[0].groupId && selected.every(el => el.groupId === selected[0].groupId);
    const allLocked = selected.length > 0 && selected.every(el => el.locked);

    const moves = (m: Record<string, { x: number; y: number }>) => m as Updates;
    const align = (mode: AlignMode) => onApply(t('arrange.alignLabel', 'Align'), moves(alignMoves(elements, selectedIds, mode)));
    const distribute = (axis: 'x' | 'y') => onApply(t('arrange.distributeLabel', 'Space evenly'), moves(distributeMoves(elements, selectedIds, axis)));
    const group = () => {
        const id = `grp-${Math.random().toString(36).slice(2, 10)}`;
        const updates: Updates = Object.fromEntries(selectedIds.map(sid => [sid, { groupId: id }]));
        for (const lone of loneGroupMembers(elements, selectedIds)) updates[lone] = { groupId: undefined };
        onApply(t('arrange.group', 'Group'), updates);
    };
    const ungroup = () => onApply(t('arrange.ungroup', 'Ungroup'), Object.fromEntries(ungroupUpdates(elements, selectedIds).map(id => [id, { groupId: undefined }])));
    const toggleLock = () => onApply(allLocked ? t('arrange.unlock', 'Unlock') : t('arrange.lock', 'Lock'),
        Object.fromEntries(selectedIds.map(id => [id, { locked: allLocked ? undefined : true }])));
    const paste = () => onApply(t('arrange.pasteStyle', 'Paste style'),
        Object.fromEntries(selected.filter(el => canPasteStyle(el, style)).map(el => [el.id, styleUpdatesFor(el, style!) as Partial<VNUIElement>])));
    const applyToAll = () => {
        if (!last) return;
        const source = copyStyle(last);
        const targets = Object.values(elements).filter(el => el.id !== last.id && el.type === last.type);
        onApply(t('arrange.applyAll', 'Apply to all'), Object.fromEntries(targets.map(el => [el.id, styleUpdatesFor(el, source) as Partial<VNUIElement>])));
    };
    const sameKindCount = last ? Object.values(elements).filter(el => el.id !== last.id && el.type === last.type).length : 0;

    const btn = 'h-7 min-w-[1.75rem] px-1.5 inline-flex items-center justify-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-secondary)] text-[var(--text-secondary)] hover:text-white hover:bg-[var(--bg-tertiary)] disabled:opacity-40 disabled:pointer-events-none';
    const sep = <span className="mx-1 h-5 w-px bg-[var(--border-subtle)]" aria-hidden="true" />;
    const alignTitle = (label: string) => selected.length === 1 ? t('arrange.alignToScreen', '{{label}} (to the screen)', { label }) : label;
    const alignButtons: { mode: AlignMode; label: string }[] = [
        { mode: 'left', label: t('arrange.alignLeft', 'Align left edges') },
        { mode: 'centerX', label: t('arrange.alignCenterX', 'Center across') },
        { mode: 'right', label: t('arrange.alignRight', 'Align right edges') },
        { mode: 'top', label: t('arrange.alignTop', 'Align top edges') },
        { mode: 'centerY', label: t('arrange.alignCenterY', 'Center up and down') },
        { mode: 'bottom', label: t('arrange.alignBottom', 'Align bottom edges') },
    ];

    return (
        <div role="toolbar" aria-label={t('arrange.toolbar', 'Arrange and style')} data-selection-toolbar
            className="flex flex-wrap items-center gap-1 px-2 pb-2 text-xs">
            {alignButtons.map(a => (
                <button key={a.mode} type="button" className={btn} disabled={!movable.length}
                    title={alignTitle(a.label)} aria-label={alignTitle(a.label)} onClick={() => align(a.mode)}>
                    <Icon d={ALIGN_ICONS[a.mode]} />
                </button>
            ))}
            {sep}
            <button type="button" className={btn} disabled={selected.length < 3} onClick={() => distribute('x')}
                title={t('arrange.distributeX', 'Space evenly across (3 or more)')} aria-label={t('arrange.distributeX', 'Space evenly across (3 or more)')}><Icon d={DIST_X} /></button>
            <button type="button" className={btn} disabled={selected.length < 3} onClick={() => distribute('y')}
                title={t('arrange.distributeY', 'Space evenly up and down (3 or more)')} aria-label={t('arrange.distributeY', 'Space evenly up and down (3 or more)')}><Icon d={DIST_Y} /></button>
            {sep}
            {anyGrouped && (oneGroup || selected.length < 2)
                ? <button type="button" className={btn} onClick={ungroup} title={t('arrange.ungroupTip', 'Let these move on their own again')}>{t('arrange.ungroup', 'Ungroup')}</button>
                : <button type="button" className={btn} disabled={selected.length < 2} onClick={group} title={t('arrange.groupTip', 'Select and move these together')}>{t('arrange.group', 'Group')}</button>}
            <button type="button" className={btn} disabled={!selected.length} onClick={toggleLock} aria-pressed={allLocked}
                title={t('arrange.lockTip', 'Locked items can\'t be dragged on the canvas. Pick them in the screen list.')}>
                {allLocked ? t('arrange.unlock', 'Unlock') : t('arrange.lock', 'Lock')}
            </button>
            {sep}
            <button type="button" className={btn} disabled={!last} onClick={() => last && setCopied(copyStyle(last))}
                title={t('arrange.copyStyleTip', 'Copy the look (colors, font, border), not the words or place')}>{t('arrange.copyStyle', 'Copy style')}</button>
            <button type="button" className={btn} disabled={!selected.some(el => canPasteStyle(el, style))} onClick={paste}
                title={t('arrange.pasteStyleTip', 'Give the selected items the copied look')}>{t('arrange.pasteStyle', 'Paste style')}</button>
            <button type="button" className={btn} disabled={!sameKindCount} onClick={applyToAll}
                title={t('arrange.applyAllTip', 'Give every item of this kind on this screen the same look')}>{t('arrange.applyAll', 'Apply to all')}</button>
        </div>
    );
}
