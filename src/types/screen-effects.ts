import { VNID } from './index';
import type { VNCondition } from './shared';

export type VNKnownScreenOverlayEffectType =
  | 'crtScanlines'
  | 'chromaticGlitch'
  | 'glitch'
  | 'sunbeams'
  | 'shimmer'
  | 'rain'
  | 'snowAsh'
  | 'fog'
  | 'haze'
  | 'smoke'
  | 'fireworks'
  | 'lightning'
  | 'flashlight'
  | 'spotlight'
  | 'lights';

export type VNScreenOverlayEffectType = VNKnownScreenOverlayEffectType | (string & {});

export const BUILTIN_OVERLAY_EFFECT_TYPES: readonly VNKnownScreenOverlayEffectType[] = [
  'crtScanlines', 'chromaticGlitch', 'glitch', 'sunbeams', 'shimmer', 'rain', 'snowAsh', 'fog', 'haze', 'smoke', 'fireworks',
  'lightning', 'flashlight', 'spotlight', 'lights',
];

export interface VNScreenBeam {
  id: string;
  sourceX: number;
  sourceY: number;
  aimAngle: number;
  beamWidth?: number;
  sourceWidth?: number;
  height?: number;
  falloff?: number;
  color?: string;
}

export interface VNScreenLight {
  id: string;
  type: 'candle' | 'star' | 'christmas' | 'sunbeam' | 'shimmer' | 'fireworks';
  x: number;
  y: number;
  size?: number;
  color?: string;
  twinkle?: 'fade' | 'blink' | 'chase' | 'steady';
  twinkleSpeed?: number;
  brightness?: number;
  angle?: number;
  length?: number;
  width?: number;
  height?: number;
  sparkles?: boolean;
  spread?: number;
  every?: number;
}

export type VNSnowAshVariant = 'snow' | 'ash';

export interface VNEffectParams {
  speed?: number;
  blendMode?: 'screen' | 'overlay' | 'soft-light' | 'normal';
  spread?: number;
  particleDensity?: number;
  shimmerSide?: 'left' | 'right' | 'full';
  shimmerDirection?: 'up' | 'down';
  shimmerParticlesOnly?: boolean;
  windStrength?: number;
  dropLength?: number;
  particleSize?: number;
  lineSpacing?: number;
  chromaticSpread?: number;
  blockiness?: number;
  colors?: string[];
  aboveCharacters?: boolean;
  radius?: number;
  softness?: number;
  beams?: VNScreenBeam[];
  lights?: VNScreenLight[];
}

export interface VNScreenOverlayEffect {
  id?: VNID;
  type: VNScreenOverlayEffectType;
  intensity: number;
  intensityVariableId?: VNID | null;
  conditions?: VNCondition[];
  variant?: VNSnowAshVariant;
  color?: string;
  params?: VNEffectParams;
  effectStyle?: 'enhanced';
}

export function clamp01(value: number): number {
  if (Number.isNaN(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

export function normalizeOverlayEffects(
  effects: VNScreenOverlayEffect[] | undefined
): VNScreenOverlayEffect[] {
  if (!effects || effects.length === 0) return [];

  const byType = new Map<VNScreenOverlayEffectType, VNScreenOverlayEffect>();
  for (const effect of effects) {
    const intensity = clamp01(effect.intensity ?? 0);
    if (intensity <= 0 && !effect.intensityVariableId) continue;
    byType.set(effect.type, {
      ...effect,
      intensity,
      variant:
        effect.type === 'snowAsh'
          ? (effect.variant ?? 'snow')
          : effect.variant,
    });
  }

  return Array.from(byType.values());
}

export function upsertOverlayEffect(
  effects: VNScreenOverlayEffect[] | undefined,
  next: VNScreenOverlayEffect
): VNScreenOverlayEffect[] {
  const normalized = normalizeOverlayEffects(effects);
  const intensity = clamp01(next.intensity ?? 0);

  const without = normalized.filter((e) => e.type !== next.type);
  if (intensity <= 0 && !next.intensityVariableId) return without;

  return normalizeOverlayEffects([
    ...without,
    {
      ...next,
      intensity,
      variant:
        next.type === 'snowAsh' ? (next.variant ?? 'snow') : next.variant,
      color: next.color,
      params: next.params,
    },
  ]);
}
