
import { VNID } from '../types';
import {
    VNUIScreen,
    VNUIElement,
    VNHotSpot,
    VNHotZoneElement,
    UIElementType,
    UIButtonElement,
    UITextElement,
    UIImageElement,
    UITextInputElement,
    UIdraggableImageElementElement,
    UIHotSpotElement,
} from '../features/ui/types';

export function withInteractiveImageOverride(element: VNUIElement, imageId?: VNID): VNUIElement {
    if (!imageId) return element;
    if (element.type === UIElementType.Image) return {
        ...element,
        image: {...element.image, type: 'image', id: imageId},
        background: {...element.background, type: 'image', assetId: imageId},
    } as VNUIElement;
    if (element.type === UIElementType.Button) return {
        ...element, image: {...element.image, type: 'image', id: imageId},
    } as VNUIElement;
    return element;
}

export function isHotSpotElement(el: VNUIElement): el is UIHotSpotElement {
    return el.type === UIElementType.HotSpot;
}

export function isInteractiveElement(el: VNUIElement): boolean {
    if (el.type === UIElementType.HotSpot || el.type === UIElementType.draggableImageElement) return true;
    const anyEl = el as any;
    if (anyEl.interactive === true) return true;
    if (anyEl.draggable === true) return true;
    return false;
}

function hotSpotElementToLegacyInner(el: UIHotSpotElement): VNHotSpot {
    return {
        id: el.id, name: el.name, shape: el.shape, trigger: el.trigger || 'click',
        ...(el.arrival ? {arrival:el.arrival} : {}),
        x: el.x, y: el.y, width: el.width, height: el.height,
        acceptedElementIds: el.acceptedElementIds,
        acceptTag: el.acceptTag,
        actions: el.actions || [],
        conditions: el.conditions,
        highlightColor: el.highlightColor,
        visible: el.visible,
        visibleOpacity: el.visibleOpacity,
        hoverCursor: (el as any).hoverCursor,
        hoverCursorImage: (el as any).hoverCursorImage,
    };
}

