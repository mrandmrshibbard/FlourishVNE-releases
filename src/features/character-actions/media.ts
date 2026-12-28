import type { VNID } from '../../types';
import type { VNLayerBox } from '../character/types';
import { assetArtForPose, characterBaseArtForPose } from '../character/poseArt';
import { layerOrderForPose, poseHiddenLayerIds, resolveLayerBox, normalizeLayerBox } from '../character/layout';
import { HIDE_BASE_KEY, layerPick } from '../character/baseLayer';

export function buildCharacterMedia(
  charData: any,
  layerSelections: Record<VNID, VNID | null>,
  wrap: (u: string) => string,
  poseId?: VNID,
): {
  imageUrls: string[]; videoUrls: string[]; videoTrims: Array<{ start?: number; end?: number }>;
  hasVideo: boolean; videoLoop: boolean;
  imageBoxes: Array<VNLayerBox | null>; videoBoxes: Array<VNLayerBox | null>;
  imageLayerIds: Array<VNID | null>; videoLayerIds: Array<VNID | null>;
  imageZs: number[]; videoZs: number[];
} {
  const imageUrls: string[] = [];
  const videoUrls: string[] = [];
  const videoTrims: Array<{ start?: number; end?: number }> = [];
  const imageBoxes: Array<VNLayerBox | null> = [];
  const videoBoxes: Array<VNLayerBox | null> = [];
  const imageLayerIds: Array<VNID | null> = [];
  const videoLayerIds: Array<VNID | null> = [];
  const imageZs: number[] = [];
  const videoZs: number[] = [];
  let stackZ = 0;
  let hasVideo = false;
  let videoLoop = false;
  const base = layerSelections[HIDE_BASE_KEY] === null ? {} as ReturnType<typeof characterBaseArtForPose> : characterBaseArtForPose(charData, poseId);
  if (base.videoUrl) { videoUrls.push(wrap(base.videoUrl)); videoTrims.push({ start: base.trimStart, end: base.trimEnd }); videoBoxes.push(null); videoLayerIds.push(null); videoZs.push(stackZ++); hasVideo = true; videoLoop = !!base.loop; }
  else if (base.imageUrl) { imageUrls.push(wrap(base.imageUrl)); imageBoxes.push(null); imageLayerIds.push(null); imageZs.push(stackZ++); }
  const hidden = poseHiddenLayerIds(charData, poseId);
  layerOrderForPose(charData, poseId).forEach(layer => {
    if (hidden.has(layer.id)) return;
    const assetId = layerPick(layer, layerSelections);
    const asset = assetId ? layer.assets[assetId] : null;
    const art = asset ? assetArtForPose(asset, poseId) : null;
    const box = asset ? (normalizeLayerBox(resolveLayerBox(layer, asset, poseId)) ?? null) : null;
    if (art?.videoUrl) { videoUrls.push(wrap(art.videoUrl)); videoTrims.push({ start: art.trimStart, end: art.trimEnd }); videoBoxes.push(box); videoLayerIds.push(layer.id); videoZs.push(stackZ++); hasVideo = true; videoLoop = videoLoop || !!art.loop; }
    else if (art?.imageUrl) { imageUrls.push(wrap(art.imageUrl)); imageBoxes.push(box); imageLayerIds.push(layer.id); imageZs.push(stackZ++); }
  });
  return { imageUrls, videoUrls, videoTrims, hasVideo, videoLoop, imageBoxes, videoBoxes, imageLayerIds, videoLayerIds, imageZs, videoZs };
}

export function boxFieldsForStage(
  imageBoxes: Array<VNLayerBox | null>,
  videoBoxes: Array<VNLayerBox | null>,
): { imageBoxes?: Array<VNLayerBox | null>; videoBoxes?: Array<VNLayerBox | null> } {
  return {
    ...(imageBoxes.some(Boolean) ? { imageBoxes } : {}),
    ...(videoBoxes.some(Boolean) ? { videoBoxes } : {}),
  };
}

export function mixedZFieldsForStage(
  media: { imageUrls: string[]; videoUrls: string[]; imageZs: number[]; videoZs: number[] },
): { imageZs?: number[]; videoZs?: number[] } {
  if (!media.imageUrls.length || !media.videoUrls.length) return {};
  return { imageZs: media.imageZs, videoZs: media.videoZs };
}

