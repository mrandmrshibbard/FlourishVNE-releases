import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { getI18n, useTranslation } from 'react-i18next';
import type { VNProject } from '../../types/project';
import type { VNCharacter } from '../character/types';
import type { DialogueCommand } from '../scene/types';
import { TEXT_EFFECT_FALLBACK_LABELS, TEXT_EFFECT_TYPES, type TextEffectName } from '../scene/textEffects';
import { AnimatedDialogueText, useRainbowTick } from '../../components/live-preview/AnimatedDialogueText';
import EditorPreviewExit from '../../components/EditorPreviewExit';
import { useModalFocus } from '../../components/ui/useModalFocus';
import { NumberField } from '../../components/ui/NumberField';
import { Select } from '../../components/ui/Form';
import { effectMode, effectFingerprint, draftTextEffects, editableEffectRows, textEffectEdit, type EffectMode } from './authoring';
import { MAX_TEXT_EFFECT_ROWS, isRampEffect, resolveTextEffects, resolvedTextEffectFields, textClusters, textEffectStackIssue, type TextEffectRow, type TextEffectSource, type TextEffectStack } from './model';
import { useTextMotionPreference } from './preferences';
import { effectSampleCharacter, prepareEffectSample } from './sample';

const button = 'rounded-md border border-[var(--border-default)] bg-[var(--bg-tertiary)] px-3 py-2 text-sm text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-50 disabled:cursor-not-allowed';
const field = 'w-full rounded-md border border-[var(--border-default)] bg-[var(--bg-primary)] px-2 py-2 text-sm text-[var(--text-primary)]';
type Sample = ReturnType<typeof prepareEffectSample>;
type Change = (patch: TextEffectSource) => void;

export function textEffectsSummary(source: TextEffectSource, inherited?: TextEffectSource): string {
    const i18n = getI18n(), label = (key: string, fallback: string) => i18n?.t('ui:textEffects.' + key, { defaultValue: fallback }) || fallback;
    const resolved = resolveTextEffects(source, inherited);
    if (resolved.kind === 'invalid') return label('review', 'Check effects');
    const types = resolved.kind === 'stack' ? resolved.stack.effects.filter(row => row.enabled !== false).map(row => row.type)
        : resolved.kind === 'legacy' && resolved.effect?.type !== 'none' && resolved.effect ? [resolved.effect.type] : [];
    return types.length ? types.map(type => i18n?.t('properties:dialogue.effects.' + type, { defaultValue: TEXT_EFFECT_FALLBACK_LABELS[type] || type }) || TEXT_EFFECT_FALLBACK_LABELS[type] || type).join(' + ')
        : label('none', 'No effect');
}

