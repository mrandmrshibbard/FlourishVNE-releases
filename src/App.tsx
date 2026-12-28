import React, { useState, useEffect, useCallback, useRef } from 'react';
import ContextMenuLabels from './components/ContextMenuLabels';
import CopyQuestion from './features/project/CopyQuestion';
import { SaveShortcut } from './features/project/saveShortcut';
import { clearRecoveryOrigin } from './utils/recoveryOrigin';
import { ProjectProvider } from './contexts/ProjectContext';
import {studioDrafts,reviewStudioDrafts,hasProjectEdits} from './utils/studioDraftRegistry';
import { UIScreenThemeProvider } from './contexts/UIScreenThemeContext';
import { ToastProvider, useToast } from './contexts/ToastContext';
import { useTranslation } from 'react-i18next';
import VisualNovelEditor from './components/VisualNovelEditor';
import InspectorWindow from './components/InspectorWindow';
import CanvasWindow from './components/CanvasWindow';
import InGameWindow from './components/InGameWindow';
import TestPlayWindow from './components/TestPlayWindow';
import { getManagerWindowType } from './utils/windowManager';
import { ProjectHub, saveRecentProject } from './components/ProjectHub';
import { MusicPlayer } from './components/MusicPlayer';
import AutoUpdateBanner from './components/AutoUpdateBanner';
import { VNProject } from './types/project';
import { NavigationTab } from './components/NavigationTabs';
import { toggleBackgroundMusic, getCurrentSongName, isBgmPlaying } from './utils/hubAudio';
import { importProject, lastImportRepair, lastImportUnread } from './utils/projectPackager';
import { noteUnreadMedia } from './utils/unreadMedia';
import { openProjectSource, type OpenedProjectFile } from './utils/projectArchiveSource';
import { runMenuCommand, type MenuCommand } from './utils/menuCommands';

