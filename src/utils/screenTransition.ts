import type { VNCustomTransition } from '../features/scene/types';
import type { VNID } from '../types';
import { transitionHalfDuration, transitionHalfHasContent } from './sceneTransition';

export const SCREEN_CSS_TRANSITIONS = ['none', 'fade', 'slideUp', 'slideDown', 'slideLeft', 'slideRight', 'crossfade'] as const;

export type ResolvedScreenTransition =
    | { kind: 'none' }
    | { kind: 'css'; name: string; durationMs: number; color?: string }
    | { kind: 'custom'; def: VNCustomTransition; durationMs: number };

export interface ScreenTransitionFields {
    transitionIn?: string;
    transitionOut?: string;
    transitionDuration?: number;
    transitionInDuration?: number;
    transitionOutDuration?: number;
    transitionInColor?: string;
    transitionOutColor?: string;
}

export function resolveScreenTransition(
    screen: ScreenTransitionFields | undefined | null,
    dir: 'in' | 'out',
    customTransitions?: Record<VNID, VNCustomTransition> | null,
): ResolvedScreenTransition {
    const raw = (dir === 'out' ? screen?.transitionOut : screen?.transitionIn) || 'fade';
    const durationMs = dir === 'out'
        ? (screen?.transitionOutDuration ?? screen?.transitionDuration ?? 300)
        : (screen?.transitionInDuration ?? screen?.transitionDuration ?? 300);
    const color = (dir === 'out' ? screen?.transitionOutColor : screen?.transitionInColor) || undefined;

    if (raw === 'none') return { kind: 'none' };
    if (raw.startsWith('custom:')) {
        const def = customTransitions?.[raw.slice('custom:'.length) as VNID];
        const half = dir === 'out' ? def?.close : def?.open;
        if (def && transitionHalfHasContent(half)) {
            return { kind: 'custom', def, durationMs: transitionHalfDuration(half) * 1000 };
        }
        return { kind: 'css', name: 'fade', durationMs, color };
    }
    const name = (SCREEN_CSS_TRANSITIONS as readonly string[]).includes(raw) ? raw : 'fade';
    return { kind: 'css', name, durationMs, color };
}

export function screenCloseHoldMs(res: ResolvedScreenTransition): number {
    return res.kind === 'none' ? 0 : res.durationMs;
}
