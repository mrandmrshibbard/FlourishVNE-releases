import type { UIAsset } from '../ui/types';
import type { ThemeLook, UITheme } from './types';
import { lookFromPalette, ThemePalette, withOpacity } from './palette';


const merge = (look: ThemeLook, patch: { styles?: Record<string, Record<string, unknown>>; inGame?: Record<string, unknown>; background?: ThemeLook['background'] }): ThemeLook => {
    const styles = { ...look.styles } as Record<string, Record<string, unknown>>;
    for (const [kind, values] of Object.entries(patch.styles || {})) styles[kind] = { ...(styles[kind] || {}), ...values };
    const inGame: Record<string, unknown> = { ...look.inGame, ...(patch.inGame || {}) };
    if (patch.inGame?.confirmDialogs) inGame.confirmDialogs = { ...((look.inGame as any).confirmDialogs || {}), ...(patch.inGame.confirmDialogs as object) };
    return { background: patch.background ?? look.background, styles, inGame };
};
const shadowFont = (color: string) => ({ textShadow: { enabled: true, offsetX: 1, offsetY: 2, blur: 3, color } });

const NIGHT: ThemePalette = {
    background: '#0b1330', panel: '#0e1630', panelOpacity: 84, panelBorder: 'rgba(255, 255, 255, 0.12)', shadow: 'rgba(0, 0, 0, 0.5)',
    radius: 18, text: '#e8e6f0', muted: '#aab1d3', heading: '#f4c430', accent: '#f4c430',
    button: '#18234a', buttonHover: '#26366e', buttonText: '#e8e6f0', buttonHoverText: '#f4c430', buttonRadius: 10, buttonBorder: 'rgba(244, 196, 48, 0.35)',
};
const nightDesk: UITheme = {
    id: 'night-desk', kind: 'full',
    nameKey: 'themes.nightDesk.name', name: 'Night Desk',
    descriptionKey: 'themes.nightDesk.description', description: 'Navy and amber, rounded panels, star sliders',
    swatches: { background: '#0b1330', panel: '#0e1630', accent: '#f4c430', text: '#e8e6f0', button: '#18234a', buttonText: '#e8e6f0' },
    loadPictures: () => import('./assets/nightDesk').then(m => m.default),
    build: (pic) => merge(lookFromPalette(NIGHT, { heading: 'Caveat, cursive', body: 'Oswald, sans-serif' }), {
        background: pic('background') ? { type: 'image', assetId: pic('background')!.id } : undefined,
        styles: {
            heading: { font: { family: 'Caveat, cursive', color: NIGHT.heading, weight: 'normal', italic: false, ...shadowFont('rgba(0, 0, 0, 0.6)') } },
            slider: { thumbImage: pic('starOn'), thumbSize: 30, trackHeight: 6 },
            toggle: { checkedImage: pic('starOn'), uncheckedImage: pic('starOff'), size: 30 },
        },
    }),
};