try {
    if (new URLSearchParams(window.location.search).has('manager') ||
        /[?&#]manager=/.test(window.location.href)) {
        (window as any).__IS_MANAGER_WINDOW__ = true;
    }
} catch {  }

function isManagerWindow(): boolean {
    return !!(window as any).__IS_MANAGER_WINDOW__;
}

function isEditorDebugEnabled(): boolean {
    try {
        return window.localStorage.getItem('flourish:editorDebug') === '1';
    } catch {
        return false;
    }
}

function editorDebugLog(...args: unknown[]): void {
    if (!isEditorDebugEnabled()) return;
    console.log(...args);
}


const OPEN_FILE_RESULT_EVENT = 'flourish:openFileResult';
const FileOpenNotifier: React.FC = () => {
    const toast = useToast();
    const { t } = useTranslation('hub');
    React.useEffect(() => {
        const onResult = (e: Event) => {
            const d = (e as CustomEvent).detail as { kind: string; message?: string; lost?: number };
            if (d.kind === 'error') {
                toast.error(t('toast.openFailed', { error: d.message || 'Unknown error' }), { duration: 10000 });
            } else if (d.kind === 'unread') {
                toast.warning(t('toast.unreadMedia', '{{count}} file(s) in this project couldn’t be read, so they’re missing for now. Saving over the project file would leave them out of it: open it again later, or use Save As.', { count: d.lost }), { duration: 0 });
            } else if (d.kind === 'repaired') {
                toast.warning(
                    (d.lost ?? 0) > 0
                        ? t('toast.repairedPartial', 'This project file was damaged when a save was interrupted. Your story was recovered, but {{count}} file(s) were lost and need to be imported again. Save now to repair the file.', { count: d.lost })
                        : t('toast.repaired', 'This project file was damaged when a save was interrupted, but everything was recovered. Save now to repair the file.'),
                    { duration: 12000 },
                );
            }
        };
        window.addEventListener(OPEN_FILE_RESULT_EVENT, onResult);
        return () => window.removeEventListener(OPEN_FILE_RESULT_EVENT, onResult);
    }, [toast, t]);
    return null;
};

const announceOpenFileResult = (detail: { kind: string; message?: string; lost?: number }) => {
    setTimeout(() => window.dispatchEvent(new CustomEvent(OPEN_FILE_RESULT_EVENT, { detail })), 250);
};

const App = () => {
    const { t } = useTranslation('hub');
    const [activeProject, setActiveProject] = useState<VNProject | null>(null);
    const activeProjectRef=useRef(activeProject);activeProjectRef.current=activeProject;
    const [openSequence,setOpenSequence]=useState(0);
    const projectOpenedRef = useRef(false);
    const [initialTab, setInitialTab] = useState<NavigationTab | undefined>(undefined);

    const [isMusicPlaying, setIsMusicPlaying] = useState(false);
    const [currentSongName, setCurrentSongName] = useState('');

    useEffect(() => {
        if (typeof (window as any).__dismissSplash === 'function') {
            (window as any).__dismissSplash();
        }

        if (isManagerWindow()) return;

        const tryAutoPlay = () => {
            try {
                toggleBackgroundMusic(true);
                setIsMusicPlaying(true);
                setCurrentSongName(getCurrentSongName());
            } catch {  }
        };
        tryAutoPlay();
        const clickFallback = () => {
            if (!projectOpenedRef.current && !isBgmPlaying()) tryAutoPlay();
            document.removeEventListener('click', clickFallback);
        };
        document.addEventListener('click', clickFallback, { once: true });
        return () => document.removeEventListener('click', clickFallback);
    }, []);

    const stopHubMusic = useCallback(() => {
        projectOpenedRef.current = true;
        toggleBackgroundMusic(false);
        setIsMusicPlaying(false);
    }, []);

    const handleMusicPlayingChange = useCallback((playing: boolean) => {
        setIsMusicPlaying(playing);
        if (playing) setCurrentSongName(getCurrentSongName());
    }, []);

    const handleSongChange = useCallback((name: string) => {
        setCurrentSongName(name);
    }, []);

    useEffect(() => {
        if ((window as any).electronAPI?.onWindowType) {
            (window as any).electronAPI.onWindowType((data: { type: NavigationTab; project?: VNProject; context?: any; panelsOpen?: any; inGameState?: any }) => {
                editorDebugLog('Received window data:', data);
                setInitialTab(data.type);
                if (data.context) {
                    (window as any).__FLOURISH_EDITOR_CONTEXT__ = data.context;
                }
                if (data.inGameState) {
                    (window as any).__FLOURISH_INGAME_STATE__ = data.inGameState;
                }
                if (data.panelsOpen !== undefined) {
                    (window as any).__FLOURISH_PANELS_OPEN__ = data.panelsOpen;
                }
                if (data.project) {
                    setActiveProject(data.project);
                }
                (window as any).__IS_MANAGER_WINDOW__ = true;
                stopHubMusic();
            });
        }
    }, []);

    useEffect(() => {
        const api = (window as any).electronAPI;
        if (isManagerWindow() || !api?.onMenuCommand) return;
        const stop = api.onMenuCommand((command: MenuCommand) => runMenuCommand(command));
        return typeof stop === 'function' ? stop : undefined;
    }, []);

    useEffect(() => {
        if (activeProject) {
            (window as any).__FLOURISH_PROJECT__ = activeProject;
        }
    }, [activeProject]);

    useEffect(() => {
        const api = (window as any).electronAPI;
        if (!api?.onOpenFile || !api?.readProjectFile) return;

        api.onOpenFile(async (filePath: string) => {
            editorDebugLog('Received open-file request:', filePath);
            let opened: OpenedProjectFile | null = null;
            try {
                try { opened = await openProjectSource(filePath); }
                catch (error) {
                    console.error('Failed to read file:', error);
                    announceOpenFileResult({ kind: 'error', message: error instanceof Error ? error.message : String(error) });
                    return;
                }
                if (!opened) return;
                if(activeProjectRef.current) {
                    if(studioDrafts.active().length){reviewStudioDrafts();throw Error('Review unapplied work before opening another project.');}
                    if(hasProjectEdits())throw Error('Save or close the current project before opening another file. Its unsaved edits have been kept.');
                    const leave=api.prepareProjectClose?.(false);
                    if(leave&&leave.allowed!==true)throw Error(leave.error||'Review the current project before opening another file.');
                }
                const { project } = await importProject(opened.data,undefined,{staged:true,filePath,opening:true});
                if(activeProjectRef.current&&(studioDrafts.active().length||hasProjectEdits()))throw Error('The current project changed while the file was opening. Its edits have been kept; open the file again after saving.');
                if(activeProjectRef.current){const leave=api.prepareProjectClose?.(false);if(leave&&leave.allowed!==true)throw Error(leave.error||'Another editor changed while the file was opening. Review its work first.');}

                stopHubMusic();
                saveRecentProject(project, filePath);
                clearRecoveryOrigin(project.id);
                setActiveProject(project);
                setOpenSequence(value=>value+1);
                if (lastImportRepair) {
                    announceOpenFileResult({ kind: 'repaired', lost: lastImportRepair.lost.length });
                }
                noteUnreadMedia(project.id, filePath, lastImportUnread);
                if (lastImportUnread.length) announceOpenFileResult({ kind: 'unread', lost: lastImportUnread.length });
            } catch (err) {
                console.error('Failed to open project file:', err);
                announceOpenFileResult({ kind: 'error', message: err instanceof Error ? err.message : String(err) });
            } finally {
                opened?.close();
            }
        });
    }, []);

    const handleProjectSelect = (project: VNProject) => {
        if (activeProjectRef.current) return;
        if(studioDrafts.active().length){reviewStudioDrafts();return;}
        stopHubMusic();
        activeProjectRef.current = project;
        setActiveProject(project);
        setOpenSequence(value=>value+1);
    };

    const handleCloseProject = () => {
        if(studioDrafts.active().length){reviewStudioDrafts();return;}
        setActiveProject(null);
    };

    const managerType = getManagerWindowType();

    if (managerType === 'testplay') {
        if (!activeProject) {
            return (
                <ToastProvider>
                    <div className="h-screen flex items-center justify-center bg-black text-white text-sm">{t('hc.loading', 'Loading…')}</div>
                </ToastProvider>
            );
        }
        return (
            <ToastProvider>
                <ProjectProvider key={`${activeProject.id}:${openSequence}`} initialProject={activeProject} authoring={false}>
                    <TestPlayWindow />
                </ProjectProvider>
            </ToastProvider>
        );
    }

    const isPanelWindow = managerType === 'inspector' || managerType === 'canvas'
        || managerType === 'ingame-canvas' || managerType === 'ingame-properties';

    if (isPanelWindow) {
        if (!activeProject) {
            return (
                <ToastProvider>
                    <div className="h-screen flex items-center justify-center bg-[var(--bg-primary)] text-[var(--text-secondary)] text-sm">
                        {t('hc.loading', 'Loading…')}
                    </div>
                </ToastProvider>
            );
        }
        return (
            <ToastProvider>
                <ProjectProvider key={`${activeProject.id}:${openSequence}`} initialProject={activeProject} referenceTranslate={(key,fallback)=>t(key,fallback)}>
                    <UIScreenThemeProvider>
                        <SaveShortcut />
                        {managerType === 'inspector' && <InspectorWindow />}
                        {managerType === 'canvas' && <CanvasWindow />}
                        {managerType === 'ingame-canvas' && <InGameWindow part="canvas" />}
                        {managerType === 'ingame-properties' && <InGameWindow part="properties" />}
                    </UIScreenThemeProvider>
                </ProjectProvider>
            </ToastProvider>
        );
    }

    if (!activeProject) {
        return (
            <ToastProvider stepAside>
                <FileOpenNotifier /><ContextMenuLabels /><CopyQuestion />
                <AutoUpdateBanner />
                <ProjectHub onProjectSelect={handleProjectSelect} />
                {!isManagerWindow() && (
                    <MusicPlayer
                        isPlaying={isMusicPlaying}
                        onPlayingChange={handleMusicPlayingChange}
                        currentSong={currentSongName}
                        onSongChange={handleSongChange}
                    />
                )}
            </ToastProvider>
        );
    }

    return (
        <ToastProvider stepAside>
            <FileOpenNotifier /><ContextMenuLabels /><CopyQuestion />
            <AutoUpdateBanner />
            <ProjectProvider key={`${activeProject.id}:${openSequence}`} initialProject={activeProject} referenceTranslate={(key,fallback)=>t(key,fallback)}>
                <UIScreenThemeProvider>
                    <VisualNovelEditor onExit={handleCloseProject} initialTab={initialTab} />
                </UIScreenThemeProvider>
            </ProjectProvider>
        </ToastProvider>
    );
};

export default App;
