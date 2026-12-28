
import { VNID } from '../types';
import { VNProject } from '../types/project';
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
    UIHotSpotElement,
    UIdraggableImageElementElement,
    VNFontSettings,
} from '../features/ui/types';
import { UIActionType } from '../types/shared';

const DEFAULT_FONT: VNFontSettings = {
    family: 'Inter, system-ui, sans-serif',
    size: 16,
    color: '#ffffff',
    weight: 'normal',
    italic: false,
};

function migrateHotZoneElement(hz: VNHotZoneElement): VNUIElement | null {
    const baseProps = {
        id: hz.id,
        name: hz.name || 'Element',
        x: hz.x,
        y: hz.y,
        width: hz.width,
        height: hz.height,
        anchorX: 0,
        anchorY: 0,
        conditions: hz.conditions,
        interactive: true,
        draggable: hz.draggable,
        snapBack: hz.snapBack,
        snapToHotSpot: hz.snapToHotSpot,
        hideOnDrop: hz.hideOnDrop,
        actions: hz.actions,
        clickSoundId: hz.clickSoundId ?? null,
        hoverSoundId: hz.hoverSoundId ?? null,
    } as const;

    const elType = hz.elementType || 'image';
    switch (elType) {
        case 'image': {
            const out: UIImageElement = {
                ...baseProps,
                type: UIElementType.Image,
                background: hz.imageId
                    ? { type: 'image', assetId: hz.imageId }
                    : { type: 'color', value: '#00000000' },
                image: hz.imageId ? { type: 'image', id: hz.imageId } : null,
                objectFit: 'contain',
            };
            return out;
        }
        case 'video': {
            const out: UIImageElement = {
                ...baseProps,
                type: UIElementType.Image,
                background: hz.videoId
                    ? { type: 'video', assetId: hz.videoId }
                    : { type: 'color', value: '#00000000' },
                image: null,
                objectFit: 'contain',
            };
            return out;
        }
        case 'text': {
            const out: UITextElement = {
                ...baseProps,
                type: UIElementType.Text,
                text: hz.text || hz.name || '',
                font: hz.font || DEFAULT_FONT,
                textAlign: 'center',
                verticalAlign: 'middle',
            };
            return out;
        }
        case 'button': {
            const out: UIButtonElement = {
                ...baseProps,
                type: UIElementType.Button,
                text: hz.text || hz.name || '',
                font: hz.font || DEFAULT_FONT,
                action: (hz.actions && hz.actions[0]) || { type: UIActionType.None },
                actions: hz.actions,
                image: hz.imageId ? { type: 'image', id: hz.imageId } : null,
                hoverImage: null,
                clickSoundId: hz.clickSoundId ?? null,
                hoverSoundId: hz.hoverSoundId ?? null,
                backgroundColor: hz.backgroundColor,
            };
            return out;
        }
        case 'textInput': {
            const out: UITextInputElement = {
                ...baseProps,
                type: UIElementType.TextInput,
                placeholder: hz.placeholder || '',
                variableId: hz.variableId as VNID,
                font: hz.font || DEFAULT_FONT,
                backgroundColor: hz.backgroundColor,
                borderColor: hz.borderColor,
                maxLength: hz.maxLength,
            };
            return out;
        }
        case 'draggableImageElement': {
            const out: UIdraggableImageElementElement = {
                ...baseProps,
                type: UIElementType.draggableImageElement,
                image: hz.imageId ? { type: 'image', id: hz.imageId } : null,
                hoverImage: hz.hoverImageId ? { type: 'image', id: hz.hoverImageId } : null,
                draggableImageElementRegions: hz.draggableImageElementRegions,
            };
            return out;
        }
    }
    return null;
}

