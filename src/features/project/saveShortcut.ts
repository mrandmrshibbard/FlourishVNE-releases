import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useToast } from '../../contexts/ToastContext';
import { isCtrlLetter, isEditorModalOpen } from '../../utils/editorShortcuts';

const FIELD = 'input,textarea,select,[contenteditable]:not([contenteditable="false"])';

export const isSaveKey = (e: KeyboardEvent) => isCtrlLetter(e, 's');

export function commitField(then: () => void): void {
    const field = document.activeElement as HTMLElement | null;
    if (!field?.matches?.(FIELD)) { then(); return; }
    const selection = field.isContentEditable ? window.getSelection() : null;
    const range = selection?.rangeCount ? selection.getRangeAt(0).cloneRange() : null;
    field.blur();
    setTimeout(() => {
        if (field.isConnected && (!document.activeElement || document.activeElement === document.body)) {
            field.focus({ preventScroll: true });
            if (range && field.contains(range.startContainer)) { selection!.removeAllRanges(); selection!.addRange(range); }
        }
        then();
    }, 0);
}

export function useSaveShortcut(save: () => unknown): void {
    const latest = useRef(save); latest.current = save;
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (!isSaveKey(e) || e.defaultPrevented || e.isComposing || document.querySelector('[data-vn-player]')) return;
            e.preventDefault();
            if (!e.repeat && !isEditorModalOpen()) commitField(() => void latest.current());
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, []);
}

export function useSaveInMainWindow(): () => Promise<void> {
    const toast = useToast(), { t } = useTranslation('header');
    return async () => { if (await (window as any).electronAPI?.saveFromWindow?.()) toast.success(t('toast.saved', 'Project saved')); };
}

export function SaveShortcut(): null { useSaveShortcut(useSaveInMainWindow()); return null; }
