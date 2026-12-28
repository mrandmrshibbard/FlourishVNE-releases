import type { VNProject } from '../../types/project';
import type { VNID } from '../../types';
import { UIElementType, VNUIElement, GameSetting, GameToggleSetting, VNFontSettings } from '../ui/types';
import { UIActionType } from '../../types/shared';
import { PANEL_FILL, PANEL_FRAME } from '../../utils/boxFrame';
import { styleKindFor, styleUpdatesForElement } from './styles';
import { themeById, DEFAULT_THEME_ID } from './themes';
import { themeTransactionActions } from './apply';
import { rootReducer } from '../../state/rootReducer';


let n = 0;
const id = (prefix: string) => `${prefix}-${Date.now().toString(36)}${(n++).toString(36)}${Math.random().toString(36).slice(2, 6)}` as VNID;
const LABEL_FONT: VNFontSettings = { family: 'Poppins, sans-serif', size: 24, color: '#f0e6ff', weight: 'normal', italic: false };

export interface SettingRow { kind: 'slider'; setting: GameSetting; label: string }
export interface ToggleRow { kind: 'toggle'; setting: GameToggleSetting; label: string }
export const FULL_SETTINGS_SLIDERS: SettingRow[] = [
    { kind: 'slider', setting: 'musicVolume', label: 'Music' },
    { kind: 'slider', setting: 'sfxVolume', label: 'Sound effects' },
    { kind: 'slider', setting: 'voiceVolume', label: 'Voice' },
    { kind: 'slider', setting: 'ambientVolume', label: 'Ambience' },
    { kind: 'slider', setting: 'textSpeed', label: 'Text speed' },
    { kind: 'slider', setting: 'autoAdvanceDelay', label: 'Auto-forward time' },
    { kind: 'slider', setting: 'textboxOpacity', label: 'Text box opacity' },
    { kind: 'slider', setting: 'textSize', label: 'Text size' },
];
export const FULL_SETTINGS_TOGGLES: ToggleRow[] = [
    { kind: 'toggle', setting: 'enableSkip', label: 'Allow skipping' },
    { kind: 'toggle', setting: 'skipReadOnly', label: 'Skip only read text' },
    { kind: 'toggle', setting: 'autoAdvance', label: 'Auto mode' },
    { kind: 'toggle', setting: 'fullscreen', label: 'Full screen' },
];

const label = (text: string, x: number, y: number, width = 22): VNUIElement => ({
    id: id('el'), name: `${text} Label`, type: UIElementType.Text, text, x, y, width, height: 5, anchorX: 0.5, anchorY: 0.5,
    font: { ...LABEL_FONT }, textAlign: 'left', verticalAlign: 'middle',
} as VNUIElement);
const slider = (setting: GameSetting, name: string, x: number, y: number, width = 36): VNUIElement => ({
    id: id('el'), name: `${name} Slider`, type: UIElementType.SettingsSlider, setting, x, y, width, height: 5, anchorX: 0.5, anchorY: 0.5,
} as VNUIElement);
const toggle = (setting: GameToggleSetting, text: string, x: number, y: number, width = 20): VNUIElement => ({
    id: id('el'), name: `${text} Toggle`, type: UIElementType.SettingsToggle, setting, text, x, y, width, height: 5, anchorX: 0.5, anchorY: 0.5, font: { ...LABEL_FONT, size: 22 },
} as VNUIElement);
export const makePanel = (x: number, y: number, width: number, height: number, name = 'Panel'): VNUIElement => ({
    id: id('el'), name, type: UIElementType.Image, x, y, width, height, anchorX: 0.5, anchorY: 0.5,
    image: null, objectFit: 'contain', background: { type: 'color', value: PANEL_FILL }, frame: JSON.parse(JSON.stringify(PANEL_FRAME)),
} as VNUIElement);

