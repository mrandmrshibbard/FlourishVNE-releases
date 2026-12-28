import type { VNProject } from '../types/project';
import { decodeSong } from './audioCodec/decode';
import { encodeM4a } from './audioCodec/m4a';
import { encodeOggOpus } from './audioCodec/oggOpus';
import { staticParticleFormat } from '../features/particles/images';
import { isPixelArt } from '../features/pixel-art/pixelArt';

export type ShrinkAudio = 'best' | 'smallest';
export type ShrinkImages = 'lossless' | 'smallest';
export type ShrinkTarget = 'web' | 'desktop' | 'android';
export interface ShrinkOptions { audio?: ShrinkAudio; images?: ShrinkImages; target: ShrinkTarget }
export interface ShrinkTally { files: number; converted: number; before: number; after: number }
export interface ShrinkStats { audio: ShrinkTally; images: ShrinkTally }
type Kind = keyof ShrinkStats;

export const emptyShrinkStats = (): ShrinkStats => ({ audio: { files: 0, converted: 0, before: 0, after: 0 }, images: { files: 0, converted: 0, before: 0, after: 0 } });

export function shrinkOptionsFor(project: VNProject, target: ShrinkTarget): ShrinkOptions | undefined {
    const b = project.buildOptions;
    const audio = b?.shrinkAudio === 'best' || b?.shrinkAudio === 'smallest' ? b.shrinkAudio : undefined;
    const chosen = b?.shrinkImages === 'lossless' || b?.shrinkImages === 'smallest' ? b.shrinkImages : undefined;
    const images = chosen && isPixelArt(project) ? 'lossless' : chosen;
    return audio || images ? { audio, images, target } : undefined;
}

const AUDIO_EXT = /^(ogg|oga|opus|mp3|wav|flac|m4a|aac)$/i;
const AUDIO_MIME = /^audio\/(ogg|opus|mpeg|mp3|wav|x-wav|wave|flac|x-flac|mp4|x-m4a|aac)$/i;
export function shrinkKind(extOrMime: string): Kind | undefined {
    const v = extOrMime.toLowerCase();
    if (AUDIO_EXT.test(v) || AUDIO_MIME.test(v)) return 'audio';
    if (v === 'png' || v === 'image/png') return 'images';
    return undefined;
}

export function shrinkVariant(kind: Kind, o: ShrinkOptions): string | undefined {
    if (kind === 'audio') {
        if (!o.audio) return;
        return o.target === 'web' ? (o.audio === 'best' ? 'aac-128' : 'aac-96') : (o.audio === 'best' ? 'opus-96' : 'opus-64');
    }
    if (!o.images) return;
    return o.images === 'lossless' ? 'webp-lossless' : 'webp-90';
}

export const SHRINK_VERSION = 3;
const cacheKey = (variant: string) => `${variant}-v${SHRINK_VERSION}`;

export const worthShrinking = (before: number, after: number) => after > 0 && after <= before * 0.9;

const MIME: Record<string, string> = { ogg: 'audio/ogg', m4a: 'audio/mp4', webp: 'image/webp' };
export const shrinkMime = (ext: string) => MIME[ext] ?? 'application/octet-stream';

export async function convertForBuild(bytes: Uint8Array, variant: string): Promise<{ bytes: Uint8Array; ext: string } | null> {
    try {
        if (variant.startsWith('opus-') || variant.startsWith('aac-')) {
            const decoded = await decodeSong(bytes.slice().buffer);
            if (!decoded.ok) return null;
            const { channels, sampleRate } = decoded.song;
            const kbps = Number(variant.split('-')[1]) * 1000;
            if (variant.startsWith('opus-')) {
                const out = await encodeOggOpus(channels, sampleRate, { stereo: kbps, mono: kbps / 2 });
                return out ? { bytes: out, ext: 'ogg' } : null;
            }
            const out = await encodeM4a(channels, sampleRate, { stereo: kbps, mono: 96000 });
            return out ? { bytes: out, ext: 'm4a' } : null;
        }
        if (variant.startsWith('webp-')) {
            if (staticParticleFormat(bytes) !== 'png') return null;
            const OC = (globalThis as any).OffscreenCanvas;
            if (!OC || typeof createImageBitmap !== 'function') return null;
            const bitmap = await createImageBitmap(new Blob([bytes as BlobPart], { type: 'image/png' }), { premultiplyAlpha: 'none' } as ImageBitmapOptions);
            try {
                const canvas = new OC(bitmap.width, bitmap.height), ctx = canvas.getContext('2d');
                if (!ctx) return null;
                ctx.drawImage(bitmap, 0, 0);
                const blob: Blob = await canvas.convertToBlob({ type: 'image/webp', quality: variant === 'webp-lossless' ? 1 : 0.9 });
                if (blob.type !== 'image/webp') return null;
                return { bytes: new Uint8Array(await blob.arrayBuffer()), ext: 'webp' };
            } finally { bitmap.close?.(); }
        }
    } catch {  }
    return null;
}

