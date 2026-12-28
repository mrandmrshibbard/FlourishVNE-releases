import React from 'react';
import { VNProjectUI, VNFontSettings, QuickMenuButtonKey, QuickMenuButtonConfig } from '../../features/ui/types';
import { fontSettingsToStyle } from '../../utils/styleUtils';


export type InGameUIElement =
    | 'dialogueBox'
    | 'nameBox'
    | 'choiceButtons'
    | 'inputBox'
    | 'quickMenu'
    | 'confirmDialogs'
    | 'phone'
    | 'textboxThemes'
    | 'sceneTransitions'
    | 'history'
    | 'playback'
    | 'mousePointer';


export function hexToRgba(hex: string, opacityPct: number): string {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return `rgba(${r},${g},${b},${opacityPct / 100})`;
}

export function fontToStyle(f: VNFontSettings | undefined): React.CSSProperties {
    if (!f) return {};
    return fontSettingsToStyle(f);
}


export function useVideoReloadNonce(): number {
    const [n, setN] = React.useState(0);
    React.useEffect(() => {
        const onEnded = () => setN(x => x + 1);
        window.addEventListener('flourish:playended', onEnded);
        return () => window.removeEventListener('flourish:playended', onEnded);
    }, []);
    return n;
}

export function buildImageBackgroundStyle(url: string, sizeMode: string, slicePx?: number): React.CSSProperties {
    switch (sizeMode) {
        case 'nine-slice': {
            const s = slicePx ?? 30;
            return {
                borderImageSource: `url(${url})`,
                borderImageSlice: `${s} fill`,
                borderImageWidth: `calc(var(--font-scale,1) * ${s}px)`,
                borderImageRepeat: 'stretch',
                borderStyle: 'solid',
                borderColor: 'transparent',
                borderWidth: `calc(var(--font-scale,1) * ${s}px)`,
            };
        }
        case 'contain':
            return { backgroundImage: `url(${url})`, backgroundSize: 'contain', backgroundRepeat: 'no-repeat', backgroundPosition: 'center' };
        case 'cover':
            return { backgroundImage: `url(${url})`, backgroundSize: 'cover', backgroundRepeat: 'no-repeat', backgroundPosition: 'center' };
        case 'tile':
            return { backgroundImage: `url(${url})`, backgroundSize: 'auto', backgroundRepeat: 'repeat' };
        case 'stretch':
        default:
            return { backgroundImage: `url(${url})`, backgroundSize: '100% 100%', backgroundRepeat: 'no-repeat', backgroundPosition: 'center' };
    }
}


export function getQuickMenuBottomReservePct(ui: VNProjectUI): number {
    if (ui.quickMenuFloatOverDialogue) return 0;
    
    const pos = ui.quickMenuPosition ?? 'above-dialogue';
    const isBottomPreset = pos === 'bottom-right' || pos === 'bottom-left';
    if (!isBottomPreset || ui.quickMenuY !== undefined) return 0;
    const qmHPct = ui.quickMenuHeight ?? 4;
    return qmHPct + 2;
}

export function getDialogueRect(ui: VNProjectUI, gameW = 1920, gameH = 1080) {
    const w = ui.dialogueBoxWidth ?? 100;
    const h = ui.dialogueBoxHeight ? (ui.dialogueBoxHeight * 100 / gameH) : 20;
    const x = ui.dialogueBoxX ?? ((100 - w) / 2);
    const bm = ui.dialogueBoxBottomMargin ?? 20;
    const qmReserve = getQuickMenuBottomReservePct(ui);
    const y = ui.dialogueBoxY ?? (100 - h - (bm * 100 / gameH) - qmReserve);
    return { x, y, width: w, height: h };
}

