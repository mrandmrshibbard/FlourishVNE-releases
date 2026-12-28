import type { VNProjectUI } from '../../../features/ui/types';

type Rgba = [number, number, number, number];

export function readColor(value: string | undefined | null): Rgba | null {
    const v = (value ?? '').trim();
    const hex = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(v)?.[1];
    if (hex) {
        const full = hex.length < 5 ? [...hex].map(c => c + c).join('') : hex;
        const at = (i: number) => parseInt(full.slice(i, i + 2), 16);
        return [at(0), at(2), at(4), full.length === 8 ? at(6) / 255 : 1];
    }
    const parts = /^rgba?\(([^)]+)\)$/i.exec(v)?.[1].split(/[\s,/]+/).filter(Boolean);
    if (!parts || parts.length < 3) return null;
    const n = parts.map(p => p.endsWith('%') ? parseFloat(p) / 100 : parseFloat(p));
    if (n.some(x => !Number.isFinite(x))) return null;
    const channel = (i: number) => parts[i].endsWith('%') ? n[i] * 255 : n[i];
    return [channel(0), channel(1), channel(2), n[3] ?? 1];
}
const over = (top: Rgba, below: Rgba): Rgba => [0, 1, 2].map(i => top[i] * top[3] + below[i] * (1 - top[3])).concat(1) as Rgba;
const luminance = (c: Rgba) => {
    const [r, g, b] = c.slice(0, 3).map(x => { const s = Math.max(0, Math.min(255, x)) / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const isLight = (c: Rgba) => 1.05 / (luminance(c) + 0.05) < 3;

const DARK: Rgba = [11, 13, 18, 1];
const DARK_TEXT = '#1f2430';

export interface PhoneInk {
    text: string;
    row: (background?: string) => string;
    status: string;
    icon: string;
    timer: string;
    ring: string;
}
export function phoneInk(ui: VNProjectUI, covered = false): PhoneInk {
    const screen = covered ? DARK : readColor(ui.phoneScreenColor || '#0b0d12') ?? DARK;
    const base = over(screen, DARK);
    const lightOn = (background?: string) => { const c = readColor(background); return isLight(c ? over(c, base) : base); };
    const light = isLight(base);
    const frame = ui.phoneShellImage ? null : readColor(ui.phoneShellColor || '#16181d');
    return {
        text: light ? DARK_TEXT : '#f0e6ff',
        row: background => lightOn(background) ? DARK_TEXT : '#ffffff',
        status: lightOn(ui.phoneStatusBarColor) ? DARK_TEXT : '#ffffff',
        icon: light ? DARK_TEXT : '#cbd5e1',
        timer: light ? '#1f2430bf' : '#ffffffb3',
        ring: frame && isLight(over(frame, DARK)) ? '#1f243073' : '#ffffff47',
    };
}
