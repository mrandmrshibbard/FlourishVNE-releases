import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { VNProject, VNCompanyLogo } from '../types/project';
import { resolveCompanyLogoMedia, logoTransitionFrames } from '../utils/companyLogo';
import TrimmedVideo from './ui/TrimmedVideo';
import { companyLogoText } from './live-preview/runtime/companyLogoText';
import { useAnyPadButton } from '../features/gamepad/useAnyPadButton';

const CompanyLogoPlayer: React.FC<{
    project: VNProject; logo: VNCompanyLogo; onComplete: () => void; language?: string;
}> = ({ project, logo, onComplete, language }) => {
    const gameLanguage = language || project.localization?.sourceLanguage || 'en';
    const labels = companyLogoText(gameLanguage);
    const media = resolveCompanyLogoMedia(project, logo);
    const [phase, setPhase] = useState<'loading' | 'enter' | 'hold' | 'exit'>('loading');
    const [error, setError] = useState(!media.url);
    const [needsPlay, setNeedsPlay] = useState(false);
    const [ended, setEnded] = useState(false);
    const [attempt, setAttempt] = useState(0);
    const frame = useRef<HTMLDivElement>(null);
    const video = useRef<HTMLVideoElement>(null);
    const finished = useRef(false);
    const completeRef = useRef(onComplete); completeRef.current = onComplete;
    const finish = useCallback(() => setPhase(p => p === 'exit' ? p : 'exit'), []);
    const ready = () => setPhase(p => p === 'loading' ? 'enter' : p);
    const play = useCallback(() => {
        const el = video.current;
        if (!el) return;
        el.volume = logo.volume ?? 1;
        el.play().then(() => setNeedsPlay(false)).catch(() => setNeedsPlay(true));
    }, [logo.volume]);

    useEffect(() => {
        if (phase !== 'loading' || error) return;
        const id = setTimeout(() => setError(true), 15000);
        return () => clearTimeout(id);
    }, [phase, error, attempt]);
    useEffect(() => {
        if (phase !== 'enter' && phase !== 'exit') return;
        const exiting = phase === 'exit';
        const kind = (exiting ? logo.transitionOut : logo.transitionIn) ?? 'fade';
        const seconds = (exiting ? logo.transitionOutDuration : logo.transitionInDuration) ?? .5;
        const duration = kind === 'none' ? 0 : Math.max(0, seconds * 1000);
        const animation = frame.current?.animate?.(logoTransitionFrames(kind, exiting), { duration, easing: logo.easing ?? 'ease-in-out', fill: 'both' });
        const timer = setTimeout(() => {
            if (exiting) { if (!finished.current) { finished.current = true; completeRef.current(); } }
            else setPhase('hold');
        }, duration);
        return () => { clearTimeout(timer); animation?.cancel(); };
    }, [phase, logo.transitionIn, logo.transitionOut, logo.transitionInDuration, logo.transitionOutDuration, logo.easing]);
    useEffect(() => {
        if (phase !== 'hold' || logo.advance === 'click' || error) return;
        if (media.video) { if (ended) finish(); return; }
        const timer = setTimeout(finish, Math.max(0, (logo.duration ?? 3) * 1000));
        return () => clearTimeout(timer);
    }, [phase, logo.advance, logo.duration, media.video, ended, error, finish]);
    useEffect(() => { if (phase === 'enter' && media.video) play(); }, [phase, media.video, play]);
    useEffect(() => {
        const node = video.current;
        return () => { node?.pause(); };
    }, [attempt]);

    const canContinue = logo.skippable !== false || (logo.advance === 'click' && phase === 'hold' && (!media.video || ended));
    const goOn = () => {
        if (phase === 'exit') return;
        if (error || canContinue) { finish(); return; }
        const el = video.current;
        if (needsPlay && el) el.play().catch(() => { el.muted = true; return el.play(); }).then(() => setNeedsPlay(false)).catch(() => {});
    };
    const goOnRef = useRef(goOn); goOnRef.current = goOn;
    useAnyPadButton(true, () => goOnRef.current());
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if ((e.key !== ' ' && e.key !== 'Enter') || e.repeat || (e.target instanceof Element && e.target.closest('button,input,textarea,select,a'))) return;
            e.preventDefault(); goOnRef.current();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, []);
    const continueText = logo.continueText || labels.continue;
    const showContinueButton = logo.showContinueButton !== false;
    const mediaStyle: React.CSSProperties = { position: 'absolute', left: `${logo.x ?? 0}%`, top: `${logo.y ?? 0}%`, width: `${logo.width ?? 100}%`, height: `${logo.height ?? 100}%`, objectFit: logo.fit ?? 'contain', opacity: logo.opacity ?? 1, transform: `rotate(${logo.rotation ?? 0}deg)` };
    const buttonStyle: React.CSSProperties = { padding: '10px 18px', border: '1px solid #aaa', borderRadius: 6, background: '#181818', color: '#fff', cursor: 'pointer', font: '16px system-ui' };
    const ratio = (project.gameResolution?.width || 1920) / (project.gameResolution?.height || 1080);
    return <div data-vn-company-logo lang={gameLanguage} style={{ width: '100%', height: '100%', background: '#000', display: 'grid', placeItems: 'center', overflow: 'hidden', containerType: 'size' }}>
        <div style={{ position: 'relative', width: `min(100cqw, calc(100cqh * ${ratio}))`, height: `min(100cqh, calc(100cqw / ${ratio}))`, overflow: 'hidden' }}>
            <div ref={frame} style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, background: logo.backgroundColor ?? '#000', visibility: phase === 'loading' ? 'hidden' : 'visible' }}>
                {media.url && (media.video ? <TrimmedVideo key={attempt} ref={video} src={media.url} playsInline muted={logo.muted ?? true}
                    trimStart={media.trim.start} trimEnd={media.trim.end} onLoadedData={ready} onError={() => setError(true)}
                    onSegmentEnd={() => setEnded(true)} onEnded={() => setEnded(true)} style={mediaStyle} />
                    : <img key={attempt} src={media.url} alt={labels.alt} onLoad={ready} onError={() => setError(true)} style={mediaStyle} />)}
            </div>
            {!showContinueButton && canContinue && !error && phase !== 'exit' && <button
                type="button" data-vn-logo-advance aria-label={continueText} onClick={finish}
                style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, width: '100%', height: '100%', background: 'transparent', border: 0, padding: 0, cursor: 'default', outlineOffset: -4 }} />}
            {(error || needsPlay || (showContinueButton && canContinue)) && phase !== 'exit' && <div style={{ position: 'absolute', bottom: '4%', left: 0, right: 0, display: 'flex', justifyContent: 'center', gap: 10, alignItems: 'center', flexWrap: 'wrap', color: '#fff', font: '16px system-ui' }}>
                {error && <><span role="alert">{labels.error}</span><button style={buttonStyle} onClick={() => { setError(!media.url); setPhase('loading'); setEnded(false); setNeedsPlay(false); setAttempt(a => a + 1); }}>{labels.retry}</button></>}
                {needsPlay && !error && <button style={buttonStyle} onClick={play}>{labels.play}</button>}
                {((showContinueButton && canContinue) || error) && <button style={buttonStyle} onClick={finish}>{continueText}</button>}
            </div>}
        </div>
    </div>;
}

export default CompanyLogoPlayer;
