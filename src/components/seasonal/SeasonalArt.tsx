import React, { useEffect, useState } from 'react';

export const SeasonalStyles: React.FC = () => (
    <style>{`
        @keyframes vnsea-flap { to { transform: scaleY(.45); } }
        @keyframes vnsea-fly { 0% { transform: translate(-80px, 0); } 25% { transform: translate(25vw, -8px); } 50% { transform: translate(50vw, 6px); } 75% { transform: translate(75vw, -6px); } 100% { transform: translate(calc(100vw + 80px), 2px); } }
        @keyframes vnsea-fall { 0% { transform: translate(0, -20px) rotate(0); opacity: 0; } 10% { opacity: .95; } 100% { transform: translate(var(--drift, 40px), var(--fall, 120px)) rotate(var(--spin, 300deg)); opacity: 0; } }
        @keyframes vnsea-blink { 0%, 100% { opacity: 1; } 50% { opacity: .35; } }
        @keyframes vnsea-twinkle { 0%, 100% { opacity: .55; } 50% { opacity: 1; } }
        @keyframes vnsea-glow { 0%, 100% { opacity: .85; } 50% { opacity: 1; } }
        .vnsea-still *, .vnsea-still { animation: none !important; }
        @media (prefers-reduced-motion: reduce) { [data-vnsea] * { animation: none !important; } }
    `}</style>
);

export const Cobweb: React.FC<{ size: number; style?: React.CSSProperties; flip?: 'x' | 'y' | 'xy'; color?: string }> = ({ size, style, flip, color = '#e9e3f5' }) => {
    const A = [0, 22.5, 45, 67.5, 90].map(d => (d * Math.PI) / 180);
    let d = A.map(a => `M0 0L${(120 * Math.cos(a)).toFixed(1)} ${(120 * Math.sin(a)).toFixed(1)}`).join('');
    for (const r of [26, 52, 78, 104]) for (let i = 0; i < A.length - 1; i++) {
        const a = A[i], b = A[i + 1], m = (a + b) / 2;
        d += `M${(r * Math.cos(a)).toFixed(1)} ${(r * Math.sin(a)).toFixed(1)}Q${(r * 0.8 * Math.cos(m)).toFixed(1)} ${(r * 0.8 * Math.sin(m)).toFixed(1)} ${(r * Math.cos(b)).toFixed(1)} ${(r * Math.sin(b)).toFixed(1)}`;
    }
    const transform = flip === 'x' ? 'scaleX(-1)' : flip === 'y' ? 'scaleY(-1)' : flip === 'xy' ? 'scale(-1,-1)' : undefined;
    return <svg aria-hidden viewBox="0 0 120 120" width={size} height={size} style={{ position: 'absolute', transform, ...style }}><path d={d} fill="none" stroke={color} strokeWidth={1.2} /></svg>;
};

export const Bat: React.FC<{ size: number; top: string | number; delay?: number; duration?: number; style?: React.CSSProperties }> = ({ size, top, delay = 0, duration = 18, style }) => (
    <div aria-hidden style={{ position: 'absolute', left: 0, top, width: size * 2.2, height: size, animation: `vnsea-fly ${duration}s linear ${delay}s infinite`, ...style }}>
        <svg viewBox="0 0 24 11" width="100%" height="100%" style={{ overflow: 'visible', animation: 'vnsea-flap .32s ease-in-out infinite alternate', transformOrigin: '50% 60%' }}>
            <path d="M12 3c-1 0-1.6.8-1.8 1.6C9 2.8 6.5 1 3 1.5 4.2 2.6 4 4 0 4.6c2.6.6 4 2.2 4.6 4.4C6 7.4 8.4 7 10 8.4 10.8 9.6 11.4 10.6 12 11c.6-.4 1.2-1.4 2-2.6 1.6-1.4 4-1 5.4.6.6-2.2 2-3.8 4.6-4.4-4-.6-4.2-2-3-3.1C17.5 1 15 2.8 13.8 4.6 13.6 3.8 13 3 12 3z" fill="#2d1838" stroke="#ff9a3c" strokeOpacity={0.6} strokeWidth={0.5} />
        </svg>
    </div>
);

