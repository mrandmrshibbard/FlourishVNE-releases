import { decodeWavPcmChannels, getSharedAudioContext, isRiffWave, isElectronRenderer } from '../../components/live-preview/wavPcm';
import { demuxSong, type DemuxedAudio } from './demux';

export interface DecodedSong { sampleRate: number; channels: Float32Array[] }
export type DecodeFailure = 'bad-wav' | 'unsupported' | 'decode-failed' | 'empty';

export async function decodePackets(d: DemuxedAudio): Promise<DecodedSong | null> {
    const AD = (globalThis as any).AudioDecoder;
    if (!AD) return null;
    const config: any = { codec: d.codec, sampleRate: d.sampleRate, numberOfChannels: d.channels };
    if (d.description) config.description = d.description;
    try { if (!(await AD.isConfigSupported(config)).supported) return null; } catch { return null; }
    const parts: Float32Array[][] = [];
    let channels = d.channels, rate = d.sampleRate, length = 0, failed = false;
    const decoder = new AD({
        output: (data: any) => {
            try {
                channels = data.numberOfChannels; rate = data.sampleRate;
                const frame: Float32Array[] = [];
                for (let c = 0; c < data.numberOfChannels; c++) {
                    const plane = new Float32Array(data.numberOfFrames);
                    data.copyTo(plane, { planeIndex: c, format: 'f32-planar' });
                    frame.push(plane);
                }
                parts.push(frame); length += data.numberOfFrames;
            } finally { data.close(); }
        },
        error: () => { failed = true; },
    });
    try {
        decoder.configure(config);
        const EAC = (globalThis as any).EncodedAudioChunk;
        let t = 0;
        for (const p of d.packets) { decoder.decode(new EAC({ type: 'key', timestamp: t, data: p })); t += 1000; }
        await decoder.flush();
    } catch { failed = true; }
    try { decoder.close(); } catch {  }
    if (failed && !length) return null;
    const skip = d.codec === 'opus' && d.description ? 0 : d.skip;
    const start = Math.min(skip, length), end = d.total !== undefined ? Math.min(length, start + d.total) : length;
    const out = Array.from({ length: channels }, () => new Float32Array(Math.max(0, end - start)));
    let at = 0;
    for (const frame of parts) {
        const n = frame[0]?.length ?? 0, from = Math.max(start - at, 0), to = Math.min(end - at, n);
        if (to > from) for (let c = 0; c < channels; c++) out[c].set((frame[c] ?? frame[0]).subarray(from, to), at + from - start);
        at += n;
    }
    return { sampleRate: rate, channels: out };
}

export async function decodeSong(buf: ArrayBuffer): Promise<{ ok: true; song: DecodedSong } | { ok: false; reason: DecodeFailure }> {
    const wav = decodeWavPcmChannels(buf);
    if (wav) return wav.channels.length && wav.channels[0].length ? { ok: true, song: { sampleRate: wav.sampleRate, channels: wav.channels } } : { ok: false, reason: 'empty' };
    if (isRiffWave(buf)) return { ok: false, reason: 'bad-wav' };
    const u8 = new Uint8Array(buf);
    const d = demuxSong(u8);
    if (d && (globalThis as any).AudioDecoder) {
        const song = await decodePackets(d);
        if (song) return song.channels[0]?.length ? { ok: true, song } : { ok: false, reason: 'empty' };
        return { ok: false, reason: 'decode-failed' };
    }
    if (isElectronRenderer()) return { ok: false, reason: 'unsupported' };
    const ctx = getSharedAudioContext();
    if (!ctx) return { ok: false, reason: 'unsupported' };
    try {
        const decoded = await ctx.decodeAudioData(buf.slice(0));
        const channels: Float32Array[] = [];
        for (let c = 0; c < decoded.numberOfChannels; c++) channels.push(decoded.getChannelData(c));
        return channels[0]?.length ? { ok: true, song: { sampleRate: decoded.sampleRate, channels } } : { ok: false, reason: 'empty' };
    } catch { return { ok: false, reason: 'decode-failed' }; }
}
