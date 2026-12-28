import React, { useEffect, useRef } from 'react';
import { getI18n } from 'react-i18next';

const RUNS_CODE = ['javascript:', 'vbscript:', 'data:'];
const TEST_PLAY_LINKS = ['http:', 'https:', 'mailto:'];

export type LinkCheck = { ok: true; url: URL; reason?: undefined } | { ok: false; url?: undefined; reason: 'runsCode' | 'testPlay' | 'invalid' };

export function checkOpenLink(raw: string, inTestPlay: boolean, base = typeof window !== 'undefined' ? window.location.href : 'about:blank'): LinkCheck {
    let url: URL;
    try { url = new URL(String(raw ?? '').trim(), base); } catch { return { ok: false, reason: 'invalid' }; }
    if (RUNS_CODE.includes(url.protocol)) return { ok: false, reason: 'runsCode' };
    if (inTestPlay && !TEST_PLAY_LINKS.includes(url.protocol)) return { ok: false, reason: 'testPlay' };
    return { ok: true, url };
}

const text = (key: string, fallback: string) => getI18n()?.t(`ui:openLink.${key}`, { defaultValue: fallback }) ?? fallback;

export const LinkPrompt: React.FC<{ url: URL; onOpen: () => void; onCancel: () => void }> = ({ url, onOpen, onCancel }) => {
    const stayRef = useRef<HTMLButtonElement>(null);
    const openRef = useRef<HTMLButtonElement>(null);
    useEffect(() => { stayRef.current?.focus(); }, []);
    const place = url.protocol === 'mailto:' ? decodeURIComponent(url.pathname) : url.host || url.protocol.replace(/:$/, '');
    const button: React.CSSProperties = { padding: '8px 16px', borderRadius: 8, border: '1px solid #64748b', fontSize: 14, cursor: 'pointer' };
    return (
        <div
            data-vn-no-advance="true" data-feedback-exclude data-vn-native-keys=""
            onPointerDown={e => { e.stopPropagation(); if (e.target === e.currentTarget) onCancel(); }}
            onClick={e => e.stopPropagation()}
            onKeyDown={e => {
                if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onCancel(); }
                else if (e.key === 'Tab') {
                    e.preventDefault();
                    (document.activeElement === stayRef.current ? openRef : stayRef).current?.focus();
                }
            }}
            style={{ position: 'absolute', inset: 0, zIndex: 10100, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.6)' }}
        >
            <div role="alertdialog" aria-modal="true" aria-labelledby="vn-link-title" aria-describedby="vn-link-address"
                style={{ width: 'min(440px, 90%)', borderRadius: 12, padding: 20, background: '#172033', border: '1px solid #cbd5e1', color: '#fff', fontFamily: 'system-ui, sans-serif', boxShadow: '0 12px 40px rgba(0,0,0,0.5)' }}>
                <h2 id="vn-link-title" style={{ margin: '0 0 8px', fontSize: 18, fontWeight: 700 }}>{text('title', 'Open this link?')}</h2>
                <p style={{ margin: '0 0 10px', fontSize: 14, color: '#cbd5e1' }}>{text('intro', 'This leaves the game and opens:')}</p>
                <div id="vn-link-address" style={{ margin: '0 0 16px', padding: 10, borderRadius: 8, background: '#0b1220', border: '1px solid #334155' }}>
                    <div style={{ fontSize: 16, fontWeight: 700, wordBreak: 'break-all' }}>{place}</div>
                    <div style={{ marginTop: 4, fontSize: 12, fontFamily: 'ui-monospace, monospace', color: '#94a3b8', wordBreak: 'break-all', userSelect: 'text' }}>{url.href}</div>
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                    <button ref={stayRef} type="button" onClick={onCancel} style={{ ...button, background: '#334155', color: '#fff' }}>{text('stay', 'Stay here')}</button>
                    <button ref={openRef} type="button" onClick={onOpen} style={{ ...button, background: '#2563eb', borderColor: '#2563eb', color: '#fff' }}>{text('open', 'Open link')}</button>
                </div>
            </div>
        </div>
    );
};