function elementToLegacyHotZoneElementInner(el: VNUIElement, items?: Record<VNID, { icon?: { type: string; id: VNID } | null; dragTag?: string; countVariableId?: VNID } | undefined>): VNHotZoneElement | null {
    const anyEl = el as any;
    switch (el.type) {
        case UIElementType.Item: {
            const item = anyEl.itemId ? items?.[anyEl.itemId] : undefined;
            const iconIsVideo = item?.icon?.type === 'video';
            return {
                id: el.id, name: el.name,
                elementType: iconIsVideo ? 'video' : 'image',
                imageId: (!iconIsVideo ? (item?.icon?.id ?? '') : '') as VNID,
                videoId: iconIsVideo ? item?.icon?.id : undefined,
                x: el.x, y: el.y, width: el.width, height: el.height,
                draggable: anyEl.draggable, snapBack: anyEl.snapBack ?? true,
                snapToHotSpot: anyEl.snapToHotSpot, hideOnDrop: anyEl.hideOnDrop,
                dragTag: anyEl.dragTag || item?.dragTag,
                boundItemId: anyEl.itemId ?? anyEl.boundItemId,
                conditions: anyEl.onlyWhileOwned && item?.countVariableId
                    ? [...(el.conditions || []), { variableId: item.countVariableId, operator: '>=' as const, value: 1 }]
                    : el.conditions,
                actions: anyEl.actions,
                useGlobalClickFeedback:anyEl.useGlobalClickFeedback, alsoPlayGlobalSound:anyEl.alsoPlayGlobalSound, clickSoundId: anyEl.clickSoundId, hoverSoundId: anyEl.hoverSoundId,
                hoverCursor: anyEl.hoverCursor, hoverCursorImage: anyEl.hoverCursorImage,
            };
        }
        case UIElementType.draggableImageElement: {
            const m = el as UIdraggableImageElementElement;
            return {
                id: m.id, name: m.name, elementType: 'draggableImageElement',
                imageId: (m.image?.id ?? '') as VNID,
                hoverImageId: m.hoverImage?.id,
                selectedImageId: (m as any).selectedImage?.id,
                draggableImageElementRegions: m.draggableImageElementRegions,
                x: m.x, y: m.y, width: m.width, height: m.height,
                draggable: anyEl.draggable, snapBack: anyEl.snapBack,
                snapToHotSpot: anyEl.snapToHotSpot, hideOnDrop: anyEl.hideOnDrop,
                dragTag: anyEl.dragTag, boundItemId: anyEl.boundItemId,
                conditions: m.conditions, actions: anyEl.actions,
                useGlobalClickFeedback:anyEl.useGlobalClickFeedback, alsoPlayGlobalSound:anyEl.alsoPlayGlobalSound, clickSoundId: anyEl.clickSoundId, hoverSoundId: anyEl.hoverSoundId,
                hoverCursor: anyEl.hoverCursor, hoverCursorImage: anyEl.hoverCursorImage,
            };
        }
        case UIElementType.Image: {
            const img = el as UIImageElement;
            const bg = img.background;
            const isVideo = bg?.type === 'video';
            const isImage = bg?.type === 'image';
            const assetId = (bg && (bg.type === 'image' || bg.type === 'video') ? bg.assetId : null) ?? img.image?.id ?? null;
            return {
                id: img.id, name: img.name,
                elementType: isVideo ? 'video' : 'image',
                imageId: (isImage ? assetId : '') as VNID,
                videoId: isVideo ? (assetId ?? undefined) as VNID | undefined : undefined,
                videoLoop: anyEl.videoLoop, videoMuted: anyEl.videoMuted,
                objectFit: img.objectFit,
                x: img.x, y: img.y, width: img.width, height: img.height,
                draggable: anyEl.draggable, snapBack: anyEl.snapBack,
                snapToHotSpot: anyEl.snapToHotSpot, hideOnDrop: anyEl.hideOnDrop,
                dragTag: anyEl.dragTag, boundItemId: anyEl.boundItemId,
                conditions: img.conditions, actions: anyEl.actions,
                useGlobalClickFeedback:anyEl.useGlobalClickFeedback, alsoPlayGlobalSound:anyEl.alsoPlayGlobalSound, clickSoundId: anyEl.clickSoundId, hoverSoundId: anyEl.hoverSoundId,
                hoverCursor: anyEl.hoverCursor, hoverCursorImage: anyEl.hoverCursorImage,
            };
        }
        case UIElementType.Text: {
            const t = el as UITextElement;
            return {
                id: t.id, name: t.name, elementType: 'text',
                imageId: '' as VNID, text: t.text, font: t.font,
                x: t.x, y: t.y, width: t.width, height: t.height,
                draggable: anyEl.draggable, snapBack: anyEl.snapBack,
                snapToHotSpot: anyEl.snapToHotSpot, hideOnDrop: anyEl.hideOnDrop,
                dragTag: anyEl.dragTag, boundItemId: anyEl.boundItemId,
                conditions: t.conditions, actions: anyEl.actions,
                useGlobalClickFeedback:anyEl.useGlobalClickFeedback, alsoPlayGlobalSound:anyEl.alsoPlayGlobalSound, clickSoundId: anyEl.clickSoundId, hoverSoundId: anyEl.hoverSoundId,
                hoverCursor: anyEl.hoverCursor, hoverCursorImage: anyEl.hoverCursorImage,
            };
        }
        case UIElementType.Button: {
            const b = el as UIButtonElement;
            return {
                id: b.id, name: b.name, elementType: 'button',
                imageId: (b.image?.id ?? '') as VNID, text: b.text, font: b.font,
                backgroundColor: b.backgroundColor,
                x: b.x, y: b.y, width: b.width, height: b.height,
                draggable: anyEl.draggable, snapBack: anyEl.snapBack,
                snapToHotSpot: anyEl.snapToHotSpot, hideOnDrop: anyEl.hideOnDrop,
                dragTag: anyEl.dragTag, boundItemId: anyEl.boundItemId,
                conditions: b.conditions,
                actions: b.actions ?? anyEl.actions,
                hoverCursor: anyEl.hoverCursor, hoverCursorImage: anyEl.hoverCursorImage,
                useGlobalClickFeedback:b.useGlobalClickFeedback, alsoPlayGlobalSound:b.alsoPlayGlobalSound, clickSoundId: b.clickSoundId ?? null,
                hoverSoundId: b.hoverSoundId ?? null,
            };
        }
        case UIElementType.TextInput: {
            const ti = el as UITextInputElement;
            return {
                id: ti.id, name: ti.name, elementType: 'textInput',
                imageId: '' as VNID,
                placeholder: ti.placeholder, variableId: ti.variableId,
                font: ti.font,
                backgroundColor: ti.backgroundColor,
                borderColor: ti.borderColor,
                maxLength: ti.maxLength,
                x: ti.x, y: ti.y, width: ti.width, height: ti.height,
                draggable: anyEl.draggable, snapBack: anyEl.snapBack,
                snapToHotSpot: anyEl.snapToHotSpot, hideOnDrop: anyEl.hideOnDrop,
                dragTag: anyEl.dragTag, boundItemId: anyEl.boundItemId,
                conditions: ti.conditions, actions: anyEl.actions,
                useGlobalClickFeedback:anyEl.useGlobalClickFeedback, alsoPlayGlobalSound:anyEl.alsoPlayGlobalSound, clickSoundId: anyEl.clickSoundId, hoverSoundId: anyEl.hoverSoundId,
                hoverCursor: anyEl.hoverCursor, hoverCursorImage: anyEl.hoverCursorImage,
            };
        }
        default:
            return null;
    }
}


