import i18n from 'i18next';
import type { VNProject } from '../../types/project';
import { partsExpressionsCannotChange } from './dressUpParts';
import { stillPicked } from './dressUpLinks';

export function dressUpReadiness(project: VNProject): Array<{ severity: 'warning'; message: string; location: string; referencePath: (string | number)[] }> {
    return Object.values(project.characters ?? {}).flatMap(c => partsExpressionsCannotChange(project, c)
        .filter(({ layer }) => !stillPicked(project, layer.outfitVariableId!))
        .map(({ layer }) => ({ severity: 'warning' as const, message: i18n.t('ui:poseCheck.frozenPart', { part: layer.name }), location: `${c.name} → ${layer.name}`, referencePath: ['characters', c.id, 'layers', layer.id] })));
}
