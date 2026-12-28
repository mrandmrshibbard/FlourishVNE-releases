import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';

const GAP = 6, MARGIN = 8, MAX_WIDTH = 300;
let closeOpenTip: (() => void) | null = null;

export const HelpTip: React.FC<{
    topic: string;
    children: React.ReactNode;
}> = ({ topic, children }) => {
    const { t } = useTranslation('common');
    const id = useId();
    const buttonRef = useRef<HTMLButtonElement>(null);
    const popupRef = useRef<HTMLDivElement>(null);
    const [open, setOpen] = useState(false);
    const [pos, setPos] = useState<{ left: number; top: number; width: number } | null>(null);

    const close = useCallback((returnFocus = false) => {
        setOpen(false);
        setPos(null);
        if (returnFocus) buttonRef.current?.focus();
    }, []);

    const toggle = (e: React.MouseEvent) => {
        e.stopPropagation();
        if (open) { close(); return; }
        closeOpenTip?.();
        setOpen(true);
        if (e.detail === 0) requestAnimationFrame(() => popupRef.current?.focus());
    };

    useEffect(() => {
        if (!open) return;
        const closeThis = () => close();
        closeOpenTip = closeThis;
        const doc = buttonRef.current?.ownerDocument ?? document;
        const win = doc.defaultView ?? window;
        const onPointerDown = (e: PointerEvent) => {
            const target = e.target as Node;
            if (popupRef.current?.contains(target) || buttonRef.current?.contains(target)) return;
            close();
        };
        const onKeyDown = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); close(true); } };
        const onScroll = (e: Event) => { if (!popupRef.current?.contains(e.target as Node)) close(); };
        const onResize = () => close();
        doc.addEventListener('pointerdown', onPointerDown, true);
        doc.addEventListener('keydown', onKeyDown, true);
        doc.addEventListener('scroll', onScroll, true);
        win.addEventListener('resize', onResize);
        return () => {
            if (closeOpenTip === closeThis) closeOpenTip = null;
            doc.removeEventListener('pointerdown', onPointerDown, true);
            doc.removeEventListener('keydown', onKeyDown, true);
            doc.removeEventListener('scroll', onScroll, true);
            win.removeEventListener('resize', onResize);
        };
    }, [open, close]);

    useLayoutEffect(() => {
        if (!open || !buttonRef.current || !popupRef.current) return;
        const win = buttonRef.current.ownerDocument.defaultView ?? window;
        const anchor = buttonRef.current.getBoundingClientRect();
        const width = Math.min(MAX_WIDTH, win.innerWidth - MARGIN * 2);
        const height = popupRef.current.offsetHeight;
        const left = Math.min(Math.max(anchor.left + anchor.width / 2 - width / 2, MARGIN), win.innerWidth - width - MARGIN);
        const below = anchor.bottom + GAP;
        const top = below + height <= win.innerHeight - MARGIN ? below : Math.max(MARGIN, anchor.top - GAP - height);
        setPos({ left, top, width });
    }, [open]);

    const doc = buttonRef.current?.ownerDocument ?? document;
    return (
        <>
            <button
                ref={buttonRef}
                type="button"
                onClick={toggle}
                aria-label={t('helpTip.open', 'About {{topic}}', { topic })}
                aria-expanded={open}
                aria-controls={open ? id : undefined}
                className={`inline-flex items-center justify-center flex-shrink-0 w-4 h-4 rounded-full border text-[10px] font-bold leading-none align-middle transition-colors ${
                    open
                        ? 'border-[var(--accent-lavender)] text-[var(--text-primary)] bg-[var(--accent-lavender)]/25'
                        : 'border-[var(--border-default)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:border-[var(--accent-lavender)]'
                }`}
            >
                ?
            </button>
            {open && createPortal(
                <div
                    ref={popupRef}
                    id={id}
                    role="dialog"
                    aria-label={topic}
                    tabIndex={-1}
                    className="fixed z-[60000] rounded-lg border p-3 shadow-xl text-sm leading-relaxed text-[var(--text-primary)] outline-none space-y-1.5"
                    style={{
                        left: pos?.left ?? -9999,
                        top: pos?.top ?? -9999,
                        width: pos?.width ?? MAX_WIDTH,
                        background: 'var(--bg-elevated)',
                        borderColor: 'var(--accent-lavender)',
                        visibility: pos ? 'visible' : 'hidden',
                    }}
                >
                    <p className="font-semibold">{topic}</p>
                    {children}
                </div>,
                doc.body
            )}
        </>
    );
};

export default HelpTip;
