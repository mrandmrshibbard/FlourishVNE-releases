import { VNContentBox } from '../types';

const cache = new Map<string, VNContentBox | null>();

const MAX_SAMPLE = 512;

export interface AlphaBoundsOptions {
    alphaThreshold?: number;
    boxAspect?: number;
}

export async function computeAlphaBounds(url: string, opts: AlphaBoundsOptions = {}): Promise<VNContentBox | null> {
    const alphaThreshold = opts.alphaThreshold ?? 10;
    const boxAspect = opts.boxAspect;
    if (!url) return null;
    const key = `${alphaThreshold}|${boxAspect ?? 'img'}|${url}`;
    if (cache.has(key)) return cache.get(key) ?? null;

    const result = await new Promise<VNContentBox | null>((resolve) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
            try {
                const iw = img.naturalWidth || img.width;
                const ih = img.naturalHeight || img.height;
                if (!iw || !ih) { resolve(null); return; }
                const scale = Math.min(1, MAX_SAMPLE / Math.max(iw, ih));
                const w = Math.max(1, Math.round(iw * scale));
                const h = Math.max(1, Math.round(ih * scale));
                const canvas = document.createElement('canvas');
                canvas.width = w; canvas.height = h;
                const ctx = canvas.getContext('2d', { willReadFrequently: true });
                if (!ctx) { resolve(null); return; }
                ctx.drawImage(img, 0, 0, w, h);
                const data = ctx.getImageData(0, 0, w, h).data;
                let minX = w, minY = h, maxX = -1, maxY = -1;
                for (let y = 0; y < h; y++) {
                    for (let x = 0; x < w; x++) {
                        const a = data[(y * w + x) * 4 + 3];
                        if (a > alphaThreshold) {
                            if (x < minX) minX = x;
                            if (x > maxX) maxX = x;
                            if (y < minY) minY = y;
                            if (y > maxY) maxY = y;
                        }
                    }
                }
                if (maxX < 0) { resolve(null); return; }
                const imgBox = {
                    left: minX / w,
                    top: minY / h,
                    right: 1 - (maxX + 1) / w,
                    bottom: 1 - (maxY + 1) / h,
                };
                if (!boxAspect || boxAspect <= 0) { resolve(imgBox); return; }
                const imageAspect = iw / ih;
                let rWFrac: number, rHFrac: number;
                if (imageAspect > boxAspect) { rWFrac = 1; rHFrac = boxAspect / imageAspect; }
                else { rHFrac = 1; rWFrac = imageAspect / boxAspect; }
                const offX = (1 - rWFrac) / 2;
                const offY = (1 - rHFrac) / 2;
                resolve({
                    left: offX + imgBox.left * rWFrac,
                    right: offX + imgBox.right * rWFrac,
                    top: offY + imgBox.top * rHFrac,
                    bottom: offY + imgBox.bottom * rHFrac,
                });
            } catch {
                resolve(null);
            }
        };
        img.onerror = () => resolve(null);
        img.src = url;
    });

    cache.set(key, result);
    return result;
}

export function isMeaningfulBox(b: VNContentBox | null | undefined): boolean {
    if (!b) return false;
    return b.left > 0.005 || b.top > 0.005 || b.right > 0.005 || b.bottom > 0.005;
}
