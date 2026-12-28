import type { VNScene, VNCustomTransition, VNSceneTransitionType } from '../features/scene/types';
import type { VNID } from '../types';

export type BuiltinSceneTransition = 'fade' | 'dissolve' | 'iris-out' | 'wipe-right' | 'slide-left';
const BUILTINS = new Set<string>(['fade', 'dissolve', 'iris-out', 'wipe-right', 'slide-left']);

export type ResolvedSceneTransition =
    | { kind: 'instant' }
    | { kind: 'builtin'; type: BuiltinSceneTransition; duration: number; color?: string; synthetic?: true }
    | { kind: 'custom'; def: VNCustomTransition };

export function transitionHalfHasContent(half: VNCustomTransition['close'] | undefined): boolean {
    return !!(half && (half.assetId || (half.frameIds && half.frameIds.length > 0)));
}

export function transitionHalfDuration(half: VNCustomTransition['close'] | undefined): number {
    if (!half) return 0;
    if (half.duration != null && half.duration > 0) return half.duration;
    if (half.frameIds?.length) return half.frameIds.length / Math.max(1, half.fps ?? 12);
    return 1;
}

export const transitionFrameRate = (fps: number | undefined): number => Math.max(1, Math.min(60, fps ?? 12));

export function transitionTimingDetails(half: VNCustomTransition['close'] | undefined) {
    const count = half?.frameIds?.length ?? 0;
    const fps = transitionFrameRate(half?.fps);
    return { count, fps, sequenceSeconds: count / fps,
        durationSeconds: transitionHalfHasContent(half) ? transitionHalfDuration(half) : 0,
        explicitDuration: half?.duration != null && half.duration > 0 };
}

export function resolveSceneTransition(
    override: string | undefined | null,
    scene: Pick<VNScene, 'outTransition' | 'outTransitionDuration' | 'outTransitionColor'> | undefined | null,
    customTransitions: Record<VNID, VNCustomTransition> | undefined | null,
    colorOverride?: string | null,
): ResolvedSceneTransition {
    const choice: string = (override && override !== 'scene-default')
        ? override
        : (scene?.outTransition || 'fade');
    const duration = scene?.outTransitionDuration ?? 0.5;
    const color = colorOverride || scene?.outTransitionColor || undefined;

    if (choice === 'instant') return { kind: 'instant' };
    if (choice.startsWith('custom:')) {
        const def = customTransitions?.[choice.slice('custom:'.length) as VNID];
        if (def && (def.close?.assetId || def.close?.frameIds?.length || def.open?.assetId || def.open?.frameIds?.length)) {
            return { kind: 'custom', def };
        }
        return { kind: 'builtin', type: 'fade', duration, color };
    }
    if (BUILTINS.has(choice)) return { kind: 'builtin', type: choice as BuiltinSceneTransition, duration, color };
    return { kind: 'builtin', type: 'fade', duration, color };
}

export interface SceneChangePlan {
    close: ResolvedSceneTransition;
    open: ResolvedSceneTransition | { kind: 'inherit' };
}

export function resolveSceneChangeTransition(
    override: string | undefined | null,
    originScene: Pick<VNScene, 'outTransition' | 'outTransitionDuration' | 'outTransitionColor'> | undefined | null,
    destScene: (Partial<Pick<VNScene, never>> & { inTransition?: VNSceneTransitionType; inTransitionDuration?: number; inTransitionColor?: string }) | undefined | null,
    customTransitions: Record<VNID, VNCustomTransition> | undefined | null,
    colorOverride?: string | null,
): SceneChangePlan {
    const destRaw = destScene?.inTransition;
    const hasOverride = !!(override && override !== 'scene-default');
    const originRaw = originScene?.outTransition;

    if (!destRaw) {
        return { close: resolveSceneTransition(override, originScene, customTransitions, colorOverride), open: { kind: 'inherit' } };
    }

    const destAsResolved = resolveSceneTransition(
        destRaw,
        { outTransition: destRaw, outTransitionDuration: destScene?.inTransitionDuration, outTransitionColor: destScene?.inTransitionColor },
        customTransitions,
        null,
    );

    if (hasOverride || originRaw) {
        return {
            close: resolveSceneTransition(hasOverride ? override : undefined, originScene, customTransitions, colorOverride),
            open: destAsResolved,
        };
    }

    if (destAsResolved.kind === 'instant') {
        return { close: { kind: 'instant' }, open: { kind: 'inherit' } };
    }

    if (destAsResolved.kind === 'custom') {
        return { close: destAsResolved, open: { kind: 'inherit' } };
    }
    const quickClose = {
        kind: 'builtin' as const,
        type: 'fade' as const,
        duration: Math.min(0.3, destScene?.inTransitionDuration ?? 0.5),
        color: destScene?.inTransitionColor || undefined,
        synthetic: true as const,
    };
    return { close: quickClose, open: destAsResolved };
}
