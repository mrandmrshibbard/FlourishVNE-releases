import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

interface KeyStatus { state: 'none' | 'saved' | 'broken'; since: string | null; earlier: { id: string; since: string | null }[] }
interface KeyValues { storePassword: string; keyAlias: string; keyPassword: string }
interface ChosenKey extends KeyValues { name: string; filled: boolean; canceled?: boolean }
type KeyAnswer = { success: true; same: boolean; kept: boolean }
  | { success: false; problem: 'tools' | 'password' | 'alias' | 'keyPassword' | 'notKey' | 'replace' | 'failed'; names?: string[] };

interface AndroidSigningKeyProps {
  toolsReady: boolean;
  checkingTools: boolean;
  disabled: boolean;
  onBusy: (busy: boolean) => void;
  styles: Record<string, React.CSSProperties>;
}

export function AndroidSigningKey({ toolsReady, checkingTools, disabled, onBusy, styles }: AndroidSigningKeyProps) {
  const { t, i18n } = useTranslation('gameBuilder');
  const api = (window as any).electronAPI;
  const [status, setStatus] = useState<KeyStatus | null>(null);
  const [chosen, setChosen] = useState<{ name: string; filled: boolean } | null>(null);
  const [values, setValues] = useState<KeyValues>({ storePassword: '', keyAlias: '', keyPassword: '' });
  const [ownPassword, setOwnPassword] = useState(false);
  const [asking, setAsking] = useState(false);
  const [checking, setChecking] = useState(false);
  const [message, setMessage] = useState<{ text: string; bad?: boolean } | null>(null);

  const refresh = async () => { try { setStatus(await api.androidKeyStatus()); } catch { setStatus(null); } };
  useEffect(() => { if (api?.androidKeyStatus) void refresh(); }, []);
  if (!status) return null;

  const day = (since: string | null) => since ? new Date(since).toLocaleDateString(i18n?.language) : '?';
  const say = (key: string, bad = true, options = {}) => setMessage({ text: t(key, options), bad });
  const change = (patch: Partial<KeyValues>) => { setValues(v => ({ ...v, ...patch })); setMessage(null); setAsking(false); };
  const close = () => { setChosen(null); setAsking(false); setValues({ storePassword: '', keyAlias: '', keyPassword: '' }); };

  const use = async (withValues: KeyValues, replace: boolean) => {
    setChecking(true); onBusy(true); setMessage(null); setAsking(false);
    try {
      const answer: KeyAnswer = await api.useAndroidKey({ ...withValues, replace });
      if (answer.success === true) { close(); say(answer.same ? 'signingKey.same' : 'signingKey.used', false); await refresh(); }
      else if (answer.problem === 'replace') setAsking(true);
      else if (answer.problem === 'password') say('signingKey.wrongPassword');
      else if (answer.problem === 'alias') say('signingKey.wrongName', true, { names: (answer.names || []).join(', ') });
      else if (answer.problem === 'keyPassword') { setOwnPassword(true); say('signingKey.wrongOwnPassword'); }
      else if (answer.problem === 'notKey') say('signingKey.notKey');
      else if (answer.problem === 'tools') say('signingKey.needTools');
      else say('signingKey.failed');
    } catch { say('signingKey.failed'); }
    finally { setChecking(false); onBusy(false); }
  };
  const choose = async (earlier?: string) => {
    setMessage(null); setAsking(false);
    try {
      const key: ChosenKey = await api.chooseAndroidKey({ earlier, title: t('signingKey.use'), keyFiles: t('signingKey.keyFiles'), allFiles: t('signingKey.allFiles') });
      if (key.canceled) return;
      const found = { storePassword: key.storePassword, keyAlias: key.keyAlias, keyPassword: key.keyPassword };
      setChosen({ name: earlier ? '' : key.name, filled: key.filled }); setValues(found); setOwnPassword(!!key.keyPassword);
      if (earlier) await use(found, false);
    } catch { say('signingKey.failed'); }
  };
  const saveCopy = async () => {
    setMessage(null);
    try {
      const answer = await api.saveAndroidKeyCopy({ title: t('signingKey.saveCopy'), readme: t('androidPlayStore.keyReadme'), ownPassword: t('signingKey.ownPassword') });
      if (!answer.canceled) say(answer.success ? 'signingKey.copySaved' : 'signingKey.copyFailed', !answer.success);
    } catch { say('signingKey.copyFailed'); }
  };

  const off = disabled || checking, cannotCheck = off || !toolsReady;
  const small = (primary: boolean, isOff: boolean): React.CSSProperties => ({ ...(primary ? styles.gateContinue : styles.gateCancel), padding: '7px 12px', fontSize: '13px', ...(isOff ? { opacity: 0.5, cursor: 'not-allowed' } : {}) });
  const field = (label: string, key: keyof KeyValues, type: 'text' | 'password', hint?: string) => (
    <label style={styles.androidField}>
      <span style={styles.androidFieldLabel}>{label}</span>
      <input type={type} autoComplete="off" spellCheck={false} value={values[key]} disabled={off} onChange={e => change({ [key]: e.target.value })} style={styles.androidInput} />
      {hint && <span style={styles.androidHint}>{hint}</span>}
    </label>
  );

  return (
    <section aria-label={t('signingKey.title')} style={{ marginTop: 16, paddingTop: 14, borderTop: '1px solid rgba(100,116,139,0.3)', display: 'flex', flexDirection: 'column', gap: 10, fontSize: '13px', color: '#cbd5e1' }}>
      <div>
        <div style={{ fontWeight: 'bold', color: '#e2e8f0' }}>{t('signingKey.title')}</div>
        <div style={{ ...styles.androidHint, color: '#94a3b8' }}>{t('signingKey.about')}</div>
      </div>
      <div style={status.state === 'broken' ? { color: '#f87171' } : undefined}>
        {status.state === 'saved' ? t('signingKey.saved', { date: day(status.since) }) : t(`signingKey.${status.state}`)}
      </div>
      {!chosen && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button type="button" style={small(false, cannotCheck)} disabled={cannotCheck} onClick={() => choose()}>{t('signingKey.use')}</button>
          {status.state === 'saved' && <button type="button" style={small(false, off)} disabled={off} onClick={saveCopy}>{t('signingKey.saveCopy')}</button>}
        </div>
      )}
      {!toolsReady && !checkingTools && !disabled && <div style={{ color: '#94a3b8' }}>{t('signingKey.needTools')}</div>}
      {chosen && (chosen.name || (!checking && !asking)) && (
        <>
          {chosen.name && <div style={{ overflowWrap: 'anywhere' }}>{t('signingKey.file', { name: chosen.name })}{chosen.filled && <><br />{t('signingKey.filled')}</>}</div>}
          {field(t('signingKey.password'), 'storePassword', 'password')}
          {field(t('signingKey.name'), 'keyAlias', 'text', t('signingKey.nameHint'))}
          {ownPassword && field(t('signingKey.ownPassword'), 'keyPassword', 'password')}
        </>
      )}
      {chosen && !asking && !checking && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button type="button" style={small(true, cannotCheck || !values.storePassword)} disabled={cannotCheck || !values.storePassword} onClick={() => use(values, false)}>{t('signingKey.confirm')}</button>
          <button type="button" style={small(false, off)} disabled={off} onClick={() => { setMessage(null); close(); }}>{t('signingKey.cancel')}</button>
        </div>
      )}
      {asking && (
        <div role="group" aria-label={t('signingKey.replace')}>
          <p style={{ margin: '0 0 8px' }}>{t('signingKey.replaceAsk')}</p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <button type="button" style={small(true, off)} disabled={off} onClick={() => use(values, true)}>{t('signingKey.replace')}</button>
            <button type="button" style={small(false, off)} disabled={off} onClick={close}>{t('signingKey.cancel')}</button>
          </div>
        </div>
      )}
      <div role="status" style={message ? { color: message.bad ? '#f87171' : '#34d399', overflowWrap: 'anywhere' } : { display: 'contents' }}>{checking ? t('signingKey.checking') : message?.text}</div>
      {!chosen && status.earlier.map(key => (
        <div key={key.id} style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <span>{t('signingKey.earlier', { date: day(key.since) })}</span>
          <button type="button" style={small(false, cannotCheck)} disabled={cannotCheck} onClick={() => choose(key.id)}>{t('signingKey.useAgain')}</button>
        </div>
      ))}
    </section>
  );
}
