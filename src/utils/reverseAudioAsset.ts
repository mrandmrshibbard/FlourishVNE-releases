import { decodeSong } from './audioCodec/decode';
import { encodeM4a } from './audioCodec/m4a';
import { encodeWavPcm16 } from '../components/live-preview/reversedAudio';

export type ReverseBakeFailure =
    | 'fetch-failed'
    | 'bad-wav'
    | 'desktop-non-wav'
    | 'decode-failed'
    | 'empty';

export type ReverseBakeResult =
    | { ok: true; wav: ArrayBuffer; seconds: number; sampleRate: number; channels: number }
    | { ok: false; reason: ReverseBakeFailure };

export function reverseChannels(channels: Float32Array[]): Float32Array[] {
    return channels.map((ch) => {
        const out = new Float32Array(ch.length);
        for (let i = 0, j = ch.length - 1; i < ch.length; i++, j--) out[i] = ch[j];
        return out;
    });
}

export async function bakeReversedWav(buf: ArrayBuffer): Promise<ReverseBakeResult> {
    const decoded = await decodeSong(buf);
    if ('reason' in decoded) return { ok: false, reason: decoded.reason === 'unsupported' ? 'desktop-non-wav' : decoded.reason };
    const { sampleRate, channels } = decoded.song;
    const reversed = reverseChannels(channels);
    return {
        ok: true,
        wav: encodeWavPcm16(reversed, sampleRate),
        seconds: channels[0].length / sampleRate,
        sampleRate,
        channels: channels.length,
    };
}

export type ReverseCopyResult =
    | { ok: true; bytes: Uint8Array; mime: string; ext: 'm4a' | 'wav'; seconds: number }
    | { ok: false; reason: ReverseBakeFailure };

export async function bakeReversedCopy(buf: ArrayBuffer): Promise<ReverseCopyResult> {
    const decoded = await decodeSong(buf);
    if ('reason' in decoded) return { ok: false, reason: decoded.reason === 'unsupported' ? 'desktop-non-wav' : decoded.reason };
    const { sampleRate, channels } = decoded.song;
    const seconds = channels[0].length / sampleRate;
    for (const ch of channels) ch.reverse();
    const m4a = await encodeM4a(channels, sampleRate).catch(() => null);
    if (m4a) return { ok: true, bytes: m4a, mime: 'audio/mp4', ext: 'm4a', seconds };
    return { ok: true, bytes: new Uint8Array(encodeWavPcm16(channels, sampleRate)), mime: 'audio/wav', ext: 'wav', seconds };
}

export async function bakeReversedCopyFromUrl(url: string): Promise<ReverseCopyResult> {
    let buf: ArrayBuffer;
    try {
        const res = await fetch(url);
        if (!res.ok) return { ok: false, reason: 'fetch-failed' };
        buf = await res.arrayBuffer();
    } catch {
        return { ok: false, reason: 'fetch-failed' };
    }
    return bakeReversedCopy(buf);
}

export async function bakeReversedWavFromUrl(url: string): Promise<ReverseBakeResult> {
    let buf: ArrayBuffer;
    try {
        const res = await fetch(url);
        if (!res.ok) return { ok: false, reason: 'fetch-failed' };
        buf = await res.arrayBuffer();
    } catch {
        return { ok: false, reason: 'fetch-failed' };
    }
    return bakeReversedWav(buf);
}

export function reversedAssetName(baseName: string, existingNames: Iterable<string>): string {
    const taken = new Set<string>();
    for (const n of existingNames) taken.add(n);
    const base = `${baseName} (reversed)`;
    if (!taken.has(base)) return base;
    for (let i = 2; ; i++) {
        const candidate = `${base} ${i}`;
        if (!taken.has(candidate)) return candidate;
    }
}