export function withFullSettingsScreen(project: VNProject): VNProject {
    const screenId = project.ui.settingsScreenId;
    const screen = screenId ? project.uiScreens[screenId] : undefined;
    if (!screen) return project;
    const old = Object.values(screen.elements);
    const header = old.find(e => e.type === UIElementType.Text && (e as any).font?.size >= 40);
    const back = old.find(e => e.type === UIElementType.Button && (e as any).action?.type === UIActionType.ReturnToPreviousScreen);
    const elements: VNUIElement[] = [makePanel(50, 51, 74, 76)];
    if (header) elements.push({ ...header, y: 8 } as VNUIElement);
    FULL_SETTINGS_SLIDERS.forEach((row, i) => {
        const y = 18 + i * 6.6;
        elements.push(label(row.label, 31, y), slider(row.setting, row.label, 63, y));
    });
    FULL_SETTINGS_TOGGLES.forEach((row, i) => elements.push(toggle(row.setting, row.label, 24 + i * 17.5, 74, 17)));
    if (back) {
        elements.push({ ...back, y: 83 } as VNUIElement);
        elements.push({ ...back, id: id('el'), name: 'Language Button (shows once translated)', text: 'Language', x: 72, y: 83, action: { type: UIActionType.OpenLanguageScreen } } as VNUIElement);
    }
    return { ...project, uiScreens: { ...project.uiScreens, [screen.id]: { ...screen, elements: Object.fromEntries(elements.map(e => [e.id, e])) } } };
}

export function withStarterPanels(project: VNProject): VNProject {
    const ui = project.ui as any;
    const spots: [string | undefined, number, number, number, number][] = [
        [ui.saveScreenId, 50, 51, 88, 88],
        [ui.loadScreenId, 50, 51, 88, 88],
        [ui.pauseScreenId, 50, 50, 40, 62],
    ];
    const uiScreens = { ...project.uiScreens };
    for (const [screenId, x, y, w, h] of spots) {
        const screen = screenId ? uiScreens[screenId] : undefined;
        if (!screen) continue;
        const panel = makePanel(x, y, w, h);
        uiScreens[screen.id] = { ...screen, elements: { [panel.id]: panel, ...screen.elements } };
    }
    return { ...project, uiScreens };
}

export function withNewProjectDialogueLook(project: VNProject): VNProject {
    const ui = project.ui as any;
    return {
        ...project,
        ui: {
            ...ui,
            dialogueTextFont: { ...(ui.dialogueTextFont || {}), size: 32 },
            dialogueNameFont: { ...(ui.dialogueNameFont || {}), size: 34, align: 'center' },
            nameboxWidth: 18,
            nameboxHeight: 7,
            quickMenuPosition: 'above-dialogue-right',
            quickMenuWidth: 48,
            quickMenuShowHide: true,
            quickMenuShowQuickSave: true,
            quickMenuShowQuickLoad: true,
            dialogueBoxWidth: 94,
            dialogueBoxBottomMargin: 24,
        },
    };
}

export function withWorkingStarterVariables(project: VNProject): VNProject {
    const scene = project.scenes[project.startSceneId];
    if (!scene) return project;
    const id = 'var-demo';
    const commands = scene.commands.map(c => (c as any).id === 'cmd-3' && /{variableName}/.test((c as any).text || '')
        ? { ...c, text: 'You can show a variable in your text by putting its name in curly brackets.' } as any
        : c);
    return {
        ...project,
        variables: { ...(project.variables || {}), [id]: { id, name: 'Demo Variable', type: 'string', defaultValue: 'Hello from a variable!' } as any },
        scenes: { ...project.scenes, [scene.id]: { ...scene, commands } },
    };
}

export function withSkipReadOnly(project: VNProject): VNProject {
    const current = project.ui?.defaultGameSettings;
    if (!current) return project;
    return { ...project, ui: { ...project.ui, defaultGameSettings: { ...current, skipReadOnly: true } } };
}

export function withNewProjectPhone(project: VNProject): VNProject {
    return { ...project, ui: { ...project.ui, phoneAfterCall: 'before', phoneWhileOpen: 'calls' } };
}

export function withNewProjectGoingBack(project: VNProject): VNProject {
    return project.ui.goingBack ? project : { ...project, ui: { ...project.ui, goingBack: { when: 'always' } } };
}

export function withNewProjectBuildDefaults(project: VNProject): VNProject {
    return { ...project, buildOptions: { ...(project.buildOptions || {}), desktopFullscreen: true } };
}

export interface NewProjectOptions { themeId?: string; title?: string; pixelArt?: boolean }

