import type { VNID } from '../../types';
import type { VNCharacter, VNCharacterExpression } from '../character/types';
import { expressionsInPose, ownedByPose, poseKey } from '../character/poseVersions';
import { buildCharacterMedia } from './media';

type Picks = Record<VNID, VNID | null>;
const asIs = (url: string) => url;

export function poseLookShows(charData: VNCharacter, picks: Picks, poseId?: VNID | null): { any: boolean; own: boolean } {
    const key = poseKey(charData, poseId);
    const media = buildCharacterMedia(charData, picks, asIs, poseId ?? undefined);
    const own = [...media.imageLayerIds, ...media.videoLayerIds].some(id => !!id && charData.layers?.[id]?.poseId === key);
    return { any: media.imageUrls.length + media.videoUrls.length > 0, own };
}

export function poseFallbackExpression(
    charData: VNCharacter,
    poseId: VNID | null | undefined,
    shown: Pick<VNCharacterExpression, 'id'> & { poseId?: string } | null | undefined,
    picks: Picks,
    picksWith: (expression: VNCharacterExpression) => Picks,
    options: { ownOnly?: boolean } = {},
): { expression: VNCharacterExpression; picks: Picks } | undefined {
    const key = poseKey(charData, poseId);
    if (shown && ownedByPose(shown.poseId, key)) return undefined;
    const hasOwn = Object.values(charData.layers ?? {}).some(l => l.poseId === key);
    if (options.ownOnly && !hasOwn) return undefined;
    const now = poseLookShows(charData, picks, poseId);
    if (hasOwn ? now.own : now.any) return undefined;
    const candidates = expressionsInPose(charData, poseId).filter(c => c.id !== shown?.id).map(expression => {
        const candidatePicks = picksWith(expression);
        return { expression, picks: candidatePicks, shows: poseLookShows(charData, candidatePicks, poseId) };
    });
    const found = (hasOwn ? candidates.find(c => c.shows.own) : undefined)
        ?? (!options.ownOnly && !now.any ? candidates.find(c => c.shows.any) : undefined);
    return found && { expression: found.expression, picks: found.picks };
}
