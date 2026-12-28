import React, { useMemo, useState, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import type { VNProject } from '../../types/project';
import type { VNID } from '../../types';
import { CommandType } from '../scene/types';
import { FilmIcon, VariablesIcon } from '../../components/icons';
import { resolveBoolLabels } from '../variables/booleanLabels';
import { resolveBand } from '../variables/bands';
import { describeConditions } from '../../utils/conditionLogic';
import type { TestLog, TestLogEntry } from './testLog';

export interface TestPlayToolsProps {
    project: VNProject;
    location: { sceneName?: string | null; step?: { at: number; total: number } | null; menuNames: string[]; hudNames: string[] };
    playing: boolean;
    liveVars: Record<VNID, string | number | boolean>;
    setVariable: (id: VNID, value: string | number | boolean) => void;
    goToScene: (sceneId: VNID) => void;
    goToLabel: (label: string) => void;
    skipToChoice: () => void;
    skipping: boolean;
    log: TestLog;
    controls?: () => React.ReactNode;
}

const chip = (on: boolean) => `flex items-center gap-1.5 pl-2 pr-2.5 py-1.5 rounded-lg text-xs font-medium transition-all border shadow-lg ${on
    ? 'bg-sky-500/90 border-sky-400/60 text-white' : 'bg-slate-800/80 border-slate-600/60 text-slate-100 hover:bg-slate-700/90'}`;
const panel = 'bg-black/85 backdrop-blur-sm p-2.5 rounded-lg text-xs w-full border border-white/10 shadow-xl';
const field = 'w-full rounded bg-slate-800 border border-slate-600 px-1.5 py-1 text-xs text-white outline-none focus:border-sky-400';

export function TestPlayTools(p: TestPlayToolsProps) {
    const { t } = useTranslation('ui');
    const [open, setOpen] = useState<Record<string, boolean>>({});
    const toggle = (k: string) => setOpen(o => ({ ...o, [k]: !o[k] }));
    return <div className="flex flex-col items-start gap-2 w-full" data-testid="test-play-tools">
        <div className="flex flex-wrap gap-1.5">
            <button className={chip(!!open.vars)} onClick={() => toggle('vars')} title={t('testTools.variablesTitle', 'Watch and change your variables while you test. Only in the editor.')} data-testid="test-tools-vars">
                <VariablesIcon className="w-4 h-4 flex-shrink-0" /><span>{t('testTools.variables', 'Variables')}</span></button>
            <button className={chip(!!open.loc)} onClick={() => toggle('loc')} title={t('testTools.locationTitle', 'Which scene, step and screens you’re looking at. Only in the editor.')} data-testid="test-tools-loc">
                <FilmIcon className="w-4 h-4 flex-shrink-0" /><span>{t('testTools.location', 'Location')}</span></button>
            <button className={chip(!!open.go)} onClick={() => toggle('go')} title={t('testTools.goToTitle', 'Jump to any scene or label. Your variables stay as they are.')} data-testid="test-tools-go">
                <span>↪</span><span>{t('testTools.goTo', 'Go to')}</span></button>
            <button className={chip(!!open.why)} onClick={() => toggle('why')} title={t('testTools.whyTitle', 'The last conditions the game checked, and what they decided.')} data-testid="test-tools-why">
                <span>?</span><span>{t('testTools.why', 'Why?')}</span></button>
            {p.controls && <button className={chip(!!open.controls)} onClick={() => toggle('controls')} title={t('testTools.controlsTitle', 'Your keys and movements, and why one is off right now.')} aria-expanded={!!open.controls} data-testid="test-tools-controls">
                <span>⌨</span><span>{t('playerControls.diagnostics', 'Check controls')}</span></button>}
            <button className={chip(p.skipping)} disabled={!p.playing} onClick={p.skipToChoice} title={t('testTools.skipTitle', 'Runs quickly through the story until the next choice or text box.')} data-testid="test-tools-skip">
                <span>⏭</span><span>{p.skipping ? t('testTools.skipping', 'Skipping…') : t('testTools.skip', 'Skip to next choice')}</span></button>
        </div>
        {open.loc && <LocationPanel {...p} />}
        {open.go && <GoToPanel {...p} />}
        {open.why && <WhyPanel {...p} />}
        {open.controls && p.controls && <div className={panel + ' max-h-[50vh] overflow-y-auto text-white'} data-testid="test-tools-controls-panel">{p.controls()}</div>}
        {open.vars && <VariablesPanel {...p} />}
    </div>;
}

function LocationPanel({ location }: TestPlayToolsProps) {
    const { t } = useTranslation('ui');
    const row = (label: string, value: React.ReactNode) => <li className="flex items-baseline justify-between gap-3"><span className="text-slate-400 flex-shrink-0">{label}</span><span className="text-white text-right truncate">{value}</span></li>;
    const { sceneName, step, menuNames, hudNames } = location;
    return <div className={panel}><ul className="space-y-1">
        {sceneName && row(t('testTools.scene', 'Scene'), sceneName)}
        {step && row('', <span className="text-slate-400 font-normal">{t('testTools.step', 'step {{at}} of {{total}}', step)}</span>)}
        {menuNames.length > 0 && row(t('testTools.screens', 'Screens'), menuNames.join(' → '))}
        {hudNames.length > 0 && row(t('testTools.overlays', 'On top of the story'), hudNames.join(' → '))}
        {!sceneName && !menuNames.length && !hudNames.length && <li className="text-slate-400 italic">{t('testTools.nothing', 'Nothing playing yet.')}</li>}
    </ul></div>;
}

function GoToPanel({ project, playing, goToScene, goToLabel }: TestPlayToolsProps) {
    const { t } = useTranslation('ui');
    const [q, setQ] = useState('');
    const scenes = useMemo(() => Object.values(project.scenes).map(s => ({ id: s.id, name: s.name,
        labels: s.commands.filter(c => c.type === CommandType.Label).map(c => (c as any).labelId as string).filter(Boolean) })), [project.scenes]);
    const has = (s: string) => s.toLowerCase().includes(q.trim().toLowerCase());
    const shown = scenes.filter(s => !q.trim() || has(s.name) || s.labels.some(has));
    if (!playing) return <div className={panel}><p className="text-slate-400 italic">{t('testTools.notPlaying', 'Start the game first, then jump anywhere.')}</p></div>;
    return <div className={panel + ' max-h-[50vh] overflow-y-auto'} data-testid="test-tools-go-panel">
        <input autoFocus className={field + ' mb-1.5'} value={q} onChange={e => setQ(e.target.value)} placeholder={t('testTools.goToSearch', 'Find a scene or label')} />
        <ul className="space-y-0.5">
            {shown.map(s => <li key={s.id}>
                <button className="w-full text-left px-1.5 py-0.5 rounded hover:bg-sky-600/60 text-white truncate" onClick={() => goToScene(s.id)}>{s.name}</button>
                {s.labels.length > 0 && <ul className="ml-3">{s.labels.filter(l => !q.trim() || has(l) || has(s.name)).map(l =>
                    <li key={l}><button className="w-full text-left px-1.5 py-0.5 rounded hover:bg-sky-600/60 text-slate-300 truncate" onClick={() => goToLabel(l)}>🏷 {l}</button></li>)}</ul>}
            </li>)}
        </ul>
    </div>;
}

function WhyPanel({ project, log }: TestPlayToolsProps) {
    const { t } = useTranslation(['ui', 'commands']);
    const entries = useSyncExternalStore(log.subscribe, log.snapshot);
    const value = (e: TestLogEntry, id: string) => {
        const v = project.variables[id] as any, raw = e.values[id];
        if (!v) return '?';
        if (v.type === 'boolean') { const bl = resolveBoolLabels(v, t('testTools.yes', 'Yes'), t('testTools.no', 'No')); return raw ? bl.yes : bl.no; }
        return raw === undefined || raw === '' ? '—' : String(raw);
    };
    const what = (e: TestLogEntry) => e.kind === 'branch'
        ? (e.section === 'else' ? t('testTools.otherwise', 'Otherwise, in “{{name}}”', { name: e.branchName }) : e.section === 'elseIf' ? t('testTools.otherwiseIf', 'Otherwise if, in “{{name}}”', { name: e.branchName }) : t('testTools.branch', 'Branch “{{name}}”', { name: e.branchName }))
        : t('commands:names.' + e.commandType, e.commandType ?? '');
    return <div className={panel + ' max-h-[50vh] overflow-y-auto'} data-testid="test-tools-why-panel">
        {!entries.length ? <p className="text-slate-400 italic">{t('testTools.whyEmpty', 'No conditions checked yet. They show here as the story checks them.')}</p>
            : <ul className="space-y-1.5">{entries.map(e => <li key={e.id} className="leading-snug">
                <div className="flex items-baseline gap-1.5"><span className={e.met ? 'text-emerald-400' : 'text-rose-400'}>{e.met ? '✔' : '✘'}</span>
                    <span className="text-white font-medium truncate">{what(e)}</span><span className="text-slate-500 truncate">· {e.sceneName}</span></div>
                {e.conditions.length > 0 && <div className="ml-4 text-slate-300">{describeConditions(e.conditions, project.variables as any, project.characters as any)} → <span className={e.met ? 'text-emerald-400' : 'text-rose-400'}>{e.met ? t('testTools.yes', 'Yes') : t('testTools.no', 'No')}</span></div>}
                {Object.keys(e.values).length > 0 && <div className="ml-4 text-slate-500">{Object.keys(e.values).map(id => `${(project.variables[id] as any)?.name ?? '?'} = ${value(e, id)}`).join(' · ')}</div>}
            </li>)}</ul>}
    </div>;
}

function VariablesPanel({ project, liveVars, setVariable }: TestPlayToolsProps) {
    const { t } = useTranslation('ui');
    const [q, setQ] = useState('');
    const [editing, setEditing] = useState<{ id: string; text: string } | null>(null);
    const defs = Object.values(project.variables) as any[];
    if (!defs.length) return <div className={panel}><p className="text-slate-400 italic">{t('testTools.noVariables', 'No variables yet. Add some in the Variables tab.')}</p></div>;
    const scopeColor: Record<string, string> = { local: 'bg-emerald-400', global: 'bg-sky-400', persistent: 'bg-amber-400' };
    const btn = 'w-5 h-5 flex items-center justify-center rounded bg-slate-700 hover:bg-sky-600 active:bg-sky-500 text-white leading-none transition-colors';
    const shown = defs.filter(d => !q.trim() || (d.name || '').toLowerCase().includes(q.trim().toLowerCase()));
    const clamp = (def: any, n: number) => { let r = n; if (typeof def.min === 'number') r = Math.max(def.min, r); if (typeof def.max === 'number') r = Math.min(def.max, r); return r; };
    const commit = (def: any) => {
        if (!editing) return;
        if (def.type === 'number') { const n = Number(editing.text.replace(',', '.')); if (editing.text.trim() !== '' && Number.isFinite(n)) setVariable(def.id, clamp(def, n)); }
        else setVariable(def.id, editing.text);
        setEditing(null);
    };
    return <div className={panel + ' max-h-[60vh] overflow-y-auto'} data-testid="test-tools-vars-panel">
        <p className="text-[10px] text-slate-500 mb-1.5">{t('testTools.varHint', 'Click a value to type a new one. −/＋ and Flip change it straight away.')}</p>
        {defs.length > 10 && <input className={field + ' mb-1.5'} value={q} onChange={e => setQ(e.target.value)} placeholder={t('testTools.varSearch', 'Find a variable')} />}
        <ul className="space-y-1">{shown.map(def => {
            const raw = def.id in liveVars ? liveVars[def.id] : def.defaultValue;
            const isNum = def.type === 'number', isBool = def.type === 'boolean';
            const bl = resolveBoolLabels(def, t('testTools.yes', 'Yes'), t('testTools.no', 'No'));
            const band = isNum ? resolveBand(def, raw) : null;
            const display = isBool ? (raw ? bl.yes : bl.no) : String(raw);
            return <li key={def.id} className="flex items-center justify-between gap-3">
                <span className="flex items-center gap-1.5 min-w-0">
                    <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${scopeColor[def.scope || 'global'] || 'bg-slate-400'}`} />
                    {def.icon && <span className="flex-shrink-0">{def.icon}</span>}
                    <span className="text-slate-300 truncate" title={def.description || def.name}>{def.name}</span>
                </span>
                <span className="flex items-center gap-1 flex-shrink-0">
                    {band && <span className="px-1.5 py-0.5 rounded-full text-[10px] leading-none whitespace-nowrap" style={{ background: `color-mix(in srgb, ${band.color ?? '#94a3b8'} 25%, transparent)`, color: band.color ?? '#cbd5e1' }}>{band.icon ? `${band.icon} ` : ''}{band.name}</span>}
                    {isNum && <button title="−1" className={btn} onClick={() => setVariable(def.id, clamp(def, (Number(raw) || 0) - 1))}>−</button>}
                    {editing?.id === def.id
                        ? <input autoFocus className="w-20 rounded bg-slate-800 border border-sky-400 px-1 py-0.5 text-xs text-white font-mono outline-none" value={editing.text} inputMode={isNum ? 'decimal' : undefined}
                            onChange={e => setEditing({ id: def.id, text: e.target.value })} onBlur={() => commit(def)}
                            onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); commit(def); } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setEditing(null); } }}
                            aria-label={t('testTools.typeValue', 'New value for {{name}}', { name: def.name })} data-testid={'test-tools-edit-' + def.id} />
                        : <button className="font-mono text-white text-right rounded hover:bg-slate-700 px-0.5 disabled:hover:bg-transparent" style={{ minWidth: '2.75rem' }} disabled={isBool}
                            title={isBool ? undefined : t('testTools.clickToType', 'Click to type a value')} onClick={() => !isBool && setEditing({ id: def.id, text: String(raw ?? '') })} data-testid={'test-tools-value-' + def.id}>{display}</button>}
                    {isNum && <button title="+1" className={btn} onClick={() => setVariable(def.id, clamp(def, (Number(raw) || 0) + 1))}>＋</button>}
                    {isBool && <button className="px-1.5 h-5 flex items-center justify-center rounded bg-slate-700 hover:bg-sky-600 active:bg-sky-500 text-white text-[10px] leading-none transition-colors" onClick={() => setVariable(def.id, !raw)}>{t('testTools.flip', 'Flip')}</button>}
                </span>
            </li>;
        })}</ul>
    </div>;
}
