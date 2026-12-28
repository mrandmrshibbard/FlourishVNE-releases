import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FLOURISH_ITCH_URL } from '../../utils/flourishLinks';

export type ShareCtaPlace = 'hub' | 'editor';
const OFF_KEY = 'flourish:shareCta:off';
const shownKey = (place: ShareCtaPlace) => `flourish:shareCta:shown:${place}`;
export const EDITOR_DELAY_MS = 5 * 60 * 1000;
export const EDITOR_SHOW_MS = 15 * 1000;

export function shareCtaDue(place: ShareCtaPlace): boolean {
    try {
        if (localStorage.getItem(OFF_KEY) === '1') return false;
        return sessionStorage.getItem(shownKey(place)) !== '1';
    } catch { return false; }
}
export function markShareCtaShown(place: ShareCtaPlace) { try { sessionStorage.setItem(shownKey(place), '1'); } catch {  } }
export function turnShareCtaOff() { try { localStorage.setItem(OFF_KEY, '1'); } catch {  } }

const openShare = () => { window.open(FLOURISH_ITCH_URL, '_blank', 'noopener,noreferrer'); };

const CSS = `
.flourish-share-card{position:fixed;left:16px;bottom:16px;z-index:40;width:min(340px,calc(100vw - 32px));border-radius:14px;
  color:var(--text-primary,#fff);background:var(--bg-secondary,#1b1530);box-shadow:0 12px 40px rgba(0,0,0,.45);
  animation:flourish-share-in .45s cubic-bezier(.2,.8,.2,1) both}
.flourish-share-card.is-leaving{animation:flourish-share-out .5s ease both}
.flourish-share-plain{border:1px solid var(--border-subtle,rgba(255,255,255,.12))}
.flourish-share-rainbow{padding:2px;background:linear-gradient(115deg,#ff5f9e,#ffb86b,#fff07a,#6bffb8,#6bd4ff,#a98bff,#ff5f9e);
  background-size:300% 300%;animation:flourish-share-in .45s cubic-bezier(.2,.8,.2,1) both,flourish-share-shift 6s linear infinite}
.flourish-share-rainbow::before{content:"";position:absolute;inset:-6px;z-index:-1;border-radius:18px;background:inherit;filter:blur(14px);opacity:.55}
.flourish-share-rainbow > .flourish-share-inner{border-radius:12px;background:var(--bg-secondary,#1b1530)}
.flourish-share-inner{padding:14px 16px 12px}
.flourish-share-title{font-weight:700;font-size:15px;margin:0 22px 4px 0}
.flourish-share-rainbow .flourish-share-title{background:linear-gradient(90deg,#ff7eb3,#ffd36b,#7effc4,#7ed4ff,#b98bff,#ff7eb3);background-size:200% auto;
  -webkit-background-clip:text;background-clip:text;color:transparent;animation:flourish-share-shift 6s linear infinite}
.flourish-share-body{font-size:13px;margin:0 0 4px;color:var(--text-secondary,#d8d2e8)}
.flourish-share-how{font-size:11px;margin:0 0 10px;color:var(--text-muted,#a59fb8)}
.flourish-share-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.flourish-share-go{padding:6px 12px;border-radius:8px;font-weight:600;font-size:13px;color:#fff;background:linear-gradient(90deg,#ff5f9e,#a98bff)}
.flourish-share-later{padding:6px 10px;border-radius:8px;font-size:13px;border:1px solid var(--border-subtle,rgba(255,255,255,.18))}
.flourish-share-never{margin-left:auto;font-size:11px;text-decoration:underline;color:var(--text-muted,#a59fb8)}
.flourish-share-x{position:absolute;top:8px;right:10px;font-size:16px;line-height:1;color:var(--text-muted,#a59fb8)}
.flourish-share-go:hover{filter:brightness(1.1)}.flourish-share-later:hover,.flourish-share-x:hover,.flourish-share-never:hover{color:var(--text-primary,#fff)}
@keyframes flourish-share-in{from{opacity:0;transform:translateY(16px) scale(.98)}to{opacity:1;transform:none}}
@keyframes flourish-share-out{to{opacity:0;transform:translateY(12px)}}
@keyframes flourish-share-shift{0%{background-position:0% 50%}100%{background-position:300% 50%}}
@media (prefers-reduced-motion: reduce){.flourish-share-card,.flourish-share-rainbow,.flourish-share-rainbow .flourish-share-title{animation:none}}
`;

