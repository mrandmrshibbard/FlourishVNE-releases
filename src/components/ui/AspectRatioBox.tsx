import React, { useLayoutEffect, useRef } from 'react';

export function installLegacyInsetStyles() {
    if (typeof document === 'undefined' || typeof CSS === 'undefined' || CSS.supports('inset', '0')) return;
    if (document.getElementById('vn-legacy-inset')) return;
    const style = document.createElement('style');
    style.id = 'vn-legacy-inset';
    style.textContent = '.inset-0{top:0;right:0;bottom:0;left:0}';
    document.head.appendChild(style);
}
installLegacyInsetStyles();

export function parseAspectRatio(value: React.CSSProperties['aspectRatio']): number | null {
    if (value == null || value === '' || value === 'auto') return null;
    const parts = String(value).trim().split('/').map(Number);
    if (parts.length > 2 || parts.some(n => !Number.isFinite(n) || n <= 0)) return null;
    return parts[0] / (parts[1] ?? 1);
}

type Props = React.HTMLAttributes<HTMLElement> & {
    as?: 'div' | 'button' | 'span';
    ratio?: React.CSSProperties['aspectRatio'];
    axis?: 'width' | 'height';
    type?: 'button' | 'submit' | 'reset';
    disabled?: boolean;
};

export default function AspectRatioBox({ as = 'div', ratio, axis = 'width', style, ...props }: Props) {
    const ref = useRef<HTMLElement>(null);
    const owned = useRef<{ dimension: 'width' | 'height'; value: string } | null>(null);
    const value = ratio ?? style?.aspectRatio;
    useLayoutEffect(() => {
        const node = ref.current;
        if (!node) return;
        if (owned.current && node.style[owned.current.dimension] === owned.current.value) {
            const dimension = owned.current.dimension;
            const authored = style?.[dimension];
            node.style[dimension] = authored == null ? '' : typeof authored === 'number' ? `${authored}px` : String(authored);
        }
        owned.current = null;
        if (typeof CSS !== 'undefined' && CSS.supports('aspect-ratio', '1')) return;
        const ratioNumber = parseAspectRatio(value);
        if (!ratioNumber) return;
        const dimension = axis === 'width' ? 'height' : 'width';
        if (style?.[dimension] != null && style[dimension] !== 'auto') return;
        const resize = () => {
            const measured = parseFloat(getComputedStyle(node)[axis]);
            if (!Number.isFinite(measured) || measured < 0) return;
            const result = `${axis === 'width' ? measured / ratioNumber : measured * ratioNumber}px`;
            if (node.style[dimension] !== result) node.style[dimension] = result;
            owned.current = { dimension, value: result };
        };
        resize();
        const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(resize);
        observer?.observe(node);
        if (node.parentElement) observer?.observe(node.parentElement);
        window.addEventListener('resize', resize);
        return () => { observer?.disconnect(); window.removeEventListener('resize', resize); };
    }, [axis, value, style]);
    return React.createElement(as, { ...props, ref, style });
}
