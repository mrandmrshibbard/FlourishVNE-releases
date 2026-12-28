import { VNUIScreen, VNScreenCategory } from '../features/ui/types';
import { VNProject } from '../types/project';

export const SCREEN_CATEGORY_ORDER: VNScreenCategory[] = ['menu', 'hud', 'overlay', 'system', 'screen'];

export const SCREEN_CATEGORY_COLORS: Record<VNScreenCategory, string> = {
    menu: '#66b3ff',
    hud: '#f59e0b',
    overlay: '#a78bfa',
    system: '#34d399',
    screen: '#94a3b8',
};

export const SCREEN_CATEGORY_LABEL_KEY: Record<VNScreenCategory, string> = {
    menu: 'screenCategory.menu',
    hud: 'screenCategory.hud',
    overlay: 'screenCategory.overlay',
    system: 'screenCategory.system',
    screen: 'screenCategory.screen',
};

export function getScreenCategory(screen: VNUIScreen, project: VNProject): VNScreenCategory {
    if (screen.category) return screen.category;
    const ui = project.ui;
    if (ui) {
        if (screen.id === ui.gameHudScreenId) return 'hud';
        if ([ui.titleScreenId, ui.pauseScreenId, ui.saveScreenId, ui.loadScreenId, ui.settingsScreenId].includes(screen.id)) return 'menu';
    }
    return 'screen';
}

export function getScreenCategoryColor(screen: VNUIScreen, project: VNProject): string {
    return SCREEN_CATEGORY_COLORS[getScreenCategory(screen, project)];
}
