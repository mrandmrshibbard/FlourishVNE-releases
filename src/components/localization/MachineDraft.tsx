import React, { useContext, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { VNProject } from '../../types/project';
import ToastContext from '../../contexts/ToastContext';
import { machineTranslateProject, mergeMachineDraft, summarizeMachineTranslation, MachineTranslateReport } from '../../features/localization/machineTranslate';
import { MachineTranslator, ModelProgress, canMachineTranslate, machineTranslationAvailable } from '../../features/localization/mtEngine';

interface Props {
    project: VNProject;
    language: string;
    languageName: string;
    onDrafted: (next: VNProject) => void;
    latest?: () => VNProject;
}

const MachineDraft: React.FC<Props> = ({ project, language, languageName, onDrafted, latest }) => {
    const { t } = useTranslation('contextPanels');
    const toast = useContext(ToastContext);
    const sourceLanguage = (project as any).localization?.sourceLanguage || 'en';

    const [confirming, setConfirming] = useState(false);
    const [running, setRunning] = useState(false);
    const [modelProgress, setModelProgress] = useState<ModelProgress | null>(null);
    const [lineProgress, setLineProgress] = useState<{ done: number; total: number } | null>(null);
    const [report, setReport] = useState<MachineTranslateReport | null>(null);
    const [error, setError] = useState<string | null>(null);

    const [redownload, setRedownload] = useState(false);
    const [conflicts, setConflicts] = useState(0);
    const latestRef = useRef({ project, onDrafted, latest });
    latestRef.current = { project, onDrafted, latest };
    const generationRef = useRef(0);
    const translatorRef = useRef<MachineTranslator | null>(null);
    const signalRef = useRef<{ aborted: boolean }>({ aborted: false });

    useEffect(() => {
        setRunning(false); setConfirming(false); setReport(null); setError(null); setConflicts(0); setRedownload(false);
        return () => { generationRef.current++; signalRef.current.aborted = true; translatorRef.current?.dispose(); translatorRef.current = null; };
    }, [project.id, language]);

    if (!machineTranslationAvailable() || !canMachineTranslate(sourceLanguage, language)) {
        return null;
    }

    const start = async () => {
        setConfirming(false);
        setError(null);
        setReport(null);
        setConflicts(0);
        setRunning(true);
        const signal = { aborted: false };
        signalRef.current = signal;

        const generation = ++generationRef.current;
        const translator = new MachineTranslator(p => { if (generation === generationRef.current) setModelProgress(p); });
        translatorRef.current = translator;

        try {
            const snapshot = structuredClone(project);
            await translator.load(sourceLanguage, language, redownload);
            if (signal.aborted || generation !== generationRef.current) return;
            const { project: next, report: result } = await machineTranslateProject(snapshot, translator.translate, {
                language,
                onProgress: (done, total) => { if (generation === generationRef.current) setLineProgress({ done, total }); },
                signal,
            });
            const merged = mergeMachineDraft(snapshot, next, latestRef.current.latest?.() ?? latestRef.current.project, language);
            if (generation !== generationRef.current) {
                if (merged.applied > 0 && signal.aborted) {
                    latestRef.current.onDrafted(merged.project);
                    toast?.info(t('localizationPanel.mtKeptOnLeave', 'The machine draft stopped. The {{count}} line(s) drafted so far are kept, marked for review.', { count: merged.applied }));
                }
                return;
            }
            setConflicts(merged.conflicts);
            setReport({ ...result, translated: merged.applied });
            if (merged.applied > 0) latestRef.current.onDrafted(merged.project);
        } catch (e: any) {
            if (generation === generationRef.current && !signal.aborted) setError(e?.message || t('localizationPanel.mtFailed', 'The translator could not be started.'));
        } finally {
            translator.dispose();
            if (generation === generationRef.current) {
                translatorRef.current = null; setRunning(false); setModelProgress(null); setLineProgress(null); setRedownload(false);
            }
        }
    };

    const stop = () => { signalRef.current.aborted = true; translatorRef.current?.dispose(); };

    if (running) {
        const downloading = modelProgress && modelProgress.status !== 'ready' && modelProgress.percent != null;
        return (
            <div className="rounded border border-slate-600 bg-slate-800/60 p-3 text-sm">
                <div className="flex items-center justify-between gap-3">
                    <span className="text-slate-200">
                        {downloading
                            ? t('localizationPanel.mtDownloading', 'Getting the {{language}} translator ready… {{percent}}%',
                                { language: languageName, percent: modelProgress!.percent })
                            : lineProgress
                                ? t('localizationPanel.mtWorking', 'Drafting… {{done}} of {{total}}', lineProgress)
                                : t('localizationPanel.mtStarting', 'Starting…')}
                    </span>
                    <button onClick={stop} className="shrink-0 rounded bg-slate-700 px-3 py-1 text-slate-100 hover:bg-slate-600">
                        {t('localizationPanel.mtStop', 'Stop')}
                    </button>
                </div>
                <p className="mt-1 text-xs text-slate-400">
                    {t('localizationPanel.mtKeepWorking', 'Drafting — One Moment.')}
                </p>
            </div>
        );
    }

    if (confirming) {
        return (
            <div className="rounded border border-slate-600 bg-slate-800/60 p-3 text-sm">
                <p className="mb-2 text-slate-200">
                    {t('localizationPanel.mtConfirm',
                        'This writes a first draft of every untranslated line into {{language}}. It is a starting point to edit, not a finished translation — every line will be marked for review.',
                        { language: languageName })}
                </p>
                <p className="mb-2 rounded border border-amber-500/40 bg-amber-950/30 px-2 py-1.5 text-xs text-amber-200">
                    {t('localizationPanel.mtAccuracyWarning',
                        '⚠ Machine translation is often wrong. It misses tone, names and idioms, and can even say the opposite of what was meant. We strongly recommend that someone who speaks the language checks every line before you publish.')}
                </p>
                <p className="mb-3 text-xs text-slate-400">
                    {t('localizationPanel.mtDownloadOnDemandNote',
                        'Translator files download only when you start, and can exceed 100 MB per language. Internet is needed for missing files. Completed downloads are kept on this computer for reuse; other editing and builds work offline.')}
                </p>
                {redownload && <p className="mb-3 text-xs text-slate-300">{t('localizationPanel.mtRepairNote', 'This replaces downloaded files for this language pair. Your written translations and review choices are kept.')}</p>}
                <div className="flex justify-end gap-2">
                    <button onClick={() => setConfirming(false)}
                        className="rounded bg-slate-700 px-3 py-1.5 text-slate-100 hover:bg-slate-600">
                        {t('localizationPanel.cancel', 'Cancel')}
                    </button>
                    <button onClick={start}
                        className="rounded bg-sky-600 px-3 py-1.5 text-white hover:bg-sky-500">
                        {t('localizationPanel.mtGo', 'Download and draft')}
                    </button>
                </div>
            </div>
        );
    }

    const machineCount = Object.values<any>((project as any).localization?.strings || {})
        .filter(byLang => byLang?.[language]?.origin === 'machine' && byLang[language]?.needsReview).length;

    return (
        <div className="space-y-2">
            <button onClick={() => { setRedownload(false); setConfirming(true); }}
                className="rounded bg-sky-700 px-3 py-1 text-sm text-white hover:bg-sky-600">
                {t('localizationPanel.mtButton', 'Draft with machine translation')}
            </button>

            {machineCount > 0 && (
                <div className="flex items-start gap-2 rounded border border-amber-500/40 bg-amber-950/30 px-3 py-2 text-sm text-amber-200">
                    <span aria-hidden>⚠</span>
                    <span>
                        <strong className="font-medium">
                            {t('localizationPanel.mtStandingWarningTitle',
                                '{{count}} lines in {{language}} were written by a machine and have not been checked.',
                                { count: machineCount, language: languageName })}
                        </strong>{' '}
                        {t('localizationPanel.mtStandingWarning',
                            'Machine translation often gets tone, names and idioms wrong, and sometimes says the opposite of what was meant. We strongly recommend that you or a translator check every line before publishing. Use the “Needs review” filter, then mark each line “Looks good”.')}
                    </span>
                </div>
            )}

            {error && (
                <div role="alert" className="rounded bg-rose-950/40 px-2 py-1 text-sm text-rose-200">
                    <p>{error}</p>
                    <button className="mt-2 rounded bg-slate-700 px-3 py-1 text-slate-100" onClick={() => { setRedownload(true); setConfirming(true); }}>
                        {t('localizationPanel.mtRepairDownload', 'Download this language again')}
                    </button>
                </div>
            )}

            {conflicts > 0 && <p role="status" className="text-sm text-amber-200">{t('localizationPanel.mtConcurrentEdits', 'Some lines changed while drafting. Your newer edits were kept; draft again for the remaining lines.')}</p>}
            {report && (
                <div className="rounded border border-slate-600 bg-slate-800/60 p-3 text-sm">
                    <div className="font-medium text-slate-100">{summarizeMachineTranslation(report)}</div>
                    <p className="mt-1 text-xs text-amber-400/90">
                        {t('localizationPanel.mtReviewNote',
                            'Machine translation gets the gist, not the tone. Read these before players do — use the "Needs review" filter.')}
                    </p>
                    {report.rejected.length > 0 && (
                        <div className="mt-2 max-h-40 space-y-1 overflow-y-auto">
                            {report.rejected.map((line, i) => (
                                <div key={i} className="rounded bg-slate-900/60 px-2 py-1 text-xs">
                                    <span className="text-slate-400">{line.where}: </span>
                                    <span className="text-slate-200">{line.reason}</span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

export default MachineDraft;
