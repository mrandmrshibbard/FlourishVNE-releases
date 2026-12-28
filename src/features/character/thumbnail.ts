import type { VNCharacter, VNCharacterExpression } from './types';
import { layerOrderForPose } from './layout';

export function characterThumbnail(character: Pick<VNCharacter, 'baseImageUrl' | 'baseVideoUrl' | 'layers' | 'poses' | 'expressions'>): { imageUrl?: string; videoUrl?: string } | null {
    if (character.baseImageUrl) return { imageUrl: character.baseImageUrl };
    if (character.baseVideoUrl) return { videoUrl: character.baseVideoUrl };
    const first = Object.values(character.expressions || {})[0] as VNCharacterExpression | undefined;
    if (!first) return null;
    for (const layer of layerOrderForPose(character, null)) {
        const assetId = first.layerConfiguration?.[layer.id];
        const asset = assetId ? layer.assets?.[assetId] : undefined;
        if (asset?.imageUrl) return { imageUrl: asset.imageUrl };
        if (layer.isBase && asset?.videoUrl) return { videoUrl: asset.videoUrl };
    }
    return null;
}
