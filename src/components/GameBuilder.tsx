import BuildIssueSummary from './references/BuildIssueSummary';
import CompanyLogoSettings from './CompanyLogoSettings';

import React, { useState, useMemo, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { androidVersionName } from '../utils/androidVersionName';
import { VNProject } from '../types/project';
import { buildStandaloneGame, downloadBlob, estimateBuildSize, BuildProgress } from '../utils/gameBundler';
import { validateProjectForBuild, ValidationResult } from '../utils/buildValidator';
import { FLOURISH_ITCH_URL } from '../utils/flourishLinks';
import { GamepadIcon, XMarkIcon, GlobeIcon, SaveIcon, CheckIcon, ArrowDownTrayIcon, ComputerIcon } from './icons';
import { readAppIcon } from '../utils/appIcon';
import { formatBytes } from '../utils/projectAssetSize';
import { useProject } from '../contexts/ProjectContext';
import { defaultPackageName, isValidPackageName, AndroidOrientation } from '../utils/androidGameBundler';
import { DemoBuildFields } from '../features/demo/DemoBuildFields';
import { SteamDeckCheck } from '../features/gamepad/steamDeck';
import { SteamBuildFields, useSteamSupport, validSteamAppId } from '../features/steam/SteamBuildFields';
import { demoEndScene, makeDemoProject, type DemoBuildSettings } from '../features/demo/demoBuild';
import { AndroidSigningKey } from './AndroidSigningKey';
import { ShrinkBuildFields, ShrinkResult } from '../features/build-size/ShrinkBuildFields';
import type { ShrinkStats } from '../utils/buildShrink';

interface GameBuilderProps {
  project: VNProject;
  onClose: () => void;
}

type BuildStep = 'idle' | 'building' | 'success' | 'error';
type BuildType = 'web' | 'desktop' | 'android';
type DesktopFormat = 'standalone' | 'installer' | 'folder';
type AndroidFormat = 'apk' | 'aab';

interface ToolchainStatus { ready: boolean; issues: string[]; kind?: BuildType; download?: { bytes: number; diskBytes: number; update?: boolean } | null; android?: { target: number; min: number } }
interface ToolDownloadProgress { phase: 'download' | 'unpack' | 'install' | 'prepare' | 'check'; done: number; total: number }
const ANDROID_SDK_TERMS_URL = 'https://developer.android.com/studio/terms';

const BOOT_TEXT_KEYS = ['loadingText', 'retryLabel', 'startErrorTitle', 'initializingText', 'splashContinueText', 'crashTitle', 'crashReloadLabel', 'crashMessage'] as const;

export const GameBuilder: React.FC<GameBuilderProps> = ({ project, onClose }) => {
  const { t } = useTranslation('gameBuilder');
  const { dispatch } = useProject();
  const setBuildOption = (patch: Partial<NonNullable<VNProject['buildOptions']>>) => {
    dispatch({ type: 'UPDATE_PROJECT', payload: { buildOptions: { ...project.buildOptions, ...patch } } });
  };
  const [makeDemo, setMakeDemo] = useState(false);
  const demo: DemoBuildSettings = project.buildOptions?.demo ?? {};
  const setDemo = (patch: Partial<DemoBuildSettings>) => {
    const next: Record<string, unknown> = { ...demo, ...patch };
    for (const k of Object.keys(next)) if (next[k] === undefined) delete next[k];
    setBuildOption({ demo: Object.keys(next).length ? next as DemoBuildSettings : undefined });
  };
  const demoNeedsEnd = makeDemo && !demoEndScene(project, demo);
  const fullscreenOn = project.buildOptions?.webFullscreenButton ?? false;
  const fullscreenCorner = project.buildOptions?.webFullscreenCorner ?? 'top-right';
  const [buildStep, setBuildStep] = useState<BuildStep>('idle');
  const [buildType, setBuildType] = useState<BuildType>('web');
  const [desktopFormat, setDesktopFormat] = useState<DesktopFormat>('standalone');
  const [progress, setProgress] = useState<BuildProgress>({
    step: 'prepare',
    progress: 0,
    message: t('ready')
  });
  const [error, setError] = useState<string>('');
  const [gameBlob, setGameBlob] = useState<Blob | null>(null);
  const [buildSize, setBuildSize] = useState<number>(0);
  const [shrinkResult, setShrinkResult] = useState<ShrinkStats | null>(null);
  const onBuildProgress = (prog: BuildProgress) => { if (prog.shrinkStats) setShrinkResult(prog.shrinkStats); setProgress(prog); };
  const [iconDataUrl, setIconDataUrl] = useState<string>('');
  const iconInputRef = React.useRef<HTMLInputElement>(null);
  const iconOperationRef = React.useRef<AbortController | null>(null);
  const [preparingIcon, setPreparingIcon] = useState(false);
  const [iconError, setIconError] = useState('');

  const [androidAppName, setAndroidAppName] = useState<string>(project.title || 'Visual Novel');
  const [androidPackage, setAndroidPackage] = useState<string>(defaultPackageName(project.title || 'game'));
  const [androidVersion, setAndroidVersion] = useState<string>('1.0.0');
  const [androidOrientation, setAndroidOrientation] = useState<AndroidOrientation>('landscape');
  const [androidFormat, setAndroidFormat] = useState<AndroidFormat>('apk');
  const [keyBusy, setKeyBusy] = useState(false);
  const [newSigningKey, setNewSigningKey] = useState(false);
  const steamOn = !!project.buildOptions?.steam?.enabled;
  const steamSupport = useSteamSupport(buildType === 'desktop' && steamOn);
  const setSteam = (patch: { enabled?: boolean; appId?: string }) => {
    const next: Record<string, unknown> = { ...(project.buildOptions?.steam || {}), ...patch };
    for (const k of Object.keys(next)) if (next[k] === undefined) delete next[k];
    setBuildOption({ steam: Object.keys(next).length ? next as any : undefined });
    if (patch.enabled) setDesktopFormat('folder');
  };
  const steamBlock = buildType === 'desktop' && steamOn
    ? (!validSteamAppId(project.buildOptions?.steam?.appId) ? t('buildBtn.steamAppId', 'Type your Steam App ID') : !steamSupport.status?.ready ? t('buildBtn.steamDownload', 'Download Steam support first') : '')
    : '';
  const [toolStatus, setToolStatus] = useState<ToolchainStatus | null>(null);
  const [checkingTools, setCheckingTools] = useState(false);
  const [importingTools, setImportingTools] = useState(false);
  const [downloadingTools, setDownloadingTools] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState<ToolDownloadProgress | null>(null);
  const toolBusy = importingTools || downloadingTools;
  const titleId = React.useId();
  const modalRef = React.useRef<HTMLDivElement>(null);
  const canClose = buildStep !== 'building' && !toolBusy;
  useEffect(() => { modalRef.current?.focus(); }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !e.defaultPrevented && canClose) { e.preventDefault(); onClose(); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [canClose, onClose]);
  const [toolRevision, setToolRevision] = useState(0);
  const operationRef = React.useRef<AbortController | null>(null);
  const [buildTitle, setBuildTitle] = useState(project.title);

  const estimatedSize = estimateBuildSize(project);
  const validation = useMemo(() => validateProjectForBuild(project), [project]);
  const blockingErrors = validation.errors.filter(e => !e.canBuildAnyway);
  const [buildAnyway, setBuildAnyway] = useState(false);
  useEffect(() => { setBuildAnyway(false); }, [validation]);
  const errorsBlockBuild = blockingErrors.length > 0 || (validation.errors.length > 0 && !buildAnyway);
  const androidPackageValid = isValidPackageName(androidPackage);

  React.useEffect(() => {
    let active = true;
    setToolStatus(null);
    if (buildType === 'web' || buildStep !== 'idle' || toolBusy) { setCheckingTools(false); return; }
    const api = (window as any).electronAPI;
    setCheckingTools(true);
    Promise.resolve().then(async () => {
      if (!api?.buildToolsStatus) return { ready: false, issues: [t('tools.desktopOnly', 'Use the desktop app to build native games.')] };
      return await api.buildToolsStatus(buildType);
    }).then(status => { if (active) setToolStatus({ ...status, kind: buildType }); })
      .catch(err => { if (active) setToolStatus({ ready: false, kind: buildType, issues: [err.message || t('error.unknown')] }); })
      .finally(() => { if (active) setCheckingTools(false); });
    return () => { active = false; };
  }, [buildType, buildStep, toolRevision, toolBusy, t]);

  React.useEffect(() => () => {
    const iconOperation = iconOperationRef.current; iconOperationRef.current = null;
    iconOperation?.abort();
    if (operationRef.current) {
      operationRef.current.abort();
      (window as any).electronAPI?.cancelBuild?.();
    }
  }, []);

  const handleImportTools = async () => {
    const api = (window as any).electronAPI;
    if (!api?.importBuildTools || toolBusy) return;
    const controller = new AbortController(); operationRef.current = controller;
    setImportingTools(true); setError('');
    try {
      const result = await api.importBuildTools(buildType);
      if (!result?.success && !result?.canceled) throw new Error(result?.error || t('error.unknown'));
    } catch (err) { if (!controller.signal.aborted) setError(err instanceof Error ? err.message : t('error.unknown')); }
    finally { operationRef.current = null; setImportingTools(false); setToolRevision(n => n + 1); }
  };

  const handleDownloadTools = async () => {
    const api = (window as any).electronAPI;
    if (!api?.downloadBuildTools || toolBusy) return;
    const controller = new AbortController(); operationRef.current = controller;
    setDownloadingTools(true); setDownloadProgress(null); setError('');
    const unsubscribe = api.onBuildToolsDownloadProgress?.((progress: ToolDownloadProgress) => { if (!controller.signal.aborted) setDownloadProgress(progress); });
    try {
      const result = await api.downloadBuildTools(buildType);
      if (!result?.success && !result?.canceled) throw new Error(result?.error || t('error.unknown'));
    } catch (err) { if (!controller.signal.aborted) setError(err instanceof Error ? err.message : t('error.unknown')); }
    finally { unsubscribe?.(); operationRef.current = null; setDownloadingTools(false); setDownloadProgress(null); setToolRevision(n => n + 1); }
  };

  const handleIconSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    iconOperationRef.current?.abort();
    const controller = new AbortController(); iconOperationRef.current = controller;
    setPreparingIcon(true); setIconError('');
    try {
      const icon = await readAppIcon(file, controller.signal);
      if (!controller.signal.aborted) setIconDataUrl(icon.dataUrl);
    } catch (err) {
      if (!controller.signal.aborted) setIconError(err instanceof Error ? err.message : t('iconError'));
    } finally {
      if (iconOperationRef.current === controller) { iconOperationRef.current = null; setPreparingIcon(false); }
    }
  };

  const clearIcon = () => {
    iconOperationRef.current?.abort(); iconOperationRef.current = null;
    setPreparingIcon(false); setIconError(''); setIconDataUrl('');
  };

  const handleBuild = async () => {
    if (demoNeedsEnd) return;
    if (buildType !== 'web' && (preparingIcon || iconError)) return;
    if (buildType !== 'web' && (!toolStatus?.ready || toolStatus.kind !== buildType || checkingTools || toolBusy || keyBusy)) return;
    const controller = new AbortController(); operationRef.current = controller;
    cancelledRef.current = false;
    setShrinkResult(null);
    try {
      const copy = structuredClone(project);
      const snapshot = makeDemo ? makeDemoProject(copy, demo) : copy;
      setBuildTitle(snapshot.title);
      if (buildType === 'android') await runAndroidBuild(snapshot, controller.signal);
      else await runWebOrDesktopBuild(snapshot, controller.signal);
    } catch (err) { setError(err instanceof Error ? err.message : t('error.unknown')); setBuildStep('error'); }
    finally { operationRef.current = null; }
  };

  const runAndroidBuild = async (snapshot: VNProject, signal: AbortSignal) => {
    try {
      setBuildStep('building');
      setError('');
      const { buildAndroidGame } = await import('../utils/androidGameBundler');
      const versionCode = Math.max(1, parseInt(androidVersion.replace(/[^0-9]/g, '').slice(0, 6) || '1', 10) || 1);
      const built = await buildAndroidGame(
        snapshot,
        onBuildProgress,
        {
          appName: androidAppName || snapshot.title || 'Visual Novel',
          packageName: androidPackage,
          versionName: androidVersion || '1.0.0',
          versionCode,
          orientation: androidOrientation,
          iconDataUrl: iconDataUrl || undefined,
          format: androidFormat,
          playStoreGuideText: androidFormat === 'aab' ? t('androidPlayStore.guide') : undefined,
          signingReadmeTemplate: t('androidPlayStore.keyReadme'),
          signingOwnPasswordLabel: t('signingKey.ownPassword'),
        },
        signal
      );
      signal.throwIfAborted();
      setNewSigningKey(!!built?.newKey);
      setBuildStep('success');
    } catch (err) {
      if (cancelledRef.current) { cancelledRef.current = false; setBuildStep('idle'); return; }
      console.error('Android build error:', err);
      setError(err instanceof Error ? err.message : t('error.unknown'));
      setBuildStep('error');
    }
  };

  const cancelledRef = React.useRef(false);
  const handleCancelBuild = () => {
    cancelledRef.current = true;
    operationRef.current?.abort();
    try { (window as any).electronAPI?.cancelBuild?.(); } catch {  }
  };

  const runWebOrDesktopBuild = async (snapshot: VNProject, signal: AbortSignal) => {
    try {
      setBuildStep('building');
      setError('');

      let blob: Blob;

      if (buildType === 'desktop') {
        const { buildDesktopGame } = await import('../utils/desktopGameBundler');
        blob = await buildDesktopGame(snapshot, onBuildProgress, iconDataUrl || undefined, desktopFormat, signal, steamOn ? t('steam.guide', { appId: snapshot.buildOptions?.steam?.appId, game: snapshot.title || 'Game' }) : undefined);
        signal.throwIfAborted();
        
        if (blob.size === 0) {
          setBuildStep('success');
          return;
        }
      } else {
        blob = await buildStandaloneGame(snapshot, onBuildProgress, signal);
      }
      signal.throwIfAborted();
      
      setGameBlob(blob);
      setBuildSize(blob.size / (1024 * 1024));
      setBuildStep('success');
      
    } catch (err) {
      if (cancelledRef.current) { cancelledRef.current = false; setBuildStep('idle'); return; }
      console.error('Build error:', err);
      setError(err instanceof Error ? err.message : t('error.unknown'));
      setBuildStep('error');
    }
  };

  const handleDownload = async () => {
    if (!gameBlob) return;
    
    const filename = `${buildTitle?.replace(/[^a-z0-9]/gi, '_') || 'game'}_standalone.zip`;

    const api = (window as any).electronAPI;
    if (api?.saveProjectToPath) {
      try {
        const paths = await api.getUserDataPaths?.();
        const defaultDir = paths?.buildsWeb;
        const archiveData = new Uint8Array(await gameBlob.arrayBuffer());
        await api.saveProjectToPath(archiveData, filename, undefined, 'zip', defaultDir);
      } catch (err) {
        console.error('Save dialog failed, falling back to browser download:', err);
        downloadBlob(gameBlob, filename);
      }
      return;
    }

    downloadBlob(gameBlob, filename);
  };

  const handleReset = () => {
    setBuildStep('idle');
    setProgress({ step: 'prepare', progress: 0, message: t('ready') });
    setGameBlob(null);
    setError('');
  };

  return (
    <div style={styles.overlay}>
      <div ref={modalRef} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} style={{ ...styles.modal, outline: 'none' }}>
        <div style={styles.header}>
          <h2 id={titleId} style={styles.title}><GamepadIcon style={{ display: 'inline-block', verticalAlign: 'middle', width: 28, height: 28, marginRight: 8 }} /> {t('title')}</h2>
          <button onClick={onClose} disabled={buildStep === 'building' || toolBusy} aria-label={t('close', 'Close builder')} style={styles.closeButton}><XMarkIcon style={{ width: 24, height: 24 }} /></button>
        </div>

        <div style={styles.content}>
          {buildStep === 'idle' && (
            <>
              <div style={styles.buildTypeSelector}>
                <h3 style={styles.selectorTitle}>{t('chooseBuildType')}</h3>
                <div style={styles.buildTypes}>
                  <button
                    disabled={toolBusy} onClick={() => setBuildType('web')}
                    style={{
                      ...styles.buildTypeButton,
                      ...(buildType === 'web' ? styles.buildTypeButtonActive : {})
                    }}
                  >
                    <div style={styles.buildTypeIcon}><GlobeIcon style={{ width: 48, height: 48 }} /></div>
                    <div style={styles.buildTypeName}>{t('webBuild.name')}</div>
                    <div style={{ ...styles.buildTypeDesc, ...(buildType === 'web' ? styles.buildTypeDescActive : {}) }}>
                      {t('clarity.webDescription','Play in a browser • Share online • Saves use browser storage')}
                    </div>
                  </button>
                  <button
                    disabled={toolBusy} onClick={() => setBuildType('desktop')}
                    style={{
                      ...styles.buildTypeButton,
                      ...(buildType === 'desktop' ? styles.buildTypeButtonActive : {})
                    }}
                  >
                    <div style={styles.buildTypeIcon}><ComputerIcon style={{ width: 48, height: 48 }} /></div>
                    <div style={styles.buildTypeName}>{t('desktopBuild.name')}</div>
                    <div style={{ ...styles.buildTypeDesc, ...(buildType === 'desktop' ? styles.buildTypeDescActive : {}) }}>
                      {t('desktopBuild.desc')}
                    </div>
                  </button>
                  <button
                    disabled={toolBusy} onClick={() => setBuildType('android')}
                    style={{
                      ...styles.buildTypeButton,
                      ...(buildType === 'android' ? styles.buildTypeButtonActive : {})
                    }}
                  >
                    <div style={styles.buildTypeIcon}><GamepadIcon style={{ width: 48, height: 48 }} /></div>
                    <div style={styles.buildTypeName}>{t('androidBuild.name')}</div>
                    <div style={{ ...styles.buildTypeDesc, ...(buildType === 'android' ? styles.buildTypeDescActive : {}) }}>
                      {t('androidBuild.desc')}
                    </div>
                  </button>
                </div>
              </div>

              <div style={styles.infoBox}>
                <h3 style={styles.infoTitle}>
                  {buildType === 'web' ? t('webBuild.infoTitle') : buildType === 'android' ? t('androidBuild.infoTitle') : t('desktopBuild.infoTitle')}
                </h3>
                {buildType === 'web' ? (
                  <>
                    <p style={styles.infoText}>{t('webBuild.intro')}</p>
                    <ul style={styles.list}>
                      <li>{t('webBuild.item1')}</li>
                      <li>{t('webBuild.item2')}</li>
                      <li>{t('webBuild.item3')}</li>
                      <li>{t('clarity.webOffline','Can play offline when the complete game is available locally and the browser allows it.')}</li>
                      <li>{t('clarity.webSaves','Players can save progress in their browser. Saves stay with that browser, device and game address. Private browsing, restricted storage or clearing browser data can prevent or remove saves.')}</li>
                    </ul>
                  </>
                ) : buildType === 'android' ? (
                  <>
                    <p style={styles.infoText}>{t('androidBuild.intro')}</p>
                    <ul style={styles.list}>
                      <li>{t('androidBuild.item1')}</li>
                      <li>{t('androidBuild.item2')}</li>
                      <li>{t('androidBuild.item3')}</li>
                      <li>{t('androidBuild.item4')}</li>
                      {toolStatus?.kind === 'android' && toolStatus.android && <li data-testid="android-made-for">{t('androidBuild.madeFor', 'Made for Android {{version}}, plays on Android {{min}} and newer', { version: androidVersionName(toolStatus.android.target), min: androidVersionName(toolStatus.android.min) })}</li>}
                    </ul>
                    <div style={styles.noticeBox}>
                      <p style={styles.noticeTitle}>{t('androidBuild.sideloadTitle')}</p>
                      <p style={styles.noticeText}>{t('androidBuild.sideloadNotice')}</p>
                      <p style={styles.noticeTitle}>{t('androidBuild.playStoreTitle')}</p>
                      <p style={{ ...styles.noticeText, marginBottom: 0 }}>{t('androidBuild.playStoreNotice')}</p>
                    </div>
                  </>
                ) : (
                  <>
                    <p style={styles.infoText}>{t('desktopBuild.intro')}</p>
                    <ul style={styles.list}>
                      <li>{t('desktopBuild.item1')}</li>
                      <li>{t('desktopBuild.item2')}</li>
                      <li>{t('desktopBuild.item3')}</li>
                      <li>{t('desktopBuild.item4')}</li>
                      <li>{t('desktopBuild.item5')}</li>
                    </ul>
                    {desktopFormat === 'installer' && (
                      <p style={styles.warningText}>{t('desktopBuild.installerWarning')}</p>
                    )}
                    {desktopFormat === 'standalone' && (
                      <p style={styles.warningText}>{t('desktopBuild.standaloneWarning')}</p>
                    )}
                  </>
                )}
                <p style={styles.infoText}>
                  <strong>{t('noCodingRequired')}</strong>
                </p>
              </div>

              {buildType === 'web' && (
                <div style={{ margin: '12px 0', padding: '12px 16px', borderRadius: '8px', background: 'rgba(30, 41, 59, 0.5)', border: '1px solid rgba(100,116,139,0.3)' }}>
                  <div style={{ fontWeight: 'bold', fontSize: '13px', marginBottom: '8px', color: '#e2e8f0' }}>{t('webOptions.title', 'Web options')}</div>
                  <label style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', cursor: 'pointer', color: '#e2e8f0', fontSize: '13px' }}>
                    <input
                      type="checkbox"
                      checked={fullscreenOn}
                      onChange={e => setBuildOption({ webFullscreenButton: e.target.checked })}
                      style={{ marginTop: '2px', accentColor: '#8b5cf6' }}
                    />
                    <span>
                      <span style={{ fontWeight: 'bold' }}>{t('webOptions.fullscreenLabel', 'Add a fullscreen button')}</span>
                      <span style={{ display: 'block', fontSize: '11px', opacity: 0.7, marginTop: '2px' }}>
                        {t('webOptions.fullscreenHint', 'Shows a small button over the game that lets players make it fill their whole screen — great for itch.io, where browser games can look small.')}
                      </span>
                    </span>
                  </label>
                  {fullscreenOn && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '10px', marginLeft: '24px' }}>
                      <span style={{ fontSize: '12px', color: '#e2e8f0', opacity: 0.85 }}>{t('webOptions.fullscreenCorner', 'Button corner')}</span>
                      <select
                        value={fullscreenCorner}
                        onChange={e => setBuildOption({ webFullscreenCorner: e.target.value as any })}
                        style={{ background: 'rgba(15,23,42,0.8)', color: '#e2e8f0', border: '1px solid rgba(100,116,139,0.4)', borderRadius: '6px', padding: '4px 8px', fontSize: '12px' }}
                      >
                        <option value="top-right">{t('webOptions.cornerTopRight', 'Top right')}</option>
                        <option value="top-left">{t('webOptions.cornerTopLeft', 'Top left')}</option>
                        <option value="bottom-right">{t('webOptions.cornerBottomRight', 'Bottom right')}</option>
                        <option value="bottom-left">{t('webOptions.cornerBottomLeft', 'Bottom left')}</option>
                      </select>
                    </div>
                  )}
                </div>
              )}

              <ShrinkBuildFields project={project} buildType={buildType} onChange={setBuildOption} />

              <CompanyLogoSettings project={project} onChange={companyLogo => setBuildOption({ companyLogo })} />

              <DemoBuildFields project={project} on={makeDemo} onToggle={setMakeDemo} value={demo} onChange={setDemo} />

              <details open={BOOT_TEXT_KEYS.some(key => !!(project.buildOptions as any)?.[key])} style={{ marginTop: '14px', padding: '12px', borderRadius: '10px', background: 'rgba(15,23,42,0.5)', border: '1px solid rgba(100,116,139,0.3)', textAlign: 'left' }}>
                <summary style={{ fontWeight: 'bold', marginBottom: '2px', color: '#e2e8f0', cursor: 'pointer' }}>{t('bootText.title', 'Loading & error text')}</summary>
                <div style={{ fontSize: '11px', opacity: 0.7, marginBottom: '8px', color: '#e2e8f0' }}>{t('bootText.hint', 'Shown while the game loads or if it breaks. Blank = the usual wording.')}</div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                  {([
                    ['loadingText', t('bootText.loading', 'Loading message'), 'Loading Game...'],
                    ['retryLabel', t('bootText.retry', 'Retry button'), 'Retry'],
                    ['startErrorTitle', t('bootText.startError', 'Start-error title'), '🎮 Unable to Start Game'],
                    ['initializingText', t('bootText.initializing', 'Initializing message'), 'Initializing game...'],
                    ['splashContinueText', t('bootText.splashContinue', 'Splash prompt'), 'Click to continue'],
                    ['crashTitle', t('bootText.crashTitle', 'Crash title'), 'Something went wrong'],
                    ['crashReloadLabel', t('bootText.crashReload', 'Crash reload button'), 'Reload the game'],
                  ] as const).map(([key, label, ph]) => (
                    <label key={key} style={{ fontSize: '11px', color: '#e2e8f0' }}>
                      <span style={{ display: 'block', opacity: 0.85, marginBottom: '2px' }}>{label}</span>
                      <input value={(project.buildOptions as any)?.[key] ?? ''} placeholder={ph}
                        onChange={e => setBuildOption({ [key]: e.target.value || undefined } as any)}
                        style={{ width: '100%', background: 'rgba(15,23,42,0.8)', color: '#e2e8f0', border: '1px solid rgba(100,116,139,0.4)', borderRadius: '6px', padding: '4px 8px', fontSize: '12px' }} />
                    </label>
                  ))}
                </div>
                <label style={{ display: 'block', fontSize: '11px', color: '#e2e8f0', marginTop: '8px' }}>
                  <span style={{ display: 'block', opacity: 0.85, marginBottom: '2px' }}>{t('bootText.crashMessage', 'Crash message')}</span>
                  <textarea value={project.buildOptions?.crashMessage ?? ''} rows={2}
                    placeholder={t('bootText.crashMessagePh', 'The game ran into a problem and had to stop…')}
                    onChange={e => setBuildOption({ crashMessage: e.target.value || undefined })}
                    style={{ width: '100%', background: 'rgba(15,23,42,0.8)', color: '#e2e8f0', border: '1px solid rgba(100,116,139,0.4)', borderRadius: '6px', padding: '4px 8px', fontSize: '12px', resize: 'vertical' }} />
                </label>
              </details>

              {buildType !== 'web' && (
                <div style={styles.iconPickerSection}>
                  <input
                    type="file"
                    ref={iconInputRef}
                    accept=".png,.jpg,.jpeg,.ico,image/png,image/jpeg,image/x-icon,image/vnd.microsoft.icon"
                    aria-label={t('iconPicker.label', 'App icon')}
                    onChange={handleIconSelect}
                    style={{ display: 'none' }}
                  />
                  <div style={styles.iconPickerLabel}>{t('iconPicker.label')}</div>
                  <div style={styles.iconPickerRow}>
                    <button
                      type="button"
                      style={styles.iconPreviewBox}
                      onClick={() => iconInputRef.current?.click()}
                      title={t('iconPicker.clickToChoose')}
                      aria-label={t('iconPicker.clickToChoose', 'Choose app icon')}
                    >
                      {iconDataUrl ? (
                        <img src={iconDataUrl} alt={t('iconPicker.altText')} style={styles.iconPreviewImg} />
                      ) : (
                        <span style={styles.iconPlaceholder}><SaveIcon style={{ width: 28, height: 28, opacity: 0.5 }} /></span>
                      )}
                    </button>
                    <div style={styles.iconPickerInfo}>
                      <button
                        style={styles.iconChooseBtn}
                        onClick={() => iconInputRef.current?.click()}
                      >
                        {iconDataUrl ? t('iconPicker.changeIcon') : t('iconPicker.chooseIcon')}
                      </button>
                      {(iconDataUrl || preparingIcon || iconError) && (
                        <button
                          style={styles.iconClearBtn}
                          onClick={clearIcon}
                        >
                          {t('iconPicker.remove')}
                        </button>
                      )}
                      <p style={styles.iconHint}>{t('iconPicker.localHint', 'PNG, JPEG or ICO. The build copy is fitted into a 512 by 512 square without cropping or stretching; extra space stays transparent. Your original file is kept.')}</p>
                      {preparingIcon && <p role="status">{t('iconPicker.preparing', 'Preparing icon...')}</p>}
                      {iconError && <p role="alert">{iconError}</p>}
                    </div>
                  </div>
                </div>
              )}

              {buildType === 'desktop' && (
                <div style={{ margin: '12px 0', padding: '12px 16px', borderRadius: '8px', background: 'rgba(30, 41, 59, 0.5)', border: '1px solid rgba(100,116,139,0.3)' }}>
                  <div style={{ fontWeight: 'bold', fontSize: '13px', marginBottom: '8px', color: '#e2e8f0' }}>{t('formatPicker.title')}</div>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button
                      onClick={() => setDesktopFormat('standalone')}
                      style={{
                        flex: 1,
                        padding: '10px 12px',
                        borderRadius: '8px',
                        border: desktopFormat === 'standalone' ? '2px solid #8b5cf6' : '1px solid rgba(100,116,139,0.4)',
                        background: desktopFormat === 'standalone' ? 'rgba(139,92,246,0.15)' : 'rgba(30,41,59,0.4)',
                        color: '#e2e8f0',
                        cursor: 'pointer',
                        textAlign: 'left' as const,
                        fontSize: '13px',
                      }}
                    >
                      <div style={{ fontWeight: 'bold', marginBottom: '4px' }}>{t('formatPicker.standaloneName')}</div>
                      <div style={{ fontSize: '11px', opacity: 0.7 }}>
                        {t('formatPicker.standaloneDesc')}
                      </div>
                      <div style={{ fontSize: '10px', opacity: 0.5, marginTop: '4px' }}>
                        {t('formatPicker.standaloneNote')}
                      </div>
                    </button>
                    <button
                      onClick={() => setDesktopFormat('installer')}
                      style={{
                        flex: 1,
                        padding: '10px 12px',
                        borderRadius: '8px',
                        border: desktopFormat === 'installer' ? '2px solid #8b5cf6' : '1px solid rgba(100,116,139,0.4)',
                        background: desktopFormat === 'installer' ? 'rgba(139,92,246,0.15)' : 'rgba(30,41,59,0.4)',
                        color: '#e2e8f0',
                        cursor: 'pointer',
                        textAlign: 'left' as const,
                        fontSize: '13px',
                      }}
                    >
                      <div style={{ fontWeight: 'bold', marginBottom: '4px' }}>{t('formatPicker.installerName')}</div>
                      <div style={{ fontSize: '11px', opacity: 0.7 }}>
                        {t('formatPicker.installerDesc')}
                      </div>
                      <div style={{ fontSize: '10px', opacity: 0.5, marginTop: '4px' }}>
                        {t('formatPicker.installerNote')}
                      </div>
                    </button>
                    <button
                      onClick={() => setDesktopFormat('folder')}
                      data-testid="desktop-format-folder"
                      style={{
                        flex: 1,
                        padding: '10px 12px',
                        borderRadius: '8px',
                        border: desktopFormat === 'folder' ? '2px solid #8b5cf6' : '1px solid rgba(100,116,139,0.4)',
                        background: desktopFormat === 'folder' ? 'rgba(139,92,246,0.15)' : 'rgba(30,41,59,0.4)',
                        color: '#e2e8f0',
                        cursor: 'pointer',
                        textAlign: 'left' as const,
                        fontSize: '13px',
                      }}
                    >
                      <div style={{ fontWeight: 'bold', marginBottom: '4px' }}>{t('formatPicker.folderName', '📁 Folder (for Steam)')}</div>
                      <div style={{ fontSize: '11px', opacity: 0.7 }}>{t('formatPicker.folderDesc', 'The game in a folder, ready to upload to Steam.')}</div>
                      <div style={{ fontSize: '10px', opacity: 0.5, marginTop: '4px' }}>{t('formatPicker.folderNote', '⚡ Fast build & startup — upload the folder to Steam')}</div>
                    </button>
                  </div>
                  <label style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', cursor: 'pointer', color: '#e2e8f0', fontSize: '13px', marginTop: '12px' }}>
                    <input type="checkbox" checked={!!project.buildOptions?.desktopFullscreen} onChange={e => setBuildOption({ desktopFullscreen: e.target.checked || undefined })} style={{ marginTop: '2px', accentColor: '#8b5cf6' }} data-testid="desktop-fullscreen" />
                    <span>
                      <span style={{ fontWeight: 'bold' }}>{t('desktop.fullscreen', 'Start in full screen')}</span>
                      <span style={{ display: 'block', fontSize: '11px', opacity: 0.7, marginTop: '2px' }}>{t('desktop.fullscreenHint', 'The game opens full screen. Players can still switch it in your Settings screen.')}</span>
                    </span>
                  </label>
                  <SteamBuildFields project={project} onChange={setSteam} support={steamSupport} />
                  <SteamDeckCheck project={project} />
                </div>
              )}

              {buildType === 'android' && (
                <div style={{ margin: '12px 0', padding: '14px 16px', borderRadius: '8px', background: 'rgba(30, 41, 59, 0.5)', border: '1px solid rgba(100,116,139,0.3)' }}>
                  <div style={{ fontWeight: 'bold', fontSize: '13px', marginBottom: '8px', color: '#e2e8f0' }}>{t('androidFormat.title')}</div>
                  <div style={{ display: 'flex', gap: '8px', marginBottom: '14px' }}>
                    <button
                      onClick={() => setAndroidFormat('apk')}
                      style={{
                        flex: 1, padding: '10px 12px', borderRadius: '8px',
                        border: androidFormat === 'apk' ? '2px solid #8b5cf6' : '1px solid rgba(100,116,139,0.4)',
                        background: androidFormat === 'apk' ? 'rgba(139,92,246,0.15)' : 'rgba(30,41,59,0.4)',
                        color: '#e2e8f0', cursor: 'pointer', textAlign: 'left' as const, fontSize: '13px',
                      }}
                    >
                      <div style={{ fontWeight: 'bold', marginBottom: '4px' }}>{t('androidFormat.apkName')}</div>
                      <div style={{ fontSize: '11px', opacity: 0.7 }}>{t('androidFormat.apkDesc')}</div>
                    </button>
                    <button
                      onClick={() => setAndroidFormat('aab')}
                      style={{
                        flex: 1, padding: '10px 12px', borderRadius: '8px',
                        border: androidFormat === 'aab' ? '2px solid #8b5cf6' : '1px solid rgba(100,116,139,0.4)',
                        background: androidFormat === 'aab' ? 'rgba(139,92,246,0.15)' : 'rgba(30,41,59,0.4)',
                        color: '#e2e8f0', cursor: 'pointer', textAlign: 'left' as const, fontSize: '13px',
                      }}
                    >
                      <div style={{ fontWeight: 'bold', marginBottom: '4px' }}>{t('androidFormat.aabName')}</div>
                      <div style={{ fontSize: '11px', opacity: 0.7 }}>{t('androidFormat.aabDesc')}</div>
                    </button>
                  </div>

                  {androidFormat === 'aab' && (
                    <div style={{ ...styles.noticeBox, marginTop: 0, marginBottom: '14px' }}>
                      <p style={styles.noticeTitle}>{t('androidPlayStore.yourJobTitle')}</p>
                      <p style={{ ...styles.noticeText, marginBottom: 0 }}>{t('androidPlayStore.yourJobBody')}</p>
                    </div>
                  )}

                  <div style={{ fontWeight: 'bold', fontSize: '13px', marginBottom: '10px', color: '#e2e8f0' }}>{t('androidConfig.title')}</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <label style={styles.androidField}>
                      <span style={styles.androidFieldLabel}>{t('androidConfig.appName')}</span>
                      <input value={androidAppName} onChange={(e) => setAndroidAppName(e.target.value)} style={styles.androidInput} />
                    </label>
                    <label style={styles.androidField}>
                      <span style={styles.androidFieldLabel}>{t('androidConfig.packageName')}</span>
                      <input
                        value={androidPackage}
                        onChange={(e) => setAndroidPackage(e.target.value.trim())}
                        style={{ ...styles.androidInput, ...(androidPackageValid ? {} : { borderColor: '#f87171' }) }}
                      />
                      <span style={{ ...styles.androidHint, color: androidPackageValid ? '#64748b' : '#f87171' }}>
                        {androidPackageValid ? t('androidConfig.packageHint') : t('androidConfig.packageInvalid')}
                      </span>
                    </label>
                    <div style={{ display: 'flex', gap: '10px' }}>
                      <label style={{ ...styles.androidField, flex: 1 }}>
                        <span style={styles.androidFieldLabel}>{t('androidConfig.version')}</span>
                        <input value={androidVersion} onChange={(e) => setAndroidVersion(e.target.value)} style={styles.androidInput} />
                      </label>
                      <label style={{ ...styles.androidField, flex: 1 }}>
                        <span style={styles.androidFieldLabel}>{t('androidConfig.orientation')}</span>
                        <select value={androidOrientation} onChange={(e) => setAndroidOrientation(e.target.value as AndroidOrientation)} style={styles.androidInput}>
                          <option value="landscape">{t('androidConfig.orientationLandscape')}</option>
                          <option value="portrait">{t('androidConfig.orientationPortrait')}</option>
                          <option value="auto">{t('androidConfig.orientationAuto')}</option>
                        </select>
                      </label>
                    </div>
                  </div>
                  <AndroidSigningKey toolsReady={!!toolStatus?.ready && toolStatus.kind === 'android'} checkingTools={checkingTools || !toolStatus} disabled={toolBusy} onBusy={setKeyBusy} styles={styles} />
                </div>
              )}

              <div style={styles.statsBox}>
                <div style={styles.stat}>
                  <div style={styles.statLabel}>{t('stats.estimatedSize')}</div>
                  <div style={styles.statValue}>{estimatedSize.toFixed(1)} MB</div>
                </div>
                <div style={styles.stat}>
                  <div style={styles.statLabel}>{t('stats.scenes')}</div>
                  <div style={styles.statValue}>{Object.keys(project.scenes || {}).length}</div>
                </div>
                <div style={styles.stat}>
                  <div style={styles.statLabel}>{t('stats.characters')}</div>
                  <div style={styles.statValue}>{Object.keys(project.characters || {}).length}</div>
                </div>
              </div>

              {(validation.errors.length > 0 || validation.warnings.length > 0) && (
                <div style={{
                  margin: '16px 0',
                  padding: '12px 16px',
                  borderRadius: '8px',
                  background: validation.errors.length > 0 ? 'rgba(239, 68, 68, 0.15)' : 'rgba(251, 191, 36, 0.15)',
                  border: `1px solid ${validation.errors.length > 0 ? 'rgba(239, 68, 68, 0.4)' : 'rgba(251, 191, 36, 0.4)'}`,
                }}>
                  <div style={{ fontWeight: 'bold', marginBottom: '8px', color: validation.errors.length > 0 ? '#f87171' : '#fbbf24', fontSize: '14px' }}>
                    {validation.errors.length > 0 ? t('validation.errors', { count: validation.errors.length }) : ''}
                    {validation.errors.length > 0 && validation.warnings.length > 0 ? t('validation.separator') : ''}
                    {validation.warnings.length > 0 ? t('validation.warnings', { count: validation.warnings.length }) : ''}
                  </div>
                  <div style={{ maxHeight: '220px', overflowY: 'auto', fontSize: '14px' }}>
                    <button onClick={()=>{window.dispatchEvent(new CustomEvent('flourish:references'));onClose();}}>{t("ui:clarity.f03.link_2", "Find and fix missing items")}</button>
                    {validation.errors.map((e, i) => (
                      <div key={`err-${i}`} style={{ color: '#f87171', marginBottom: '4px' }}>
                        <BuildIssueSummary project={project} issue={e} onClose={onClose}/>
                      </div>
                    ))}
                    {validation.warnings.map((w, i) => (
                      <div key={`warn-${i}`} style={{ color: '#fbbf24', marginBottom: '4px' }}>
                        <BuildIssueSummary project={project} issue={w} onClose={onClose}/>
                      </div>
                    ))}
                  </div>
                  {validation.errors.length > 0 && blockingErrors.length === 0 && (
                    <label style={{ display: 'flex', gap: 8, alignItems: 'flex-start', marginTop: 10, fontSize: '14px', color: '#e2e8f0', cursor: 'pointer' }}>
                      <input type="checkbox" checked={buildAnyway} onChange={e => setBuildAnyway(e.target.checked)} style={{ marginTop: 3 }} />
                      <span>{t('validation.buildAnyway', 'Build anyway — the parts listed above may not work in the game')}</span>
                    </label>
                  )}
                </div>
              )}

              {buildType !== 'web' && (() => {
                const offer = !toolStatus?.ready && !checkingTools && toolStatus?.kind === buildType ? toolStatus.download : null;
                const p = downloadProgress;
                const downloadText = !p ? t('tools.download.starting', 'Starting the download…')
                  : p.phase === 'download' ? t('tools.download.progress', 'Downloading… {{done}} of {{total}}', { done: formatBytes(p.done), total: formatBytes(p.total) })
                  : p.phase === 'check' ? t('tools.download.checking', 'Checking the download…')
                  : p.phase === 'reuse' ? t('tools.download.reusing', 'Keeping the tools you already have…')
                  : p.phase === 'unpack' ? t('tools.download.unpacking', 'Unpacking…')
                  : p.phase === 'prepare' ? t('tools.download.preparing', 'Downloading the last build pieces and testing a build. This is the longest step, often 5–15 minutes…')
                  : t('tools.download.installing', 'Installing. This can take a few minutes…');
                const importHelp = <>
                  <p>{t("clarity.tools.help", "Choose the matching folder from your Flourish offline download or installation media. This copies build tools onto this computer; it does not change your project or Android signing key.")}</p>
                  {!toolStatus?.ready&&<ol style={{paddingLeft:20,margin:'8px 0'}}><li>{t('clarity.tools.step1','Open the offline-toolchains folder in your matching Flourish offline download or installation media.')}</li><li>{buildType==='android'?t('clarity.tools.androidFolder','Choose its android folder when you click Import / repair build tools.'):t('clarity.tools.desktopFolder','Choose its desktop folder when you click Import / repair build tools.')}</li><li>{t('clarity.tools.step3','Wait for Ready to build offline, then build your game.')}</li></ol>}
                  <p>{t('clarity.tools.offline','Repair uses files you already have and works without internet. If you do not have the matching offline pack, obtain it first; this button does not download it.')}</p>
                </>;
                return (
                <div style={{ ...styles.helpBox, marginBottom: 16 }} aria-live="polite">
                  <strong>{t("clarity.tools.title", "Files needed to build this game")}</strong>
                  <p>{downloadingTools ? downloadText : importingTools ? t("clarity.tools.importing", "Checking and installing build files from the folder you selected. Large folders can take a few minutes…") : checkingTools ? t("clarity.tools.checking", "Checking the build files on this computer…") : toolStatus?.ready ? t('tools.ready', 'Ready to build offline.') : offer ? (offer.update ? t('tools.download.updateNeeded', 'Google Play now asks for a newer Android version, so the Android tools need a one-time update ({{size}}).', { size: formatBytes(offer.bytes) }) : t('tools.download.needed', 'Android builds need extra tools. Flourish downloads them once ({{size}}) and reuses them for every Android build.', { size: formatBytes(offer.bytes) })) : t("clarity.tools.missing", "This game format cannot be built yet. Some required build files are missing, damaged or unavailable.")}</p>
                  {downloadingTools && <progress style={{ width: '100%' }} aria-label={t('tools.download.progressLabel', 'Download progress')} {...(p?.total ? { value: p.done, max: p.total } : {})} />}
                  {offer && !toolBusy && <p>{t('tools.download.space', 'You’ll need about {{space}} of free disk space while it installs.', { space: formatBytes(offer.diskBytes) })}</p>}
                  {offer && !toolBusy && <p>{t('tools.download.license', 'This installs Google’s Android SDK. By downloading it, you agree to the')} <a href={ANDROID_SDK_TERMS_URL} target="_blank" rel="noopener noreferrer" style={styles.link}>{t('tools.download.licenseLink', 'Android SDK License Agreement')}</a>.</p>}
                  {!checkingTools && !toolBusy && !!toolStatus?.issues?.length&&<details className="select-text"><summary>{t('clarity.tools.details','Technical details')}</summary>{toolStatus.issues.map((issue,index)=><p key={index} style={{overflowWrap:'anywhere'}}>{issue}</p>)}</details>}
                  {error && <div role="alert"><p>{t('clarity.tools.error','The build or repair could not finish. Check the details below. Your existing project and previous completed builds are still available.')}</p><details className="select-text"><summary>{t('clarity.tools.details','Technical details')}</summary><p style={{overflowWrap:'anywhere'}}>{error}</p></details></div>}
                  {downloadingTools ? <button style={styles.gateCancel} onClick={handleCancelBuild}>{t('tools.download.cancel', 'Cancel download')}</button>
                  : importingTools ? <button style={styles.gateCancel} onClick={handleCancelBuild}>{t('tools.cancel', 'Cancel import')}</button>
                  : offer ? (<>
                    <div style={{ display: 'flex', gap: 12 }}>
                      <button style={styles.gateContinue} disabled={!(window as any).electronAPI?.downloadBuildTools} onClick={handleDownloadTools}>{offer.update ? t('tools.download.updateButton', 'Update Android tools ({{size}})', { size: formatBytes(offer.bytes) }) : t('tools.download.button', 'Download Android tools ({{size}})', { size: formatBytes(offer.bytes) })}</button>
                      <button style={styles.gateCancel} disabled={checkingTools} onClick={() => setToolRevision(n => n + 1)}>{t('tools.recheck', 'Check again')}</button>
                    </div>
                    <details style={{ marginTop: 12 }}>
                      <summary>{t('tools.download.orImport', 'No internet on this computer? Install from a folder instead')}</summary>
                      {importHelp}
                      <button style={styles.gateContinue} disabled={checkingTools || !(window as any).electronAPI?.importBuildTools} onClick={handleImportTools}>{t('tools.import', 'Import / repair build tools')}</button>
                    </details>
                  </>) : (<>
                    {importHelp}
                    <div style={{ display: 'flex', gap: 12 }}>
                      <button style={styles.gateContinue} disabled={checkingTools || keyBusy || !(window as any).electronAPI?.importBuildTools} onClick={handleImportTools}>{t('tools.import', 'Import / repair build tools')}</button>
                      <button style={styles.gateCancel} disabled={checkingTools} onClick={() => setToolRevision(n => n + 1)}>{t('tools.recheck', 'Check again')}</button>
                    </div>
                  </>)}
                </div>
                );
              })()}

              {(() => {
                const disabled = toolBusy || keyBusy || (buildType !== 'web' && (preparingIcon || !!iconError || checkingTools || !toolStatus?.ready || toolStatus.kind !== buildType)) || errorsBlockBuild || (buildType === 'android' && !androidPackageValid) || demoNeedsEnd || !!steamBlock;
                const label = demoNeedsEnd ? t('buildBtn.chooseDemoEnd', 'Choose where the demo ends') : steamBlock ? steamBlock
                  : errorsBlockBuild
                  ? (blockingErrors.length > 0 ? t('buildBtn.fixErrors') : t('buildBtn.fixOrBuildAnyway', 'Fix the problems, or tick “Build anyway”'))
                  : buildType === 'web' ? t('buildBtn.buildWeb')
                  : buildType === 'android' ? (androidFormat === 'aab' ? t('buildBtn.buildAndroidAab') : t('buildBtn.buildAndroid'))
                  : desktopFormat === 'installer' ? t('buildBtn.buildInstaller') : desktopFormat === 'folder' ? t('buildBtn.buildFolder', 'Build Game Folder') : t('buildBtn.buildStandalone');
                return (
                  <button
                    onClick={handleBuild}
                    style={{ ...styles.buildButton, ...(disabled ? { opacity: 0.5, cursor: 'not-allowed' } : {}) }}
                    disabled={disabled}
                  >
                    {label}
                  </button>
                );
              })()}

              <div style={styles.helpBox}>
                <p style={styles.helpText}>
                  <strong>{t('helpBox.firstTime')}</strong>{' '}{t('helpBox.before')}{' '}
                  <a href="https://itch.io" target="_blank" rel="noopener noreferrer" style={styles.link}>itch.io</a>{' '}
                  {t('helpBox.after')}
                </p>
              </div>
            </>
          )}

          {buildStep === 'building' && (
            <div style={styles.progressContainer}>
              <div style={styles.progressBar}>
                <div style={{ ...styles.progressFill, width: `${progress.progress}%` }} />
              </div>
              <div style={styles.progressText}>{Math.round(progress.progress)}%</div>
              <div style={styles.progressMessage}>
                {progress.shrinkTotal ? t('shrink.working', { done: Math.min((progress.shrinkDone ?? 0) + 1, progress.shrinkTotal), total: progress.shrinkTotal, defaultValue: 'Making the game smaller: {{done}} of {{total}}' })
                  : progress.shrinkDone !== undefined ? t('shrink.workingCount', { done: progress.shrinkDone, defaultValue: 'Making the game smaller: {{done}} done' })
                  : progress.shrinkStats ? t('shrink.done', 'Made the game smaller.') : progress.message}
              </div>
              
              {buildType === 'web' ? (
                <div style={styles.progressSteps}>
                  <div style={getStepStyle(progress.step, 'prepare', buildType)}>{t('progress.web.prepare')}</div>
                  <div style={getStepStyle(progress.step, 'generate', buildType)}>{t('progress.web.generate')}</div>
                  <div style={getStepStyle(progress.step, 'assets', buildType)}>{t('progress.web.assets')}</div>
                  <div style={getStepStyle(progress.step, 'finalize', buildType)}>{t('progress.web.finalize')}</div>
                </div>
              ) : buildType === 'android' ? (
                <div style={{ ...styles.progressSteps, gridTemplateColumns: '1fr 1fr 1fr 1fr 1fr' }}>
                  <div style={getStepStyle(progress.step, 'setup', buildType)}>{t('progress.android.setup')}</div>
                  <div style={getStepStyle(progress.step, 'prepare', buildType)}>{t('progress.android.prepare')}</div>
                  <div style={getStepStyle(progress.step, 'assets', buildType)}>{t('progress.android.assets')}</div>
                  <div style={getStepStyle(progress.step, 'build', buildType)}>{t('progress.android.build')}</div>
                  <div style={getStepStyle(progress.step, 'save', buildType)}>{t('progress.android.save')}</div>
                </div>
              ) : (
                <div style={{ ...styles.progressSteps, gridTemplateColumns: '1fr 1fr 1fr' }}>
                  <div style={getStepStyle(progress.step, 'prepare', buildType)}>{t('progress.desktop.prepare')}</div>
                  <div style={getStepStyle(progress.step, 'generate', buildType)}>{t('progress.desktop.generate')}</div>
                  <div style={getStepStyle(progress.step, 'assets', buildType)}>{t('progress.desktop.assets')}</div>
                  <div style={getStepStyle(progress.step, 'install', buildType)}>{t('progress.desktop.install')}</div>
                  <div style={getStepStyle(progress.step, 'build', buildType)}>{t('progress.desktop.build')}</div>
                  <div style={getStepStyle(progress.step, 'save', buildType)}>{t('progress.desktop.save')}</div>
                </div>
              )}

              {(
                <>
                  <p style={{ color: '#94a3b8', fontSize: '12px', textAlign: 'center', marginTop: '16px' }}>
                    {buildType === 'web' ? t('progress.web.working', 'Preparing your game package...') : buildType === 'android' ? t('progress.android.working') : t('progress.desktop.working')}
                  </p>
                  <div style={{ textAlign: 'center', marginTop: '12px' }}>
                    <button
                      onClick={handleCancelBuild}
                      style={{ background: 'transparent', border: '1px solid rgba(148,163,184,0.4)', color: '#94a3b8', borderRadius: '8px', padding: '6px 16px', fontSize: '12px', cursor: 'pointer' }}
                      title={t('cancelBuild', 'Stop this build and clean up')}
                    >
                      {t('cancelBuild', 'Cancel build')}
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {buildStep === 'success' && (
            <div style={styles.successContainer}>
              <div style={styles.successIcon}><CheckIcon style={{ width: 64, height: 64, color: '#4CAF50' }} /></div>
              <h3 style={styles.successTitle}>
                {buildType === 'web' ? t('success.webTitle') : buildType === 'android' ? (androidFormat === 'aab' ? t('success.androidAabTitle') : t('success.androidTitle')) : desktopFormat === 'installer' ? t('success.installerTitle') : desktopFormat === 'folder' ? t('success.folderTitle', 'Game Folder Built Successfully!') : t('success.desktopTitle')}
              </h3>
              {shrinkResult && <ShrinkResult stats={shrinkResult} />}
              <p style={styles.successText}>
                {buildType === 'web'
                  ? t('success.webText')
                  : buildType === 'android'
                  ? (androidFormat === 'aab' ? t('success.androidAabText') : t('success.androidText'))
                  : desktopFormat === 'installer'
                  ? t('success.installerText')
                  : desktopFormat === 'folder'
                  ? t('success.folderText', 'Your game folder is ready!')
                  : t('success.desktopText')}
              </p>

              {buildType === 'web' && (
                <>
                  <div style={styles.buildInfo}>
                    <div style={styles.buildStat}>
                      <strong>{t('success.fileSize')}</strong> {buildSize.toFixed(1)} MB
                    </div>
                    <div style={styles.buildStat}>
                      <strong>{t('success.format')}</strong> {t('success.formatValue')}
                    </div>
                  </div>

                  <button onClick={handleDownload} style={styles.downloadButton}>
                    <ArrowDownTrayIcon style={{ display: 'inline-block', verticalAlign: 'middle', width: 20, height: 20, marginRight: 8 }} /> {t('success.downloadBtn')}
                  </button>
                </>
              )}
              
              {buildType === 'desktop' && (
                <div style={styles.successMessage}>
                  <p style={{ fontSize: '16px', color: '#10b981', margin: '16px 0' }}>
                    {desktopFormat === 'folder' ? t('success.folderSaved', 'Game folder saved!') : t('success.execSaved')}
                  </p>
                  <p style={{ fontSize: '14px', color: '#94a3b8' }}>
                    {desktopFormat !== 'folder' ? t('success.execLocation')
                      : steamOn ? t('success.folderLocationSteam', 'It’s in your Builds folder, with HOW TO PUT YOUR GAME ON STEAM.txt next to it.')
                      : t('success.folderLocation', 'It’s in your Builds folder. The game’s folder holds its .exe and everything it needs.')}
                  </p>
                </div>
              )}

              {buildType === 'android' && androidFormat === 'apk' && (
                <div style={styles.successMessage}>
                  <p style={{ fontSize: '16px', color: '#10b981', margin: '16px 0' }}>
                    {t('success.apkSaved')}
                  </p>
                  <p style={{ fontSize: '14px', color: '#94a3b8' }}>
                    {t('success.apkLocation')}
                  </p>
                  <div style={{ ...styles.noticeBox, textAlign: 'left' }}>
                    {newSigningKey && <p style={styles.noticeText}>{t('success.newKey')}</p>}
                    <p style={styles.noticeText}>{t('success.apkShareOnly')}</p>
                    <p style={{ ...styles.noticeText, marginBottom: 0 }}>{t('success.androidSideloadHeadsUp')}</p>
                  </div>
                </div>
              )}

              {buildType === 'android' && androidFormat === 'aab' && (
                <div style={styles.successMessage}>
                  <p style={{ fontSize: '16px', color: '#10b981', margin: '16px 0' }}>
                    {t('success.aabSaved')}
                  </p>
                  <p style={{ fontSize: '14px', color: '#94a3b8' }}>
                    {t('success.apkLocation')}
                  </p>
                  <div style={{ ...styles.noticeBox, textAlign: 'left' }}>
                    {newSigningKey && <p style={styles.noticeText}>{t('success.newKey')}</p>}
                    <p style={styles.noticeTitle}>{t('success.aabNextTitle')}</p>
                    <p style={{ ...styles.noticeText, marginBottom: 0 }}>{t('success.aabNextBody')}</p>
                  </div>
                </div>
              )}

              <div style={styles.nextSteps}>
                <h4 style={styles.nextStepsTitle}>{t('nextSteps.title')}</h4>
                {buildType === 'web' ? (
                  <ol style={styles.nextStepsList}>
                    <li>
                      <strong>{t('nextSteps.web.step1Title')}</strong>
                      <br />
                      {t('nextSteps.web.step1GoTo')}{' '}<a href="https://itch.io/game/new" target="_blank" rel="noopener noreferrer" style={styles.link}>itch.io/game/new</a>
                      <br />
                      {t('nextSteps.web.step1ChooseHtml')}
                      <br />
                      {t('nextSteps.web.step1Upload')}
                      <br />
                      {t('nextSteps.web.step1Check')}
                      <br />
                      {t('nextSteps.web.step1Publish')}
                    </li>
                    <li>
                      <strong>{t('nextSteps.web.step2Title')}</strong> {t('nextSteps.web.step2Desc')}
                    </li>
                    <li>
                      <strong>{t('nextSteps.web.step3Title')}</strong> {t('nextSteps.web.step3Desc')}
                    </li>
                  </ol>
                ) : buildType === 'android' ? (
                  <ol style={styles.nextStepsList}>
                    <li><strong>{t('nextSteps.android.step1Title')}</strong> {t('nextSteps.android.step1Desc')}</li>
                    <li><strong>{t('nextSteps.android.step2Title')}</strong> {t('nextSteps.android.step2Desc')}</li>
                    <li><strong>{t('nextSteps.android.step3Title')}</strong> {t('nextSteps.android.step3Desc')}</li>
                    <li style={{ opacity: 0.8 }}>{t('nextSteps.android.note')}</li>
                  </ol>
                ) : desktopFormat === 'folder' ? (
                  <ol style={styles.nextStepsList}>
                    <li><strong>{t('nextSteps.desktop.step1Title')}</strong> {t('nextSteps.folder.step1', 'Open the game’s folder and double-click its .exe file.')}</li>
                    <li><strong>{t('nextSteps.desktop.step2Title')}</strong> {steamOn
                      ? t('nextSteps.folder.step2Steam', 'Follow HOW TO PUT YOUR GAME ON STEAM.txt: uploading, cloud saves and achievements.')
                      : t('nextSteps.folder.step2', 'Upload the folder to Steam, or zip it to share it.')}</li>
                    <li>
                      <strong>{t('nextSteps.desktop.step3Title')}</strong> {t('nextSteps.desktop.step3Desc')}
                      <br />
                      {t('nextSteps.desktop.step3Item1')}
                      <br />
                      {t('nextSteps.desktop.step3Item2')}
                      <br />
                      {t('nextSteps.desktop.step3Item3')}
                    </li>
                  </ol>
                ) : (
                  <ol style={styles.nextStepsList}>
                    <li>
                      <strong>{t('nextSteps.desktop.step1Title')}</strong> {desktopFormat === 'installer' ? t('nextSteps.desktop.step1Installer') : t('nextSteps.desktop.step1Standalone')}
                      <br />
                      {t('nextSteps.desktop.step1Windows')}
                    </li>
                    <li>
                      <strong>{t('nextSteps.desktop.step2Title')}</strong> {desktopFormat === 'installer' ? t('nextSteps.desktop.step2ShareInstaller') : t('nextSteps.desktop.step2ShareStandalone')}
                      <br />
                      {desktopFormat === 'installer'
                        ? t('nextSteps.desktop.step2InstallerDesc')
                        : t('nextSteps.desktop.step2StandaloneDesc')}
                    </li>
                    <li>
                      <strong>{t('nextSteps.desktop.step3Title')}</strong> {t('nextSteps.desktop.step3Desc')}
                      <br />
                      {t('nextSteps.desktop.step3Item1')}
                      <br />
                      {t('nextSteps.desktop.step3Item2')}
                      <br />
                      {t('nextSteps.desktop.step3Item3')}
                    </li>
                    {desktopFormat === 'installer' && (
                      <li>
                        <strong>{t('nextSteps.desktop.step4InstallerTitle')}</strong>
                        <br />
                        {t('nextSteps.desktop.step4Item1')}
                        <br />
                        {t('nextSteps.desktop.step4Item2')}
                        <br />
                        {t('nextSteps.desktop.step4Item3')}
                        <br />
                        {t('nextSteps.desktop.step4Item4')}
                      </li>
                    )}
                    <li>
                      <strong>{t('nextSteps.desktop.step5NoteTitle')}</strong> {desktopFormat === 'installer' ? t('nextSteps.desktop.step5NoteInstaller') : t('nextSteps.desktop.step5NoteStandalone')}
                      <br />
                      {t('nextSteps.desktop.step5Platform')}
                    </li>
                  </ol>
                )}
              </div>

              <div style={{ ...styles.helpBox, marginTop: 16 }}>
                <p style={styles.helpText}>
                  <strong>{t('nextSteps.credit.title', 'Help players find your game')}</strong>
                  <br />
                  {t('nextSteps.credit.madeWith', 'On your itch.io page, open Edit game → Metadata → Engines & tools and choose Flourish. Your game then shows up on Flourish’s page, where other players and writers can find it.')}
                  <br />
                  {t('nextSteps.credit.share', 'Finished a game? We’d love to see it — share the link in the comments on')}{' '}
                  <a href={FLOURISH_ITCH_URL} target="_blank" rel="noopener noreferrer" style={styles.link}>{t('nextSteps.credit.page', 'Flourish’s itch.io page')}</a>.
                </p>
              </div>

              <div style={{ ...styles.helpBox, marginTop: 12 }}>
                <p style={styles.helpText}>
                  <strong>{t('nextSteps.selling.title', 'Selling your game')}</strong>
                  <br />
                  {t('nextSteps.selling.text', 'Your game is yours to sell or share however you like, with no royalties. The Flourish engine inside it stays ours: please don’t extract, reuse or sell the engine code on its own.')}
                  <br />
                  {t('nextSteps.selling.more', 'Full license: Help → License & Selling Your Game.')}
                </p>
              </div>

              <button onClick={handleReset} style={styles.resetButton}>
                {t('success.buildAnotherVersion')}
              </button>
            </div>
          )}

          {buildStep === 'error' && (
            <div style={styles.errorContainer}>
              <div style={styles.errorIcon}><XMarkIcon style={{ width: 64, height: 64, color: '#f44336' }} /></div>
              <h3 style={styles.errorTitle}>{t('error.title')}</h3>
              <p style={styles.errorMessage}>{error}</p>

              <div style={styles.errorHelp}>
                <p><strong>{t('error.commonFixes')}</strong></p>
                <ul style={styles.list}>
                  <li>{t('error.fix1')}</li>
                  <li>{t('error.fix2')}</li>
                  <li>{t('error.fix3')}</li>
                </ul>
              </div>

              <button onClick={handleReset} style={styles.retryButton}>
                {t('error.tryAgain')}
              </button>
            </div>
          )}
        </div>
      </div>


    </div>
  );
};

function getStepStyle(currentStep: string, targetStep: string, bType: BuildType = 'web') {
  const webSteps = ['prepare', 'generate', 'assets', 'finalize'];
  const desktopSteps = ['prepare', 'generate', 'assets', 'install', 'build', 'save'];
  const androidSteps = ['setup', 'prepare', 'assets', 'generate', 'build', 'save', 'complete'];
  const steps = bType === 'desktop' ? desktopSteps : bType === 'android' ? androidSteps : webSteps;

  const isActive = currentStep === targetStep;
  const isPast = steps.indexOf(currentStep) > steps.indexOf(targetStep);
  
  return {
    ...styles.progressStep,
    ...(isActive ? styles.progressStepActive : {}),
    ...(isPast ? styles.progressStepComplete : {})
  };
}

const styles = {
  overlay: {
    position: 'fixed' as const,
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    background: 'rgba(0, 0, 0, 0.8)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10000,
    padding: '20px'
  },
  modal: {
    background: '#1e1e1e',
    borderRadius: '12px',
    maxWidth: '600px',
    width: '100%',
    maxHeight: '90vh',
    overflow: 'auto',
    boxShadow: '0 20px 60px rgba(0, 0, 0, 0.5)'
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '20px',
    borderBottom: '1px solid #333'
  },
  title: {
    margin: 0,
    color: '#fff',
    fontSize: '24px'
  },
  closeButton: {
    background: 'transparent',
    border: 'none',
    color: '#999',
    fontSize: '24px',
    cursor: 'pointer',
    padding: '0 10px'
  },
  content: {
    padding: '20px'
  },
  infoBox: {
    background: '#2a2a2a',
    padding: '20px',
    borderRadius: '8px',
    marginBottom: '20px'
  },
  infoTitle: {
    margin: '0 0 10px 0',
    color: '#4CAF50',
    fontSize: '18px'
  },
  infoText: {
    margin: '10px 0',
    color: '#ccc',
    lineHeight: '1.6'
  },
  list: {
    margin: '10px 0',
    paddingLeft: '20px',
    color: '#ccc',
    lineHeight: '1.8'
  },
  statsBox: {
    display: 'flex',
    gap: '15px',
    marginBottom: '20px'
  },
  stat: {
    flex: 1,
    background: '#2a2a2a',
    padding: '15px',
    borderRadius: '8px',
    textAlign: 'center' as const
  },
  statLabel: {
    color: '#999',
    fontSize: '12px',
    marginBottom: '5px'
  },
  statValue: {
    color: '#fff',
    fontSize: '24px',
    fontWeight: 'bold' as const
  },
  buildButton: {
    width: '100%',
    padding: '15px',
    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
    color: '#fff',
    border: 'none',
    borderRadius: '8px',
    fontSize: '18px',
    fontWeight: 'bold' as const,
    cursor: 'pointer',
    marginBottom: '20px'
  },
  helpBox: {
    background: '#2a2a2a',
    padding: '15px',
    borderRadius: '8px',
    borderLeft: '4px solid #2196F3'
  },
  helpText: {
    margin: 0,
    color: '#ccc',
    fontSize: '14px',
    lineHeight: '1.6'
  },
  link: {
    color: '#2196F3',
    textDecoration: 'none'
  },
  progressContainer: {
    padding: '20px 0'
  },
  progressBar: {
    width: '100%',
    height: '30px',
    background: '#2a2a2a',
    borderRadius: '15px',
    overflow: 'hidden',
    marginBottom: '10px'
  },
  progressFill: {
    height: '100%',
    background: 'linear-gradient(90deg, #4CAF50, #8BC34A)',
    transition: 'width 0.3s ease'
  },
  progressText: {
    textAlign: 'center' as const,
    color: '#fff',
    fontSize: '24px',
    fontWeight: 'bold' as const,
    marginBottom: '10px'
  },
  progressMessage: {
    textAlign: 'center' as const,
    color: '#999',
    marginBottom: '20px'
  },
  progressSteps: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '10px'
  },
  progressStep: {
    padding: '10px',
    background: '#2a2a2a',
    borderRadius: '8px',
    textAlign: 'center' as const,
    color: '#666',
    fontSize: '14px'
  },
  progressStepActive: {
    background: '#667eea',
    color: '#fff'
  },
  progressStepComplete: {
    background: '#4CAF50',
    color: '#fff'
  },
  successContainer: {
    textAlign: 'center' as const
  },
  successIcon: {
    fontSize: '64px',
    marginBottom: '20px'
  },
  successTitle: {
    margin: '0 0 10px 0',
    color: '#4CAF50',
    fontSize: '24px'
  },
  successText: {
    color: '#ccc',
    marginBottom: '20px'
  },
  buildInfo: {
    display: 'flex',
    gap: '20px',
    justifyContent: 'center',
    marginBottom: '20px'
  },
  buildStat: {
    color: '#999',
    fontSize: '14px'
  },
  downloadButton: {
    padding: '15px 30px',
    background: '#4CAF50',
    color: '#fff',
    border: 'none',
    borderRadius: '8px',
    fontSize: '18px',
    fontWeight: 'bold' as const,
    cursor: 'pointer',
    marginBottom: '30px'
  },
  nextSteps: {
    background: '#2a2a2a',
    padding: '20px',
    borderRadius: '8px',
    textAlign: 'left' as const,
    marginBottom: '20px'
  },
  nextStepsTitle: {
    margin: '0 0 15px 0',
    color: '#fff'
  },
  nextStepsList: {
    margin: 0,
    paddingLeft: '20px',
    color: '#ccc',
    lineHeight: '1.8'
  },
  resetButton: {
    padding: '10px 20px',
    background: 'transparent',
    color: '#999',
    border: '1px solid #999',
    borderRadius: '8px',
    cursor: 'pointer'
  },
  errorContainer: {
    textAlign: 'center' as const
  },
  errorIcon: {
    fontSize: '64px',
    marginBottom: '20px'
  },
  errorTitle: {
    margin: '0 0 10px 0',
    color: '#f44336',
    fontSize: '24px'
  },
  errorMessage: {
    color: '#ccc',
    background: '#2a2a2a',
    padding: '15px',
    borderRadius: '8px',
    marginBottom: '20px',
    fontFamily: 'monospace'
  },
  errorHelp: {
    background: '#2a2a2a',
    padding: '20px',
    borderRadius: '8px',
    textAlign: 'left' as const,
    marginBottom: '20px'
  },
  retryButton: {
    padding: '15px 30px',
    background: '#f44336',
    color: '#fff',
    border: 'none',
    borderRadius: '8px',
    fontSize: '18px',
    cursor: 'pointer'
  },
  buildTypeSelector: {
    marginBottom: '20px'
  },
  selectorTitle: {
    margin: '0 0 15px 0',
    color: '#fff',
    fontSize: '18px',
    textAlign: 'center' as const
  },
  buildTypes: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr 1fr',
    gap: '12px'
  },
  buildTypeButton: {
    padding: '20px',
    background: '#2a2a2a',
    border: '2px solid #444',
    borderRadius: '12px',
    cursor: 'pointer',
    transition: 'all 0.3s ease',
    textAlign: 'center' as const
  },
  buildTypeButtonActive: {
    background: '#667eea',
    border: '2px solid #764ba2',
    transform: 'scale(1.05)'
  },
  buildTypeIcon: {
    fontSize: '48px',
    marginBottom: '10px'
  },
  buildTypeName: {
    color: '#fff',
    fontSize: '18px',
    fontWeight: 'bold' as const,
    marginBottom: '8px'
  },
  buildTypeDesc: {
    color: '#999',
    fontSize: '12px',
    lineHeight: '1.4'
  },
  buildTypeDescActive: {
    color: '#eef2ff'
  },
  warningText: {
    color: '#ff9800',
    fontSize: '14px',
    marginTop: '10px',
    padding: '10px',
    background: '#2a2a2a',
    borderRadius: '6px'
  },
  noticeBox: {
    marginTop: '14px',
    padding: '14px 16px',
    background: 'rgba(255, 152, 0, 0.08)',
    border: '1px solid rgba(255, 152, 0, 0.4)',
    borderRadius: '10px'
  },
  noticeTitle: {
    color: '#ffb74d',
    fontSize: '14px',
    fontWeight: 700,
    margin: '0 0 6px 0'
  },
  noticeText: {
    color: '#d6d3d1',
    fontSize: '13px',
    lineHeight: '1.5',
    margin: '0 0 12px 0'
  },
  iconPickerSection: {
    margin: '16px 0',
    padding: '14px 16px',
    background: '#1e1e2e',
    borderRadius: '10px',
    border: '1px solid #333'
  },
  iconPickerLabel: {
    color: '#ccc',
    fontSize: '13px',
    fontWeight: 'bold' as const,
    marginBottom: '10px',
    textTransform: 'uppercase' as const,
    letterSpacing: '0.5px'
  },
  iconPickerRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '14px'
  },
  iconPreviewBox: {
    width: '64px',
    height: '64px',
    borderRadius: '12px',
    background: '#2a2a3a',
    border: '2px dashed #555',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
    overflow: 'hidden',
    flexShrink: 0,
    transition: 'border-color 0.2s'
  },
  iconPreviewImg: {
    width: '100%',
    height: '100%',
    objectFit: 'cover' as const,
    borderRadius: '10px'
  },
  iconPlaceholder: {
    fontSize: '28px',
    opacity: 0.5
  },
  iconPickerInfo: {
    display: 'flex',
    flexWrap: 'wrap' as const,
    alignItems: 'center',
    gap: '8px'
  },
  iconChooseBtn: {
    padding: '6px 14px',
    background: '#667eea',
    color: '#fff',
    border: 'none',
    borderRadius: '6px',
    fontSize: '13px',
    cursor: 'pointer',
    fontWeight: 'bold' as const
  },
  iconClearBtn: {
    padding: '6px 12px',
    background: 'transparent',
    color: '#f87171',
    border: '1px solid #f87171',
    borderRadius: '6px',
    fontSize: '12px',
    cursor: 'pointer'
  },
  iconHint: {
    color: '#666',
    fontSize: '11px',
    margin: 0,
    width: '100%'
  },
  successMessage: {
    textAlign: 'center' as const,
    margin: '16px 0'
  },
  androidField: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '4px'
  },
  androidFieldLabel: {
    color: '#cbd5e1',
    fontSize: '12px',
    fontWeight: 'bold' as const
  },
  androidInput: {
    padding: '8px 10px',
    borderRadius: '6px',
    border: '1px solid rgba(100,116,139,0.5)',
    background: '#0f172a',
    color: '#e2e8f0',
    fontSize: '13px',
    outline: 'none'
  },
  androidHint: {
    fontSize: '11px',
    color: '#64748b'
  },
  gateOverlay: {
    position: 'fixed' as const,
    top: 0, left: 0, right: 0, bottom: 0,
    background: 'rgba(0,0,0,0.7)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10001,
    padding: '20px'
  },
  gateModal: {
    background: '#1e1e2e',
    borderRadius: '12px',
    maxWidth: '460px',
    width: '100%',
    padding: '24px',
    border: '1px solid #3b3b52',
    boxShadow: '0 20px 60px rgba(0,0,0,0.6)'
  },
  gateTitle: {
    margin: '0 0 12px 0',
    color: '#fff',
    fontSize: '20px'
  },
  gateBody: {
    color: '#e2e8f0',
    fontSize: '14px',
    lineHeight: '1.6',
    margin: '0 0 10px 0'
  },
  gateBodyMuted: {
    color: '#94a3b8',
    fontSize: '13px',
    lineHeight: '1.5',
    margin: '0 0 10px 0'
  },
  gateButtons: {
    display: 'flex',
    gap: '10px',
    marginTop: '18px',
    justifyContent: 'flex-end'
  },
  gateCancel: {
    padding: '10px 18px',
    background: 'transparent',
    color: '#cbd5e1',
    border: '1px solid #475569',
    borderRadius: '8px',
    cursor: 'pointer',
    fontSize: '14px'
  },
  gateContinue: {
    padding: '10px 18px',
    background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
    color: '#fff',
    border: 'none',
    borderRadius: '8px',
    cursor: 'pointer',
    fontSize: '14px',
    fontWeight: 'bold' as const
  }
};