const PAPER: ThemePalette = {
    background: '#f1d9b5', panel: '#fff4e4', panelOpacity: 72, panelBorder: 'rgba(91, 42, 75, 0.45)', shadow: 'rgba(60, 20, 40, 0.3)',
    radius: 14, text: '#3b1d33', muted: '#5b2a4b', heading: '#e8803a', accent: '#e8803a',
    button: '#5b2a4b', buttonHover: '#e8803a', buttonText: '#fff6ec', buttonRadius: 8,
};
const paperSunrise: UITheme = {
    id: 'paper-sunrise', kind: 'full',
    nameKey: 'themes.paperSunrise.name', name: 'Paper Sunrise',
    descriptionKey: 'themes.paperSunrise.description', description: 'Warm paper, plum ink and orange, brush-stroke buttons',
    swatches: { background: '#f1d9b5', panel: '#fff4e4', accent: '#e8803a', text: '#3b1d33', button: '#5b2a4b', buttonText: '#fff6ec' },
    loadPictures: () => import('./assets/paperSunrise').then(m => m.default),
    build: (pic) => {
        const brushText = { family: 'Oswald, sans-serif', color: '#fff6ec', weight: 'normal', italic: false, ...shadowFont('rgba(59, 29, 51, 0.85)') };
        return merge(lookFromPalette(PAPER, { heading: 'Pacifico, cursive', body: 'Oswald, sans-serif' }), {
            background: pic('background') ? { type: 'image', assetId: pic('background')!.id } : undefined,
            styles: {
                button: { image: pic('brush'), hoverImage: pic('brushHover'), backgroundColor: 'transparent', hoverBackgroundColor: 'transparent', pressedBackgroundColor: 'transparent', frame: null, font: brushText, hoverTextColor: '#fff6ec' },
                heading: { font: { family: 'Pacifico, cursive', color: PAPER.heading, weight: 'normal', italic: false, ...shadowFont('rgba(91, 42, 75, 0.55)') } },
                slider: { trackImage: pic('barEmpty'), thumbImage: pic('starOn'), thumbSize: 30, trackHeight: 18 },
                toggle: { checkedImage: pic('starOn'), uncheckedImage: pic('starIdle'), size: 30 },
                saveSlot: { slotHoverImage: pic('slotHover') },
            },
            inGame: {
                dialogueBoxImage: pic('textbox'), dialogueBoxSizeMode: 'stretch', dialogueBoxOpacity: 0, dialogueBoxFrame: {},
                dialogueTextFont: { family: 'Oswald, sans-serif', color: '#fff6ec', weight: 'normal', italic: false, ...shadowFont('rgba(40, 14, 34, 0.8)') },
                nameboxColor: '#5b2a4b', nameboxOpacity: 94, nameboxFrame: { borderWidth: 1, borderColor: 'rgba(232, 128, 58, 0.6)', borderStyle: 'solid' },
                dialogueNameFont: { family: 'Pacifico, cursive', color: '#fff6ec', weight: 'normal', italic: false },
                choiceButtonImage: pic('brush'), choiceHoverImage: pic('brushHover'), choiceButtonOpacity: 0, choiceButtonFrame: {},
                choiceTextFont: brushText,
            },
        });
    },
};

const LIGHT: ThemePalette = {
    background: '#f4f5f8', panel: '#ffffff', panelOpacity: 94, panelBorder: 'rgba(15, 23, 42, 0.12)', shadow: 'rgba(15, 23, 42, 0.14)',
    radius: 14, text: '#1f2937', muted: '#4b5563', heading: '#111827', accent: '#4f46e5',
    button: '#ffffff', buttonHover: '#eef2ff', buttonText: '#1f2937', buttonHoverText: '#4338ca', buttonRadius: 10, buttonBorder: 'rgba(15, 23, 42, 0.16)',
};
const cleanLight: UITheme = {
    id: 'clean-light', kind: 'full',
    nameKey: 'themes.cleanLight.name', name: 'Clean Light',
    descriptionKey: 'themes.cleanLight.description', description: 'Bright, simple and easy to read',
    swatches: { background: '#f4f5f8', panel: '#ffffff', accent: '#4f46e5', text: '#1f2937', button: '#ffffff', buttonText: '#1f2937' },
    build: () => lookFromPalette(LIGHT, { heading: 'Poppins, sans-serif', body: 'Poppins, sans-serif' }),
};

