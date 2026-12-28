import ArtStudio from './art-studio/ArtStudio';
import { HistoryModal } from '../features/project-history/HistoryModal';
import { WordCountModal } from '../features/writing/WordCountModal';
import React, { useState, useEffect, useRef, useCallback } from 'react';
import ReactDOM from 'react-dom';
import ProjectReferencePanel from './references/ProjectReferencePanel';
import ProjectRecoveryStatus from './ProjectRecoveryStatus';
import {getRecoveryOrigin,clearRecoveryOrigin} from '../utils/recoveryOrigin';
import {studioDrafts,reviewStudioDrafts} from '../utils/studioDraftRegistry';
import { useTranslation } from 'react-i18next';
import { PlayIcon, HomeIcon, SaveIcon, ArrowUturnLeftIcon, ArrowUturnRightIcon, KeyboardIcon, SparklesIcon, GlobeIcon, CodeBracketIcon, PuzzlePieceIcon, GamepadIcon, HelpIcon, SwatchIcon, SearchIcon } from './icons';
import { useProject, useProjectRecovery } from '../contexts/ProjectContext';
import { useToast } from '../contexts/ToastContext';
import { exportProject } from '../utils/projectPackager';
import { estimateProjectAssetBytes, formatBytes, LARGE_PROJECT_WARN_BYTES, type ProjectAssetSize } from '../utils/projectAssetSize';
import { isElectronAssetStore, getProjectAssetSizes } from '../utils/assetStore';
import { saveRecentProject, getRecentProjectInfo } from './ProjectHub';
import { GameBuilder } from './GameBuilder';
import { isManagerWindow, closeAllManagerWindows, onPanelWindowState, openManagerWindow, isMultiWindowSupported, focusMainWindow } from '../utils/windowManager';
import { commitField, useSaveInMainWindow, useSaveShortcut } from '../features/project/saveShortcut';
import InfoModal from './ui/InfoModal';
import ConfirmationModal from './ui/ConfirmationModal';
import { forgetUnreadMedia, unreadMediaFor } from '../utils/unreadMedia';
import LoadingOverlay from './ui/LoadingOverlay';
import ThemeSelector from './ThemeSelector';
import { SeasonalHeaderDecor, SeasonalYearBadge } from './seasonal/SeasonalDecor';
import LocalizationPanel from './LocalizationPanel';
import HelpPanel from './HelpPanel';
import ScriptEditor from './ScriptEditor';
import PluginManagerUI from './PluginManagerUI';
import { ExtensionPanelsHost, useExtensionPanels, useExtensionMenuItems, runExtensionMenuItem, useExtensionDatabaseCategories } from './ExtensionPanelsHost';
import ExtensionDatabaseManager from './ExtensionDatabaseManager';
import CompareMergeModal from './collab/CompareMergeModal';
import { MusicPlayer } from './MusicPlayer';
import { isBgmPlaying, getCurrentSongName } from '../utils/hubAudio';
import { markLeftWithoutSaving } from '../utils/leftWithoutSaving';
import { askForNewProject, reloadWindow, takeMenuCommands, type MenuCommand } from '../utils/menuCommands';


const HeaderMusicPlayer: React.FC = () => {
    const [playing, setPlaying] = useState(isBgmPlaying());
    const [song, setSong] = useState(isBgmPlaying() ? getCurrentSongName() : '');
    useEffect(() => {
        const id = window.setInterval(() => {
            setPlaying(prev => (prev === isBgmPlaying() ? prev : isBgmPlaying()));
        }, 1000);
        return () => window.clearInterval(id);
    }, []);
    return (
        <MusicPlayer
            inline
            isPlaying={playing}
            onPlayingChange={(p) => { setPlaying(p); if (p) setSong(getCurrentSongName()); }}
            currentSong={song}
            onSongChange={setSong}
        />
    );
};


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

