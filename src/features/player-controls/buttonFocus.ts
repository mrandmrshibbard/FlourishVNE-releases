const PRESSED = 'button,a[href],summary,[role="button"],[role="checkbox"],[role="switch"],input[type="checkbox"]';

export function dropButtonFocus(root?: Element | null): void {
    const el = document.activeElement as HTMLElement | null;
    if (el && el !== document.body && (!root || root.contains(el)) && el.matches?.(PRESSED)) el.blur();
}

export const PAGE_CONTROL = 'data-vn-page-control';