const HEX: ThemePalette = {
    background: '#050b1e', panel: '#06132e', panelOpacity: 86, panelBorder: 'rgba(56, 189, 248, 0.6)', shadow: 'rgba(56, 189, 248, 0.3)',
    radius: 4, text: '#e0f2fe', muted: '#7dd3fc', heading: '#38bdf8', accent: '#38bdf8',
    button: '#0b2a5c', buttonHover: '#1d4ed8', buttonText: '#e0f2fe', buttonHoverText: '#ffffff', buttonRadius: 4, buttonBorder: 'rgba(56, 189, 248, 0.6)',
};
const hexStation: UITheme = {
    id: 'hex-station', kind: 'full',
    nameKey: 'themes.hexStation.name', name: 'Hex Station',
    descriptionKey: 'themes.hexStation.description', description: 'Blue sci-fi panels and hex buttons',
    swatches: { background: '#050b1e', panel: '#06132e', accent: '#38bdf8', text: '#e0f2fe', button: '#0b2a5c', buttonText: '#e0f2fe' },
    loadPictures: () => import('./assets/hexStation').then(m => m.default),
    build: (pic) => {
        const glow = { x: 0, y: 0, blur: 18, color: 'rgba(56, 189, 248, 0.35)' };
        const label = { family: 'Oswald, sans-serif', color: '#e0f2fe', weight: 'normal', italic: false, ...shadowFont('rgba(2, 6, 23, 0.9)') };
        return merge(lookFromPalette(HEX, { heading: 'Oswald, sans-serif', body: 'Roboto, sans-serif' }), {
            background: pic('background') ? { type: 'image', assetId: pic('background')!.id } : undefined,
            styles: {
                button: { image: pic('button'), hoverImage: pic('buttonHover'), backgroundColor: 'transparent', hoverBackgroundColor: 'transparent', pressedBackgroundColor: 'transparent', frame: null, font: label, hoverTextColor: '#ffffff' },
                heading: { font: { family: 'Oswald, sans-serif', color: '#38bdf8', weight: 'normal', italic: false, textShadow: { enabled: true, offsetX: 0, offsetY: 0, blur: 12, color: 'rgba(56, 189, 248, 0.8)' } } },
                panel: { frame: { radius: 4, borderWidth: 2, borderColor: 'rgba(56, 189, 248, 0.6)', borderStyle: 'solid', shadow: glow } },
                slider: { thumbImage: pic('octagon'), thumbSize: 28, trackHeight: 8, trackColor: '#0b1d3f', fillColor: '#38bdf8' },
                toggle: { checkedImage: pic('checkOn'), uncheckedImage: pic('checkOff'), size: 30 },
            },
            inGame: {
                dialogueBoxImage: pic('window'), dialogueBoxSizeMode: 'nine-slice', dialogueBoxSlice: 40, dialogueBoxOpacity: 0, dialogueBoxFrame: {},
                nameboxImage: pic('namebar'), nameboxSizeMode: 'stretch', nameboxFrame: {},
                dialogueNameFont: { family: 'Oswald, sans-serif', color: '#38bdf8', weight: 'normal', italic: false },
                choiceButtonImage: pic('button'), choiceHoverImage: pic('buttonHover'), choiceButtonOpacity: 0, choiceButtonFrame: {},
                choiceTextFont: label,
                confirmDialogs: {
                    backgroundImage: pic('window'), backgroundSizeMode: 'nine-slice', backgroundSlice: 40, frame: {},
                    confirmButtonImage: pic('button'), cancelButtonImage: pic('button'), confirmHoverImage: pic('buttonHover'), cancelHoverImage: pic('buttonHover'),
                    buttonFrame: {}, buttonFont: label,
                },
                inputBoxImage: pic('window'), inputBoxSizeMode: 'nine-slice', inputBoxSlice: 40, inputBoxOpacity: 0, inputBoxFrame: {},
                inputSubmitImage: pic('button'), inputSubmitHoverImage: pic('buttonHover'), inputSubmitFont: label,
            },
        });
    },
};

const BOOK: ThemePalette = {
    background: '#efe2c4', panel: '#fbf3e0', panelOpacity: 90, panelBorder: 'rgba(110, 72, 38, 0.8)', shadow: 'rgba(70, 40, 15, 0.28)',
    radius: 3, text: '#3b2a1a', muted: '#6b4e31', heading: '#3b2a1a', accent: '#8b2323',
    button: '#f6ead0', buttonHover: '#8b2323', buttonText: '#3b2a1a', buttonHoverText: '#fbf3e0', buttonRadius: 2, buttonBorder: 'rgba(110, 72, 38, 0.8)',
};
const BOOK_FONT = 'OldNewspaper Types';
const BOOK_HEADING = `${BOOK_FONT}, Playfair Display, serif`;
const BOOK_BODY = 'Merriweather, serif';
const bookEdge = (width: number, color = BOOK.panelBorder, blur = 18) => ({ borderWidth: width, borderColor: color, borderStyle: 'double' as const, shadow: { x: 0, y: Math.round(blur / 3), blur, color: BOOK.shadow } });
const storybook: UITheme = {
    id: 'storybook', kind: 'full',
    nameKey: 'themes.storybook.name', name: 'Storybook',
    descriptionKey: 'themes.storybook.description', description: 'Old book pages, ink and big red first letters',
    swatches: { background: '#efe2c4', panel: '#fbf3e0', accent: '#8b2323', text: '#3b2a1a', button: '#f6ead0', buttonText: '#3b2a1a' },
    loadPictures: () => import('./assets/storybook').then(m => m.pictures),
    loadFonts: () => import('./assets/storybook').then(m => m.fonts),
    build: (pic) => merge(lookFromPalette(BOOK, { heading: BOOK_HEADING, body: BOOK_BODY }), {
        background: pic('background') ? { type: 'image', assetId: pic('background')!.id } : undefined,
        styles: {
            heading: { font: { family: BOOK_HEADING, color: BOOK.heading, weight: 'normal', italic: false }, firstLetter: { family: BOOK_FONT, scale: 1.6, color: BOOK.accent } },
            panel: { frame: { radius: 3, ...bookEdge(5) } },
            button: { frame: bookEdge(3, BOOK.buttonBorder, 6) },
        },
        inGame: {
            dialogueBoxFrame: bookEdge(5),
            nameboxColor: BOOK.accent, nameboxOpacity: 96, nameboxFrame: { borderWidth: 3, borderColor: 'rgba(251, 243, 224, 0.75)', borderStyle: 'double' },
            dialogueNameFont: { family: BOOK_HEADING, color: '#fbf3e0', weight: 'normal', italic: false },
            choiceButtonFrame: bookEdge(3, BOOK.buttonBorder, 6),
            inputBoxFrame: bookEdge(5),
            confirmDialogs: { frame: bookEdge(5), buttonFrame: bookEdge(3, BOOK.buttonBorder, 6) },
        },
    }),
};

