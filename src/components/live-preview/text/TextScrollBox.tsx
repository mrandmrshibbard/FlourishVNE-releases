import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { VNTextScrollMode } from '../../../types/shared';

export interface TextScrollBoxHandle {
    scrollBy(px: number): void;
    scrollPage(dir: -1 | 1): void;
    atTop(): boolean;
    atBottom(): boolean;
    canScroll(): boolean;
}

export interface TextScrollBoxProps {
    mode: VNTextScrollMode;
    pin?: 'bottom' | 'none';
    fadeTop?: number;
    fadeBottom?: number;
    speed?: number;
    loop?: boolean;
    startDelayMs?: number;
    holdAtEnd?: boolean;
    scrollbar?: 'hidden' | 'auto';
    resetKey?: string | number;
    forcePin?: boolean;
    apiRef?: React.MutableRefObject<TextScrollBoxHandle | null>;
    style?: React.CSSProperties;
    contentStyle?: React.CSSProperties;
    className?: string;
    onCrawlFinish?: () => void;
    children: React.ReactNode;
}

const DEFAULT_CRAWL_SPEED = 40;

export const crawlEndPx = (viewH: number, contentH: number, holdAtEnd?: boolean): number =>
    holdAtEnd ? Math.min(0, viewH - contentH) : -contentH;
const BOTTOM_EPSILON = 4;

