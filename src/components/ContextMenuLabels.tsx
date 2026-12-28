import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

export function contextMenuLabels(t: (key: string, fallback: string) => string) {
    return {
        cut: t('contextMenu.cut', 'Cut'),
        copy: t('contextMenu.copy', 'Copy'),
        paste: t('contextMenu.paste', 'Paste'),
        selectAll: t('contextMenu.selectAll', 'Select all'),
        addToDictionary: t('contextMenu.addToDictionary', 'Add to dictionary'),
        noSuggestions: t('contextMenu.noSuggestions', 'No spelling suggestions'),
    };
}

export default function ContextMenuLabels() {
    const { t, i18n } = useTranslation('common');
    useEffect(() => {
        (window as any).electronAPI?.setContextMenuLabels?.(contextMenuLabels(t as any));
    }, [i18n?.language, t]);
    return null;
}
