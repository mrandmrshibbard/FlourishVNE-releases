import type JSZip from 'jszip';

export interface ArchiveSource {
    has(name: string): boolean;
    text(name: string): Promise<string>;
    bytes(name: string): Promise<Uint8Array>;
    blob(name: string): Promise<Blob>;
    store?: (name: string, projectId: string, type: string, ext: string) => Promise<string | null>;
}

export const isArchiveSource = (value: unknown): value is ArchiveSource =>
    !!value && typeof (value as ArchiveSource).has === 'function' && typeof (value as ArchiveSource).text === 'function';

export function jszipSource(zip: JSZip): ArchiveSource {
    return {
        has: name => !!zip.file(name),
        text: name => zip.file(name)!.async('string'),
        bytes: name => zip.file(name)!.async('uint8array'),
        blob: name => zip.file(name)!.async('blob'),
    };
}

export interface OpenedProjectFile {
    data: ArchiveSource | Uint8Array;
    filePath: string;
    fileName: string;
    close: () => void;
}

export async function openProjectSource(filePath?: string): Promise<OpenedProjectFile | null> {
    const api = (window as any).electronAPI;
    if (api?.openProjectArchive) {
        const opened = filePath ? await api.openProjectArchive(filePath) : await api.openProjectArchiveDialog();
        if (opened?.success) return desktopArchive(api, opened);
        if (opened?.canceled) return null;
        if (!opened?.damaged) throw new Error(opened?.error || 'The project file could not be opened.');
        filePath = opened.filePath;
    }
    const whole = filePath ? await api.readProjectFile(filePath) : await api.openProjectDialog();
    if (whole?.canceled) return null;
    if (!whole?.success) throw new Error(whole?.error || 'The project file could not be read.');
    return { data: whole.data, filePath: whole.filePath ?? filePath, fileName: whole.fileName, close: () => {} };
}

function desktopArchive(api: any, opened: { handle: string; filePath: string; fileName: string; names: string[] }): OpenedProjectFile {
    const names = new Set(opened.names);
    const read = async (name: string): Promise<Uint8Array> => {
        const result = await api.readProjectArchiveEntry(opened.handle, name);
        if (!result?.success) throw new Error(result?.error || `“${name}” could not be read from the project file.`);
        return new Uint8Array(result.data);
    };
    const source: ArchiveSource = {
        has: name => names.has(name),
        bytes: read,
        text: async name => new TextDecoder().decode(await read(name)),
        blob: async name => new Blob([await read(name)]),
        store: async (name, projectId, type, ext) => {
            const result = await api.storeProjectArchiveEntry(opened.handle, name, projectId, type, ext);
            return result?.success ? result.relPath : null;
        },
    };
    return { data: source, filePath: opened.filePath, fileName: opened.fileName, close: () => { void api.closeProjectArchive?.(opened.handle); } };
}