const SWEET: ThemePalette = {
    background: '#fde7ef', panel: '#fff8fb', panelOpacity: 94, panelBorder: '#f4a6c0', shadow: 'rgba(214, 112, 150, 0.22)',
    radius: 24, text: '#5b3a4a', muted: '#a77b8f', heading: '#e05a8a', accent: '#f06292',
    button: '#ffe1ec', buttonHover: '#f78fb3', buttonText: '#7a3b5a', buttonHoverText: '#ffffff', buttonRadius: 22, buttonBorder: '#f4a6c0',
};
const SWEET_SCRIPT = 'Momo Signature, cursive';
const SWEET_BODY = 'Quicksand, Poppins, sans-serif';
const SWEET_BLUE = '#cfe8f7';
const SWEET_BLUE_TEXT = '#3f6f8f';
const sweetEdge = (width: number, blur: number, color = SWEET.panelBorder) => ({ borderWidth: width, borderColor: color, borderStyle: 'solid' as const, shadow: { x: 0, y: Math.round(blur / 3), blur, color: SWEET.shadow } });
const sweetheart: UITheme = {
    id: 'sweetheart', kind: 'full',
    nameKey: 'themes.sweetheart.name', name: 'Sweetheart',
    descriptionKey: 'themes.sweetheart.description', description: 'Pastel pink and soft blue, rounded, with hearts',
    swatches: { background: '#fde7ef', panel: '#fff8fb', accent: '#f06292', text: '#5b3a4a', button: '#ffe1ec', buttonText: '#7a3b5a' },
    loadPictures: () => import('./assets/sweetheart').then(m => m.pictures),
    loadFonts: () => import('./assets/sweetheart').then(m => m.fonts),
    build: (pic) => merge(lookFromPalette(SWEET, { heading: SWEET_SCRIPT, body: SWEET_BODY }), {
        background: pic('background') ? { type: 'image', assetId: pic('background')!.id } : undefined,
        styles: {
            heading: { font: { family: SWEET_SCRIPT, color: SWEET.heading, weight: 'normal', italic: false } },
            panel: { frame: { radius: 24, ...sweetEdge(3, 24) } },
            button: { frame: sweetEdge(2, 8) },
            slider: { thumbImage: pic('heartOn'), thumbSize: 30, trackHeight: 8, trackColor: SWEET_BLUE },
            toggle: { checkedImage: pic('heartOn'), uncheckedImage: pic('heartOff'), size: 28 },
        },
        inGame: {
            dialogueBoxFrame: sweetEdge(3, 20),
            nameboxColor: SWEET_BLUE, nameboxOpacity: 100, nameboxBorderRadius: 18,
            nameboxFrame: sweetEdge(2, 8, '#ffffff'),
            dialogueNameFont: { family: SWEET_SCRIPT, color: SWEET_BLUE_TEXT, weight: 'normal', italic: false },
            choiceButtonFrame: sweetEdge(2, 10),
            inputBoxFrame: sweetEdge(3, 20),
            confirmDialogs: { frame: sweetEdge(3, 24), buttonFrame: sweetEdge(2, 6) },
        },
    }),
};

