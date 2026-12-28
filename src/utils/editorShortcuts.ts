export function isEditorModalOpen(owner?: HTMLElement | null): boolean {
    return Array.from(document.querySelectorAll<HTMLElement>('[aria-modal="true"], [data-editor-modal]'))
        .some(el => !el.hidden && el.getClientRects().length > 0 && (!owner || !el.contains(owner)));
}

export const isCtrlLetter = (e: Pick<KeyboardEvent, 'ctrlKey' | 'metaKey' | 'shiftKey' | 'altKey' | 'key' | 'code'>, letter: string): boolean =>
    (e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey
    && (e.key.toLowerCase() === letter || e.code === `Key${letter.toUpperCase()}` && !/^[a-z]$/i.test(e.key));

export function isEditorShortcutBlocked(event: KeyboardEvent, owner?: HTMLElement | null): boolean {
    if (event.defaultPrevented || event.isComposing) return true;
    const target = event.target instanceof Element ? event.target : document.activeElement;
    if (target?.closest('input,textarea,select,[contenteditable]:not([contenteditable="false"]),[role="combobox"],[data-vn-player]')) return true;
    if (isEditorModalOpen(owner)) return true;
    return !!document.querySelector('[data-vn-player]');
}

export function releaseFieldFocus(): void {
    const focused = typeof document !== 'undefined' ? document.activeElement as HTMLElement | null : null;
    if (focused && focused !== document.body && focused.closest('input,textarea,select,[contenteditable="true"],[role="combobox"]')) focused.blur();
}
