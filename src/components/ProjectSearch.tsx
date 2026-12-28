import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useProject } from '../contexts/ProjectContext';
import { useRememberedState } from '../hooks/useRememberedState';
import { projectSearchEntries, searchProject } from '../utils/projectSearch';
import { openReferenceLocation, referenceLocation } from '../utils/referencePresentation';
import { useModalFocus } from './ui/useModalFocus';
import { findMatches, matchSnippet, replaceUpdate } from '../features/writing/findReplace';

const matchKey = (path: (string | number)[]) => JSON.stringify(path);

export default function ProjectSearch({onClose}: {onClose: () => void}) {
    const {project, dispatch} = useProject(), {t} = useTranslation('ui');
    const [query,setQuery] = useRememberedState<string>(project.id,'projectSearch.query',r => r ?? '');
    const [kind,setKind] = useRememberedState<string>(project.id,'projectSearch.kind',r => r ?? '');
    const [replacing,setReplacing] = useRememberedState<boolean>(project.id,'projectSearch.replacing',r => r === true);
    const [replaceWith,setReplaceWith] = useState('');
    const [matchCase,setMatchCase] = useState(false);
    const [wholeWords,setWholeWords] = useState(false);
    const [unticked,setUnticked] = useState<Set<string>>(new Set());
    const [done,setDone] = useState<number | null>(null);
    const entries = useMemo(() => projectSearchEntries(project),[project]);
    const results = useMemo(() => searchProject(entries,query,kind),[entries,query,kind]);
    const opts = {matchCase, wholeWords};
    const matches = useMemo(() => replacing ? findMatches(project,query,replaceWith,opts).filter(m => !kind || String(m.site.path[0]) === kind) : [],
        [replacing,project,query,replaceWith,matchCase,wholeWords,kind]);
    const changeable = matches;
    const chosen = changeable.filter(m => !unticked.has(matchKey(m.site.path)));
    const times = chosen.reduce((n,m) => n + m.count, 0);
    const resetTicks = () => { setUnticked(new Set()); setDone(null); };
    const replaceChosen = () => {
        if (!chosen.length) return;
        const {patch, changed} = replaceUpdate(project, chosen);
        if (changed) dispatch({type:'UPDATE_PROJECT', payload:patch} as any);
        setUnticked(new Set());
        setDone(changed);
    };
    const ref = useModalFocus(true,onClose);
    const field = 'p-2 bg-[var(--bg-primary)]';
    return <div className="fixed inset-0 z-[50000] bg-black/70 flex items-center justify-center p-2">
        <div ref={ref} role="dialog" aria-modal="true" aria-label={replacing ? t('findReplace.title','Find and replace') : t('f10.find','Find in project')} className="bg-[var(--bg-secondary)] rounded-xl p-4 w-full max-w-2xl max-h-[90dvh] flex flex-col gap-3">
            <div className="flex justify-between gap-2 items-center">
                <h2>{replacing ? t('findReplace.title','Find and replace') : t('f10.find','Find in project')}</h2>
                <div className="flex gap-2">
                    <button onClick={() => { setReplacing(!replacing); resetTicks(); }} aria-pressed={replacing} data-testid="find-replace-toggle" className="px-2 py-1 rounded border border-[var(--border-default)]">
                        {replacing ? t('findReplace.justFind','Just find') : t('findReplace.open','Replace…')}
                    </button>
                    <button onClick={onClose}>{t('common:close','Close')}</button>
                </div>
            </div>
            <input autoFocus type="search" value={query} onChange={e => { setQuery(e.target.value); resetTicks(); }}
                aria-label={replacing ? t('findReplace.find','Find') : t('f10.search','Search names, dialogue and descriptions')}
                placeholder={replacing ? t('findReplace.findPlaceholder','Find this text…') : t('f10.search','Search names, dialogue and descriptions')} className={field} />
            {replacing && <>
                <input type="text" value={replaceWith} onChange={e => { setReplaceWith(e.target.value); setDone(null); }} data-testid="replace-with"
                    aria-label={t('findReplace.with','Replace with')} placeholder={t('findReplace.withPlaceholder','Replace with…')} className={field} />
                <div className="flex flex-wrap gap-4 text-sm">
                    <label className="flex items-center gap-1.5"><input type="checkbox" checked={matchCase} onChange={e => { setMatchCase(e.target.checked); resetTicks(); }} />{t('findReplace.matchCase','Match capitals')}</label>
                    <label className="flex items-center gap-1.5"><input type="checkbox" checked={wholeWords} onChange={e => { setWholeWords(e.target.checked); resetTicks(); }} />{t('findReplace.wholeWords','Whole words only')}</label>
                </div>
            </>}
            <select value={kind} onChange={e => { setKind(e.target.value); resetTicks(); }} aria-label={t('f10.searchArea','Search area')} className={field}>
                <option value="">{t('f10.allAreas','All areas')}</option>
                {[...new Set<string>(entries.map(e=>e.kind))].sort().map(key=><option key={key} value={key}>{t('f10.area.'+key,key.replace(/([a-z])([A-Z])/g,'$1 $2'))}</option>)}
            </select>
            {!replacing && <>
                <p role="status">{t('f10.results','{{count}} results. Showing up to 100; narrow your search to see more.',{count:results.length})}</p>
                <div className="overflow-auto min-h-0 space-y-1">{results.slice(0,100).map((entry,index)=><button key={JSON.stringify(entry.path)+index} className="block w-full text-left p-2 rounded border border-[var(--border-default)] break-words" onClick={()=>openReferenceLocation(entry.path,onClose)}><strong className="block">{referenceLocation(project,entry.path,t)}</strong><span className="block text-sm text-[var(--text-secondary)]">{entry.text.slice(0,240)}</span></button>)}</div>
            </>}
            {replacing && <>
                <p role="status" data-testid="replace-status">
                    {done !== null
                        ? t('findReplace.done','Places changed: {{count}}. Press Ctrl+Z to put them back.',{count:done})
                        : !query
                            ? t('findReplace.hint','Type what to find. You can untick any place before replacing.')
                            : t('findReplace.found','Places found: {{count}}',{count:changeable.length})}
                </p>
                <div className="overflow-auto min-h-0 space-y-1" data-testid="replace-list">
                    {changeable.map(m => {
                        const key = matchKey(m.site.path), on = !unticked.has(key), snip = matchSnippet(m.site.value,query,opts);
                        return <div key={key} className="flex items-start gap-2 p-2 rounded border border-[var(--border-default)]">
                            <input type="checkbox" className="mt-1" checked={on} aria-label={referenceLocation(project,m.site.path,t)} onChange={() => setUnticked(prev => { const next = new Set(prev); if (on) next.add(key); else next.delete(key); return next; })} />
                            <div className="min-w-0 flex-1 break-words">
                                <button className="block text-left font-bold hover:underline" onClick={()=>openReferenceLocation(m.site.path,onClose)}>{referenceLocation(project,m.site.path,t)}{m.count > 1 ? ` · ×${m.count}` : ''}</button>
                                {snip && <span className="block text-sm text-[var(--text-secondary)]">{snip.before}<del className="text-red-300">{snip.match}</del><ins className="text-emerald-300 no-underline ml-0.5">{replaceWith}</ins>{snip.rest}</span>}
                            </div>
                        </div>;
                    })}
                </div>
                <div className="flex justify-end">
                    <button onClick={replaceChosen} disabled={!chosen.length} data-testid="replace-apply" className="px-3 py-1.5 rounded bg-[var(--accent-purple,#7c3aed)] text-white disabled:opacity-40">
                        {t('findReplace.apply','Replace ticked ({{count}})',{count:chosen.length})}{times > chosen.length ? ` (×${times})` : ''}
                    </button>
                </div>
            </>}
        </div>
    </div>;
}
