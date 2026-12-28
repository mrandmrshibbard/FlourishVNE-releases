
import type { Rect } from './types';

export interface SheetFrame {
    name: string;
    index: number;
    frame: Rect;
    rotated: boolean;
    sourceOffset: { x: number; y: number };
    canvas: { w: number; h: number };
    durationMs?: number;
}

export interface SheetTag {
    name: string;
    from: number;
    to: number;
    direction: 'forward' | 'reverse' | 'pingpong';
}

export interface SheetDescriptor {
    frames: SheetFrame[];
    tags: SheetTag[];
    imageName?: string;
}

export class SheetParseError extends Error {
    code: 'not-json' | 'not-a-sheet' | 'no-frames' | 'multipack';
    constructor(code: SheetParseError['code'], message: string) {
        super(message);
        this.code = code;
        this.name = 'SheetParseError';
    }
}

const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

function readFrameEntry(name: string, raw: any): Omit<SheetFrame, 'index'> | null {
    const f = raw?.frame;
    if (!f || !num(f.x) || !num(f.y) || !num(f.w) || !num(f.h)) return null;
    const rotated = raw.rotated === true;
    const src = raw.spriteSourceSize;
    const canvas = raw.sourceSize;
    return {
        name: name.replace(/\.[a-z0-9]+$/i, ''),
        frame: rotated ? { x: f.x, y: f.y, w: f.h, h: f.w } : { x: f.x, y: f.y, w: f.w, h: f.h },
        rotated,
        sourceOffset: { x: num(src?.x) ? src.x : 0, y: num(src?.y) ? src.y : 0 },
        canvas: {
            w: num(canvas?.w) ? canvas.w : f.w,
            h: num(canvas?.h) ? canvas.h : f.h,
        },
        ...(num(raw.duration) && raw.duration > 0 ? { durationMs: raw.duration } : {}),
    };
}

function readTags(meta: any, frameCount: number): SheetTag[] {
    const rawTags = Array.isArray(meta?.frameTags) ? meta.frameTags : [];
    const tags: SheetTag[] = [];
    for (const t of rawTags) {
        if (typeof t?.name !== 'string' || !num(t.from) || !num(t.to)) continue;
        const from = Math.max(0, Math.min(frameCount - 1, Math.floor(t.from)));
        const to = Math.max(0, Math.min(frameCount - 1, Math.floor(t.to)));
        if (from > to) continue;
        const direction: SheetTag['direction'] =
            t.direction === 'reverse' ? 'reverse'
                : (t.direction === 'pingpong' || t.direction === 'pingpong_reverse') ? 'pingpong'
                    : 'forward';
        tags.push({ name: t.name, from, to, direction });
    }
    return tags;
}

export function parseSheetJson(text: string): SheetDescriptor {
    let obj: any;
    try {
        obj = JSON.parse(text);
    } catch {
        throw new SheetParseError('not-json', "That file isn't a readable JSON file.");
    }

    const framesRaw = obj?.frames;
    const isHash = framesRaw && typeof framesRaw === 'object' && !Array.isArray(framesRaw);
    const isArray = Array.isArray(framesRaw);
    if (!isHash && !isArray) {
        throw new SheetParseError('not-a-sheet',
            "We couldn't understand that file. We can read sheet files exported from TexturePacker or Aseprite.");
    }

    if (Array.isArray(obj?.meta?.related_multi_packs) && obj.meta.related_multi_packs.length > 0) {
        throw new SheetParseError('multipack',
            'This sheet is split across several picture files. Export it as a single sheet and try again.');
    }

    let entries: Array<Omit<SheetFrame, 'index'>>;
    if (isArray) {
        entries = framesRaw
            .map((raw: any) => readFrameEntry(typeof raw?.filename === 'string' ? raw.filename : '', raw))
            .filter(Boolean) as Array<Omit<SheetFrame, 'index'>>;
    } else {
        entries = Object.entries(framesRaw)
            .map(([name, raw]) => readFrameEntry(name, raw))
            .filter(Boolean) as Array<Omit<SheetFrame, 'index'>>;
        entries.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }));
    }

    if (entries.length === 0) {
        throw new SheetParseError('no-frames',
            "That sheet file doesn't describe any frames we can use.");
    }

    const frames: SheetFrame[] = entries.map((e, i) => {
        const name = e.name.trim() || `Frame ${i + 1}`;
        return { ...e, name, index: i };
    });

    return {
        frames,
        tags: readTags(obj?.meta, frames.length),
        ...(typeof obj?.meta?.image === 'string' && obj.meta.image ? { imageName: obj.meta.image } : {}),
    };
}

export function gridDescriptor(imgW: number, imgH: number, cols: number, rows: number): SheetDescriptor {
    const c = Math.max(1, Math.floor(cols));
    const r = Math.max(1, Math.floor(rows));
    const w = Math.floor(imgW / c);
    const h = Math.floor(imgH / r);
    const frames: SheetFrame[] = [];
    if (w < 1 || h < 1) return { frames, tags: [] };
    for (let row = 0; row < r; row++) {
        for (let col = 0; col < c; col++) {
            const index = row * c + col;
            frames.push({
                name: `Frame ${index + 1}`,
                index,
                frame: { x: col * w, y: row * h, w, h },
                rotated: false,
                sourceOffset: { x: 0, y: 0 },
                canvas: { w, h },
            });
        }
    }
    return { frames, tags: [] };
}

export function frameOrderForTag(tag: SheetTag, allFrames: number): number[] {
    const from = Math.max(0, Math.min(allFrames - 1, tag.from));
    const to = Math.max(0, Math.min(allFrames - 1, tag.to));
    if (from > to) return [];
    const forward: number[] = [];
    for (let i = from; i <= to; i++) forward.push(i);
    if (tag.direction === 'reverse') return forward.slice().reverse();
    if (tag.direction === 'pingpong' && forward.length > 2) {
        return [...forward, ...forward.slice(1, -1).reverse()];
    }
    return forward;
}
