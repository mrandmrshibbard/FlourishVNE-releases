import { characterEffectLabel } from '../features/dialogue-effects/groups';
import { firstCharacter } from '../features/dialogue-effects/model';
import { eventVariableDefinitions } from './eventExecution';
import { VNID } from '../types';
import { VNProject } from '../types/project';
import { VNVariable } from '../features/variables/types';
import type { VNCharacter } from '../features/character/types';
import { resolveBoolLabels } from '../features/variables/booleanLabels';
import { formatBandedValue } from '../features/variables/bands';


const getAssetNameFromId = (assetId: string, project: VNProject): string | null => {
    
    const background = project.backgrounds[assetId];
    if (background) return background.name;
    
    const image = project.images[assetId];
    if (image) return image.name;
    
    const video = project.videos[assetId];
    if (video) return video.name;
    
    const audio = project.audio[assetId];
    if (audio) return audio.name;
    
    for (const character of Object.values(project.characters)) {
        for (const layer of Object.values(character.layers)) {
            const asset = layer.assets[assetId];
            if (asset) return asset.name;
        }
    }
    
    return null;
};

let charNameDepth = 0;

const formatValue = (
    variable: VNVariable,
    value: string | number | boolean,
    project: VNProject,
    variables: Record<VNID, string | number | boolean>
): string => {
    if (variable.type === 'boolean') {
        const truthy = value === true || String(value).toLowerCase() === 'true';
        const { yes, no } = resolveBoolLabels(variable, 'Yes', 'No');
        return truthy ? yes : no;
    }
    if (variable.type === 'number' && variable.showAs && variable.showAs !== 'number') {
        return formatBandedValue(variable, value);
    }
    const stringValue = String(value);
    if (stringValue.startsWith('asset-')) {
        const assetName = getAssetNameFromId(stringValue, project);
        return assetName || stringValue;
    }
    if (stringValue.startsWith('char-')) {
        const character = project.characters?.[stringValue];
        if (!character) return stringValue;
        if (charNameDepth > 0) return character.name || stringValue;
        charNameDepth++;
        try {
            return resolveCharacterDisplayName(characterEffectLabel(character), variables, project) || stringValue;
        } finally {
            charNameDepth--;
        }
    }
    return stringValue;
};

export const interpolateVariables = (
    text: string,
    variables: Record<VNID, string | number | boolean>,
    project: VNProject
): string => {
    if (!text) return text;

    const definitions = Object.fromEntries(Object.entries(eventVariableDefinitions(project)).filter(([id]) => project.variables[id] || variables[id] !== undefined));
    let result = text.replace(/\{([^}]+)\}/g, (match, placeholder) => {
        const trimmedPlaceholder = placeholder.trim();

        const variableByName = (Object.values(definitions) as VNVariable[]).find(v => v.name === trimmedPlaceholder);
        if (variableByName) {
            const value = variables[variableByName.id];
            return value !== undefined ? formatValue(variableByName, value, project, variables) : match;
        }

        const variableById = definitions[trimmedPlaceholder];
        if (variableById) {
            const value = variables[variableById.id];
            return value !== undefined ? formatValue(variableById, value, project, variables) : match;
        }

        return match;
    });

    return result;
};

export const resolveCharacterDisplayName = (
    rawName: string | null | undefined,
    variables: Record<VNID, string | number | boolean>,
    project: VNProject
): string => {
    if (!rawName) return '';
    if (!rawName.includes('{')) return rawName;
    return interpolateVariables(rawName, variables, project).trim();
};

export const makeDisplayNameResolver = (
    variables: Record<VNID, string | number | boolean>,
    project: VNProject
) => (raw: string | null | undefined, fallback: string): string =>
    resolveCharacterDisplayName(raw, variables, project) || fallback;

export const findCharacterBySpokenName = (
    spokenName: string,
    project: VNProject,
    variables: Record<VNID, string | number | boolean>
): VNCharacter | undefined => {
    const lower = String(spokenName ?? '').toLowerCase();
    const all = Object.values(project.characters ?? {}) as VNCharacter[];
    return all.find(c => c?.name?.toLowerCase() === lower)
        ?? all.find(c => resolveCharacterDisplayName(characterEffectLabel(c), variables, project).toLowerCase() === lower);
};

export const characterNameInitial = (rawName: string | null | undefined): string => {
    const stripped = String(rawName ?? '').replace(/\{[^}]*\}/g, '').trim();
    return firstCharacter(stripped) || '👤';
};