function migrateHotSpot(spot: VNHotSpot): UIHotSpotElement {
    return {
        id: spot.id,
        name: spot.name || 'Hot Spot',
        type: UIElementType.HotSpot,
        x: spot.x,
        y: spot.y,
        width: spot.width,
        height: spot.height,
        anchorX: 0,
        anchorY: 0,
        interactive: true,
        shape: spot.shape,
        trigger: spot.trigger || 'click',
        acceptedElementIds: spot.acceptedElementIds,
        actions: spot.actions,
        conditions: spot.conditions,
        highlightColor: spot.highlightColor,
        visible: spot.visible,
    };
}

export function migrateScreenToUnified(screen: VNUIScreen): VNUIScreen {
    if (!screen || typeof screen !== 'object') return screen;
    const legacy = screen as any;

    let result: VNUIScreen = screen;

    const hasLegacyHotZoneElements = legacy.hotZoneElements && Object.keys(legacy.hotZoneElements).length > 0;
    const hasLegacyHotSpots = legacy.hotSpots && Object.keys(legacy.hotSpots).length > 0;
    const stillCarriesLegacyData = legacy.screenType === 'hotzone' || hasLegacyHotZoneElements || hasLegacyHotSpots;

    if (stillCarriesLegacyData) {
        const newElements: Record<VNID, VNUIElement> = { ...(screen.elements || {}) };

        for (const hz of Object.values((legacy.hotZoneElements || {}) as Record<VNID, VNHotZoneElement>)) {
            const migrated = migrateHotZoneElement(hz);
            if (migrated && !newElements[migrated.id]) newElements[migrated.id] = migrated;
        }
        for (const spot of Object.values((legacy.hotSpots || {}) as Record<VNID, VNHotSpot>)) {
            if (!newElements[spot.id]) newElements[spot.id] = migrateHotSpot(spot);
        }

        const { screenType, hotZoneElements, hotSpots, ...rest } = legacy;
        const prevBackup = (rest._legacyHotZone || {}) as VNUIScreen['_legacyHotZone'];
        result = {
            ...rest,
            elements: newElements,
            _legacyHotZone: {
                hotSpots: hotSpots ?? prevBackup?.hotSpots,
                hotZoneElements: hotZoneElements ?? prevBackup?.hotZoneElements,
                screenType: screenType ?? prevBackup?.screenType,
            },
        } as VNUIScreen;
    } else if (legacy.screenType !== undefined) {
        const { screenType, ...rest } = legacy;
        const prevBackup = (rest._legacyHotZone || {}) as VNUIScreen['_legacyHotZone'];
        result = {
            ...rest,
            _legacyHotZone: {
                ...prevBackup,
                screenType: prevBackup?.screenType ?? screenType,
            },
        } as VNUIScreen;
    }

    const backup = result._legacyHotZone;
    if (backup && (backup.hotZoneElements || backup.hotSpots)) {
        const shouldBeInteractive = new Set<string>();
        for (const id of Object.keys(backup.hotZoneElements || {})) shouldBeInteractive.add(id);
        for (const id of Object.keys(backup.hotSpots || {})) shouldBeInteractive.add(id);

        if (shouldBeInteractive.size > 0) {
            let changed = false;
            const recovered: Record<VNID, VNUIElement> = {};
            for (const [id, el] of Object.entries(result.elements || {})) {
                if (shouldBeInteractive.has(id) && !(el as any).interactive) {
                    recovered[id as VNID] = { ...el, interactive: true } as VNUIElement;
                    changed = true;
                } else {
                    recovered[id as VNID] = el as VNUIElement;
                }
            }
            if (changed) {
                result = { ...result, elements: recovered };
            }
        }
    }

    return result;
}

export function migrateProjectToUnifiedScreens(project: VNProject): VNProject {
    if (!project || !project.uiScreens) return project;

    let anyChanged = false;
    const newScreens: Record<VNID, VNUIScreen> = {};
    for (const [id, screen] of Object.entries(project.uiScreens)) {
        const migrated = migrateScreenToUnified(screen as VNUIScreen);
        if (migrated !== screen) anyChanged = true;
        newScreens[id as VNID] = migrated;
    }

    if (!anyChanged) return project;

    return {
        ...project,
        uiScreens: newScreens,
    };
}
