
export interface DemuxedAudio {
    codec: string;
    sampleRate: number;
    channels: number;
    description?: Uint8Array;
    packets: Uint8Array[];
    skip: number;
    total?: number;
}

const ascii = (u8: Uint8Array, at: number, text: string) => { for (let i = 0; i < text.length; i++) if (u8[at + i] !== text.charCodeAt(i)) return false; return at + text.length <= u8.length; };
const u32 = (u8: Uint8Array, at: number) => ((u8[at] << 24) | (u8[at + 1] << 16) | (u8[at + 2] << 8) | u8[at + 3]) >>> 0;
const u16 = (u8: Uint8Array, at: number) => (u8[at] << 8) | u8[at + 1];

export type SongKind = 'wav' | 'mp3' | 'ogg' | 'flac' | 'mp4' | 'aac' | 'unknown';

export function sniffSong(u8: Uint8Array): SongKind {
    if (ascii(u8, 0, 'RIFF') && ascii(u8, 8, 'WAVE')) return 'wav';
    if (ascii(u8, 0, 'OggS')) return 'ogg';
    if (ascii(u8, 0, 'fLaC')) return 'flac';
    if (ascii(u8, 4, 'ftyp')) return 'mp4';
    if (ascii(u8, 0, 'ID3')) {
        const start = id3Size(u8);
        return u8[start] === 0xff && (u8[start + 1] & 0xf6) === 0xf0 ? 'aac' : 'mp3';
    }
    if (u8[0] === 0xff && (u8[1] & 0xf6) === 0xf0) return 'aac';
    if (u8[0] === 0xff && (u8[1] & 0xe0) === 0xe0) return 'mp3';
    return 'unknown';
}

const id3Size = (u8: Uint8Array) => {
    if (!ascii(u8, 0, 'ID3')) return 0;
    const size = ((u8[6] & 0x7f) << 21) | ((u8[7] & 0x7f) << 14) | ((u8[8] & 0x7f) << 7) | (u8[9] & 0x7f);
    return 10 + size + (u8[5] & 0x10 ? 10 : 0);
};

const MP3_BITRATES_V1 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
const MP3_BITRATES_V2 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160];
const MP3_RATES: Record<number, number[]> = { 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] };

interface Mp3Header { length: number; sampleRate: number; channels: number; samples: number; v1: boolean }
function mp3Header(u8: Uint8Array, i: number): Mp3Header | null {
    if (i + 4 > u8.length || u8[i] !== 0xff || (u8[i + 1] & 0xe0) !== 0xe0) return null;
    const ver = (u8[i + 1] >> 3) & 3, layer = (u8[i + 1] >> 1) & 3, bri = u8[i + 2] >> 4, sri = (u8[i + 2] >> 2) & 3, pad = (u8[i + 2] >> 1) & 1;
    if (ver === 1 || layer !== 1 || bri === 0 || bri === 15 || sri === 3) return null;
    const v1 = ver === 3, sampleRate = MP3_RATES[ver][sri], bitrate = (v1 ? MP3_BITRATES_V1 : MP3_BITRATES_V2)[bri] * 1000;
    const length = Math.floor((v1 ? 144 : 72) * bitrate / sampleRate) + pad;
    return { length, sampleRate, channels: (u8[i + 3] >> 6) === 3 ? 1 : 2, samples: v1 ? 1152 : 576, v1 };
}

