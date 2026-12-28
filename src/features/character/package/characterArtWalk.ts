import { VNCharacter, VNCharacterLayer, VNLayerAsset } from '../types';
import { sanitizeFilename } from '../../../utils/packageHelpers';

export interface CharArtField {
    label: string;
    relFolder: string;
    filenameBase: string;
    storeId: string;
    kind: 'image' | 'video' | 'font';
    get(): string | null | undefined;
    set(v: string): void;
}

export function forEachCharacterArtField(
    character: VNCharacter,
    charId: string,
    visit: (f: CharArtField) => void,
): void {
    const char = character as any;
    const cl = char.name || charId;
    const charFolder = `assets/characters/${charId}`;

    visit({
        label: cl, relFolder: charFolder, filenameBase: `${charId}_base`, storeId: `${charId}-base`, kind: 'image',
        get: () => char.baseImageUrl, set: v => { char.baseImageUrl = v; },
    });
    visit({
        label: cl, relFolder: charFolder, filenameBase: `${charId}_base_video`, storeId: `${charId}-base`, kind: 'video',
        get: () => char.baseVideoUrl, set: v => { char.baseVideoUrl = v; },
    });
    visit({
        label: `${cl} font`, relFolder: charFolder, filenameBase: `${charId}_font`, storeId: `${charId}-font`, kind: 'font',
        get: () => char.fontUrl, set: v => { char.fontUrl = v; },
    });

    for (const [poseId, pose] of Object.entries((char.poses || {}) as Record<string, any>)) {
        visit({
            label: `${cl} pose`, relFolder: charFolder, filenameBase: `pose_${poseId}_base`,
            storeId: `${charId}-pose-${poseId}-base`, kind: 'image',
            get: () => pose.baseImageUrl, set: v => { pose.baseImageUrl = v; },
        });
        visit({
            label: `${cl} pose`, relFolder: charFolder, filenameBase: `pose_${poseId}_base_video`,
            storeId: `${charId}-pose-${poseId}-base-video`, kind: 'video',
            get: () => pose.baseVideoUrl, set: v => { pose.baseVideoUrl = v; },
        });
    }

    for (const [layerId, layer] of Object.entries((char.layers || {}) as Record<string, VNCharacterLayer>)) {
        const layerFolder = `${charFolder}/${layerId}`;
        for (const [assetId, assetRaw] of Object.entries(layer.assets || {})) {
            const asset = assetRaw as VNLayerAsset as any;
            visit({
                label: cl, relFolder: layerFolder,
                filenameBase: `${assetId}_${sanitizeFilename(asset.name, 'asset')}`,
                storeId: assetId, kind: 'image',
                get: () => asset.imageUrl, set: v => { asset.imageUrl = v; },
            });
            visit({
                label: cl, relFolder: layerFolder, filenameBase: `${assetId}_video`,
                storeId: assetId, kind: 'video',
                get: () => asset.videoUrl, set: v => { asset.videoUrl = v; },
            });
            for (const [poseId, art] of Object.entries((asset.poseArt || {}) as Record<string, any>)) {
                visit({
                    label: `${cl} pose art`, relFolder: layerFolder,
                    filenameBase: `${assetId}_pose_${poseId}`,
                    storeId: `${assetId}-pose-${poseId}`, kind: 'image',
                    get: () => art.imageUrl, set: v => { art.imageUrl = v; },
                });
                visit({
                    label: `${cl} pose art`, relFolder: layerFolder,
                    filenameBase: `${assetId}_pose_${poseId}_video`,
                    storeId: `${assetId}-pose-${poseId}-video`, kind: 'video',
                    get: () => art.videoUrl, set: v => { art.videoUrl = v; },
                });
            }
        }
    }
}
