import { createContext, useContext } from 'react';
import { DIALOGUE_ACTION_AUTHORING_ENABLED } from './availability';
export const DialogueAuthoringContext = createContext(DIALOGUE_ACTION_AUTHORING_ENABLED);
export const useDialogueAuthoring = () => useContext(DialogueAuthoringContext);