export const Pumpkin: React.FC<{ size: number; style?: React.CSSProperties; face?: boolean }> = ({ size, style, face = true }) => (
    <svg aria-hidden viewBox="0 0 40 34" width={size} height={size * 0.85} style={{ position: 'absolute', filter: face ? 'drop-shadow(0 0 6px rgba(255,140,40,.45))' : undefined, ...style }}>
        <path d="M20 7c.5-3 3-5.5 6-5" stroke="#4f8a2b" strokeWidth={3} fill="none" strokeLinecap="round" />
        <ellipse cx="12" cy="21" rx="10" ry="12" fill="#d9651a" /><ellipse cx="28" cy="21" rx="10" ry="12" fill="#d9651a" /><ellipse cx="20" cy="21" rx="9.5" ry="13" fill="#f08a2c" />
        {face
            ? <path d="M13 17l3.5 4h-7zM27 17l3.5 4h-7zM12 25q8 6 16 0l-2.5 3-2-1.5-1.5 2-2-2-2 2-1.5-2-2 1.5z" fill="#ffd36b" style={{ animation: 'vnsea-glow 2.4s ease-in-out infinite' }} />
            : <path d="M20 9v24M12 11q-4 10 0 22M28 11q4 10 0 22" stroke="#c2561a" strokeWidth={1.2} fill="none" opacity={0.7} />}
    </svg>
);

const LEAF_PATH = 'M12 1l2.6 5.6 5.4-1.8-2.3 5.2 5.3 2.6-5.6 1.2.8 5.6L12 15.6 7.8 19.4l.8-5.6L3 12.6l5.3-2.6L6 4.8l5.4 1.8z';
export const LEAF_COLORS = ['#e2683c', '#f2a541', '#c2414f', '#e8c547', '#a3b94a'];

export const Leaf: React.FC<{ size: number; color: string; style?: React.CSSProperties; fall?: number; delay?: number; duration?: number; rotate?: number }> = ({ size, color, style, fall, delay = 0, duration = 9, rotate = 0 }) => (
    <svg aria-hidden viewBox="0 0 24 24" width={size} height={size} style={{
        position: 'absolute', transform: rotate ? `rotate(${rotate}deg)` : undefined,
        ...(fall ? { animation: `vnsea-fall ${duration}s linear ${delay}s infinite`, ['--fall' as string]: `${fall}px` } : {}), ...style,
    }}>
        <path d={LEAF_PATH} fill={color} /><path d="M12 15v8" stroke={color} strokeWidth={1.4} />
    </svg>
);

export const Turkey: React.FC<{ size: number; style?: React.CSSProperties }> = ({ size, style }) => (
    <svg aria-hidden viewBox="-12 -4 104 80" width={size * 1.3} height={size} style={{ position: 'absolute', ...style }}>
        {[-72, -36, 0, 36, 72].map((a, i) => <ellipse key={a} cx="40" cy="18" rx="9" ry="22" fill={['#c2414f', '#e2683c', '#f2a541', '#e2683c', '#c2414f'][i]} transform={`rotate(${a} 40 42)`} />)}
        <ellipse cx="40" cy="48" rx="15" ry="17" fill="#7a4a2a" /><circle cx="40" cy="31" r="8.5" fill="#8f5c36" />
        <circle cx="37" cy="29" r="2" fill="#fff" /><circle cx="43" cy="29" r="2" fill="#fff" /><circle cx="37.3" cy="29.4" r="1" fill="#1a0e05" /><circle cx="43.3" cy="29.4" r="1" fill="#1a0e05" />
        <path d="M38 33l2 4 2-4z" fill="#f2b233" /><path d="M41.5 34.5q3 4 0 7.5q-2.2-3.5 0-7.5" fill="#d9403a" />
        <path d="M35 63v7M45 63v7" stroke="#f2b233" strokeWidth={2.2} strokeLinecap="round" />
    </svg>
);

