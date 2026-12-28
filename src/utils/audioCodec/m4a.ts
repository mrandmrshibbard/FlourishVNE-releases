
const enc = new TextEncoder();
const be32 = (n: number) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const be16 = (n: number) => [(n >>> 8) & 255, n & 255];
const concat = (parts: (Uint8Array | number[])[]) => {
    const size = parts.reduce((a, p) => a + p.length, 0), out = new Uint8Array(size);
    let o = 0; for (const p of parts) { out.set(p, o); o += p.length; }
    return out;
};
const box = (type: string, ...parts: (Uint8Array | number[])[]) => { const body = concat(parts); return concat([be32(8 + body.length), Array.from(enc.encode(type)), body]); };
const full = (type: string, version: number, flags: number, ...parts: (Uint8Array | number[])[]) => box(type, [version, (flags >> 16) & 255, (flags >> 8) & 255, flags & 255], ...parts);
const MATRIX = [0x00010000, 0, 0, 0, 0x00010000, 0, 0, 0, 0x40000000].flatMap(be32);
const descriptor = (tag: number, ...parts: (Uint8Array | number[])[]) => { const body = concat(parts); const n = body.length; return concat([[tag, 0x80 | ((n >> 21) & 127), 0x80 | ((n >> 14) & 127), 0x80 | ((n >> 7) & 127), n & 127], body]); };

export interface M4aInput {
    sampleRate: number;
    channels: number;
    config: Uint8Array;
    frames: Uint8Array[];
    priming: number;
    samples: number;
    bitrate?: number;
}

export function writeM4a(m: M4aInput): Uint8Array {
    const n = m.frames.length, mediaDuration = n * 1024, bitrate = m.bitrate ?? 128000;
    const maxFrame = m.frames.reduce((a, f) => Math.max(a, f.length), 0);
    const esds = full('esds', 0, 0, descriptor(3, [0, 1, 0], descriptor(4, [0x40, 0x15, ...be32(maxFrame).slice(1), ...be32(bitrate), ...be32(bitrate)], descriptor(5, m.config)), descriptor(6, [2])));
    const mp4a = box('mp4a', [0, 0, 0, 0, 0, 0], be16(1), [0, 0, 0, 0, 0, 0, 0, 0], be16(m.channels), be16(16), [0, 0, 0, 0], be32((m.sampleRate & 0xffff) * 65536), esds);
    const stsd = full('stsd', 0, 0, be32(1), mp4a);
    const stts = full('stts', 0, 0, be32(1), be32(n), be32(1024));
    const stsc = full('stsc', 0, 0, be32(1), be32(1), be32(n), be32(1));
    const stsz = full('stsz', 0, 0, be32(0), be32(n), m.frames.flatMap(f => be32(f.length)));
    const buildMoov = (dataOffset: number) => {
        const stco = full('stco', 0, 0, be32(1), be32(dataOffset));
        const stbl = box('stbl', stsd, stts, stsc, stsz, stco);
        const minf = box('minf', full('smhd', 0, 0, [0, 0, 0, 0]), box('dinf', full('dref', 0, 0, be32(1), full('url ', 0, 1))), stbl);
        const mdia = box('mdia',
            full('mdhd', 0, 0, be32(0), be32(0), be32(m.sampleRate), be32(mediaDuration), [0x55, 0xc4, 0, 0]),
            full('hdlr', 0, 0, be32(0), Array.from(enc.encode('soun')), be32(0), be32(0), be32(0), Array.from(enc.encode('SoundHandler\0'))),
            minf);
        const edts = box('edts', full('elst', 0, 0, be32(1), be32(m.samples), be32(m.priming), be16(1), be16(0)));
        const tkhd = full('tkhd', 0, 7, be32(0), be32(0), be32(1), be32(0), be32(m.samples), be32(0), be32(0), be16(0), be16(0), be16(0x0100), be16(0), MATRIX, be32(0), be32(0));
        const mvhd = full('mvhd', 0, 0, be32(0), be32(0), be32(m.sampleRate), be32(m.samples), be32(0x00010000), be16(0x0100), [0, 0], be32(0), be32(0), MATRIX, new Array(24).fill(0), be32(2));
        return box('moov', mvhd, box('trak', tkhd, edts, mdia));
    };
    const ftyp = box('ftyp', Array.from(enc.encode('M4A ')), be32(0), Array.from(enc.encode('M4A mp42isom')));
    const moov = buildMoov(0);
    const dataSize = m.frames.reduce((a, f) => a + f.length, 0);
    const mdatHeader = concat([be32(8 + dataSize), Array.from(enc.encode('mdat'))]);
    return concat([ftyp, buildMoov(ftyp.length + moov.length + 8), mdatHeader, ...m.frames]);
}

const AAC_ENCODE_RATES = [48000, 44100];

export async function canEncodeM4a(sampleRate = 44100, channels = 2): Promise<boolean> {
    const AE = (globalThis as any).AudioEncoder;
    if (!AE) return false;
    try { return !!(await AE.isConfigSupported({ codec: 'mp4a.40.2', sampleRate, numberOfChannels: channels, bitrate: 128000 })).supported; } catch { return false; }
}