const api = () => (typeof window !== 'undefined' ? (window as any).electronAPI : undefined);
const tally = (stats: ShrinkStats | undefined, kind: Kind, before: number, after: number, converted: boolean) => {
    if (!stats) return;
    const t = stats[kind]; t.files++; t.before += before; t.after += after; if (converted) t.converted++;
};

export type ShrunkFile = { ext: string; cacheRel?: string; bytes?: Uint8Array } | null;

export async function shrinkStoredFile(store: string, rel: string, o: ShrinkOptions, stats: ShrinkStats | undefined, readSource: () => Promise<Uint8Array>): Promise<ShrunkFile> {
    const ext = rel.match(/\.([a-zA-Z0-9]+)$/)?.[1] ?? '';
    const kind = shrinkKind(ext), variant = kind && shrinkVariant(kind, o);
    if (!kind || !variant) return null;
    const a = api();
    if (a?.buildCacheLookup) {
        const hit = await a.buildCacheLookup(store, rel, cacheKey(variant)).catch(() => null);
        if (hit?.success && hit.hit) {
            const before = Number(hit.sourceSize) || 0;
            if (hit.kept) { tally(stats, kind, before, before, false); return null; }
            tally(stats, kind, before, Number(hit.size) || 0, true);
            return { ext: hit.ext, cacheRel: hit.cacheRel };
        }
    }
    const source = await readSource();
    const out = await convertForBuild(source, variant);
    if (!out || !worthShrinking(source.length, out.bytes.length)) {
        await a?.buildCachePut?.(store, rel, cacheKey(variant), undefined, undefined, true).catch(() => null);
        tally(stats, kind, source.length, source.length, false);
        return null;
    }
    tally(stats, kind, source.length, out.bytes.length, true);
    const saved = await a?.buildCachePut?.(store, rel, cacheKey(variant), out.ext, out.bytes, false).catch(() => null);
    return saved?.success && saved.cacheRel ? { ext: out.ext, cacheRel: saved.cacheRel, bytes: out.bytes } : { ext: out.ext, bytes: out.bytes };
}

async function sha256Hex(bytes: Uint8Array): Promise<string> {
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes as BufferSource));
    return Array.from(digest, b => b.toString(16).padStart(2, '0')).join('');
}
function dataUrlBytes(url: string): Uint8Array | null {
    const comma = url.indexOf(',');
    if (comma < 0 || !url.slice(0, comma).includes(';base64')) return null;
    try { return Uint8Array.from(atob(url.slice(comma + 1)), c => c.charCodeAt(0)); } catch { return null; }
}
function toDataUrl(bytes: Uint8Array, mime: string): string {
    let binary = '';
    for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return `data:${mime};base64,${btoa(binary)}`;
}

export async function shrinkEmbeddedMedia(project: VNProject, o: ShrinkOptions, stats: ShrinkStats | undefined, onStep?: (done: number) => void): Promise<void> {
    const done = new Map<string, string>();
    let count = 0;
    const handle = async (value: string): Promise<string> => {
        if (!value.startsWith('data:')) return value;
        const previous = done.get(value);
        if (previous !== undefined) return previous;
        const mime = value.slice(5, value.indexOf(';'));
        const kind = shrinkKind(mime), variant = kind && shrinkVariant(kind, o);
        if (!kind || !variant) return value;
        const bytes = dataUrlBytes(value);
        if (!bytes || !bytes.length) return value;
        let result = value;
        const a = api(), store = project.id, rel = a?.buildCacheLookup ? 'embedded/' + await sha256Hex(bytes) : '';
        const hit = rel ? await a.buildCacheLookup(store, rel, cacheKey(variant)).catch(() => null) : null;
        if (hit?.success && hit.hit && !hit.kept) {
            const read = await a.buildCacheRead(store, hit.cacheRel).catch(() => null);
            if (read?.success && read.data) { result = toDataUrl(new Uint8Array(read.data), shrinkMime(hit.ext)); tally(stats, kind, bytes.length, read.data.byteLength ?? read.data.length, true); }
        } else if (hit?.success && hit.hit && hit.kept) {
            tally(stats, kind, bytes.length, bytes.length, false);
        } else {
            const out = await convertForBuild(bytes, variant);
            if (out && worthShrinking(bytes.length, out.bytes.length)) {
                result = toDataUrl(out.bytes, shrinkMime(out.ext));
                tally(stats, kind, bytes.length, out.bytes.length, true);
                if (rel) await a.buildCachePut(store, rel, cacheKey(variant), out.ext, out.bytes, false).catch(() => null);
            } else {
                tally(stats, kind, bytes.length, bytes.length, false);
                if (rel) await a.buildCachePut(store, rel, cacheKey(variant), undefined, undefined, true).catch(() => null);
            }
        }
        done.set(value, result);
        onStep?.(++count);
        return result;
    };
    const walk = async (node: any): Promise<void> => {
        if (!node || typeof node !== 'object') return;
        for (const key of Object.keys(node)) {
            if (typeof node[key] === 'string') node[key] = await handle(node[key]);
            else await walk(node[key]);
        }
    };
    await walk(project);
}

export function shrinkSaved(t: ShrinkTally): number { return Math.max(0, t.before - t.after); }
