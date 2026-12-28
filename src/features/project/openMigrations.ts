import type { VNProject } from '../../types/project';
import { migrateBehaviorUpdates } from '../../utils/behaviorUpgrade';
import { migrateCharacterLeftovers } from '../character/layerLinks';
import { removeMovementLeftovers } from '../player-controls/movementLeftovers';
import { migrateBaseSprites, setBaseLayerName, baseLayerName } from '../character/baseLayer';
import { migrateProjectToUnifiedScreens } from '../../utils/unifiedScreenMigration';
import { migrateProjectRemoveLegacyCommands } from '../../utils/legacyCommandMigration';
import { migrateItemCountVariableBounds, migrateStatVariables, migrateVariableDefaults } from '../../utils/itemVariableMigration';
import { migrateInventorySlotButton } from '../../utils/inventoryElementMigration';
import { migrateMapLocationActions } from '../../utils/mapLocationMigration';
import { repairIncompleteScreens } from '../../utils/screenShapeRepair';
import { migrateStoryBiblePluginStorage } from '../../utils/storyBibleMigration';

export function migrateOpenedProject(project: VNProject, baseName: string): VNProject {
    const fence = (name: string, fn: (p: VNProject) => VNProject) => (p: VNProject): VNProject => {
        try {
            return fn(p);
        } catch (err) {
            console.error(`Migration step "${name}" failed — skipping it so the project can still open:`, err);
            return p;
        }
    };
    return [
        fence('unifiedScreens', migrateProjectToUnifiedScreens),
        fence('removeLegacyCommands', migrateProjectRemoveLegacyCommands),
        fence('inventorySlotButton', migrateInventorySlotButton),
        fence('variableDefaults', migrateVariableDefaults),
        fence('itemCountVariableBounds', migrateItemCountVariableBounds),
        fence('statVariables', migrateStatVariables),
        fence('mapLocationActions', migrateMapLocationActions),
        fence('storyBiblePluginStorage', migrateStoryBiblePluginStorage),
        fence('incompleteScreens', repairIncompleteScreens),
        fence('behaviorUpdates', migrateBehaviorUpdates),
        fence('baseSprites', p => { setBaseLayerName(baseName); return migrateBaseSprites(p, baseLayerName()); }),
        fence('characterLeftovers', migrateCharacterLeftovers),
        fence('movementLeftovers', removeMovementLeftovers),
    ].reduce((p, step) => step(p), project);
}
