import React, { useRef, useLayoutEffect } from 'react';

export const GradientText: React.FC<{
    style?: React.CSSProperties | null;
    className?: string;
    children: React.ReactNode;
}> = ({ style, className, children }) => {
    const ref = useRef<HTMLSpanElement>(null);
    const isClip = !!style && ((style as any).WebkitBackgroundClip === 'text' || (style as any).backgroundClip === 'text');
    const bg = (style as any)?.background ?? (style as any)?.backgroundImage;

    useLayoutEffect(() => {
        const el = ref.current;
        if (!el || !isClip) return;
        const s = el.style as any;
        s.webkitBackgroundClip = 'initial';
        s.backgroundClip = 'initial';
        void el.offsetHeight;
        s.webkitBackgroundClip = 'text';
        s.backgroundClip = 'text';
    }, [bg, isClip]);

    return <span ref={ref} className={className} style={style || undefined}>{children}</span>;
};

export default GradientText;
