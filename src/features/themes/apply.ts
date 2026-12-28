import type { VNProject } from '../../types/project';
import type { VNFontSettings, VNUIElement } from '../ui/types';
import type { ThemeLook, UITheme } from './types';
import { buildLook } from './themes';
import { styleKindFor, styleUpdatesForElement, STYLE_FONT_EFFECTS } from './styles';
import { isElectronAssetStore, writeAssetDataUrl, assetUrl } from '../../utils/assetStore';

export interface ThemeScope {
    screens: 'starter' | 'all' | 'none';
    inGame: boolean;
    backgrounds: boolean;
}

export function starterScreenIds(project: Pick<VNProject, 'ui' | 'uiScreens'>): string[] {
    const ui = project.ui as any;
    return [ui.titleScreenId, ui.settingsScreenId, ui.saveScreenId, ui.loadScreenId, ui.pauseScreenId]
        .filter((id: string | undefined, i: number, all: (string | undefined)[]) => !!id && !!project.uiScreens?.[id] && all.indexOf(id) === i) as string[];
}

const FONT_KEYS: (keyof VNFontSettings)[] = ['family', 'color', 'weight', 'italic', 'letterSpacing', 'textShadow', 'textGradient', 'textBorder'];
const mergeFont = (existing: unknown, theme: Record<string, unknown>, fresh: Record<string, unknown> = {}) => {
    const isSet = !!existing && typeof existing === 'object';
    const base = isSet ? existing as Record<string, unknown> : {};
    const out: Record<string, unknown> = { size: 18, ...(isSet ? {} : fresh), ...base };
    for (const k of FONT_KEYS) {
        if (theme[k] != null) out[k] = theme[k];
        else if ((STYLE_FONT_EFFECTS as readonly string[]).includes(k)) delete out[k];
    }
    if (out.align == null && fresh.align) out.align = fresh.align;
    return out;
};
const isFontKey = (k: string) => /Font$/.test(k);
const CENTERED_FONT_START: Record<string, Record<string, unknown>> = { inputSubmitFont: { size: 16, align: 'center' } };
const POPUP_FONT_START: Record<string, Record<string, unknown>> = {
    titleFont: { size: 24, align: 'center' },
    messageFont: { size: 17, align: 'center' },
    buttonFont: { size: 16, align: 'center' },
};

export function inGameUpdates(ui: Record<string, any>, inGame: Record<string, any>): Record<string, unknown> {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(inGame)) {
        if (isFontKey(k) && v && typeof v === 'object') out[k] = mergeFont(ui[k], v, CENTERED_FONT_START[k]);
        else if (k === 'confirmDialogs' && v && typeof v === 'object') {
            const base = { ...(ui.confirmDialogs || {}) };
            for (const [ck, cv] of Object.entries(v as Record<string, any>)) base[ck] = isFontKey(ck) && cv && typeof cv === 'object' ? mergeFont(base[ck], cv, POPUP_FONT_START[ck]) : cv;
            out[k] = base;
        } else out[k] = v;
    }
    return out;
}

export function themeApplyActions(project: VNProject, look: ThemeLook, scope: ThemeScope, themeId: string): any[] {
    const actions: any[] = [{ type: 'UPDATE_PROJECT', payload: { uiStyles: look.styles, uiThemeId: themeId } }];
    const screenIds = scope.screens === 'all' ? Object.keys(project.uiScreens || {}) : scope.screens === 'starter' ? starterScreenIds(project) : [];
    for (const screenId of screenIds) {
        const screen = project.uiScreens[screenId];
        if (scope.backgrounds) {
            const opacity = (screen.background as any)?.opacity;
            actions.push({ type: 'UPDATE_UI_SCREEN', payload: { screenId, updates: { background: { ...look.background, ...(opacity !== undefined ? { opacity } : {}) } } } });
        }
        for (const el of Object.values(screen.elements || {}) as VNUIElement[]) {
            const kind = styleKindFor(el);
            const values = kind ? look.styles[kind] : undefined;
            if (!kind || !values) continue;
            const updates: Record<string, unknown> = styleUpdatesForElement({ ...el, styleRef: kind } as VNUIElement, kind, values);
            if (el.styleRef !== kind) updates.styleRef = kind;
            if (Object.keys(updates).length) actions.push({ type: 'UPDATE_UI_ELEMENT', payload: { screenId, elementId: el.id, updates } });
        }
    }
    if (scope.inGame) actions.push({ type: 'UPDATE_UI', payload: inGameUpdates(project.ui as any, look.inGame as any) });
    return actions;
}

const newId = (prefix: string) => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

export async function prepareThemeFiles(project: VNProject, theme: UITheme): Promise<{ actions: any[]; pictureIds: Record<string, string> }> {
    const actions: any[] = [];
    const pictureIds: Record<string, string> = {};
    const pictures = theme.loadPictures ? await theme.loadPictures() : {};
    for (const [key, pic] of Object.entries(pictures)) {
        const marker = `${theme.id}/${key}`;
        const existing = Object.values((project as any)[pic.collection] || {}).find((a: any) => a?.themeAsset === marker) as { id: string } | undefined;
        if (existing) { pictureIds[key] = existing.id; continue; }
        const id = newId('theme');
        let url = pic.dataUrl;
        if (isElectronAssetStore()) {
            const rel = await writeAssetDataUrl(project.id, pic.collection, id, pic.dataUrl);
            if (rel) url = assetUrl(project.id, rel);
        }
        actions.push({ type: 'ADD_ASSET', payload: { assetType: pic.collection, asset: { id, name: pic.name, path: `Themes/${theme.name}`, imageUrl: url, themeAsset: marker } } });
        pictureIds[key] = id;
    }
    const fonts = theme.loadFonts ? await theme.loadFonts() : [];
    const missing = fonts.filter(f => !Object.values(project.fonts || {}).some(pf => pf.fontFamily === f.family));
    if (missing.length) {
        const added = Object.fromEntries(missing.map(f => { const id = newId('font'); return [id, { id, name: f.name, fontFamily: f.family, fontUrl: f.dataUrl, fileName: f.fileName }]; }));
        actions.push({ type: 'UPDATE_PROJECT', payload: { fonts: { ...(project.fonts || {}), ...added } } });
    }
    return { actions, pictureIds };
}

export async function themeTransactionActions(project: VNProject, theme: UITheme, scope: ThemeScope): Promise<any[]> {
    const { actions, pictureIds } = await prepareThemeFiles(project, theme);
    const look = buildLook(theme, pictureIds);
    return [...actions, ...themeApplyActions(project, look, scope, theme.id)];
}
