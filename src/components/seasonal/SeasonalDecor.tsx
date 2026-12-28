import React, { useEffect, useRef } from 'react';
import { useOptionalTheme } from '../../contexts/ThemeContext';
import { useEditorAccessibility } from '../../features/accessibility/useEditorAccessibility';
import { runFireworksSim } from '../live-preview/ScreenOverlayEffects';
import { Bat, BulbYear, Cobweb, LEAF_COLORS, Leaf, LightString, PineTree, Pumpkin, SeasonalStyles, Skyline, Snowfall, Turkey, useCurrentYear } from './SeasonalArt';

export type Season = 'halloween' | 'thanksgiving' | 'christmas' | 'newyear';
const SEASONS: readonly string[] = ['halloween', 'thanksgiving', 'christmas', 'newyear'];

export function useSeasonTheme(): Season | null {
    const ctx = useOptionalTheme();
    const d = ctx?.theme.holiday?.decoration;
    return ctx?.isHoliday && d && SEASONS.includes(d) ? (d as Season) : null;
}

export function useSeason(): Season | null {
    const season = useSeasonTheme();
    const ctx = useOptionalTheme();
    return ctx?.seasonalDecorations ? season : null;
}

const CHRISTMAS_LIGHTS = ['#ff4d5e', '#4fd18b', '#ffd166', '#6cb8ff'];
const GOLD_LIGHTS = ['#ffd166', '#fff1b8', '#ffc14d'];

export function seasonalEditorBackground(season: Season | null): string | undefined {
    return season ? 'var(--gradient-bg)' : undefined;
}

export function seasonalHubBackground(season: Season | null): string | undefined {
    switch (season) {
        case 'halloween': return 'radial-gradient(circle at 88% 14%, rgba(255,233,168,.20) 0%, transparent 26%), linear-gradient(180deg, #1d0e2a 0%, #12081a 55%, #0a040e 100%)';
        case 'thanksgiving': return 'radial-gradient(ellipse at 72% 80%, rgba(255,170,80,.38) 0%, transparent 45%), linear-gradient(180deg, #1a0e07 0%, #3a1b0c 48%, #6e3216 76%, #2a160a 100%)';
        case 'christmas': return 'linear-gradient(180deg, #081230 0%, #10245a 32%, #2c4f8c 58%, #8fa9d4 80%, #dfe8f5 92%, #f6f9fd 100%)';
        case 'newyear': return 'radial-gradient(ellipse at 50% 100%, rgba(255,209,102,.20) 0%, transparent 50%), linear-gradient(180deg, #03050f 0%, #0a1030 62%, #141a40 100%)';
        default: return undefined;
    }
}

const Stars: React.FC<{ count: number; maxTop: number }> = ({ count, maxTop }) => (
    <>{Array.from({ length: count }, (_, i) => (
        <span key={i} aria-hidden style={{
            position: 'absolute', left: `${(i * 61.7) % 100}%`, top: `${(i * 37.1) % maxTop}%`, width: 2 + (i % 2), height: 2 + (i % 2), borderRadius: '50%',
            background: '#fff', opacity: 0.7, animation: `vnsea-twinkle ${2 + (i % 4)}s ease-in-out ${-(i % 6) * 0.5}s infinite`,
        }} />
    ))}</>
);


