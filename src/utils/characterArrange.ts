import { VNPosition, VNPositionPreset } from '../types';

const PRESET_X: Record<VNPositionPreset, number> = {
    'left': 25,
    'center': 50,
    'right': 75,
    'off-left': -25,
    'off-right': 125,
};

const SPREAD = 15;

const MIN_X = 5;
const MAX_X = 95;

export function computeArrangedPositions(
    characters: { id: string; position: VNPosition }[]
): Map<string, number> {
    const groups = new Map<VNPositionPreset, string[]>();
    for (const char of characters) {
        if (typeof char.position === 'string') {
            const preset = char.position as VNPositionPreset;
            if (preset === 'off-left' || preset === 'off-right') continue;
            let arr = groups.get(preset);
            if (!arr) { arr = []; groups.set(preset, arr); }
            arr.push(char.id);
        }
    }

    const result = new Map<string, number>();

    for (const [preset, ids] of groups) {
        if (ids.length <= 1) continue;

        const baseX = PRESET_X[preset];
        const count = ids.length;
        const totalWidth = (count - 1) * SPREAD;
        const startX = baseX - totalWidth / 2;

        for (let i = 0; i < count; i++) {
            const rawX = startX + i * SPREAD;
            const clampedX = Math.max(MIN_X, Math.min(MAX_X, rawX));
            result.set(ids[i], clampedX);
        }
    }

    return result;
}