export function demuxMp3(u8: Uint8Array): DemuxedAudio | null {
    const soundStart = id3Size(u8);
    let i = soundStart;
    const packets: Uint8Array[] = [];
    let first: Mp3Header | null = null, skip = 0, total: number | undefined, synced = false;
    while (i + 4 <= u8.length) {
        const h = mp3Header(u8, i);
        const followed = !!h && (i + h.length + 4 > u8.length || !!mp3Header(u8, i + h.length) || ascii(u8, i + h.length, 'TAG'));
        if (!h || h.length < 4 || i + h.length > u8.length || (!synced && !followed && i !== soundStart)) { synced = false; i++; continue; }
        synced = true;
        const frame = u8.subarray(i, i + h.length);
        if (!first) {
            first = h;
            const side = h.v1 ? (h.channels === 1 ? 17 : 32) : (h.channels === 1 ? 9 : 17), tag = 4 + side;
            if (ascii(frame, tag, 'Xing') || ascii(frame, tag, 'Info')) {
                const flags = u32(frame, tag + 4);
                let at = tag + 8, frames = 0;
                if (flags & 1) { frames = u32(frame, at); at += 4; }
                if (flags & 2) at += 4;
                if (flags & 4) at += 100;
                if (flags & 8) at += 4;
                if (ascii(frame, at, 'LAME') || ascii(frame, at, 'Lavc') || ascii(frame, at, 'Lavf')) {
                    const delay = (frame[at + 21] << 4) | (frame[at + 22] >> 4), padding = ((frame[at + 22] & 0x0f) << 8) | frame[at + 23];
                    skip = delay + 529;
                    if (frames) total = Math.max(0, frames * h.samples - delay - padding);
                }
                i += h.length;
                continue;
            }
        }
        packets.push(frame);
        i += h.length;
    }
    if (!first || !packets.length) return null;
    return { codec: 'mp3', sampleRate: first.sampleRate, channels: first.channels, packets, skip, total };
}

export function oggPackets(u8: Uint8Array): { packets: Uint8Array[]; lastGranule: number } {
    const packets: Uint8Array[] = [];
    let parts: Uint8Array[] = [], i = 0, serial: number | null = null, lastGranule = 0;
    while (i + 27 <= u8.length && ascii(u8, i, 'OggS')) {
        const segs = u8[i + 26], pageSerial = u32(u8, i + 14);
        const granuleLo = u8[i + 6] | (u8[i + 7] << 8) | (u8[i + 8] << 16) | (u8[i + 9] * 2 ** 24), granuleHi = u8[i + 10] | (u8[i + 11] << 8) | (u8[i + 12] << 16) | (u8[i + 13] << 24);
        let p = i + 27 + segs;
        if (p > u8.length) break;
        if (serial === null) serial = pageSerial;
        const mine = pageSerial === serial;
        if (mine && granuleHi !== -1) lastGranule = granuleHi * 2 ** 32 + granuleLo;
        for (let s = 0; s < segs; s++) {
            const len = u8[i + 27 + s];
            if (mine) parts.push(u8.subarray(p, Math.min(p + len, u8.length)));
            p += len;
            if (mine && len < 255) {
                const size = parts.reduce((a, b) => a + b.length, 0), packet = new Uint8Array(size);
                let o = 0; for (const part of parts) { packet.set(part, o); o += part.length; }
                packets.push(packet); parts = [];
            }
        }
        i = p;
    }
    return { packets, lastGranule };
}

export function xiphLace(headers: Uint8Array[]): Uint8Array {
    const sizes: number[] = [headers.length - 1];
    for (const h of headers.slice(0, -1)) { let n = h.length; while (n >= 255) { sizes.push(255); n -= 255; } sizes.push(n); }
    const out = new Uint8Array(sizes.length + headers.reduce((a, b) => a + b.length, 0));
    out.set(sizes); let o = sizes.length;
    for (const h of headers) { out.set(h, o); o += h.length; }
    return out;
}