const PIXEL: ThemePalette = {
    background: '#0f0f1b', panel: '#1c1c33', panelOpacity: 100, panelBorder: '#f8d84a', shadow: 'rgba(0, 0, 0, 0.6)',
    radius: 0, text: '#f5f5ff', muted: '#b9b9e0', heading: '#f8d84a', accent: '#4fe0ff',
    button: '#2d2b55', buttonHover: '#ff5a8a', buttonText: '#f5f5ff', buttonHoverText: '#0f0f1b', buttonRadius: 0, buttonBorder: '#4fe0ff',
};
const PIXEL_FONT = 'Cairopixel, monospace';
const hardShadow = { x: 4, y: 4, blur: 0, color: 'rgba(0, 0, 0, 0.7)' };
const pixelArcade: UITheme = {
    id: 'pixel-arcade', kind: 'full',
    nameKey: 'themes.pixelArcade.name', name: 'Pixel Arcade',
    descriptionKey: 'themes.pixelArcade.description', description: 'Retro pixel font, hard edges and neon',
    swatches: { background: '#0f0f1b', panel: '#1c1c33', accent: '#4fe0ff', text: '#f5f5ff', button: '#2d2b55', buttonText: '#f5f5ff' },
    loadFonts: () => import('./assets/pixelArcade').then(m => m.default),
    build: () => {
        const look = lookFromPalette(PIXEL, { heading: PIXEL_FONT, body: PIXEL_FONT });
        const edge = (color: string, width = 2) => ({ borderWidth: width, borderColor: color, borderStyle: 'solid' as const, shadow: hardShadow });
        return merge(look, {
            styles: {
                panel: { frame: { radius: 0, ...edge('#f8d84a', 3) } },
                button: { frame: edge('#4fe0ff') },
            },
            inGame: {
                dialogueBoxFrame: edge('#f8d84a', 3), nameboxFrame: edge('#4fe0ff'), choiceButtonFrame: edge('#4fe0ff'),
                inputBoxFrame: edge('#f8d84a', 3),
                confirmDialogs: { frame: edge('#f8d84a', 3), buttonFrame: edge('#4fe0ff') },
            },
        });
    },
};

const variant = (id: string, key: string, name: string, description: string, c: { background: string; panel: string; button: string; buttonHover: string; buttonText: string; heading: string; muted: string; accent: string; border: string }): UITheme => ({
    id, kind: 'color', nameKey: `themes.${key}.name`, name, descriptionKey: `themes.${key}.description`, description,
    swatches: { background: c.background, panel: c.panel, accent: c.accent, text: c.buttonText, button: c.button, buttonText: c.buttonText },
    build: () => lookFromPalette({
        background: c.background, panel: c.panel, panelOpacity: 88, panelBorder: withOpacity(c.border, 70), shadow: 'rgba(0, 0, 0, 0.45)',
        radius: 12, text: c.buttonText, muted: c.muted, heading: c.heading, accent: c.accent,
        button: c.button, buttonHover: c.buttonHover, buttonText: c.buttonText, buttonRadius: 6,
    }, { heading: 'Poppins, sans-serif', body: 'Poppins, sans-serif' }),
});
const purple = variant('purple', 'purple', 'Purple Dream', 'Purple with neon accents', { background: '#1a102c', panel: '#1e1e38', button: '#4D3273', buttonHover: '#6B4C9A', buttonText: '#f0e6ff', heading: '#f0e6ff', muted: '#c0b4d4', accent: '#8a2be2', border: '#4D3273' });
const midnight = variant('midnight', 'midnight', 'Midnight', 'Dark and sleek, cool grays', { background: '#0a0a0f', panel: '#18181b', button: '#1e1e2e', buttonHover: '#2d2d42', buttonText: '#e4e4e7', heading: '#e4e4e7', muted: '#a1a1aa', accent: '#a78bfa', border: '#3f3f46' });
const ocean = variant('ocean', 'ocean', 'Ocean Depths', 'Deep sea blues', { background: '#0c1929', panel: '#0f2942', button: '#1a4066', buttonHover: '#2563eb', buttonText: '#e0f2fe', heading: '#e0f2fe', muted: '#7dd3fc', accent: '#06b6d4', border: '#1a4066' });
const sunset = variant('sunset', 'sunset', 'Sunset Glow', 'Warm amber and orange', { background: '#1c1410', panel: '#292018', button: '#4a3228', buttonHover: '#6b4b3a', buttonText: '#fef3c7', heading: '#fef3c7', muted: '#fcd34d', accent: '#f59e0b', border: '#4a3228' });

export const UI_THEMES: UITheme[] = [nightDesk, paperSunrise, hexStation, storybook, sweetheart, cleanLight, pixelArcade, purple, midnight, ocean, sunset];
export const DEFAULT_THEME_ID = 'night-desk';
export const themeById = (id: string | undefined) => UI_THEMES.find(t => t.id === id);

export function buildLook(theme: UITheme, pictureIds: Record<string, string>): ThemeLook {
    const pic = (key: string): UIAsset | null => (pictureIds[key] ? { type: 'image', id: pictureIds[key] } : null);
    return theme.build(pic);
}