export function getNameboxRect(ui: VNProjectUI, gameW = 1920, gameH = 1080) {
    const dRect = getDialogueRect(ui, gameW, gameH);
    const w = ui.nameboxWidth ?? 15;
    const h = ui.nameboxHeight ?? 5;
    const x = ui.nameboxX ?? (dRect.x + (ui.nameboxOffsetX ?? 20) * 100 / gameW);
    const y = ui.nameboxY ?? (dRect.y - h - (ui.nameboxOffsetY ?? 0) * 100 / gameH);
    return { x, y, width: w, height: h };
}

export function getChoiceRect(ui: VNProjectUI, gameW = 1920, gameH = 1080) {
    const w = ui.choiceButtonWidth ? (ui.choiceButtonWidth * 100 / gameW) : 30;
    const h = ui.choiceButtonHeight ? (ui.choiceButtonHeight * 100 / gameH) : 25;
    const x = ui.choiceButtonX ?? (50 - w / 2);
    const y = ui.choiceButtonY ?? 35;
    return { x, y, width: w, height: h };
}

export function getDialogueTextRect(ui: VNProjectUI, gameW = 1920, gameH = 1080) {
    const box = getDialogueRect(ui, gameW, gameH);
    const follows = (ui as any).dialogueTextFollowsBox ?? true;
    const x = follows ? box.x + ((ui as any).dialogueTextX ?? 0) : ((ui as any).dialogueTextX ?? box.x);
    const y = follows ? box.y + ((ui as any).dialogueTextY ?? 0) : ((ui as any).dialogueTextY ?? box.y);
    const width = (ui as any).dialogueTextWidth ?? box.width;
    const height = (ui as any).dialogueTextHeight ?? box.height;
    return { x, y, width, height };
}

export function getChoiceSlotRects(ui: VNProjectUI) {
    const saved = (ui as any).choiceOptionRects as Array<{ x: number; y: number; width: number; height: number }> | undefined;
    const count = saved ? saved.length : 3;
    return Array.from({ length: count }, (_, i) => ({
        index: i,
        rect: {
            x: saved?.[i]?.x ?? (34 + i * 2),
            y: saved?.[i]?.y ?? (40 + i * 12),
            width: saved?.[i]?.width ?? 25,
            height: saved?.[i]?.height ?? 9,
        },
    }));
}

export function getInputRect(ui: VNProjectUI, gameW = 1920, gameH = 1080) {
    const w = ui.inputBoxWidth ? (ui.inputBoxWidth * 100 / gameW) : 30;
    const h = ui.inputBoxHeight ? (typeof ui.inputBoxHeight === 'number' ? ui.inputBoxHeight * 100 / gameH : 20) : 20;
    const x = ui.inputBoxX ?? (50 - w / 2);
    const y = ui.inputBoxY ?? 40;
    return { x, y, width: w, height: h };
}

export function getPhoneRect(ui: VNProjectUI, _gameW = 1920, _gameH = 1080) {
    const scale = (ui.phoneScale ?? 100) / 100;
    const w = (ui.phoneWidth ?? 26) * scale;
    const h = (ui.phoneHeight ?? 82) * scale;
    const pos = ui.phonePosition || 'bottom-right';
    const x = ui.phoneX ?? (pos === 'center' ? (100 - w) / 2 : pos.includes('right') ? (100 - w - 2) : 2);
    const y = ui.phoneY ?? (pos === 'center' ? (100 - h) / 2 : pos.includes('top') ? 2 : (100 - h - 2));
    return { x, y, width: w, height: h };
}

export function getPhoneButtonRects(ui: VNProjectUI, gameW = 1920, gameH = 1080, inner?: {x:number; y:number; width:number; height:number}) {
    const phone = inner ?? getPhoneRect(ui, gameW, gameH);
    return (ui.phoneButtons || []).filter(b => b.show !== false).map(b => ({
        id: b.id,
        label: b.label,
        rect: {
            x: phone.x + ((b.x ?? 8) / 100) * phone.width,
            y: phone.y + ((b.y ?? 12) / 100) * phone.height,
            width: ((b.width ?? 14) / 100) * phone.width,
            height: ((b.height ?? 14) / 100) * phone.height,
        },
    }));
}

