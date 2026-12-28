import { dialogueTranslationCopy } from '../../dialogue-actions/copying';
import { duplicateSceneContent, duplicateControlVisuals } from '../../../utils/duplicateContent';
import { VNID } from '../../../types';
import { VNProject } from '../../../types/project';
import { VNCommand, VNScene, VNAct, CommandType, ChoiceCommand, BranchStartCommand, BranchEndCommand } from '../types';
import { UIActionType } from '../../../types/shared';
import { applyScenePaste, deleteSceneSelection, type ScenePaste, type SceneListSelection } from '../sceneClipboard';
import { moveSceneSelection, type SceneMove } from '../sceneMove';
import { buildSceneSections, commitSceneSections, insertSceneRows, sceneSectionIndex } from '../sceneSections';

const generateId = () => Math.random().toString(36).substring(2, 9);

export type SceneAction =
    | { type: 'MOVE_SCENE_SELECTION'; payload: SceneMove }
    | { type: 'PASTE_SCENE_SELECTION'; payload: ScenePaste }
    | { type: 'DELETE_SCENE_SELECTION'; payload: SceneListSelection }
    | { type: 'ADD_SCENE'; payload: { name: string; actId?: VNID; sectionSceneId?: VNID } }
    | { type: 'UPDATE_SCENE'; payload: { sceneId: VNID; name: string } }
    | { type: 'UPDATE_SCENE_CONFIG'; payload: { sceneId: VNID; updates: Partial<Pick<VNScene, 'playerControls' | 'lookAround' | 'conditions' | 'fallbackSceneId' | 'outTransition' | 'outTransitionDuration' | 'parallax' | 'dayNight'>> } }
    | { type: 'DELETE_SCENE'; payload: { sceneId: VNID } }
    | { type: 'DUPLICATE_SCENE'; payload: { sceneId: VNID } }
    | { type: 'REORDER_SCENES'; payload: { sceneIds: VNID[]; actPatches?: Record<VNID, VNID | null> } }
    | { type: 'ADD_ACT'; payload: { name: string; id?: VNID } }
    | { type: 'RENAME_ACT'; payload: { actId: VNID; name: string } }
    | { type: 'DELETE_ACT'; payload: { actId: VNID } }
    | { type: 'MOVE_SCENE_TO_ACT'; payload: { sceneId: VNID; actId: VNID | null; sectionSceneId?: VNID } }
    | { type: 'MOVE_ACT'; payload: { actId: VNID; direction: 'up' | 'down'; sectionSceneId?: VNID } }
    | { type: 'SET_START_SCENE'; payload: { sceneId: VNID } }
    | { type: 'UPDATE_SCENE_COMMANDS'; payload: { sceneId: VNID; commands: VNCommand[] } }
    | { type: 'ADD_COMMAND'; payload: { sceneId: VNID; command: VNCommand } }
    | { type: 'UPDATE_COMMAND'; payload: { sceneId: VNID; commandIndex: number; command: VNCommand } }
    | { type: 'DELETE_COMMAND'; payload: { sceneId: VNID; commandIndex: number } }
    | { type: 'MOVE_COMMAND'; payload: { sceneId: VNID; fromIndex: number; toIndex: number } }
    | { type: 'TOGGLE_GROUP_COLLAPSE'; payload: { sceneId: VNID; groupId: VNID } }
    | { type: 'TOGGLE_BRANCH_COLLAPSE'; payload: { sceneId: VNID; branchId: VNID } }
    | { type: 'ADD_COMMAND_TO_GROUP'; payload: { sceneId: VNID; groupId: VNID; commandId: VNID } }
    | { type: 'REMOVE_COMMAND_FROM_GROUP'; payload: { sceneId: VNID; groupId: VNID; commandId: VNID } }
    | { type: 'RENAME_GROUP'; payload: { sceneId: VNID; groupId: VNID; name: string } }
    | { type: 'REORDER_COMMANDS_IN_GROUP'; payload: { sceneId: VNID; groupId: VNID; commandIds: VNID[] } };

