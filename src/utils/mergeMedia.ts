import type { VNProject } from '../types/project';
import type { VNID } from '../types';
import { ASSET_SCHEME, assetUrl, isElectronAssetStore, readAssetBytes, refToRelPath, writeAssetBytes } from './assetStore';

const STORE_TYPES = ['images', 'backgrounds', 'audio', 'videos', 'fonts', 'characters'] as const;

export async function bringMediaHome(project: VNProject, from: VNID, home: VNID): Promise<VNProject> {
    if (!from || from === home || !isElectronAssetStore()) return project;
    const prefix = `${ASSET_SCHEME}://${from}/`;
    const found = new Set<string>();
    const look = (value: unknown): void => {
        if (typeof value === 'string') { if (value.startsWith(prefix)) found.add(value); }
        else if (Array.isArray(value)) value.forEach(look);
        else if (value && typeof value === 'object') Object.values(value).forEach(look);
    };
    look(project);
    const moved = new Map<string, string>();
    for (const address of found) {
        const rel = refToRelPath(address);
        if (!rel) continue;
        const bytes = await readAssetBytes(from, rel).catch(() => null);
        if (!bytes) continue;
        const [, folder = 'images', ...rest] = rel.split('/');
        const type = (STORE_TYPES as readonly string[]).includes(folder) ? folder as typeof STORE_TYPES[number] : 'images';
        const name = rest.join('_') || 'asset.bin', dot = name.lastIndexOf('.');
        const stored = await writeAssetBytes(home, type, dot > 0 ? name.slice(0, dot) : name, dot > 0 ? name.slice(dot + 1) : 'bin', bytes).catch(() => null);
        if (stored) moved.set(address, assetUrl(home, stored));
    }
    if (!moved.size) return project;
    const point = (value: unknown): unknown => {
        if (typeof value === 'string') return moved.get(value) ?? value;
        if (Array.isArray(value)) return value.map(point);
        if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, point(item)]));
        return value;
    };
    return point(project) as VNProject;
}