function Card({ place, onClose }: { place: ShareCtaPlace; onClose: () => void }) {
    const { t } = useTranslation('hub');
    const rainbow = place === 'editor';
    const content = <>
        <button type="button" className="flourish-share-x" aria-label={t('shareCta.close', 'Close')} onClick={onClose}>×</button>
        <p className="flourish-share-title">{t('shareCta.title', 'Share your Flourish games!')}</p>
        <p className="flourish-share-body">{t('shareCta.body', 'Share your games with us and be featured on our page.')}</p>
        <p className="flourish-share-how">{t('shareCta.how', 'On itch.io: Edit game → Metadata → Engines & tools → Flourish.')}</p>
        <div className="flourish-share-row">
            <button type="button" className="flourish-share-go" data-testid="share-cta-go" onClick={() => { openShare(); onClose(); }}>{t('shareCta.go', 'Share my game')}</button>
            <button type="button" className="flourish-share-later" onClick={onClose}>{t('shareCta.later', 'Not now')}</button>
            <button type="button" className="flourish-share-never" data-testid="share-cta-never" onClick={() => { turnShareCtaOff(); onClose(); }}>{t('shareCta.never', 'Don’t show again')}</button>
        </div>
    </>;
    return rainbow
        ? <div className="flourish-share-inner">{content}</div>
        : <div className="flourish-share-inner" style={{ position: 'relative' }}>{content}</div>;
}

export function ShareHubCard({ enabled = true }: { enabled?: boolean }) {
    const { t } = useTranslation('hub');
    const [open, setOpen] = useState(false);
    useEffect(() => {
        if (!enabled || !shareCtaDue('hub')) return;
        const id = window.setTimeout(() => { if (shareCtaDue('hub')) { markShareCtaShown('hub'); setOpen(true); } }, 1500);
        return () => window.clearTimeout(id);
    }, [enabled]);
    if (!open) return null;
    return <div className="flourish-share-card flourish-share-plain" role="complementary" aria-label={t('shareCta.title', 'Share your Flourish games!')} data-testid="share-cta-hub">
        <style>{CSS}</style>
        <Card place="hub" onClose={() => setOpen(false)} />
    </div>;
}

export function ShareEditorToast({ delayMs = EDITOR_DELAY_MS, showMs = EDITOR_SHOW_MS }: { delayMs?: number; showMs?: number }) {
    const [state, setState] = useState<'waiting' | 'open' | 'leaving' | 'done'>('waiting');
    const held = useRef(false);
    useEffect(() => {
        if (!shareCtaDue('editor')) { setState('done'); return; }
        let id = window.setTimeout(function tryShow() {
            if (!shareCtaDue('editor')) { setState('done'); return; }
            if (document.body.hasAttribute('data-test-play')) { id = window.setTimeout(tryShow, 10_000); return; }
            markShareCtaShown('editor'); setState('open');
        }, delayMs);
        return () => window.clearTimeout(id);
    }, [delayMs]);
    useEffect(() => {
        if (state !== 'open') return;
        let left = showMs, last = Date.now();
        const id = window.setInterval(() => {
            const now = Date.now(); if (!held.current) left -= now - last; last = now;
            if (left <= 0) { window.clearInterval(id); setState('leaving'); }
        }, 250);
        return () => window.clearInterval(id);
    }, [state, showMs]);
    useEffect(() => {
        if (state !== 'leaving') return;
        const id = window.setTimeout(() => setState('done'), 500);
        return () => window.clearTimeout(id);
    }, [state]);
    if (state !== 'open' && state !== 'leaving') return null;
    return <div className={`flourish-share-card flourish-share-rainbow${state === 'leaving' ? ' is-leaving' : ''}`} role="status" aria-live="polite" data-testid="share-cta-editor"
        onMouseEnter={() => { held.current = true; }} onMouseLeave={() => { held.current = false; }}
        onFocus={() => { held.current = true; }} onBlur={() => { held.current = false; }}>
        <style>{CSS}</style>
        <Card place="editor" onClose={() => setState('leaving')} />
    </div>;
}
