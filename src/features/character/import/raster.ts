import { AlphaMask, ImportedDoc, ImportedLayer } from './types';

const LOW_MEMORY_MPIX = 30;

export function computeResizeTarget(
    docW: number, docH: number,
    game: { width: number; height: number } | undefined,
    headroom = 1,
): { width: number; height: number } | null {
    if (!game?.width || !game?.height) return null;
    const s = Math.min(1, (game.width * headroom) / docW, (game.height * headroom) / docH);
    if (s >= 1) return null;
    const width = Math.max(2, Math.round(docW * s / 2) * 2);
    const height = Math.max(2, Math.round(docH * s / 2) * 2);
    return { width, height };
}

function applyAlphaIntersect(pctx: CanvasRenderingContext2D, w: number, h: number, m: AlphaMask): void {
    const s = document.createElement('canvas');
    s.width = w; s.height = h;
    const sctx = s.getContext('2d', { willReadFrequently: m.kind === 'luminance' })!;

    if (m.kind === 'luminance') {
        sctx.fillStyle = m.defaultColor === 255 ? '#fff' : '#000';
        sctx.fillRect(0, 0, w, h);
        sctx.drawImage(m.src, m.rect.x, m.rect.y);
        const id = sctx.getImageData(0, 0, w, h);
        const d = id.data;
        for (let i = 0; i < d.length; i += 4) d[i + 3] = d[i];
        sctx.putImageData(id, 0, 0);
    } else {
        sctx.drawImage(m.src, m.rect.x, m.rect.y);
    }

    pctx.globalCompositeOperation = 'destination-in';
    pctx.drawImage(s, 0, 0);
    pctx.globalCompositeOperation = 'source-over';
    s.width = s.height = 0;
}

export interface RasterOptions {
    resizeTo: { width: number; height: number } | null;
    crisp?: boolean;
    applyMasks?: boolean;
    signal?: AbortSignal;
    onProgress?: (done: number, total: number, name: string) => void;
}

export async function rasterizeLayers(
    doc: ImportedDoc,
    layers: ImportedLayer[],
    opts: RasterOptions,
    emit: (layer: ImportedLayer, file: File) => Promise<void>,
): Promise<void> {
    const applyMasks = opts.applyMasks !== false;
    const target = opts.resizeTo;
    const scale = target ? target.width / doc.width : 1;
    const lowMem = (doc.width * doc.height) / 1e6 > LOW_MEMORY_MPIX;
    const resizeQuality: ResizeQuality = opts.crisp ? 'pixelated' : 'high';

    const padW = lowMem && target ? target.width : doc.width;
    const padH = lowMem && target ? target.height : doc.height;

    const pad = document.createElement('canvas');
    pad.width = padW; pad.height = padH;
    const pctx = pad.getContext('2d', { alpha: true })!;

    const needsOut = !!target && !lowMem;
    const out = needsOut ? document.createElement('canvas') : null;
    if (out && target) { out.width = target.width; out.height = target.height; }
    const octx = out?.getContext('2d') ?? null;
    if (octx) octx.imageSmoothingQuality = 'high';

    try {
        let done = 0;
        for (const layer of layers) {
            if (opts.signal?.aborted) throw new DOMException('Import cancelled', 'AbortError');
            opts.onProgress?.(done, layers.length, layer.name);

            if (layer.originalFile && !target
                && layer.rect.x === 0 && layer.rect.y === 0
                && layer.rect.w === doc.width && layer.rect.h === doc.height
                && layer.opacity === 1) {
                await emit(layer, layer.originalFile);
                layer.release();
                done++;
                continue;
            }

            const bmp = await layer.getSource();

            pctx.setTransform(1, 0, 0, 1, 0, 0);
            pctx.clearRect(0, 0, padW, padH);
            pctx.globalCompositeOperation = 'source-over';
            pctx.globalAlpha = layer.opacity;

            if (lowMem && target) {
                const sw = Math.max(1, Math.round(layer.rect.w * scale));
                const sh = Math.max(1, Math.round(layer.rect.h * scale));
                const small = await createImageBitmap(bmp as any, { resizeWidth: sw, resizeHeight: sh, resizeQuality });
                pctx.drawImage(small, layer.rect.x * scale, layer.rect.y * scale);
                small.close();
            } else {
                pctx.drawImage(bmp, layer.rect.x, layer.rect.y);
            }

            pctx.globalAlpha = 1;
            if (typeof ImageBitmap !== 'undefined' && bmp instanceof ImageBitmap) bmp.close();

            if (applyMasks && layer.getAlphaMask) {
                const m = await layer.getAlphaMask();
                if (m) applyAlphaIntersect(pctx, padW, padH, m);
            }
            layer.release();

            let encodeFrom: HTMLCanvasElement = pad;
            if (out && octx && target) {
                const small = await createImageBitmap(pad, {
                    resizeWidth: target.width, resizeHeight: target.height, resizeQuality,
                });
                octx.clearRect(0, 0, out.width, out.height);
                octx.drawImage(small, 0, 0);
                small.close();
                encodeFrom = out;
            }

            const blob = await new Promise<Blob | null>(r => encodeFrom.toBlob(r, 'image/png'));
            if (!blob) throw new Error(`Could not save the layer "${layer.name}".`);
            await emit(layer, new File([blob], `${layer.key}.png`, { type: 'image/png' }));

            done++;
            opts.onProgress?.(done, layers.length, layer.name);
        }
    } finally {
        pad.width = pad.height = 0;
        if (out) { out.width = out.height = 0; }
    }
}
