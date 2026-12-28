import { migrateOpenedProject } from '../features/project/openMigrations';
import { isCtrlLetter, isEditorShortcutBlocked } from '../utils/editorShortcuts';
import { reviewBranchRemoval, type BranchRemoval } from '../utils/branchRemoval';
import BranchRemovalDialog from '../components/references/BranchRemovalDialog';
import React, { createContext, Dispatch, useContext, useCallback, useMemo, useRef, useState, useEffect, useLayoutEffect } from 'react';
import { VNProject } from '../types/project';
import { ProjectAction } from '../state/actions';
import { rootReducer } from '../state/rootReducer';
import { reviewReferenceChange, ReferenceChange } from '../utils/referenceChange';
import ReferenceImpactDialog from '../components/references/ReferenceImpactDialog';
import { skipDeleteCheck } from '../utils/editorPreferences';
import {reconcileProjectFontFaces} from '../utils/styleUtils';
import { saveProjectToIDB, type AutoSaveMeta } from '../utils/storage';
import { noteSavedToFile } from '../utils/unsavedWork';
import { getRecoveryOrigin } from '../utils/recoveryOrigin';
import { leftWithoutSaving } from '../utils/leftWithoutSaving';
import { createLogger } from '../utils/logger';
import { WorkflowTracker } from '../features/analytics/WorkflowTracker';
import { useToast } from './ToastContext';
import { useTranslation } from 'react-i18next';
import { pluginManager } from '../features/plugins/PluginManagerService';
import { isManagerWindow } from '../utils/windowManager';
import { externalizeProjectAssets, type MigrationProgress } from '../utils/assetMigration';
import { isElectronAssetStore } from '../utils/assetStore';
import MigrationStatusBar from '../components/MigrationStatusBar';
import { setVariableDefinitions, setAssetNameResolver } from '../components/live-preview/systems/conditionEvaluator';
import { findAssetById } from '../features/assets/assetOptions';
import { historyEditKey, sameProjectValue } from '../utils/projectHistory';
import { projectChanges, applyProjectDelta, type ProjectSessionFrame, type ProjectSessionUpdate } from '../utils/projectChanges';
import ProjectSyncDialog from '../components/ProjectSyncDialog';
import StudioRecoveryPanel from '../components/StudioRecoveryPanel';
import {bindProjectDirty,studioDrafts,reviewStudioDrafts} from '../utils/studioDraftRegistry';

interface UndoRedoState {
  past: VNProject[];
  present: VNProject;
  future: VNProject[];
}

const log = createLogger('ProjectContext');
const AUTO_SAVE_INTERVAL = 2 * 60 * 1000;
const MAX_HISTORY = 20;
const COALESCE_MS = 300;
const MAX_GROUP_MS = 2000;

export interface HistoryGroupHint { group: string; withinMs?: number }
export type ProjectDispatch = Dispatch<ProjectAction> & ((action: ProjectAction, history?: HistoryGroupHint) => void);

const describeProject = (project: VNProject) => {
  setVariableDefinitions(project.variables);
  setAssetNameResolver((id: string) => findAssetById(project, id)?.name);
};

export const ProjectContext = createContext<{
  project: VNProject;
  getProject?: () => VNProject;
  dispatch: ProjectDispatch;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  isDirty: boolean;
  markSaved: (savedProject?: VNProject) => boolean;
  hasUnsavedChanges: () => boolean;
} | null>(null);

export const ProjectRecoveryContext = createContext<{
  lastAutoSave: number | null;
  recoveryHealth: 'idle' | 'saving' | 'healthy' | 'failed';
  retryRecovery: () => void;
} | null>(null);

const toldKeptWork = new Set<string>();

