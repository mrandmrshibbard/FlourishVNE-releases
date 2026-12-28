import type { VNProject } from '../types/project';

export const NEW_PROJECT_BEHAVIOR = {
    runtimeRules: 'consistent-v1',
    renderingRules: 'authored-v1',
    runtimeLifecycle: 'restore-v1',
    settingsRules: 'checked-v1',
    systemsRules: 'checked-v1',
} as const satisfies Partial<VNProject>;

export const withNewProjectBehavior = (project: VNProject): VNProject => ({ ...project, ...NEW_PROJECT_BEHAVIOR });
