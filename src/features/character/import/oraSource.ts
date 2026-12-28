import JSZip from 'jszip';
import { ImportedDoc, ImportedLayer, ImportWarning } from './types';

const ORA_CHILDREN_TOP_FIRST = true;

interface OraNode {
    src: string; name: string; groupPath: string[];
    x: number; y: number; visible: boolean; opacity: number; composite: string;
}

function walk(el: Element, path: string[], off: { x: number; y: number }, vis: boolean, op: number, out: OraNode[]) {
    const kids = Array.from(el.children);
    for (const k of (ORA_CHILDREN_TOP_FIRST ? [...kids].reverse() : kids)) {
        const x = off.x + Number(k.getAttribute('x') || 0);
        const y = off.y + Number(k.getAttribute('y') || 0);
        const visible = vis && (k.getAttribute('visibility') ?? 'visible') !== 'hidden';
        const opacity = op * (k.hasAttribute('opacity') ? Number(k.getAttribute('opacity')) : 1);
        const name = k.getAttribute('name') || 'Layer';

        if (k.tagName === 'stack') {
            walk(k, [...path, name], { x, y }, visible, opacity, out);
            continue;
        }
        if (k.tagName !== 'layer') continue;
        const src = k.getAttribute('src');
        if (!src) continue;
        out.push({
            src, name, groupPath: path, x, y, visible, opacity,
            composite: k.getAttribute('composite-op') || 'svg:src-over',
        });
    }
}

export async function readOraSource(file: File): Promise<ImportedDoc> {
    const zip = await JSZip.loadAsync(file);
    const stackFile = zip.file('stack.xml');
    if (!stackFile) throw new Error("That .ora file has no stack.xml — it may be corrupt.");

    const xml = await stackFile.async('string');
    const parsed = new DOMParser().parseFromString(xml, 'application/xml');
    if (parsed.querySelector('parsererror')) throw new Error("That .ora file's layer list is corrupt.");

    const image = parsed.documentElement;
    const width = Number(image.getAttribute('w') || 0);
    const height = Number(image.getAttribute('h') || 0);
    if (!width || !height) throw new Error("That .ora file doesn't say how big it is.");

    const nodes: OraNode[] = [];
    const rootStack = image.querySelector('stack');
    if (rootStack) walk(rootStack, [], { x: 0, y: 0 }, true, 1, nodes);
    if (!nodes.length) throw new Error('That .ora file has no layers.');

    const warnings: ImportWarning[] = [];
    const thumbUrls: string[] = [];

    const layers: ImportedLayer[] = nodes.map((n, i) => {
        const w: ImportWarning[] = [];
        if (n.composite !== 'svg:src-over') {
            w.push({
                code: 'blend-mode', severity: 'warn', layerName: n.name,
                message: `"${n.name}" uses a blend mode. The game stacks layers normally, so it will look different here.`,
            });
        }

        let thumb: string | null = null;
        const blobOf = async () => {
            const f = zip.file(n.src);
            if (!f) throw new Error(`"${n.name}" is missing its image inside the .ora file.`);
            return f.async('blob');
        };

        return {
            key: `o${i}`,
            name: n.name,
            groupPath: n.groupPath,
            visible: n.visible,
            opacity: n.opacity,
            blendMode: n.composite === 'svg:src-over' ? 'normal' : n.composite,
            rect: { x: n.x, y: n.y, w: 0, h: 0 },
            order: i,
            getSource: async () => createImageBitmap(await blobOf()),
            getThumbnail: async () => {
                if (!thumb) { thumb = URL.createObjectURL(await blobOf()); thumbUrls.push(thumb); }
                return thumb;
            },
            release: () => {  },
            warnings: w,
        } satisfies ImportedLayer;
    });

    return {
        kind: 'ora',
        width, height, layers, warnings,
        dispose: () => { thumbUrls.forEach(URL.revokeObjectURL); thumbUrls.length = 0; },
    };
}
