
export interface ImageContentInsets {
    left: number;
    right: number;
    top: number;
    bottom: number;
}

const SIGNIFICANT = 0.01;

const SCAN_MAX = 160;

const cache = new Map<string, ImageContentInsets | null>();
const listeners = new Map<string, Array<() => void>>();

function computeInsets(img: HTMLImageElement): ImageContentInsets | null {
    const iw = img.naturalWidth, ih = img.naturalHeight;
    if (!iw || !ih) return null;
    const scale = Math.min(1, SCAN_MAX / Math.max(iw, ih));
    const w = Math.max(1, Math.round(iw * scale));
    const h = Math.max(1, Math.round(ih * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, w, h);
    const data = ctx.getImageData(0, 0, w, h).data;
    let minX = w, maxX = -1, minY = h, maxY = -1;
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            if (data[(y * w + x) * 4 + 3] > 8) {
                if (x < minX) minX = x;
                if (x > maxX) maxX = x;
                if (y < minY) minY = y;
                if (y > maxY) maxY = y;
            }
        }
    }
    if (maxX < 0) return null;
    const insets: ImageContentInsets = {
        left: minX / w,
        right: (w - 1 - maxX) / w,
        top: minY / h,
        bottom: (h - 1 - maxY) / h,
    };
    if (insets.left < SIGNIFICANT && insets.right < SIGNIFICANT && insets.top < SIGNIFICANT && insets.bottom < SIGNIFICANT) {
        return null;
    }
    return insets;
}

export function getImageContentInsets(url: string, onReady?: () => void): ImageContentInsets | null | undefined {
    if (cache.has(url)) return cache.get(url);
    if (listeners.has(url)) {
        if (onReady) listeners.get(url)!.push(onReady);
        return undefined;
    }
    listeners.set(url, onReady ? [onReady] : []);
    const settle = (result: ImageContentInsets | null) => {
        cache.set(url, result);
        const ls = listeners.get(url) || [];
        listeners.delete(url);
        ls.forEach(l => { try { l(); } catch {  } });
    };
    try {
        const img = new Image();
        img.onload = () => { try { settle(computeInsets(img)); } catch { settle(null); } };
        img.onerror = () => settle(null);
        img.src = url;
    } catch {
        settle(null);
    }
    return undefined;
}