function EffectSample({ sample, source, inherited, suspended = false, large = false }: { sample: Sample; source: TextEffectSource; inherited?: TextEffectSource; suspended?: boolean; large?: boolean }) {
    const { t } = useTranslation('ui');
    const [paused, setPaused] = useState(false), [restart, setRestart] = useState(0), [choice, setChoice] = useState<'system' | 'full' | 'reduced' | 'off'>('system');
    const preference = useTextMotionPreference(choice), fingerprint = effectFingerprint(source, inherited);
    const fields = useMemo(() => {
        const resolved = resolvedTextEffectFields(source, inherited);
        return preference !== 'full' && resolved.textEffects === undefined
            ? { textEffects: draftTextEffects(source, inherited) } : resolved;
    }, [preference, fingerprint]);
    const signature = JSON.stringify(fields), ends = useMemo(() => textClusters(sample.text).map(c => c.end), [sample.text]);
    const [reveal, setReveal] = useState(0), elapsed = useRef(0);
    useEffect(() => { elapsed.current = 0; setReveal(0); }, [sample.text, signature, restart]);
    useEffect(() => {
        if (paused || suspended || reveal >= ends.length) return;
        let frame = 0, last: number | undefined;
        const tick = (now: number) => {
            if (!document.hidden) elapsed.current += last === undefined ? 0 : Math.min(100, now - last);
            last = now;
            const count = Math.min(ends.length, Math.floor(elapsed.current / 28)); setReveal(count);
            if (count < ends.length) frame = requestAnimationFrame(tick);
        };
        frame = requestAnimationFrame(tick); return () => cancelAnimationFrame(frame);
    }, [paused, suspended, ends, signature, restart, reveal >= ends.length]);
    const active = !paused && !suspended;
    useRainbowTick(active && fields.textEffects === undefined && (fields.textEffect?.type === 'rainbow' || sample.props.effectSpans.some(span => span.effect === 'rainbow')));
    return <div className="space-y-2" data-text-effects-sample data-paused={!active}>
        <style>{'[data-text-effects-sample][data-paused="true"] * { animation-play-state: paused !important; }'}</style>
        <div className="rounded-md border border-slate-500 bg-slate-950 px-4 py-5 overflow-auto text-slate-100" style={{ minHeight: large ? 170 : 90, maxHeight: large ? '45vh' : 150, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', '--font-scale': 1 } as React.CSSProperties}>
            <span style={sample.style}><AnimatedDialogueText key={signature + ':' + restart} {...sample.props} {...fields}
                displayText={sample.text.slice(0, ends[Math.min(reveal, ends.length) - 1] ?? 0)} effectsPaused={!active} effectPreference={preference} /></span>
        </div>
        <div className="flex flex-wrap gap-2">
            <button type="button" className={button} onClick={() => setPaused(!paused)}>{paused ? t('textEffects.resume', 'Resume') : t('textEffects.pause', 'Pause')}</button>
            <button type="button" className={button} onClick={() => { setRestart(n => n + 1); setPaused(false); if (large) setChoice('system'); }}>{large ? t('textEffects.reset', 'Reset preview') : t('textEffects.restart', 'Restart')}</button>
            <button type="button" className={button} onClick={() => { elapsed.current = ends.length * 28; setReveal(ends.length); }}>{t('textEffects.showAll', 'Show all')}</button>
        </div>
        <label className="block text-sm">{t('textEffects.previewMotion', 'Preview motion')}
            <Select value={choice} onChange={e => setChoice(e.target.value as typeof choice)}>
                {(['system', 'full', 'reduced', 'off'] as const).map(value => <option key={value} value={value}>{t('pointerFeedback.' + value)}</option>)}
            </Select>
        </label>
    </div>;
}

export function EffectDialog({ title, onClose, children, preview = false, footer }: { title: string; onClose: () => void; children: React.ReactNode; preview?: boolean; footer?: React.ReactNode }) {
    const { t } = useTranslation('ui'), titleId = useId();
    const [host] = useState(() => document.fullscreenElement || document.body);
    const [ready, setReady] = useState(false);
    useEffect(() => setReady(true), []);
    const ref = useModalFocus(true, close), closing = useRef(false);
    async function close() {
        if (closing.current) return; closing.current = true;
        if (document.fullscreenElement === ref.current) { try { await document.exitFullscreen(); } catch {  } }
        onClose();
    }
    return createPortal(<div data-text-effects-dialog data-editor-modal className="fixed inset-0 flex items-center justify-center bg-black/75 p-3" style={{ zIndex: 100000 }}>
        <div ref={ref} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}
            className="flex flex-col rounded-xl border border-[var(--border-default)] bg-[var(--bg-secondary)] text-[var(--text-primary)] shadow-2xl"
            style={{ width: preview ? 'min(720px, 100%)' : 'min(1000px, 100%)', maxHeight: 'calc(100dvh - 24px)', backgroundColor: 'var(--bg-secondary, #172033)' }}>
            <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 p-4 border-b border-[var(--border-default)]">
                <h2 id={titleId} className="text-lg font-semibold">{title}</h2>
                <button type="button" className={button} onClick={close} data-modal-initial-focus>{t('textEffects.close', 'Close')}</button>
            </div>
            <div className="overflow-auto min-h-0 p-4 space-y-4">{children}</div>
            <div className="shrink-0 flex flex-wrap justify-end gap-2 p-4 border-t border-[var(--border-default)]">{footer}
                {preview && <button type="button" className={button} onClick={() => { void ref.current?.requestFullscreen?.().catch(() => {}); }}>{t('textEffects.fullscreen', 'Full screen')}</button>}
            </div>
            {preview && ready && <EditorPreviewExit within={ref} label={t('textEffects.exit', 'Exit preview')} onClose={close} />}
        </div>
    </div>, host);
}

export function EffectDraft({ source, inherited, sample, label, onClose, onApply, fingerprint, options, sampleForDraft, previewSource, validateDraft }: { source: TextEffectSource; inherited?: TextEffectSource; sample: Sample; label: string; fingerprint: string; onClose: () => void; onApply: (value: TextEffectStack) => void; options?: React.ReactNode; sampleForDraft?: (draft:TextEffectStack)=>Sample; previewSource?:TextEffectSource; validateDraft?:(draft:TextEffectStack)=>boolean }) {
    const { t } = useTranslation('ui');
    const [initial] = useState(fingerprint), [draft, setDraft] = useState(() => draftTextEffects(source, inherited));
    const [addType, setAddType] = useState<TextEffectName>('wave'), [preview, setPreview] = useState(false);
    const editable = editableEffectRows(draft), issue = textEffectStackIssue(draft), stale = initial !== fingerprint, extraIssue=validateDraft?.(draft);
    const previewSample=sampleForDraft?.(draft)??sample, previewFields=previewSource??{textEffects:draft};
    const rows = editable ? draft.effects : [], limit = rows.length >= MAX_TEXT_EFFECT_ROWS;
    const setRows = (effects: TextEffectRow[]) => setDraft({ ...draft, effects });
    const update = (id: string, patch: Partial<TextEffectRow>) => setRows(rows.map(row => row.id === id ? { ...row, ...patch } : row));
    const move = (index: number, by: number) => { const next = [...rows]; [next[index], next[index + by]] = [next[index + by], next[index]]; setRows(next); };
    const effectLabel = (type: string) => t('properties:dialogue.effects.' + type, { defaultValue: TEXT_EFFECT_FALLBACK_LABELS[type] || type });
    return <EffectDialog title={label} onClose={onClose} footer={<>
        <button type="button" className={button} onClick={onClose}>{t('textEffects.cancel', 'Cancel')}</button>
        <button type="button" className={button} disabled={!!issue || stale || extraIssue} onClick={() => onApply(draft)}>{t('textEffects.apply', 'Apply')}</button>
    </>}>
        {options}
        {extraIssue && <p role="alert" className="text-sm text-amber-400">{t('selectedEffects.budget')}</p>}
        <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(240px,0.8fr)]"><div className="space-y-3 min-w-0">
        {stale && <p role="alert" className="text-sm text-amber-400">{t('textEffects.stale', 'Effects changed elsewhere. Close and reopen this editor.')}</p>}
        {!editable && <div className="space-y-2"><p className="text-sm">{t('textEffects.unsupported', 'These effects cannot be edited here. Keep them, or start fresh.')}</p>
            <button type="button" className={button} onClick={() => setDraft({ version: 1, effects: [] })}>{t('textEffects.fresh', 'Start fresh')}</button></div>}
        {editable && <>
            {rows.map((row, index) => <fieldset key={row.id} className="rounded-lg border border-[var(--border-default)] p-3 space-y-2">
                <legend className="px-1 text-sm font-semibold">{index + 1}. {effectLabel(row.type)}</legend>
                <div className="flex flex-wrap items-center gap-2">
                    <label className="text-sm flex items-center gap-2"><input type="checkbox" checked={row.enabled !== false} onChange={e => update(row.id, { enabled: e.target.checked })} />{t('textEffects.enabled', 'Enabled')}</label>
                    <button type="button" className={button} disabled={index === 0} aria-label={t('textEffects.up', 'Move up')} onClick={() => move(index, -1)}>↑</button>
                    <button type="button" className={button} disabled={index === rows.length - 1} aria-label={t('textEffects.down', 'Move down')} onClick={() => move(index, 1)}>↓</button>
                    <button type="button" className={button} onClick={() => setRows(rows.filter(r => r.id !== row.id))}>{t('textEffects.remove', 'Remove')}</button>
                </div>
                <label className="block text-sm">{t('textEffects.effect', 'Effect')}<Select value={row.type} onChange={e => update(row.id, { type: e.target.value as TextEffectName })}>
                    {TEXT_EFFECT_TYPES.map(type => <option key={type} value={type}>{effectLabel(type)}</option>)}
                </Select></label>
                <div className="grid grid-cols-2 gap-3">
                    {!isRampEffect(row.type) && <NumberField label={t('textEffects.speed', 'Speed')} value={row.speed} mode="optional" default={1} unit="x" min={.1} max={5} step={.1} onChange={value => update(row.id, { speed: value })} />}
                    {row.type !== 'rainbow' && <NumberField label={t('textEffects.strength', 'Strength')} value={row.intensity} mode="optional" default={1} unit="x" min={0} max={3} step={.1} onChange={value => update(row.id, { intensity: value })} />}
                </div>
            </fieldset>)}
            <div className="flex flex-wrap items-end gap-2"><label className="grow text-sm">{t('textEffects.add', 'Add effect')}<Select value={addType} onChange={e => setAddType(e.target.value as TextEffectName)}>
                {TEXT_EFFECT_TYPES.map(type => <option key={type} value={type}>{effectLabel(type)}</option>)}
            </Select></label><button type="button" className={button} disabled={limit} onClick={() => setRows([...rows, { id: crypto.randomUUID(), type: addType }])}>{t('textEffects.add', 'Add effect')}</button></div>
            {limit && <p className="text-sm">{t('textEffects.limit', 'Up to 8 effects, including disabled ones.')}</p>}
            {rows.filter(row => row.enabled !== false && row.type === 'rainbow').length > 1 && <p className="text-sm">{t('textEffects.colorOrder', 'The last enabled Rainbow controls the colors.')}</p>}
            {!!issue && <div role="alert" className="space-y-2 text-sm text-amber-400"><p>{issue === 'limit' ? t('textEffects.limit', 'Up to 8 effects, including disabled ones.') : issue === 'speed' || issue === 'intensity' ? t('textEffects.bounds', 'Check the values: speed 0.1–5, strength 0–3.') : t('textEffects.unsupported', 'These effects cannot be edited here. Keep them, or start fresh.')}</p><button type="button" className={button} onClick={() => setDraft({ version: 1, effects: [] })}>{t('textEffects.fresh', 'Start fresh')}</button></div>}
        </>}
        </div><div className="space-y-3 min-w-0 md:sticky md:top-0 self-start">
        {sample.hasInline && <p className="text-sm">{t('textEffects.inline', 'Effects on individual words still apply.')}</p>}
        <EffectSample sample={previewSample} source={previewFields} suspended={preview} />
        <button type="button" className={button} onClick={() => setPreview(true)}>{t('textEffects.larger', 'Larger preview')}</button>
        </div></div>
        {preview && <EffectDialog title={t('textEffects.preview', 'Text preview')} preview onClose={() => setPreview(false)}><EffectSample sample={previewSample} source={previewFields} large /></EffectDialog>}
    </EffectDialog>;
}

