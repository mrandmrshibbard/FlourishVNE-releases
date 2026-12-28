import { decodeWavPcmChannels, getSharedAudioContext, isRiffWave, isElectronRenderer } from './wavPcm';

export const MAX_REVERSE_BYTES = 4 * 1024 * 1024;

const cache = new Map<string, string | null>();
const pending = new Map<string, Promise<string | null>>();
let chain: Promise<unknown> = Promise.resolve();

export const peekReversedUrl = (src: string): string | null | undefined => cache.get(src);

export const getReversedUrl = (src: string): Promise<string | null> => {
    if (cache.has(src)) return Promise.resolve(cache.get(src)!);
    const inFlight = pending.get(src);
    if (inFlight) return inFlight;
    const job = chain
        .then(() => buildReversed(src))
        .catch(() => null)
        .then((url) => { cache.set(src, url); pending.delete(src); return url; });
    chain = job.catch(() => {  });
    pending.set(src, job);
    return job;
};

export const __clearReversedCacheForTest = (): void => {
    for (const url of cache.values()) { if (url) try { URL.revokeObjectURL(url); } catch {  } }
    cache.clear();
    pending.clear();
};

const buildReversed = async (src: string): Promise<string | null> => {
    const res = await fetch(src);
    if (!res.ok) return null;
    const buf = await res.arrayBuffer();
    if (buf.byteLength > MAX_REVERSE_BYTES) return null;

    let sampleRate: number;
    let channels: Float32Array[];
    const wav = decodeWavPcmChannels(buf);
    if (wav) {
        sampleRate = wav.sampleRate;
        channels = wav.channels;
    } else {
        if (isRiffWave(buf)) return null;
        if (isElectronRenderer()) return null;
        const ctx = getSharedAudioContext();
        if (!ctx) return null;
        const decoded = await ctx.decodeAudioData(buf.slice(0));
        sampleRate = decoded.sampleRate;
        channels = [];
        for (let c = 0; c < decoded.numberOfChannels; c++) channels.push(decoded.getChannelData(c));
    }
    if (!channels.length || !channels[0].length) return null;

    const reversed = channels.map((ch) => {
        const out = new Float32Array(ch.length);
        for (let i = 0, j = ch.length - 1; i < ch.length; i++, j--) out[i] = ch[j];
        return out;
    });
    return URL.createObjectURL(new Blob([encodeWavPcm16(reversed, sampleRate)], { type: 'audio/wav' }));
};

export const encodeWavPcm16 = (channels: Float32Array[], sampleRate: number): ArrayBuffer => {
    const numCh = channels.length;
    const frames = channels[0]?.length ?? 0;
    const dataLen = frames * numCh * 2;
    const buf = new ArrayBuffer(44 + dataLen);
    const dv = new DataView(buf);
    const writeStr = (off: number, s: string) => { for (let i = 0; i < s.length; i++) dv.setUint8(off + i, s.charCodeAt(i)); };
    writeStr(0, 'RIFF'); dv.setUint32(4, 36 + dataLen, true); writeStr(8, 'WAVE');
    writeStr(12, 'fmt '); dv.setUint32(16, 16, true);
    dv.setUint16(20, 1, true);
    dv.setUint16(22, numCh, true);
    dv.setUint32(24, sampleRate, true);
    dv.setUint32(28, sampleRate * numCh * 2, true);
    dv.setUint16(32, numCh * 2, true);
    dv.setUint16(34, 16, true);
    writeStr(36, 'data'); dv.setUint32(40, dataLen, true);
    let off = 44;
    for (let f = 0; f < frames; f++) {
        for (let c = 0; c < numCh; c++) {
            const v = Math.max(-1, Math.min(1, channels[c][f] ?? 0));
            dv.setInt16(off, v < 0 ? v * 32768 : v * 32767, true);
            off += 2;
        }
    }
    return buf;
};
