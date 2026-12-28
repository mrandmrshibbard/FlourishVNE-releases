import type { VNProject } from '../../types/project';
import type { VNID } from '../../types';
import { UIElementType, VNUIElement, VNFontSettings, VNUIScreen } from '../ui/types';
import { UIActionType } from '../../types/shared';
import { createUIElement } from '../../utils/uiElementFactory';
import { effectiveStyles, styleKindFor, styleUpdatesForElement } from './styles';
import { makePanel, FULL_SETTINGS_SLIDERS, FULL_SETTINGS_TOGGLES } from './starterScreens';

export type ScreenTemplateId = 'extras' | 'chapters' | 'credits' | 'settings' | 'saveLoad';
export const SCREEN_TEMPLATES: { id: ScreenTemplateId; nameKey: string; name: string; descKey: string; desc: string }[] = [
    { id: 'extras', nameKey: 'screenTemplates.extras', name: 'Extras menu', descKey: 'screenTemplates.extrasDesc', desc: 'A menu with Gallery, Music and Chapters screens' },
    { id: 'chapters', nameKey: 'screenTemplates.chapters', name: 'Chapter select', descKey: 'screenTemplates.chaptersDesc', desc: 'Players pick a chapter to start from' },
    { id: 'credits', nameKey: 'screenTemplates.credits', name: 'Credits', descKey: 'screenTemplates.creditsDesc', desc: 'Scrolling credits with a Back button' },
    { id: 'settings', nameKey: 'screenTemplates.settings', name: 'Full settings', descKey: 'screenTemplates.settingsDesc', desc: 'Every player setting, on one screen' },
    { id: 'saveLoad', nameKey: 'screenTemplates.saveLoad', name: 'Save / Load', descKey: 'screenTemplates.saveLoadDesc', desc: 'Save slots on a panel with a header' },
];

let n = 0;
const id = (prefix: string) => `${prefix}-${Date.now().toString(36)}${(n++).toString(36)}${Math.random().toString(36).slice(2, 6)}` as VNID;
const FONT: VNFontSettings = { family: 'Poppins, sans-serif', size: 24, color: '#f0e6ff', weight: 'normal', italic: false };

interface Draft { screen: { id: VNID; name: string }; elements: VNUIElement[] }

const heading = (text: string): VNUIElement => ({ id: id('el'), name: 'Header', type: UIElementType.Text, text, x: 50, y: 10, width: 60, height: 10, anchorX: 0.5, anchorY: 0.5, font: { ...FONT, size: 48, weight: 'bold' }, textAlign: 'center', verticalAlign: 'middle' } as VNUIElement);
const button = (text: string, y: number, action: any, x = 50, width = 22): VNUIElement => ({ id: id('el'), name: `${text} Button`, type: UIElementType.Button, text, x, y, width, height: 8, anchorX: 0.5, anchorY: 0.5, font: { ...FONT }, action, image: null, hoverImage: null, clickSoundId: null, hoverSoundId: null } as VNUIElement);
const back = (y = 90) => button('Back', y, { type: UIActionType.ReturnToPreviousScreen });
const fromFactory = (project: VNProject, type: UIElementType, patch: Record<string, unknown>) => ({ ...(createUIElement(type, project) as VNUIElement), ...patch } as VNUIElement);

