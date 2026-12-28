import { VNProject } from '../../../types/project';
import { migrateProjectToUnifiedScreens } from '../../../utils/unifiedScreenMigration';
import { migrateProjectRemoveLegacyCommands } from '../../../utils/legacyCommandMigration';
import { migrateItemCountVariableBounds, migrateStatVariables, migrateVariableDefaults } from '../../../utils/itemVariableMigration';
import { migrateInventorySlotButton } from '../../../utils/inventoryElementMigration';
import { migrateMapLocationActions } from '../../../utils/mapLocationMigration';
import { migrateStoryBiblePluginStorage } from '../../../utils/storyBibleMigration';
import { repairIncompleteScreens } from '../../../utils/screenShapeRepair';
import { migrateCharacterLeftovers } from '../../character/layerLinks';
import { migrateBaseSprites, baseLayerName } from '../../character/baseLayer';

export type ProjectAction_Project =
  | { type: 'SET_PROJECT'; payload: VNProject }
  | { type: 'RESTORE_PROJECT_SNAPSHOT'; payload: VNProject }
  | { type: 'UPDATE_PROJECT'; payload: Partial<VNProject> }
  | { type: 'UPDATE_PROJECT_TITLE'; payload: { title: string } }
  | { type: 'DELETE_MINI_GAME'; payload: { miniGameId: string } };

export const projectReducer = (state: VNProject, action: ProjectAction_Project): VNProject => {
  switch (action.type) {
    case 'RESTORE_PROJECT_SNAPSHOT':
      if(action.payload.id!==state.id)throw Error('The recovery belongs to another project.');
      return structuredClone(action.payload);
    case 'SET_PROJECT':
      {
        const loaded = repairIncompleteScreens(migrateStoryBiblePluginStorage(migrateMapLocationActions(migrateVariableDefaults(migrateStatVariables(migrateItemCountVariableBounds(migrateInventorySlotButton(migrateProjectRemoveLegacyCommands(migrateProjectToUnifiedScreens(action.payload)))))))));
        let upgraded = loaded;
        try { upgraded = migrateBaseSprites(upgraded, baseLayerName()); } catch {  }
        try { return migrateCharacterLeftovers(upgraded); } catch { return upgraded; }
      }

    case 'UPDATE_PROJECT': {
        return {
            ...state,
            ...action.payload,
        };
    }
    
    case 'UPDATE_PROJECT_TITLE': {
        return {
            ...state,
            title: action.payload.title,
        };
    }

    case 'DELETE_MINI_GAME': {
        const games = (state as any).miniGames as Record<string, unknown> | undefined;
        if (!games || !Object.prototype.hasOwnProperty.call(games, action.payload.miniGameId)) return state;
        const next = { ...games };
        delete next[action.payload.miniGameId];
        return { ...state, miniGames: next } as VNProject;
    }
    default:
      if (action && (action as any).type && !(action as any).type.startsWith('UPDATE_PROJECT_')) {
          return state;
      }
      return state;
  }
};
