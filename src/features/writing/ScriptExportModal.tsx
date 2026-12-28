import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useProject } from '../../contexts/ProjectContext';
import { exportScript, toDocx, toMarkdown, toText, type ExportKind } from './scriptExport';
import { useModalFocus } from '../../components/ui/useModalFocus';
import { actionLabel } from '../../utils/actionMeta';
import { downloadBlob } from '../../utils/gameBundler';

type Format = 'docx' | 'md' | 'txt';

export function ScriptExportModal({ onClose, startSceneId }: { onClose: () => void; startSceneId?: string }) {
    const { project } = useProject();
    const { t } = useTranslation(['scenes', 'commands', 'ui']);
    const { t: tUi } = useTranslation('ui');
    const dialogRef = useModalFocus(true, onClose);
    const scenes = Object.values(project.scenes) as Array<{ id: string; name: string }>;
    const [picked, setPicked] = useState<Set<string>>(() => new Set(scenes.map(s => s.id)));
    const [kind, setKind] = useState<ExportKind>('script');
    const [numbered, setNumbered] = useState(false);
    const [format, setFormat] = useState<Format>('docx');
    const [status, setStatus] = useState('');

    const words = {
        narrator: t('quickLines.narrator', 'Narrator'), player: t('ui:dialogueAction.player', 'Player’s Character'), otherwiseIf: t('scriptExport.otherwiseIf', 'otherwise if'), otherwise: t('scriptExport.otherwise', 'otherwise'),
        endIf: t('scriptExport.endIf', 'end if'), lineN: (n: number) => t('scriptExport.lineN', 'line {{n}}', { n }),
        linesBy: (name: string, count: number) => t('scriptExport.linesBy', '{{name}} ({{count}})', { name, count }),
        commandName: (type: string) => t('commands:names.' + type, type.replace(/([A-Z])/g, ' $1').trim()), actionName: (type: string) => actionLabel(type, tUi),
        timeLimit: t('scriptExport.timeLimit', 'time limit'), noAnswer: t('scriptExport.noAnswer', 'when no answer fits'), ownTransition: t('scriptExport.ownTransition', 'its own transition'),
        looped: t('scriptExport.looped', 'on a loop'), once: t('scriptExport.once', 'plays once'),
        sceneRule: t('scriptExport.sceneRule', 'This scene only plays if'),
        events: t('ui:wordCount.events', 'Common events'), phone: t('ui:inGameUi.phone', 'Phone'), elsewhere: t('scriptExport.elsewhere', 'Buttons, screens and more'),
    };
    const ids = scenes.filter(s => picked.has(s.id)).map(s => s.id);
    const paragraphs = useMemo(() => exportScript(project, ids, kind, words, numbered && kind !== 'script'), [project, ids.join(','), kind, numbered]);
    const asText = format === 'md' ? toMarkdown : toText;
    const preview = useMemo(() => asText(paragraphs.slice(0, 60)), [paragraphs, asText]);
    const left = kind === 'script' ? t('scriptExport.scriptLeft', 'Not in it: positions, poses, effects, voices, volume, timing, thought bubbles, and how boxes and buttons look. Lines with a star (*) are only a reminder: importing lists them, and you add them again by hand.')
        : kind === 'lines' ? t('scriptExport.linesLeft', 'Lines in common events, buttons, screens and phones aren’t in it. “Lines by character” has the spoken ones.')
        : ids.length === scenes.length ? t('scriptExport.voiceAll', 'Common events, phone calls, buttons and screens are in it too. Text messages only if they have a voice.')
        : t('scriptExport.voiceSome', 'Tick all scenes to get the lines of common events, phones, buttons and screens too.');

    const save = async () => {
        setStatus('');
        const base = `${(project.title || 'story').replace(/[^\w.-]+/g, '_')}_${kind === 'voice' ? 'voice' : kind === 'lines' ? 'lines' : 'script'}`;
        const data: Uint8Array | string = format === 'docx' ? await toDocx(paragraphs, project.title || '') : asText(paragraphs);
        const api = (window as any).electronAPI;
        if (api?.saveProjectToPath) {
            const r = await api.saveProjectToPath(typeof data === 'string' ? new TextEncoder().encode(data) : data, `${base}.${format}`, undefined, format);
            if (r?.success) { setStatus(t('scriptExport.saved', 'Saved.')); return; }
            if (!r?.canceled) setStatus(t('scriptExport.failed', 'It couldn’t be saved.'));
            return;
        }
        downloadBlob(new Blob([data as BlobPart], { type: format === 'docx' ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' : 'text/plain;charset=utf-8' }), `${base}.${format}`);
    };

    const btn = 'px-3 py-1.5 rounded-md text-sm font-medium border border-[var(--border-subtle)] hover:border-[var(--accent-cyan)]/60 disabled:opacity-40';
    const radio = (value: ExportKind, label: string, hint: string) => <label className="flex items-start gap-2 text-sm cursor-pointer">
        <input type="radio" name="script-export-kind" checked={kind === value} onChange={() => setKind(value)} className="mt-1" data-testid={'script-export-' + value} />
        <span><span className="font-medium">{label}</span><span className="block text-xs text-[var(--text-secondary)]">{hint}</span></span></label>;

    return <div className="fixed inset-0 bg-black/60 z-[60] flex items-center justify-center p-4" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
        <div ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label={t('scriptExport.title', 'Export the script')} data-testid="script-export"
            className="outline-none bg-[var(--bg-secondary)] border border-[var(--border-default)] rounded-lg shadow-2xl w-full max-w-5xl max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border-subtle)]">
                <h2 className="text-lg font-semibold">{t('scriptExport.title', 'Export the script')}</h2>
                <button type="button" className="text-xl leading-none px-2" aria-label={t('scriptImport.close', 'Close')} onClick={onClose}>×</button>
            </div>
            <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-2 gap-4 p-4 overflow-hidden">
                <div className="flex flex-col gap-3 min-h-0 overflow-y-auto">
                    <div className="space-y-2">
                        {radio('script', t('scriptExport.kindScript', 'The script'), t('scriptExport.kindScriptHint', 'Lines, choices and stage directions, written so you can edit it and import it again.'))}
                        {radio('lines', t('scriptExport.kindLines', 'Just the lines'), t('scriptExport.kindLinesHint', 'What’s said and the choices, for proofreading.'))}
                        {radio('voice', t('scriptExport.kindVoice', 'Lines by character'), t('scriptExport.kindVoiceHint', 'Every spoken line grouped by character, with its scene and line number, for voice actors.'))}
                    </div>
                    {kind !== 'script' && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={numbered || kind === 'voice'} disabled={kind === 'voice'} onChange={e => setNumbered(e.target.checked)} />{t('scriptExport.numbered', 'Number the lines')}</label>}
                    <p className="text-xs text-[var(--text-secondary)]" data-testid="script-export-left">{left}</p>
                    <label className="text-sm">{t('scriptExport.format', 'File type')}
                        <select className="ml-2 rounded-md bg-[var(--bg-tertiary)] border border-[var(--border-subtle)] px-2 py-1 text-sm" value={format} onChange={e => setFormat(e.target.value as Format)} data-testid="script-export-format">
                            <option value="docx">{t('scriptExport.docx', 'Word (.docx)')}</option>
                            <option value="md">{t('scriptExport.md', 'Markdown (.md)')}</option>
                            <option value="txt">{t('scriptExport.txt', 'Text (.txt)')}</option>
                        </select></label>
                    <div className="text-sm">
                        <div className="flex items-center gap-3 mb-1"><span className="font-medium">{t('scriptExport.scenes', 'Scenes')}</span>
                            <button type="button" className="text-xs underline" onClick={() => setPicked(new Set(scenes.map(s => s.id)))}>{t('scriptExport.all', 'All')}</button>
                            <button type="button" className="text-xs underline" onClick={() => setPicked(new Set(startSceneId ? [startSceneId] : []))}>{t('scriptExport.onlyThis', 'Only the open scene')}</button></div>
                        <div className="max-h-48 overflow-y-auto rounded-md border border-[var(--border-subtle)] p-1.5 space-y-0.5">
                            {scenes.map(s => <label key={s.id} className="flex items-center gap-2 text-xs"><input type="checkbox" checked={picked.has(s.id)}
                                onChange={e => { const next = new Set(picked); if (e.target.checked) next.add(s.id); else next.delete(s.id); setPicked(next); }} />{s.name}</label>)}
                        </div>
                    </div>
                </div>
                <div className="flex flex-col min-h-0 gap-1">
                    <div className="text-xs text-[var(--text-secondary)]">{t('scriptExport.preview', 'The start of it:')}</div>
                    <pre className="flex-1 min-h-[240px] overflow-auto rounded-md bg-[var(--bg-tertiary)] border border-[var(--border-subtle)] p-2 text-xs whitespace-pre-wrap" data-testid="script-export-preview">{preview}</pre>
                </div>
            </div>
            <div className="flex items-center justify-end gap-2 px-4 py-3 border-t border-[var(--border-subtle)]">
                {status && <span role="status" className="text-xs text-[var(--text-secondary)] mr-auto">{status}</span>}
                <button type="button" className={btn} onClick={onClose}>{t('scriptImport.cancel', 'Cancel')}</button>
                <button type="button" className={btn + ' bg-[var(--accent-cyan)]/25'} disabled={!ids.length} onClick={() => { void save(); }} data-testid="script-export-save">{t('scriptExport.save', 'Save…')}</button>
            </div>
        </div>
    </div>;
}
