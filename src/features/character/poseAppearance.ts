import type {VNCharacter} from './types';

export function poseHasOwnAppearance(character: VNCharacter, poseId: string): boolean {
    const pose = character.poses?.[poseId];
    if (!pose) return false;
    if (pose.baseImageUrl || pose.baseVideoUrl || pose.layerOrder?.length || pose.hiddenLayers?.length) return true;
    if (Object.values(character.layers ?? {}).some(layer => layer.poseId === poseId &&
        Object.values(layer.assets ?? {}).some(asset => !!(asset.imageUrl || asset.videoUrl)))) return true;
    if (Object.values(character.expressions ?? {}).some(expression => expression.poseId === poseId)) return true;
    if (Object.values(character.animations ?? {}).some(animation => animation.poseId === poseId)) return true;
    return Object.values(character.layers).some(layer => !!layer.poseBoxes?.[poseId] ||
        Object.values(layer.assets).some(asset => !!(asset.poseArt?.[poseId]?.imageUrl || asset.poseArt?.[poseId]?.videoUrl || asset.poseBoxes?.[poseId])));
}