const Header: React.FC<{
    onPlay: () => void;
    title: string;
    onExit: () => void;
    onTitleChange: (newTitle: string) => void;
    navigationTabs?: React.ReactNode;
    onShowKeyboardShortcuts?: () => void;
}> = ({ onPlay, title, onExit, onTitleChange, navigationTabs, onShowKeyboardShortcuts }) => {
    const [isEditing, setIsEditing] = useState(false);
    const [currentTitle, setCurrentTitle] = useState(title);
    const [showBuilder, setShowBuilder] = useState(false);
    const [showLocalization, setShowLocalization] = useState(false);
    const [showArtStudio,setShowArtStudio]=useState(false);
    const [translationReturn,setTranslationReturn]=useState(false);
    useEffect(()=>{const receive=()=>setTranslationReturn(true); const art=()=>setShowArtStudio(true);window.addEventListener('flourish:translation-return',receive);window.addEventListener('flourish:art-studio',art);return()=>{window.removeEventListener('flourish:translation-return',receive);window.removeEventListener('flourish:art-studio',art);};},[]);
    const [showHelpPanel, setShowHelpPanel] = useState(false);
    const [showToolsMenu, setShowToolsMenu] = useState(false);
    const toolsButtonRef = useRef<HTMLButtonElement>(null);
    useEffect(() => {
        if (!showToolsMenu) return;
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !e.defaultPrevented) { e.preventDefault(); setShowToolsMenu(false); toolsButtonRef.current?.focus(); } };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [showToolsMenu]);
    const [showReferences,setShowReferences]=useState(false);
    const [referenceQuery,setReferenceQuery]=useState('');
    useEffect(()=>{const open=(e:Event)=>{setReferenceQuery((e as CustomEvent).detail?.query??'');setShowReferences(true);};window.addEventListener('flourish:references',open);return()=>window.removeEventListener('flourish:references',open);},[]);
    const [showScriptEditor, setShowScriptEditor] = useState(false);
    const [referenceScript,setReferenceScript]=useState<string>();
    useEffect(()=>{const navigate=(e:Event)=>{const p=(e as CustomEvent).detail;if(p?.[0]==='scripts'){setReferenceScript(String(p[1]));setShowScriptEditor(true);}if(p?.[0]==='localization')setShowLocalization(true);if(p?.[0]==='buildOptions')setShowBuilder(true);};window.addEventListener('flourish:reference-location',navigate);return()=>window.removeEventListener('flourish:reference-location',navigate);},[]);
    const [showPluginManager, setShowPluginManager] = useState(false);
    const [droppedPluginFile, setDroppedPluginFile] = useState<File | null>(null);
    const [showCompareMerge, setShowCompareMerge] = useState(false);
    const [showHistory, setShowHistory] = useState(false);
    const [showWordCount, setShowWordCount] = useState(false);
    const [showExitModal, setShowExitModal] = useState(false);
    const [showErrorModal, setShowErrorModal] = useState(false);
    const extensionPanels = useExtensionPanels();
    const extensionMenuItems = useExtensionMenuItems();
    const extensionDbCategories = useExtensionDatabaseCategories();
    const [showExtensionData, setShowExtensionData] = useState(false);
    const [openPanelIds, setOpenPanelIds] = useState<string[]>([]);
    const openExtensionPanel = (id: string) => setOpenPanelIds(ids => (ids.includes(id) ? ids : [...ids, id]));
    const closeExtensionPanel = (id: string) => setOpenPanelIds(ids => ids.filter(x => x !== id));
    const [errorMessage, setErrorMessage] = useState('');
    const [sizeWarn, setSizeWarn] = useState<ProjectAssetSize | null>(null);
    const sizeWarnResolveRef = useRef<((proceed: boolean) => void) | null>(null);
    const [unreadWarn, setUnreadWarn] = useState(0);
    const unreadWarnResolveRef = useRef<((proceed: boolean) => void) | null>(null);
    const [isExporting, setIsExporting] = useState(false);
    const [isExportingQuick, setIsExportingQuick] = useState(false);
    const [exitMode, setExitMode] = useState<'hub' | 'electron' | null>(null);
    const afterLeaving = useRef<MenuCommand | null>(null);
    const { project, dispatch, undo, redo, canUndo, canRedo, markSaved, isDirty, hasUnsavedChanges } = useProject();
    const { recoveryHealth, lastAutoSave, retryRecovery } = useProjectRecovery();
    const toast = useToast();
    const { t } = useTranslation(['header', 'common']);
    const isChildWindow = isManagerWindow();
    const prepareLeave = useCallback((discard = false) => {
        if (studioDrafts.active().length) { reviewStudioDrafts();return false; }
        const prepare = (window as any).electronAPI?.prepareProjectClose;
        if (!prepare) return true;
        const result = prepare(discard);
        if (result?.error) toast.error(result.error);
        return result?.allowed === true;
    }, [toast]);

    useEffect(() => {
        if (isChildWindow) return;
        const isExtFile = (name: string) => /\.(flourishext|zip|js|txt)$/i.test(name);
        const hasFiles = (e: DragEvent) => !!e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files');
        const onDragOver = (e: DragEvent) => { if (hasFiles(e)) e.preventDefault(); };
        const onDrop = (e: DragEvent) => {
            if (!hasFiles(e)) return;
            if (e.defaultPrevented) return;
            const file = Array.from(e.dataTransfer!.files || []).find(f => isExtFile(f.name));
            if (!file) { e.preventDefault(); return; }
            e.preventDefault();
            setDroppedPluginFile(file);
            setShowPluginManager(true);
        };
        const onOpenPlugins = () => setShowPluginManager(true);
        window.addEventListener('dragover', onDragOver);
        window.addEventListener('drop', onDrop);
        window.addEventListener('flourish:open-plugin-manager', onOpenPlugins);
        return () => { window.removeEventListener('dragover', onDragOver); window.removeEventListener('drop', onDrop); window.removeEventListener('flourish:open-plugin-manager', onOpenPlugins); };
    }, [isChildWindow]);

    const [anyPanelPopped, setAnyPanelPopped] = useState(false);
    useEffect(() => {
        onPanelWindowState((panels) => setAnyPanelPopped(
            !!(panels?.inspector || panels?.canvas || panels?.ingameCanvas || panels?.ingameProperties)
        ));
    }, []);

    const confirmLargeExport = useCallback(async (): Promise<boolean> => {
        const data = estimateProjectAssetBytes(project);
        let total = data.total;
        let largest = data.largest;
        if (isElectronAssetStore()) {
            const { total: fileTotal, sizes } = await getProjectAssetSizes(project.id);
            total += fileTotal;
            if (largest.length === 0 && Object.keys(sizes).length) {
                largest = Object.entries(sizes)
                    .map(([rel, bytes]) => ({ name: rel.split('/').pop() || rel, bytes, kind: rel.split('/')[1] || 'asset' }))
                    .sort((a, b) => b.bytes - a.bytes).slice(0, 6);
            }
        }
        if (total < LARGE_PROJECT_WARN_BYTES) return true;
        return new Promise<boolean>(resolve => {
            sizeWarnResolveRef.current = resolve;
            focusMainWindow();
            setSizeWarn({ total, largest, embeddedCount: data.embeddedCount });
        });
    }, [project]);

    const confirmUnreadMedia = useCallback(async (overwritePath: string | undefined): Promise<boolean> => {
        const count = unreadMediaFor(project.id, overwritePath);
        if (!count) return true;
        const proceed = await new Promise<boolean>(resolve => {
            unreadWarnResolveRef.current = resolve;
            focusMainWindow();
            setUnreadWarn(count);
        });
        if (proceed) forgetUnreadMedia(project.id);
        return proceed;
    }, [project.id]);
    const resolveUnreadWarn = (proceed: boolean) => {
        setUnreadWarn(0);
        const r = unreadWarnResolveRef.current;
        unreadWarnResolveRef.current = null;
        r?.(proceed);
    };

    const resolveSizeWarn = useCallback((proceed: boolean) => {
        setSizeWarn(null);
        const r = sizeWarnResolveRef.current;
        sizeWarnResolveRef.current = null;
        if (r) r(proceed);
    }, []);

    useEffect(() => {
        editorDebugLog('showExitModal changed:', showExitModal);
    }, [showExitModal]);

    useEffect(() => {
        if ((window as any).electronAPI?.onRequestSaveBeforeQuit) {
            const unsubscribe = (window as any).electronAPI.onRequestSaveBeforeQuit(() => commitField(() => {
                editorDebugLog('Received quit request from Electron');
                afterLeaving.current = null;
                if (!hasUnsavedChanges() && prepareLeave()) {
                    (window as any).electronAPI.confirmQuit();
                    return;
                }
                setExitMode('electron');
                setShowExitModal(true);
            }));
            return typeof unsubscribe === 'function' ? unsubscribe : undefined;
        }
    }, [hasUnsavedChanges, prepareLeave]);

    useEffect(() => {
        setCurrentTitle(title);
    }, [title]);

    const handleTitleBlur = () => {
        setIsEditing(false);
        if (currentTitle.trim()) {
            onTitleChange(currentTitle.trim());
        } else {
            setCurrentTitle(title);
        }
    };

    const handleTitleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter') {
            e.currentTarget.blur();
        } else if (e.key === 'Escape') {
            setCurrentTitle(title);
            setIsEditing(false);
        }
    };

    const resolveOverwritePath = (): string | undefined => {
        if(getRecoveryOrigin(project.id))return undefined;
        const saved = getRecentProjectInfo(project.id);
        return (saved?.filePath && saved.title === project.title) ? saved.filePath : undefined;
    };

    const handleExport = async (): Promise<boolean> => {
        if (!(await confirmLargeExport())) return false;
        if (!(await confirmUnreadMedia(resolveOverwritePath()))) return false;
        setIsExportingQuick(true);
        try {
            const overwritePath = resolveOverwritePath();
            const result = await exportProject(project, overwritePath ? { overwritePath } : undefined);
            if (result.saved) {
                saveRecentProject(project, result.filePath);
                clearRecoveryOrigin(project.id);
                const savedLatest = markSaved(project);
                if (!savedLatest) toast.warning(t('toast.newerEditsUnsaved', 'Saved the earlier version. Newer edits are still unsaved. Save again to include them.'));
                if (result.missingAssets?.length) {
                    toast.warning(t('toast.savedMissingAssetsReport', 'Saved, but {{count}} file(s) couldn’t be found, so they aren’t in the saved project. That art or audio is missing until you replace it.', { count: result.missingAssets.length }),
                        { duration: 0, action: { label: t('toast.showMissingFiles', 'Show missing files'), onClick: () => { setReferenceQuery(''); setShowReferences(true); } } });
                } else if (savedLatest) {
                    toast.success(t('toast.saved', 'Project saved'));
                    return true;
                }
            }
        } catch (error) {
            console.error("Export failed:", error);
            setErrorMessage(`Failed to export project. ${error instanceof Error ? error.message : 'Unknown error'}`);
            setShowErrorModal(true);
        } finally {
            setIsExportingQuick(false);
        }
        return false;
    };

    const handleSaveAs = async () => {
        if (!(await confirmLargeExport())) return;
        setIsExportingQuick(true);
        try {
            const result = await exportProject(project);
            if (result.saved) {
                saveRecentProject(project, result.filePath);
                clearRecoveryOrigin(project.id);
                const savedLatest = markSaved(project);
                if (!savedLatest) toast.warning(t('toast.newerEditsUnsaved', 'Saved the earlier version. Newer edits are still unsaved. Save again to include them.'));
                if (result.missingAssets?.length) {
                    toast.warning(t('toast.savedMissingAssetsReport', 'Saved, but {{count}} file(s) couldn’t be found, so they aren’t in the saved project. That art or audio is missing until you replace it.', { count: result.missingAssets.length }),
                        { duration: 0, action: { label: t('toast.showMissingFiles', 'Show missing files'), onClick: () => { setReferenceQuery(''); setShowReferences(true); } } });
                } else if (savedLatest) {
                    toast.success(t('toast.saved', 'Project saved'));
                }
            }
        } catch (error) {
            console.error("Save As failed:", error);
            setErrorMessage(`Failed to save project. ${error instanceof Error ? error.message : 'Unknown error'}`);
            setShowErrorModal(true);
        } finally {
            setIsExportingQuick(false);
        }
    };

    const saveRunning = useRef(false);
    const oneSave = async (run: () => Promise<unknown>): Promise<boolean> => {
        if (saveRunning.current || isExporting || isExportingQuick) return false;
        saveRunning.current = true;
        try { return await run() === true; } finally { saveRunning.current = false; }
    };
    const save = () => oneSave(handleExport);
    const saveInMainWindow = useSaveInMainWindow();
    useSaveShortcut(isChildWindow ? saveInMainWindow : save);
    const saveForWindow = useRef(async () => false);
    saveForWindow.current = async () => {
        if (!resolveOverwritePath()) focusMainWindow();
        const saved = await save();
        if (!saved) focusMainWindow();
        return saved;
    };
    useEffect(() => {
        const api = (window as any).electronAPI;
        if (isChildWindow || !api?.onSaveFromWindow) return;
        return api.onSaveFromWindow(() => setTimeout(async () => api.saveFromWindowDone(await saveForWindow.current().catch(() => false)), 100));
    }, [isChildWindow]);

    const handleHubClick = () => {
        editorDebugLog('Hub button clicked, showing modal');
        if (!hasUnsavedChanges() && prepareLeave()) {
            closeAllManagerWindows();
            onExit();
            leaveDone();
            return;
        }
        setExitMode('hub');
        setShowExitModal(true);
    };
    const leaveDone = () => {
        const next = afterLeaving.current;
        afterLeaving.current = null;
        if (next === 'new-project') askForNewProject();
        else if (next) reloadWindow();
    };
    const hubClick = useRef(handleHubClick);
    hubClick.current = handleHubClick;
    useEffect(() => {
        if (isChildWindow) return;
        return takeMenuCommands(command => commitField(() => {
            focusMainWindow();
            afterLeaving.current = command;
            hubClick.current();
        }));
    }, [isChildWindow]);

    const handleConfirmReturn = async () => {
        const mode = exitMode;
        if (!(await confirmLargeExport())) return;
        if (!(await confirmUnreadMedia(resolveOverwritePath()))) return;
        setIsExporting(true);
        try {
            const overwritePath = resolveOverwritePath();
            const result = await exportProject(project, overwritePath ? { overwritePath } : undefined);

            if (!result.saved) {
                setIsExporting(false);
                return;
            }
            
            saveRecentProject(project, result.filePath);
                clearRecoveryOrigin(project.id);
            const savedLatest = markSaved(project);
            const keepEditing = () => {
                setIsExporting(false);
                toast.warning(t('toast.newerEditsBeforeLeaving', 'Newer edits are still unsaved. Save again before leaving, or choose to leave without saving.'));
            };
            if (!savedLatest) { keepEditing(); return; }
            
            setTimeout(() => {
                if (hasUnsavedChanges() || !prepareLeave()) { keepEditing(); return; }
                setShowExitModal(false);
                setIsExporting(false);

                if (mode === 'electron' && (window as any).electronAPI?.confirmQuit) {
                    (window as any).electronAPI.confirmQuit();
                } else {
                    if (mode === 'hub') {
                        closeAllManagerWindows();
                    }
                    onExit();
                    leaveDone();
                }

                setExitMode(null);
            }, 500);
        } catch (error) {
            console.error("Export failed:", error);
            setIsExporting(false);
            setShowExitModal(false);
            setErrorMessage(`Failed to export project. ${error instanceof Error ? error.message : 'Unknown error'}`);
            setShowErrorModal(true);
            setExitMode(null);
        }
    };

    const handleCancelReturn = () => {
        setShowExitModal(false);
        afterLeaving.current = null;
        
        if (exitMode === 'electron' && (window as any).electronAPI?.cancelQuit) {
            (window as any).electronAPI.cancelQuit();
        }

        setExitMode(null);
    };

    const handleReturnWithoutSaving = () => {
        if (!prepareLeave(true)) return;
        setShowExitModal(false);
        const mode = exitMode;
        
        if (mode === 'electron' && (window as any).electronAPI?.confirmQuit) {
            (window as any).electronAPI.confirmQuit(true);
        } else {
            if (mode === 'hub') {
                closeAllManagerWindows();
                markLeftWithoutSaving(project.id);
            }
            onExit();
            leaveDone();
        }

        setExitMode(null);
    };
    
    return (
        <>
        <header data-editor-header
            className={`px-3 py-2 flex items-center z-50 relative ${anyPanelPopped ? 'flex-wrap gap-y-1' : ''}`}
            style={{ 
                background: 'linear-gradient(180deg, var(--bg-tertiary) 0%, var(--bg-secondary) 100%)',
                borderBottom: '1px solid var(--border-subtle)',
                boxShadow: '0 4px 20px rgba(0, 0, 0, 0.3), inset 0 1px 0 rgba(255, 255, 255, 0.03)'
            }}
        >
            <SeasonalHeaderDecor />
            <div 
                className="absolute bottom-0 left-0 right-0 h-[1px]"
                style={{
                    background: 'linear-gradient(90deg, var(--accent-pink), var(--accent-lavender), var(--accent-cyan), var(--accent-mint))',
                    opacity: 0.3
                }}
            />
            
            {isChildWindow ? (
                <div className="flex-1 flex justify-center">
                    {navigationTabs}
                </div>
            ) : (
                <>
                    <div className="flex items-center gap-2 min-w-0 flex-shrink">
                        <button
                            onClick={handleHubClick}
                            className="flex-shrink-0 bg-[var(--bg-primary)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--accent-pink)] text-[var(--text-secondary)] hover:text-[var(--accent-pink)] font-medium px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all text-xs group"
                            title={t('returnToHub')}
                        >
                            <HomeIcon className="w-4 h-4 group-hover:scale-110 transition-transform" />
                            {t('hub')}
                        </button>
                        <div className="w-px h-6 bg-[var(--border-subtle)] flex-shrink-0" />
                        {isEditing ? (
                            <input
                                type="text"
                                value={currentTitle}
                                onChange={(e) => setCurrentTitle(e.target.value)}
                                onBlur={handleTitleBlur}
                                onKeyDown={handleTitleKeyDown}
                                className="font-heading bg-[var(--bg-primary)] text-sm font-semibold text-[var(--accent-cyan)] py-1 px-2 rounded-lg outline-none ring-2 ring-[var(--accent-cyan)]/50 min-w-0"
                                autoFocus
                            />
                        ) : (
                            <h1
                                className="font-heading text-sm font-semibold text-[var(--text-primary)] cursor-pointer hover:bg-[var(--bg-primary)] py-1 px-2 rounded-lg transition-colors truncate min-w-0 max-w-[8rem] xl:max-w-[14rem]"
                                onClick={() => setIsEditing(true)}
                                title={title}
                            >
                                {title}
                            </h1>
                        )}
                        <SeasonalYearBadge style={{ marginLeft: 6, flexShrink: 0 }} />
                    </div>
                    <div data-header-navigation className={anyPanelPopped ? 'order-first w-full flex justify-start' : 'flex-1 min-w-0 flex justify-start pl-2'}>
                        {navigationTabs}
                    </div>
                    <div data-header-actions className={`flex items-center gap-1.5 flex-shrink-0 ${anyPanelPopped ? 'ml-auto' : ''}`}>
                        <div className="flex items-center gap-1 bg-[var(--bg-primary)] rounded-lg p-0.5 border border-[var(--border-subtle)]">
                            <button
                                onClick={undo}
                                disabled={!canUndo}
                                className="hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] p-1.5 rounded-md flex items-center transition-all disabled:opacity-30 disabled:cursor-not-allowed"
                                title={t('undo')}
                            >
                                <ArrowUturnLeftIcon className="w-4 h-4" />
                            </button>
                            <button
                                onClick={redo}
                                disabled={!canRedo}
                                className="hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] p-1.5 rounded-md flex items-center transition-all disabled:opacity-30 disabled:cursor-not-allowed"
                                title={t('redo')}
                            >
                                <ArrowUturnRightIcon className="w-4 h-4" />
                            </button>
                            {onShowKeyboardShortcuts && (
                                <>
                                    <div className="w-px h-4 bg-[var(--border-subtle)]" />
                                    <button
                                        onClick={onShowKeyboardShortcuts}
                                        className="p-1.5 rounded-md flex items-center transition-colors text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
                                        title={t('keyboardShortcuts')}
                                        aria-label={t('keyboardShortcuts')}
                                    >
                                        <KeyboardIcon className="w-4 h-4" />
                                    </button>
                                </>
                            )}
                        </div>
                        <HeaderMusicPlayer />
                        <ThemeSelector />
                        <div className="relative">
                            <button
                                ref={toolsButtonRef}
                                aria-expanded={showToolsMenu}
                                onClick={() => setShowToolsMenu(!showToolsMenu)}
                                className="bg-[var(--bg-primary)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--accent-lavender)] text-[var(--text-secondary)] hover:text-[var(--accent-lavender)] font-medium px-2.5 py-1.5 rounded-lg flex items-center gap-1.5 transition-all text-xs group"
                                title={t('toolsMenu')}
                            >
                                <SparklesIcon className="w-4 h-4 group-hover:scale-110 transition-transform" />
                                {t('tools')}
                                <svg className={`w-3 h-3 transition-transform ${showToolsMenu ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" /></svg>
                            </button>
                            {showToolsMenu && (
                                <>
                                    <div className="fixed inset-0 z-40" onMouseDown={e => { if (e.target === e.currentTarget) setShowToolsMenu(false); }} />
                                    <div
                                        className="absolute right-0 top-full mt-1 z-50 w-48 rounded-lg border overflow-hidden"
                                        style={{
                                            background: 'var(--bg-secondary)',
                                            borderColor: 'var(--border-subtle)',
                                            boxShadow: '0 10px 40px rgba(0,0,0,0.5)'
                                        }}
                                    >
                                        <button className="w-full text-left px-3 py-2 text-xs flex items-center gap-2 transition-colors hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--accent-pink)]" onClick={()=>{setShowArtStudio(true);setShowToolsMenu(false);}}>
                                            <SwatchIcon className="w-4 h-4" />
                                            {t('f10.artStudio','Art Studio: create an image')}
                                        </button>
                                        <div className="h-px mx-2" style={{ background: 'var(--border-subtle)' }} />
                                        <button className="w-full text-left px-3 py-2 text-xs flex items-center gap-2 transition-colors hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-amber-400" onClick={()=>{setReferenceQuery('');setShowReferences(true);setShowToolsMenu(false);}}>
                                            <SearchIcon className="w-4 h-4" />
                                            {t('ui:f03.link_3',"References and repair")}
                                        </button>
                                        <div className="h-px mx-2" style={{ background: 'var(--border-subtle)' }} />
                                        <button className="w-full text-left px-3 py-2 text-xs flex items-center gap-2 transition-colors hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--accent-mint)]" onClick={()=>{window.dispatchEvent(new CustomEvent('flourish:studio-recovery'));setShowToolsMenu(false);}}>
                                            <ArrowUturnLeftIcon className="w-4 h-4" />
                                            {t('ui:clarity.recovery.title','Studio drafts and recovery')}
                                        </button>
                                        <div className="h-px mx-2" style={{ background: 'var(--border-subtle)' }} />
                                        <button
                                            onClick={() => { setShowLocalization(true); setShowToolsMenu(false); }}
                                            className="w-full text-left px-3 py-2 text-xs flex items-center gap-2 transition-colors hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--accent-mint)]"
                                        >
                                            <GlobeIcon className="w-4 h-4" />
                                            {t('localization')}
                                        </button>
                                        <div className="h-px mx-2" style={{ background: 'var(--border-subtle)' }} />
                                        <button
                                            onClick={() => { setShowScriptEditor(true); setShowToolsMenu(false); }}
                                            className="w-full text-left px-3 py-2 text-xs flex items-center gap-2 transition-colors hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-emerald-400"
                                        >
                                            <CodeBracketIcon className="w-4 h-4" />
                                            {t('scriptEditor')}
                                        </button>
                                        <div className="h-px mx-2" style={{ background: 'var(--border-subtle)' }} />
                                        <button
                                            onClick={() => { setShowPluginManager(true); setShowToolsMenu(false); }}
                                            className="w-full text-left px-3 py-2 text-xs flex items-center gap-2 transition-colors hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-violet-400"
                                        >
                                            <PuzzlePieceIcon className="w-4 h-4" />
                                            {t('pluginManager')}
                                        </button>
                                        <div className="h-px mx-2" style={{ background: 'var(--border-subtle)' }} />
                                        <button
                                            onClick={() => { setShowCompareMerge(true); setShowToolsMenu(false); }}
                                            className="w-full text-left px-3 py-2 text-xs flex items-center gap-2 transition-colors hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--accent-pink)]"
                                        >
                                            <span className="w-4 h-4 flex items-center justify-center text-[13px]">🤝</span>
                                            {t('compareMerge', 'Compare & Merge')}
                                        </button>
                                        <button
                                            onClick={() => { setShowHistory(true); setShowToolsMenu(false); }}
                                            data-testid="tools-history"
                                            className="w-full text-left px-3 py-2 text-xs flex items-center gap-2 transition-colors hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--accent-cyan)]"
                                        >
                                            <span className="w-4 h-4 flex items-center justify-center text-[13px]">🕘</span>
                                            {t('ui:history.menu', 'History (older versions)')}
                                        </button>
                                        <button
                                            onClick={() => { setShowWordCount(true); setShowToolsMenu(false); }}
                                            data-testid="tools-word-count"
                                            className="w-full text-left px-3 py-2 text-xs flex items-center gap-2 transition-colors hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--accent-cyan)]"
                                        >
                                            <span className="w-4 h-4 flex items-center justify-center text-[13px]">🔢</span>
                                            {t('ui:wordCount.menu', 'Word count')}
                                        </button>
                                        <div className="h-px mx-2" style={{ background: 'var(--border-subtle)' }} />
                                        <button
                                            onClick={() => { setShowHelpPanel(true); setShowToolsMenu(false); }}
                                            className="w-full text-left px-3 py-2 text-xs flex items-center gap-2 transition-colors hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--accent-cyan)]"
                                        >
                                            <HelpIcon className="w-4 h-4" />
                                            {t('helpDocs')}
                                        </button>
                                        {extensionPanels.length > 0 && (
                                            <>
                                                <div className="h-px mx-2" style={{ background: 'var(--border-subtle)' }} />
                                                <div className="px-3 pt-1.5 pb-0.5 text-[10px] uppercase tracking-wide text-[var(--text-muted)]">{t('extensionPanels', 'Extension Panels')}</div>
                                                {extensionPanels.map(({ panel }) => (
                                                    <button
                                                        key={panel.id}
                                                        onClick={() => { openExtensionPanel(panel.id); setShowToolsMenu(false); }}
                                                        className="w-full text-left px-3 py-2 text-xs flex items-center gap-2 transition-colors hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-violet-400"
                                                    >
                                                        <span className="w-4 h-4 flex items-center justify-center text-[13px]">{panel.icon || '🧩'}</span>
                                                        {panel.title}
                                                    </button>
                                                ))}
                                            </>
                                        )}
                                        {extensionMenuItems.length > 0 && (
                                            <>
                                                <div className="h-px mx-2" style={{ background: 'var(--border-subtle)' }} />
                                                <div className="px-3 pt-1.5 pb-0.5 text-[10px] uppercase tracking-wide text-[var(--text-muted)]">{t('extensionTools', 'Extension Tools')}</div>
                                                {extensionMenuItems.map((entry) => (
                                                    <button
                                                        key={entry.item.id}
                                                        onClick={() => { runExtensionMenuItem(entry); setShowToolsMenu(false); }}
                                                        className="w-full text-left px-3 py-2 text-xs flex items-center gap-2 transition-colors hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-violet-400"
                                                    >
                                                        <span className="w-4 h-4 flex items-center justify-center text-[13px]">{entry.item.icon || '🔧'}</span>
                                                        {entry.item.label}
                                                    </button>
                                                ))}
                                            </>
                                        )}
                                        {extensionDbCategories.length > 0 && (
                                            <>
                                                <div className="h-px mx-2" style={{ background: 'var(--border-subtle)' }} />
                                                <button
                                                    onClick={() => { setShowExtensionData(true); setShowToolsMenu(false); }}
                                                    className="w-full text-left px-3 py-2 text-xs flex items-center gap-2 transition-colors hover:bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-violet-400"
                                                >
                                                    <span className="w-4 h-4 flex items-center justify-center text-[13px]">🗃️</span>
                                                    {t('extensionData', 'Extension Data')}
                                                </button>
                                            </>
                                        )}
                                    </div>
                                </>
                            )}
                        </div>
                        <button
                            onClick={() => void save()}
                            disabled={isExporting || isExportingQuick}
                            className="bg-[var(--bg-primary)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--accent-lavender)] text-[var(--text-secondary)] hover:text-[var(--accent-lavender)] font-medium px-2.5 py-1.5 rounded-lg flex items-center gap-1.5 transition-all text-xs group disabled:opacity-50 disabled:cursor-not-allowed"
                            title={isExporting || isExportingQuick ? t('savingInProgress', 'Saving…') : t('saveToDisk') + ' · Ctrl+S'}
                        >
                            <SaveIcon className="w-4 h-4 group-hover:scale-110 transition-transform" />
                            {t('common:save')}
                        </button>
                        {typeof window !== 'undefined' && !!(window as any).electronAPI && (
                            <button
                                onClick={() => void oneSave(handleSaveAs)}
                                disabled={isExporting || isExportingQuick}
                                className="bg-[var(--bg-primary)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--accent-lavender)] text-[var(--text-secondary)] hover:text-[var(--accent-lavender)] font-medium px-2.5 py-1.5 rounded-lg flex items-center gap-1.5 transition-all text-xs group disabled:opacity-50 disabled:cursor-not-allowed"
                                title={t('saveAsTip', 'Choose where to save this project (and keep saving there)')}
                            >
                                <SaveIcon className="w-4 h-4 group-hover:scale-110 transition-transform" />
                                {t('saveAs', 'Save As…')}
                            </button>
                        )}
                        <div className="flex flex-col gap-0.5">
                            <div className="flex gap-0.5">
                                <button
                                    onClick={onPlay}
                                    className="btn-primary-gradient text-white font-semibold px-3 py-1 rounded-lg flex items-center justify-center gap-1 text-[11px] leading-tight flex-1"
                                >
                                    <PlayIcon className="w-3.5 h-3.5" />
                                    {t('play')}
                                </button>
                                {isMultiWindowSupported() && (
                                    <button
                                        onClick={() => openManagerWindow('testplay')}
                                        className="btn-primary-gradient text-white px-1.5 py-1 rounded-lg flex items-center justify-center text-[11px] leading-tight"
                                        title={t('playInWindow', 'Play in a separate window (with Reload)')}
                                    >
                                        ⧉
                                    </button>
                                )}
                            </div>
                            <button
                                data-tour="build"
                                onClick={() => setShowBuilder(true)}
                                className="bg-gradient-to-r from-emerald-600 to-green-600 hover:from-emerald-500 hover:to-green-500 text-white font-semibold px-3 py-1 rounded-lg flex items-center justify-center gap-1 transition-all text-[11px] leading-tight shadow-sm hover:shadow-md hover:shadow-green-500/20"
                                title={t('buildStandalone')}
                            >
                                <GamepadIcon className="w-3.5 h-3.5" />
                                {t('build')}
                            </button>
                        </div>
                    </div>
                </>
            )}
        </header>
        <ProjectRecoveryStatus health={recoveryHealth} lastSaved={lastAutoSave} retry={retryRecovery} origin={getRecoveryOrigin(project.id)} isDirty={isDirty} />
        {!isChildWindow && showBuilder && <GameBuilder project={project} onClose={() => setShowBuilder(false)} />}
        {!isChildWindow && showCompareMerge && <CompareMergeModal project={project} onClose={() => setShowCompareMerge(false)} />}
        {!isChildWindow && showHistory && <HistoryModal onClose={() => setShowHistory(false)} />}
        {!isChildWindow && showWordCount && <WordCountModal onClose={() => setShowWordCount(false)} />}
        
        {showExitModal && ReactDOM.createPortal(
            <div
                className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/75 backdrop-blur-sm"
                onMouseDown={(e) => { if (e.target === e.currentTarget) handleCancelReturn(); }}
                style={{ animation: 'fade-in 0.2s ease-out' }}
            >
                <div
                    className="bg-gradient-to-b from-[var(--bg-tertiary)] to-[var(--bg-secondary)] text-[var(--text-primary)] rounded-xl shadow-2xl w-full max-w-sm p-6 m-4 border border-[var(--border-default)]"
                    style={{
                        animation: 'modal-enter 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                        boxShadow: '0 12px 40px rgba(0,0,0,0.4), 0 0 60px rgba(168, 85, 247, 0.1)'
                    }}
                >
                    <h2 className="text-lg font-semibold mb-2 text-[var(--text-primary)]">{t('saveBeforeLeaving')}</h2>
                    <p className="text-sm text-[var(--text-secondary)] mb-5">{t('saveBeforeLeavingPrompt')}</p>
                    <div className="flex flex-col gap-2">
                        <button
                            onClick={handleConfirmReturn}
                            disabled={isExporting}
                            className="w-full px-4 py-3 rounded-lg bg-gradient-to-r from-[var(--accent-pink)] to-[var(--accent-purple)] hover:shadow-lg hover:shadow-[var(--accent-pink)]/25 transition-all text-white font-semibold text-sm disabled:opacity-60"
                        >
                            <span className="flex items-center justify-center gap-2">
                                <SaveIcon className="w-4 h-4" />
                                {isExporting ? t('saving') : t('saveAndLeave')}
                            </span>
                        </button>
                        <button
                            onClick={handleCancelReturn}
                            disabled={isExporting}
                            className="w-full px-4 py-2 rounded-lg bg-[var(--bg-primary)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--border-default)] transition-all font-medium text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                        >
                            {t('common:cancel')}
                        </button>
                        <div className="flex justify-center pt-1">
                            <button
                                onClick={handleReturnWithoutSaving}
                                disabled={isExporting}
                                className="text-xs text-[var(--text-muted)] hover:text-red-400 transition-colors underline underline-offset-2 disabled:opacity-40"
                            >
                                {t('exitWithoutSaving')}
                            </button>
                        </div>
                    </div>
                </div>
            </div>,
            document.body
        )}
        
        <InfoModal
            isOpen={showErrorModal}
            onClose={() => setShowErrorModal(false)}
            title={t('exportError')}
        >
            {errorMessage}
        </InfoModal>

        <ConfirmationModal isOpen={unreadWarn > 0} onClose={() => resolveUnreadWarn(false)} onConfirm={() => resolveUnreadWarn(true)}
            title={t('unreadMediaTitle', 'Save without some files?')} confirmLabel={t('unreadMediaProceed', 'Save anyway')}>
            {t('unreadMediaBody', '{{count}} file(s) in this project’s file couldn’t be read when it opened. Saving over the file now leaves them out of it. To keep the file as it is, use Save As instead.', { count: unreadWarn })}
        </ConfirmationModal>

        {sizeWarn && ReactDOM.createPortal(
            <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/75 backdrop-blur-sm"
                onMouseDown={(e) => { if (e.target === e.currentTarget) resolveSizeWarn(false); }}
                style={{ animation: 'fade-in 0.2s ease-out' }}>
                <div className="bg-gradient-to-b from-[var(--bg-tertiary)] to-[var(--bg-secondary)] text-[var(--text-primary)] rounded-xl shadow-2xl w-full max-w-md p-6 m-4 border border-[var(--border-default)]"
                    style={{ animation: 'modal-enter 0.3s cubic-bezier(0.4, 0, 0.2, 1)', boxShadow: '0 12px 40px rgba(0,0,0,0.4)' }}>
                    <h2 className="text-lg font-semibold mb-1">{t('largeExport.title', 'This project is large')}</h2>
                    <p className="text-sm text-[var(--text-secondary)] mb-3">
                        {t('largeExport.body', 'Its media adds up to about {{size}}. The export will still work, but it may be slow and produce a large file. Compressing your biggest assets keeps things fast and small.', { size: formatBytes(sizeWarn.total) })}
                    </p>
                    {sizeWarn.largest.length > 0 && (
                        <div className="mb-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-2 max-h-44 overflow-y-auto">
                            <div className="text-[11px] uppercase tracking-wide text-[var(--text-muted)] mb-1 px-1">{t('largeExport.biggest', 'Biggest assets')}</div>
                            {sizeWarn.largest.map((a, i) => (
                                <div key={i} className="flex items-center justify-between gap-2 text-xs px-1 py-0.5">
                                    <span className="truncate text-[var(--text-secondary)]"><span className="text-[var(--text-muted)]">[{a.kind}]</span> {a.name}</span>
                                    <span className="flex-shrink-0 font-medium text-[var(--text-primary)]">{formatBytes(a.bytes)}</span>
                                </div>
                            ))}
                        </div>
                    )}
                    <div className="flex flex-col gap-2">
                        <button onClick={() => resolveSizeWarn(true)}
                            className="w-full px-4 py-3 rounded-lg bg-gradient-to-r from-[var(--accent-pink)] to-[var(--accent-purple)] hover:shadow-lg transition-all text-white font-semibold text-sm">
                            {t('largeExport.proceed', 'Export anyway')}
                        </button>
                        <button onClick={() => resolveSizeWarn(false)}
                            className="w-full px-4 py-2 rounded-lg bg-[var(--bg-primary)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] transition-all font-medium text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
                            {t('common:cancel')}
                        </button>
                    </div>
                </div>
            </div>,
            document.body
        )}
        
        {showReferences&&<ProjectReferencePanel initialQuery={referenceQuery} onClose={()=>setShowReferences(false)}/>}
        <LoadingOverlay 
            isVisible={isExportingQuick}
            message={t('exportingProject')}
            subMessage={t('packagingFiles')}
        />
        
        {!isChildWindow && (
            <>{showArtStudio && <ArtStudio onClose={()=>setShowArtStudio(false)}/>}
            {translationReturn && !showLocalization && <button className="fixed bottom-3 left-3 z-40 rounded p-2 bg-[var(--bg-secondary)] border border-[var(--border-default)]" onClick={()=>{setShowLocalization(true);setTranslationReturn(false);}}>{t('f10.returnTranslation','Return to translation review')}</button>}
            <LocalizationPanel
                isOpen={showLocalization}
                onClose={() => setShowLocalization(false)}
            />
            </>
        )}
        
        {!isChildWindow && (
            <HelpPanel
                isOpen={showHelpPanel}
                onClose={() => setShowHelpPanel(false)}
            />
        )}
        
        {!isChildWindow && showScriptEditor && (
            <ScriptEditor initialScriptId={referenceScript} onClose={() => {setShowScriptEditor(false);setReferenceScript(undefined);}} />
        )}
        
        {!isChildWindow && showPluginManager && (
            <PluginManagerUI
                onClose={() => setShowPluginManager(false)}
                initialFile={droppedPluginFile}
                onInitialFileConsumed={() => setDroppedPluginFile(null)}
            />
        )}

        {!isChildWindow && <ExtensionPanelsHost openIds={openPanelIds} onClose={closeExtensionPanel} />}
        {!isChildWindow && showExtensionData && <ExtensionDatabaseManager onClose={() => setShowExtensionData(false)} />}
    </>
    );
};

export default Header;
