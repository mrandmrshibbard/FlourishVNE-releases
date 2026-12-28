import { ImportedDoc, ImportedLayer, ImportWarning } from './types';
import { SheetDescriptor, SheetFrame, SheetTag } from './sheetFormats';

export interface SheetSourceOptions {
    detectEmpty?: boolean;
}

const contentSize = (f: SheetFrame) => f.rotated
    ? { w: f.frame.h, h: f.frame.w }
    : { w: f.frame.w, h: f.frame.h };

export async function readSheetSource(
    image: File,
    desc: SheetDescriptor,
    opts: SheetSourceOptions = {},
): Promise<ImportedDoc> {
    const atlas = await createImageBitmap(image).catch(() => null);
    if (!atlas) throw new Error("We couldn't read that sheet picture.");

    let unionW = 0, unionH = 0;
    for (const f of desc.frames) {
        unionW = Math.max(unionW, f.canvas.w);
        unionH = Math.max(unionH, f.canvas.h);
    }
    if (unionW < 1 || unionH < 1) {
        atlas.close();
        throw new Error("That sheet file doesn't describe any frames we can use.");
    }

    const docWarnings: ImportWarning[] = [];
    if (desc.frames.some(f => f.canvas.w !== unionW || f.canvas.h !== unionH)) {
        docWarnings.push({
            code: 'size-mismatch', severity: 'warn',
            message: 'Not all frames are the same size. Smaller frames will stand on the bottom edge, centered — check they line up the way you expect.',
        });
    }

    const emptyKeys = new Set<string>();
    if (opts.detectEmpty) {
        try {
            const scan = document.createElement('canvas');
            scan.width = atlas.width; scan.height = atlas.height;
            const sctx = scan.getContext('2d', { willReadFrequently: true })!;
            sctx.drawImage(atlas, 0, 0);
            for (const f of desc.frames) {
                const r = f.frame;
                if (r.w < 1 || r.h < 1 || r.x + r.w > atlas.width || r.y + r.h > atlas.height) continue;
                const data = sctx.getImageData(r.x, r.y, r.w, r.h).data;
                let hasPixel = false;
                for (let i = 3; i < data.length; i += 4) {
                    if (data[i] !== 0) { hasPixel = true; break; }
                }
                if (!hasPixel) emptyKeys.add(`sheet-${f.index}`);
            }
            scan.width = scan.height = 0;
        } catch {  }
    }

    const thumbCache = new Map<string, string>();

    const cropFrame = async (f: SheetFrame): Promise<ImageBitmap> => {
        const { w: cw, h: ch } = contentSize(f);
        if (!f.rotated) {
            return createImageBitmap(atlas, f.frame.x, f.frame.y, f.frame.w, f.frame.h);
        }
        const c = document.createElement('canvas');
        c.width = cw; c.height = ch;
        const ctx = c.getContext('2d')!;
        ctx.translate(0, ch);
        ctx.rotate(-Math.PI / 2);
        ctx.drawImage(atlas, f.frame.x, f.frame.y, f.frame.w, f.frame.h, 0, 0, f.frame.w, f.frame.h);
        const bmp = await createImageBitmap(c);
        c.width = c.height = 0;
        return bmp;
    };

    const layers: ImportedLayer[] = desc.frames.map(f => {
        const key = `sheet-${f.index}`;
        const { w: cw, h: ch } = contentSize(f);
        const extraX = Math.round((unionW - f.canvas.w) / 2);
        const extraY = unionH - f.canvas.h;
        const warnings: ImportWarning[] = emptyKeys.has(key)
            ? [{ code: 'empty-layer', severity: 'info', message: `"${f.name}" looks empty — it was left out. Tick it to include it anyway.`, layerName: f.name }]
            : [];
        return {
            key,
            name: f.name,
            groupPath: [],
            visible: true,
            opacity: 1,
            blendMode: 'normal',
            rect: { x: extraX + f.sourceOffset.x, y: extraY + f.sourceOffset.y, w: cw, h: ch },
            order: f.index,
            getSource: () => cropFrame(f),
            async getThumbnail(maxPx = 96) {
                const cached = thumbCache.get(key);
                if (cached) return cached;
                const bmp = await cropFrame(f);
                const s = Math.min(1, maxPx / Math.max(bmp.width, bmp.height));
                const c = document.createElement('canvas');
                c.width = Math.max(1, Math.round(bmp.width * s));
                c.height = Math.max(1, Math.round(bmp.height * s));
                c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
                bmp.close();
                const url = await new Promise<string>((res, rej) =>
                    c.toBlob(b => (b ? res(URL.createObjectURL(b)) : rej(new Error('thumbnail'))), 'image/png'));
                c.width = c.height = 0;
                thumbCache.set(key, url);
                return url;
            },
            release() {  },
            warnings,
        };
    });

    return {
        kind: 'sheet',
        width: unionW,
        height: unionH,
        layers,
        warnings: docWarnings,
        sheet: {
            tags: desc.tags,
            hasDurations: desc.frames.some(f => (f.durationMs ?? 0) > 0),
            frameDurationsMs: desc.frames.map(f => f.durationMs ?? 0),
        },
        dispose() {
            atlas.close();
            for (const url of thumbCache.values()) URL.revokeObjectURL(url);
            thumbCache.clear();
        },
    };
}

export type { SheetTag };
