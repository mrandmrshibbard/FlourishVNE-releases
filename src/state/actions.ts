import { ProjectAction_Project } from '../features/project/state/projectReducer';
import { AssetAction } from '../features/assets/state/assetReducer';
import { CharacterAction } from '../features/character/state/characterReducer';
import { SceneAction } from '../features/scene/state/sceneReducer';
import { UIAction } from '../features/ui/state/uiReducer';
import { VariableAction } from '../features/variables/state/variableReducer';
import { ScriptAction } from '../features/scripting/state/scriptReducer';
import { CommonEventAction } from '../features/common-events/state/commonEventReducer';
import { PluginAction } from '../features/plugins/state/pluginReducer';
import { ItemAction } from '../features/items/state/itemReducer';
import { StatAction } from '../features/stats/state/statReducer';
import { StoryBibleAction } from '../features/story-bible/state/storyBibleReducer';

export type ProjectMutationAction =
    | { type: 'APPLY_REFERENCE_CHANGE'; payload: { review: import('../utils/referenceChange').ReferenceChange; decisions: Record<string,import('../utils/referenceChange').ReferenceDecision> } }
    | ProjectAction_Project
    | AssetAction
    | CharacterAction
    | SceneAction
    | UIAction
    | VariableAction
    | ScriptAction
    | CommonEventAction
    | PluginAction
    | ItemAction
    | StatAction
    | StoryBibleAction;

export interface ProjectDraftGuard {
    projectId: string;
    path: string[];
    value: unknown;
}

export type ProjectAction = ProjectMutationAction | {
    type: 'APPLY_PROJECT_TRANSACTION';
    payload: { label: string; actions: ProjectMutationAction[]; guard?: ProjectDraftGuard };
};