export function TextEffectEditor({ label, source, inherited, line = false, sample, onChange }: { key?: string; label: string; source: TextEffectSource; inherited?: TextEffectSource; line?: boolean; sample: Sample; onChange: Change }) {
    const { t } = useTranslation('ui'), id = useId();
    const [editing, setEditing] = useState(false), [preview, setPreview] = useState(false), [sampleOpen, setSampleOpen] = useState(false);
    const mode = effectMode(source, line), fingerprint = effectFingerprint(source, inherited);
    const choose = (next: EffectMode) => { if (next === 'custom') setEditing(true); else if (next !== mode) onChange(textEffectEdit(next)); };
    return <section data-text-effect-editor className="space-y-2 rounded-lg border border-[var(--border-subtle)] p-3 text-sm" aria-labelledby={id}>
        <h4 id={id} className="font-semibold">{label}</h4>
        <label className="block">{t('textEffects.use', 'Use')}<Select value={mode} onChange={e => choose(e.target.value as EffectMode)}>
            {line && <option value="inherit">{t('textEffects.inherit', 'Use character effects')}</option>}
            <option value="custom">{t('textEffects.custom', 'Custom effects')}</option>
            <option value="none">{line ? t('textEffects.noLine', 'No line effect') : t('textEffects.none', 'No effect')}</option>
        </Select></label>
        {mode !== 'none' && <p>{textEffectsSummary(source, inherited)}</p>}
        {sample.hasInline && <p>{t('textEffects.inline', 'Effects on individual words still apply.')}</p>}
        <div className="flex flex-wrap gap-2"><button type="button" className={button} onClick={() => setEditing(true)}>{mode === 'inherit' ? t('textEffects.customize', 'Customize this line') : t('textEffects.edit', 'Edit effects')}</button>
            <button type="button" className={button} aria-expanded={sampleOpen} onClick={() => setSampleOpen(!sampleOpen)}>{t('textEffects.preview', 'Text preview')}</button></div>
        {sampleOpen && <><EffectSample sample={sample} source={source} inherited={inherited} suspended={editing || preview} />
            <button type="button" className={button} onClick={() => setPreview(true)}>{t('textEffects.larger', 'Larger preview')}</button></>}
        {editing && <EffectDraft source={source} inherited={inherited} sample={sample} label={label} fingerprint={fingerprint} onClose={() => setEditing(false)} onApply={stack => { const patch = textEffectEdit('custom', stack); if (effectFingerprint(patch, inherited) !== fingerprint) onChange(patch); setEditing(false); }} />}
        {preview && <EffectDialog title={t('textEffects.preview', 'Text preview')} preview onClose={() => setPreview(false)}><EffectSample sample={sample} source={source} inherited={inherited} large /></EffectDialog>}
    </section>;
}

