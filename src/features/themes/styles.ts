import type { VNUIElement, VNStyleKind, VNUIStyles, VNFontSettings } from '../ui/types';
import { UIElementType } from '../ui/types';


export const STYLE_KINDS: VNStyleKind[] = ['button', 'panel', 'heading', 'label', 'slider', 'toggle', 'saveSlot'];

export const STYLE_KIND_TYPE: Record<VNStyleKind, UIElementType> = {
    button: UIElementType.Button,
    panel: UIElementType.Image,
    heading: UIElementType.Text,
    label: UIElementType.Text,
    slider: UIElementType.SettingsSlider,
    toggle: UIElementType.SettingsToggle,
    saveSlot: UIElementType.SaveSlotGrid,
};

export const STYLE_KIND_KEYS: Record<VNStyleKind, string[]> = {
    button: ['font', 'backgroundColor', 'hoverBackgroundColor', 'hoverTextColor', 'pressedBackgroundColor', 'borderRadius', 'paddingX', 'frame', 'image', 'hoverImage', 'hoverSoundId', 'clickSoundId'],
    panel: ['background', 'frame', 'opacity'],
    heading: ['font', 'firstLetter'],
    label: ['font'],
    slider: ['thumbColor', 'trackColor', 'fillColor', 'thumbImage', 'trackImage', 'trackHeight', 'thumbSize'],
    toggle: ['font', 'checkboxColor', 'checkedImage', 'uncheckedImage', 'size'],
    saveSlot: ['font', 'slotBackgroundColor', 'slotBorderColor', 'slotHoverBorderColor', 'slotHoverImage', 'slotHeaderColor', 'slotTextColor', 'emptySlotTextColor', 'emptySlotFont', 'pageIndicatorFont', 'navButtonFont'],
};

const STYLE_FONT_KEYS: (keyof VNFontSettings)[] = ['family', 'color', 'weight', 'italic', 'letterSpacing', 'textShadow', 'textGradient', 'textBorder'];
const FONT_FIELDS = new Set(['font', 'emptySlotFont', 'pageIndicatorFont', 'navButtonFont']);
export const STYLE_FONT_EFFECTS = ['textShadow', 'textGradient', 'textBorder'] as const;

export const HEADING_MIN_SIZE = 40;

export function styleKindFor(el: VNUIElement): VNStyleKind | null {
    const a = el as unknown as Record<string, any>;
    if (el.styleRef) return el.styleRef;
    switch (el.type) {
        case UIElementType.Button: return 'button';
        case UIElementType.Text: return (a.font?.size ?? 0) >= HEADING_MIN_SIZE ? 'heading' : 'label';
        case UIElementType.SettingsSlider: return 'slider';
        case UIElementType.SettingsToggle: return 'toggle';
        case UIElementType.SaveSlotGrid: return 'saveSlot';
        case UIElementType.Image:
            if (a.background?.type !== 'color' || !a.frame) return null;
            return el.width >= 95 && el.height >= 95 ? null : 'panel';
        default: return null;
    }
}

const clone = <T,>(v: T): T => (v === undefined ? v : JSON.parse(JSON.stringify(v)));

export function styleValuesFrom(el: VNUIElement, kind: VNStyleKind): Record<string, unknown> {
    const src = el as unknown as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const key of STYLE_KIND_KEYS[kind]) {
        if (src[key] === undefined) continue;
        if (FONT_FIELDS.has(key)) {
            const f = src[key] as Record<string, unknown>;
            out[key] = Object.fromEntries(STYLE_FONT_KEYS.filter(k => f[k] !== undefined).map(k => [k, clone(f[k])]));
        } else out[key] = clone(src[key]);
    }
    return out;
}

