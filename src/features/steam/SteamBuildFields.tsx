import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { VNProject } from '../../types/project';
import { formatBytes } from '../../utils/projectAssetSize';

type Status = { ready: boolean; bytes?: number } | null;
const field: React.CSSProperties = { background: 'rgba(15,23,42,0.8)', color: '#e2e8f0', border: '1px solid rgba(100,116,139,0.4)', borderRadius: '6px', padding: '5px 8px', fontSize: '12px', width: '12em' };
const hint: React.CSSProperties = { display: 'block', fontSize: '11px', opacity: 0.75, marginTop: '3px' };
const button: React.CSSProperties = { marginTop: '8px', padding: '6px 12px', borderRadius: '6px', border: 0, background: '#8b5cf6', color: '#fff', fontSize: '12px', fontWeight: 600, cursor: 'pointer' };

export const validSteamAppId = (value?: string) => /^[1-9]\d{0,9}$/.test(String(value ?? '').trim());

export function useSteamSupport(enabled: boolean) {
    const api = (window as any).electronAPI;
    const [status, setStatus] = useState<Status>(null);
    const [busy, setBusy] = useState(false);
    const [progress, setProgress] = useState<{ phase: string; done: number; total: number } | null>(null);
    const [error, setError] = useState('');
    const check = () => { if (api?.steamSupportStatus) api.steamSupportStatus().then((s: Status) => setStatus(s)).catch(() => setStatus({ ready: false })); };
    useEffect(() => { if (enabled) check(); }, [enabled]);
    const download = async () => {
        if (!api?.downloadSteamSupport) return;
        setBusy(true); setError(''); setProgress(null);
        const stop = api.onSteamSupportProgress?.((p: any) => setProgress(p));
        try {
            const result = await api.downloadSteamSupport();
            if (!result?.success && !result?.canceled) setError(result?.error || 'Download failed.');
        } finally { if (typeof stop === 'function') stop(); setBusy(false); check(); }
    };
    return { status, busy, progress, error, download, available: !!api?.steamSupportStatus };
}

export function SteamBuildFields({ project, onChange, support }: {
    project: VNProject; onChange: (patch: { enabled?: boolean; appId?: string }) => void; support: ReturnType<typeof useSteamSupport>;
}) {
    const { t } = useTranslation('gameBuilder');
    const steam = project.buildOptions?.steam ?? {};
    const { status, busy, progress, error, download, available } = support;
    const hasAchievements = Object.values(project.achievements || {}).some(a => a.steamName);
    return <div data-testid="steam-build" style={{ marginTop: '12px', paddingTop: '10px', borderTop: '1px solid rgba(100,116,139,0.3)', color: '#e2e8f0', fontSize: '13px' }}>
        <label style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', cursor: 'pointer' }}>
            <input type="checkbox" checked={!!steam.enabled} onChange={e => onChange({ enabled: e.target.checked || undefined })} style={{ marginTop: '2px', accentColor: '#8b5cf6' }} data-testid="steam-enabled" />
            <span>
                <span style={{ fontWeight: 'bold' }}>{t('steam.enable', 'Add Steam features')}</span>
                <span style={hint}>{t('steam.enableHint', 'For selling on Steam: achievements unlock on Steam, and the Steam overlay works. Needs your game’s App ID from Steamworks.')}</span>
            </span>
        </label>
        {steam.enabled && <div style={{ marginLeft: '24px', marginTop: '8px' }}>
            <label style={{ display: 'block', fontSize: '12px' }}>{t('steam.appId', 'Steam App ID')}{' '}
                <input style={field} inputMode="numeric" value={steam.appId ?? ''} placeholder="1234560" onChange={e => onChange({ appId: e.target.value.replace(/[^0-9]/g, '') || undefined })} data-testid="steam-app-id" />
            </label>
            <span style={hint}>{t('steam.appIdHint', 'The number Steamworks gave your game (in your app’s address on the Steamworks website).')}</span>
            {!hasAchievements && <span style={{ ...hint, color: '#fcd34d' }}>{t('steam.noAchievements', 'No achievements have a Steam name yet. Add them in Settings → Achievements.')}</span>}
            <div style={{ marginTop: '8px' }} aria-live="polite">
                {!available ? <span style={hint}>{t('steam.desktopOnly', 'Steam features need the desktop version of Flourish.')}</span>
                    : status?.ready ? <span style={{ ...hint, color: '#86efac', opacity: 1 }} data-testid="steam-ready">✓ {t('steam.ready', 'Steam support is ready on this computer.')}</span>
                    : busy ? <>
                        <span style={hint}>{progress?.phase === 'unpack' ? t('steam.unpacking', 'Unpacking…') : t('steam.downloading', 'Downloading Steam support… {{done}} of {{total}}', { done: formatBytes(progress?.done ?? 0), total: formatBytes(progress?.total || status?.bytes || 0) })}</span>
                        <progress style={{ width: '100%' }} {...(progress?.total ? { value: progress.done, max: progress.total } : {})} />
                    </>
                    : status && <>
                        <span style={hint}>{t('steam.needed', 'Steam features need Steam support, a small download ({{size}}) from its official source. Flourish keeps it for every later build.', { size: formatBytes(status.bytes ?? 0) })}</span>
                        <button type="button" style={button} onClick={download} data-testid="steam-download">{t('steam.download', 'Download Steam support')}</button>
                        {error && <span role="alert" style={{ ...hint, color: '#fca5a5', opacity: 1 }}>{error}</span>}
                    </>}
            </div>
            <span style={{ ...hint, marginTop: '8px' }}>{t('steam.folderHint', 'Steam builds come out as a folder (what Steam’s uploader takes), with a guide next to it: uploading, cloud saves and testing achievements.')}</span>
        </div>}
    </div>;
}
