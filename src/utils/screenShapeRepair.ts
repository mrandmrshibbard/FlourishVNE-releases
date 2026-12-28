import { VNProject } from '../types/project';
import { VNUIScreen } from '../features/ui/types';

const DEFAULT_BACKGROUND = { type: 'color' as const, value: '#1a102c' };
const DEFAULT_AUDIO = { audioId: null, policy: 'continue' as const };

const isObject = (v: unknown): v is Record<string, any> => !!v && typeof v === 'object';

export function isScreenIncomplete(screen: any): boolean {
    if (!isObject(screen)) return false;
    if (!isObject(screen.background)) return true;
    if (!isObject(screen.music)) return true;
    if (!isObject(screen.ambientNoise)) return true;
    if (!isObject(screen.elements)) return true;
    return false;
}

function repairScreen(screen: any): VNUIScreen {
    const repaired: any = { ...screen };
    if (!isObject(repaired.background)) repaired.background = { ...DEFAULT_BACKGROUND };
    if (!isObject(repaired.music)) repaired.music = { ...DEFAULT_AUDIO };
    if (!isObject(repaired.ambientNoise)) repaired.ambientNoise = { ...DEFAULT_AUDIO };
    if (!isObject(repaired.elements)) repaired.elements = {};
    return repaired as VNUIScreen;
}

export function repairIncompleteScreens(project: VNProject): VNProject {
    const screens: any = (project as any)?.uiScreens;
    if (!isObject(screens)) return project;

    let changed = false;
    const next: Record<string, VNUIScreen> = {};
    for (const [id, screen] of Object.entries<any>(screens)) {
        if (isScreenIncomplete(screen)) {
            next[id] = repairScreen(screen);
            changed = true;
        } else {
            next[id] = screen;
        }
    }
    return changed ? { ...project, uiScreens: next } : project;
}
