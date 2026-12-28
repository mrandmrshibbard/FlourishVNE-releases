import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { getReleaseNotes, isNewerRelease, ReleaseNotes } from '../utils/releaseNotes';


function renderBodyWithLinks(text: string): React.ReactNode[] {
  const urlRegex = /(https?:\/\/[^\s)\]]+)/g;
  const parts = text.split(urlRegex);
  
  return parts.map((part, i) => {
    if (urlRegex.test(part)) {
      urlRegex.lastIndex = 0;
      return (
        <a
          key={i}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[var(--accent-cyan)] hover:text-[var(--accent-pink)] underline underline-offset-2 break-all transition-colors"
          onClick={(e) => e.stopPropagation()}
        >
          {part}
        </a>
      );
    }
    return <span key={i}>{part}</span>;
  });
}

export const ChangelogModal: React.FC<{
  visible: boolean;
  onClose: () => void;
}> = ({ visible, onClose }) => {
  const { t } = useTranslation('components');
  const [release, setRelease] = useState<ReleaseNotes | null>(null);
  const [loading, setLoading] = useState(false);
  const [cachedNotes, setCachedNotes] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentVersion, setCurrentVersion] = useState<string | null>(null);
  const [installState, setInstallState] = useState<'idle' | 'downloading' | 'installing' | 'error'>('idle');
  const [downloadPercent, setDownloadPercent] = useState(0);
  const [installError, setInstallError] = useState<string | null>(null);

  const isElectron = typeof window !== 'undefined' && !!(window as any).electronAPI;

  useEffect(() => {
    if (isElectron && (window as any).electronAPI?.getAppVersion) {
      (window as any).electronAPI.getAppVersion().then((v: string) => setCurrentVersion(v)).catch(() => {});
    }
  }, [isElectron]);

  useEffect(() => {
    const api = (window as any).electronAPI;
    if (!api?.onUpdateStatus) return;

    const handler = (event: { status: string; percent?: number; message?: string }) => {
      if (installState === 'idle') return;
      if (event.status === 'downloading') {
        setInstallState('downloading');
        if (typeof event.percent === 'number') setDownloadPercent(event.percent);
      } else if (event.status === 'downloaded') {
        setInstallState('installing');
      } else if (event.status === 'error') {
        setInstallState('error');
        setInstallError(event.message || t('changelog.unknownError'));
      }
    };

    const unsubscribe = api.onUpdateStatus(handler);
    return () => { if (typeof unsubscribe === 'function') unsubscribe(); };
  }, [installState]);

  useEffect(() => {
    if (!visible) return;
    if (!isElectron) { setRelease(null); setLoading(false); setError(t('changelog.electronOnly')); return; }
    const controller = new AbortController();
    setLoading(true); setError(null); setRelease(null); setCachedNotes(false);
    getReleaseNotes(controller.signal).then(({ release, stale }) => {
      if (!controller.signal.aborted) { setRelease(release); setCachedNotes(stale); }
    }).catch(error => {
      if (!controller.signal.aborted) setError(error.message);
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [visible, isElectron]);

  if (!visible) return null;

  const latestVersion = release?.tag_name?.replace('v', '');
  const hasUpdate = currentVersion && latestVersion && isNewerRelease(latestVersion, currentVersion);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50">
      <div className="bg-[var(--bg-secondary)] text-[var(--text-primary)] rounded-lg shadow-xl w-full max-w-2xl p-6 max-h-[80vh] overflow-y-auto">
        <div className="flex justify-between items-center mb-4">
          <div>
            <h2 className="text-xl font-semibold">{t('changelog.title')}</h2>
            {currentVersion && (
              <p className="text-xs text-[var(--text-secondary)]">
                {t('changelog.yourVersion', { version: currentVersion })}
                {hasUpdate && <span className="ml-2 text-[var(--accent-pink)]">{t('changelog.updateAvailable')}</span>}
              </p>
            )}
          </div>
          <button
            onClick={onClose}
            aria-label={t('changelog.close', 'Close release notes')}
            className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-2xl"
          >
            ×
          </button>
        </div>

        {loading && <p className="text-center py-8">{t('changelog.loading')}</p>}
        {error && <p className="text-red-500 text-center py-8">{t('changelog.errorPrefix', { message: error })}</p>}
        {cachedNotes && <p role="status" className="mb-3 text-sm text-[var(--text-secondary)]">{t('changelog.cachedNotes', 'Showing saved release notes. Connect to the internet to check for newer information.')}</p>}
        {release && (
          <div>
            <div className="flex items-center justify-between mb-4">
              <p className="text-sm text-[var(--text-secondary)]">
                {t('changelog.versionDate', { tag: release.tag_name, date: new Date(release.published_at).toLocaleDateString() })}
              </p>
              {hasUpdate && (
                <span className="px-3 py-1 bg-[var(--accent-pink)]/20 text-[var(--accent-pink)] rounded-full text-xs font-medium">
                  {t('changelog.new')}
                </span>
              )}
            </div>
            <div className="text-sm whitespace-pre-wrap bg-[var(--bg-primary)] p-4 rounded-lg border border-[var(--border-color)] select-text cursor-text">
              {renderBodyWithLinks(release.body || t('changelog.noNotes'))}
            </div>
            {release.html_url && (
              <div className="mt-4 flex items-center gap-3 flex-wrap">
                {hasUpdate && isElectron ? (
                  <>
                    <button
                      disabled={installState !== 'idle' && installState !== 'error'}
                      onClick={() => {
                        const api = (window as any).electronAPI;
                        if (api?.installUpdate) {
                          setInstallState('downloading');
                          setDownloadPercent(0);
                          setInstallError(null);
                          api.installUpdate().then((res: any) => {
                            if (res?.status === 'error') {
                              setInstallState('error');
                              setInstallError(res.message || t('changelog.updateFailed'));
                            }
                          }).catch(() => {
                            setInstallState('error');
                            setInstallError(t('changelog.updaterCommFailed'));
                          });
                        }
                      }}
                      className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-[var(--accent-pink)] to-[var(--accent-purple)] hover:shadow-lg hover:shadow-[var(--accent-pink)]/25 text-white rounded-lg text-sm font-medium transition-all disabled:opacity-60 disabled:cursor-wait"
                    >
                      {installState === 'downloading' ? (
                        <>⏳ {t('changelog.downloading', { percent: downloadPercent })}</>
                      ) : installState === 'installing' ? (
                        <>✨ {t('changelog.installing')}</>
                      ) : installState === 'error' ? (
                        <>🔄 {t('changelog.retryUpdate')}</>
                      ) : (
                        <>🔄 {t('changelog.restartUpdate')}</>
                      )}
                    </button>
                    {installState === 'downloading' && (
                      <div className="w-full mt-2 h-1.5 bg-[var(--bg-primary)] rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${downloadPercent}%`,
                            background: 'linear-gradient(90deg, var(--accent-pink), var(--accent-purple))',
                          }}
                        />
                      </div>
                    )}
                    {installState === 'error' && installError && (
                      <p className="text-xs text-red-400 mt-1">{installError}</p>
                    )}
                  </>
                ) : (
                  <a
                    href={release.html_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2 bg-[var(--accent-cyan)]/20 hover:bg-[var(--accent-cyan)]/30 text-[var(--accent-cyan)] rounded-lg text-sm font-medium transition-colors"
                  >
                    📥 {t('changelog.viewGithub')}
                  </a>
                )}
              </div>
            )}
          </div>
        )}
        
        {!loading && !release && !error && (
          <p className="text-center py-8 text-[var(--text-secondary)]">
            {t('changelog.noInfo')}
          </p>
        )}
      </div>
    </div>
  );
};