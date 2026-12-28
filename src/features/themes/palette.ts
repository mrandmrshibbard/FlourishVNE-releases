import type { VNBoxFrame, VNProjectUI, VNUIStyles, VNFontSettings } from '../ui/types';
import type { ThemeLook } from './types';

export interface ThemePalette {
    background: string;
    panel: string; panelOpacity: number;
    panelBorder: string; shadow: string;
    radius: number;
    text: string; muted: string; heading: string; accent: string;
    button: string; buttonHover: string; buttonText: string; buttonHoverText?: string;
    buttonRadius: number; buttonBorder?: string;
}
export interface ThemeFonts { heading: string; body: string }

export function withOpacity(hex: string, opacityPct: number): string {
    const h = hex.replace('#', '');
    const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h.slice(0, 6), 16);
    return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${Math.round(opacityPct) / 100})`;
}

const font = (family: string, color: string, extra: Partial<VNFontSettings> = {}): Partial<VNFontSettings> => ({ family, color, weight: 'normal', italic: false, ...extra });

export function lookFromPalette(p: ThemePalette, f: ThemeFonts): ThemeLook {
    const panelFill = withOpacity(p.panel, p.panelOpacity);
    const panelFrame: VNBoxFrame = { radius: p.radius, borderWidth: 1, borderColor: p.panelBorder, borderStyle: 'solid', shadow: { x: 0, y: 10, blur: 30, color: p.shadow } };
    const buttonFrame: VNBoxFrame = p.buttonBorder
        ? { borderWidth: 1, borderColor: p.buttonBorder, borderStyle: 'solid', shadow: { x: 0, y: 4, blur: 12, color: p.shadow } }
        : { shadow: { x: 0, y: 4, blur: 12, color: p.shadow } };
    const hoverText = p.buttonHoverText ?? p.buttonText;
    const boxEdge: VNBoxFrame = { borderWidth: 1, borderColor: p.panelBorder, borderStyle: 'solid', shadow: { x: 0, y: 6, blur: 24, color: p.shadow } };

    const styles: VNUIStyles = {
        button: {
            font: font(f.body, p.buttonText), backgroundColor: p.button, hoverBackgroundColor: p.buttonHover,
            hoverTextColor: p.buttonHoverText ?? p.buttonText, pressedBackgroundColor: p.buttonHover,
            borderRadius: p.buttonRadius, frame: buttonFrame, image: null, hoverImage: null,
        },
        panel: { background: { type: 'color', value: panelFill }, frame: panelFrame },
        heading: { font: font(f.heading, p.heading), firstLetter: null },
        label: { font: font(f.body, p.muted) },
        slider: { trackColor: withOpacity(p.muted, 35), fillColor: p.accent, thumbColor: p.accent, thumbImage: null, trackImage: null, thumbSize: null, trackHeight: null },
        toggle: { font: font(f.body, p.text), checkboxColor: p.accent, checkedImage: null, uncheckedImage: null, size: null },
        saveSlot: {
            font: font(f.body, p.text), slotBackgroundColor: panelFill, slotBorderColor: p.panelBorder, slotHoverBorderColor: p.accent,
            slotHeaderColor: p.accent, slotTextColor: p.text, emptySlotTextColor: p.muted, slotHoverImage: null,
            navButtonFont: font(f.body, p.accent), pageIndicatorFont: font(f.body, p.muted),
        },
    };

    const inGame: Partial<VNProjectUI> = {
        dialogueBoxColor: p.panel, dialogueBoxOpacity: p.panelOpacity, dialogueBoxBorderRadius: p.radius,
        dialogueBoxFrame: boxEdge, dialogueBoxImage: null, dialogueBoxBorderImage: null,
        dialogueTextFont: font(f.body, p.text) as VNFontSettings,
        dialogueNameFont: font(f.heading, p.accent) as VNFontSettings,
        nameboxColor: p.panel, nameboxOpacity: Math.min(100, p.panelOpacity + 6), nameboxBorderRadius: Math.max(4, p.radius - 6),
        nameboxFrame: { borderWidth: 1, borderColor: p.panelBorder, borderStyle: 'solid', shadow: { x: 0, y: 3, blur: 10, color: p.shadow } }, nameboxImage: null,
        choiceButtonColor: p.button, choiceButtonOpacity: 94, choiceHoverColor: p.buttonHover, choiceButtonBorderRadius: p.buttonRadius,
        choiceButtonFrame: buttonFrame, choiceButtonImage: null, choiceHoverImage: null, choiceButtonBorderImage: null,
        choiceTextFont: font(f.body, p.buttonText) as VNFontSettings,
        choiceHoverTextColor: hoverText,
        quickMenuColor: p.button, quickMenuOpacity: 92, quickMenuHoverColor: p.buttonHover, quickMenuHoverTextColor: hoverText,
        quickMenuBorderRadius: Math.min(p.buttonRadius, 8),
        quickMenuFrame: p.buttonBorder ? { borderWidth: 1, borderColor: p.buttonBorder, borderStyle: 'solid' } : {},
        quickMenuFont: font(f.body, p.buttonText) as VNFontSettings, quickMenuAutoActiveColor: withOpacity(p.accent, 40), quickMenuSkipActiveColor: withOpacity(p.accent, 40),
        inputBoxColor: p.panel, inputBoxOpacity: p.panelOpacity, inputBoxBorderRadius: p.radius, inputBoxImage: null, inputBoxBorderImage: null,
        inputBoxFrame: boxEdge,
        inputSubmitColor: p.button, inputSubmitHoverColor: p.buttonHover, inputSubmitHoverTextColor: hoverText,
        inputSubmitImage: null, inputSubmitHoverImage: null, inputSubmitBorderRadius: p.buttonRadius,
        inputFieldBgColor: p.background, inputFieldBorderColor: p.panelBorder,
        inputPromptFont: font(f.heading, p.heading) as VNFontSettings, inputFieldFont: font(f.body, p.text) as VNFontSettings,
        inputSubmitFont: font(f.body, p.buttonText) as VNFontSettings,
        historyBgColor: p.background, historyBgOpacity: 94, historyRowColor: withOpacity(p.panel, 60),
        historyTitleFont: font(f.heading, p.heading) as VNFontSettings, historyEntryFont: font(f.body, p.text) as VNFontSettings,
        confirmDialogs: {
            backgroundColor: p.panel, backgroundOpacity: 96, borderRadius: p.radius, frame: panelFrame,
            overlayColor: withOpacity(p.background, 70), backgroundImage: null, borderImage: null,
            titleFont: font(f.heading, p.heading) as VNFontSettings, messageFont: font(f.body, p.text) as VNFontSettings,
            buttonFont: font(f.body, p.buttonText) as VNFontSettings,
            confirmButtonColor: p.button, cancelButtonColor: p.button, confirmHoverColor: p.buttonHover, cancelHoverColor: p.buttonHover,
            buttonHoverTextColor: hoverText, buttonBorderRadius: p.buttonRadius, buttonFrame,
            confirmButtonImage: null, cancelButtonImage: null, confirmHoverImage: null, cancelHoverImage: null,
        },
        phoneShellColor: p.panel, phoneScreenColor: p.background,
    };

    return { background: { type: 'color', value: p.background }, styles, inGame };
}
