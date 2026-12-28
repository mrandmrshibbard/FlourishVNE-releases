import type { VNID } from '../../types';
import type { VNCharacter, VNCharacterAnimation, VNCharacterExpression, VNCharacterLayer } from './types';

export const DEFAULT_POSE_OWNER = 'default';

export function poseKey(char: Pick<VNCharacter, 'poses'> | null | undefined, poseId?: VNID | null): string {
    return poseId && char?.poses?.[poseId] ? poseId : DEFAULT_POSE_OWNER;
}

export const ownedByPose = (owner: string | undefined | null, key: string) => !owner || owner === key;

export function layerInPose(char: Pick<VNCharacter, 'poses'>, layer: Pick<VNCharacterLayer, 'poseId'>, poseId?: VNID | null): boolean {
    return ownedByPose(layer.poseId, poseKey(char, poseId));
}

const sameName = (a?: string, b?: string) => (a ?? '').trim().toLowerCase() === (b ?? '').trim().toLowerCase();

function versionFor<T extends { id: string; name: string; poseId?: string }>(items: Record<string, T> | undefined, id: string | null | undefined, key: string, borrow: boolean): T | undefined {
    const item = id ? items?.[id] : undefined;
    if (!item) return undefined;
    const all = Object.values(items!);
    if (item.poseId !== key) {
        const own = all.find(x => x.poseId === key && sameName(x.name, item.name));
        if (own) return own;
    }
    if (ownedByPose(item.poseId, key)) return item;
    return all.find(x => !x.poseId && sameName(x.name, item.name)) ?? (borrow ? item : undefined);
}

export interface AnimationChoice {
    id: VNID;
    name: string;
    ids: VNID[];
}

export function animationChoices(char: Pick<VNCharacter, 'animations'> | null | undefined): AnimationChoice[] {
    const all = Object.values(char?.animations ?? {}) as VNCharacterAnimation[];
    const out: AnimationChoice[] = [], done = new Set<string>();
    for (const anim of all) {
        if (done.has(anim.id)) continue;
        const versions = all.filter(x => sameName(x.name, anim.name));
        const owners = versions.map(x => x.poseId ?? '');
        if (versions.length > 1 && new Set(owners).size === versions.length) {
            versions.forEach(x => done.add(x.id));
            out.push({ id: (versions.find(x => !x.poseId) ?? versions[0]).id, name: anim.name, ids: versions.map(x => x.id) });
        } else {
            done.add(anim.id);
            out.push({ id: anim.id, name: anim.name, ids: [anim.id] });
        }
    }
    return out;
}

export const animationChoiceId = (choices: AnimationChoice[], id: VNID | null | undefined): VNID | undefined =>
    id ? choices.find(c => c.ids.includes(id))?.id : undefined;

export function expressionForPose(char: Pick<VNCharacter, 'poses' | 'expressions'>, expressionId: VNID | null | undefined, poseId?: VNID | null): VNCharacterExpression | undefined {
    return versionFor(char.expressions as Record<string, VNCharacterExpression & { poseId?: string }>, expressionId, poseKey(char, poseId), true);
}

export function animationForPose(char: Pick<VNCharacter, 'poses' | 'animations'>, animationId: VNID | null | undefined, poseId?: VNID | null): VNCharacterAnimation | undefined {
    return versionFor(char.animations as Record<string, VNCharacterAnimation> | undefined, animationId, poseKey(char, poseId), false);
}

function inPoseList<T extends { name: string; poseId?: string }>(items: T[], key: string): T[] {
    return items.filter(x => ownedByPose(x.poseId, key) && !(!x.poseId && items.some(y => y.poseId === key && sameName(y.name, x.name))));
}

export function animationsInPose(char: Pick<VNCharacter, 'poses' | 'animations'>, poseId?: VNID | null): VNCharacterAnimation[] {
    return inPoseList(Object.values(char.animations ?? {}), poseKey(char, poseId));
}

export function expressionsInPose(char: Pick<VNCharacter, 'poses' | 'expressions'>, poseId?: VNID | null): VNCharacterExpression[] {
    return inPoseList(Object.values(char.expressions ?? {}) as Array<VNCharacterExpression & { poseId?: string }>, poseKey(char, poseId));
}

export function expressionLabel(char: Pick<VNCharacter, 'poses'> | null | undefined, expr: { name: string; poseId?: string }, defaultPoseName = 'Default'): string {
    if (!expr.poseId || !Object.keys(char?.poses ?? {}).length) return expr.name;
    const pose = expr.poseId === DEFAULT_POSE_OWNER ? defaultPoseName : char!.poses![expr.poseId]?.name;
    return pose ? `${expr.name} (${pose})` : expr.name;
}

export function firstExpressionId(char: Pick<VNCharacter, 'poses' | 'expressions' | 'startPoseId'> | null | undefined): VNID | '' {
    if (!char) return '';
    return (expressionsInPose(char, char.startPoseId)[0] ?? Object.values(char.expressions ?? {})[0])?.id ?? '';
}

export function posesWithoutExpression(char: Pick<VNCharacter, 'poses' | 'expressions' | 'layers' | 'animations'> | null | undefined): VNID[] {
    if (!char) return [];
    return Object.keys(char.poses ?? {}).filter(id =>
        Object.values(char.layers ?? {}).some(l => l.poseId === id && Object.keys(l.assets ?? {}).length > 0)
        && expressionsInPose(char, id).length === 0
        && !Object.values(char.animations ?? {}).some(a => a.poseId === id && a.trigger === 'always'));
}

export function expressionStartForPose(char: Pick<VNCharacter, 'poses' | 'expressions' | 'layers' | 'startPoseId'>, poseId: VNID): { name: string; copyFrom: VNID } | undefined {
    const all = Object.values(char.expressions ?? {});
    const start = expressionsInPose(char, char.startPoseId)[0] ?? all[0];
    if (!start) return undefined;
    const own = Object.values(char.layers ?? {}).filter(l => l.poseId === poseId).map(l => l.id);
    const picksHere = (e: VNCharacterExpression) => own.some(id => !!e.layerConfiguration?.[id]);
    return { name: start.name, copyFrom: (all.find(e => sameName(e.name, start.name) && picksHere(e)) ?? all.find(picksHere) ?? start).id };
}

export function poseOwnedItems(char: Pick<VNCharacter, 'layers' | 'expressions' | 'animations'>, poseId: VNID) {
    return {
        layers: Object.values(char.layers ?? {}).filter(l => l.poseId === poseId).map(l => l.id),
        expressions: Object.values(char.expressions ?? {}).filter(e => (e as any).poseId === poseId).map(e => e.id),
        animations: Object.values(char.animations ?? {}).filter(a => a.poseId === poseId).map(a => a.id),
    };
}

export function selectionsForPoseChange(char: VNCharacter, current: Record<VNID, VNID | null>, expressionId: VNID | null | undefined, poseId?: VNID | null): Record<VNID, VNID | null> {
    const expr = expressionForPose(char, expressionId, poseId);
    if (!expr) return current;
    const key = poseKey(char, poseId), ownVersion = (expr as any).poseId === key;
    let next: Record<VNID, VNID | null> | null = null;
    for (const layer of Object.values(char.layers ?? {})) {
        if (!Object.prototype.hasOwnProperty.call(expr.layerConfiguration, layer.id)) continue;
        if (!ownVersion && layer.poseId !== key) continue;
        const pick = expr.layerConfiguration[layer.id] ?? null;
        if ((current[layer.id] ?? null) !== pick) (next ??= { ...current })[layer.id] = pick;
    }
    return next ?? current;
}