export function styleUpdatesForElement(el: VNUIElement, kind: VNStyleKind, values: Record<string, unknown> | undefined): Record<string, unknown> {
    if (!values || el.type !== STYLE_KIND_TYPE[kind]) return {};
    const own = el as unknown as Record<string, any>;
    const skip = new Set(el.styleOverrides || []);
    const out: Record<string, unknown> = {};
    for (const key of STYLE_KIND_KEYS[kind]) {
        if (skip.has(key) || !(key in values)) continue;
        const v = values[key];
        if (FONT_FIELDS.has(key) && v && typeof v === 'object') {
            const base = { ...(own[key] && typeof own[key] === 'object' ? own[key] : {}) };
            for (const k of STYLE_FONT_EFFECTS) if ((v as any)[k] == null) delete base[k];
            out[key] = { ...base, ...Object.fromEntries(STYLE_FONT_KEYS.filter(k => (v as any)[k] != null).map(k => [k, clone((v as any)[k])])) };
        } else if (key === 'background') {
            if ((v as any)?.type === 'color' && own.background?.type === 'color') out[key] = clone(v);
        } else out[key] = clone(v);
    }
    for (const k of Object.keys(out)) if (JSON.stringify(out[k] ?? null) === JSON.stringify(own[k] ?? null)) delete out[k];
    return out;
}

type ScreenLike = { elements?: Record<string, VNUIElement> };
type ProjectLike = { uiScreens?: Record<string, ScreenLike>; uiStyles?: VNUIStyles };

export function propagateStyleActions(project: ProjectLike, kind: VNStyleKind, values: Record<string, unknown>): any[] {
    const actions: any[] = [];
    for (const [screenId, screen] of Object.entries(project.uiScreens || {})) {
        for (const el of Object.values(screen.elements || {})) {
            if (el.styleRef !== kind) continue;
            const updates = styleUpdatesForElement(el, kind, values);
            if (Object.keys(updates).length) actions.push({ type: 'UPDATE_UI_ELEMENT', payload: { screenId, elementId: el.id, updates } });
        }
    }
    return actions;
}

export function setStyleActions(project: ProjectLike, kind: VNStyleKind, values: Record<string, unknown>): any[] {
    return [
        { type: 'UPDATE_PROJECT', payload: { uiStyles: { ...(project.uiStyles || {}), [kind]: values } } },
        ...propagateStyleActions(project, kind, values),
    ];
}

export function styleUsage(project: ProjectLike): Partial<Record<VNStyleKind, number>> {
    const out: Partial<Record<VNStyleKind, number>> = {};
    for (const screen of Object.values(project.uiScreens || {}))
        for (const el of Object.values(screen.elements || {})) if (el.styleRef) out[el.styleRef] = (out[el.styleRef] || 0) + 1;
    return out;
}

export function overridesFromEdit(el: VNUIElement, updates: Record<string, unknown>): string[] | null {
    if (!el.styleRef) return null;
    const covered = STYLE_KIND_KEYS[el.styleRef].filter(k => k in updates);
    if (!covered.length) return null;
    const next = Array.from(new Set([...(el.styleOverrides || []), ...covered]));
    return next.length === (el.styleOverrides || []).length ? null : next;
}

export function effectiveStyles(project: { ui?: any; uiScreens?: Record<string, ScreenLike>; uiStyles?: VNUIStyles }): { values: Partial<Record<VNStyleKind, Record<string, unknown>>>; borrowed: Set<VNStyleKind> } {
    const values: Partial<Record<VNStyleKind, Record<string, unknown>>> = { ...(project.uiStyles || {}) };
    const borrowed = new Set<VNStyleKind>();
    const ui = project.ui || {};
    const starter = [ui.settingsScreenId, ui.titleScreenId, ui.pauseScreenId, ui.saveScreenId, ui.loadScreenId].filter(Boolean) as string[];
    const order = [...starter, ...Object.keys(project.uiScreens || {}).filter(id => !starter.includes(id))];
    for (const kind of STYLE_KINDS) {
        if (values[kind]) continue;
        for (const id of order) {
            const el = Object.values(project.uiScreens?.[id]?.elements || {}).find(e => styleKindFor(e) === kind);
            if (!el) continue;
            const look = styleValuesFrom(el, kind);
            if (Object.keys(look).length) { values[kind] = look; borrowed.add(kind); }
            break;
        }
    }
    return { values, borrowed };
}