export async function buildNewProject(base: VNProject, options: NewProjectOptions = {}): Promise<VNProject> {
    let project = withNewProjectGoingBack(withNewProjectPhone(withNewProjectBuildDefaults(withSkipReadOnly(withWorkingStarterVariables(withNewProjectDialogueLook(withStarterPanels(withFullSettingsScreen(base))))))));
    const title = options.title?.trim();
    if (title) project = { ...project, title };
    if (options.pixelArt) project = { ...project, pixelArt: true };
    try {
        const theme = themeById(options.themeId) ?? themeById(DEFAULT_THEME_ID);
        if (theme) {
            const actions = await themeTransactionActions(project, theme, { screens: 'starter', inGame: true, backgrounds: true });
            project = actions.reduce((p, a) => rootReducer(p, a), project);
        }
    } catch {  }
    return project;
}


export interface MissingSetting { kind: 'slider' | 'toggle' | 'language'; setting?: string; label: string }

export function missingSettings(project: VNProject, screenId: VNID): MissingSetting[] {
    const screen = project.uiScreens[screenId];
    if (!screen) return [];
    const els = Object.values(screen.elements) as any[];
    const has = (type: UIElementType, setting: string) => els.some(e => e.type === type && !e.variableId && e.setting === setting);
    const out: MissingSetting[] = [
        ...FULL_SETTINGS_SLIDERS.filter(r => !has(UIElementType.SettingsSlider, r.setting)),
        ...FULL_SETTINGS_TOGGLES.filter(r => !has(UIElementType.SettingsToggle, r.setting)),
    ];
    const langScreen = (project.ui as any).languageScreenId as VNID | undefined;
    const translated = ((project as any).localization?.languages || []).some((l: any) => l?.enabled);
    const hasLanguageButton = els.some(e => e.action?.type === UIActionType.OpenLanguageScreen || (e.action?.type === UIActionType.GoToScreen && e.action?.targetScreenId === langScreen));
    if (langScreen && translated && project.uiScreens[langScreen] && !hasLanguageButton) {
        out.push({ kind: 'language', label: 'Language' });
    }
    return out;
}

export function addMissingSettingsActions(project: VNProject, screenId: VNID): any[] {
    const screen = project.uiScreens[screenId];
    const missing = missingSettings(project, screenId);
    if (!screen || !missing.length) return [];
    const els = Object.values(screen.elements) as any[];
    const anySlider = els.find(e => e.type === UIElementType.SettingsSlider);
    const anyLabel = anySlider && els.find(e => e.type === UIElementType.Text && Math.abs(e.y - anySlider.y) < 2);
    const sliderX = anySlider?.x ?? 65, sliderW = anySlider?.width ?? 36;
    const labelX = anyLabel?.x ?? 35, labelW = anyLabel?.width ?? 22;
    const bottom = Math.max(10, ...els.filter(e => !(e.width >= 95 && e.height >= 95)).map(e => e.y + (1 - (Number.isFinite(e.anchorY) ? e.anchorY : 0)) * e.height));
    const styled = (el: VNUIElement) => {
        const kind = styleKindFor(el);
        const values = kind ? project.uiStyles?.[kind] : undefined;
        return kind && values ? { ...el, ...styleUpdatesForElement({ ...el, styleRef: kind } as VNUIElement, kind, values), styleRef: kind } as VNUIElement : el;
    };
    const added: VNUIElement[] = [];
    let y = bottom + 5;
    for (const m of missing) {
        if (m.kind === 'slider') added.push(label(m.label, labelX, y, labelW), slider(m.setting as GameSetting, m.label, sliderX, y, sliderW));
        else if (m.kind === 'toggle') added.push(toggle(m.setting as GameToggleSetting, m.label, labelX, y, Math.max(20, labelW)));
        else added.push({
            id: id('el'), name: 'Language Button', type: UIElementType.Button, text: m.label, x: labelX, y, width: 20, height: 6, anchorX: 0.5, anchorY: 0.5,
            font: { ...LABEL_FONT }, action: { type: UIActionType.GoToScreen, targetScreenId: (project.ui as any).languageScreenId }, image: null, hoverImage: null, clickSoundId: null, hoverSoundId: null,
        } as VNUIElement);
        y += 7;
    }
    return added.map(el => ({ type: 'ADD_UI_ELEMENT', payload: { screenId, element: styled(el) } }));
}
