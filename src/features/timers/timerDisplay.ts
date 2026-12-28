
export type TimerDisplayFormat = 'clock' | 'seconds';
export type TimerDisplaySize = 'small' | 'medium' | 'large';

export interface TimerDisplayFields {
    showOnScreen?: boolean;
    displayX?: number;
    displayY?: number;
    displayLabel?: string;
    displayFormat?: TimerDisplayFormat;
    displaySize?: TimerDisplaySize;
    displayColor?: string;
    displayBackground?: string;
    displayWarnBelow?: number;
    displayWarnColor?: string;
}

export interface TimerDisplayConfig {
    x: number; y: number;
    label?: string;
    format: TimerDisplayFormat;
    size: TimerDisplaySize;
    color: string;
    background: string;
    warnBelow: number;
    warnColor: string;
}

export const TIMER_DISPLAY_DEFAULTS = {
    x: 1, y: 0, format: 'clock' as TimerDisplayFormat, size: 'medium' as TimerDisplaySize,
    color: '#ffffff', background: 'rgba(15, 23, 42, 0.6)', warnBelow: 0, warnColor: '#f87171',
};

const unit = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : d);

export function timerDisplayOf(cfg: TimerDisplayFields | undefined | null): TimerDisplayConfig | undefined {
    if (!cfg?.showOnScreen) return undefined;
    const D = TIMER_DISPLAY_DEFAULTS;
    const label = typeof cfg.displayLabel === 'string' && cfg.displayLabel.trim() ? cfg.displayLabel.trim() : undefined;
    return {
        x: unit(cfg.displayX, D.x),
        y: unit(cfg.displayY, D.y),
        ...(label ? { label } : {}),
        format: cfg.displayFormat === 'seconds' ? 'seconds' : 'clock',
        size: cfg.displaySize === 'small' || cfg.displaySize === 'large' ? cfg.displaySize : 'medium',
        color: cfg.displayColor || D.color,
        background: cfg.displayBackground || D.background,
        warnBelow: typeof cfg.displayWarnBelow === 'number' && cfg.displayWarnBelow > 0 ? cfg.displayWarnBelow : 0,
        warnColor: cfg.displayWarnColor || D.warnColor,
    };
}

export function formatTimerValue(value: number, mode: 'countdown' | 'stopwatch', format: TimerDisplayFormat): string {
    const v = Number.isFinite(value) ? Math.max(0, value) : 0;
    const whole = mode === 'countdown' ? Math.ceil(v - 1e-6) : Math.floor(v + 1e-6);
    if (format === 'seconds') return String(whole);
    const h = Math.floor(whole / 3600), m = Math.floor((whole % 3600) / 60), s = whole % 60;
    const ss = String(s).padStart(2, '0');
    return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

export interface ShownTimer { key: string; text: string; warn: boolean; display: TimerDisplayConfig }

export function shownTimers(timers: Map<string, { value: number; mode: 'countdown' | 'stopwatch'; display?: TimerDisplayConfig }>): ShownTimer[] {
    const out: ShownTimer[] = [];
    timers.forEach((t, key) => {
        if (!t.display) return;
        const text = formatTimerValue(t.value, t.mode, t.display.format);
        const warn = t.mode === 'countdown' && t.display.warnBelow > 0 && t.value <= t.display.warnBelow + 1e-6;
        out.push({ key, text, warn, display: t.display });
    });
    return out;
}

export function sameShownTimers(a: ShownTimer[], b: ShownTimer[]): boolean {
    return a.length === b.length && a.every((x, i) => x.key === b[i].key && x.text === b[i].text && x.warn === b[i].warn && x.display === b[i].display);
}

export const TIMER_FONT_PX: Record<TimerDisplaySize, number> = { small: 22, medium: 32, large: 48 };
