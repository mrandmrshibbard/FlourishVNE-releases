import type JSZip from 'jszip';
import { VNID } from '../types';
import { fileToBase64 } from './file';
import { extensionToMime } from './packageHelpers';
import { ArchiveSource, isArchiveSource, jszipSource } from './projectArchiveSource';

export function makeHydrator(archive: JSZip | ArchiveSource, projectId: VNID, options: {staged?:boolean; unread?: Set<string>} = {}): (relativePath: string | null | undefined) => Promise<string> {
    const source = isArchiveSource(archive) ? archive : jszipSource(archive);
    const electronAPIForImport = typeof window !== 'undefined' ? (window as any).electronAPI : undefined;
    return async (relativePath: string | null | undefined): Promise<string> => {
        if (!relativePath || relativePath.startsWith('data:')) {
            return relativePath || '';
        }
        if (source.has(relativePath)) {
            try {
                if (/^assets\//.test(relativePath)) {
                    const parts = relativePath.split('/');
                    const type = parts[1] || 'images';
                    const subPath = parts.slice(2).join('_') || 'asset.bin';
                    const dot = subPath.lastIndexOf('.');
                    const id = dot > 0 ? subPath.slice(0, dot) : subPath;
                    const ext = dot > 0 ? subPath.slice(dot + 1) : 'bin';
                    if (source.store) {
                        const rel = await source.store(relativePath, projectId, type, ext);
                        if (rel) return `flourish-asset://${projectId}/${rel}`;
                    } else if (!options.staged && electronAPIForImport?.writeProjectAsset) {
                        const bytes = await source.bytes(relativePath);
                        const res = await electronAPIForImport.writeProjectAsset(projectId, type, id, ext, bytes);
                        if (res?.success) return `flourish-asset://${projectId}/${res.relPath}`;
                    }
                }
                const blob = await source.blob(relativePath);
                const extension = relativePath.split('.').pop() || 'bin';
                const mimeType = extensionToMime(extension);
                return await fileToBase64(new File([blob], relativePath.split('/').pop() || 'asset', { type: mimeType }));
            } catch (e) {
                console.error(`Failed to process asset from zip: ${relativePath}`, e);
                options.unread?.add(relativePath);
                return relativePath;
            }
        }
        console.warn(`Asset not found in zip: ${relativePath}`);
        return relativePath;
    };
}
