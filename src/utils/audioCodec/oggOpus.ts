import { resample, toStereo } from './m4a';

const CRC_TABLE = (() => {
    const t = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
        let r = i << 24;
        for (let j = 0; j < 8; j++) r = (r & 0x80000000) ? ((r << 1) ^ 0x04c11db7) : (r << 1);
        t[i] = r >>> 0;
    }
    return t;
})();
export function oggCrc(bytes: Uint8Array): number {
    let c = 0;
    for (let i = 0; i < bytes.length; i++) c = ((c << 8) ^ CRC_TABLE[((c >>> 24) ^ bytes[i]) & 255]) >>> 0;
    return c >>> 0;
}

function oggPage(flags: number, granule: number, serial: number, seq: number, packets: Uint8Array[]): Uint8Array {
    const lacing: number[] = [];
    for (const p of packets) { let n = p.length; while (n >= 255) { lacing.push(255); n -= 255; } lacing.push(n); }
    const dataLength = packets.reduce((a, p) => a + p.length, 0);
    const page = new Uint8Array(27 + lacing.length + dataLength), view = new DataView(page.buffer);
    page.set([0x4f, 0x67, 0x67, 0x53], 0);
    page[5] = flags;
    view.setUint32(6, granule >>> 0, true); view.setUint32(10, Math.floor(granule / 2 ** 32), true);
    view.setUint32(14, serial, true); view.setUint32(18, seq, true);
    page[26] = lacing.length; page.set(lacing, 27);
    let at = 27 + lacing.length;
    for (const p of packets) { page.set(p, at); at += p.length; }
    view.setUint32(22, oggCrc(page), true);
    return page;
}

export interface OggOpusInput {
    channels: number;
    inputRate: number;
    preSkip: number;
    packets: Uint8Array[];
    durations: number[];
    total: number;
    serial?: number;
}

export function writeOggOpus(o: OggOpusInput): Uint8Array {
    const serial = o.serial ?? 0x464c4f55;
    const head = new Uint8Array(19), hv = new DataView(head.buffer);
    head.set([0x4f, 0x70, 0x75, 0x73, 0x48, 0x65, 0x61, 0x64], 0);
    head[8] = 1; head[9] = o.channels;
    hv.setUint16(10, o.preSkip, true); hv.setUint32(12, o.inputRate, true); hv.setInt16(16, 0, true); head[18] = 0;
    const vendor = new TextEncoder().encode('Flourish');
    const tags = new Uint8Array(8 + 4 + vendor.length + 4), tv = new DataView(tags.buffer);
    tags.set([0x4f, 0x70, 0x75, 0x73, 0x54, 0x61, 0x67, 0x73], 0);
    tv.setUint32(8, vendor.length, true); tags.set(vendor, 12); tv.setUint32(12 + vendor.length, 0, true);

    const end = o.preSkip + o.total;
    const keep: number[] = [];
    for (let i = 0, start = 0; i < o.packets.length && (start < end || !keep.length); start += o.durations[i], i++) keep.push(i);
    const groups: number[][] = [];
    let current: number[] = [], segments = 0, bytes = 0;
    keep.forEach(i => {
        const p = o.packets[i];
        const need = Math.floor(p.length / 255) + 1;
        if (current.length && (segments + need > 255 || bytes + p.length > 8000)) { groups.push(current); current = []; segments = 0; bytes = 0; }
        current.push(i); segments += need; bytes += p.length;
    });
    if (current.length) groups.push(current);

    const pages: Uint8Array[] = [oggPage(2, 0, serial, 0, [head]), oggPage(0, 0, serial, 1, [tags])];
    let decoded = 0;
    groups.forEach((g, gi) => {
        for (const i of g) decoded += o.durations[i];
        const last = gi === groups.length - 1;
        pages.push(oggPage(last ? 4 : 0, last ? Math.min(end, decoded) : decoded, serial, pages.length, g.map(i => o.packets[i])));
    });
    const out = new Uint8Array(pages.reduce((a, p) => a + p.length, 0));
    let at = 0;
    for (const p of pages) { out.set(p, at); at += p.length; }
    return out;
}

export async function canEncodeOpus(sampleRate = 48000, channels = 2): Promise<boolean> {
    const AE = (globalThis as any).AudioEncoder;
    if (!AE) return false;
    try { return !!(await AE.isConfigSupported({ codec: 'opus', sampleRate, numberOfChannels: channels, bitrate: 64000 })).supported; } catch { return false; }
}