function drafts(project: VNProject, template: ScreenTemplateId): Draft[] {
    switch (template) {
        case 'chapters': return [{
            screen: { id: id('screen'), name: 'Chapters' },
            elements: [makePanel(50, 51, 86, 80), heading('Chapters'), fromFactory(project, UIElementType.ChapterSelect, { x: 50, y: 50, width: 80, height: 62 }), back()],
        }];
        case 'credits': return [{
            screen: { id: id('screen'), name: 'Credits' },
            elements: [makePanel(50, 50, 60, 84), heading('Credits'), {
                id: id('el'), name: 'Credits Text', type: UIElementType.Text, x: 50, y: 50, width: 52, height: 62, anchorX: 0.5, anchorY: 0.5,
                text: 'Story\nYour Name\n\nArt\nArtist Name\n\nMusic\nComposer Name\n\nMade with Flourish',
                font: { ...FONT }, textAlign: 'center', verticalAlign: 'top',
                scroll: { mode: 'crawl', speed: 30, fadeTop: 24, fadeBottom: 24, holdAtEnd: true },
            } as VNUIElement, back()],
        }];
        case 'settings': {
            const els: VNUIElement[] = [makePanel(50, 51, 74, 76), { ...heading('Settings'), y: 8 } as VNUIElement];
            FULL_SETTINGS_SLIDERS.forEach((row, i) => {
                const y = 20 + i * 7.5;
                els.push({ id: id('el'), name: `${row.label} Label`, type: UIElementType.Text, text: row.label, x: 31, y, width: 22, height: 5, anchorX: 0.5, anchorY: 0.5, font: { ...FONT }, textAlign: 'left', verticalAlign: 'middle' } as VNUIElement);
                els.push({ id: id('el'), name: `${row.label} Slider`, type: UIElementType.SettingsSlider, setting: row.setting, x: 63, y, width: 36, height: 5, anchorX: 0.5, anchorY: 0.5 } as VNUIElement);
            });
            FULL_SETTINGS_TOGGLES.forEach((row, i) => els.push({ id: id('el'), name: `${row.label} Toggle`, type: UIElementType.SettingsToggle, setting: row.setting, text: row.label, x: 30 + i * 20, y: 74, width: 20, height: 5, anchorX: 0.5, anchorY: 0.5, font: { ...FONT, size: 22 } } as VNUIElement));
            els.push(back(83));
            return [{ screen: { id: id('screen'), name: 'Settings (full)' }, elements: els }];
        }
        case 'saveLoad': return [{
            screen: { id: id('screen'), name: 'Save / Load' },
            elements: [makePanel(50, 51, 88, 88), heading('Saved Games'), fromFactory(project, UIElementType.SaveSlotGrid, { x: 50, y: 50, width: 80, height: 64, slotCount: 9, slotColumns: 3 }), back()],
        }];
        case 'extras': {
            const gallery: Draft = { screen: { id: id('screen'), name: 'Gallery' }, elements: [makePanel(50, 51, 86, 80), heading('Gallery'), fromFactory(project, UIElementType.CGGallery, { x: 50, y: 50, width: 80, height: 62 }), back()] };
            const music: Draft = { screen: { id: id('screen'), name: 'Music Room' }, elements: [makePanel(50, 51, 86, 80), heading('Music Room'), fromFactory(project, UIElementType.MusicGallery, { x: 50, y: 50, width: 80, height: 62 }), back()] };
            const chapters = drafts(project, 'chapters')[0];
            const go = (target: VNID) => ({ type: UIActionType.GoToScreen, targetScreenId: target });
            const menu: Draft = {
                screen: { id: id('screen'), name: 'Extras' },
                elements: [makePanel(50, 52, 36, 64), heading('Extras'),
                    button('Gallery', 34, go(gallery.screen.id)), button('Music Room', 45, go(music.screen.id)), button('Chapters', 56, go(chapters.screen.id)), back(72)],
            };
            return [menu, gallery, music, chapters];
        }
    }
}

function matchingBackground(project: VNProject): VNUIScreen['background'] | undefined {
    const settings = project.ui.settingsScreenId ? project.uiScreens[project.ui.settingsScreenId] : undefined;
    return settings?.background ? JSON.parse(JSON.stringify(settings.background)) : undefined;
}

export function screenTemplateActions(project: VNProject, template: ScreenTemplateId): { actions: any[]; firstScreenId: VNID | null } {
    const bg = matchingBackground(project);
    const styles = effectiveStyles(project);
    const styled = (el: VNUIElement): VNUIElement => {
        const kind = styleKindFor(el);
        const values = kind ? styles.values[kind] : undefined;
        if (!kind || !values) return el;
        const look = styleUpdatesForElement({ ...el, styleRef: kind } as VNUIElement, kind, values);
        return { ...el, ...look, ...(styles.borrowed.has(kind) ? {} : { styleRef: kind }) } as VNUIElement;
    };
    const actions: any[] = [];
    const list = drafts(project, template);
    for (const d of list) {
        actions.push({ type: 'ADD_UI_SCREEN', payload: { name: d.screen.name, id: d.screen.id } });
        if (bg) actions.push({ type: 'UPDATE_UI_SCREEN', payload: { screenId: d.screen.id, updates: { background: bg } } });
        for (const el of d.elements) actions.push({ type: 'ADD_UI_ELEMENT', payload: { screenId: d.screen.id, element: styled(el) } });
    }
    return { actions, firstScreenId: list[0]?.screen.id ?? null };
}
