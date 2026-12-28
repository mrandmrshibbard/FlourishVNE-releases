import React, { useContext, useEffect, useMemo, useRef, useState } from 'react';
import { projectUsesTextStacks } from '../dialogue-effects/model';
import type { VNProject } from '../../types/project';
import { ParticleContext, useParticleForeground } from '../particles/ParticleSurface';
import { ParticleEmitter } from '../particles/simulation';
import { drawParticles } from '../particles/draw';
import { ClickGesture, TrailSampler, clamp, feedbackConfig, feedbackEnabled, feedbackSounds, pointConfig, type FeedbackPreferences, type Point } from './model';
import { excludedFeedbackTarget, feedbackPolicyOf, feedbackReceivers, feedbackRoot, type FeedbackReceiver } from './activation';
import { FeedbackAudio } from './sound';
import { feedbackLabels } from './labels';

export function PointerFeedbackSurface({ project, settings, onSettings, resolveAudio, active, menu, owner, language = 'en', sample = false, settingsTop }: {
    key?: number | string; project: VNProject; settings: FeedbackPreferences & { sfxVolume: number }; onSettings?: (patch: FeedbackPreferences) => void;
    resolveAudio: (id: string) => string | null; active: boolean; menu: boolean; owner: string; language?: string; sample?: boolean;
    settingsTop?: number;
}) {
    const env = useContext(ParticleContext) as import('../particles/ParticleSurface').Environment | null, canvas = useRef<HTMLCanvasElement>(null), foreground = useParticleForeground();
    const [open, setOpen] = useState(false), [osReduced, setOsReduced] = useState(() => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false);
    const feedback = project.ui.pointerFeedback, enabled = feedbackEnabled(feedback);
    const textMotion = useMemo(() => projectUsesTextStacks(project), [project.characters, project.scenes, project.commonEvents]);
    const latest = useRef({ settings, active, menu, foreground, feedback, osReduced,resolveAudio,audio:project.audio }); latest.current = { settings, active, menu, foreground, feedback, osReduced,resolveAudio,audio:project.audio };
    const labels = feedbackLabels[language] ?? feedbackLabels[language.split('-')[0]] ?? feedbackLabels.en;
    useEffect(() => { const query = window.matchMedia?.('(prefers-reduced-motion: reduce)'); const update = () => setOsReduced(!!query?.matches); query?.addEventListener('change', update); return () => query?.removeEventListener('change', update); }, []);
    const canvasSlots=1+Object.values(env?.effects??{}).filter(e=>e.config.behaviorVersion==='particles-v1').length;
    const signature = JSON.stringify([feedback, project.particleEffects,['trail','burst'].map(key=>{const c=feedbackConfig(project.particleEffects,feedback?.[key]);return c?.shape==='custom'?env?.resolve(c.customImageId??null,'image'):null;})]);
    useEffect(() => {
        const el = canvas.current, root = feedbackRoot(el), ctx = el?.getContext('2d');
        if (!enabled || !env || !el || !root || !ctx || !feedback) return;
        root.setAttribute('data-feedback-surface', '');
        const size = { x: env.resolution.width, y: env.resolution.height }, sampler = new TrailSampler(), gesture = new ClickGesture(), audio = new FeedbackAudio();
        const configs = { trail: feedbackConfig(project.particleEffects, feedback.trail), burst: feedbackConfig(project.particleEffects, feedback.burst) };
        const emitters = { trail: new ParticleEmitter(env.budget), burst: new ParticleEmitter(env.budget) };
        const urls = Object.fromEntries(Object.entries(configs).map(([key, config]) => [key, config?.shape === 'custom' ? env.resolve(config.customImageId ?? null, 'image') ?? '' : '']));
        const release = [...new Set(Object.values(urls).filter(Boolean))].map(url => env.cache.acquire(url));
        let frame = 0, last = performance.now(), alive = true, accepted = 0;
        const available = () => { const v = latest.current; return v.active && v.foreground && (!v.menu || v.feedback?.menus === true); };
        const motion = () => { const v = latest.current; return v.settings.particleMotion === 'off' ? 0 : v.settings.particleMotion === 'reduced' || (!v.settings.particleMotion || v.settings.particleMotion === 'system') && v.osReduced ? .2 : 1; };
        const point = (x: number, y: number): Point | null => { const r = root.getBoundingClientRect(); return r.width && r.height && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom ? { x: (x - r.left) / r.width * size.x, y: (y - r.top) / r.height * size.y } : null; };
        const draw = (now: number) => {
            frame = 0; const dt = Math.min(.1, Math.max(0, (now - last) / 1000)); last = now;
            ctx.clearRect(0, 0, size.x, size.y); let count = 0;
            for (const key of ['trail', 'burst'] as const) { const config = configs[key]; if (!config) continue;
                if (!motion()) emitters[key].dispose();
                else if (available()) emitters[key].step(dt, config, size.x, size.y);
                drawParticles(ctx, emitters[key], config, env.cache, urls[key]); count += emitters[key].particles.length;
            }
            el.dataset.feedbackParticles = String(count);
            if (count && available()) frame = requestAnimationFrame(draw);
        };
        const wake = () => { if (!frame && alive) { last = performance.now(); frame = requestAnimationFrame(draw); } };
        const resize = () => { const r = root.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2, 4096 / Math.max(1, r.width), 4096 / Math.max(1, r.height), Math.sqrt(Math.min(2 * 1024 * 1024,8 * 1024 * 1024 / (1+Object.values(env.effects).filter(e=>e.config.behaviorVersion==='particles-v1').length)) / Math.max(1, r.width * r.height))); el.width = Math.max(1, Math.floor(r.width * dpr)); el.height = Math.max(1, Math.floor(r.height * dpr)); ctx.setTransform(el.width / size.x, 0, 0, el.height / size.y, 0, 0); sampler.reset(); wake(); };
        const observer = new ResizeObserver(resize); observer.observe(root); resize();
        const imageWake = env.cache.subscribe(wake);
        const emit = (key: 'trail' | 'burst', at: Point, count: number) => { const config = configs[key], use = feedback[key]; if (!alive || !config || !use || !available() || !motion()) return;
            const url = urls[key]; if (config.shape === 'custom' && !env.cache.get(url) && (env.cache.entries.get(url)?.status === 'loading' || config.missingImage !== 'circle')) return;
            emitters[key].emit(count, pointConfig(config, at, size, use), size.x, size.y); wake();
        };
        const acceptedEvents = new WeakSet<Event>(), excludedEvents = new WeakSet<Event>();
        type Click = { at: Point | null; press?: object; live: boolean; shown: boolean };
        const clicks = new WeakMap<Event, Click>(), answered = new WeakSet<object>();
        const look = (event: MouseEvent): Click => {
            const v = latest.current, live = v.active && v.foreground, shown = available();
            if (event.detail !== 0) return { at: gesture.valid(false) ? point(event.clientX, event.clientY) : null, press: gesture.down, live, shown };
            const target = event.target instanceof Element ? event.target.closest('button,a,input,select,[tabindex],[role="button"],[data-vn-focusable],[data-vn-interactive],[data-room-interactive]') : null;
            const press = gesture.valid(false) ? gesture.down : undefined;
            if (!target || !root.contains(target)) return { at: null, press, live, shown };
            const r = target.getBoundingClientRect(); return { at: point(r.left + r.width / 2, r.top + r.height / 2), press, live, shown };
        };
        const receiver: FeedbackReceiver = { muted: () => latest.current.settings.clickFeedbackSound === false, accept(event: MouseEvent, policy: import('./model').ClickFeedbackPolicy) {
            const seen = clicks.get(event);
            if (acceptedEvents.has(event) || excludedEvents.has(event) || event.type !== 'click' || event.button !== 0 || !seen && excludedFeedbackTarget(event.target)) return true;
            const { at, press, live, shown } = seen ?? look(event);
            if (press && answered.has(press)) return true;
            acceptedEvents.add(event);
            if (!live || !at) return latest.current.settings.clickFeedbackSound === false;
            if (press) { answered.add(press); gesture.consume(); } el.dataset.feedbackActivations = String(++accepted);
            if (shown && policy.useGlobalClickFeedback !== false && feedback.burst) emit('burst', at, Math.ceil(clamp(feedback.burst.count, 0, 256, 12) * motion()));
            if (latest.current.settings.clickFeedbackSound !== false) audio.play(feedbackSounds(shown ? feedback.clickSoundId : undefined, policy).flatMap(id => { const url = latest.current.resolveAudio(id); return url ? [{ url, adjust: latest.current.audio[id]?.audioAdjust }] : []; }), latest.current.settings.sfxVolume, performance.now());
            return true;
        } };
        feedbackReceivers.set(root, receiver);
        const sounds = new Set<string>(feedback.clickSoundId ? [feedback.clickSoundId] : []);
        Object.values(project.uiScreens ?? {}).forEach(screen => Object.values(screen.elements).forEach(element => { if (element.clickSoundId) sounds.add(element.clickSoundId); }));
        for (const id of sounds) { const url = resolveAudio(id); if (url) audio.prepare(url, project.audio[id]?.audioAdjust); }
        const down = (e: PointerEvent) => gesture.start(e.pointerId, e.clientX, e.clientY, e.isPrimary, e.button, e.pointerType === 'touch');
        const move = (e: PointerEvent) => { gesture.move(e.pointerId, e.clientX, e.clientY); const at = point(e.clientX, e.clientY);
            if (!e.isPrimary || e.pointerType === 'touch' || !at || excludedFeedbackTarget(e.target) || !available() || motion() !== 1) { sampler.reset(); return; }
            if (feedback.trail) sampler.move(at, e.timeStamp, feedback.trail).forEach(p => emit('trail', p, 1));
        };
        const up = (e: PointerEvent) => { gesture.move(e.pointerId, e.clientX, e.clientY); gesture.release(e.pointerId); };
        const cancel = () => { gesture.cancel(); sampler.reset(); };
        const lostCapture = (e: PointerEvent) => { if (gesture.down?.id === e.pointerId && !gesture.down.released) cancel(); };
        const leave = () => sampler.reset();
        const click = (e: MouseEvent) => {
            if (excludedFeedbackTarget(e.target)) { excludedEvents.add(e); receiver.pending = undefined; return; }
            receiver.pending = e; clicks.set(e, look(e));
            const target = e.target instanceof Element ? e.target : null, policy = feedbackPolicyOf(target), isButton = !!target?.closest('button,a[href],[role="button"]');
            const isPlace = !isButton && feedback.scope === 'area' && e.detail !== 0 && !target?.closest('input,select,textarea,[data-feedback-control],[data-vn-no-advance],[data-room-interactive]');
            setTimeout(() => {
                const wanted = receiver.wanted === e;
                if (receiver.pending === e) receiver.pending = undefined;
                if (wanted) receiver.wanted = undefined;
                if (wanted || isButton && !e.defaultPrevented) receiver.accept(e, policy);
                else if (isPlace && !e.defaultPrevented) receiver.accept(e, {});
            }, 0);
        };
        root.addEventListener('pointerdown', down, true); root.addEventListener('pointermove', move, true); root.addEventListener('pointerup', up, true); root.addEventListener('click', click, true);
        root.addEventListener('pointerleave', leave); root.addEventListener('pointercancel', cancel, true); root.addEventListener('lostpointercapture', lostCapture, true); root.addEventListener('scroll', cancel, true); root.addEventListener('wheel', cancel, true);
        window.addEventListener('blur', cancel); document.addEventListener('visibilitychange', cancel);
        const resume = () => { cancel(); if (latest.current.menu && latest.current.feedback?.menus !== true) Object.values(emitters).forEach(emitter => emitter.dispose()); wake(); if (!latest.current.foreground || latest.current.settings.clickFeedbackSound === false || latest.current.settings.sfxVolume <= 0) audio.dispose(); };
        root.addEventListener('feedback-resume', resume);
        return () => { alive = false; cancelAnimationFrame(frame); observer.disconnect(); imageWake(); release.forEach(fn => fn()); Object.values(emitters).forEach(emitter => emitter.dispose()); audio.finish(); feedbackReceivers.delete(root); root.removeAttribute('data-feedback-surface');
            root.removeEventListener('pointerdown', down, true); root.removeEventListener('pointermove', move, true); root.removeEventListener('pointerup', up, true); root.removeEventListener('click', click, true); root.removeEventListener('pointerleave', leave); root.removeEventListener('pointercancel', cancel, true); root.removeEventListener('lostpointercapture', lostCapture, true); root.removeEventListener('scroll', cancel, true); root.removeEventListener('wheel', cancel, true); window.removeEventListener('blur', cancel); document.removeEventListener('visibilitychange', cancel); root.removeEventListener('feedback-resume', resume);
        };
    }, [enabled, signature, env?.cache, env?.budget, env?.resolution.width, env?.resolution.height,canvasSlots]);
    useEffect(() => { feedbackRoot(canvas.current)?.dispatchEvent(new Event('feedback-resume')); }, [active, menu, foreground, owner, settings.particleMotion, settings.clickFeedbackSound, settings.sfxVolume, osReduced]);
    if (!env || !enabled && !textMotion && !Object.keys(project.particleEffects??{}).length && !Object.values(env.effects).some(e=>e.config.behaviorVersion==='particles-v1')) return null;
    return <>{enabled&&<canvas ref={canvas} data-pointer-feedback aria-hidden="true" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', visibility:active||sample?'visible':'hidden', zIndex: feedback?.placement === 'below' ? 1 : 10010 }} />}
        {!sample && onSettings && <div data-feedback-exclude data-vn-no-advance data-vn-native-keys={open?'':undefined} onKeyDown={e=>{if(open&&e.key==='Escape'){e.stopPropagation();setOpen(false);e.currentTarget.querySelector('button')?.focus();}}} style={{ position: 'absolute', display:active?undefined:'none', left: 12, top: settingsTop ?? 12, zIndex: 10040, color: '#fff', background: '#172033ed', border: '1px solid #cbd5e1', borderRadius: 8, padding: 6, maxWidth: 'min(350px,85%)', fontSize: 14 }}>
            <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} style={{ padding: 6 }}>{labels.preferences}</button>
            {open && <div onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); } }}>
                {textMotion && <p style={{ margin: '4px 0 8px' }}>{labels.textMotion}</p>}
                <label style={{ display: 'block' }}>{labels.motion}<select value={settings.particleMotion ?? 'system'} onChange={e => onSettings({ particleMotion: e.target.value as FeedbackPreferences['particleMotion'] })} style={{ display: 'block', color: '#fff', background: '#334155', padding: 6, width: '100%' }}>{['system', 'full', 'reduced', 'off'].map(value => <option key={value} value={value}>{labels[value]}</option>)}</select></label>
                {(!textMotion || enabled) && <label style={{ display: 'block', padding: '8px 0' }}><input type="checkbox" checked={settings.clickFeedbackSound !== false} onChange={e => onSettings({ clickFeedbackSound: e.target.checked })} /> {labels.sounds}</label>}
                <button type="button" onClick={() => setOpen(false)} style={{ padding: 6 }}>{labels.close}</button>
            </div>}
        </div>}
    </>;
}
