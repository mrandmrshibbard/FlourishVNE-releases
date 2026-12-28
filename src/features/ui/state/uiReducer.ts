import { dialogueTranslationCopy } from '../../dialogue-actions/copying';
import { duplicateScreenContent, duplicateControlVisuals } from '../../../utils/duplicateContent';
import { VNID } from '../../../types';
import { VNProject } from '../../../types/project';
import { VNFontSettings, VNProjectUI, VNUIScreen, VNUIElement, UIElementType, UIButtonElement } from '../types';
import { VNTextboxTheme } from '../../character/types';
import { VNCustomTransition } from '../../scene/types';
import { GoToScreenAction, UIActionType } from '../../../types/shared';
import { createDefaultUIScreens } from '../../../constants';

const generateId = () => Math.random().toString(36).substring(2, 9);

export type UIAction =
    | { type: 'UPDATE_UI'; payload: Partial<VNProjectUI> }
    | { type: 'UPDATE_UI_CONFIG'; payload: { key: keyof VNProjectUI, value: string | null } }
    | { type: 'UPDATE_UI_FONT_CONFIG'; payload: {
          target: 'dialogueNameFont' | 'dialogueTextFont' | 'choiceTextFont';
          property: keyof VNFontSettings;
          value: string | number | boolean;
      } }
    | { type: 'ADD_UI_SCREEN', payload: { name: string; id?: VNID } }
    | { type: 'UPDATE_UI_SCREEN', payload: { screenId: VNID, updates: Partial<VNUIScreen> } }
    | { type: 'DELETE_UI_SCREEN', payload: { screenId: VNID } }
    | { type: 'DUPLICATE_UI_SCREEN', payload: { screenId: VNID; copyOpenHotkey?:boolean } }
    | { type: 'ADD_UI_ELEMENT', payload: { screenId: VNID, element: VNUIElement } }
    | { type: 'REORDER_UI_ELEMENT', payload: { screenId: VNID, elementId: VNID, direction: -1 | 1 } }
    | { type: 'REORDER_UI_ELEMENTS', payload: { screenId: VNID, elementIds: VNID[] } }
    | { type: 'UPDATE_UI_ELEMENT', payload: { screenId: VNID, elementId: VNID, updates: Partial<VNUIElement> } }
    | { type: 'DELETE_UI_ELEMENT', payload: { screenId: VNID, elementId: VNID } }
    | { type: 'RESTORE_DEFAULT_UI_SCREENS' }
    | { type: 'ADD_TEXTBOX_THEME', payload: { id?: VNID; name: string } }
    | { type: 'UPDATE_TEXTBOX_THEME', payload: { themeId: VNID; updates: Partial<VNTextboxTheme> } }
    | { type: 'DELETE_TEXTBOX_THEME', payload: { themeId: VNID } }
    | { type: 'ADD_CUSTOM_TRANSITION', payload: { id?: VNID; name: string } }
    | { type: 'UPDATE_CUSTOM_TRANSITION', payload: { transitionId: VNID; updates: Partial<VNCustomTransition> } }
    | { type: 'DELETE_CUSTOM_TRANSITION', payload: { transitionId: VNID } };


