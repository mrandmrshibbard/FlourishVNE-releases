import { VNProject } from '../types/project';
import { isElectronAssetStore, writeAssetDataUrl, assetUrl } from './assetStore';
import { VNID } from '../types';
import { forEachCharacterArtField } from '../features/character/package/characterArtWalk';

export interface MigrationProgress {
    done: number;
    total: number;
    bytes: number;
    label: string;
}

interface FieldRef { type: StoreType; id: VNID; obj: any; key: string; label: string }
type StoreType = 'images' | 'backgrounds' | 'audio' | 'videos' | 'fonts' | 'characters';

function collectAssetFields(p: any): FieldRef[] {
    const refs: FieldRef[] = [];
    const pushColl = (coll: any, type: StoreType, keys: string[]) => {
        if (!coll) return;
        for (const a of Object.values(coll) as any[]) {
            for (const key of keys) {
                if (typeof a[key] === 'string' && a[key]) refs.push({ type, id: a.id, obj: a, key, label: a.name || a.id });
            }
        }
    };
    pushColl(p.images, 'images', ['imageUrl', 'videoUrl']);
    pushColl(p.backgrounds, 'backgrounds', ['imageUrl', 'videoUrl']);
    pushColl(p.audio, 'audio', ['audioUrl']);
    pushColl(p.videos, 'videos', ['videoUrl']);
    pushColl(p.fonts, 'fonts', ['fontUrl']);
    for (const c of Object.values((p.characters || {}) as Record<string, any>)) {
        forEachCharacterArtField(c, c.id, f => {
            const v = f.get();
            if (typeof v === 'string' && v) {
                refs.push({
                    type: 'characters', id: f.storeId as VNID, label: f.label,
                    obj: { get value() { return f.get(); }, set value(nv: any) { f.set(nv); } },
                    key: 'value',
                });
            }
        });
    }
    return refs;
}

const isBase64 = (v: string) => v.startsWith('data:');
const isBareRef = (v: string) => /^assets\//.test(v) && !v.startsWith('data:');
const dataUrlBytes = (v: string): number => { const i = v.indexOf(','); return i < 0 ? 0 : Math.floor((v.length - i - 1) * 0.75); };

export async function externalizeProjectAssets(
    project: VNProject,
    onProgress?: (p: MigrationProgress) => void,
): Promise<{ project: VNProject; changed: boolean; migratedCount: number }> {
    if (!isElectronAssetStore()) return { project, changed: false, migratedCount: 0 };
    const pid = project.id;
    const p = project as any;

    const pending = collectAssetFields(p).filter(r => { const v = r.obj[r.key]; return isBase64(v) || isBareRef(v); });
    const total = pending.length;
    let changed = false;
    let migratedCount = 0;
    let bytes = 0;
    let done = 0;

    if (total > 0) onProgress?.({ done: 0, total, bytes: 0, label: '' });

    for (const r of pending) {
        const v = r.obj[r.key];
        try {
            if (isBase64(v)) {
                const rel = await writeAssetDataUrl(pid, r.type, r.id, v);
                if (rel) { r.obj[r.key] = assetUrl(pid, rel); changed = true; migratedCount++; bytes += dataUrlBytes(v); }
            } else if (isBareRef(v)) {
                r.obj[r.key] = assetUrl(pid, v); changed = true;
            }
        } catch (e) { console.warn('[assetMigration] write failed for', r.type, r.id, e); }
        done++;
        onProgress?.({ done, total, bytes, label: r.label });
    }

    return { project: p as VNProject, changed, migratedCount };
}
