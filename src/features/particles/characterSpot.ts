import type { VNParticleConfig } from '../scene/types';

export interface CharacterSpot { x?: number; y?: number; spreadX?: number; spreadY?: number }

export const CHARACTER_SPOTS = { head: { x: 50, y: 5 }, middle: { x: 50, y: 50 }, feet: { x: 50, y: 95 } } as const;
export type CharacterSpotName = keyof typeof CHARACTER_SPOTS | 'custom';

export function spotName(spot: CharacterSpot, fallbackY = 25): CharacterSpotName {
    const x = spot.x ?? 50, y = spot.y ?? fallbackY;
    for (const [name, at] of Object.entries(CHARACTER_SPOTS)) if (at.x === x && at.y === y) return name as CharacterSpotName;
    return 'custom';
}

const num = (v: unknown, min: number, max: number, fallback: number) => typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;

export function spotArea(character: { left: number; top: number; width: number; height: number }, frame: { left: number; top: number; width: number; height: number },
    spot: CharacterSpot, fallbackY = 25): Pick<VNParticleConfig, 'emitterX' | 'emitterY' | 'emitterWidth' | 'emitterHeight'> {
    const x = num(spot.x, -100, 200, 50), y = num(spot.y, -100, 200, fallbackY);
    const sx = num(spot.spreadX, 0, 200, 0), sy = num(spot.spreadY, 0, 200, 0);
    const w = frame.width || 1, h = frame.height || 1;
    return {
        emitterX: (character.left + character.width * x / 100 - frame.left) / w * 100,
        emitterY: (character.top + character.height * y / 100 - frame.top) / h * 100,
        emitterWidth: character.width * sx / 100 / w * 100,
        emitterHeight: character.height * sy / 100 / h * 100,
    };
}

export function startFromConfig(config: VNParticleConfig, root: ParentNode, frame: { left: number; top: number; width: number; height: number }): VNParticleConfig {
    const from = config.startFrom;
    if (!from || from.kind !== 'character' || !from.id) return config;
    const el = root.querySelector(`[data-vn-character="${CSS.escape(from.id)}"]`), r = el?.getBoundingClientRect();
    if (!r || !r.width || !r.height || !frame.width || !frame.height) return { ...config, emitRate: 0, sendCount: undefined, burstCount: undefined };
    return { ...config, ...spotArea(r, frame, from, CHARACTER_SPOTS.head.y) };
}
