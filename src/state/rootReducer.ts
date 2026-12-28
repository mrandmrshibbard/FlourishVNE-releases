import { VNProject } from '../types/project';
import { ProjectAction } from './actions';
import { sameProjectValue } from '../utils/projectHistory';
import { completePastedDialogue } from '../features/dialogue-actions/copying';
import { completePastedCharacters } from '../features/character-actions/copying';
import { projectReducer } from '../features/project/state/projectReducer';
import { assetReducer } from '../features/assets/state/assetReducer';
import { characterReducer } from '../features/character/state/characterReducer';
import { sceneReducer } from '../features/scene/state/sceneReducer';
import { uiReducer } from '../features/ui/state/uiReducer';
import { variableReducer } from '../features/variables/state/variableReducer';
import { scriptReducer } from '../features/scripting/state/scriptReducer';
import { commonEventReducer } from '../features/common-events/state/commonEventReducer';
import { pluginReducer } from '../features/plugins/state/pluginReducer';
import { itemReducer } from '../features/items/state/itemReducer';
import { statReducer } from '../features/stats/state/statReducer';
import { storyBibleReducer } from '../features/story-bible/state/storyBibleReducer';
import { applyReferenceChange } from '../utils/referenceChange';

type SliceReducer = (state: VNProject, action: any) => VNProject;

const reducers: SliceReducer[] = [
  projectReducer,
  assetReducer,
  characterReducer,
  sceneReducer,
  uiReducer,
  variableReducer,
  scriptReducer,
  commonEventReducer,
  pluginReducer,
  itemReducer,
  statReducer,
  storyBibleReducer,
];

export const rootReducer = (state: VNProject, action: ProjectAction): VNProject => {
  if(action.type==='APPLY_REFERENCE_CHANGE')return applyReferenceChange(state,action.payload.review,action.payload.decisions);
  if (action.type === 'APPLY_PROJECT_TRANSACTION') {
    const guard = action.payload.guard;
    if (guard) {
      const current = guard.path.reduce((value: any, key) => value?.[key], state);
      if (state.id !== guard.projectId || current === undefined || !sameProjectValue(current, guard.value)) {
        throw Error('The draft target changed. The draft has not been applied.');
      }
    }
    return action.payload.actions.reduce((project, step) => rootReducer(project, step), state);
  }
  for (const reducer of reducers) {
    const newState = reducer(state, action as any);
    if (newState !== state) {
      const type: string = action.type;
      if (['ADD_COMMAND','ADD_UI_ELEMENT','ADD_COMMON_EVENT_COMMAND','UPDATE_SCENE_COMMANDS'].includes(type)
          || type === 'UPDATE_COMMON_EVENT' && Array.isArray((action as any).payload.updates?.commands))
        return completePastedDialogue(state, completePastedCharacters(state, newState));
      return newState;
    }
  }
  return state;
};