export function demuxOgg(u8: Uint8Array): DemuxedAudio | null {
    const { packets, lastGranule } = oggPackets(u8);
    const head = packets[0];
    if (!head) return null;
    if (head[0] === 1 && ascii(head, 1, 'vorbis') && packets.length > 3) {
        const channels = head[11], sampleRate = (head[12] | (head[13] << 8) | (head[14] << 16) | (head[15] << 24)) >>> 0;
        return { codec: 'vorbis', sampleRate, channels, description: xiphLace(packets.slice(0, 3)), packets: packets.slice(3), skip: 0, total: lastGranule || undefined };
    }
    if (ascii(head, 0, 'OpusHead') && packets.length > 2) {
        const channels = head[9], preSkip = head[10] | (head[11] << 8);
        return { codec: 'opus', sampleRate: 48000, channels, description: head, packets: packets.slice(2), skip: preSkip, total: lastGranule ? Math.max(0, lastGranule - preSkip) : undefined };
    }
    return null;
}

export const AAC_RATES = [96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000, 7350];

export function demuxAdts(u8: Uint8Array): DemuxedAudio | null {
    let i = id3Size(u8);
    const packets: Uint8Array[] = [];
    let sampleRate = 0, channels = 0, profile = 1;
    while (i + 7 <= u8.length) {
        if (u8[i] !== 0xff || (u8[i + 1] & 0xf6) !== 0xf0) { i++; continue; }
        const len = ((u8[i + 3] & 3) << 11) | (u8[i + 4] << 3) | (u8[i + 5] >> 5);
        if (len < 7 || i + len > u8.length) break;
        if (!sampleRate) { profile = u8[i + 2] >> 6; sampleRate = AAC_RATES[(u8[i + 2] >> 2) & 15] ?? 0; channels = ((u8[i + 2] & 1) << 2) | (u8[i + 3] >> 6); }
        packets.push(u8.subarray(i, i + len));
        i += len;
    }
    if (!packets.length || !sampleRate) return null;
    return { codec: 'mp4a.40.' + (profile + 1), sampleRate, channels: channels || 2, packets, skip: 0 };
}

interface Box { type: string; start: number; end: number; body: number }
function boxes(u8: Uint8Array, start: number, end: number): Box[] {
    const out: Box[] = [];
    let i = start;
    while (i + 8 <= end) {
        let size = u32(u8, i), body = i + 8;
        const type = String.fromCharCode(u8[i + 4], u8[i + 5], u8[i + 6], u8[i + 7]);
        if (size === 1) { size = u32(u8, i + 8) * 2 ** 32 + u32(u8, i + 12); body = i + 16; }
        else if (size === 0) size = end - i;
        if (size < 8 || i + size > end) break;
        out.push({ type, start: i, end: i + size, body });
        i += size;
    }
    return out;
}
const child = (u8: Uint8Array, b: Box | undefined, type: string, skip = 0) => b ? boxes(u8, b.body + skip, b.end).find(x => x.type === type) : undefined;

function descriptor(u8: Uint8Array, i: number): { tag: number; body: number; end: number } {
    const tag = u8[i]; let len = 0, j = i + 1;
    for (let k = 0; k < 4; k++) { const b = u8[j++]; len = (len << 7) | (b & 0x7f); if (!(b & 0x80)) break; }
    return { tag, body: j, end: j + len };
}

export function esdsConfig(u8: Uint8Array, body: number, end: number): { objectType: number; config?: Uint8Array } | null {
    let d = descriptor(u8, body + 4);
    if (d.tag !== 3) return null;
    let i = d.body + 2; const flags = u8[i++];
    if (flags & 0x80) i += 2; if (flags & 0x40) i += 1 + u8[i]; if (flags & 0x20) i += 2;
    d = descriptor(u8, i);
    if (d.tag !== 4) return null;
    const objectType = u8[d.body];
    const s = descriptor(u8, d.body + 13);
    return { objectType, config: s.tag === 5 && s.end <= end ? u8.slice(s.body, s.end) : undefined };
}

