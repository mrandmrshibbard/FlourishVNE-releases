import type { VNID } from '../../types';
import type { VNUIAction } from '../../types/shared';
import type { ShowCharacterCommand, HideCharacterCommand } from '../scene/types';
import type { ClickFeedbackPolicy } from '../pointer-feedback/model';
import type { VNHotSpot } from '../ui/types';
import type { RuntimeOwner, VisualDefinitionOwner } from '../player-controls/types';
import type { EncounterSource, SpawnChance } from './chance';

export type CharacterClickArea = { shape: 'bounds' }
    | ({ shape: 'rect' | 'circle' } & Pick<VNHotSpot, 'x' | 'y' | 'width' | 'height'>)
    | ({ shape: 'poly'; points: number[] } & Pick<VNHotSpot, 'x' | 'y' | 'width' | 'height'>);
export interface CharacterInteraction extends ClickFeedbackPolicy {
    area?: CharacterClickArea;
    label?: string;
    actions: VNUIAction[];
    hoverCursor?: VNHotSpot['hoverCursor'];
    hoverCursorImage?: VNHotSpot['hoverCursorImage'];
    highlightColor?: string;
}
export interface CharacterEncounterOptions {
    version: 1;
    chance?: SpawnChance;
    keepIfShown?: boolean;
    interaction?: CharacterInteraction;
}
export type CharacterShowContent = Pick<ShowCharacterCommand,
    'characterId' | 'characterSource' | 'expressionId' | 'playerExpressionIds' | 'poseId' | 'position' | 'transition' | 'duration'
    | 'startPosition' | 'endPosition' | 'keepPosition' | 'scale' | 'inverted' | 'rotation' | 'flipY'
    | 'visualEffects' | 'visualEffect' | 'layerOverrides' | 'contentBox' | 'layer' | 'parallaxDepth' | 'encounter'>;
export type CharacterHideContent = Pick<HideCharacterCommand,
    'characterId' | 'characterSource' | 'transition' | 'duration' | 'startPosition' | 'endPosition'>;

export interface CharacterPlacementIdentity {
    id: string;
    owner: RuntimeOwner & { kind: 'scene' };
    characterId: VNID;
    source: EncounterSource;
    sourceLocation: VisualDefinitionOwner;
}
export interface CharacterPlacement extends CharacterPlacementIdentity {
    interaction?: CharacterInteraction;
}
