import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useProject } from '../../contexts/ProjectContext';
import { useModalFocus } from '../../components/ui/useModalFocus';
import { openReferenceLocation } from '../../utils/referencePresentation';
import { countProjectWords, READING_WORDS_PER_MINUTE, type WordCountRow } from './wordCount';

export function WordCountModal({ onClose }: { onClose: () => void }) {
    const { project } = useProject();
    const { t, i18n } = useTranslation('ui');
    const [tab, setTab] = useState<'scenes' | 'speakers'>('scenes');
    const counts = useMemo(() => countProjectWords(project, {
        narrator: t('wordCount.narrator', 'Narrator'),
        player: t('wordCount.player', 'Player’s character'),
    }), [project, t]);
    const dialogRef = useModalFocus(true, onClose);
    const num = (n: number) => new Intl.NumberFormat(i18n.language).format(n);
    const time = (minutes: number) => minutes < 60
        ? t('wordCount.minutes', '{{n}} min', { n: minutes })
        : t('wordCount.hours', '{{h}} h {{m}} min', { h: Math.floor(minutes / 60), m: minutes % 60 });
    const max = (rows: WordCountRow[]) => Math.max(1, ...rows.map(r => r.words));
    const table = (rows: WordCountRow[], open?: (row: WordCountRow) => void) => {
        const top = max(rows);
        return <table className="w-full text-xs" data-testid="word-count-table">
            <thead><tr className="text-left text-[var(--text-muted)]">
                <th className="font-medium py-1">{tab === 'scenes' ? t('wordCount.scene', 'Scene') : t('wordCount.speaker', 'Speaker')}</th>
                <th className="font-medium py-1 text-right w-16">{t('wordCount.lines', 'Lines')}</th>
                <th className="font-medium py-1 text-right w-20">{t('wordCount.words', 'Words')}</th>
            </tr></thead>
            <tbody>{rows.map(row => <tr key={row.id || '-'} className="border-t border-[var(--border-subtle)]">
                <td className="py-1 pr-2">
                    {open ? <button type="button" className="text-left hover:underline" onClick={() => open(row)}>{row.name}</button> : row.name}
                    <div className="h-1 mt-0.5 rounded bg-[var(--accent-cyan)]/60" style={{ width: `${Math.round((row.words / top) * 100)}%` }} />
                </td>
                <td className="py-1 text-right tabular-nums">{num(row.lines)}</td>
                <td className="py-1 text-right tabular-nums">{num(row.words)}</td>
            </tr>)}</tbody>
        </table>;
    };
    const tabBtn = (id: typeof tab, label: string) => <button type="button" onClick={() => setTab(id)} aria-pressed={tab === id}
        className={`px-2.5 py-1 rounded-md text-xs border ${tab === id ? 'border-[var(--accent-cyan)] text-[var(--text-primary)]' : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'}`}>{label}</button>;
    return <div className="fixed inset-0 bg-black/60 z-[60] flex items-center justify-center p-4" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
        <div ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label={t('wordCount.title', 'Word count')} data-testid="word-count"
            className="outline-none bg-[var(--bg-secondary)] border border-[var(--border-default)] rounded-lg shadow-2xl w-full max-w-xl max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border-subtle)]">
                <h2 className="text-lg font-semibold">{t('wordCount.title', 'Word count')}</h2>
                <button type="button" className="text-xl leading-none px-2" aria-label={t('history.close', 'Close')} onClick={onClose}>×</button>
            </div>
            <div className="grid grid-cols-3 gap-2 px-4 pt-3" data-testid="word-count-totals">
                <div className="rounded-md border border-[var(--border-subtle)] p-2"><div className="text-lg font-semibold tabular-nums">{num(counts.story)}</div><div className="text-[11px] text-[var(--text-secondary)]">{t('wordCount.totalWords', 'words in your story')}</div></div>
                <div className="rounded-md border border-[var(--border-subtle)] p-2"><div className="text-lg font-semibold tabular-nums">{num(counts.lines)}</div><div className="text-[11px] text-[var(--text-secondary)]">{t('wordCount.dialogueLines', 'dialogue lines')}</div></div>
                <div className="rounded-md border border-[var(--border-subtle)] p-2"><div className="text-lg font-semibold">{time(counts.readingMinutes)}</div><div className="text-[11px] text-[var(--text-secondary)]">{t('wordCount.toRead', 'to read it')}</div></div>
            </div>
            <p className="px-4 pt-2 text-[11px] text-[var(--text-muted)]">{t('wordCount.intro', 'Counts the words in your scenes and common events: dialogue, choices and phone texts. Reading time is at {{wpm}} words a minute.', { wpm: READING_WORDS_PER_MINUTE })}</p>
            <div className="flex gap-1.5 px-4 pt-3">
                {tabBtn('scenes', t('wordCount.byScene', 'By scene'))}
                {tabBtn('speakers', t('wordCount.bySpeaker', 'By speaker'))}
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto px-4 py-3">
                {tab === 'scenes' ? <>
                    {table(counts.scenes, row => openReferenceLocation(['scenes', row.id], onClose))}
                    {counts.events.length > 0 && <>
                        <h3 className="text-xs font-semibold mt-4 mb-1">{t('wordCount.events', 'Common events')}</h3>
                        {table(counts.events)}
                    </>}
                    {counts.otherWords > 0 && <p className="text-xs text-[var(--text-secondary)] mt-3">{t('wordCount.other', 'Words in menus, items, names and other text: {{n}}', { n: num(counts.otherWords) })}</p>}
                </> : counts.speakers.length
                    ? table(counts.speakers)
                    : <p className="text-sm text-[var(--text-muted)]">{t('wordCount.noLines', 'No dialogue lines yet.')}</p>}
            </div>
        </div>
    </div>;
}

export default WordCountModal;
