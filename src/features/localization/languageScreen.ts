import { VNID } from '../../types';
import { VNProject } from '../../types/project';
import { UIElementType, VNUIElement, VNUIScreen, UIButtonElement, UITextElement } from '../ui/types';
import { UIActionType } from '../../types/shared';

const generateId = (prefix: string) => `${prefix}-${Math.random().toString(36).substring(2, 9)}`;

const BUTTON_FONT = { family: 'Poppins, sans-serif', size: 24, color: '#f0e6ff', weight: 'normal' as const, italic: false };
const TITLE_FONT = { family: 'Poppins, sans-serif', size: 48, color: '#f0e6ff', weight: 'bold' as const, italic: false };

export function languageButtonLayout(index: number, total: number): { x: number; y: number; width: number } {
    const twoColumns = total > 6;
    if (!twoColumns) return { x: 50, y: 32 + index * 10, width: 34 };
    const column = index % 2;
    const row = Math.floor(index / 2);
    return { x: column === 0 ? 30 : 70, y: 32 + row * 10, width: 30 };
}

const languageButton = (code: string, name: string, index: number, total: number): UIButtonElement => {
    const { x, y, width } = languageButtonLayout(index, total);
    return {
        id: generateId('el'),
        name: `${name} Button`,
        type: UIElementType.Button,
        text: name,
        x, y, width, height: 8,
        anchorX: 0.5, anchorY: 0.5,
        font: BUTTON_FONT,
        action: { type: UIActionType.SetLanguage, languageCode: code },
        image: null, hoverImage: null, clickSoundId: null, hoverSoundId: null,
    };
};

export function offeredLanguages(project: VNProject): { code: string; name: string }[] {
    const localization: any = (project as any).localization;
    const source = localization?.sourceLanguage || 'en';
    const offered = [{ code: source, name: sourceLanguageName(project) }];
    for (const lang of localization?.languages || []) {
        if (lang?.enabled && lang.code && lang.code !== source) offered.push({ code: lang.code, name: lang.name || lang.code });
    }
    return offered;
}

export const LANGUAGE_NAMES: Record<string, string> = {
    en: 'English', es: 'Español', fr: 'Français', de: 'Deutsch', it: 'Italiano',
    pt: 'Português', 'pt-BR': 'Português (Brasil)', ru: 'Русский', uk: 'Українська',
    ja: '日本語', ko: '한국어', 'zh-CN': '简体中文', 'zh-TW': '繁體中文', zh: '中文',
    ar: 'العربية', pl: 'Polski', tr: 'Türkçe', nl: 'Nederlands',
};

function sourceLanguageName(project: VNProject): string {
    const source = (project as any).localization?.sourceLanguage || 'en';
    return LANGUAGE_NAMES[source] || source;
}

export type LanguagePickerStyle = 'buttons' | 'dropdown';

export function createLanguageVariable(project: VNProject): { id: VNID; variable: any } {
    const id = generateId('var');
    const source = (project as any).localization?.sourceLanguage || 'en';
    return {
        id,
        variable: {
            id, name: 'Language', type: 'string', defaultValue: source,
            description: 'Which language the player chose. Set by the language dropdown.',
        },
    };
}

function languageDropdown(project: VNProject, variableId: VNID): any {
    return {
        id: generateId('el'),
        name: 'Language Dropdown',
        type: UIElementType.Dropdown,
        x: 50, y: 42, width: 40, height: 9,
        anchorX: 0.5, anchorY: 0.5,
        font: BUTTON_FONT,
        variableId,
        options: offeredLanguages(project).map(lang => ({ label: lang.name, value: lang.code })),
        actions: [{ type: UIActionType.SetLanguage, languageCode: '', fromSelection: true }],
    };
}

export function createLanguageScreen(
    project: VNProject,
    screenName = 'Language',
    style: LanguagePickerStyle = 'buttons',
    languageVariableId?: VNID,
): VNUIScreen {
    const elements: Record<VNID, VNUIElement> = {};

    const headingId = generateId('el');
    elements[headingId] = {
        id: headingId, name: 'Heading', type: UIElementType.Text,
        text: '🌐 Language',
        x: 50, y: 18, width: 60, height: 12,
        anchorX: 0.5, anchorY: 0.5, font: TITLE_FONT,
        textAlign: 'center', verticalAlign: 'middle',
    };

    if (style === 'dropdown' && languageVariableId) {
        const dropdown = languageDropdown(project, languageVariableId);
        elements[dropdown.id] = dropdown;
    } else {
        const languages = offeredLanguages(project);
        languages.forEach((lang, index) => {
            const button = languageButton(lang.code, lang.name, index, languages.length);
            elements[button.id] = button;
        });
    }

    const backId = generateId('el');
    elements[backId] = {
        id: backId, name: 'Continue Button', type: UIElementType.Button, text: 'Continue',
        x: 50, y: 88, width: 20, height: 8,
        anchorX: 0.5, anchorY: 0.5, font: BUTTON_FONT,
        action: { type: UIActionType.ReturnToPreviousScreen },
        image: null, hoverImage: null, clickSoundId: null, hoverSoundId: null,
    };

    return {
        id: generateId('screen'),
        name: screenName,
        background: { type: 'color', value: '#1a102c' },
        music: { audioId: null, policy: 'continue' },
        ambientNoise: { audioId: null, policy: 'continue' },
        elements,
    };
}