export const TextScrollBox: React.FC<TextScrollBoxProps> = ({
    mode, pin = 'none', fadeTop = 0, fadeBottom = 0, speed, loop, startDelayMs, holdAtEnd,
    scrollbar = 'hidden', resetKey, forcePin, apiRef, style, contentStyle, className,
    onCrawlFinish, children,
}) => {
    const viewRef = useRef<HTMLDivElement>(null);
    const contentRef = useRef<HTMLDivElement>(null);
    const stick = useRef(true);
    const [crawlStyle, setCrawlStyle] = useState<React.CSSProperties | null>(null);
    const [edges, setEdges] = useState({ top: false, bottom: false });

    const isPlayer = mode === 'player';
    const isCrawl = mode === 'crawl';

    const syncEdges = useCallback(() => {
        const el = viewRef.current;
        if (!el) return;
        const top = el.scrollTop > BOTTOM_EPSILON;
        const bottom = el.scrollHeight - el.scrollTop - el.clientHeight > BOTTOM_EPSILON;
        setEdges(p => (p.top === top && p.bottom === bottom ? p : { top, bottom }));
    }, []);

    const handleScroll = useCallback(() => {
        const el = viewRef.current;
        if (el) stick.current = el.scrollHeight - el.scrollTop - el.clientHeight <= BOTTOM_EPSILON;
        syncEdges();
    }, [syncEdges]);

    useLayoutEffect(() => {
        if (!isPlayer || pin !== 'bottom') return;
        const el = viewRef.current;
        const content = contentRef.current;
        if (!el || !content || typeof ResizeObserver === 'undefined') return;
        const follow = () => {
            if (stick.current || forcePin) el.scrollTop = el.scrollHeight;
            syncEdges();
        };
        follow();
        const ro = new ResizeObserver(follow);
        ro.observe(content);
        return () => ro.disconnect();
    }, [isPlayer, pin, forcePin, syncEdges]);

    useEffect(() => { stick.current = true; }, [resetKey]);

    const [measure, setMeasure] = useState({ content: 0, view: 0 });
    useLayoutEffect(() => {
        if (!isCrawl) return;
        const el = viewRef.current;
        const content = contentRef.current;
        if (!el || !content) return;
        const read = () => {
            const c = content.scrollHeight;
            const v = el.clientHeight;
            setMeasure(p => (Math.abs(p.content - c) < 1 && Math.abs(p.view - v) < 1 ? p : { content: c, view: v }));
        };
        const raf = requestAnimationFrame(read);
        if (typeof ResizeObserver === 'undefined') return () => cancelAnimationFrame(raf);
        const ro = new ResizeObserver(() => requestAnimationFrame(read));
        ro.observe(content);
        ro.observe(el);
        return () => { cancelAnimationFrame(raf); ro.disconnect(); };
    }, [isCrawl]);

    useEffect(() => {
        if (!isCrawl || measure.view <= 0) { return; }
        const endPx = crawlEndPx(measure.view, measure.content, holdAtEnd && !loop);
        const distance = measure.view - endPx;
        const pxPerSec = Math.max(1, speed || DEFAULT_CRAWL_SPEED);
        const duration = distance / pxPerSec;
        setCrawlStyle({
            animation: `vn-crawl ${duration}s linear ${(startDelayMs || 0) / 1000}s ${loop ? 'infinite' : 'forwards'}`,
            ['--vn-crawl-start' as any]: `${measure.view}px`,
            ['--vn-crawl-end' as any]: `${endPx}px`,
            willChange: 'transform',
        });
    }, [isCrawl, measure, speed, loop, startDelayMs, holdAtEnd]);

    const finishedRef = useRef(false);
    useEffect(() => { finishedRef.current = false; }, [resetKey]);
    const handleAnimEnd = useCallback((e: React.AnimationEvent) => {
        if (e.target !== e.currentTarget || loop || finishedRef.current) return;
        finishedRef.current = true;
        onCrawlFinish?.();
    }, [loop, onCrawlFinish]);

    useEffect(() => {
        if (!apiRef) return;
        const api: TextScrollBoxHandle = {
            scrollBy: px => { const el = viewRef.current; if (el && isPlayer) el.scrollTop += px; },
            scrollPage: dir => { const el = viewRef.current; if (el && isPlayer) el.scrollTop += dir * Math.max(40, el.clientHeight - 24); },
            atTop: () => { const el = viewRef.current; return !el || el.scrollTop <= BOTTOM_EPSILON; },
            atBottom: () => { const el = viewRef.current; return !el || el.scrollHeight - el.scrollTop - el.clientHeight <= BOTTOM_EPSILON; },
            canScroll: () => { const el = viewRef.current; return !!el && isPlayer && el.scrollHeight - el.clientHeight > BOTTOM_EPSILON; },
        };
        apiRef.current = api;
        return () => { if (apiRef.current === api) apiRef.current = null; };
    }, [apiRef, isPlayer]);

    if (mode === 'clip') {
        return <div className={className} style={{ ...style, ...contentStyle, overflow: 'hidden' }}>{children}</div>;
    }

    const top = edges.top ? fadeTop : 0;
    const bottom = edges.bottom ? fadeBottom : 0;
    const mask = (top > 0 || bottom > 0)
        ? `linear-gradient(to bottom, transparent 0, #000 ${top}px, #000 calc(100% - ${bottom}px), transparent 100%)`
        : undefined;

    return (
        <div
            ref={viewRef}
            className={`${className || ''} ${scrollbar === 'hidden' ? 'vn-scroll-hidden' : ''}`.trim()}
            data-vn-scrollable={isPlayer ? 'true' : undefined}
            tabIndex={isPlayer ? -1 : undefined}
            onScroll={isPlayer ? handleScroll : undefined}
            style={{
                ...style,
                overflowY: isPlayer ? 'auto' : 'hidden',
                overflowX: 'hidden',
                overscrollBehavior: 'contain',
                WebkitOverflowScrolling: 'touch',
                ...(mask ? { maskImage: mask, WebkitMaskImage: mask } : {}),
            }}
        >
            <div
                ref={contentRef}
                style={{ ...contentStyle, ...(isCrawl ? { ...(crawlStyle || { visibility: 'hidden' }) } : {}) }}
                onAnimationEnd={isCrawl ? handleAnimEnd : undefined}
            >
                {children}
            </div>
        </div>
    );
};

export default TextScrollBox;