export function getQuickMenuRect(ui: VNProjectUI, gameW = 1920, gameH = 1080) {
    const w = ui.quickMenuWidth ?? 40;
    const h = ui.quickMenuHeight ?? 4;
    const pos = ui.quickMenuPosition ?? 'above-dialogue';
    const dRect = getDialogueRect(ui, gameW, gameH);
    const defaultPos = (() => {
        if (pos === 'top-right') return { x: 100 - w - 1, y: 1 };
        if (pos === 'top-left') return { x: 1, y: 1 };
        if (pos === 'bottom-right') return { x: 100 - w - 1, y: 100 - h - 1 };
        if (pos === 'bottom-left') return { x: 1, y: 100 - h - 1 };
        if (pos === 'above-dialogue-right') return { x: dRect.x + dRect.width - w, y: dRect.y - h - 1 };
        return { x: dRect.x, y: dRect.y - h - 1 };
    })();
    const x = ui.quickMenuX ?? defaultPos.x;
    const y = ui.quickMenuY ?? defaultPos.y;
    return { x, y, width: w, height: h };
}

export const QUICK_MENU_BUTTONS: { key: QuickMenuButtonKey; label: string; showKey: keyof VNProjectUI; defaultOff?: boolean }[] = [
    { key: 'skipBackward', label: 'Back',  showKey: 'quickMenuShowSkipBackward' },
    { key: 'log',          label: 'Log',   showKey: 'quickMenuShowLog' },
    { key: 'autoAdvance',  label: 'Auto',  showKey: 'quickMenuShowAutoAdvance' },
    { key: 'skipForward',  label: 'Skip',  showKey: 'quickMenuShowSkipForward' },
    { key: 'save',         label: 'Save',  showKey: 'quickMenuShowSave' },
    { key: 'load',         label: 'Load',  showKey: 'quickMenuShowLoad' },
    { key: 'quickSave',    label: 'Q.Save', showKey: 'quickMenuShowQuickSave', defaultOff: true },
    { key: 'quickLoad',    label: 'Q.Load', showKey: 'quickMenuShowQuickLoad', defaultOff: true },
    { key: 'hide',         label: 'Hide',  showKey: 'quickMenuShowHide', defaultOff: true },
];

export function quickMenuButtonShown(ui: VNProjectUI, b: { showKey: keyof VNProjectUI; defaultOff?: boolean }): boolean {
    const flag = (ui as any)[b.showKey];
    return b.defaultOff ? flag === true : flag !== false;
}

export function getQuickMenuVisibleButtons(ui: VNProjectUI) {
    return QUICK_MENU_BUTTONS.filter(b => quickMenuButtonShown(ui, b));
}

export function getQuickMenuButtonRects(ui: VNProjectUI, gameW = 1920, gameH = 1080) {
    const group = getQuickMenuRect(ui, gameW, gameH);
    const cfgs = ui.quickMenuButtons || {};
    const combined = [
        ...getQuickMenuVisibleButtons(ui).map(b => ({ key: b.key as string, label: b.label, cfg: (cfgs[b.key] || {}) as QuickMenuButtonConfig, isCustom: false })),
        ...(ui.quickMenuCustomButtons || []).filter(c => c.show !== false).map(c => ({ key: c.id as string, label: c.label, cfg: c as QuickMenuButtonConfig, isCustom: true })),
    ];
    const count = combined.length || 1;
    const slotW = group.width / count;
    return combined.map((b, i) => ({
        key: b.key,
        label: b.label,
        isCustom: b.isCustom,
        cfg: b.cfg,
        rect: {
            x: b.cfg.x ?? (group.x + i * slotW),
            y: b.cfg.y ?? group.y,
            width: b.cfg.width ?? Math.max(4, slotW - 1),
            height: b.cfg.height ?? group.height,
        },
    }));
}