export function languageButtonsToAdd(project: VNProject, screen: VNUIScreen): { code: string; name: string }[] {
    const present = new Set<string>();
    for (const el of Object.values<any>(screen?.elements || {})) {
        if (el?.action?.type === UIActionType.SetLanguage) present.add(el.action.languageCode || '');
        if (isLanguageDropdown(el)) {
            for (const option of el.options || []) present.add(String(option?.value ?? ''));
        }
    }
    return offeredLanguages(project).filter(lang => !present.has(lang.code));
}

function isLanguageDropdown(el: any): boolean {
    return el?.type === UIElementType.Dropdown
        && (el.actions || []).some((a: any) => a?.type === UIActionType.SetLanguage);
}

export function languagePickerStyle(screen: VNUIScreen): LanguagePickerStyle {
    return Object.values<any>(screen?.elements || {}).some(isLanguageDropdown) ? 'dropdown' : 'buttons';
}

export function removeLanguageFromScreen(project: VNProject, screen: VNUIScreen, code: string): VNUIScreen {
    const source = (project as any).localization?.sourceLanguage || 'en';
    if (!screen || !code || code === source) return screen;

    let changed = false;
    const elements: Record<VNID, VNUIElement> = {};

    for (const [id, el] of Object.entries<any>(screen.elements || {})) {
        if (el?.action?.type === UIActionType.SetLanguage && (el.action.languageCode || '') === code) {
            changed = true;
            continue;
        }
        if (isLanguageDropdown(el)) {
            const options = (el.options || []).filter((option: any) => String(option?.value ?? '') !== code);
            if (options.length !== (el.options || []).length) {
                elements[id] = { ...el, options };
                changed = true;
                continue;
            }
        }
        elements[id] = el;
    }

    return changed ? { ...screen, elements } : screen;
}

const isPickerElement = (el: any): boolean =>
    el?.action?.type === UIActionType.SetLanguage || isLanguageDropdown(el);

export function setLanguagePickerStyle(
    project: VNProject,
    screen: VNUIScreen,
    style: LanguagePickerStyle,
    languageVariableId?: VNID,
): VNUIScreen {
    if (languagePickerStyle(screen) === style) return screen;
    if (style === 'dropdown' && !languageVariableId) return screen;

    const elements: Record<VNID, VNUIElement> = {};
    for (const [id, el] of Object.entries<any>(screen.elements || {})) {
        if (!isPickerElement(el)) elements[id] = el;
    }

    if (style === 'dropdown') {
        const dropdown = languageDropdown(project, languageVariableId!);
        elements[dropdown.id] = dropdown;
    } else {
        const languages = offeredLanguages(project);
        languages.forEach((lang, index) => {
            const button = languageButton(lang.code, lang.name, index, languages.length);
            elements[button.id] = button;
        });
    }
    return { ...screen, elements };
}

export function addMissingLanguageButtons(project: VNProject, screen: VNUIScreen): VNUIScreen {
    const missing = languageButtonsToAdd(project, screen);
    if (!missing.length) return screen;

    const elements = { ...screen.elements };
    const dropdownEntry = Object.entries<any>(elements).find(([, el]) => isLanguageDropdown(el));

    if (dropdownEntry) {
        const [id, dropdown] = dropdownEntry;
        elements[id] = {
            ...dropdown,
            options: [...(dropdown.options || []), ...missing.map(l => ({ label: l.name, value: l.code }))],
        };
        return { ...screen, elements };
    }

    const existingCount = Object.values(elements)
        .filter((el: any) => el?.action?.type === UIActionType.SetLanguage).length;
    const total = existingCount + missing.length;
    missing.forEach((lang, i) => {
        const button = languageButton(lang.code, lang.name, existingCount + i, total);
        elements[button.id] = button;
    });
    return { ...screen, elements };
}
