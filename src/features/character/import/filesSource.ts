import { ImportedDoc, ImportedLayer, ImportWarning } from './types';

const isImage = (f: File) => f.type.startsWith('image/') || /\.(png|webp|jpe?g|gif)$/i.test(f.name);

function groupPathOf(f: File, rootPrefix: string): string[] {
    const rel: string = (f as any).webkitRelativePath || '';
    if (!rel) return [];
    const segs = rel.split('/').slice(0, -1);
    if (rootPrefix && segs[0] === rootPrefix) segs.shift();
    return segs;
}

async function probeSize(file: File): Promise<{ w: number; h: number }> {
    const bmp = await createImageBitmap(file);
    const out = { w: bmp.width, h: bmp.height };
    bmp.close();
    return out;
}

export async function readFilesSource(input: File[]): Promise<ImportedDoc> {
    const files = input.filter(isImage);
    const warnings: ImportWarning[] = [];
    if (!files.length) throw new Error('None of those files are images.');

    const firstRel: string = (files[0] as any).webkitRelativePath || '';
    const rootPrefix = firstRel.includes('/') ? firstRel.split('/')[0] : '';

    const sizes = await Promise.all(files.map(probeSize));

    const tally = new Map<string, number>();
    sizes.forEach(s => tally.set(`${s.w}x${s.h}`, (tally.get(`${s.w}x${s.h}`) ?? 0) + 1));
    const [modal] = [...tally.entries()].sort((a, b) => b[1] - a[1]);
    const [docW, docH] = modal[0].split('x').map(Number);

    const thumbUrls: string[] = [];

    const layers: ImportedLayer[] = files.map((file, i) => {
        const size = sizes[i];
        const w: ImportWarning[] = [];

        if (/^image\/jpe?g$/.test(file.type)) {
            w.push({
                code: 'no-alpha', severity: 'warn', layerName: file.name,
                message: `"${file.name}" is a JPEG, which can't have transparency — it will import as a solid rectangle and hide everything behind it. Save it as a PNG.`,
            });
        }
        const aspect = size.w / size.h, docAspect = docW / docH;
        if (Math.abs(aspect - docAspect) / docAspect > 0.01) {
            w.push({
                code: 'size-mismatch', severity: 'warn', layerName: file.name,
                message: `"${file.name}" is ${size.w}×${size.h}, a different shape from the rest (${docW}×${docH}). It may not line up with the other layers.`,
            });
        }

        let thumb: string | null = null;
        return {
            key: `f${i}`,
            name: file.name,
            groupPath: groupPathOf(file, rootPrefix),
            visible: true,
            opacity: 1,
            blendMode: 'normal',
            rect: { x: 0, y: 0, w: size.w, h: size.h },
            order: i,
            getSource: () => createImageBitmap(file),
            getThumbnail: async () => {
                if (!thumb) { thumb = URL.createObjectURL(file); thumbUrls.push(thumb); }
                return thumb;
            },
            originalFile: file,
            release: () => {  },
            warnings: w,
        } satisfies ImportedLayer;
    });

    return {
        kind: 'files',
        width: docW,
        height: docH,
        layers,
        warnings,
        dispose: () => { thumbUrls.forEach(URL.revokeObjectURL); thumbUrls.length = 0; },
    };
}