export function demuxMp4(u8: Uint8Array): DemuxedAudio | null {
    const moov = boxes(u8, 0, u8.length).find(b => b.type === 'moov');
    if (!moov) return null;
    for (const trak of boxes(u8, moov.body, moov.end).filter(b => b.type === 'trak')) {
        const mdia = child(u8, trak, 'mdia'), hdlr = child(u8, mdia, 'hdlr');
        if (!hdlr || !ascii(u8, hdlr.body + 8, 'soun')) continue;
        const mdhd = child(u8, mdia, 'mdhd'), stbl = child(u8, child(u8, mdia, 'minf'), 'stbl');
        if (!mdhd || !stbl) continue;
        const v1 = u8[mdhd.body] === 1, timescale = u32(u8, mdhd.body + (v1 ? 20 : 12));
        const stsd = child(u8, stbl, 'stsd');
        const entry = stsd && boxes(u8, stsd.body + 8, stsd.end)[0];
        if (!entry || entry.type !== 'mp4a') return null;
        const channels = u16(u8, entry.body + 16), rate = u32(u8, entry.body + 24) >>> 16;
        let inner = entry.body + 28;
        const version = u16(u8, entry.body + 8);
        if (version === 1) inner += 16; else if (version === 2) inner += 36;
        const esds = boxes(u8, inner, entry.end).find(b => b.type === 'esds');
        const es = esds && esdsConfig(u8, esds.body, esds.end);
        if (!es) return null;
        if (es.objectType === 0x6b || es.objectType === 0x69) {  return null; }
        const stsz = child(u8, stbl, 'stsz'), stsc = child(u8, stbl, 'stsc'), stco = child(u8, stbl, 'stco') ?? child(u8, stbl, 'co64');
        if (!stsz || !stsc || !stco) return null;
        const fixed = u32(u8, stsz.body + 4), count = u32(u8, stsz.body + 8);
        const sizes = Array.from({ length: count }, (_, k) => fixed || u32(u8, stsz.body + 12 + 4 * k));
        const co64 = stco.type === 'co64', chunks = u32(u8, stco.body + 4);
        const offsets = Array.from({ length: chunks }, (_, k) => co64 ? u32(u8, stco.body + 8 + 8 * k) * 2 ** 32 + u32(u8, stco.body + 12 + 8 * k) : u32(u8, stco.body + 8 + 4 * k));
        const runs = Array.from({ length: u32(u8, stsc.body + 4) }, (_, k) => ({ first: u32(u8, stsc.body + 8 + 12 * k), per: u32(u8, stsc.body + 12 + 12 * k) }));
        const packets: Uint8Array[] = [];
        let sample = 0;
        for (let c = 0; c < chunks && sample < count; c++) {
            const run = [...runs].reverse().find(r => r.first <= c + 1);
            let at = offsets[c];
            for (let k = 0; k < (run?.per ?? 0) && sample < count; k++) { packets.push(u8.subarray(at, at + sizes[sample])); at += sizes[sample]; sample++; }
        }
        let skip = 0, total: number | undefined;
        const elst = child(u8, child(u8, trak, 'edts'), 'elst');
        const mvhd = boxes(u8, moov.body, moov.end).find(b => b.type === 'mvhd');
        const movieScale = mvhd ? u32(u8, mvhd.body + (u8[mvhd.body] === 1 ? 20 : 12)) : timescale;
        if (elst && u32(u8, elst.body + 4) >= 1) {
            const ev1 = u8[elst.body] === 1;
            const segment = ev1 ? u32(u8, elst.body + 8) * 2 ** 32 + u32(u8, elst.body + 12) : u32(u8, elst.body + 8);
            const mediaTime = ev1 ? u32(u8, elst.body + 16) * 2 ** 32 + u32(u8, elst.body + 20) : u32(u8, elst.body + 12);
            if (mediaTime !== 0xffffffff) skip = Math.round(mediaTime * (rate || timescale) / timescale);
            if (segment) total = Math.round(segment * (rate || timescale) / movieScale);
        }
        const aot = es.config ? es.config[0] >> 3 : 2;
        return { codec: 'mp4a.40.' + (aot || 2), sampleRate: rate || timescale, channels: channels || 2, description: es.config, packets, skip, total };
    }
    return null;
}

