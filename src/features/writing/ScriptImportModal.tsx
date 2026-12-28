import React, { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useProject } from '../../contexts/ProjectContext';
import { buildImport, docxText, parseScript, type ImportProblem } from './scriptImport';
import { endStoryCommand } from './storyEnd';
import { useModalFocus } from '../../components/ui/useModalFocus';
import { CommandType } from '../scene/types';

const drafts = new Map<string, string>();

const EXAMPLE = `# The cafe
[background Cafe]
[music Rainy day]
[show June smile]
June: You came!
You sit down across from her.
> Order coffee
    June: Good choice.
> Order tea
    June: Fancy.
    -> The walk home
[hide June]`;

export function ScriptImportModal({ onClose, onImported }: { onClose: () => void; onImported: (firstSceneId: string) => void }) {
    const { project, dispatch } = useProject();
    const { t, i18n } = useTranslation(['scenes', 'commands']);
    const [text, show] = useState(() => drafts.get(project.id) ?? '');
    const setText = (value: string) => { drafts.set(project.id, value); show(value); };
    const [endStory, setEndStory] = useState(false);
    const [fileError, setFileError] = useState('');
    const fileRef = useRef<HTMLInputElement>(null);
    const dialogRef = useModalFocus(true, onClose);

    const commandNames = useMemo(() => ['en', i18n.language].flatMap(lng => Object.values(CommandType).map(type => t('commands:names.' + type, { lng, defaultValue: type.replace(/([A-Z])/g, ' $1').trim() }))), [t, i18n.language]);
    const words = { choiceVariable: t('scriptImport.choiceVariable', 'Choice picked'), needsPicture: t('scriptImport.needsPicture', 'needs a picture'), commandNames };
    const result = useMemo(() => {
        if (!text.trim()) return null;
        try { return buildImport(project, parseScript(text, project.characters, t('scriptImport.defaultScene', 'Imported scene')), words); }
        catch { return null; }
    }, [text, project]);

    const openFile = async (file: File | undefined) => {
        setFileError('');
        if (!file) return;
        try {
            if (/\.docx$/i.test(file.name)) setText(await docxText(await file.arrayBuffer()));
            else if (/\.(txt|md|markdown|fountain)$/i.test(file.name) || file.type.startsWith('text/')) setText(await file.text());
            else setFileError(t('scriptImport.badFile', 'Open a .txt, .md or .docx file.'));
        } catch { setFileError(t('scriptImport.unreadable', 'That file couldn’t be read.')); }
    };
    const doImport = () => {
        if (!result || !result.sceneIds.length) return;
        const { patch, runsOn } = result;
        const scenes = endStory && runsOn ? { ...patch.scenes, [runsOn.id]: { ...runsOn, commands: [...runsOn.commands, endStoryCommand(`cmd-${Math.random().toString(36).substring(2, 9)}`)] } } : patch.scenes;
        dispatch({ type: 'UPDATE_PROJECT', payload: { ...patch, scenes } } as any);
        drafts.delete(project.id);
        onImported(result.sceneIds[0]);
        onClose();
    };
    const reason = (p: ImportProblem) => p.reason === 'jump' ? t('scriptImport.problemJump', 'no scene with that name') : p.reason === 'empty-option' ? t('scriptImport.problemOption', 'a choice option with no text') 
        : p.reason === 'command' ? t('scriptImport.problemCommand', 'add this again by hand') : p.reason === 'condition' ? t('scriptImport.problemCondition', 'set this condition again')
        : p.reason === 'end-if' ? t('scriptImport.problemEndIf', 'there’s no [end if] for it') : t('scriptImport.problemCue', 'not a cue Flourish knows');
    const lines = (heading: (count: number) => string, problems: ImportProblem[]) => problems.length > 0 && <div>
        <div className="font-semibold mb-1">{heading(new Set(problems.map(p => p.line)).size)}</div>
        <ul className="space-y-0.5 max-h-40 overflow-y-auto">
            {problems.map((p, i) => <li key={i}>{t('scriptImport.lineN', 'Line {{n}}', { n: p.line })}: <code>{p.text}</code> · {reason(p)}</li>)}
        </ul>
    </div>;
    const isCondition = (p: ImportProblem) => p.reason === 'condition' || p.reason === 'end-if';
    const s = result?.summary;
    const list = (label: string, items: string[]) => items.length > 0 && <div><span className="text-[var(--text-secondary)]">{label}</span> {items.join(', ')}</div>;
    const btn = 'px-3 py-1.5 rounded-md text-sm font-medium border border-[var(--border-subtle)] hover:border-[var(--accent-cyan)]/60 disabled:opacity-40';

    return <div className="fixed inset-0 bg-black/60 z-[60] flex items-center justify-center p-4" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
        <div ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label={t('scriptImport.title', 'Import a script')} data-testid="script-import"
            className="bg-[var(--bg-secondary)] border border-[var(--border-default)] rounded-lg shadow-2xl w-full max-w-5xl max-h-[90vh] flex flex-col outline-none">
            <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border-subtle)]">
                <h2 className="text-lg font-semibold">{t('scriptImport.title', 'Import a script')}</h2>
                <button type="button" className="text-xl leading-none px-2" aria-label={t('scriptImport.close', 'Close')} onClick={onClose}>×</button>
            </div>
            <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-2 gap-4 p-4 overflow-hidden">
                <div className="flex flex-col min-h-0 gap-2">
                    <div className="flex items-center gap-2 text-sm">
                        <span className="text-[var(--text-secondary)]">{t('scriptImport.pasteHint', 'Paste your script, or')}</span>
                        <button type="button" className={btn} onClick={() => fileRef.current?.click()} data-testid="script-import-open">{t('scriptImport.open', 'Open a file…')}</button>
                        <input ref={fileRef} type="file" accept=".txt,.md,.markdown,.docx,text/plain,text/markdown" className="hidden" onChange={e => { void openFile(e.target.files?.[0]); e.target.value = ''; }} />
                    </div>
                    {fileError && <p role="alert" className="text-xs text-red-400">{fileError}</p>}
                    <textarea value={text} onChange={e => setText(e.target.value)} placeholder={EXAMPLE} spellCheck={false} data-testid="script-import-text" data-modal-initial-focus
                        className="flex-1 min-h-[240px] w-full rounded-md bg-[var(--bg-tertiary)] border border-[var(--border-subtle)] focus:border-[var(--accent-cyan)] outline-none p-2 text-sm font-mono" />
                    <details className="text-xs text-[var(--text-secondary)]">
                        <summary className="cursor-pointer">{t('scriptImport.howTitle', 'How to write it')}</summary>
                        <ul className="list-disc ml-5 mt-1 space-y-0.5">
                            <li>{t('scriptImport.howScene', '# Name starts a scene.')}</li>
                            <li>{t('scriptImport.howLine', 'June: text is a line June says; any other line is narration.')}</li>
                            <li>{t('scriptImport.howCues', 'In brackets: [background Cafe], [show June smile], [hide June], [music Rainy day], [music stop], [sound Door], [wait 1.5], [set Courage +1].')}</li>
                            <li>{t('scriptImport.howChoice', '> text is a choice option; indent its lines under it.')}</li>
                            <li>{t('scriptImport.howIf', '[if Courage is at least 5] … [otherwise] … [end if]: lines that only play then. After an answer, it shows only then.')}</li>
                            <li>{t('scriptImport.howJump', '-> Scene name jumps to that scene.')}</li>
                        </ul>
                    </details>
                </div>
                <div className="flex flex-col min-h-0 gap-2 text-sm overflow-y-auto" data-testid="script-import-preview">
                    {!result ? <p className="text-[var(--text-muted)]">{t('scriptImport.empty', 'What your script makes shows here.')}</p> : <>
                        <div className="font-semibold">{t('scriptImport.makes', 'Scenes: {{scenes}} · lines: {{lines}} · choices: {{choices}}', { scenes: s!.scenes.length, lines: s!.lines, choices: s!.choices })}</div>
                        <div className="rounded-md bg-[var(--bg-tertiary)] p-2 space-y-1 text-xs">
                            {list(t('scriptImport.scenes', 'Scenes:'), s!.scenes)}
                            {list(t('scriptImport.newCharacters', 'New characters (no art yet):'), s!.newCharacters)}
                            {list(t('scriptImport.newExpressions', 'New faces (no art yet):'), s!.newExpressions)}
                            {list(t('scriptImport.newBackgrounds', 'New backgrounds (a stand-in picture for now):'), s!.newBackgrounds)}
                            {list(t('scriptImport.newSounds', 'New music and sounds (add their files later):'), s!.newSounds)}
                            {list(t('scriptImport.newVariables', 'New variables:'), s!.newVariables)}
                        </div>
                        {result.problems.length > 0 && <div className="rounded-md border border-amber-400/40 p-2 text-xs space-y-2" role="status" data-testid="script-import-problems">
                            {lines(count => t('scriptImport.problems', 'Lines it couldn’t use ({{count}}), left out:', { count }), result.problems.filter(p => !isCondition(p)))}
                            {lines(count => t('scriptImport.conditions', 'Check these conditions ({{count}}):', { count }), result.problems.filter(isCondition))}
                        </div>}
                        {result.runsOn && <div className="text-xs space-y-1" data-testid="script-import-runs-on">
                            <p>{t('scriptImport.runsOn', 'After “{{scene}}”, the story goes on with the new scenes.', { scene: result.runsOn.name })}</p>
                            <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={endStory} onChange={e => setEndStory(e.target.checked)} />
                                {t('scriptImport.endStory', 'End the story after “{{scene}}”', { scene: result.runsOn.name })}</label>
                        </div>}
                        <p className="text-xs text-[var(--text-muted)]">{t('scriptImport.onlyAdds', 'Importing only adds. Your scenes stay as they are; a name that’s taken gets “(2)”. One Undo takes it all back.')}</p>
                    </>}
                </div>
            </div>
            <div className="flex justify-end gap-2 px-4 py-3 border-t border-[var(--border-subtle)]">
                <button type="button" className={btn} onClick={onClose}>{t('scriptImport.cancel', 'Cancel')}</button>
                <button type="button" className={btn + ' bg-[var(--accent-cyan)]/25'} disabled={!result || !result.sceneIds.length} onClick={doImport} data-testid="script-import-go">
                    {t('scriptImport.import', 'Import')}
                </button>
            </div>
        </div>
    </div>;
}
