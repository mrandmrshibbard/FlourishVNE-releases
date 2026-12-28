import React, { useEffect, useRef, useState } from 'react';
import { useTranslation, Trans } from 'react-i18next';
import { VNProject } from '../types/project';
import { createInitialProject } from '../constants';
import { withNewProjectBehavior } from '../utils/newProjectDefaults';
import { buildNewProject, type NewProjectOptions } from '../features/themes/starterScreens';
import NewProjectDialog from './hub/NewProjectDialog';
import { PlusIcon, UploadIcon, SparkleIcon, ClockIcon, TrashIcon } from './icons';
import { importProject, lastImportRepair, lastImportUnread } from '../utils/projectPackager';
import { noteUnreadMedia } from '../utils/unreadMedia';
import { openProjectSource, type OpenedProjectFile } from '../utils/projectArchiveSource';
import { ChangelogModal } from './ChangelogModal';
import { useToast } from '../contexts/ToastContext';
import LoadingOverlay from './ui/LoadingOverlay';
import { getAutoSaveMetadata, loadProjectFromIDB, loadProjectByKey, retainRecoveryForOpen, deleteAutoSave, type AutoSaveMeta } from '../utils/storage';
import { useTheme } from '../contexts/ThemeContext';
import HolidayDecorations from './HolidayDecorations';
import { SeasonalHubScene, SeasonalHubYear, seasonalHubBackground, useSeasonTheme } from './seasonal/SeasonalDecor';
import { getReleaseNotes, isNewerRelease } from '../utils/releaseNotes';
import { forEachCharacterArtField } from '../features/character/package/characterArtWalk';
import StudioRecoveryPanel from './StudioRecoveryPanel';
import StorageManager from './StorageManager';
import ProjectRecoveryList from './ProjectRecoveryList';
import {clearRecoveryOrigin,markRecoveryOrigin} from '../utils/recoveryOrigin';
import { FLOURISH_ITCH_URL } from '../utils/flourishLinks';
import { ShareHubCard } from '../features/community/ShareGameCta';
import { leftWithoutSaving } from '../utils/leftWithoutSaving';
import { hasUnsavedWork, recoveryPromptSeen, markRecoveryPromptSeen } from '../utils/unsavedWork';
import { NEW_PROJECT_ASKED, takeNewProjectRequest } from '../utils/menuCommands';
import ConfirmationModal from './ui/ConfirmationModal';

interface RecentProject {
    id: string;
    title: string;
    lastOpened: number;
    sceneCount: number;
    characterCount: number;
    filePath?: string;
}

interface SavedProjectFile {
    name: string;
    path: string;
    size: number;
    modified: number;
}

const RECENT_PROJECTS_KEY = 'flourish:recentProjects';
const MAX_RECENT_PROJECTS = 5;

export function saveRecentProject(project: VNProject, filePath?: string): void {
    try {
        const stored = localStorage.getItem(RECENT_PROJECTS_KEY);
        let recents: RecentProject[] = stored ? JSON.parse(stored) : [];

        const existing = recents.find(r => r.id === project.id);

        recents = recents.filter(r => r.id !== project.id);

        recents.unshift({
            id: project.id,
            title: project.title || 'Untitled Project',
            lastOpened: Date.now(),
            sceneCount: Object.keys(project.scenes || {}).length,
            characterCount: Object.keys(project.characters || {}).length,
            filePath: filePath || existing?.filePath || undefined,
        });
        
        recents = recents.slice(0, MAX_RECENT_PROJECTS);
        
        localStorage.setItem(RECENT_PROJECTS_KEY, JSON.stringify(recents));
    } catch (e) {
        console.warn('Failed to save recent project:', e);
    }
}

export function getRecentProjectInfo(projectId: string): { title: string; filePath?: string } | undefined {
    const r = loadRecentProjects().find(rp => rp.id === projectId);
    return r ? { title: r.title, filePath: r.filePath } : undefined;
}

function loadRecentProjects(): RecentProject[] {
    try {
        const stored = localStorage.getItem(RECENT_PROJECTS_KEY);
        return stored ? JSON.parse(stored) : [];
    } catch {
        return [];
    }
}

function removeRecentProject(projectId: string): RecentProject[] {
    try {
        const stored = localStorage.getItem(RECENT_PROJECTS_KEY);
        let recents: RecentProject[] = stored ? JSON.parse(stored) : [];
        recents = recents.filter(r => r.id !== projectId);
        localStorage.setItem(RECENT_PROJECTS_KEY, JSON.stringify(recents));
        return recents;
    } catch {
        return [];
    }
}


function reportRepair(toast: any, t: any, successKey = 'toast.projectLoaded'): void {
    const repair = lastImportRepair, unread = lastImportUnread.length;
    if (!repair && !unread) { toast.success(t(successKey)); return; }
    if (repair) {
        const lost = repair.lost.length;
        toast.warning(
            lost > 0
                ? t('toast.repairedPartial', 'This project file was damaged when a save was interrupted. Your story was recovered, but {{count}} file(s) were lost and need to be imported again. Save now to repair the file.', { count: lost })
                : t('toast.repaired', 'This project file was damaged when a save was interrupted, but everything was recovered. Save now to repair the file.'),
            { duration: 0 },
        );
    }
    if (unread) toast.warning(t('toast.unreadMedia', '{{count}} file(s) in this project couldn’t be read, so they’re missing for now. Saving over the project file would leave them out of it: open it again later, or use Save As.', { count: unread }), { duration: 0 });
}

