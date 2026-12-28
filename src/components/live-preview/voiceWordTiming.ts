
const MAX_ANALYZE_BYTES = 6 * 1024 * 1024;

import { getSharedAudioContext, parseWavHeader, readWavSample } from './wavPcm';

const getCtx = getSharedAudioContext;

const HOP_MS = 10;
const BRIDGE_MS = 140;
const MIN_SEG_MS = 60;

interface Segment { start: number; end: number; }
interface ClipSpeech { segs: Segment[]; totalSpeech: number; }

function findSpeechSegments(env: Float32Array): Segment[] {
    let peak = 0;
    for (const v of env) peak = Math.max(peak, v);
    if (peak <= 0) return [];
    const thr = Math.max(peak * 0.12, 0.008);
    const segs: Segment[] = [];
    let segStart = -1;
    for (let i = 0; i <= env.length; i++) {
        const loud = i < env.length && env[i] >= thr;
        if (loud && segStart < 0) segStart = i * HOP_MS;
        if (!loud && segStart >= 0) {
            segs.push({ start: segStart, end: i * HOP_MS });
            segStart = -1;
        }
    }
    const merged: Segment[] = [];
    for (const s of segs) {
        const last = merged[merged.length - 1];
        if (last && s.start - last.end <= BRIDGE_MS) last.end = s.end;
        else merged.push({ ...s });
    }
    return merged.filter(s => s.end - s.start >= MIN_SEG_MS);
}

function wavEnvelope(buf: ArrayBuffer): Float32Array | null {
    try {
        const info = parseWavHeader(buf);
        if (!info) return null;
        const dv = new DataView(buf);
        const hopFrames = Math.max(1, Math.round((info.rate * HOP_MS) / 1000));
        const env = new Float32Array(Math.ceil(info.frames / hopFrames));
        for (let e = 0; e < env.length; e++) {
            let sum = 0;
            const from = e * hopFrames, to = Math.min(info.frames, from + hopFrames);
            for (let f = from; f < to; f++) {
                const v = readWavSample(dv, info, f);
                sum += v * v;
            }
            env[e] = Math.sqrt(sum / Math.max(1, to - from));
        }
        return env;
    } catch { return null; }
}

let decodeChain: Promise<unknown> = Promise.resolve();

const clipCache = new Map<string, Promise<ClipSpeech | null>>();

function getClipSpeech(url: string): Promise<ClipSpeech | null> {
    const hit = clipCache.get(url);
    if (hit) return hit;
    const job: Promise<ClipSpeech | null> = decodeChain
        .then(async (): Promise<ClipSpeech | null> => {
            try {
                const res = await fetch(url);
                const buf = await res.arrayBuffer();
                if (buf.byteLength > MAX_ANALYZE_BYTES) return null;

                let env = wavEnvelope(buf);

                const isRiff = buf.byteLength >= 4 && new DataView(buf).getUint32(0, false) === 0x52494646;
                if (!env && isRiff) return null;

                if (!env && /\bElectron\//.test(navigator.userAgent || '')) return null;

                if (!env) {
                    const ctx = getCtx();
                    if (!ctx) return null;
                    const audio = await ctx.decodeAudioData(buf);
                    const ch = audio.getChannelData(0);
                    const hop = Math.max(1, Math.round((audio.sampleRate * HOP_MS) / 1000));
                    env = new Float32Array(Math.ceil(ch.length / hop));
                    for (let i = 0; i < env.length; i++) {
                        let sum = 0;
                        const from = i * hop, to = Math.min(ch.length, from + hop);
                        for (let j = from; j < to; j++) sum += ch[j] * ch[j];
                        env[i] = Math.sqrt(sum / Math.max(1, to - from));
                    }
                }
                const segs = findSpeechSegments(env);
                if (!segs.length) return null;
                return { segs, totalSpeech: segs.reduce((a, s) => a + (s.end - s.start), 0) };
            } catch {
                return null;
            }
        });
    decodeChain = job.catch(() => null);
    clipCache.set(url, job);
    return job;
}

export function analyzeVoiceWordStarts(url: string, weights: number[]): Promise<number[] | null> {
    if (!url || !weights.length) return Promise.resolve(null);
    return getClipSpeech(url).then(clip => {
        if (!clip) return null;
        const { segs, totalSpeech } = clip;
        const totalWeight = weights.reduce((a, w) => a + w, 0) || 1;
        const starts: number[] = [];
        let segIdx = 0;
        let posInSeg = 0;
        for (const w of weights) {
            const seg = segs[Math.min(segIdx, segs.length - 1)];
            starts.push(seg.start + posInSeg);
            let need = (w / totalWeight) * totalSpeech;
            while (need > 0 && segIdx < segs.length) {
                const s = segs[segIdx];
                const room = (s.end - s.start) - posInSeg;
                if (need < room) { posInSeg += need; need = 0; }
                else { need -= room; segIdx++; posInSeg = 0; }
            }
        }
        return starts;
    });
}
