import type { ColorGradeState } from '../types/gameState';

const LUM_R = 0.2126, LUM_G = 0.7152, LUM_B = 0.0722;

const r4 = (n: number) => Math.round(n * 10000) / 10000;

function hexChannel(hex: string, i: number): number {
    const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec((hex || '').trim());
    if (!m) return 1;
    return parseInt(m[1 + i], 16) / 255;
}

export function gradeIsIdentity(g: ColorGradeState | undefined | null): boolean {
    if (!g) return true;
    const tintOn = !!g.tintColor && (g.tintStrength ?? 0) > 0;
    return !tintOn && (g.brightness ?? 0) === 0 && (g.saturation ?? 100) === 100;
}

export function gradeToMatrixValues(g: ColorGradeState): string {
    const strength = Math.max(0, Math.min(100, g.tintStrength ?? 0)) / 100;
    const tintOn = !!g.tintColor && strength > 0;
    const tr = tintOn ? 1 + (hexChannel(g.tintColor!, 0) - 1) * strength : 1;
    const tg = tintOn ? 1 + (hexChannel(g.tintColor!, 1) - 1) * strength : 1;
    const tb = tintOn ? 1 + (hexChannel(g.tintColor!, 2) - 1) * strength : 1;
    const add = Math.max(-100, Math.min(100, g.brightness ?? 0)) / 100;
    const s = Math.max(0, Math.min(200, g.saturation ?? 100)) / 100;

    const sr = (1 - s) * LUM_R, sg = (1 - s) * LUM_G, sb = (1 - s) * LUM_B;
    const m = [
        [(sr + s) * tr, sg * tg, sb * tb, 0, add],
        [sr * tr, (sg + s) * tg, sb * tb, 0, add],
        [sr * tr, sg * tg, (sb + s) * tb, 0, add],
        [0, 0, 0, 1, 0],
    ];
    return m.map(row => row.map(r4).join(' ')).join('  ');
}

export const IDENTITY_MATRIX_VALUES = gradeToMatrixValues({ tintStrength: 0, brightness: 0, saturation: 100, durationSec: 0 });

export interface GradePreset {
    id: string;
    name: string;
    tintColor?: string;
    tintStrength: number;
    brightness: number;
    saturation: number;
}

export const GRADE_PRESETS: GradePreset[] = [
    { id: 'night', name: 'Night', tintColor: '#3352cc', tintStrength: 45, brightness: -18, saturation: 85 },
    { id: 'warmEvening', name: 'Warm evening', tintColor: '#e08840', tintStrength: 35, brightness: -6, saturation: 105 },
    { id: 'dreamy', name: 'Dreamy', tintColor: '#c690e0', tintStrength: 25, brightness: 10, saturation: 80 },
    { id: 'flashback', name: 'Flashback', tintColor: '#d8d0c0', tintStrength: 30, brightness: 8, saturation: 35 },
    { id: 'coldMorning', name: 'Cold morning', tintColor: '#7fb3d5', tintStrength: 30, brightness: 6, saturation: 90 },
    { id: 'sunset', name: 'Sunset', tintColor: '#e0603a', tintStrength: 40, brightness: -4, saturation: 115 },
];