interface OpusPackets { packets: Uint8Array[]; durations: number[]; preSkip: number }
async function encodeOpusPackets(chans: Float32Array[], rate: number, bitrate: number): Promise<OpusPackets | null> {
    const AE = (globalThis as any).AudioEncoder, AD = (globalThis as any).AudioData;
    const packets: Uint8Array[] = [], durations: number[] = [];
    let preSkip = 312, failed = false;
    const encoder = new AE({
        output: (chunk: any, meta: any) => {
            const d = meta?.decoderConfig?.description;
            if (d) {
                const head = new Uint8Array(d.buffer ?? d, d.byteOffset ?? 0, d.byteLength);
                if (head.length >= 12 && String.fromCharCode(...head.slice(0, 8)) === 'OpusHead') preSkip = head[10] | (head[11] << 8);
            }
            const bytes = new Uint8Array(chunk.byteLength); chunk.copyTo(bytes); packets.push(bytes);
            durations.push(Math.round((chunk.duration ?? 20000) * 48000 / 1e6));
        },
        error: () => { failed = true; },
    });
    try {
        encoder.configure({ codec: 'opus', sampleRate: rate, numberOfChannels: chans.length, bitrate });
        const step = 1024 * 16, total = chans[0].length;
        for (let at = 0; at < total; at += step) {
            const n = Math.min(step, total - at), planar = new Float32Array(n * chans.length);
            chans.forEach((c, i) => planar.set(c.subarray(at, at + n), i * n));
            const data = new AD({ format: 'f32-planar', sampleRate: rate, numberOfFrames: n, numberOfChannels: chans.length, timestamp: Math.round(at / rate * 1e6), data: planar });
            encoder.encode(data); data.close();
            if (encoder.encodeQueueSize > 8) await new Promise(r => setTimeout(r, 0));
        }
        await encoder.flush();
    } catch { failed = true; }
    try { encoder.close(); } catch {  }
    return failed || !packets.length ? null : { packets, durations, preSkip };
}

const delays = new Map<string, Promise<number | null>>();
export function measureOpusDelay(rate: number, channels: number): Promise<number | null> {
    const key = rate + '/' + channels;
    let p = delays.get(key);
    if (p) return p;
    p = (async () => {
        const ADec = (globalThis as any).AudioDecoder, EAC = (globalThis as any).EncodedAudioChunk;
        if (!ADec || !EAC) return null;
        const n = Math.round(rate * 0.5), at = Math.round(rate * 0.25), click = new Float32Array(n);
        click[at] = 0.9; click[at + 1] = -0.9;
        const enc = await encodeOpusPackets(Array.from({ length: channels }, () => click), rate, 64000);
        if (!enc) return null;
        const out: number[] = [];
        try {
            const dec = new ADec({ output: (d: any) => { const x = new Float32Array(d.numberOfFrames); d.copyTo(x, { planeIndex: 0, format: 'f32-planar' }); out.push(...x); d.close(); }, error: () => {  } });
            dec.configure({ codec: 'opus', sampleRate: 48000, numberOfChannels: channels });
            let t = 0;
            for (const packet of enc.packets) { dec.decode(new EAC({ type: 'key', timestamp: t, data: packet })); t += 20000; }
            await dec.flush(); dec.close();
        } catch { return null; }
        let peak = 0, pos = 0;
        out.forEach((v, i) => { if (Math.abs(v) > peak) { peak = Math.abs(v); pos = i; } });
        const delay = Math.round(pos - at * 48000 / rate);
        return peak > 0.1 && delay >= 0 && delay < 4000 ? delay : null;
    })();
    delays.set(key, p);
    return p;
}

export async function encodeOggOpus(channels: Float32Array[], sampleRate: number, bitrates: { mono: number; stereo: number }): Promise<Uint8Array | null> {
    if (!channels.length || !channels[0].length) return null;
    const AE = (globalThis as any).AudioEncoder, AD = (globalThis as any).AudioData;
    if (!AE || !AD) return null;
    let chans = toStereo(channels), rate = sampleRate;
    if (!(await canEncodeOpus(rate, chans.length))) {
        if (!(await canEncodeOpus(48000, chans.length))) return null;
        chans = await resample(chans, rate, 48000); rate = 48000;
    }
    const bitrate = chans.length === 1 ? bitrates.mono : bitrates.stereo;
    const length = chans[0].length, pad = Math.ceil(3 * 960 * rate / 48000);
    chans = chans.map(c => { const p = new Float32Array(length + pad); p.set(c); return p; });
    const enc = await encodeOpusPackets(chans, rate, bitrate);
    if (!enc) return null;
    const { packets, durations } = enc;
    const preSkip = (await measureOpusDelay(rate, chans.length)) ?? enc.preSkip;
    const total48 = Math.round(length * 48000 / rate);
    if (durations.reduce((a, d) => a + d, 0) < preSkip + total48) return null;
    return writeOggOpus({ channels: chans.length, inputRate: sampleRate, preSkip, packets, durations, total: total48 });
}
