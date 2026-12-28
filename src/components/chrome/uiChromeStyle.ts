import React from 'react';
import { VNID } from '../../types';
import { VNProject } from '../../types/project';
import { VNConfirmDialogSettings, VNConfirmVariantStyle, UIAsset, VNFontSettings } from '../../features/ui/types';
import { buildImageBackgroundStyle, scalePx, hexToRgba } from '../choice/choiceButtonStyle';
import { fontSettingsToStyle } from '../../utils/styleUtils';
import { chromeEdgeOverride, isPictureEdge } from '../../utils/boxFrame';
import { resolveFieldUrl } from '../../utils/assetStore';
import { resolveVideoTrim } from '../../utils/videoTrim';

export type ConfirmVariantKind = 'quit' | 'newGame' | 'eraseSave';

export const CONFIRM_TEXT_FALLBACKS: Record<ConfirmVariantKind, { title: string; message: string; confirm: string; cancel: string }> = {
    quit: { title: 'Quit Game', message: 'Are you sure you want to quit?', confirm: 'Quit', cancel: 'Cancel' },
    newGame: { title: 'Start New Game', message: 'Any unsaved progress will be lost. Are you sure?', confirm: 'New Game', cancel: 'Cancel' },
    eraseSave: { title: 'Erase Save', message: 'Erase this save? This cannot be undone.', confirm: 'Erase', cancel: 'Cancel' },
};

export type AssetUrlResolver = (asset?: { id: VNID } | null) => string | null;

export const makeProjectImageResolver = (project: VNProject): AssetUrlResolver => (asset) => {
    if (!asset?.id) return null;
    const a: any = (project.images as any)[asset.id] || (project.backgrounds as any)[asset.id];
    const raw = a?.imageUrl || null;
    return raw ? (resolveFieldUrl(project.id, raw) || raw) : null;
};

export function chromeBgMedia(ref: any, project: VNProject): { imageUrl: string | null; videoUrl: string | null; isVideo: boolean; trimStart?: number; trimEnd?: number } {
    const id = ref?.id;
    if (!id) return { imageUrl: null, videoUrl: null, isVideo: false };
    const asset: any = (project.videos as any)?.[id] || (project.images as any)?.[id] || (project.backgrounds as any)?.[id];
    const isVideo = ref.type === 'video' || !!(asset && (asset.isVideo || asset.videoUrl));
    const t = resolveVideoTrim(ref, asset);
    return {
        imageUrl: resolveFieldUrl(project.id, asset?.imageUrl) || null,
        videoUrl: resolveFieldUrl(project.id, asset?.videoUrl) || null,
        isVideo,
        trimStart: t.start,
        trimEnd: t.end,
    };
}


export interface ResolvedConfirmChrome {
    title: string; message: string; confirmLabel: string; cancelLabel: string;
    overlayStyle: React.CSSProperties;
    borderWrapperStyle: React.CSSProperties;
    boxStyle: React.CSSProperties;
    boxSizingStyle: React.CSSProperties;
    hasFixedHeight: boolean;
    titleStyle: React.CSSProperties;
    messageStyle: React.CSSProperties;
    buttonFontStyle: React.CSSProperties;
    buttonBase: (kind: 'confirm' | 'cancel') => React.CSSProperties;
    hover: { confirmImgUrl: string | null; cancelImgUrl: string | null; confirmColor: string; cancelColor: string; confirmBaseColor: string; cancelBaseColor: string;
        textColor: string };
    free: boolean;
    boxRect?: { x: number; y: number; width: number; height: number };
    confirmRect?: { x: number; y: number; width: number; height: number };
    cancelRect?: { x: number; y: number; width: number; height: number };
    effective: VNConfirmVariantStyle & VNConfirmDialogSettings;
}