export const LightString: React.FC<{ colors: string[]; count: number; bulb: number; sag?: number; style?: React.CSSProperties; wire?: string }> = ({ colors, count, bulb, sag = 8, style, wire = '#2f3b33' }) => {
    let path = 'M0 1';
    for (let i = 1; i <= count; i++) path += ` Q${(i - 0.5) / count * 100} ${sag} ${i / count * 100} 1`;
    return (
        <div aria-hidden style={{ position: 'absolute', left: 0, right: 0, top: 0, height: sag + bulb * 2, ...style }}>
            <svg viewBox={`0 0 100 ${sag + 2}`} preserveAspectRatio="none" width="100%" height={sag + 2} style={{ position: 'absolute', left: 0, top: 0 }}>
                <path d={path} fill="none" stroke={wire} strokeWidth={1.2} vectorEffect="non-scaling-stroke" />
            </svg>
            {Array.from({ length: count }, (_, i) => {
                const c = colors[i % colors.length];
                return <span key={i} style={{
                    position: 'absolute', left: `${((i + 0.5) / count) * 100}%`, top: sag * 0.82,
                    width: bulb, height: bulb * 1.45, marginLeft: -bulb / 2, borderRadius: '50% 50% 50% 50% / 40% 40% 60% 60%',
                    background: `radial-gradient(circle at 50% 35%, #fff 0 18%, ${c} 45%)`, boxShadow: `0 0 ${bulb * 1.4}px ${c}`,
                    animation: `vnsea-blink 2.6s ease-in-out ${-(i % 5) * 0.5}s infinite`,
                }} />;
            })}
        </div>
    );
};

export const Snowfall: React.FC<{ count: number; fall: number; maxSize?: number; opacity?: number }> = ({ count, fall, maxSize = 5, opacity = 0.85 }) => (
    <>{Array.from({ length: count }, (_, i) => {
        const size = 2 + (i % Math.max(1, maxSize - 1));
        return <span key={i} aria-hidden style={{
            position: 'absolute', top: -8, left: `${(i * 37.3 + 11) % 100}%`, width: size, height: size, borderRadius: '50%', background: '#fff', opacity,
            animation: `vnsea-fall ${6 + (i % 5) * 1.3}s linear ${-((i * 0.77) % 9)}s infinite`,
            ['--fall' as string]: `${fall}px`, ['--drift' as string]: `${(i % 2 ? 1 : -1) * (6 + (i % 4) * 5)}px`, ['--spin' as string]: '0deg',
        } as React.CSSProperties} />;
    })}</>
);

export const PineTree: React.FC<{ size: number; style?: React.CSSProperties; color?: string }> = ({ size, style, color = '#123c2c' }) => (
    <svg aria-hidden viewBox="0 0 60 90" width={size * 0.67} height={size} style={{ position: 'absolute', ...style }}>
        <rect x="26" y="74" width="8" height="16" fill="#3b2a1d" />
        <path d="M30 4L48 34H38L54 58H40L58 80H2L20 58H6L22 34H12z" fill={color} />
        <path d="M30 4L40 21Q30 26 20 21zM21 34Q30 38 39 34L44 42Q30 47 16 42zM14 58Q30 63 46 58L51 65Q30 71 9 65z" fill="#f4f8ff" opacity={0.9} />
    </svg>
);