export const SeasonalHeaderDecor: React.FC = () => {
    const season = useSeason();
    const { reducedMotion } = useEditorAccessibility();
    if (!season) return null;
    return (
        <div data-vnsea aria-hidden className={reducedMotion ? 'vnsea-still' : undefined}
            style={{ position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none', zIndex: -1 }}>
            <SeasonalStyles />
            {season === 'halloween' && <>
                <Cobweb size={70} style={{ left: 0, top: 0, opacity: 0.45 }} />
                <Cobweb size={70} flip="x" style={{ right: 0, top: 0, opacity: 0.45 }} />
                <div style={{ position: 'absolute', right: '24%', top: 6, width: 22, height: 22, borderRadius: '50%', boxShadow: '-5px 3px 0 0 #ffe9a8', opacity: 0.9 }} />
                <Bat size={10} top="16%" duration={22} />
                <Bat size={8} top="55%" delay={-8} duration={27} />
                <Bat size={12} top="32%" delay={-15} duration={19} />
                <Pumpkin size={18} style={{ left: '31%', bottom: -1 }} />
                <Pumpkin size={14} style={{ left: '63%', bottom: -1 }} />
                <Pumpkin size={16} style={{ left: '88%', bottom: -1 }} />
            </>}
            {season === 'thanksgiving' && <>
                {Array.from({ length: 10 }, (_, i) => (
                    <Leaf key={i} size={11 + (i % 3) * 2} color={LEAF_COLORS[i % 5]} fall={120} delay={-i * 1.1} duration={8 + (i % 3)} style={{ left: `${(i * 23 + 4) % 100}%`, top: -14 }} />
                ))}
                <div style={{ position: 'absolute', left: 0, right: 0, bottom: -3, display: 'flex', justifyContent: 'space-around' }}>
                    {Array.from({ length: 40 }, (_, i) => <Leaf key={i} size={10} color={LEAF_COLORS[i % 5]} rotate={(i * 47) % 360} style={{ position: 'relative' }} />)}
                </div>
            </>}
            {season === 'christmas' && <>
                <LightString colors={CHRISTMAS_LIGHTS} count={36} bulb={5} sag={6} />
                <Snowfall count={26} fall={130} maxSize={4} />
            </>}
            {season === 'newyear' && <>
                <LightString colors={GOLD_LIGHTS} count={36} bulb={5} sag={6} wire="#3a3420" />
                <Skyline width={520} height={60} style={{ right: 0, bottom: 0, opacity: 0.8 }} />
                {[12, 34, 52, 71].map((x, i) => <span key={x} style={{ position: 'absolute', left: `${x}%`, top: `${30 + (i % 2) * 30}%`, width: 4, height: 4, borderRadius: '50%', background: '#ffe7a3', boxShadow: '0 0 6px 2px rgba(255,209,102,.7)', animation: `vnsea-blink 1.8s ease-in-out ${-i * 0.4}s infinite` }} />)}
            </>}
        </div>
    );
};

export const SeasonalYearBadge: React.FC<{ cell?: number; style?: React.CSSProperties }> = ({ cell = 3, style }) => {
    const season = useSeason();
    const year = useCurrentYear();
    const { reducedMotion } = useEditorAccessibility();
    if (season !== 'newyear') return null;
    return (
        <span data-vnsea className={reducedMotion ? 'vnsea-still' : undefined} style={{ display: 'inline-flex', alignItems: 'center', pointerEvents: 'none', ...style }}>
            <SeasonalStyles />
            <BulbYear year={year} cell={cell} label={String(year)} />
        </span>
    );
};


const GoldFireworks: React.FC = () => {
    const canvas = useRef<HTMLCanvasElement>(null);
    useEffect(() => {
        const el = canvas.current;
        if (!el) return;
        let stop: (() => void) | null = null;
        const start = () => {
            stop?.();
            stop = runFireworksSim(el, window.innerWidth, window.innerHeight, {
                colors: ['#ffd166', '#fff1b8', '#ffc14d', '#e8eef8', '#f6e3a1'],
                intensity: 0.75, speedMul: 1, continuous: true, maxBursts: 5, heightFrac: 0.55,
            });
        };
        start();
        let raf = 0;
        const onResize = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(start); };
        window.addEventListener('resize', onResize);
        return () => { window.removeEventListener('resize', onResize); cancelAnimationFrame(raf); stop?.(); };
    }, []);
    return <canvas ref={canvas} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />;
};

const Hills: React.FC<{ layers: Array<{ color: string; d: string }>; height: string }> = ({ layers, height }) => (
    <svg aria-hidden viewBox="0 0 1440 300" preserveAspectRatio="none" style={{ position: 'absolute', left: 0, bottom: 0, width: '100%', height }}>
        {layers.map((l, i) => <path key={i} d={l.d} fill={l.color} />)}
    </svg>
);
const HILL_BACK = 'M0 170 C 220 90, 420 120, 640 140 S 1080 80, 1440 130 V300 H0z';
const HILL_FRONT = 'M0 220 C 260 170, 520 200, 760 210 S 1180 170, 1440 200 V300 H0z';

const BareTree: React.FC<{ size: number; style: React.CSSProperties; flip?: boolean }> = ({ size, style, flip }) => (
    <svg aria-hidden viewBox="0 0 100 140" width={size * 0.72} height={size} style={{ position: 'absolute', transform: flip ? 'scaleX(-1)' : undefined, ...style }}>
        <path d="M48 140 L50 70 L28 40 L22 18 M50 70 L52 46 L70 22 L80 8 M52 46 L46 26 M50 90 L74 66 L90 60 M50 100 L30 82 L12 78" stroke="#0b040d" strokeWidth={7} strokeLinecap="round" fill="none" />
    </svg>
);

const AutumnTree: React.FC<{ size: number; color: string; style: React.CSSProperties }> = ({ size, color, style }) => (
    <svg aria-hidden viewBox="0 0 60 80" width={size * 0.75} height={size} style={{ position: 'absolute', ...style }}>
        <rect x="27" y="48" width="6" height="32" fill="#2a170c" />
        <circle cx="30" cy="30" r="22" fill={color} /><circle cx="18" cy="38" r="13" fill={color} /><circle cx="43" cy="38" r="13" fill={color} />
    </svg>
);

const Cabin: React.FC<{ size: number; style: React.CSSProperties }> = ({ size, style }) => (
    <svg aria-hidden viewBox="0 0 100 80" width={size} height={size * 0.8} style={{ position: 'absolute', ...style }}>
        <rect x="14" y="36" width="72" height="44" fill="#4a2f22" />
        <path d="M6 40 L50 8 L94 40z" fill="#f4f8ff" />
        <rect x="58" y="12" width="9" height="16" fill="#3b2a1d" /><rect x="56" y="10" width="13" height="4" fill="#f4f8ff" />
        <rect x="26" y="48" width="16" height="14" fill="#ffd166" style={{ filter: 'drop-shadow(0 0 8px #ffb74a)' }} />
        <rect x="56" y="52" width="14" height="28" fill="#2c1b13" />
    </svg>
);

export const SeasonalHubScene: React.FC = () => {
    const season = useSeason();
    const { reducedMotion } = useEditorAccessibility();
    if (!season) return null;
    return (
        <div data-vnsea aria-hidden className={`fixed inset-0 pointer-events-none overflow-hidden z-0${reducedMotion ? ' vnsea-still' : ''}`}>
            <SeasonalStyles />
            {season === 'halloween' && <>
                <Stars count={40} maxTop={45} />
                <div style={{ position: 'absolute', right: '9vw', top: '8vh', width: 120, height: 120, borderRadius: '50%', background: 'radial-gradient(circle at 40% 40%, #fff8dc, #ffe9a8 60%, #f1cf7d)', boxShadow: '0 0 60px 18px rgba(255,233,168,.35)' }} />
                <Cobweb size={210} style={{ left: 0, top: 0, opacity: 0.4 }} />
                <Cobweb size={210} flip="x" style={{ right: 0, top: 0, opacity: 0.4 }} />
                {[[14, '9%', 0, 24], [22, '18%', -6, 30], [12, '26%', -12, 21], [18, '36%', -3, 27], [26, '14%', -18, 34], [10, '42%', -9, 19], [16, '22%', -24, 25]].map(([size, top, delay, dur], i) =>
                    <Bat key={i} size={size as number} top={top as string} delay={delay as number} duration={dur as number} />)}
                <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '30vh', background: 'linear-gradient(180deg, transparent, rgba(120,60,160,.18) 60%, rgba(60,20,80,.3))' }} />
                <Hills height="24vh" layers={[{ color: '#1a0b22', d: HILL_BACK }, { color: '#0c0510', d: HILL_FRONT }]} />
                <BareTree size={220} style={{ left: '3vw', bottom: '9vh' }} />
                <BareTree size={170} flip style={{ right: '5vw', bottom: '10vh' }} />
                {['12%', '24%', '71%', '83%', '91%'].map((left, i) => <Pumpkin key={left} size={34 + (i % 3) * 10} style={{ left, bottom: `${3 + (i % 2) * 2}vh` }} />)}
            </>}
            {season === 'thanksgiving' && <>
                <Hills height="26vh" layers={[{ color: '#4a2410', d: HILL_BACK }, { color: '#2a150a', d: HILL_FRONT }]} />
                {[['4%', 120, '#c2414f'], ['11%', 150, '#e2683c'], ['19%', 110, '#e8c547'], ['78%', 140, '#f2a541'], ['86%', 115, '#c2414f'], ['93%', 150, '#e2683c']].map(([left, size, color]) =>
                    <AutumnTree key={left as string} size={size as number} color={color as string} style={{ left: left as string, bottom: '15vh' }} />)}
                {Array.from({ length: 26 }, (_, i) => (
                    <Leaf key={i} size={14 + (i % 4) * 4} color={LEAF_COLORS[i % 5]} fall={1100} delay={-((i * 1.7) % 16)} duration={14 + (i % 5) * 2}
                        style={{ left: `${(i * 37.7 + 3) % 100}%`, top: -30 }} />
                ))}
                <Turkey size={120} style={{ left: '7vw', bottom: '3vh' }} />
                <Pumpkin size={44} face={false} style={{ left: 'calc(7vw + 160px)', bottom: '3vh' }} />
                <div style={{ position: 'absolute', left: 'calc(7vw + 214px)', bottom: '3vh', width: 64, height: 40, borderRadius: 6, background: 'repeating-linear-gradient(90deg, #d9a441 0 6px, #c48e2e 6px 9px)', boxShadow: 'inset 0 -6px 0 rgba(0,0,0,.2)' }} />
            </>}
            {season === 'christmas' && <>
                <Stars count={36} maxTop={40} />
                <LightString colors={CHRISTMAS_LIGHTS} count={28} bulb={10} sag={22} />
                <Hills height="22vh" layers={[{ color: '#dfe8f5', d: HILL_BACK }, { color: '#f6f9fd', d: HILL_FRONT }]} />
                {[['2%', 150], ['8%', 110], ['14%', 170], ['80%', 160], ['87%', 120], ['93%', 140]].map(([left, size]) =>
                    <PineTree key={left as string} size={size as number} style={{ left: left as string, bottom: '11vh' }} />)}
                <Cabin size={130} style={{ left: '21vw', bottom: '9vh' }} />
                <div style={{ position: 'absolute', inset: 0 }}><Snowfall count={90} fall={1100} maxSize={6} /></div>
            </>}
            {season === 'newyear' && <>
                <Stars count={50} maxTop={55} />
                {!reducedMotion && <GoldFireworks />}
                <LightString colors={GOLD_LIGHTS} count={28} bulb={9} sag={20} wire="#3a3420" />
                <Skyline width={1600} height={230} style={{ left: 0, bottom: 0, width: '100%', height: 'auto' }} />
            </>}
        </div>
    );
};

export const SeasonalHubYear: React.FC = () => <SeasonalYearBadge cell={9} style={{ marginBottom: 16 }} />;
