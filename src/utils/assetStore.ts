import { VNID } from '../types';
import { fileToBase64 } from './file';
import { decodeDataUrl } from './dataUrlBytes';

export const ASSET_SCHEME = 'flourish-asset';

type StoreType = 'images' | 'backgrounds' | 'audio' | 'videos' | 'fonts' | 'characters';

const api = (): any => (typeof window !== 'undefined' ? (window as any).electronAPI : undefined);

export const isElectronAssetStore = (): boolean => !!api()?.writeProjectAsset;

export const isExternalRef = (value: string | null | undefined): boolean =>
    !!value && !/^(data:|https?:|blob:|flourish-asset:|file:)/i.test(value) && value.includes('assets/');

export const assetUrl = (projectId: VNID, relPath: string): string =>
    `${ASSET_SCHEME}://${projectId}/${relPath.replace(/^\/+/, '')}`;

export const isManagedRef = (value: string | null | undefined): boolean =>
    !!value && (value.startsWith(`${ASSET_SCHEME}:`) || (/^assets\//.test(value) && !value.startsWith('data:')));

export const refToRelPath = (value: string | null | undefined): string | null => {
    if (!value) return null;
    if (value.startsWith(`${ASSET_SCHEME}:`)) {
        try { return new URL(value).pathname.replace(/^\/+/, ''); } catch { return null; }
    }
    if (/^assets\//.test(value) && !value.startsWith('data:')) return value;
    return null;
};

export const assetStoreOf = (value: string | null | undefined, own: VNID): VNID => {
    if (value?.startsWith(`${ASSET_SCHEME}:`)) { try { return new URL(value).hostname || own; } catch {  } }
    return own;
};

export function assetStoresIn(value: unknown, into = new Set<string>()): Set<string> {
    if (typeof value === 'string') { if (value.startsWith(`${ASSET_SCHEME}:`)) { const store = assetStoreOf(value, ''); if (store) into.add(store); } }
    else if (Array.isArray(value)) for (const item of value) assetStoresIn(item, into);
    else if (value && typeof value === 'object') for (const item of Object.values(value)) assetStoresIn(item, into);
    return into;
}

export const resolveFieldUrl = (projectId: VNID, value: string | null | undefined): string | null => {
    if (!value) return null;
    if (isExternalRef(value)) return isElectronAssetStore() ? assetUrl(projectId, value) : value;
    return value;
};

const extFromFile = (file: File): string => {
    const fromName = file.name.includes('.') ? file.name.split('.').pop()! : '';
    if (fromName) return fromName.toLowerCase().replace(/[^a-z0-9]/g, '');
    const m = (file.type || '').split('/')[1];
    return (m || 'bin').toLowerCase().replace(/[^a-z0-9]/g, '');
};

const extFromDataUrl = (dataUrl: string): string => {
    const m = dataUrl.match(/^data:([^;,]+)/);
    const mime = m ? m[1] : '';
    const sub = mime.split('/')[1] || 'bin';
    const map: Record<string, string> = { jpeg: 'jpg', 'svg+xml': 'svg', mpeg: 'mp3', quicktime: 'mov', 'x-wav': 'wav' };
    return (map[sub] || sub).toLowerCase().replace(/[^a-z0-9]/g, '');
};

const fileToArrayBuffer = (file: File): Promise<ArrayBuffer> =>
    new Promise((resolve, reject) => {
        const r = new FileReader();
        r.onload = () => resolve(r.result as ArrayBuffer);
        r.onerror = () => reject(r.error || new Error('read failed'));
        r.readAsArrayBuffer(file);
    });

export const dataUrlToBytes = (dataUrl: string): Uint8Array => decodeDataUrl(dataUrl).bytes;

export async function writeAsset(projectId: VNID, type: StoreType, id: VNID, file: File): Promise<string | null> {
    const a = api();
    if (!a?.writeProjectAsset) return null;
    const buf = await fileToArrayBuffer(file);
    const res = await a.writeProjectAsset(projectId, type, id, extFromFile(file), buf);
    return res?.success ? res.relPath : null;
}

export async function writeAssetBytes(projectId: VNID, type: StoreType, id: VNID, ext: string, bytes: Uint8Array): Promise<string | null> {
    const a = api();
    if (!a?.writeProjectAsset) return null;
    const res = await a.writeProjectAsset(projectId, type, id, ext, bytes);
    return res?.success ? res.relPath : null;
}

export async function writeAssetDataUrl(projectId: VNID, type: StoreType, id: VNID, dataUrl: string): Promise<string | null> {
    return writeAssetBytes(projectId, type, id, extFromDataUrl(dataUrl), dataUrlToBytes(dataUrl));
}

export async function ingestUpload(projectId: VNID, type: StoreType, id: VNID, file: File): Promise<string> {
    if (isElectronAssetStore()) {
        const rel = await writeAsset(projectId, type, id, file);
        if (rel) return assetUrl(projectId, rel);
    }
    return fileToBase64(file);
}

export async function readAssetBytes(projectId: VNID, relPath: string): Promise<Uint8Array | null> {
    const a = api();
    if (!a?.readProjectAsset) return null;
    const res = await a.readProjectAsset(projectId, relPath);
    return res?.success ? new Uint8Array(res.data) : null;
}

export async function deleteAsset(projectId: VNID, relPath: string): Promise<void> {
    const a = api();
    if (a?.deleteProjectAsset && isExternalRef(relPath)) { try { await a.deleteProjectAsset(projectId, relPath); } catch {  } }
}

export async function listAssets(projectId: VNID): Promise<string[]> {
    const a = api();
    if (!a?.listProjectAssets) return [];
    const res = await a.listProjectAssets(projectId);
    return res?.success ? res.files : [];
}

export async function getProjectAssetSizes(projectId: VNID): Promise<{ total: number; sizes: Record<string, number> }> {
    const a = api();
    if (!a?.getProjectAssetSizes) return { total: 0, sizes: {} };
    try {
        const res = await a.getProjectAssetSizes(projectId);
        if (res?.success) return { total: res.total, sizes: res.sizes };
    } catch {  }
    return { total: 0, sizes: {} };
}
