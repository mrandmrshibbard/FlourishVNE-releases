import { useEffect, useRef } from 'react';

const focusable = 'button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),a[href],[tabindex]:not([tabindex="-1"])';
const stack: HTMLElement[] = [];

export function useModalFocus(open: boolean, onClose: () => void) {
    const ref = useRef<HTMLDivElement>(null);
    const close = useRef(onClose);
    close.current = onClose;
    useEffect(() => {
        const root = ref.current;
        if (!open || !root) return;
        const previous = document.activeElement as HTMLElement | null;
        stack.push(root);
        const controls = () => Array.from<HTMLElement>(root.querySelectorAll<HTMLElement>(focusable))
            .filter(el => !el.closest('[inert],[hidden]') && el.getClientRects().length > 0);
        (root.querySelector<HTMLElement>('[data-modal-initial-focus]') || controls()[0] || root).focus();
        const key = (event: KeyboardEvent) => {
            if (stack.at(-1) !== root || event.defaultPrevented || event.isComposing) return;
            const active = document.activeElement as HTMLElement | null;
            if (active?.closest('[role="combobox"][aria-expanded="true"]')) return;
            if (event.key === 'Escape') {
                event.preventDefault(); event.stopImmediatePropagation(); close.current();
            } else if (event.key === 'Tab') {
                const items = controls(), first = items[0], last = items.at(-1);
                if (!first) { event.preventDefault(); root.focus(); }
                else if (event.shiftKey && (active === first || !root.contains(active))) { event.preventDefault(); last?.focus(); }
                else if (!event.shiftKey && (active === last || !root.contains(active))) { event.preventDefault(); first.focus(); }
            }
        };
        document.addEventListener('keydown', key);
        return () => {
            document.removeEventListener('keydown', key);
            const index = stack.indexOf(root);
            if (index >= 0) stack.splice(index, 1);
            if (previous?.isConnected) previous.focus();
        };
    }, [open]);
    return ref;
}
