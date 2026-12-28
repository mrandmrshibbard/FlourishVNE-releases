import { createContext, useContext } from 'react';
import { CHARACTER_ACTION_AUTHORING_ENABLED } from './availability';
export const CharacterAuthoringContext = createContext(CHARACTER_ACTION_AUTHORING_ENABLED);
export const useCharacterAuthoring = () => useContext(CharacterAuthoringContext);