const CRC8 = (() => { const t = new Uint8Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 0x80 ? ((c << 1) ^ 0x07) & 0xff : (c << 1) & 0xff; t[n] = c; } return t; })();
export function flacFrameAt(u8: Uint8Array, i: number): boolean {
    if (i + 6 > u8.length || u8[i] !== 0xff || (u8[i + 1] & 0xfe) !== 0xf8) return false;
    const bs = u8[i + 2] >> 4, sr = u8[i + 2] & 15, ch = u8[i + 3] >> 4, bits = (u8[i + 3] >> 1) & 7;
    if (bs === 0 || sr === 15 || ch > 10 || bits === 3 || bits === 7 || (u8[i + 3] & 1)) return false;
    let j = i + 4;
    const lead = u8[j]; let extra = 0;
    if (lead < 0x80) extra = 0; else if ((lead & 0xe0) === 0xc0) extra = 1; else if ((lead & 0xf0) === 0xe0) extra = 2; else if ((lead & 0xf8) === 0xf0) extra = 3; else if ((lead & 0xfc) === 0xf8) extra = 4; else if ((lead & 0xfe) === 0xfc) extra = 5; else if (lead === 0xfe) extra = 6; else return false;
    j += 1 + extra;
    if (bs === 6) j += 1; else if (bs === 7) j += 2;
    if (sr === 12) j += 1; else if (sr === 13 || sr === 14) j += 2;
    if (j >= u8.length) return false;
    let crc = 0; for (let k = i; k < j; k++) crc = CRC8[crc ^ u8[k]];
    return crc === u8[j];
}

export function demuxFlac(u8: Uint8Array): DemuxedAudio | null {
    if (!ascii(u8, 0, 'fLaC')) return null;
    let i = 4, last = false, sampleRate = 0, channels = 0, total = 0;
    while (!last && i + 4 <= u8.length) {
        last = !!(u8[i] & 0x80); const type = u8[i] & 0x7f, len = (u8[i + 1] << 16) | (u8[i + 2] << 8) | u8[i + 3];
        if (type === 0) {
            const b = i + 4;
            sampleRate = (u8[b + 10] << 12) | (u8[b + 11] << 4) | (u8[b + 12] >> 4);
            channels = ((u8[b + 12] >> 1) & 7) + 1;
            total = (u8[b + 13] & 15) * 2 ** 32 + u32(u8, b + 14);
        }
        i += 4 + len;
    }
    if (!sampleRate) return null;
    const description = new Uint8Array(4 + 4 + 34);
    description.set(u8.subarray(0, 4 + 4 + 34)); description[4] = 0x80;
    const starts: number[] = [];
    let same: ((k: number) => boolean) | null = null;
    for (let k = i; k + 6 <= u8.length; k++) {
        if (u8[k] !== 0xff || !flacFrameAt(u8, k)) continue;
        if (!same) { const b1 = u8[k + 1], sr = u8[k + 2] & 15, bits = u8[k + 3] & 0x0e; same = n => u8[n + 1] === b1 && (u8[n + 2] & 15) === sr && (u8[n + 3] & 0x0e) === bits; }
        if (same(k)) starts.push(k);
    }
    const packets = starts.map((s, n) => u8.subarray(s, starts[n + 1] ?? u8.length));
    if (!packets.length) return null;
    return { codec: 'flac', sampleRate, channels, description, packets, skip: 0, total: total || undefined };
}

export function demuxSong(u8: Uint8Array): DemuxedAudio | null {
    switch (sniffSong(u8)) {
        case 'mp3': return demuxMp3(u8);
        case 'ogg': return demuxOgg(u8);
        case 'flac': return demuxFlac(u8);
        case 'mp4': return demuxMp4(u8);
        case 'aac': return demuxAdts(u8);
        default: return null;
    }
}