export const ProjectProvider: React.FC<{
  children: React.ReactNode;
  initialProject: VNProject;
  authoring?: boolean;
  referenceTranslate?:(key:string,fallback:string)=>string;
}> = ({ children, initialProject, authoring = true,referenceTranslate }) => {
  const outerProject = useContext(ProjectContext)?.project;
  const sharesSession = outerProject === undefined;
  const toast = useToast();
  const { t, i18n } = useTranslation('ui');
  const undoRef = useRef<() => void>(() => {});
  const [referenceReview,setReferenceReview]=useState<ReferenceChange|null>(null);
  const referenceReviewRef=useRef<ReferenceChange|null>(null);
  const [history, setHistory] = useState<UndoRedoState>(() => {
    const migrated = migrateOpenedProject(initialProject, t('characters:editor.baseLayerName', 'Base'));
    return { past: [], present: migrated, future: [] };
  });
  const [recoveryHealth,setRecoveryHealth]=useState<'idle'|'saving'|'healthy'|'failed'>('idle');
  const recoveryWriteSequence=useRef(0);
  const [lastAutoSave, setLastAutoSave] = useState<number | null>(null);
  const [savedProject, setSavedProject] = useState(history.present);
  const savedProjectRef = useRef(savedProject);
  const [savedCount, setSavedCount] = useState(0);
  const [sessionFrame, setSessionFrame] = useState<ProjectSessionFrame | null>(null);
  const sessionRef = useRef<ProjectSessionFrame | null>(null);
  const clientId = useRef(`editor-${Math.random().toString(36).slice(2)}`);
  const [syncFailure, setSyncFailure] = useState<{ message: string; project: VNProject } | null>(null);
  const failureRef = useRef(syncFailure);
  const isDirty = !!syncFailure || (sessionFrame ? sessionFrame.isDirty : !sameProjectValue(history.present, savedProject));
  const [migration, setMigration] = useState<MigrationProgress | null>(null);

  describeProject(history.present);

  const historyRef = useRef(history);
  const lastActionTime = useRef(0);
  const lastEditKey = useRef<string | null>(null);

  const applySessionFrame = useCallback((update: ProjectSessionUpdate): ProjectSessionFrame => {
    const previous = sessionRef.current;
    if (previous && (previous.sessionId !== update.sessionId || previous.sequence >= update.sequence)) return previous;
    if (!update.project && (!previous || update.baseRevision !== previous.revision)) {
      const response = (window as any).electronAPI.projectSession({ op: 'read', clientId: clientId.current, sessionId: previous?.sessionId, revision: previous?.revision });
      if (response?.error || !response?.frame?.project) throw Error(response?.error || 'Could not refresh the shared project.');
      update = response.frame;
    }
    const frame = { ...update, project: update.project || applyProjectDelta(previous!.project, update.delta || []) } as ProjectSessionFrame;
    sessionRef.current = frame;
    setSessionFrame(frame);
    historyRef.current = { past: [], present: frame.project, future: [] };
    setHistory(historyRef.current);
    if (!frame.isDirty) {
      savedProjectRef.current = frame.project;
      setSavedProject(frame.project);
    }
    return frame;
  }, []);
  const retainFailure = useCallback((error: unknown, project = historyRef.current.present) => {
    if (failureRef.current) return;
    const failure = { message: error instanceof Error ? error.message : String(error), project };
    failureRef.current = failure; setSyncFailure(failure);
    if(!authoring)return;
    const id=`failed-edit-${crypto.randomUUID()}`,base=historyRef.current.present;
    try {
      studioDrafts.stage(id,{projectId:project.id,projectTitle:project.title,kind:'project-operation',label:'Edit that could not be shared',baseProject:base,
        guard:{projectId:project.id,path:[],value:base},actions:[{type:'RESTORE_PROJECT_SNAPSHOT',payload:project}]},reviewStudioDrafts,()=>{});
      void studioDrafts.flush(id).catch(()=>{});
    } catch(captureError){studioDrafts.failed(id,captureError,reviewStudioDrafts,()=>{});}
  }, [authoring]);
  const sessionRequest = useCallback((message: Record<string, unknown>) => {
    const api = (window as any).electronAPI;
    const result = api.projectSession({ sessionId: sessionRef.current?.sessionId, revision: sessionRef.current?.revision, clientId: clientId.current, ...message });
    if (result?.error || !result?.frame) throw Error(result?.error || 'The main editor did not acknowledge this edit.');
    return applySessionFrame(result.frame);
  }, [applySessionFrame]);
  const ensureSession = useCallback(() => {
    if (!sharesSession || !(window as any).electronAPI?.projectSession) return false;
    if (!sessionRef.current) sessionRequest({ op: 'join', project: historyRef.current.present });
    return true;
  }, [sessionRequest, sharesSession]);
  useLayoutEffect(() => {
    const api = (window as any).electronAPI;
    if (!sharesSession || !api?.projectSession) return;
    const unsubscribe = api.onProjectSessionUpdate?.((frame: ProjectSessionUpdate) => {
      try { applySessionFrame(frame); } catch (error) { retainFailure(error); }
    });
    try { ensureSession(); } catch (error) { retainFailure(error); }
    return () => unsubscribe?.();
  }, [applySessionFrame, ensureSession, retainFailure, sharesSession]);

  const recoveryProject = () => {
    if (!sharesSession || !(window as any).electronAPI?.projectSession) return historyRef.current.present;
    const frame = sessionRequest({ op: 'read' });
    return frame.ownerClientId === clientId.current ? frame.project : null;
  };
  const recoverySession = useRef(clientId.current + '-' + Date.now().toString(36));
  const writeRecovery = async (project: VNProject): Promise<void> => {
    const unsaved = !!failureRef.current || !!getRecoveryOrigin(project.id)
      || (sessionRef.current ? sessionRef.current.isDirty : !sameProjectValue(project, savedProjectRef.current));
    const result = await saveProjectToIDB(project, { session: recoverySession.current, unsaved });
    tellAboutKeptWork(result?.setAside ?? []);
  };
  const tellAboutKeptWork = (setAside: AutoSaveMeta[]) => {
    const newest = setAside.filter(copy => copy.unsaved).sort((a, b) => b.savedAt - a.savedAt)[0];
    if (!newest || leftWithoutSaving(newest)) return;
    const told = `${newest.key}@${newest.savedAt}`;
    if (toldKeptWork.has(told)) return;
    toldKeptWork.add(told);
    const time = new Date(newest.savedAt).toLocaleString(i18n?.resolvedLanguage || i18n?.language, { dateStyle: 'medium', timeStyle: 'short' });
    toast.info(t('project.unsavedWorkKept', 'Changes from {{time}} were never saved to this project’s file. They’re kept: to see them, go to the Hub and choose “Recovery copies”.', { time }), { duration: 0 });
  };

  const commitHistory = useCallback((next: UndoRedoState, broadcast = true) => {
    historyRef.current = next;
    setHistory(next);
    if (broadcast && sharesSession) (window as any).electronAPI?.syncProjectState?.(next.present);
  }, [sharesSession]);

  const [branchReview,setBranchReview]=useState<BranchRemoval|null>(null);
  const branchReviewRef=useRef<BranchRemoval|null>(null);
  const dispatchWithHistory = useCallback((action: ProjectAction, history?: HistoryGroupHint) => {
    if (failureRef.current) return false;
    try { ensureSession(); } catch (error) { retainFailure(error); return false; }
    const prev = historyRef.current;
    let newPresent: VNProject;
    try { newPresent = rootReducer(prev.present, action); }
    catch (error) {
      log.warn('Project transaction failed:', error);
      toast.error(t('project.operationFailed', 'That change couldn’t be made, so your project wasn’t changed.'));
      return false;
    }
    if (sameProjectValue(newPresent, prev.present)) return true;
    if(authoring){const review=reviewBranchRemoval(prev.present,newPresent,action);if(review){
      if(branchReviewRef.current||referenceReviewRef.current){toast.info(t('project.finishReview', 'Finish or cancel the open review window first.'));return false;}
      branchReviewRef.current=review;setBranchReview(review);return false;
    }}
    if(authoring&&action.type!=='APPLY_REFERENCE_CHANGE'&&action.type!=='SET_PROJECT'&&action.type!=='RESTORE_PROJECT_SNAPSHOT'
      &&(/^(DELETE_|REMOVE_|UPDATE_|SET_STAT_|APPLY_PROJECT_TRANSACTION)/.test(action.type))){
      const review=reviewReferenceChange(prev.present,newPresent);
      if(review.impacts.some(i=>i.references.length>0||i.reason!=='delete')&&!(review.impacts.every(i=>i.reason==='delete')&&skipDeleteCheck())){
        if(referenceReviewRef.current){toast.info(t('project.finishReview', 'Finish or cancel the open review window first.'));return false;}
        referenceReviewRef.current=review;setReferenceReview(review);return false;
      }
    }
    WorkflowTracker.getInstance().trackAction(action.type, 'editor');
    const now = Date.now();
    const group = history?.group ? String(history.group) : null;
    const key = group ? JSON.stringify(['group', group]) : historyEditKey(action.type, prev.present, newPresent);
    const windowMs = group ? Math.min(MAX_GROUP_MS, Math.max(0, Number(history!.withinMs) || COALESCE_MS)) : COALESCE_MS;
    const offerUndoForDelete = () => {
      if (authoring && /(^|_)DELETE_|^UNINSTALL_PLUGIN$/.test(action.type)) toast.info(t('project.deleted', 'Deleted'), { duration: 5000, action: { label: t('common:undo', 'Undo'), onClick: () => undoRef.current() } });
    };
    if (sessionRef.current) {
      let applied: boolean;
      try { applied = sessionRequest({ op: 'edit', action: action.type, revision: sessionRef.current.revision,
        changes: projectChanges(prev.present, newPresent), key, ...(group ? { windowMs } : {}) }).conflicts.length === 0; }
      catch (error) { retainFailure(error, newPresent); return false; }
      if (applied) offerUndoForDelete();
      return applied;
    }
    const shouldCoalesce = key !== null && key === lastEditKey.current
      && now - lastActionTime.current < windowMs;
    lastActionTime.current = now;
    lastEditKey.current = key;
    commitHistory({
      past: shouldCoalesce ? prev.past : [...prev.past.slice(-MAX_HISTORY + 1), prev.present],
      present: newPresent,
      future: [],
    });
    offerUndoForDelete();
    return true;
  }, [commitHistory, ensureSession, sessionRequest, retainFailure, toast, authoring, t]);

  useEffect(() => {
    if (!authoring || !isElectronAssetStore()) return;
    if (sessionRef.current && sessionRef.current.ownerClientId !== clientId.current) return;
    let cancelled = false;
    (async () => {
      try {
        while (!cancelled) {
          const source = historyRef.current.present;
          const { project: migrated, changed, migratedCount } = await externalizeProjectAssets(
            structuredClone(source),
            (p) => { if (!cancelled) setMigration(p); },
          );
          if (cancelled) return;
          if (historyRef.current.present !== source) continue;
          setMigration(null);
          if (!changed) return;
          if (!sessionRef.current && sameProjectValue(source, savedProjectRef.current)) {
            savedProjectRef.current = migrated;
            setSavedProject(migrated);
          }
          lastEditKey.current = null;
          if (sessionRef.current) sessionRequest({ op: 'edit', action: 'NORMALIZE_ASSETS', normalize: true,
            revision: sessionRef.current.revision, changes: projectChanges(source, migrated) });
          else commitHistory({ ...historyRef.current, present: migrated });
          try { const latest = recoveryProject(); if (latest) await writeRecovery(latest); } catch {  }
          if (migratedCount > 0) {
            try { toast.success(t('project.assetsMoved', 'Moved {{count}} file(s) into this project’s storage folder.', { count: migratedCount })); } catch {  }
          }
          return;
        }
      } catch (err) {
        log.warn('Asset externalization failed:', err);
        if (!cancelled) setMigration(null);
      }
    })();
    return () => { cancelled = true; };
  }, [initialProject.id]);

  useEffect(() => {
    if (!sharesSession || (window as any).electronAPI?.projectSession) return;
    if ((window as any).electronAPI?.onProjectStateUpdate) {
      const unsubscribe = (window as any).electronAPI.onProjectStateUpdate((projectData: VNProject) => {
        const prev = historyRef.current;
        if (projectData?.id !== prev.present.id || sameProjectValue(projectData, prev.present)) return;
        lastEditKey.current = null;
        commitHistory({
          past: [...prev.past.slice(-MAX_HISTORY + 1), prev.present],
          present: projectData,
          future: []
        }, false);
      });
      return typeof unsubscribe === 'function' ? unsubscribe : undefined;
    }
  }, [commitHistory, sharesSession]);

  const autosaveFailStreakRef = useRef(0);
  const autosaveWarnedRef = useRef(false);
  const trackAutosave = (p: Promise<void>, label: string) => {
    const sequence=++recoveryWriteSequence.current;
    setRecoveryHealth('saving');
    return p.then(() => {
      if(sequence!==recoveryWriteSequence.current)return;
      autosaveFailStreakRef.current=0;autosaveWarnedRef.current=false;
      setLastAutoSave(Date.now());setRecoveryHealth('healthy');
    }).catch(err => {
      log.warn(label+' failed:',err);
      if(sequence!==recoveryWriteSequence.current)return;
      setRecoveryHealth('failed');autosaveFailStreakRef.current++;
      if(autosaveFailStreakRef.current>=3&&!autosaveWarnedRef.current){
        autosaveWarnedRef.current=true;
        toast.error(t('project.recoveryFailing', 'Automatic recovery copies aren’t being saved. Your normal Save still works. Check that you have free disk space, then use Retry in the recovery status bar.'),{duration:0});
      }
    });
  };
  const retryRecovery=()=>{
    try { const project=recoveryProject();if(project)void trackAutosave(writeRecovery(project),'Automatic recovery'); }
    catch(error){void trackAutosave(Promise.reject(error),'Automatic recovery');}
  };

  useEffect(() => {
    if(!authoring)return;
    const autoSave = () => {
      try { const project = recoveryProject(); if (project) trackAutosave(writeRecovery(project), 'Auto-save'); }
      catch (error) { void trackAutosave(Promise.reject(error),'Recovery session'); }
    };
    autoSave();
    const intervalId = setInterval(autoSave, AUTO_SAVE_INTERVAL);
    return () => clearInterval(intervalId);
  }, []);

  useEffect(() => {
    if(!authoring)return;
    const id = setTimeout(() => {
      try { const project = recoveryProject(); if (project) trackAutosave(writeRecovery(project), 'Debounced auto-save'); }
      catch (error) { log.warn('Recovery session unavailable:', error); }
    }, 1200);
    return () => clearTimeout(id);
  }, [history.present, savedCount]);

  useEffect(() => {
    if(!authoring)return;
    return () => {
      try { const project = recoveryProject(); if (project) writeRecovery(project).catch(err => log.warn('Save on editor exit failed:', err)); }
      catch (error) { log.warn('Recovery session ended:', error); }
    };
  }, []);

  useEffect(() => {
    if(!authoring)return;
    const handleBeforeUnload = () => {
      try {
        const project = recoveryProject(); if (project) writeRecovery(project).catch(() => {  });
      } catch (err) {
        log.warn('Emergency save on unload failed:', err);
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, []);

  const undo = useCallback(() => {
    if (failureRef.current) return;
    if (sessionRef.current) {
      try { sessionRequest({ op: 'undo' }); } catch (error) { retainFailure(error); }
      return;
    }
    const prev = historyRef.current;
    if (prev.past.length === 0) return;
    lastEditKey.current = null;

    const newPast = prev.past.slice(0, -1);
    const newPresent = prev.past[prev.past.length - 1];

    commitHistory({
      past: newPast,
      present: newPresent,
      future: [prev.present, ...prev.future]
    });
  }, [toast, commitHistory, sessionRequest, retainFailure]);

  const redo = useCallback(() => {
    if (failureRef.current) return;
    if (sessionRef.current) {
      try { sessionRequest({ op: 'redo' }); } catch (error) { retainFailure(error); }
      return;
    }
    const prev = historyRef.current;
    if (prev.future.length === 0) return;
    lastEditKey.current = null;

    const newFuture = prev.future.slice(1);
    const newPresent = prev.future[0];

    commitHistory({
      past: [...prev.past, prev.present],
      present: newPresent,
      future: newFuture
    });
  }, [toast, commitHistory, sessionRequest, retainFailure]);
  undoRef.current = undo;

  const noteSaved = (upToDate: boolean) => {
    if (upToDate) noteSavedToFile(historyRef.current.present.id);
    setSavedCount(count => count + 1);
    return upToDate;
  };
  const markSaved = useCallback((snapshot = historyRef.current.present) => {
    if (snapshot.id !== historyRef.current.present.id) return false;
    if (sessionRef.current) {
      try {
        const frame = sessionRequest({ op: 'saved', project: snapshot });
        return noteSaved(!failureRef.current && !frame.isDirty);
      } catch (error) { retainFailure(error); return false; }
    }
    savedProjectRef.current = snapshot;
    setSavedProject(snapshot);
    lastEditKey.current = null;
    return noteSaved(sameProjectValue(historyRef.current.present, snapshot));
  }, [sessionRequest, retainFailure]);

  const hasUnsavedChanges = useCallback(() => {
    if (failureRef.current) return true;
    if (sessionRef.current) {
      try { const frame = sessionRequest({ op: 'read' }); return !!failureRef.current || frame.isDirty; }
      catch (error) { retainFailure(error); return true; }
    }
    return !!failureRef.current || !sameProjectValue(historyRef.current.present, savedProjectRef.current);
  }, [sessionRequest, retainFailure]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
            if (isEditorShortcutBlocked(e)) return;
      const shiftZ = (e.ctrlKey || e.metaKey) && e.shiftKey && !e.altKey && (e.key.toLowerCase() === 'z' || e.code === 'KeyZ' && !/^[a-z]$/i.test(e.key));
      if (isCtrlLetter(e, 'z')) {
        e.preventDefault();
        undo();
      } else if (shiftZ || isCtrlLetter(e, 'y')) {
        e.preventDefault();
        redo();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [undo, redo]);

  useEffect(() => {
    if (sharesSession) (window as any).__FLOURISH_PROJECT__ = history.present;
  }, [history.present, sharesSession]);

  const connected = useRef({ dispatch: dispatchWithHistory, toast, t }); connected.current = { dispatch: dispatchWithHistory, toast, t };
  const waiting = useRef({ told: new Set<string>(), message: '' });
  const tellWaiting = (ids: string[]) => {
    const { toast, t } = connected.current, now = waiting.current;
    const words = t('project.pluginsWaiting', '{{count}} plugin(s) in this project won’t run until you allow them. Only allow plugins from people you trust.', { count: ids.length });
    if (ids.some(id => !now.told.has(id))) {
      if (now.message) toast.removeToast(now.message);
      ids.forEach(id => now.told.add(id));
      now.message = toast.warning(words, {
        duration: 0,
        action: { label: t('project.reviewPlugins', 'Review'), onClick: () => window.dispatchEvent(new CustomEvent('flourish:open-plugin-manager')) },
      });
    } else if (now.message && ids.length) toast.updateToast(now.message, words);
    else if (now.message) { toast.removeToast(now.message); now.message = ''; }
  };
  useEffect(() => () => {
    if (waiting.current.message) connected.current.toast.removeToast(waiting.current.message);
    waiting.current = { told: new Set(), message: '' };
  }, []);
  useLayoutEffect(() => pluginManager.setHost({
    getProject: () => historyRef.current.present,
    dispatch: (action, hint) => connected.current.dispatch(action, hint),
    notify: (message, type = 'info') => { try { connected.current.toast.addToast(message, type); } catch {  } },
    failed: authoring && !isManagerWindow() ? (name, error) => connected.current.toast.error(connected.current.t('project.pluginProblem', 'The plugin “{{name}}” has a problem: {{error}}', { name, error })) : undefined,
    waiting: authoring && !isManagerWindow() ? tellWaiting : undefined,
  }, !sharesSession), []);
  useEffect(() => {
    if (!sharesSession) return;
    try { pluginManager.ensureLoaded(historyRef.current.present); }
    catch (e) { log.warn('Plugin ensureLoaded failed:', e); }
  }, [history.present.plugins, history.present.pluginStorage]);

  const outerRef = useRef(outerProject); outerRef.current = outerProject;
  useLayoutEffect(() => {
    if (!outerRef.current) return;
    describeProject(historyRef.current.present);
    return () => describeProject(outerRef.current!);
  }, []);

  useLayoutEffect(()=>authoring?bindProjectDirty(hasUnsavedChanges):undefined,[authoring,hasUnsavedChanges]);
  const fontProjectRef=useRef(history.present);
  useLayoutEffect(()=>{if(!sharesSession)return;reconcileProjectFontFaces(fontProjectRef.current,history.present);fontProjectRef.current=history.present;},[history.present,sharesSession]);
  useLayoutEffect(()=>()=>{if(sharesSession)reconcileProjectFontFaces(fontProjectRef.current,undefined);},[]);
  const canUndo = sessionFrame ? !sessionFrame.conflicts.length && sessionFrame.canUndo : history.past.length > 0;
  const canRedo = sessionFrame ? !sessionFrame.conflicts.length && sessionFrame.canRedo : history.future.length > 0;
  const getProject = useCallback(() => historyRef.current.present, []);
  const projectValue = useMemo(() => ({ project: history.present, getProject, dispatch: dispatchWithHistory, undo, redo, canUndo, canRedo, isDirty, markSaved, hasUnsavedChanges }),
    [history.present, getProject, dispatchWithHistory, undo, redo, canUndo, canRedo, isDirty, markSaved, hasUnsavedChanges]);
  const retryRecoveryRef = useRef(retryRecovery);
  retryRecoveryRef.current = retryRecovery;
  const stableRetryRecovery = useCallback(() => retryRecoveryRef.current(), []);
  const recoveryValue = useMemo(() => ({ lastAutoSave, recoveryHealth, retryRecovery: stableRetryRecovery }), [lastAutoSave, recoveryHealth, stableRetryRecovery]);
  return (
    <ProjectContext.Provider value={projectValue}>
    <ProjectRecoveryContext.Provider value={recoveryValue}>
      {children}
      {branchReview&&<BranchRemovalDialog t={referenceTranslate} review={branchReview} stale={!sameProjectValue(branchReview.before,history.present)} onCancel={()=>{branchReviewRef.current=null;setBranchReview(null);}} onApply={remove=>{
        if(!sameProjectValue(branchReview.before,historyRef.current.present))return;
        const action=remove?branchReview.remove:branchReview.keep;if(!action)return;
        branchReviewRef.current=null;setBranchReview(null);dispatchWithHistory(action);
      }}/>}
      {referenceReview&&<ReferenceImpactDialog t={referenceTranslate} review={referenceReview} current={history.present} onCancel={()=>{referenceReviewRef.current=null;setReferenceReview(null);}} onApply={decisions=>{
        if(dispatchWithHistory({type:'APPLY_REFERENCE_CHANGE',payload:{review:referenceReview,decisions}})){referenceReviewRef.current=null;setReferenceReview(null);}
      }}/>}
      <MigrationStatusBar status={migration} />
      {authoring && <StudioRecoveryPanel project={history.present} dispatch={dispatchWithHistory} />}
      <ProjectSyncDialog project={history.present} conflict={sessionFrame?.conflicts[0]} failure={syncFailure?.message}
        onReviewRecovery={reviewStudioDrafts}
        onResolve={(conflictId, choice) => { try { sessionRequest({ op: 'resolve', conflictId, choice }); } catch (error) { retainFailure(error); } }}
        onCopy={async () => {
          try {
            const { exportProject } = await import('../utils/projectPackager');
            return (await exportProject(failureRef.current?.project || historyRef.current.present)).saved;
          } catch (error) { toast.error(t('project.recoveryCopyFailed', 'The recovery copy couldn’t be saved. Check that you have free disk space and try again.')); return false; }
        }} />
    </ProjectRecoveryContext.Provider>
    </ProjectContext.Provider>
  );
};

export const useProject = () => {
  const context = useContext(ProjectContext);
  if (!context) {
    throw new Error('useProject must be used within a ProjectProvider');
  }
  return context;
};

export const useProjectRecovery = () => {
  const context = useContext(ProjectRecoveryContext);
  if (!context) {
    throw new Error('useProjectRecovery must be used within a ProjectProvider');
  }
  return context;
};