export function DialogueEffectsEditor({ command, project, onChange }: { command: DialogueCommand; project: VNProject; onChange: Change }) {
    const { t } = useTranslation('ui'), character = effectSampleCharacter(project, command);
    const sample = useMemo(() => prepareEffectSample(project, character, command.text || t('textEffects.sample', 'A new story begins.'), false, command.textEffectGroups), [project, character, command.text, command.textEffectGroups, t]);
    return <TextEffectEditor key={command.id} label={t('textEffects.title', 'Text effects')} line source={command} inherited={character} sample={sample} onChange={onChange} />;
}

export function DialogueTextPreview({ command, project, onClose }: { command: DialogueCommand; project: VNProject; onClose: () => void }) {
    const { t } = useTranslation('ui'), character = effectSampleCharacter(project, command);
    const sample = useMemo(() => prepareEffectSample(project, character, command.text || t('textEffects.sample'), false, command.textEffectGroups), [project, character, command.text, command.textEffectGroups, t]);
    return <EffectDialog title={t('textEffects.preview')} preview onClose={onClose}><EffectSample sample={sample} source={command} inherited={character} large /></EffectDialog>;
}

export function CharacterTextEffectsEditor({ character, project, onChange }: { character: VNCharacter; project: VNProject; onChange: (patch: Partial<VNCharacter>) => void }) {
    const { t } = useTranslation('ui');
    const body = useMemo(() => prepareEffectSample(project, character, t('textEffects.sample', 'A new story begins.')), [project, character, t]);
    const name = useMemo(() => prepareEffectSample(project, character, character.name || t('textEffects.sample', 'A new story begins.'), true), [project, character, t]);
    return <div className="space-y-3">
        <TextEffectEditor key={character.id + ':body'} label={t('textEffects.lines', 'Dialogue text')} source={{ textEffect: character.textEffect, textEffects: character.textEffects }} sample={body}
            onChange={patch => onChange({ textEffect: patch.textEffect, textEffects: patch.textEffectDisabled ? { version: 1, effects: [] } : patch.textEffects })} />
        <TextEffectEditor key={character.id + ':name'} label={t('textEffects.name', 'Name')} source={{ textEffect: character.nameTextEffect, textEffects: character.nameTextEffects }} sample={name}
            onChange={patch => onChange({ nameTextEffect: patch.textEffect, nameTextEffects: patch.textEffectDisabled ? { version: 1, effects: [] } : patch.textEffects })} />
    </div>;
}
