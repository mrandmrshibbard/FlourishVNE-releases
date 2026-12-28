import i18n from 'i18next';
import type { VNProject } from '../../types/project';
import { posesWithoutExpression } from './poseVersions';

export function poseReadiness(project: VNProject): Array<{ severity: 'warning'; message: string; location: string; referencePath: (string | number)[] }> {
    return Object.values(project.characters ?? {}).flatMap(c => posesWithoutExpression(c).map(poseId => {
        const pose = c.poses?.[poseId]?.name ?? '';
        return { severity: 'warning' as const, message: i18n.t('ui:poseCheck.noExpression', { pose }), location: `${c.name} → ${pose}`, referencePath: ['characters', c.id, 'poses', poseId, 'expressions'] };
    }));
}