export const Skyline: React.FC<{ width: number; height: number; style?: React.CSSProperties; color?: string; seed?: number }> = ({ width, height, style, color = '#141b3d', seed = 7 }) => {
    let s = seed;
    const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
    const parts: React.ReactNode[] = [];
    let x = 0, k = 0;
    while (x < width) {
        const bw = width * (0.04 + rnd() * 0.05), bh = height * (0.35 + rnd() * 0.65);
        parts.push(<rect key={`b${k}`} x={x} y={height - bh} width={bw} height={bh} fill={color} />);
        const cell = Math.max(3, height / 22);
        for (let wy = height - bh + cell; wy < height - cell; wy += cell * 1.6) for (let wx = x + cell * 0.8; wx < x + bw - cell; wx += cell * 1.5) {
            if (rnd() > 0.42) parts.push(<rect key={`w${k}-${wx.toFixed(0)}-${wy.toFixed(0)}`} x={wx} y={wy} width={cell * 0.6} height={cell * 0.8} fill="#ffd166" opacity={0.45 + rnd() * 0.55} />);
        }
        x += bw + width * 0.004; k++;
    }
    return <svg aria-hidden viewBox={`0 0 ${width} ${height}`} width={width} height={height} preserveAspectRatio="xMidYMax slice" style={{ position: 'absolute', ...style }}>{parts}</svg>;
};

const DIGITS: Record<string, string[]> = {
    0: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'], 1: ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
    2: ['01110', '10001', '00001', '00010', '00100', '01000', '11111'], 3: ['11111', '00010', '00100', '00010', '00001', '10001', '01110'],
    4: ['00010', '00110', '01010', '10010', '11111', '00010', '00010'], 5: ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
    6: ['00110', '01000', '10000', '11110', '10001', '10001', '01110'], 7: ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
    8: ['01110', '10001', '10001', '01110', '10001', '10001', '01110'], 9: ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
};

export function useCurrentYear(): number {
    const [year, setYear] = useState(() => new Date().getFullYear());
    useEffect(() => {
        const id = window.setInterval(() => setYear(new Date().getFullYear()), 30_000);
        return () => window.clearInterval(id);
    }, []);
    return year;
}

export const BulbYear: React.FC<{ year: number; cell: number; style?: React.CSSProperties; label?: string }> = ({ year, cell, style, label }) => {
    const text = String(year);
    const digitW = 5 * cell, gap = cell * 1.4;
    const width = text.length * digitW + (text.length - 1) * gap, height = 7 * cell;
    const r = cell * 0.44;
    const id = React.useId().replace(/:/g, '');
    return (
        <svg role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} viewBox={`${-cell} ${-cell} ${width + cell * 2} ${height + cell * 2}`}
            width={width + cell * 2} height={height + cell * 2} style={{ overflow: 'visible', ...style }}>
            <defs>
                <radialGradient id={`${id}-on`} cx="45%" cy="40%" r="60%"><stop offset="0%" stopColor="#ffffff" /><stop offset="35%" stopColor="#fff2c2" /><stop offset="70%" stopColor="#ffcf5a" /><stop offset="100%" stopColor="#e89b1c" /></radialGradient>
                <filter id={`${id}-glow`} x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation={cell * 0.6} result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
            </defs>
            {[...text].map((ch, di) => (DIGITS[ch] || []).map((row, ry) => [...row].map((bit, rx) => {
                const cx = di * (digitW + gap) + rx * cell + cell / 2, cy = ry * cell + cell / 2, n = di * 35 + ry * 5 + rx;
                return bit === '1'
                    ? <circle key={`${di}-${ry}-${rx}`} cx={cx} cy={cy} r={r} fill={`url(#${id}-on)`} filter={`url(#${id}-glow)`}
                        style={n % 3 === 0 ? { animation: `vnsea-twinkle ${1.6 + (n % 5) * 0.3}s ease-in-out ${-(n % 7) * 0.3}s infinite` } : undefined} />
                    : <circle key={`${di}-${ry}-${rx}`} cx={cx} cy={cy} r={r * 0.7} fill="#ffcf5a" opacity={0.1} />;
            })))}
        </svg>
    );
};