export function resolveConfirmChrome(
    settings: VNConfirmDialogSettings | undefined,
    variant: ConfirmVariantKind,
    resolveUrl: AssetUrlResolver,
): ResolvedConfirmChrome {
    const s = settings || ({} as VNConfirmDialogSettings);
    const def = CONFIRM_TEXT_FALLBACKS[variant];
    const e = { ...s, ...((s.variants?.[variant]) || {}) } as VNConfirmVariantStyle & VNConfirmDialogSettings;

    const bgColor = e.backgroundColor || '#0f172a';
    const bgOpacity = (e.backgroundOpacity ?? 92) / 100;
    const borderRadius = e.borderRadius ?? 12;
    const overlayColor = e.overlayColor || 'rgba(0,0,0,0.75)';
    const btnBorderRadius = e.buttonBorderRadius ?? Math.max(borderRadius - 4, 4);
    const btnPad = e.buttonPadding ?? 8;
    const dialogPad = e.dialogPadding ?? 32;
    const borderPad = e.borderPadding ?? 12;
    const sizeMode = e.backgroundSizeMode || 'stretch';
    const buttonMode = e.buttonSizeMode || 'stretch';

    const bgImageUrl = resolveUrl(e.backgroundImage);
    const borderImageUrl = resolveUrl(e.borderImage);
    const confirmImgUrl = resolveUrl(e.confirmButtonImage);
    const cancelImgUrl = resolveUrl(e.cancelButtonImage);
    const confirmHoverImgUrl = resolveUrl(e.confirmHoverImage);
    const cancelHoverImgUrl = resolveUrl(e.cancelHoverImage);

    const alphaHex = Math.round(bgOpacity * 255).toString(16).padStart(2, '0');
    const confirmBaseColor = e.confirmButtonColor || 'linear-gradient(to right, #ec4899, #a855f7)';
    const cancelBaseColor = e.cancelButtonColor || '#1e293b';

    const bgImageStyle: React.CSSProperties = bgImageUrl ? buildImageBackgroundStyle(bgImageUrl, sizeMode, e.backgroundSlice ?? 20) : {};
    const boxStyle: React.CSSProperties = {
        backgroundColor: bgImageUrl ? 'transparent' : `${bgColor}${alphaHex}`,
        borderRadius: scalePx(borderRadius),
        textAlign: 'center',
        boxShadow: borderImageUrl ? 'none' : '0 12px 40px rgba(0,0,0,0.5)',
        ...bgImageStyle,
        ...chromeEdgeOverride(e.frame, scalePx, undefined, isPictureEdge(bgImageStyle)),
    };

    const widthPct = e.dialogWidthPct || 0;
    const heightPct = e.dialogHeightPct || 0;
    const wrapperSizingStyle: React.CSSProperties = {
        ...(widthPct ? { width: `${widthPct}%` } : {}),
        ...(heightPct ? { height: `${heightPct}%` } : {}),
        boxSizing: 'border-box',
    };
    const boxSizingStyle: React.CSSProperties = {
        padding: scalePx(dialogPad),
        boxSizing: 'border-box',
        ...(widthPct
            ? { width: '100%' }
            : e.dialogWidth
                ? { width: scalePx(e.dialogWidth) }
                : { minWidth: scalePx(320), maxWidth: scalePx(440) }),
        ...(heightPct ? { height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' } : {}),
    };

    const buttonBase = (kind: 'confirm' | 'cancel'): React.CSSProperties => {
        const isConfirm = kind === 'confirm';
        const imgUrl = isConfirm ? confirmImgUrl : cancelImgUrl;
        return {
            padding: `${scalePx(btnPad)} ${scalePx(btnPad * 3)}`,
            borderRadius: scalePx(btnBorderRadius),
            ...(isConfirm
                ? { background: imgUrl ? 'transparent' : confirmBaseColor, border: 'none' }
                : { backgroundColor: imgUrl ? 'transparent' : cancelBaseColor, border: imgUrl ? 'none' : '1px solid rgba(255,255,255,0.1)' }),
            ...(imgUrl ? { ...buildImageBackgroundStyle(imgUrl, buttonMode, e.buttonSlice ?? 10), backgroundColor: 'transparent' } : {}),
            ...chromeEdgeOverride(e.buttonFrame, scalePx, undefined, !!imgUrl && buttonMode === 'nine-slice'),
        };
    };

    return {
        title: (e as any)[`${variant}Title`] || def.title,
        message: (e as any)[`${variant}Message`] || def.message,
        confirmLabel: (e as any)[`${variant}ConfirmLabel`] || def.confirm,
        cancelLabel: (e as any)[`${variant}CancelLabel`] || def.cancel,
        overlayStyle: {
            backgroundColor: overlayColor,
            ...(resolveUrl(e.overlayImage) ? buildImageBackgroundStyle(resolveUrl(e.overlayImage)!, e.overlayImageSizeMode || 'cover', 20) : {}),
            ...(e.overlayBlur ? { backdropFilter: `blur(${e.overlayBlur}px)`, WebkitBackdropFilter: `blur(${e.overlayBlur}px)` } : {}),
        },
        borderWrapperStyle: {
            ...(borderImageUrl ? {
                ...buildImageBackgroundStyle(borderImageUrl, sizeMode, e.backgroundSlice ?? 20),
                padding: scalePx(borderPad),
                borderRadius: scalePx(borderRadius),
            } : {}),
            ...wrapperSizingStyle,
        },
        boxStyle,
        boxSizingStyle,
        hasFixedHeight: !!heightPct,
        titleStyle: e.titleFont ? fontSettingsToStyle(e.titleFont) : { fontSize: scalePx(20), fontWeight: 600, color: '#fff' },
        messageStyle: e.messageFont ? fontSettingsToStyle(e.messageFont) : { fontSize: scalePx(15), color: '#cbd5e1' },
        buttonFontStyle: e.buttonFont ? fontSettingsToStyle(e.buttonFont) : { fontSize: scalePx(14), fontWeight: 500, color: '#fff' },
        buttonBase,
        hover: {
            confirmImgUrl: confirmHoverImgUrl, cancelImgUrl: cancelHoverImgUrl,
            confirmColor: e.confirmHoverColor || '', cancelColor: e.cancelHoverColor || '#334155',
            confirmBaseColor, cancelBaseColor,
            textColor: e.buttonHoverTextColor || '',
        },
        free: !!e.independentLayout,
        boxRect: e.boxRect, confirmRect: e.confirmRect, cancelRect: e.cancelRect,
        effective: e,
    };
}


export interface ResolvedInputChrome {
    backdropStyle: React.CSSProperties | null;
    xPct: number; yPct: number; wPct: number; hPct: number;
    heightFixed: boolean;
    borderWrapperStyle: React.CSSProperties;
    boxStyle: React.CSSProperties;
    innerStyle: React.CSSProperties;
    promptStyle: React.CSSProperties;
    promptFont?: VNFontSettings;
    fieldStyle: React.CSSProperties;
    submitBase: React.CSSProperties;
    submitHover: { imgUrl: string | null; color: string; textColor: string };
    submitUsesDefaultHover: boolean;
    submitLabel: string;
    submitFont?: VNFontSettings;
    boxMedia: { url: string | null; isVideo: boolean; trimStart?: number; trimEnd?: number };
    videoFit: React.CSSProperties['objectFit'];
    borderRadiusPx: number;
}

export function resolveInputChrome(project: VNProject, projectUI: any): ResolvedInputChrome {
    const ui = projectUI || {};
    const media = chromeBgMedia(ui.inputBoxImage, project);
    const boxUrl = media.isVideo ? media.videoUrl : media.imageUrl;
    const resolveImg = makeProjectImageResolver(project);
    const borderUrl = resolveImg(ui.inputBoxBorderImage);
    const submitUrl = resolveImg(ui.inputSubmitImage);
    const submitHoverUrl = resolveImg(ui.inputSubmitHoverImage);

    const sizeMode = ui.inputBoxSizeMode ?? 'stretch';
    const slice = ui.inputBoxSlice ?? 20;
    const borderRadius = ui.inputBoxBorderRadius ?? 8;
    const boxPad = ui.inputBoxPadding ?? 24;
    const borderPad = ui.inputBorderPadding ?? 8;
    const bgColor = hexToRgba(ui.inputBoxColor ?? '#0f172a', ui.inputBoxOpacity ?? 92);
    const hasCustomImage = !!(boxUrl || borderUrl);

    const gameW = (project as any).gameResolution?.width || 1920;
    const gameH = (project as any).gameResolution?.height || 1080;
    const wPct = ui.inputBoxWidth ? (ui.inputBoxWidth * 100 / gameW) : 30;
    const hPct = ui.inputBoxHeight ? (ui.inputBoxHeight * 100 / gameH) : 20;

    const fieldRadius = ui.inputFieldBorderRadius ?? Math.max(4, borderRadius - 4);
    const submitRadius = ui.inputSubmitBorderRadius ?? Math.max(4, borderRadius - 4);
    const submitMode = ui.inputSubmitSizeMode ?? 'stretch';
    const heightFixed = ui.inputBoxHeightMode === 'fixed';

    const overlayUrl = resolveImg(ui.inputOverlayImage);
    const overlayColor = ui.inputOverlayColor
        ? (ui.inputOverlayColor.startsWith('#') ? hexToRgba(ui.inputOverlayColor, ui.inputOverlayOpacity ?? 60) : ui.inputOverlayColor)
        : null;
    const backdropStyle: React.CSSProperties | null = (overlayUrl || overlayColor || ui.inputOverlayBlur) ? {
        ...(overlayColor ? { backgroundColor: overlayColor } : {}),
        ...(overlayUrl ? buildImageBackgroundStyle(overlayUrl, ui.inputOverlayImageSizeMode || 'cover', 20) : {}),
        ...(ui.inputOverlayBlur ? { backdropFilter: `blur(${ui.inputOverlayBlur}px)`, WebkitBackdropFilter: `blur(${ui.inputOverlayBlur}px)` } : {}),
    } : null;

    return {
        backdropStyle,
        xPct: ui.inputBoxX ?? (50 - wPct / 2),
        yPct: ui.inputBoxY ?? 40,
        wPct, hPct, heightFixed,
        borderWrapperStyle: {
            borderRadius: scalePx(borderRadius),
            width: '100%',
            ...(heightFixed ? { height: '100%', display: 'flex', flexDirection: 'column' } : {}),
            ...(borderUrl ? { ...buildImageBackgroundStyle(borderUrl, sizeMode, slice), padding: scalePx(borderPad) } : {}),
        },
        boxStyle: {
            borderRadius: scalePx(borderRadius),
            overflow: 'hidden',
            ...(heightFixed ? { flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center' } : {}),
            ...(hasCustomImage ? {} : {
                backgroundColor: bgColor,
                border: '1px solid rgba(148,163,184,0.3)',
                boxShadow: '0 4px 24px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.05)',
                backdropFilter: `blur(${ui.inputBoxBlur ?? 8}px)`,
                WebkitBackdropFilter: `blur(${ui.inputBoxBlur ?? 8}px)`,
            }),
            ...(boxUrl && !media.isVideo
                ? { ...buildImageBackgroundStyle(boxUrl, sizeMode, slice), backgroundColor: bgColor, ...(sizeMode !== 'nine-slice' ? { padding: scalePx(boxPad) } : {}) }
                : { padding: scalePx(boxPad) }),
            ...chromeEdgeOverride(ui.inputBoxFrame, scalePx, undefined, !!boxUrl && !media.isVideo && sizeMode === 'nine-slice'),
        },
        innerStyle: { position: 'relative', zIndex: 1, padding: sizeMode === 'nine-slice' && boxUrl && !media.isVideo ? scalePx(boxPad) : undefined },
        promptStyle: ui.inputPromptFont
            ? { ...fontSettingsToStyle(ui.inputPromptFont), textAlign: ui.inputPromptFont.align || 'center' }
            : { color: '#FFFFFF', textAlign: 'center' },
        promptFont: ui.inputPromptFont,
        fieldStyle: {
            ...(ui.inputFieldFont ? fontSettingsToStyle(ui.inputFieldFont) : { color: '#FFFFFF' }),
            backgroundColor: hexToRgba(ui.inputFieldBgColor ?? '#0f172a', ui.inputFieldBgOpacity ?? 60),
            border: `1px solid ${ui.inputFieldBorderColor || 'rgba(148,163,184,0.3)'}`,
            borderRadius: scalePx(fieldRadius),
        },
        submitBase: {
            ...(ui.inputSubmitFont ? fontSettingsToStyle(ui.inputSubmitFont) : { color: '#FFFFFF' }),
            ...(submitUrl
                ? { ...buildImageBackgroundStyle(submitUrl, submitMode, ui.inputSubmitSlice ?? 10), backgroundColor: 'transparent', border: 'none' }
                : { backgroundColor: ui.inputSubmitColor ?? (hasCustomImage ? 'rgba(255,255,255,0.1)' : 'rgba(51,65,85,0.8)'), border: '1px solid rgba(148,163,184,0.2)' }),
            borderRadius: scalePx(submitRadius),
        },
        submitHover: { imgUrl: submitHoverUrl, color: ui.inputSubmitHoverColor || '', textColor: ui.inputSubmitHoverTextColor || '' },
        submitUsesDefaultHover: !submitHoverUrl && !ui.inputSubmitHoverColor,
        submitLabel: ui.inputSubmitLabel || 'Submit',
        submitFont: ui.inputSubmitFont,
        boxMedia: { url: boxUrl, isVideo: media.isVideo, trimStart: media.trimStart, trimEnd: media.trimEnd },
        videoFit: sizeMode === 'cover' ? 'cover' : sizeMode === 'contain' ? 'contain' : 'fill',
        borderRadiusPx: borderRadius,
    };
}
