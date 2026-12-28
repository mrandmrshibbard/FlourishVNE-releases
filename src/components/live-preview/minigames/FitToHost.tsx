import React, { useEffect, useRef, useState } from 'react';

export const FitToHost: React.FC<{ children: React.ReactNode; gap?: number; style?: React.CSSProperties }> = ({ children, gap = 14, style }) => {
    const hostRef = useRef<HTMLDivElement>(null);
    const innerRef = useRef<HTMLDivElement>(null);
    const [scale, setScale] = useState(1);
    useEffect(() => {
        const host = hostRef.current, inner = innerRef.current;
        if (!host || !inner || typeof ResizeObserver === 'undefined') return;
        const fit = () => {
            const w = inner.offsetWidth, h = inner.offsetHeight;
            if (!w || !h || !host.clientWidth || !host.clientHeight) return;
            setScale(Math.min(1, (host.clientWidth * 0.96) / w, (host.clientHeight * 0.96) / h));
        };
        const ro = new ResizeObserver(fit);
        ro.observe(host); ro.observe(inner);
        fit();
        return () => ro.disconnect();
    }, []);
    return (
        <div ref={hostRef} style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', ...style }}>
            <div ref={innerRef} style={{ transform: `scale(${scale})`, transformOrigin: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap, flexShrink: 0 }}>
                {children}
            </div>
        </div>
    );
};

export default FitToHost;
