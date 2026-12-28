import { VNID } from '../../types';
import { VNCharacter, VNCharacterPose, VNLayerAsset } from './types';

export interface ResolvedArt {
    imageUrl?: string | null;
    videoUrl?: string | null;
    isVideo?: boolean;
    loop?: boolean;
    trimStart?: number;
    trimEnd?: number;
}

export function assetHasPoseArt(asset: VNLayerAsset, poseId: VNID): boolean {
    const art = asset.poseArt?.[poseId];
    return !!art && !!(art.imageUrl || art.videoUrl);
}

export function assetArtForPose(asset: VNLayerAsset, poseId?: VNID | null): ResolvedArt {
    if (poseId && assetHasPoseArt(asset, poseId)) {
        const art = asset.poseArt![poseId];
        return {
            imageUrl: art.imageUrl,
            videoUrl: art.videoUrl,
            isVideo: art.isVideo,
            loop: art.loop,
            trimStart: art.trimStart,
            trimEnd: art.trimEnd,
        };
    }
    return {
        imageUrl: asset.imageUrl,
        videoUrl: asset.videoUrl,
        isVideo: asset.isVideo,
        loop: asset.loop,
        trimStart: asset.trimStart,
        trimEnd: asset.trimEnd,
    };
}

export function characterBaseArtForPose(
    char: Pick<VNCharacter, 'baseImageUrl' | 'baseVideoUrl' | 'isBaseVideo' | 'baseVideoLoop'
        | 'baseVideoTrimStart' | 'baseVideoTrimEnd' | 'poses'>,
    poseId?: VNID | null,
): ResolvedArt {
    const pose = poseId ? char.poses?.[poseId] : undefined;
    if (pose && (pose.baseImageUrl || pose.baseVideoUrl)) {
        return {
            imageUrl: pose.baseImageUrl,
            videoUrl: pose.baseVideoUrl,
            isVideo: pose.isBaseVideo,
            loop: pose.baseVideoLoop,
            trimStart: pose.baseVideoTrimStart,
            trimEnd: pose.baseVideoTrimEnd,
        };
    }
    return {
        imageUrl: char.baseImageUrl,
        videoUrl: char.baseVideoUrl,
        isVideo: char.isBaseVideo,
        loop: char.baseVideoLoop,
        trimStart: char.baseVideoTrimStart,
        trimEnd: char.baseVideoTrimEnd,
    };
}

export function resolvePoseId(
    char: { poses?: Record<VNID, VNCharacterPose> } | null | undefined,
    poseId?: VNID | null,
): VNID | undefined {
    if (!poseId || !char?.poses?.[poseId]) return undefined;
    return poseId;
}
