import { VNID } from '../../types';

export type TranslationKey = string;

export type TranslationGroup =
    | 'Dialogue'
    | 'Choices'
    | 'Characters'
    | 'Items'
    | 'Screens'
    | 'Interface'
    | 'Phone'
    | 'Mini-games'
    | 'Glossary'
    | 'Map'
    | 'Credits'
    | 'Chapters'
    | 'Galleries'
    | 'Variables'
    | 'Other';

const join = (...parts: (string | number)[]): TranslationKey => parts.join(':');

export const translationKey = {
    characterEncounter: (kind: 'command' | 'action', id: VNID) => join('character-encounter', kind, id, 'label'),
    action: (actionId: VNID, field = 'text') => join('action', actionId, field),
    command: (commandId: VNID, field = 'text') => join('cmd', commandId, field),
    choiceOption: (commandId: VNID, optionId: VNID, field = 'text') =>
        join('cmd', commandId, 'option', optionId, field),
    commandEntry: (commandId: VNID, entry: string, index: number, field: string) =>
        join('cmd', commandId, entry, index, field),
    character: (characterId: VNID, field = 'name') => join('char', characterId, field),
    item: (itemId: VNID, field: string) => join('item', itemId, field),
    itemCollection: (collectionId: VNID, field: string) => join('coll', collectionId, field),
    screenElement: (screenId: VNID, elementId: VNID, field: string) =>
        join('screen', screenId, 'el', elementId, field),
    dropdownOption: (screenId: VNID, elementId: VNID, optionId: VNID) =>
        join('screen', screenId, 'el', elementId, 'opt', optionId, 'label'),
    glossary: (entryId: VNID, field: string) => join('glossary', entryId, field),
    chapter: (entryId: VNID, field: string) => join('chapter', entryId, field),
    galleryEntry: (kind: 'cg' | 'music', entryId: VNID, field: string) => join('gallery', kind, entryId, field),
    glossaryAlternative: (entryId: VNID, index: number) => join('glossary', entryId, 'alt', index),
    mapLocation: (mapId: VNID, locationId: VNID, field: string) =>
        join('map', mapId, 'loc', locationId, field),
    miniGame: (gameId: VNID, field: string) => join('minigame', gameId, field),
    miniGameStage: (gameId: VNID, stageId: VNID, field: string) =>
        join('minigame', gameId, 'stage', stageId, field),
    miniGamePart: (gameId: VNID, ...parts: (string | number)[]) => join('minigame', gameId, ...parts),
    map: (mapId: VNID, field: string) => join('map', mapId, field),
    artPalette: (paletteId: VNID, field: string) => join('artpalette', paletteId, field),
    ui: (...parts: (string | number)[]) => join('ui', ...parts),
    variable: (variableId: VNID, ...parts: (string | number)[]) => join('var', variableId, ...parts),
    slotDesignPart: (screenId: VNID, elementId: VNID, partId: string, field: string) =>
        join('screen', screenId, 'el', elementId, 'part', partId, field),
    customizerCategory: (screenId: VNID, elementId: VNID, layerId: VNID) =>
        join('screen', screenId, 'el', elementId, 'cat', layerId, 'label'),
    part: (...parts: (string | number)[]) => join(...parts),
};

export const indexedNote = 'Reordering these detaches their translation; ids are used everywhere else.';

export function keyScope(key: TranslationKey): string {
    return key.split(':', 1)[0] ?? '';
}
