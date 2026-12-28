
let sharedCtx: AudioContext | null = null;
export const getSharedAudioContext = (): AudioContext | null => {
    try {
        if (!sharedCtx) sharedCtx = new ((window as any).AudioContext || (window as any).webkitAudioContext)();
        return sharedCtx;
    } catch { return null; }
};

export interface WavInfo {
    channels: number;
    rate: number;
    bits: number;
    dataStart: number;
    frames: number;
    frameBytes: number;
    kind: 'pcm16' | 'pcm8' | 'f32' | 'pcm24' | 'pcm32i';
}

export const isElectronRenderer = (): boolean => {
    try { return /\bElectron\//.test(navigator.userAgent || ''); } catch { return false; }
};

export const isRiffWave = (buf: ArrayBuffer): boolean => {
    try {
        const dv = new DataView(buf);
        return buf.byteLength >= 12 && dv.getUint32(0, false) === 0x52494646 && dv.getUint32(8, false) === 0x57415645;
    } catch { return false; }
};

export const parseWavHeader = (buf: ArrayBuffer): WavInfo | null => {
    try {
        const dv = new DataView(buf);
        if (buf.byteLength < 44) return null;
        if (dv.getUint32(0, false) !== 0x52494646 || dv.getUint32(8, false) !== 0x57415645) return null;
        let pos = 12;
        let fmt: { codec: number; channels: number; rate: number; bits: number } | null = null;
        let dataStart = -1, dataLen = 0;
        while (pos + 8 <= buf.byteLength) {
            const id = dv.getUint32(pos, false);
            const size = dv.getUint32(pos + 4, true);
            if (id === 0x666d7420 && size >= 16) {
                fmt = {
                    codec: dv.getUint16(pos + 8, true),
                    channels: Math.max(1, dv.getUint16(pos + 10, true)),
                    rate: dv.getUint32(pos + 12, true),
                    bits: dv.getUint16(pos + 22, true),
                };
                if (fmt.codec === 0xfffe && size >= 40) fmt.codec = dv.getUint16(pos + 32, true);
            } else if (id === 0x64617461) {
                dataStart = pos + 8;
                dataLen = Math.min(size, buf.byteLength - dataStart);
            }
            pos += 8 + size + (size & 1);
        }
        if (!fmt || dataStart < 0 || dataLen <= 0 || fmt.rate < 4000 || fmt.rate > 384000) return null;
        const kind = fmt.codec === 1 && fmt.bits === 16 ? 'pcm16'
            : fmt.codec === 1 && fmt.bits === 8 ? 'pcm8'
            : fmt.codec === 1 && fmt.bits === 24 ? 'pcm24'
            : fmt.codec === 1 && fmt.bits === 32 ? 'pcm32i'
            : fmt.codec === 3 && fmt.bits === 32 ? 'f32'
            : null;
        if (!kind) return null;
        const frameBytes = (fmt.bits / 8) * fmt.channels;
        return {
            channels: fmt.channels,
            rate: fmt.rate,
            bits: fmt.bits,
            dataStart,
            frames: Math.floor(dataLen / frameBytes),
            frameBytes,
            kind,
        };
    } catch { return null; }
};

const readPcmAt = (dv: DataView, kind: WavInfo['kind'], off: number): number => {
    switch (kind) {
        case 'pcm16': return dv.getInt16(off, true) / 32768;
        case 'pcm8': return (dv.getUint8(off) - 128) / 128;
        case 'pcm24': {
            const u = dv.getUint8(off) | (dv.getUint8(off + 1) << 8) | (dv.getUint8(off + 2) << 16);
            return (u >= 0x800000 ? u - 0x1000000 : u) / 8388608;
        }
        case 'pcm32i': return dv.getInt32(off, true) / 2147483648;
        default: return dv.getFloat32(off, true);
    }
};

export const readWavSample = (dv: DataView, info: WavInfo, f: number): number =>
    readPcmAt(dv, info.kind, info.dataStart + f * info.frameBytes);

export const decodeWavPcm = (buf: ArrayBuffer): { sampleRate: number; samples: Float32Array } | null => {
    const info = parseWavHeader(buf);
    if (!info) return null;
    try {
        const dv = new DataView(buf);
        const samples = new Float32Array(info.frames);
        for (let f = 0; f < info.frames; f++) samples[f] = readWavSample(dv, info, f);
        return { sampleRate: info.rate, samples };
    } catch { return null; }
};

export const readWavSampleCh = (dv: DataView, info: WavInfo, f: number, ch: number): number =>
    readPcmAt(dv, info.kind, info.dataStart + f * info.frameBytes + (info.bits / 8) * ch);

export const decodeWavPcmChannels = (buf: ArrayBuffer): { sampleRate: number; channels: Float32Array[] } | null => {
    const info = parseWavHeader(buf);
    if (!info) return null;
    try {
        const dv = new DataView(buf);
        const channels: Float32Array[] = [];
        for (let c = 0; c < info.channels; c++) {
            const samples = new Float32Array(info.frames);
            for (let f = 0; f < info.frames; f++) samples[f] = readWavSampleCh(dv, info, f, c);
            channels.push(samples);
        }
        return { sampleRate: info.rate, channels };
    } catch { return null; }
};
