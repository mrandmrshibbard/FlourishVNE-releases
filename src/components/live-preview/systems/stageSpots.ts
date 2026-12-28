import type React from 'react';
import type { VNPosition, VNPositionPreset } from '../../../types';

export interface StageSpot {
    x: number;
    y: number;
    shift: number;
}

const PRESET_X: Record<VNPositionPreset, number> = { left: 25, center: 50, right: 75, 'off-left': -25, 'off-right': 125 };

export const characterSpot = (position: VNPosition | undefined, arrangedX?: number): StageSpot => {
    if (arrangedX !== undefined) return { x: arrangedX, y: 10, shift: -50 };
    if (position && typeof position === 'object') return { x: position.x, y: position.y, shift: 0 };
    return { x: PRESET_X[position as VNPositionPreset] ?? 50, y: 10, shift: -50 };
};

export const tweenedSpot = (spot: StageSpot, tween: { x?: number; y?: number; shift?: number } | null | undefined): StageSpot =>
    ({ x: tween?.x ?? spot.x, y: tween?.y ?? spot.y, shift: tween?.shift ?? spot.shift });

export const characterWidth = (stage: { width: number; height: number } | null | undefined): number =>
    stage && stage.width > 0 && stage.height > 0 ? 67.5 * stage.height / stage.width : 38;

export const spotMiddle = (spot: StageSpot, width: number): number => spot.x + (spot.shift + 50) / 100 * width;

export const samePosition = (a: VNPosition | undefined, b: VNPosition | undefined): boolean =>
    typeof a === 'object' && typeof b === 'object' ? a.x === b.x && a.y === b.y : a === b;

export interface SlidingThing extends StageSpot {
    shiftY?: number;
    width?: number;
    size?: number;
}

export const nearSide = (thing: SlidingThing): 'left' | 'right' => thing.x + (50 + thing.shift) / 100 * (thing.width ?? 0) <= 50 ? 'left' : 'right';

const SLIDE_DISTANCE = 60;

export const slideStyle = (
    thing: SlidingThing,
    stage: { width: number; height: number },
    own = '',
    other?: StageSpot,
): React.CSSProperties => {
    const { width, height } = stage.width > 0 && stage.height > 0 ? stage : { width: 1280, height: 720 };
    const y = (shift: number, percent: number) => `calc(${shift}% + ${percent / 100 * height}px)`;
    const here = { x: `${thing.shift}%`, y: `${thing.shiftY ?? 0}%` };
    let there: { x: string; y: string };
    if (other) {
        there = { x: `calc(${other.shift}% + ${(other.x - thing.x) / 100 * width}px)`, y: y(thing.shiftY ?? 0, other.y - thing.y) };
    } else {
        const half = 50 * (thing.size ?? 1), step = SLIDE_DISTANCE / 100 * width, left = thing.x / 100 * width;
        there = { y: here.y, x: nearSide(thing) === 'left'
            ? `min(calc(${thing.shift}% - ${step}px), calc(${-50 - half}% - ${left}px))`
            : `max(calc(${thing.shift}% + ${step}px), calc(${half - 50}% + ${width - left}px))` };
    }
    return {
        '--slide-here-x': here.x, '--slide-here-y': here.y,
        '--slide-there-x': there.x, '--slide-there-y': there.y,
        '--slide-own': own.trim() || 'translate(0, 0)',
    } as React.CSSProperties;
};

export const SLIDE_KEYFRAMES = `@keyframes slide {
  from { transform: translate3d(var(--slide-there-x, -50%), var(--slide-there-y, 0%), 0) var(--slide-own, translate(0, 0)); }
  to { transform: translate3d(var(--slide-here-x, -50%), var(--slide-here-y, 0%), 0) var(--slide-own, translate(0, 0)); }
}
@keyframes slide-out {
  from { transform: translate3d(var(--slide-here-x, -50%), var(--slide-here-y, 0%), 0) var(--slide-own, translate(0, 0)); }
  to { transform: translate3d(var(--slide-there-x, -50%), var(--slide-there-y, 0%), 0) var(--slide-own, translate(0, 0)); }
}`;