export const sceneReducer = (state: VNProject, action: SceneAction): VNProject => {
  switch (action.type) {
    case 'MOVE_SCENE_SELECTION': return moveSceneSelection(state, action.payload);
    case 'PASTE_SCENE_SELECTION': return applyScenePaste(state, action.payload);
    case 'DELETE_SCENE_SELECTION': return deleteSceneSelection(state, action.payload);
    case 'ADD_SCENE': {
      const newId = `scene-${generateId()}`;
      const { name, actId, sectionSceneId } = action.payload;
      if (actId && state.acts?.[actId]) {
        const newScene: VNScene = { id: newId, name, commands: [], actId };
        return insertSceneRows(state, [newScene], { target: { kind: 'act', id: actId,
          sectionSceneId: sectionSceneId || Object.values(state.scenes).filter(s => s.actId === actId).at(-1)?.id }, position: 'inside' });
      }
      const newScene: VNScene = { id: newId, name, commands: [] };
      return {
        ...state,
        scenes: { ...state.scenes, [newId]: newScene }
      };
    }

    case 'UPDATE_SCENE': {
      const { sceneId, name } = action.payload;
      return {
        ...state,
        scenes: { ...state.scenes, [sceneId]: { ...state.scenes[sceneId], name } }
      };
    }

    case 'UPDATE_SCENE_CONFIG': {
      const { sceneId, updates } = action.payload;
      return {
        ...state,
        scenes: { ...state.scenes, [sceneId]: { ...state.scenes[sceneId], ...updates } }
      };
    }

    case 'DELETE_SCENE': {
      const {sceneId}=action.payload;
      if(!state.scenes[sceneId]||Object.keys(state.scenes).length<=1)return state;
      const scenes={...state.scenes};delete scenes[sceneId];
      return {...state,scenes};
    }

    case 'DUPLICATE_SCENE': {
      const { sceneId } = action.payload;
      const originalScene = state.scenes[sceneId];
      if (!originalScene) return state;

      const newId = `scene-${generateId()}`;
      const visualCopy = duplicateControlVisuals(state.controlVisuals, { scenes: new Map([[sceneId, newId]]) }, duplicateSceneContent(originalScene, newId, () => `cmd-${generateId()}`), () => `visual-${generateId()}`);
      const duplicatedScene = visualCopy.content;
      const visualPatch = { ...dialogueTranslationCopy(state, originalScene, duplicatedScene), ...(visualCopy.visuals ? { controlVisuals: { ...state.controlVisuals, ...visualCopy.visuals } } : {}) };

      if (originalScene.actId) {
        const ids = Object.keys(state.scenes);
        const at = ids.indexOf(sceneId);
        const ordered = [...ids.slice(0, at + 1), newId, ...ids.slice(at + 1)];
        const scenes: Record<VNID, VNScene> = {};
        ordered.forEach(id => { scenes[id] = id === newId ? duplicatedScene : state.scenes[id]; });
        return { ...state, ...visualPatch, scenes };
      }

      return {
        ...state, ...visualPatch,
        scenes: { ...state.scenes, [newId]: duplicatedScene }
      };
    }

    case 'REORDER_SCENES': {
      const { sceneIds, actPatches } = action.payload;
      const newScenes: Record<VNID, VNScene> = {};

      sceneIds.forEach(id => {
        if (state.scenes[id]) {
          const patch = actPatches?.[id];
          newScenes[id] = patch === undefined
            ? state.scenes[id]
            : { ...state.scenes[id], actId: patch === null ? undefined : patch };
        }
      });
      Object.keys(state.scenes).forEach(id => {
        if (!Object.prototype.hasOwnProperty.call(newScenes, id)) newScenes[id] = state.scenes[id];
      });

      return {
        ...state,
        scenes: newScenes
      };
    }

    case 'ADD_ACT': {
      const id = action.payload.id || `act-${generateId()}`;
      const act: VNAct = { id, name: action.payload.name };
      return { ...state, acts: { ...(state.acts || {}), [id]: act } };
    }

    case 'RENAME_ACT': {
      const { actId, name } = action.payload;
      const existing = state.acts?.[actId];
      if (!existing) return state;
      return { ...state, acts: { ...state.acts, [actId]: { ...existing, name } } };
    }

    case 'DELETE_ACT': {
      const { actId } = action.payload;
      if (!state.acts?.[actId]) return state;
      const acts = { ...state.acts };
      delete acts[actId];
      return { ...state, acts };
    }

    case 'MOVE_SCENE_TO_ACT': {
      const { sceneId, actId, sectionSceneId } = action.payload;
      const scene = state.scenes[sceneId];
      if (!scene || (actId && !state.acts?.[actId])) return state;
      if (actId) return insertSceneRows(state, [scene], { target: { kind: 'act', id: actId,
        sectionSceneId: sectionSceneId || Object.values(state.scenes).filter(s => s.actId === actId).at(-1)?.id }, position: 'inside' }, new Set([sceneId]));
      const ids = Object.keys(state.scenes);
      const from = ids.indexOf(sceneId);
      if (from === -1) return state;
      const without = ids.filter(id => id !== sceneId);
      let ordered: VNID[];
      {
        const oldAct = scene.actId;
        let lastOfBlock = from;
        for (let i = from + 1; i < ids.length && state.scenes[ids[i]].actId === oldAct; i++) lastOfBlock = i;
        const insertAt = without.indexOf(ids[lastOfBlock]);
        ordered = lastOfBlock === from
          ? ids
          : [...without.slice(0, insertAt + 1), sceneId, ...without.slice(insertAt + 1)];
      }
      const scenes: Record<VNID, VNScene> = {};
      ordered.forEach(id => {
        const s = state.scenes[id];
        scenes[id] = id === sceneId ? { ...s, actId: actId === null ? undefined : actId } : s;
      });
      return { ...state, scenes };
    }

    case 'MOVE_ACT': {
      const { actId, direction, sectionSceneId } = action.payload;
      if (!state.acts?.[actId]) return state;
      const sections = buildSceneSections(Object.values(state.scenes), state.acts);
      const idx = sceneSectionIndex(sections, { kind: 'act', id: actId, sectionSceneId });
      const swapWith = direction === 'up' ? idx - 1 : idx + 1;
      if (idx === -1 || swapWith < 0 || swapWith >= sections.length) return state;
      [sections[idx], sections[swapWith]] = [sections[swapWith], sections[idx]];
      return commitSceneSections(state, sections);
    }

    case 'SET_START_SCENE': {
      return { ...state, startSceneId: action.payload.sceneId };
    }
      
    case 'UPDATE_SCENE_COMMANDS': {
        const { sceneId, commands } = action.payload;
        return {
            ...state,
            scenes: {
                ...state.scenes,
                [sceneId]: {
                    ...state.scenes[sceneId],
                    commands,
                },
            },
        };
    }

    case 'ADD_COMMAND': {
        const { sceneId, command } = action.payload;
        const scene = state.scenes[sceneId];
        const newCommands = [...scene.commands, { ...command, id: `cmd-${generateId()}` }];
        return {
            ...state,
            scenes: { ...state.scenes, [sceneId]: { ...scene, commands: newCommands } },
        };
    }

    case 'UPDATE_COMMAND': {
        const { sceneId, commandIndex, command } = action.payload;
        const scene = state.scenes[sceneId];
        const newCommands = [...scene.commands];
        newCommands[commandIndex] = command;
        return {
            ...state,
            scenes: { ...state.scenes, [sceneId]: { ...scene, commands: newCommands } },
        };
    }
    
    case 'DELETE_COMMAND': {
        const { sceneId, commandIndex } = action.payload;
        const scene = state.scenes[sceneId];
        const commandToDelete = scene.commands[commandIndex];
        
        if (commandToDelete?.type === CommandType.BranchStart) {
            const branchId = (commandToDelete as BranchStartCommand).branchId;
            const isBranchMarker = (cmd: VNCommand) =>
                (cmd.type === CommandType.BranchStart ||
                 cmd.type === CommandType.BranchElseIf ||
                 cmd.type === CommandType.BranchElse ||
                 cmd.type === CommandType.BranchEnd) &&
                (cmd as { branchId?: VNID }).branchId === branchId;
            const newCommands = scene.commands.filter(cmd => !isBranchMarker(cmd));
            return {
                ...state,
                scenes: { ...state.scenes, [sceneId]: { ...scene, commands: newCommands } },
            };
        }
        
        if (commandToDelete?.type === CommandType.BranchEnd) {
            return state;
        }
        
        const newCommands = scene.commands.filter((_, index) => index !== commandIndex);
        return {
            ...state,
            scenes: { ...state.scenes, [sceneId]: { ...scene, commands: newCommands } },
        };
    }
    
    case 'MOVE_COMMAND': {
        const { sceneId, fromIndex, toIndex } = action.payload;
        if (fromIndex === toIndex) return state;

        const scene = state.scenes[sceneId];
        const newCommands = [...scene.commands];
        const movedCommand = newCommands[fromIndex];
        
        if (movedCommand.type === CommandType.BranchStart) {
            const branchCmd = movedCommand as any;
            const branchEndIndex = newCommands.findIndex((cmd, i) => 
                i > fromIndex && 
                cmd.type === CommandType.BranchEnd && 
                (cmd as any).branchId === branchCmd.branchId
            );
            
            if (branchEndIndex !== -1) {
                const branchLength = branchEndIndex - fromIndex + 1;
                const branchCommands = newCommands.splice(fromIndex, branchLength);
                
                let adjustedToIndex = toIndex;
                if (toIndex > fromIndex) {
                    adjustedToIndex -= branchLength;
                }
                
                newCommands.splice(adjustedToIndex, 0, ...branchCommands);
                
                return {
                    ...state,
                    scenes: { ...state.scenes, [sceneId]: { ...scene, commands: newCommands } },
                };
            }
        }
        
        if (movedCommand.type === CommandType.BranchEnd) {
            return state;
        }
        
        const [removed] = newCommands.splice(fromIndex, 1);
        newCommands.splice(toIndex, 0, removed);

        return {
            ...state,
            scenes: { ...state.scenes, [sceneId]: { ...scene, commands: newCommands } },
        };
    }

    case 'TOGGLE_GROUP_COLLAPSE': {
        const { sceneId, groupId } = action.payload;
        const scene = state.scenes[sceneId];
        const newCommands = scene.commands.map(cmd => {
            if (cmd.id === groupId && cmd.type === CommandType.Group) {
                return { ...cmd, collapsed: !cmd.collapsed };
            }
            return cmd;
        });
        return {
            ...state,
            scenes: { ...state.scenes, [sceneId]: { ...scene, commands: newCommands } },
        };
    }

    case 'TOGGLE_BRANCH_COLLAPSE': {
        const { sceneId, branchId } = action.payload;
        const scene = state.scenes[sceneId];
        const newCommands = scene.commands.map(cmd =>
            cmd.type === CommandType.BranchStart && (cmd as BranchStartCommand).branchId === branchId
                ? { ...cmd, isCollapsed: !(cmd as BranchStartCommand).isCollapsed }
                : cmd
        );
        return {
            ...state,
            scenes: { ...state.scenes, [sceneId]: { ...scene, commands: newCommands } },
        };
    }

    case 'ADD_COMMAND_TO_GROUP': {
        const { sceneId, groupId, commandId } = action.payload;
        const scene = state.scenes[sceneId];
        const newCommands = scene.commands.map(cmd => {
            if (cmd.id === groupId && cmd.type === CommandType.Group) {
                const groupCmd = cmd as any;
                return { ...groupCmd, commandIds: [...(groupCmd.commandIds || []), commandId] };
            }
            return cmd;
        });
        return {
            ...state,
            scenes: { ...state.scenes, [sceneId]: { ...scene, commands: newCommands } },
        };
    }

    case 'REMOVE_COMMAND_FROM_GROUP': {
        const { sceneId, groupId, commandId } = action.payload;
        const scene = state.scenes[sceneId];
        const newCommands = scene.commands.map(cmd => {
            if (cmd.id === groupId && cmd.type === CommandType.Group) {
                const groupCmd = cmd as any;
                return { ...groupCmd, commandIds: (groupCmd.commandIds || []).filter((id: string) => id !== commandId) };
            }
            return cmd;
        });
        return {
            ...state,
            scenes: { ...state.scenes, [sceneId]: { ...scene, commands: newCommands } },
        };
    }

    case 'RENAME_GROUP': {
        const { sceneId, groupId, name } = action.payload;
        const scene = state.scenes[sceneId];
        const newCommands = scene.commands.map(cmd => {
            if (cmd.id === groupId && cmd.type === CommandType.Group) {
                const groupCmd = cmd as any;
                return { ...groupCmd, name };
            }
            return cmd;
        });
        return {
            ...state,
            scenes: { ...state.scenes, [sceneId]: { ...scene, commands: newCommands } },
        };
    }

    case 'REORDER_COMMANDS_IN_GROUP': {
        const { sceneId, groupId, commandIds } = action.payload;
        const scene = state.scenes[sceneId];
        const newCommands = scene.commands.map(cmd => {
            if (cmd.id === groupId && cmd.type === CommandType.Group) {
                const groupCmd = cmd as any;
                return { ...groupCmd, commandIds };
            }
            return cmd;
        });
        return {
            ...state,
            scenes: { ...state.scenes, [sceneId]: { ...scene, commands: newCommands } },
        };
    }
    
    default:
      return state;
  }
};
