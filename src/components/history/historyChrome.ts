import React from 'react';
import { VNProject } from '../../types/project';
import { VNFontSettings } from '../../features/ui/types';
import { buildImageBackgroundStyle, hexToRgba } from '../choice/choiceButtonStyle';
import { fontSettingsToStyle } from '../../utils/styleUtils';
import { makeProjectImageResolver } from '../chrome/uiChromeStyle';

export type HistoryRowKind = 'dialogue' | 'choice' | 'textInput';

export interface ResolvedHistoryChrome {
    rootStyle: React.CSSProperties | null;
    title: string;
    titleStyle: React.CSSProperties | null;
    showEntryCount: boolean;
    closeLabel: string;
    closeStyle: React.CSSProperties | null;
    entryFontStyle: React.CSSProperties | null;
    rowStyle: (kind: HistoryRowKind) => React.CSSProperties | null;
    emptyText: string;
}

export function resolveHistoryChrome(project: VNProject, projectUI: any): ResolvedHistoryChrome {
    const ui = projectUI || {};
    const resolveImg = makeProjectImageResolver(project);
    const bgUrl = resolveImg(ui.historyBgImage);

    const hasBg = ui.historyBgColor || ui.historyBgOpacity !== undefined || bgUrl || ui.historyBlur;
    const rootStyle: React.CSSProperties | null = hasBg ? {
        backgroundColor: ui.historyBgColor
            ? (String(ui.historyBgColor).startsWith('#') ? hexToRgba(ui.historyBgColor, ui.historyBgOpacity ?? 100) : ui.historyBgColor)
            : (ui.historyBgOpacity !== undefined ? hexToRgba('#000000', ui.historyBgOpacity) : '#000000'),
        ...(bgUrl ? buildImageBackgroundStyle(bgUrl, ui.historyBgSizeMode || 'cover', 20) : {}),
        ...(ui.historyBlur ? { backdropFilter: `blur(${ui.historyBlur}px)`, WebkitBackdropFilter: `blur(${ui.historyBlur}px)` } : {}),
    } : null;

    const rowStyle = (kind: HistoryRowKind): React.CSSProperties | null => {
        const c = kind === 'choice' ? ui.historyChoiceRowColor
            : kind === 'textInput' ? ui.historyInputRowColor
            : ui.historyRowColor;
        return c ? { backgroundColor: c } : null;
    };

    return {
        rootStyle,
        title: ui.historyTitle || 'Text History',
        titleStyle: ui.historyTitleFont ? fontSettingsToStyle(ui.historyTitleFont as VNFontSettings) : null,
        showEntryCount: ui.historyShowEntryCount !== false,
        closeLabel: ui.historyCloseLabel || 'Close (H / ESC)',
        closeStyle: ui.historyCloseFont ? fontSettingsToStyle(ui.historyCloseFont as VNFontSettings) : null,
        entryFontStyle: ui.historyEntryFont ? fontSettingsToStyle(ui.historyEntryFont as VNFontSettings) : null,
        rowStyle,
        emptyText: ui.historyEmptyText || 'No history yet. Play through some dialogue first.',
    };
}
