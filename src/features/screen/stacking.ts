
export const DEFAULT_BACKGROUND_LAYER = -1000;
export const STAGE_BACKDROP_LAYER = DEFAULT_BACKGROUND_LAYER - 1;
export const LEGACY_INTERACTIVE_Z = 10;


export const sceneOverlayZ = (layer?: number | null): number => 1 + (layer ?? 0) * 100;

export const sceneOverlayZOr = (layer: number | null | undefined, unsetZ: number): number =>
    layer != null ? 1 + layer * 100 : unsetZ;

export const sceneCharacterZ = (layer?: number | null): number => 5 + (layer ?? 0) * 100;


export const screenElementZ = (layer?: number | null): number => layer ?? 0;

export const hotSpotZ = (layer?: number | null): number | undefined =>
    layer != null ? layer : undefined;

export const interactiveElementZ = (layer?: number | null): number =>
    layer != null ? layer : LEGACY_INTERACTIVE_Z;

export const screenBackgroundZ = (layer?: number | null): number =>
    layer ?? DEFAULT_BACKGROUND_LAYER;


export function effectiveScreenZ(el: { type?: string; layer?: number | null }): number {
    if (el?.type === 'HotSpot') return el.layer != null ? el.layer : 0;
    if (el?.type === 'draggableImageElement') return interactiveElementZ(el.layer);
    return screenElementZ(el.layer);
}

export function screenLayerSiblings(
    uiScreens: Record<string, { elements?: Record<string, unknown>; backgroundLayer?: number; additionalBackgrounds?: Array<{ layer?: number }> } | undefined>,
    elementId: string,
): number[] | undefined {
    const screen = Object.values(uiScreens).find(s => !!(s?.elements || {})[elementId]);
    if (!screen) return undefined;
    return (Object.values(screen.elements || {}) as Array<{ id: string; type?: string; layer?: number | null }>)
        .filter(e => e.id !== elementId)
        .map(effectiveScreenZ)
        .concat(screenBackgroundZ(screen.backgroundLayer), (screen.additionalBackgrounds || []).map(b => screenBackgroundZ(b.layer)));
}

type LayeredBackground = { type?: string; value?: string; assetId?: string | null; opacity?: number };
const backgroundHides = (background?: LayeredBackground): boolean => {
    if (!background || (background.opacity ?? 1) < 1) return false;
    if (background.type !== 'color') return !!background.assetId;
    return !!background.value && !/^(transparent|#[\da-f]{3}[\da-e]|#[\da-f]{6}(?!ff)[\da-f]{2}|(rgb|hsl)a\(.*,\s*0?(\.\d+)?\s*\))$/i.test(background.value.trim());
};

export function screenLayerLimits(
    uiScreens: Record<string, { elements?: Record<string, unknown>; background?: unknown; backgroundLayer?: number; additionalBackgrounds?: Array<{ layer?: number }> } | undefined>,
    elementId: string,
): { siblings?: number[]; backAbove?: number; backgroundHides?: boolean } {
    const screen = Object.values(uiScreens).find(s => !!(s?.elements || {})[elementId]);
    if (!screen) return {};
    return {
        siblings: screenLayerSiblings(uiScreens, elementId),
        backAbove: screenBackgroundZ(screen.backgroundLayer),
        backgroundHides: backgroundHides(screen.background as LayeredBackground | undefined),
    };
}
