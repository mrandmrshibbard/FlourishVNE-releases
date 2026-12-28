import type { VNID } from '../types';
import type { VNProject } from '../types/project';

export function screenLetsThrough(project: Pick<VNProject, 'uiScreens' | 'ui'>, screenId: VNID | null | undefined): boolean {
    const screen = screenId ? project.uiScreens?.[screenId] : undefined;
    return !!screen && (screen.passThrough ?? (screenId === project.ui?.gameHudScreenId || !!screen.hudNonBlocking));
}
