import { VNProject } from '../types/project';
import { UIElementType, UISettingsToggleElement } from '../features/ui/types';
import { createUIElement } from './uiElementFactory';

export const ASSIST_SETTINGS = ['easyMiniGames', 'skipMiniGames'] as const;
export type AssistSetting = typeof ASSIST_SETTINGS[number];

export function settingsScreen(project: VNProject) {
    const id = (project.ui as any)?.settingsScreenId as string | null | undefined;
    return id ? (project.uiScreens || {})[id] || null : null;
}

export function missingAssistToggles(project: VNProject): AssistSetting[] | null {
    const screen = settingsScreen(project);
    if (!screen) return null;
    const have = new Set(Object.values(screen.elements || {})
        .filter((e: any) => e?.type === UIElementType.SettingsToggle && !e.variableId)
        .map((e: any) => e.setting));
    return ASSIST_SETTINGS.filter(s => !have.has(s));
}

export function settingsScreenWithAssistToggles(project: VNProject, labels: Record<AssistSetting, string>) {
    const screen = settingsScreen(project);
    const missing = missingAssistToggles(project);
    if (!screen || !missing || !missing.length) return null;
    const toggles = Object.values(screen.elements || {}).filter((e: any) => e?.type === UIElementType.SettingsToggle) as UISettingsToggleElement[];
    const template = (toggles.find(e => e.setting === 'enableSkip' && !e.variableId) || toggles[0]
        || createUIElement(UIElementType.SettingsToggle, project)) as UISettingsToggleElement;
    const { variableId, checkedValue, uncheckedValue, actions, groupId, ...look } = template as any;
    void variableId; void checkedValue; void uncheckedValue; void actions; void groupId;
    const height = typeof template.height === 'number' ? template.height : 5;
    let y = toggles.length ? Math.max(...toggles.map(e => (e.y ?? 0) + (typeof e.height === 'number' ? e.height : 5))) + 1 : (template.y ?? 70);
    const elements = { ...screen.elements };
    for (const setting of missing) {
        const id = `elem-${Math.random().toString(36).substring(2, 9)}`;
        elements[id] = { ...look, id, name: labels[setting], setting, text: labels[setting], y } as any;
        y += height + 1;
    }
    return { ...screen, elements };
}
