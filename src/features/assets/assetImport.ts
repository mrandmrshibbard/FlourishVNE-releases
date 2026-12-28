
export type AssetCategory = 'backgrounds' | 'images' | 'audio' | 'videos';
export type MediaKind = 'image' | 'video' | 'audio';
export type ImportChoice = 'keepBoth' | 'merge';

export interface ImportFile { name: string; type: string; size: number }
export interface ImportEntry<F extends ImportFile = ImportFile> { file: F; dir: string[] }
export interface ExistingAsset { name: string; path?: string; isPlaceholder?: boolean }


const AUDIO_EXT = ['mp3', 'wav', 'ogg', 'm4a', 'flac', 'aac', 'wma'];
const VIDEO_EXT = ['mp4', 'webm', 'mov', 'avi', 'mkv'];
const IMAGE_EXT = ['png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'svg', 'avif', 'jfif', 'apng', 'ico'];
const IMAGE_MIME_OK = /^image\/(png|jpeg|gif|webp|bmp|svg\+xml|avif|apng|x-icon|vnd\.microsoft\.icon)$/;
const SAVE_AS_PNG_EXT = ['psd', 'psb', 'ora', 'kra', 'clip', 'xcf', 'sai', 'sai2', 'procreate', 'ai', 'tif', 'tiff', 'heic', 'heif'];
const CHARACTER_IMPORT_EXT = ['psd', 'ora'];
const SYSTEM_FILES = ['thumbs.db', 'ehthumbs.db', 'ehthumbs_vista.db', 'desktop.ini', '.ds_store'];

export const extensionOf = (name: string) => (name.includes('.') ? name.split('.').pop()!.toLowerCase() : '');
export const displayStem = (name: string) => name.replace(/\.[^/.]+$/, '');

export type FileClass =
    | { kind: MediaKind }
    | { skip: 'system' }
    | { skip: 'unsupported'; saveAsPng: boolean };

export function classifyImportFile(file: Pick<ImportFile, 'name' | 'type'>): FileClass {
    const lower = file.name.toLowerCase();
    if (SYSTEM_FILES.includes(lower) || lower.startsWith('.') || lower.startsWith('~$')) return { skip: 'system' };
    const ext = extensionOf(file.name);
    const mime = (file.type || '').toLowerCase();
    if (SAVE_AS_PNG_EXT.includes(ext)) return { skip: 'unsupported', saveAsPng: true };
    if (mime.startsWith('audio/') || AUDIO_EXT.includes(ext)) return { kind: 'audio' };
    if (mime.startsWith('video/') || VIDEO_EXT.includes(ext)) return { kind: 'video' };
    if (IMAGE_EXT.includes(ext) || IMAGE_MIME_OK.test(mime)) return { kind: 'image' };
    return { skip: 'unsupported', saveAsPng: false };
}

export function categoryForKind(kind: MediaKind, viewed?: AssetCategory): AssetCategory {
    const fits = (viewed === 'backgrounds' || viewed === 'images') ? kind === 'image' || kind === 'video'
        : viewed === 'audio' ? kind === 'audio'
        : viewed === 'videos' ? kind === 'video' : false;
    if (fits) return viewed!;
    return kind === 'audio' ? 'audio' : kind === 'video' ? 'videos' : 'images';
}


export const joinPath = (...parts: string[]) => parts.filter(Boolean).join('/');
const same = (a: string, b: string) => a.localeCompare(b, undefined, { sensitivity: 'accent' }) === 0;
const parentOf = (path: string) => path.split('/').slice(0, -1).join('/');
const lastOf = (path: string) => path.split('/').pop() || '';

export function folderPaths(assets: ExistingAsset[]): string[] {
    const out = new Set<string>();
    for (const a of assets) {
        const parts = (a.path || '').split('/').filter(Boolean);
        for (let i = 1; i <= parts.length; i++) out.add(parts.slice(0, i).join('/'));
    }
    return [...out];
}

const findFolder = (folders: string[], path: string) => folders.find(f => same(f, path));
const realAssets = (assets: ExistingAsset[]) => assets.filter(a => !a.isPlaceholder && a.name !== '.folder_marker');

export function numberedName(name: string, taken: (candidate: string) => boolean): string {
    for (let n = 1; ; n++) { const c = `${name} (${n})`; if (!taken(c)) return c; }
}


export interface PlannedFile<F extends ImportFile = ImportFile> { file: F; category: AssetCategory; kind: MediaKind; dir: string[]; stem: string }

export interface ImportPlan<F extends ImportFile = ImportFile> {
    basePath: string;
    viewed: AssetCategory;
    files: PlannedFile<F>[];
    emptyDirs: string[][];
    clashingFolders: string[];
    clashingFiles: string[];
    mergeSkips: string[];
    unsupported: string[];
    saveAsPngExts: string[];
    layeredArt: boolean;
}

export function planImport<F extends ImportFile>(args: {
    entries: ImportEntry<F>[];
    dirs?: string[][];
    basePath: string;
    viewed: AssetCategory;
    existing: Record<AssetCategory, ExistingAsset[]>;
}): ImportPlan<F> {
    const { entries, basePath, viewed, existing } = args;
    const files: PlannedFile<F>[] = [];
    const unsupported: string[] = [];
    const exts = new Set<string>();
    for (const e of entries) {
        const c = classifyImportFile(e.file);
        if ('kind' in c) files.push({ file: e.file, kind: c.kind, category: categoryForKind(c.kind, viewed), dir: e.dir, stem: displayStem(e.file.name) });
        else if (c.skip === 'unsupported') { unsupported.push(e.file.name); if (c.saveAsPng) exts.add('.' + extensionOf(e.file.name)); }
    }
    const usedDir = (d: string[]) => files.some(f => d.every((p, i) => f.dir[i] === p));
    const emptyDirs = (args.dirs || []).filter(d => !usedDir(d) && !(args.dirs || []).some(o => o.length > d.length && d.every((p, i) => o[i] === p)));

    const tops = new Map<string, Set<AssetCategory>>();
    for (const f of files) if (f.dir.length) { if (!tops.has(f.dir[0])) tops.set(f.dir[0], new Set()); tops.get(f.dir[0])!.add(f.category); }
    for (const d of emptyDirs) { if (!tops.has(d[0])) tops.set(d[0], new Set()); tops.get(d[0])!.add(viewed); }
    const folders = Object.fromEntries((Object.keys(existing) as AssetCategory[]).map(c => [c, folderPaths(existing[c] || [])])) as Record<AssetCategory, string[]>;
    const clashingFolders = [...tops].filter(([name, cats]) => [...cats].some(c => findFolder(folders[c], joinPath(basePath, name)))).map(([name]) => name);

    const nameTakenAt = (c: AssetCategory, path: string, stem: string) =>
        realAssets(existing[c] || []).some(a => same(a.path || '', path) && same(a.name, stem));
    const clashingFiles = files.filter(f => !f.dir.length && nameTakenAt(f.category, basePath, f.stem)).map(f => f.file.name);
    const mergeSkips = files.filter(f => f.dir.length && clashingFolders.includes(f.dir[0])
        && nameTakenAt(f.category, existingPathFor(folders[f.category], joinPath(basePath, ...f.dir)), f.stem))
        .map(f => joinPath(...f.dir, f.file.name));
    const layeredArt = unsupported.some(n => CHARACTER_IMPORT_EXT.includes(extensionOf(n)));
    return { basePath, viewed, files, emptyDirs, clashingFolders, clashingFiles, mergeSkips, unsupported, saveAsPngExts: [...exts], layeredArt };
}

function existingPathFor(folders: string[], path: string): string {
    const parts = path.split('/').filter(Boolean);
    let acc = '';
    for (const p of parts) {
        const next = joinPath(acc, p);
        acc = findFolder(folders, next) || next;
    }
    return acc;
}

export const hasClash = (plan: ImportPlan) => plan.clashingFolders.length > 0 || plan.clashingFiles.length > 0;

export interface ResolvedFile<F extends ImportFile = ImportFile> { file: F; category: AssetCategory; kind: MediaKind; path: string; name: string }
export interface ResolvedImport<F extends ImportFile = ImportFile> {
    files: ResolvedFile<F>[];
    emptyFolders: string[];
    skipped: string[];
    renamedFolders: Record<string, string>;
}

export function resolveImport<F extends ImportFile>(plan: ImportPlan<F>, existing: Record<AssetCategory, ExistingAsset[]>, choice: ImportChoice = 'keepBoth'): ResolvedImport<F> {
    const folders = Object.fromEntries((Object.keys(existing) as AssetCategory[]).map(c => [c, folderPaths(existing[c] || [])])) as Record<AssetCategory, string[]>;
    const tops = new Set([...plan.files.filter(f => f.dir.length).map(f => f.dir[0]), ...plan.emptyDirs.map(d => d[0])]);
    const renamedFolders: Record<string, string> = {};
    if (choice === 'keepBoth') {
        const allFolders = Object.values(folders).flat();
        const taken = new Set<string>();
        for (const top of tops) if (!plan.clashingFolders.includes(top)) taken.add(top.toLowerCase());
        for (const top of plan.clashingFolders) {
            const name = numberedName(top, c => taken.has(c.toLowerCase()) || !!findFolder(allFolders, joinPath(plan.basePath, c)));
            taken.add(name.toLowerCase());
            renamedFolders[top] = name;
        }
    }
    const targetDir = (category: AssetCategory, dir: string[]) => {
        if (!dir.length) return plan.basePath;
        const top = renamedFolders[dir[0]] ?? dir[0];
        return existingPathFor(folders[category], joinPath(plan.basePath, top, ...dir.slice(1)));
    };
    const used = new Map<string, Set<string>>();
    const usedAt = (c: AssetCategory, path: string) => {
        const key = c + '\u0000' + path.toLowerCase();
        if (!used.has(key)) used.set(key, new Set(realAssets(existing[c] || []).filter(a => same(a.path || '', path)).map(a => a.name.toLowerCase())));
        return used.get(key)!;
    };
    const files: ResolvedFile<F>[] = [];
    const skipped: string[] = [];
    for (const f of plan.files) {
        const path = targetDir(f.category, f.dir);
        const names = usedAt(f.category, path);
        const existsAlready = realAssets(existing[f.category] || []).some(a => same(a.path || '', path) && same(a.name, f.stem));
        if (existsAlready && choice === 'merge') { skipped.push(joinPath(...f.dir, f.file.name)); continue; }
        const name = names.has(f.stem.toLowerCase()) ? numberedName(f.stem, c => names.has(c.toLowerCase())) : f.stem;
        names.add(name.toLowerCase());
        files.push({ file: f.file, category: f.category, kind: f.kind, path, name });
    }
    const emptyFolders = plan.emptyDirs.map(d => targetDir(plan.viewed, d))
        .filter(p => !findFolder(folders[plan.viewed], p));
    return { files, emptyFolders: [...new Set(emptyFolders)], skipped, renamedFolders };
}


export type FolderMovePlan =
    | { ok: false }
    | { ok: true; clash: false; target: string }
    | { ok: true; clash: true; target: string; existingName: string; keepBothName: string; stays: string[] };

export function planFolderMove(assets: ExistingAsset[], src: string, destParent: string): FolderMovePlan {
    if (!src || inside(destParent, src) || parentOf(src) === destParent) return { ok: false };
    const folders = folderPaths(assets);
    const target = joinPath(destParent, lastOf(src));
    const existing = findFolder(folders, target);
    if (!existing) return { ok: true, clash: false, target };
    const keepBothName = numberedName(lastOf(src), c => !!findFolder(folders, joinPath(destParent, c)));
    const stays = realAssets(assets).filter(a => inside(a.path || '', src)
        && realAssets(assets).some(b => same(b.path || '', existing + (a.path || '').slice(src.length)) && same(b.name, a.name)))
        .map(a => joinPath((a.path || '').slice(src.length + 1), a.name));
    return { ok: true, clash: true, target, existingName: lastOf(existing), keepBothName, stays };
}

const inside = (path: string, folder: string) => path === folder || path.startsWith(folder + '/');

export function folderMoveUpdates<A extends ExistingAsset & { id: string }>(assets: A[], src: string, destParent: string, choice: ImportChoice = 'keepBoth'): { id: string; path: string }[] {
    const plan = planFolderMove(assets, src, destParent);
    if (!plan.ok) return [];
    const folders = folderPaths(assets);
    const base = plan.clash && choice === 'keepBoth' ? joinPath(destParent, plan.keepBothName) : plan.target;
    const updates: { id: string; path: string }[] = [];
    for (const a of assets) {
        const p = a.path || '';
        if (!inside(p, src)) continue;
        const next = existingPathFor(folders, base + p.slice(src.length));
        const isReal = !a.isPlaceholder && a.name !== '.folder_marker';
        if (plan.clash && choice === 'merge' && isReal && realAssets(assets).some(b => !inside(b.path || '', src) && same(b.path || '', next) && same(b.name, a.name))) continue;
        updates.push({ id: (a as any).id, path: next });
    }
    return updates;
}

export function folderRenameUpdates<A extends ExistingAsset & { id: string }>(assets: A[], folderPath: string, newPath: string): { id: string; path: string }[] {
    return assets.filter(a => inside(a.path || '', folderPath)).map(a => ({ id: a.id, path: newPath + (a.path || '').slice(folderPath.length) }));
}

export function shortList(names: string[], max = 5): { shown: string; more: number } {
    return { shown: names.slice(0, max).join(', '), more: Math.max(0, names.length - max) };
}


export function snapshotDrop(dt: DataTransfer): { files: File[]; entries: any[] | null } {
    const files = Array.from(dt.files || []);
    const items = dt.items ? Array.from(dt.items) : [];
    const entries = items.map(i => (i.kind === 'file' && typeof (i as any).webkitGetAsEntry === 'function') ? (i as any).webkitGetAsEntry() : null);
    return { files, entries: entries.some(e => e && e.isDirectory) ? entries : null };
}

export async function readDroppedEntries(entries: any[]): Promise<{ entries: ImportEntry<File>[]; dirs: string[][]; failed: number }> {
    const out: ImportEntry<File>[] = [];
    const dirs: string[][] = [];
    let failed = 0;
    const readAll = (reader: any) => new Promise<any[]>((resolve, reject) => {
        const all: any[] = [];
        const next = () => reader.readEntries((batch: any[]) => { if (!batch.length) resolve(all); else { all.push(...batch); next(); } }, reject);
        next();
    });
    const visit = async (entry: any, dir: string[]) => {
        try {
            if (entry.isFile) out.push({ file: await new Promise<File>((res, rej) => entry.file(res, rej)), dir });
            else if (entry.isDirectory) {
                const here = [...dir, entry.name];
                dirs.push(here);
                for (const child of await readAll(entry.createReader())) await visit(child, here);
            }
        } catch { failed++; }
    };
    for (const e of entries) if (e) await visit(e, []);
    return { entries: out, dirs, failed };
}