export const uiReducer = (state: VNProject, action: UIAction): VNProject => {
  switch (action.type) {
    case 'UPDATE_UI': {
        return {
            ...state,
            ui: {
                ...state.ui,
                ...action.payload,
            }
        };
    }
    
    case 'UPDATE_UI_CONFIG': {
        const { key, value } = action.payload;
        return {
            ...state,
            ui: {
                ...state.ui,
                [key]: value,
            }
        };
    }
    
    case 'UPDATE_UI_FONT_CONFIG': {
        const { target, property, value } = action.payload;
        return {
            ...state,
            ui: {
                ...state.ui,
                [target]: {
                    ...state.ui[target],
                    [property]: value,
                }
            }
        };
    }

    case 'RESTORE_DEFAULT_UI_SCREENS': {
        const { screens: defaultScreens, specialIds } = createDefaultUIScreens();
        return {
            ...state,
            uiScreens: {
                ...state.uiScreens,
                ...defaultScreens,
            },
            ui: {
                ...state.ui,
                titleScreenId: specialIds.titleScreenId,
                settingsScreenId: specialIds.settingsScreenId,
                saveScreenId: specialIds.saveScreenId,
                loadScreenId: specialIds.loadScreenId,
                pauseScreenId: specialIds.pauseScreenId,
            },
        };
    }

    case 'ADD_TEXTBOX_THEME': {
        const id = action.payload.id || `tbtheme-${generateId()}`;
        const theme: VNTextboxTheme = { id, name: action.payload.name };
        return { ...state, textboxThemes: { ...(state.textboxThemes || {}), [id]: theme } };
    }

    case 'UPDATE_TEXTBOX_THEME': {
        const { themeId, updates } = action.payload;
        const existing = state.textboxThemes?.[themeId];
        if (!existing) return state;
        return { ...state, textboxThemes: { ...state.textboxThemes, [themeId]: { ...existing, ...updates, id: themeId } } };
    }

    case 'DELETE_TEXTBOX_THEME': {
        if (!state.textboxThemes?.[action.payload.themeId]) return state;
        const next = { ...state.textboxThemes };
        delete next[action.payload.themeId];
        return { ...state, textboxThemes: next };
    }

    case 'ADD_CUSTOM_TRANSITION': {
        const id = action.payload.id || `ctrans-${generateId()}`;
        const transition: VNCustomTransition = { id, name: action.payload.name, close: {}, open: {} };
        return { ...state, customTransitions: { ...(state.customTransitions || {}), [id]: transition } };
    }

    case 'UPDATE_CUSTOM_TRANSITION': {
        const { transitionId, updates } = action.payload;
        const existing = state.customTransitions?.[transitionId];
        if (!existing) return state;
        return { ...state, customTransitions: { ...state.customTransitions, [transitionId]: { ...existing, ...updates, id: transitionId } } };
    }

    case 'DELETE_CUSTOM_TRANSITION': {
        if (!state.customTransitions?.[action.payload.transitionId]) return state;
        const next = { ...state.customTransitions };
        delete next[action.payload.transitionId];
        return { ...state, customTransitions: next };
    }

    case 'ADD_UI_SCREEN': {
        const { name, id } = action.payload;
        const newId = id || `screen-${generateId()}`;
        const newScreen: VNUIScreen = {
            id: newId,
            name,
            background: { type: 'color', value: '#0f172a' },
            music: { audioId: null, policy: 'continue', volume: 0.8 },
            ambientNoise: { audioId: null, policy: 'continue', volume: 0.8 },
            elements: {},
            effects: [],
        };
        return { ...state, uiScreens: { ...state.uiScreens, [newId]: newScreen }};
    }

    case 'UPDATE_UI_SCREEN': {
        const { screenId, updates } = action.payload;
        const screen = state.uiScreens[screenId];
        if (!screen) return state;
        return { ...state, uiScreens: { ...state.uiScreens, [screenId]: { ...screen, ...updates } } };
    }

    case 'DELETE_UI_SCREEN': {
      const {screenId}=action.payload;
      if(!state.uiScreens[screenId])return state;
      const uiScreens={...state.uiScreens};delete uiScreens[screenId];
      return {...state,uiScreens};
    }

    case 'DUPLICATE_UI_SCREEN': {
        const { screenId } = action.payload;
        console.log('[DUPLICATE_UI_SCREEN] Duplicating screen:', screenId);
        const originalScreen = state.uiScreens[screenId];
        if (!originalScreen) {
            console.error('[DUPLICATE_UI_SCREEN] Screen not found:', screenId);
            return state;
        }

        const newScreenId = `screen-${generateId()}`;
        const visualCopy = duplicateControlVisuals(state.controlVisuals, { screens: new Map([[originalScreen.id, newScreenId]]) }, duplicateScreenContent(originalScreen, newScreenId, () => `elem-${generateId()}`), () => `visual-${generateId()}`);
        const newScreen = visualCopy.content;
        if(action.payload.copyOpenHotkey===false)delete newScreen.openHotkey;

        console.log('[DUPLICATE_UI_SCREEN] Created new screen:', newScreenId, 'with name:', newScreen.name);
        
        return {
            ...state,
            ...dialogueTranslationCopy(state, originalScreen, newScreen),
            uiScreens: {
                ...state.uiScreens,
                [newScreenId]: newScreen,
            },
            ...(visualCopy.visuals ? { controlVisuals: { ...state.controlVisuals, ...visualCopy.visuals } } : {})
        };
    }

    case 'ADD_UI_ELEMENT': {
        const { screenId, element } = action.payload;
        const screen = state.uiScreens[screenId];
        if (!screen) return state;
        const newElements = { ...screen.elements, [element.id]: element };
        return { ...state, uiScreens: { ...state.uiScreens, [screenId]: { ...screen, elements: newElements } } };
    }

    case 'REORDER_UI_ELEMENT': {
        const { screenId, elementId, direction } = action.payload;
        const screen = state.uiScreens[screenId];
        if (!screen?.elements[elementId]) return state;
        const ids = Object.keys(screen.elements) as VNID[];
        const i = ids.indexOf(elementId);
        const j = i + direction;
        if (i < 0 || j < 0 || j >= ids.length) return state;
        [ids[i], ids[j]] = [ids[j], ids[i]];
        const elements: Record<VNID, VNUIElement> = {};
        for (const id of ids) elements[id] = screen.elements[id];
        return { ...state, uiScreens: { ...state.uiScreens, [screenId]: { ...screen, elements } } };
    }

    case 'REORDER_UI_ELEMENTS': {
        const { screenId, elementIds } = action.payload;
        const screen = state.uiScreens[screenId];
        if (!screen) return state;
        const current = Object.keys(screen.elements);
        if (elementIds.length !== current.length || elementIds.some(id => !screen.elements[id])) return state;
        const elements: Record<VNID, VNUIElement> = {};
        for (const id of elementIds) elements[id] = screen.elements[id];
        return { ...state, uiScreens: { ...state.uiScreens, [screenId]: { ...screen, elements } } };
    }

    case 'UPDATE_UI_ELEMENT': {
        const { screenId, elementId, updates } = action.payload;
        const screen = state.uiScreens[screenId];
        const element = screen?.elements[elementId];
        if (!element) return state;
        const newElement = { ...element, ...updates } as VNUIElement;
        const newElements = { ...screen.elements, [elementId]: newElement };
        return { ...state, uiScreens: { ...state.uiScreens, [screenId]: { ...screen, elements: newElements } } };
    }

    case 'DELETE_UI_ELEMENT': {
        const { screenId, elementId } = action.payload;
        const screen = state.uiScreens[screenId];
        if (!screen) return state;
        const { [elementId]: _, ...remainingElements } = screen.elements;
        return { ...state, uiScreens: { ...state.uiScreens, [screenId]: { ...screen, elements: remainingElements } } };
    }
    
    default:
      return state;
  }
};