export async function resample(channels: Float32Array[], from: number, to: number): Promise<Float32Array[]> {
    const OAC = (globalThis as any).OfflineAudioContext;
    const length = Math.max(1, Math.round(channels[0].length * to / from));
    const ctx = new OAC(channels.length, length, to);
    const buffer = ctx.createBuffer(channels.length, channels[0].length, from);
    channels.forEach((c, i) => buffer.copyToChannel(c, i));
    const src = ctx.createBufferSource(); src.buffer = buffer; src.connect(ctx.destination); src.start();
    const out = await ctx.startRendering();
    return channels.map((_, i) => out.getChannelData(i));
}

interface Encoded { config: Uint8Array; frames: Uint8Array[]; firstTimestamp: number }
async function encodeAac(channels: Float32Array[], sampleRate: number, bitrate: number): Promise<Encoded | null> {
    const AE = (globalThis as any).AudioEncoder, AD = (globalThis as any).AudioData;
    const frames: Uint8Array[] = []; let config: Uint8Array | null = null, failed = false, firstTimestamp = NaN;
    const encoder = new AE({
        output: (chunk: any, meta: any) => {
            const d = meta?.decoderConfig?.description;
            if (!config && d) config = d instanceof ArrayBuffer ? new Uint8Array(d.slice(0)) : new Uint8Array(d.buffer, d.byteOffset, d.byteLength).slice();
            if (Number.isNaN(firstTimestamp)) firstTimestamp = chunk.timestamp;
            const bytes = new Uint8Array(chunk.byteLength); chunk.copyTo(bytes); frames.push(bytes);
        },
        error: () => { failed = true; },
    });
    try {
        encoder.configure({ codec: 'mp4a.40.2', sampleRate, numberOfChannels: channels.length, bitrate });
        const step = 1024 * 16, total = channels[0].length;
        for (let at = 0; at < total; at += step) {
            const n = Math.min(step, total - at), planar = new Float32Array(n * channels.length);
            channels.forEach((c, i) => planar.set(c.subarray(at, at + n), i * n));
            const data = new AD({ format: 'f32-planar', sampleRate, numberOfFrames: n, numberOfChannels: channels.length, timestamp: Math.round(at / sampleRate * 1e6), data: planar });
            encoder.encode(data); data.close();
            if (encoder.encodeQueueSize > 8) await new Promise(r => setTimeout(r, 0));
        }
        await encoder.flush();
    } catch { failed = true; }
    try { encoder.close(); } catch {  }
    return failed || !config || !frames.length ? null : { config, frames, firstTimestamp };
}

let primingCache: Promise<number> | null = null;
export function measureAacPriming(): Promise<number> {
    if (primingCache) return primingCache;
    primingCache = (async () => {
        const rate = 44100, n = rate / 2, click = new Float32Array(n); click[4410] = 0.9; click[4411] = -0.9;
        const encoded = await encodeAac([click, click], rate, 128000);
        const AD = (globalThis as any).AudioDecoder, EAC = (globalThis as any).EncodedAudioChunk;
        if (!encoded || !AD) return 1024;
        const out: number[] = [];
        const dec = new AD({ output: (d: any) => { const p = new Float32Array(d.numberOfFrames); d.copyTo(p, { planeIndex: 0, format: 'f32-planar' }); out.push(...p); d.close(); }, error: () => {  } });
        try {
            dec.configure({ codec: 'mp4a.40.2', sampleRate: rate, numberOfChannels: 2, description: encoded.config });
            encoded.frames.forEach((f, i) => dec.decode(new EAC({ type: 'key', timestamp: i * 23220, data: f })));
            await dec.flush(); dec.close();
        } catch { return 1024; }
        let peak = 0, at = 0; out.forEach((v, i) => { if (Math.abs(v) > peak) { peak = Math.abs(v); at = i; } });
        const lead = at - 4410;
        return peak > 0.1 && lead >= 0 && lead < 4096 ? lead : 1024;
    })();
    return primingCache;
}

export function toStereo(channels: Float32Array[]): Float32Array[] {
    if (channels.length <= 2) return channels;
    const l = new Float32Array(channels[0].length), r = new Float32Array(channels[0].length);
    channels.forEach((c, i) => { const t = i % 2 ? r : l; for (let k = 0; k < c.length; k++) t[k] += c[k] / Math.ceil(channels.length / 2); });
    return [l, r];
}

export async function encodeM4a(channels: Float32Array[], sampleRate: number, bitrates: { mono: number; stereo: number } = { mono: 96000, stereo: 160000 }): Promise<Uint8Array | null> {
    if (!channels.length || !channels[0].length) return null;
    let chans = toStereo(channels);
    let rate = sampleRate;
    if (!AAC_ENCODE_RATES.includes(rate) || !(await canEncodeM4a(rate, chans.length))) {
        const to = rate > 44100 ? 48000 : 44100;
        if (!(await canEncodeM4a(to, chans.length))) return null;
        chans = await resample(chans, rate, to); rate = to;
    }
    const bitrate = chans.length === 1 ? bitrates.mono : bitrates.stereo;
    const priming = await measureAacPriming();
    const encoded = await encodeAac(chans, rate, bitrate);
    if (!encoded) return null;
    return writeM4a({ sampleRate: rate, channels: chans.length, config: encoded.config, frames: encoded.frames, priming, samples: chans[0].length, bitrate });
}
