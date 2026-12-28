import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { VNProject } from '../../types/project';
import type { VNCharacter } from '../character/types';
import { CommandType } from '../scene/types';
import { makeCharacter, newNames, readPastedLines, readTypedLine, type ScriptLine, type Speaker } from './scriptLines';
import { SPLIT_DIALOGUE_EVENT } from '../dialogue-actions/DialogueTextField';

export interface QuickLine { characterId: string | null; text: string }

const speakerKey = (s: Speaker) => s.kind === 'character' ? s.id : s.kind === 'new' ? 'new:' + s.name : 'narrator';

export function QuickLineBox({ project, sceneId, selectedIndex, onInsert }: {
    project: VNProject; sceneId: string; selectedIndex: number | null;
    onInsert: (lines: QuickLine[], newCharacters: VNCharacter[], replaceId?: string) => void;
}) {
    const { t } = useTranslation('scenes');
    const scene = project.scenes[sceneId];
    const commands = scene?.commands ?? [];
    const count = commands.length;
    const at = selectedIndex !== null && selectedIndex >= 0 && selectedIndex < count ? selectedIndex + 1 : count;
    const [text, setText] = useState('');
    const [speaker, setSpeaker] = useState<Speaker>({ kind: 'narrator' });
    const [pending, setPending] = useState<{ name: string; text: string; raw: string } | null>(null);
    const [paste, setPaste] = useState<{ lines: ScriptLine[]; make: Record<string, boolean>; replaceId?: string } | null>(null);
    useEffect(() => {
        const receive = (e: Event) => {
            const { block, commandId } = (e as CustomEvent).detail ?? {};
            if (typeof block !== 'string') return;
            const lines = readPastedLines(block, project.characters);
            if (lines.length) setPaste({ lines, make: Object.fromEntries(newNames(lines).map(n => [n, true])), replaceId: commandId });
        };
        window.addEventListener(SPLIT_DIALOGUE_EVENT, receive);
        return () => window.removeEventListener(SPLIT_DIALOGUE_EVENT, receive);
    }, [project.characters]);
    const inputRef = useRef<HTMLInputElement>(null);

    const before = commands[at - 1] as { type?: string; characterId?: string | null } | undefined;
    const beforeKey = before?.type === CommandType.Dialogue ? (before.characterId ?? 'narrator') : null;
    useEffect(() => {
        if (beforeKey === null) return;
        setSpeaker(beforeKey === 'narrator' || !project.characters[beforeKey] ? { kind: 'narrator' } : { kind: 'character', id: beforeKey });
    }, [beforeKey, sceneId]);

    const cycle = useMemo(() => {
        const ids: string[] = [];
        for (const c of commands as Array<{ type?: string; characterId?: string | null }>) if (c.type === CommandType.Dialogue && c.characterId && project.characters[c.characterId] && !ids.includes(c.characterId)) ids.push(c.characterId);
        const list = ids.length ? ids : Object.values(project.characters).sort((a, b) => (a.name || '').localeCompare(b.name || '')).map(c => c.id);
        return [{ kind: 'narrator' } as Speaker, ...list.map(id => ({ kind: 'character', id }) as Speaker)];
    }, [commands, project.characters]);
    const name = (s: Speaker) => s.kind === 'character' ? project.characters[s.id]?.name || '?' : s.kind === 'new' ? s.name : t('quickLines.narrator', 'Narrator');

    const insertOne = (line: ScriptLine, created: VNCharacter[] = []) => {
        const characterId = line.speaker.kind === 'character' ? line.speaker.id : null;
        onInsert([{ characterId, text: line.text }], created);
        setSpeaker(line.speaker.kind === 'new' ? { kind: 'narrator' } : line.speaker);
        setText(''); setPending(null);
        requestAnimationFrame(() => inputRef.current?.focus());
    };
    const submit = () => {
        const line = readTypedLine(text, project.characters, speaker);
        if (!line) return;
        if (line.speaker.kind === 'new') { setPending({ name: line.speaker.name, text: line.text, raw: text.trim() }); return; }
        insertOne(line);
    };
    const makeNew = () => {
        if (!pending) return;
        const character = makeCharacter(pending.name, Object.keys(project.characters).length);
        onInsert([{ characterId: character.id, text: pending.text }], [character]);
        setSpeaker({ kind: 'character', id: character.id });
        setText(''); setPending(null);
        requestAnimationFrame(() => inputRef.current?.focus());
    };
    const asNarration = () => { if (pending) insertOne({ speaker: { kind: 'narrator' }, text: pending.raw }); };

    const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.nativeEvent.isComposing) return;
        if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); if (pending) makeNew(); else submit(); }
        else if (e.key === 'Tab' && !pending) {
            e.preventDefault();
            const i = cycle.findIndex(s => speakerKey(s) === speakerKey(speaker));
            setSpeaker(cycle[(i + (e.shiftKey ? -1 : 1) + cycle.length) % cycle.length]);
        } else if (e.key === 'Escape') { if (pending || paste) { e.preventDefault(); setPending(null); setPaste(null); } else if (!text) inputRef.current?.blur(); }
    };
    const onPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
        const block = e.clipboardData.getData('text/plain');
        if (block.split(/\r?\n/).filter(l => l.trim()).length < 2) return;
        e.preventDefault();
        const box = e.currentTarget, from = box.selectionStart ?? text.length, before = text.slice(0, from), joined = before + block + text.slice(box.selectionEnd ?? from);
        const lines = readPastedLines(joined, project.characters);
        if (before.trim() && !lines[0].name) lines[0] = { ...lines[0], speaker };
        setPaste({ lines, make: Object.fromEntries(newNames(lines).map(n => [n, true])) });
    };
    const addPasted = () => {
        if (!paste) return;
        const created = new Map<string, VNCharacter>();
        for (const n of Object.keys(paste.make)) if (paste.make[n]) created.set(n.toLowerCase(), makeCharacter(n, Object.keys(project.characters).length + created.size));
        const lines: QuickLine[] = paste.lines.map(l => {
            if (l.speaker.kind === 'character') return { characterId: l.speaker.id, text: l.text };
            if (l.speaker.kind === 'new') { const c = created.get(l.speaker.name.toLowerCase()); return c ? { characterId: c.id, text: l.text } : { characterId: null, text: `${l.name}: ${l.text}` }; }
            return { characterId: null, text: l.text };
        });
        onInsert(lines, [...created.values()], paste.replaceId);
        const last = lines[lines.length - 1];
        setSpeaker(last?.characterId ? { kind: 'character', id: last.characterId } : { kind: 'narrator' });
        setPaste(null); setText('');
        requestAnimationFrame(() => inputRef.current?.focus());
    };

    const willMake = (n: string) => !!paste && Object.entries(paste.make).some(([k, v]) => v && k.toLowerCase() === n.toLowerCase());
    if (!scene) return null;
    const where = at < count ? t('quickLines.after', 'Adds after line {{number}}', { number: at }) : t('quickLines.atEnd', 'Adds at the end of the scene');
    const btn = 'px-2 py-1 rounded-md text-xs font-medium border border-[var(--border-subtle)] hover:border-[var(--accent-cyan)]/60';
    const floating = 'absolute left-0 right-0 bottom-full mb-1 z-30 p-2 rounded-md bg-[var(--bg-secondary)] shadow-lg text-xs';
    return <div className="relative mt-2 pt-2 border-t border-[var(--border-subtle)]" data-testid="quick-line">
        {paste && <div className={floating + ' border border-[var(--accent-cyan)]/50'} data-testid="quick-line-paste">
            <div className="font-semibold text-sm mb-1">{t('quickLines.pasteTitle', 'Add these {{count}} lines?', { count: paste.lines.length })}</div>
            <div className="max-h-48 overflow-y-auto space-y-0.5 mb-2">
                {paste.lines.map((l, i) => { const asText = l.speaker.kind === 'new' && !willMake(l.speaker.name);
                    return <div key={i} className="truncate"><span className="font-semibold">{asText ? t('quickLines.narrator', 'Narrator') : name(l.speaker)}</span> — {asText ? `${l.name}: ${l.text}` : l.text}</div>; })}
            </div>
            {Object.keys(paste.make).length > 0 && <div className="mb-2">
                <div className="text-[var(--text-secondary)] mb-0.5">{t('quickLines.pasteNew', 'These names aren’t characters yet. Ticked ones become new characters; the rest stay as narration.')}</div>
                {Object.keys(paste.make).map(n => <label key={n} className="inline-flex items-center gap-1 mr-3"><input type="checkbox" checked={paste.make[n]} onChange={e => setPaste({ ...paste, make: { ...paste.make, [n]: e.target.checked } })} />{n}</label>)}
            </div>}
            <div className="flex gap-2"><button type="button" className={btn + ' bg-[var(--accent-cyan)]/20'} onClick={addPasted} data-testid="quick-line-paste-add">{t('quickLines.pasteAdd', 'Add {{count}} lines', { count: paste.lines.length })}</button>
                <button type="button" className={btn} onClick={() => setPaste(null)}>{t('quickLines.cancel', 'Cancel')}</button></div>
        </div>}
        {pending && <div className={floating + ' border border-amber-400/50 flex flex-wrap items-center gap-2'} role="status" data-testid="quick-line-new">
            <span>{t('quickLines.newName', '“{{name}}” isn’t a character yet.', { name: pending.name })}</span>
            <button type="button" className={btn + ' bg-[var(--accent-cyan)]/20'} onClick={makeNew} data-testid="quick-line-make">{t('quickLines.make', 'Make a new character')}</button>
            <button type="button" className={btn} onClick={asNarration} data-testid="quick-line-narration">{t('quickLines.asNarration', 'Keep it as narration')}</button>
        </div>}
        <div className="flex items-center gap-2">
            <select aria-label={t('quickLines.speaker', 'Who speaks')} className="max-w-[9rem] rounded-md bg-[var(--bg-tertiary)] border border-[var(--border-subtle)] text-xs px-1.5 py-1.5"
                value={speaker.kind === 'character' ? speaker.id : 'narrator'} data-testid="quick-line-speaker"
                onChange={e => setSpeaker(e.target.value === 'narrator' ? { kind: 'narrator' } : { kind: 'character', id: e.target.value })}>
                <option value="narrator">{t('quickLines.narrator', 'Narrator')}</option>
                {Object.values(project.characters).sort((a, b) => (a.name || '').localeCompare(b.name || '')).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <input ref={inputRef} value={text} onChange={e => { setText(e.target.value); if (pending) setPending(null); }} onKeyDown={onKeyDown} onPaste={onPaste}
                placeholder={t('quickLines.placeholder', 'Type a line… (June: Hi there.)')} aria-label={t('quickLines.label', 'Type a line')} data-testid="quick-line-input"
                className="flex-1 min-w-0 rounded-md bg-[var(--bg-tertiary)] border border-[var(--border-subtle)] focus:border-[var(--accent-cyan)] outline-none text-sm px-2 py-1.5" />
        </div>
        <div className="mt-1 text-[10px] text-[var(--text-muted)]">{where} · {t('quickLines.hint', 'Enter adds it · Tab changes who speaks · paste several lines at once')}</div>
    </div>;
}