export const ProjectHub: React.FC<{
    onProjectSelect: (project: VNProject) => void;
}> = ({ onProjectSelect }) => {
    const fileInputRef = useRef<HTMLInputElement>(null);
    const [showChangelog, setShowChangelog] = useState(false);
    const [updateAvailable, setUpdateAvailable] = useState<{ version: string; isNew: boolean; downloadUrl: string } | null>(null);
    const [bannerDismissed, setBannerDismissed] = useState(false);
    const [autoUpdateStatus, setAutoUpdateStatus] = useState<string | null>(null);
    const [autoUpdateError, setAutoUpdateError] = useState<string | null>(null);
    const [isImporting, setIsImporting] = useState(false);
    const opening = useRef(false);
    const openOnce = (open: () => Promise<void>) => async () => {
        if (opening.current) return;
        opening.current = true;
        try { await open(); } finally { opening.current = false; }
    };
    const [importProgress, setImportProgress] = useState<{ done: number; total: number; label: string } | null>(null);
    const [recentProjects, setRecentProjects] = useState<RecentProject[]>([]);
    const [savedProjectFiles, setSavedProjectFiles] = useState<SavedProjectFile[]>([]);
    const [recoveryProjects, setRecoveryProjects] = useState<Array<{id: string; key: string; title: string; savedAt: number; isCheckpoint?: boolean; isRetained?:boolean}>>([]);
    const [showRecovery, setShowRecovery] = useState(false);
    const [latestCopies, setLatestCopies] = useState<AutoSaveMeta[]>([]);
    const [showStorage, setShowStorage] = useState(false);
    const toast = useToast();
    const { t } = useTranslation('hub');
    const { theme, isHoliday, exitHoliday, seasonalDecorations } = useTheme();
    const seasonSky = seasonalHubBackground(useSeasonTheme());

    const ITCHIO_URL = FLOURISH_ITCH_URL;

    useEffect(() => {
        setRecentProjects(loadRecentProjects());

        const api = (window as any).electronAPI;
        if (api?.listProjectFiles) {
            api.listProjectFiles().then((result: { success: boolean; files: SavedProjectFile[] }) => {
                if (result.success) {
                    setSavedProjectFiles(result.files);
                }
            }).catch(() => {});
        }

        getAutoSaveMetadata().then(metas => {
            if (metas.length > 0) {
                setRecoveryProjects([...metas]
                    .sort((a, b) => b.savedAt - a.savedAt)
                    .map(m => ({
                        id: m.projectId,
                        key: m.key,
                        title: m.title,
                        savedAt: m.savedAt,
                        isCheckpoint: m.isCheckpoint,isRetained:m.isRetained,
                    })));
                if (metas.some(m => !m.isCheckpoint && !m.isRetained && hasUnsavedWork(m) && !leftWithoutSaving(m) && !recoveryPromptSeen(m))) setShowRecovery(true);
                setLatestCopies(metas.filter(m => !m.isCheckpoint && !m.isRetained));
            }
        }).catch(() => {});
    }, []);

    useEffect(() => {
        (window as any).__IS_MANAGER_WINDOW__ = false;
        if ((window as any).electronAPI?.setHubActive) {
            (window as any).electronAPI.setHubActive(true);
        }


        return () => {
            if ((window as any).electronAPI?.setHubActive) {
                (window as any).electronAPI.setHubActive(false);
            }
        };
    }, []);

    const isElectron = typeof window !== 'undefined' && !!(window as any).electronAPI;

    useEffect(() => {
        const controller = new AbortController();
        const check = async () => {
            try {
                const current = isElectron ? await (window as any).electronAPI?.getAppVersion?.() : null;
                if (!current || controller.signal.aborted) return;
                const { release, stale } = await getReleaseNotes(controller.signal);
                if (controller.signal.aborted || !isNewerRelease(release.tag_name, current)) return;
                const version = release.tag_name.replace(/^v/, '');
                let lastShown: string | null = null;
                try { lastShown = localStorage.getItem('lastShownChangelogVersion'); } catch {}
                const isNew = !stale && version !== lastShown;
                setUpdateAvailable({ version, isNew, downloadUrl: release.html_url });
                if (isNew) {
                    toast.info(t('toast.newVersionAvailable', { version }), { duration: 5000 });
                    setShowChangelog(true);
                    try { localStorage.setItem('lastShownChangelogVersion', version); } catch {}
                }
            } catch {  }
        };
        check();
        return () => controller.abort();
    }, [isElectron, toast]);

    useEffect(() => {
        const api = (window as any).electronAPI;
        if (!api?.onUpdateStatus) return;
        const unsubscribe = api.onUpdateStatus((event: any) => {
            setAutoUpdateStatus(event.status);
            if (event.status === 'error') {
                setAutoUpdateError(event.message || t('toast.updateFailed'));
            } else {
                setAutoUpdateError(null);
            }
            if (event.status === 'downloaded') {
                toast.success(t('toast.updateDownloaded'));
            }
        });
        return () => { if (typeof unsubscribe === 'function') unsubscribe(); };
    }, [toast]);

    const handleRestartAndUpdate = async () => {
        const api = (window as any).electronAPI;
        if (!api?.installUpdate) {
            toast.error(t('toast.autoUpdateUnavailable'));
            return;
        }
        setAutoUpdateStatus('installing');
        setAutoUpdateError(null);
        try {
            const result = await api.installUpdate();
            if (result?.status === 'error') {
                setAutoUpdateStatus('error');
                setAutoUpdateError(result.message || t('toast.updateFailed'));
                toast.error(result.message || t('toast.updateFailedManual'));
            }
        } catch (err: any) {
            setAutoUpdateStatus('error');
            setAutoUpdateError(err?.message || t('toast.updateFailed'));
            toast.error(t('toast.updateFailedManualGithub'));
        }
    };

    const handleDownloadNewVersion = () => {
        const url = updateAvailable?.downloadUrl || 'https://github.com/mrandmrshibbard/FlourishVNE-releases/releases/latest';
        window.open(url, '_blank');
    };

    const handleOpenItchio = () => {
        window.open(ITCHIO_URL, '_blank');
    };

    const [newProjectOpen, setNewProjectOpen] = useState(false);
    useEffect(() => {
        const open = () => { if (takeNewProjectRequest()) setNewProjectOpen(true); };
        open();
        window.addEventListener(NEW_PROJECT_ASKED, open);
        return () => window.removeEventListener(NEW_PROJECT_ASKED, open);
    }, []);
    const [otherWindowWork, setOtherWindowWork] = useState(false);
    useEffect(() => {
        const api = (window as any).electronAPI;
        if (!api?.onRequestSaveBeforeQuit) return;
        const stop = api.onRequestSaveBeforeQuit(() => setOtherWindowWork(true));
        return typeof stop === 'function' ? stop : undefined;
    }, []);
    const handleCreateNew = async (options: NewProjectOptions = {}) => {
        const newProject = await buildNewProject(withNewProjectBehavior(createInitialProject()), options);
        if ((window as any).electronAPI?.setHubActive) {
            (window as any).electronAPI.setHubActive(false);
        }
        setNewProjectOpen(false);
        onProjectSelect(newProject);
    };

    const handleStartTutorial = openOnce(async () => {
        try {
            const response = await fetch('welcome_onboarding_export/project.json');
            if (!response.ok) {
                throw new Error(`Failed to fetch tutorial project: ${response.statusText}`);
            }
            const project = (await response.json()) as VNProject;

            const BASE = 'welcome_onboarding_export/';
            const prefixUrl = (url: string | undefined): string | undefined => {
                if (!url || url.startsWith('blob:') || url.startsWith('data:') || url.startsWith('http')) return url;
                if (!url.startsWith('assets/')) return url;
                try { return new URL(BASE + url, window.location.href).href; } catch { return BASE + url; }
            };

            if (project.backgrounds) {
                for (const bg of Object.values(project.backgrounds)) {
                    (bg as any).imageUrl = prefixUrl((bg as any).imageUrl);
                }
            }
            if (project.images) {
                for (const img of Object.values(project.images)) {
                    (img as any).imageUrl = prefixUrl((img as any).imageUrl);
                }
            }
            if (project.audio) {
                for (const aud of Object.values(project.audio)) {
                    (aud as any).audioUrl = prefixUrl((aud as any).audioUrl);
                }
            }
            if (project.videos) {
                for (const vid of Object.values(project.videos as Record<string, any>)) {
                    vid.videoUrl = prefixUrl(vid.videoUrl);
                }
            }
            if (project.characters) {
                for (const [id, char] of Object.entries(project.characters)) {
                    forEachCharacterArtField(char, id, field => { const url = field.get(); if (url) field.set(prefixUrl(url)!); });
                }
            }

            if ((window as any).electronAPI?.setHubActive) {
                (window as any).electronAPI.setHubActive(false);
            }
            onProjectSelect(project);
            toast.success(t('toast.tutorialLoaded'));
        } catch (error) {
            console.error('Error loading tutorial project:', error);
            toast.error(t('toast.tutorialFailed', { error: error instanceof Error ? error.message : 'Unknown error' }));
        }
    });

    const handleFileOpen = () => {
        if ((window as any).electronAPI?.setHubActive) {
            (window as any).electronAPI.setHubActive(false);
        }
        fileInputRef.current?.click();
    };

    const handleOpenFromPath = (filePath: string) => openOnce(async () => {
        const api = (window as any).electronAPI;
        if (!api?.readProjectFile) {
            handleFileOpen();
            return;
        }

        setIsImporting(true);
        let opened: OpenedProjectFile | null = null;
        try {
            try { opened = await openProjectSource(filePath); }
            catch (error) { toast.error(error instanceof Error && error.message ? error.message : t('toast.readFileFailed')); return; }
            if (!opened) return;

            const { project } = await importProject(opened.data, (p) => setImportProgress({ done: p.done, total: p.total, label: p.label }), { filePath: opened.filePath, opening: true });
            if (api?.setHubActive) {
                api.setHubActive(false);
            }
            saveRecentProject(project, opened.filePath);
            clearRecoveryOrigin(project.id);
            noteUnreadMedia(project.id, opened.filePath, lastImportUnread);
            reportRepair(toast, t);
            onProjectSelect(project);
        } catch (error) {
            console.error('Error opening project from path:', error);
            toast.error(t('toast.openFailed', { error: error instanceof Error ? error.message : 'Unknown error' }));
        } finally {
            opened?.close();
            setIsImporting(false);
            setImportProgress(null);
        }
    })();

    const handleNativeOpen = openOnce(async () => {
        const api = (window as any).electronAPI;
        if (!api?.openProjectDialog) {
            handleFileOpen();
            return;
        }

        setIsImporting(true);
        let opened: OpenedProjectFile | null = null;
        try {
            try { opened = await openProjectSource(); }
            catch (error) { toast.error(error instanceof Error && error.message ? error.message : t('toast.openFailedGeneric')); return; }
            if (!opened) return;

            const { project } = await importProject(opened.data, (p) => setImportProgress({ done: p.done, total: p.total, label: p.label }), { filePath: opened.filePath, opening: true });
            if (api?.setHubActive) {
                api.setHubActive(false);
            }
            saveRecentProject(project, opened.filePath);
            clearRecoveryOrigin(project.id);
            noteUnreadMedia(project.id, opened.filePath, lastImportUnread);
            reportRepair(toast, t);
            onProjectSelect(project);
        } catch (error) {
            console.error('Error opening project:', error);
            toast.error(t('toast.openFailed', { error: error instanceof Error ? error.message : 'Unknown error' }));
        } finally {
            opened?.close();
            setIsImporting(false);
            setImportProgress(null);
        }
    });

    const handleRevealProjectsFolder = async () => {
        const api = (window as any).electronAPI;
        if (!api?.getUserDataPaths || !api?.revealInExplorer) return;
        try {
            const paths = await api.getUserDataPaths();
            await api.revealInExplorer(paths.projects);
        } catch {
            toast.error(t('toast.folderOpenFailed'));
        }
    };

    const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;

        setIsImporting(true);
        try {
            const { project } = await importProject(file, (p) => setImportProgress({ done: p.done, total: p.total, label: p.label }), { opening: true });
            if ((window as any).electronAPI?.setHubActive) {
                (window as any).electronAPI.setHubActive(false);
            }
            saveRecentProject(project);
            clearRecoveryOrigin(project.id);
            reportRepair(toast, t, 'toast.importSuccess');
            onProjectSelect(project);
        } catch (error) {
            console.error("Error importing project file:", error);
            toast.error(t('toast.importFailed', { error: error instanceof Error ? error.message : 'Unknown error' }));
        } finally {
            setIsImporting(false);
            setImportProgress(null);
        }

        if (event.target) {
            event.target.value = '';
        }
    };

    const handleRemoveRecent = (projectId: string, e: React.MouseEvent) => {
        e.stopPropagation();
        const updated = removeRecentProject(projectId);
        setRecentProjects(updated);
        toast.info(t('toast.removedFromRecent'));
    };

    const formatTimeAgo = (timestamp: number): string => {
        const seconds = Math.floor((Date.now() - timestamp) / 1000);
        if (seconds < 60) return t('time.justNow');
        const minutes = Math.floor(seconds / 60);
        if (minutes < 60) return t('time.minutesAgo', { count: minutes });
        const hours = Math.floor(minutes / 60);
        if (hours < 24) return t('time.hoursAgo', { count: hours });
        const days = Math.floor(hours / 24);
        if (days < 7) return t('time.daysAgo', { count: days });
        return new Date(timestamp).toLocaleDateString();
    };

    return (
        <div className="h-screen w-screen text-[var(--text-primary)] flex items-center justify-center p-4 overflow-y-auto"
            style={{
                background: seasonSky ?? (isHoliday
                    ? `
                    radial-gradient(ellipse at 16% 26%, rgba(255, 45, 78, 0.30) 0%, transparent 52%),
                    radial-gradient(ellipse at 84% 28%, rgba(47, 107, 255, 0.30) 0%, transparent 52%),
                    radial-gradient(ellipse at 50% 100%, rgba(255, 255, 255, 0.14) 0%, transparent 46%),
                    linear-gradient(180deg, var(--bg-primary) 0%, #04060e 100%)
                    `
                    : `
                    radial-gradient(ellipse at 20% 30%, rgba(255, 126, 179, 0.12) 0%, transparent 50%),
                    radial-gradient(ellipse at 80% 70%, rgba(126, 255, 255, 0.1) 0%, transparent 50%),
                    radial-gradient(ellipse at 50% 100%, rgba(184, 126, 255, 0.08) 0%, transparent 40%),
                    linear-gradient(180deg, var(--bg-primary) 0%, #0a0612 100%)
                `)
            }}
        >
            <StudioRecoveryPanel />
            <ShareHubCard enabled={recentProjects.length > 0} />
            {isHoliday && theme.holiday && (
                <>
                    {theme.holiday.decoration === 'usa-fireworks'
                        ? <HolidayDecorations decoration="usa-fireworks" />
                        : seasonalDecorations && <SeasonalHubScene />}
                    <button
                        onClick={exitHoliday}
                        title={t('holiday.turnOffTip', 'Switch back to your normal theme (you can re-pick it anytime in the Theme menu)')}
                        className="fixed bottom-4 left-4 z-50 flex items-center gap-2 px-3 py-2 rounded-full text-xs font-medium bg-[var(--bg-secondary)]/85 backdrop-blur-md border border-[var(--border-default)]/60 text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)] shadow-lg transition-colors"
                    >
                        <span>{theme.emoji} {t('holiday.activeLabel', { theme: theme.label, defaultValue: '{{theme}} theme' })}</span>
                        <span className="opacity-50">·</span>
                        <span className="font-semibold">{t('holiday.turnOff', 'Turn off')}</span>
                    </button>
                </>
            )}
            <div className="fixed inset-0 pointer-events-none overflow-hidden">
                <div className="absolute top-20 left-10 w-32 h-32 rounded-full bg-gradient-to-br from-[var(--accent-pink)]/10 to-transparent blur-2xl animate-float" style={{ animationDelay: '0s' }} />
                <div className="absolute top-40 right-20 w-40 h-40 rounded-full bg-gradient-to-br from-[var(--accent-cyan)]/10 to-transparent blur-2xl animate-float" style={{ animationDelay: '1s' }} />
                <div className="absolute bottom-32 left-1/4 w-24 h-24 rounded-full bg-gradient-to-br from-[var(--accent-lavender)]/10 to-transparent blur-2xl animate-float" style={{ animationDelay: '2s' }} />
                <div className="absolute bottom-20 right-1/3 w-36 h-36 rounded-full bg-gradient-to-br from-[var(--accent-mint)]/8 to-transparent blur-2xl animate-float" style={{ animationDelay: '1.5s' }} />
            </div>
            
            {updateAvailable && !bannerDismissed && (
                <div className="fixed top-0 left-0 right-0 z-40">
                    <div 
                        className={`
                            flex items-center justify-center gap-3 py-3 px-4 flex-wrap backdrop-blur-md
                            ${updateAvailable.isNew 
                                ? 'bg-gradient-to-r from-[var(--accent-pink)]/90 via-[var(--accent-lavender)]/90 to-[var(--accent-cyan)]/90' 
                                : 'bg-[var(--bg-secondary)]/80 border-b border-[var(--accent-cyan)]/30'
                            }
                        `}
                        style={{
                            boxShadow: updateAvailable.isNew 
                                ? '0 4px 30px rgba(184, 126, 255, 0.3)' 
                                : 'none'
                        }}
                    >
                        <SparkleIcon className="w-5 h-5 animate-glow" />
                        
                        <span className="font-semibold">
                            {updateAvailable.isNew
                                ? t('updateBanner.newUpdate', { version: updateAvailable.version })
                                : t('updateBanner.versionAvailable', { version: updateAvailable.version })
                            }
                        </span>
                        
                        {isElectron && (
                            <button
                                onClick={handleRestartAndUpdate}
                                disabled={autoUpdateStatus === 'installing'}
                                className="ml-2 px-4 py-1.5 bg-white/30 hover:bg-white/45 rounded-full font-bold text-sm transition-all flex items-center gap-1.5 hover:scale-105 disabled:opacity-50 disabled:cursor-wait border border-white/40"
                            >
                                {autoUpdateStatus === 'installing' ? t('updateBanner.installing')
                                    : autoUpdateStatus === 'downloading' ? t('updateBanner.downloading')
                                    : t('updateBanner.restartUpdate')}
                            </button>
                        )}

                        {autoUpdateError && (
                            <span className="text-xs text-red-200 bg-red-500/30 px-2 py-1 rounded">
                                ⚠️ {autoUpdateError}
                            </span>
                        )}

                        <button
                            onClick={handleDownloadNewVersion}
                            className="px-4 py-1.5 bg-white/20 hover:bg-white/30 rounded-full font-semibold text-sm transition-all flex items-center gap-1.5 hover:scale-105"
                        >
                            {t('updateBanner.downloadGithub')}
                        </button>
                        
                        <button
                            onClick={handleOpenItchio}
                            className="px-4 py-1.5 bg-white/20 hover:bg-white/30 rounded-full font-semibold text-sm transition-all flex items-center gap-1.5 hover:scale-105"
                        >
                            🎮 itch.io
                        </button>
                        
                        <button
                            onClick={() => setShowChangelog(true)}
                            className="px-3 py-1 text-sm opacity-80 hover:opacity-100 underline decoration-dotted underline-offset-2"
                        >
                            {t('updateBanner.whatsNew')}
                        </button>
                        
                        <button
                            onClick={() => setBannerDismissed(true)}
                            className="ml-2 p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white/70 hover:text-white transition-all"
                            title={t('updateBanner.dismiss')}
                        >
                            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                                <path d="M18 6L6 18M6 6l12 12" />
                            </svg>
                        </button>
                    </div>
                </div>
            )}
            
            {showStorage && <StorageManager onClose={() => setShowStorage(false)} titleFor={id => getRecentProjectInfo(id)?.title} />}

            {showRecovery && recoveryProjects.length > 0 && (
                <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                    <div className="bg-[var(--bg-secondary)] border border-[var(--accent-cyan)]/30 rounded-2xl p-6 max-w-md w-full shadow-2xl">
                        <h2 className="text-xl font-bold mb-2 text-[var(--accent-cyan)]">{t('recovery.title')}</h2>
                        <p className="text-[var(--text-secondary)] text-sm mb-4">
                            {t('recovery.prompt')}
                        </p>
                        <ProjectRecoveryList copies={recoveryProjects} formatAge={formatTimeAgo} onOpen={rp=>openOnce(async()=>{
                            try {
                                const retained=await retainRecoveryForOpen(rp.key);
                                if(!retained){toast.error(t('toast.couldNotLoadSaved'));return;}
                                const {project,meta}=retained;
                                markRecoveryOrigin(project.id,{key:rp.key,savedAt:meta.savedAt,label:meta.isRetained?'Retained recovery':meta.isCheckpoint?'Earlier recovery':'Latest recovery'});
                                saveRecentProject(project);toast.success(t('toast.recoveryOpened', 'Recovery copy opened. The other copies are kept. Save under a new file name if you also want to keep your original project file.'));
                                setShowRecovery(false);onProjectSelect(project);
                            }catch(error){toast.error(t('toast.recoveryOpenFailed', 'This recovery copy couldn’t be opened safely. Try another copy from the list.'));}
                        })()}/>
                        <div className="flex gap-3">
                            <button
                                onClick={() => { markRecoveryPromptSeen(latestCopies); setShowRecovery(false); }}
                                className="flex-1 px-4 py-2 rounded-lg bg-[var(--bg-tertiary)] hover:bg-[var(--bg-tertiary)]/80 text-[var(--text-secondary)] transition-colors text-sm"
                            >
                                {t('recovery.notNow', 'Not now (keep copies)')}
                            </button>
                            <button
                                onClick={async () => {
                                    const ok = window.confirm(t('recovery.discardConfirm',
                                        'Delete ALL backup copies, for every project? If a project’s file is missing or damaged, these backups are the only way to get it back. This cannot be undone.'));
                                    if (!ok) return;
                                    for (const rp of recoveryProjects) {
                                        await deleteAutoSave(rp.id as any).catch(() => {});
                                    }
                                    setRecoveryProjects([]);
                                    setShowRecovery(false);
                                    toast.info(t('toast.autoSavesCleared'));
                                }}
                                className="px-4 py-2 rounded-lg bg-red-900/50 hover:bg-red-800/50 text-red-300 transition-colors text-sm"
                            >
                                {t('recovery.deleteCopies', 'Delete recovery copies')}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <div className="w-full max-w-5xl p-8 relative z-10 my-auto">
                <header className="text-center mb-8">
                    <div className="flex justify-center"><SeasonalHubYear /></div>
                    <div className="inline-flex items-center justify-center w-20 h-20 rounded-3xl mb-6 animate-float"
                        style={{
                            background: 'linear-gradient(135deg, var(--accent-pink) 0%, var(--accent-lavender) 50%, var(--accent-cyan) 100%)',
                            boxShadow: 'var(--shadow-glow-rainbow), var(--shadow-lg)'
                        }}
                    >
                        <span className="text-4xl">🌸</span>
                    </div>
                    
                    <h1 className="font-heading text-5xl md:text-6xl font-bold mb-4"
                        style={{
                            background: 'linear-gradient(135deg, var(--accent-pink) 0%, var(--pastel-peach) 25%, var(--accent-lavender) 50%, var(--accent-cyan) 75%, var(--accent-mint) 100%)',
                            backgroundSize: '200% auto',
                            WebkitBackgroundClip: 'text',
                            WebkitTextFillColor: 'transparent',
                            backgroundClip: 'text',
                            animation: 'rainbow-text 6s linear infinite',
                            textShadow: '0 0 80px rgba(184, 126, 255, 0.4)'
                        }}
                    >
                        Flourish
                    </h1>
                    <p className="text-[var(--text-secondary)] text-lg font-medium">{t('tagline')}</p>
                    <p className="text-[var(--text-muted)] mt-2 text-sm flex items-center justify-center gap-2">
                        <span className="inline-block w-8 h-[1px] bg-gradient-to-r from-transparent to-[var(--accent-pink)]" />
                        {t('subtitle')}
                        <span className="inline-block w-8 h-[1px] bg-gradient-to-l from-transparent to-[var(--accent-cyan)]" />
                    </p>
                </header>

                <main className="flex flex-col md:flex-row items-stretch justify-center gap-6">
                    <button 
                        onClick={() => setNewProjectOpen(true)}
                        className="group relative w-full md:w-1/3 h-72 text-center p-8 rounded-3xl transition-all duration-300 transform hover:scale-[1.02] flex flex-col items-center justify-center overflow-hidden"
                        style={{
                            background: 'linear-gradient(180deg, var(--bg-tertiary) 0%, var(--bg-secondary) 100%)',
                            border: '1px solid var(--border-subtle)',
                            boxShadow: 'var(--shadow-lg), inset 0 1px 0 rgba(255, 255, 255, 0.03)'
                        }}
                    >
                        <div className="absolute inset-0 rounded-3xl opacity-0 group-hover:opacity-100 transition-opacity duration-300"
                            style={{
                                padding: '1px',
                                background: 'linear-gradient(135deg, var(--accent-pink), var(--accent-lavender))',
                                WebkitMask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
                                WebkitMaskComposite: 'xor',
                                maskComposite: 'exclude',
                            }}
                        />
                        
                        <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 rounded-3xl"
                            style={{ boxShadow: 'inset 0 0 60px rgba(255, 126, 179, 0.1), 0 0 40px rgba(255, 126, 179, 0.15)' }}
                        />
                        
                        <div className="relative z-10 p-5 rounded-2xl mb-5 group-hover:scale-110 transition-transform duration-300"
                            style={{
                                background: 'linear-gradient(135deg, rgba(255, 126, 179, 0.2) 0%, rgba(184, 126, 255, 0.15) 100%)',
                                boxShadow: '0 0 30px rgba(255, 126, 179, 0.2)'
                            }}
                        >
                            <PlusIcon className="w-10 h-10 text-[var(--accent-pink)]" />
                        </div>
                        <h2 className="relative z-10 text-xl font-bold text-[var(--text-primary)] mb-2">{t('createNew')}</h2>
                        <p className="relative z-10 text-[var(--text-muted)] text-sm">{t('createNewDesc')}</p>
                        
                        <div className="absolute top-6 right-8 text-[var(--accent-pink)] opacity-40 group-hover:opacity-80 transition-opacity">✦</div>
                        <div className="absolute bottom-8 left-10 text-[var(--accent-lavender)] opacity-30 group-hover:opacity-70 transition-opacity">✧</div>
                    </button>
                    
                    <button 
                        onClick={handleStartTutorial}
                        className="group relative w-full md:w-1/3 h-72 text-center p-8 rounded-3xl transition-all duration-300 transform hover:scale-[1.02] flex flex-col items-center justify-center overflow-hidden"
                        style={{
                            background: 'linear-gradient(180deg, var(--bg-tertiary) 0%, var(--bg-secondary) 100%)',
                            border: '1px solid var(--border-subtle)',
                            boxShadow: 'var(--shadow-lg), inset 0 1px 0 rgba(255, 255, 255, 0.03)'
                        }}
                    >
                        <div className="absolute inset-0 rounded-3xl opacity-0 group-hover:opacity-100 transition-opacity duration-300"
                            style={{
                                padding: '1px',
                                background: 'linear-gradient(135deg, #f5c542, #e6a817)',
                                WebkitMask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
                                WebkitMaskComposite: 'xor',
                                maskComposite: 'exclude',
                            }}
                        />
                        
                        <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 rounded-3xl"
                            style={{ boxShadow: 'inset 0 0 60px rgba(245, 197, 66, 0.1), 0 0 40px rgba(245, 197, 66, 0.15)' }}
                        />
                        
                        <div className="relative z-10 p-5 rounded-2xl mb-5 group-hover:scale-110 transition-transform duration-300"
                            style={{
                                background: 'linear-gradient(135deg, rgba(245, 197, 66, 0.2) 0%, rgba(230, 168, 23, 0.15) 100%)',
                                boxShadow: '0 0 30px rgba(245, 197, 66, 0.2)'
                            }}
                        >
                            <span className="text-4xl">🎓</span>
                        </div>
                        <h2 className="relative z-10 text-xl font-bold text-[var(--text-primary)] mb-2">{t('startTutorial')}</h2>
                        <p className="relative z-10 text-[var(--text-muted)] text-sm">{t('startTutorialDesc')}</p>
                        
                        <div className="absolute top-6 right-8 text-yellow-400 opacity-40 group-hover:opacity-80 transition-opacity">✦</div>
                        <div className="absolute bottom-8 left-10 text-amber-300 opacity-30 group-hover:opacity-70 transition-opacity">✧</div>
                    </button>
                    
                    <button 
                        onClick={isElectron ? handleNativeOpen : handleFileOpen}
                        className="group relative w-full md:w-1/3 h-72 text-center p-8 rounded-3xl transition-all duration-300 transform hover:scale-[1.02] flex flex-col items-center justify-center overflow-hidden"
                        style={{
                            background: 'linear-gradient(180deg, var(--bg-tertiary) 0%, var(--bg-secondary) 100%)',
                            border: '1px solid var(--border-subtle)',
                            boxShadow: 'var(--shadow-lg), inset 0 1px 0 rgba(255, 255, 255, 0.03)'
                        }}
                    >
                        <div className="absolute inset-0 rounded-3xl opacity-0 group-hover:opacity-100 transition-opacity duration-300"
                            style={{
                                padding: '1px',
                                background: 'linear-gradient(135deg, var(--accent-cyan), var(--accent-mint))',
                                WebkitMask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
                                WebkitMaskComposite: 'xor',
                                maskComposite: 'exclude',
                            }}
                        />
                        
                        <div className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500 rounded-3xl"
                            style={{ boxShadow: 'inset 0 0 60px rgba(126, 255, 255, 0.1), 0 0 40px rgba(126, 255, 255, 0.15)' }}
                        />
                        
                        <div className="relative z-10 p-5 rounded-2xl mb-5 group-hover:scale-110 transition-transform duration-300"
                            style={{
                                background: 'linear-gradient(135deg, rgba(126, 255, 255, 0.2) 0%, rgba(126, 184, 255, 0.15) 100%)',
                                boxShadow: '0 0 30px rgba(126, 255, 255, 0.2)'
                            }}
                        >
                            <UploadIcon className="w-10 h-10 text-[var(--accent-cyan)]" />
                        </div>
                        <h2 className="relative z-10 text-xl font-bold text-[var(--text-primary)] mb-2">{t('openProject')}</h2>
                        <p className="relative z-10 text-[var(--text-muted)] text-sm">{t('openProjectDesc')}</p>
                        
                        <div className="absolute top-8 left-8 text-[var(--accent-cyan)] opacity-40 group-hover:opacity-80 transition-opacity">✦</div>
                        <div className="absolute bottom-6 right-10 text-[var(--accent-mint)] opacity-30 group-hover:opacity-70 transition-opacity">✧</div>
                    </button>
                    <input type="file" ref={fileInputRef} className="hidden" accept=".zip,.flourish,application/zip" onChange={handleFileChange} />
                </main>
                
                {recentProjects.length > 0 && (
                    <section className="mt-8">
                        <h3 className="text-xs font-semibold text-[var(--text-muted)] mb-5 flex items-center gap-3 uppercase tracking-widest">
                            <span className="w-8 h-[1px] bg-gradient-to-r from-transparent to-[var(--accent-lavender)]" />
                            <ClockIcon className="w-4 h-4 text-[var(--accent-lavender)]" />
                            {t('recentProjects')}
                            <span className="w-8 h-[1px] bg-gradient-to-l from-transparent to-[var(--accent-lavender)]" />
                        </h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {recentProjects.map((recent, index) => (
                                <div
                                    key={recent.id}
                                    className="group relative rounded-2xl p-5 cursor-pointer transition-all duration-300 hover:scale-[1.02]"
                                    style={{
                                        background: 'linear-gradient(180deg, var(--bg-tertiary) 0%, var(--bg-secondary) 100%)',
                                        border: '1px solid var(--border-subtle)',
                                        boxShadow: 'var(--shadow-md)',
                                        animationDelay: `${index * 0.1}s`
                                    }}
                                    onClick={() => {
                                        if (recent.filePath) {
                                            handleOpenFromPath(recent.filePath);
                                        } else {
                                            isElectron ? handleNativeOpen() : handleFileOpen();
                                        }
                                    }}
                                    title={recent.filePath ? t('openFile', { path: recent.filePath }) : t('importToContinue')}
                                >
                                    <div 
                                        className="absolute top-0 left-4 right-4 h-[2px] rounded-full"
                                        style={{
                                            background: `linear-gradient(90deg, 
                                                ${['var(--accent-pink)', 'var(--accent-cyan)', 'var(--accent-mint)', 'var(--accent-lavender)', 'var(--accent-peach)'][index % 5]}, 
                                                transparent)`
                                        }}
                                    />
                                    
                                    <button
                                        onClick={(e) => handleRemoveRecent(recent.id, e)}
                                        className="absolute top-4 right-4 p-2 rounded-xl opacity-0 group-hover:opacity-100 bg-[var(--bg-primary)]/80 hover:bg-red-500/20 text-[var(--text-muted)] hover:text-red-400 transition-all backdrop-blur-sm"
                                        title={t('removeFromRecent')}
                                    >
                                        <TrashIcon className="w-3.5 h-3.5" />
                                    </button>
                                    <h4 className="font-bold text-[var(--text-primary)] truncate pr-10 mb-3">
                                        {recent.title}
                                    </h4>
                                    <div className="flex items-center gap-3 text-xs text-[var(--text-muted)]">
                                        <span className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[var(--bg-primary)]/50">
                                            📖 {recent.sceneCount}
                                        </span>
                                        <span className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-[var(--bg-primary)]/50">
                                            👤 {recent.characterCount}
                                        </span>
                                    </div>
                                    <p className="text-xs text-[var(--text-tertiary)] mt-3 flex items-center gap-1.5">
                                        <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-mint)]" />
                                        {formatTimeAgo(recent.lastOpened)}
                                    </p>
                                    {recent.filePath && (
                                        <p className="text-[10px] text-[var(--text-muted)] mt-1.5 truncate opacity-60" title={recent.filePath}>
                                            📁 {recent.filePath}
                                        </p>
                                    )}
                                </div>
                            ))}
                        </div>
                    </section>
                )}

                {isElectron && savedProjectFiles.length > 0 && (
                    <section className="mt-6">
                        <h3 className="text-xs font-semibold text-[var(--text-muted)] mb-5 flex items-center gap-3 uppercase tracking-widest">
                            <span className="w-8 h-[1px] bg-gradient-to-r from-transparent to-[var(--accent-cyan)]" />
                            <span className="text-base">📂</span>
                            {t('savedProjects')}
                            <span className="w-8 h-[1px] bg-gradient-to-l from-transparent to-[var(--accent-cyan)]" />
                        </h3>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                            {savedProjectFiles.map((file) => (
                                <button
                                    key={file.path}
                                    onClick={() => handleOpenFromPath(file.path)}
                                    className="group relative rounded-xl p-4 text-left transition-all duration-200 hover:scale-[1.01]"
                                    style={{
                                        background: 'var(--bg-tertiary)',
                                        border: '1px solid var(--border-subtle)',
                                    }}
                                    title={file.path}
                                >
                                    <div className="font-semibold text-sm text-[var(--text-primary)] truncate mb-1">
                                        {file.name.replace(/\.(flourish|zip)$/i, '')}
                                    </div>
                                    <div className="flex items-center gap-3 text-[10px] text-[var(--text-muted)]">
                                        <span>{(file.size / 1024).toFixed(0)} KB</span>
                                        <span>{formatTimeAgo(file.modified)}</span>
                                    </div>
                                </button>
                            ))}
                        </div>
                    </section>
                )}
                
                 <footer className="text-center mt-8 pb-4 text-[var(--text-muted)] text-sm">
                    {isElectron ? (
                        <>
                            <p className="opacity-70"><Trans t={t} i18nKey="projectsFolderNote" components={{ strong: <strong /> }} /></p>
                            <div className="flex items-center justify-center gap-4 mt-3">
                                <button
                                    onClick={handleRevealProjectsFolder}
                                    className="text-sm text-[var(--text-secondary)] hover:text-[var(--accent-cyan)] transition-all inline-flex items-center gap-2 group"
                                >
                                    📂 {t('openProjectsFolder')}
                                    <span className="group-hover:translate-x-1 transition-transform">→</span>
                                </button>
                                <span className="text-[var(--border-subtle)]">|</span>
                                <button
                                    onClick={() => setShowChangelog(true)}
                                    className="text-sm text-[var(--text-secondary)] hover:text-[var(--accent-cyan)] transition-all inline-flex items-center gap-2 group"
                                >
                                    {t('viewLatestChanges')}
                                    <span className="group-hover:translate-x-1 transition-transform">→</span>
                                </button>
                                {recoveryProjects.length > 0 && <>
                                    <span className="text-[var(--border-subtle)]">|</span>
                                    <button
                                        onClick={() => setShowRecovery(true)}
                                        className="text-sm text-[var(--text-secondary)] hover:text-[var(--accent-cyan)] transition-all inline-flex items-center gap-2 group"
                                    >
                                        🛟 {t('recovery.link', 'Recovery copies')}
                                        <span className="group-hover:translate-x-1 transition-transform">→</span>
                                    </button>
                                </>}
                                {(window as any).electronAPI?.listProjectStores && <>
                                    <span className="text-[var(--border-subtle)]">|</span>
                                    <button
                                        onClick={() => setShowStorage(true)}
                                        className="text-sm text-[var(--text-secondary)] hover:text-[var(--accent-cyan)] transition-all inline-flex items-center gap-2 group"
                                    >
                                        💾 {t('storage.open', 'Storage')}
                                        <span className="group-hover:translate-x-1 transition-transform">→</span>
                                    </button>
                                </>}
                            </div>
                        </>
                    ) : (
                        <>
                            <p className="opacity-70">{t('inMemoryNote')}</p>
                            <button
                                onClick={() => setShowChangelog(true)}
                                className="mt-4 text-sm text-[var(--text-secondary)] hover:text-[var(--accent-cyan)] transition-all inline-flex items-center gap-2 group"
                            >
                                {t('viewLatestChanges')}
                                <span className="group-hover:translate-x-1 transition-transform">→</span>
                            </button>
                            {recoveryProjects.length > 0 && (
                                <button
                                    onClick={() => setShowRecovery(true)}
                                    className="mt-4 ml-4 text-sm text-[var(--text-secondary)] hover:text-[var(--accent-cyan)] transition-all inline-flex items-center gap-2 group"
                                >
                                    🛟 {t('recovery.link', 'Recovery copies')}
                                    <span className="group-hover:translate-x-1 transition-transform">→</span>
                                </button>
                            )}
                        </>
                    )}
                    <p className="mt-4 text-xs opacity-50 font-mono">v{typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '—'}</p>
                </footer>
            </div>
            <ChangelogModal visible={showChangelog} onClose={() => setShowChangelog(false)} />
            {newProjectOpen && <NewProjectDialog onClose={() => setNewProjectOpen(false)} onCreate={choice => handleCreateNew(choice)} />}
            <ConfirmationModal isOpen={otherWindowWork} title={t('recovery.otherWindowTitle', 'Unsaved changes in another window')}
                confirmLabel={t('recovery.otherWindowClose', 'Close and lose them')}
                onClose={() => { setOtherWindowWork(false); (window as any).electronAPI?.cancelQuit?.(); }}
                onConfirm={() => { setOtherWindowWork(false); (window as any).electronAPI?.confirmQuit?.(true); }}>
                {t('recovery.otherWindowText', 'A separate window still has changes that aren’t saved. To keep them, open the project here and save it.')}
            </ConfirmationModal>
            <LoadingOverlay
                isVisible={isImporting}
                message={t('importingProject')}
                progress={importProgress && importProgress.total > 0 ? (importProgress.done / importProgress.total) * 100 : undefined}
                subMessage={
                    importProgress && importProgress.total > 0
                        ? `${importProgress.label ? `${importProgress.label} — ` : ''}${importProgress.done}/${importProgress.total}`
                        : t('importingProjectSub')
                }
            />
        </div>
    );
};
