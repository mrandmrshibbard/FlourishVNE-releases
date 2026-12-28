import { VNTypingBlip } from '../../features/character/types';
import { getSharedAudioContext, decodeWavPcm, isRiffWave } from './wavPcm';
import { peekReversedUrl, getReversedUrl } from './reversedAudio';
import { clampSpeed } from '../../utils/audioAdjust';
import { textCharacters } from '../../features/dialogue-effects/model';

export interface BlipPlayOpts { volume?: number; pitchWobble?: number; speed?: number; reverse?: boolean; }

const MAX_BLIP_BYTES = 1 * 1024 * 1024;

type BlipMedium = AudioBuffer | 'element' | null;

const bufferCache = new Map<string, BlipMedium>();
const pending = new Map<string, Promise<BlipMedium>>();
let builtinBeep: AudioBuffer | null = null;
let builtinBeepRev: AudioBuffer | null = null;

const cacheKey = (url: string, reverse?: boolean): string => (reverse ? url + '|rev' : url);

const ELEMENT_POOL_SIZE = 3;
const elementPools = new Map<string, { els: HTMLAudioElement[]; next: number }>();

const playElementBlip = (url: string, opts?: BlipPlayOpts): void => {
    try {
        let pool = elementPools.get(url);
        if (!pool) { pool = { els: [], next: 0 }; elementPools.set(url, pool); }
        let el = pool.els.find(e => e.paused || e.ended);
        if (!el) {
            if (pool.els.length < ELEMENT_POOL_SIZE) {
                el = new Audio(url);
                if ('mozPreservesPitch' in el) (el as any).mozPreservesPitch = false;
                if ('webkitPreservesPitch' in el) (el as any).webkitPreservesPitch = false;
                if ('preservesPitch' in el) (el as any).preservesPitch = false;
                pool.els.push(el);
            } else {
                el = pool.els[pool.next % pool.els.length];
                pool.next++;
            }
        }
        el.volume = Math.max(0, Math.min(1, opts?.volume ?? 1));
        const wobble = Math.max(0, Math.min(0.5, opts?.pitchWobble ?? 0));
        const speed = opts?.speed !== undefined ? clampSpeed(opts.speed) : 1;
        el.playbackRate = speed * (wobble > 0 ? 1 + (Math.random() * 2 - 1) * wobble : 1);
        try { el.currentTime = 0; } catch {  }
        el.play().catch(() => {  });
    } catch {  }
};

const getBuiltinBeep = (ctx: AudioContext, reverse?: boolean): AudioBuffer | null => {
    try {
        if (reverse && builtinBeepRev) return builtinBeepRev;
        if (!reverse && builtinBeep) return builtinBeep;
        const rate = ctx.sampleRate;
        const dur = 0.06;
        const buf = ctx.createBuffer(1, Math.floor(rate * dur), rate);
        const data = buf.getChannelData(0);
        const freq = 640;
        for (let i = 0; i < data.length; i++) {
            const t = i / rate;
            const square = Math.sign(Math.sin(2 * Math.PI * freq * t));
            const decay = Math.exp(-t * 42);
            data[i] = square * decay * 0.28;
        }
        if (reverse) { data.reverse(); builtinBeepRev = buf; }
        else builtinBeep = buf;
        return buf;
    } catch { return null; }
};

const decodeUrl = async (url: string, reverse?: boolean): Promise<BlipMedium> => {
    try {
        const res = await fetch(url);
        if (!res.ok) return null;
        const bytes = await res.arrayBuffer();
        if (bytes.byteLength > MAX_BLIP_BYTES) return null;
        const wav = decodeWavPcm(bytes);
        if (wav) {
            const ctx = getSharedAudioContext();
            if (!ctx) return null;
            if (reverse) wav.samples.reverse();
            const buf = ctx.createBuffer(1, wav.samples.length, wav.sampleRate);
            buf.getChannelData(0).set(wav.samples);
            return buf;
        }
        if (isRiffWave(bytes)) return null;
        if (reverse) {
            const rev = await getReversedUrl(url);
            if (rev) elementUrlOverride.set(cacheKey(url, true), rev);
        }
        return 'element';
    } catch { return null; }
};

const elementUrlOverride = new Map<string, string>();

export const prepareBlipBuffer = (url: string | null, reverse?: boolean): Promise<BlipMedium> | void => {
    if (url === null) { const ctx = getSharedAudioContext(); if (ctx) getBuiltinBeep(ctx, reverse); return; }
    const key = cacheKey(url, reverse);
    if (bufferCache.has(key)) return Promise.resolve(bufferCache.get(key)!);
    if (pending.has(key)) return pending.get(key)!;
    const p = decodeUrl(url, reverse).then(buf => { bufferCache.set(key, buf); pending.delete(key); return buf; });
    pending.set(key, p);
    return p;
};

export const playBlip = (url: string | null, opts?: BlipPlayOpts): void => {
    try {
        const key = url !== null ? cacheKey(url, opts?.reverse) : null;
        if (url !== null && key !== null && bufferCache.get(key) === 'element') {
            playElementBlip(elementUrlOverride.get(key) ?? url, opts);
            return;
        }
        const ctx = getSharedAudioContext();
        if (!ctx) return;
        const cached = url === null ? getBuiltinBeep(ctx, opts?.reverse) : bufferCache.get(key!);
        if (!cached || cached === 'element') { if (url !== null) prepareBlipBuffer(url, opts?.reverse); return; }
        const buf = cached;
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const wobble = Math.max(0, Math.min(0.5, opts?.pitchWobble ?? 0));
        const speed = opts?.speed !== undefined ? clampSpeed(opts.speed) : 1;
        const rate = speed * (wobble > 0 ? 1 + (Math.random() * 2 - 1) * wobble : 1);
        if (rate !== 1) src.playbackRate.value = rate;
        const gain = ctx.createGain();
        gain.gain.value = Math.max(0, Math.min(1, opts?.volume ?? 1));
        src.connect(gain);
        gain.connect(ctx.destination);
        src.start();
    } catch {  }
};

export const blipIndicesFor = (cleanText: string, cfg: VNTypingBlip): Set<number> => {
    const out = new Set<number>();
    const mode = cfg.mode ?? 'letter';
    const skipPunct = cfg.skipPunctuation !== false;
    const everyN = Math.max(1, Math.round(cfg.everyN ?? (mode === 'letter' ? 2 : 1)));
    const eligible = (ch: string): boolean =>
        skipPunct ? /[\p{L}\p{N}]/u.test(ch) : !/\s/.test(ch);
    if (mode === 'word') {
        let inWord = false;
        for (const c of textCharacters(cleanText)) {
            const isSpace = /\s/.test(c.text);
            if (!isSpace && !inWord && eligible(c.text)) out.add(c.start);
            inWord = !isSpace;
        }
        return out;
    }
    let count = 0;
    for (const c of textCharacters(cleanText)) {
        if (!eligible(c.text)) continue;
        if (count % everyN === 0) out.add(c.start);
        count++;
    }
    return out;
};