const CARRIED_THROUGH = ['rotation', 'flipX', 'flipY', 'layer', 'points'] as const;

const withSharedElementProps = <T,>(converted: T, source: any): T => {
    if (!converted) return converted;
    const extra: Record<string, unknown> = {};
    for (const key of CARRIED_THROUGH) {
        if (source?.[key] !== undefined) extra[key] = source[key];
    }
    return Object.keys(extra).length ? { ...converted, ...extra } as T : converted;
};

function hotSpotElementToLegacy(el: UIHotSpotElement): VNHotSpot {
    return withSharedElementProps(hotSpotElementToLegacyInner(el), el);
}

function elementToLegacyHotZoneElement(
    el: VNUIElement,
    items?: Record<VNID, { icon?: { type: string; id: VNID } | null; dragTag?: string; countVariableId?: VNID } | undefined>,
): VNHotZoneElement | null {
    return withSharedElementProps(elementToLegacyHotZoneElementInner(el, items), el);
}

export function deriveHotSpotsFromScreen(screen: VNUIScreen): Record<VNID, VNHotSpot> {
    const out: Record<VNID, VNHotSpot> = {};
    for (const el of Object.values(screen.elements || {}) as VNUIElement[]) {
        if (isHotSpotElement(el)) {
            out[el.id] = hotSpotElementToLegacy(el);
        }
    }
    return out;
}

export function deriveInteractiveElementsFromScreen(screen: VNUIScreen, items?: Record<VNID, { icon?: { type: string; id: VNID } | null; dragTag?: string } | undefined>, authored = false): Record<VNID, VNHotZoneElement> {
    const out: Record<VNID, VNHotZoneElement> = {};
    for (const el of Object.values(screen.elements || {}) as VNUIElement[]) {
        if (el.type === UIElementType.HotSpot) continue;
        if (el.type === UIElementType.draggableImageElement || (el as any).draggable === true || (authored && isInteractiveElement(el))) {
            const legacy = elementToLegacyHotZoneElement(el, items);
            if (legacy) out[el.id] = authored && el.type !== UIElementType.draggableImageElement ? {
                ...legacy, x: el.x - el.width * (el.anchorX ?? 0), y: el.y - el.height * (el.anchorY ?? 0),
            } : legacy;
        }
    }
    return out;
}
