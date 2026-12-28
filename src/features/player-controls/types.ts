import type { VNCondition, VNUIAction } from '../../types/shared';
import type { VNParticleConfig } from '../scene/types';

export type VisualTarget =
    | { kind: 'character'; characterId: string; characterSource?: 'fixed' | 'player' }
    | { kind: 'command'; commandId: string; sceneId?: string; commonEventId?: string }
    | { kind: 'element'; elementId: string; screenId: string }
    | { kind: 'visual'; visualId: string };
export interface ControlKey { value: string; mode: 'key' | 'code'; }
export interface PlayerKeyBinding {
    id: string; name: string; enabled?: boolean; key: ControlKey;
    trigger: 'press' | 'release'; conditions?: VNCondition[]; actions: VNUIAction[];
}
export interface MovementControl {
    id: string; name?: string; enabled?: boolean; target: VisualTarget;
    preset: 'wasd' | 'arrows' | 'custom';
    keys?: Partial<Record<'up' | 'down' | 'left' | 'right', ControlKey>>;
    speed: number; axes: 'both' | 'horizontal' | 'vertical';
    runKey?: ControlKey; runSpeed?: number;
    bounds?: { x: number; y: number; width: number; height: number };
    conditions?: VNCondition[]; touch?: boolean;
    driver?: 'wander' | 'follow' | 'chase';
    followTarget?: VisualTarget;
    followDistance?: number;
    catchActions?: VNUIAction[];
    wander?: { walkMin?: number; walkMax?: number; restMin?: number; restMax?: number };
    walkAnimationId?: string;
    stopAnimationId?: string;
    altAnimations?: Array<{ id: string; conditions?: VNCondition[]; walkAnimationId?: string; stopAnimationId?: string;  speed?: number }>;
    facing?: 'left' | 'right';
    stillPoseIds?: string[];
}
export interface PlayerControls {
    bindings?: PlayerKeyBinding[];
    movements?: MovementControl[];
    watchers?: import('./watchers').PlayerWatcher[];
    showHint?: boolean;
}
export interface ArrivalTrigger {
    target: VisualTarget; repeat: 'entry' | 'visit'; detection: 'center' | 'footprint';
    onAppear?: boolean;
    anyMovement?: boolean;
}
export type VisualDefinitionOwner =
    | { kind: 'project' }
    | { kind: 'scene'; sceneId: string }
    | { kind: 'screen'; screenId: string }
    | { kind: 'event'; commonEventId: string };
export interface ControlVisual {
    id: string; name: string; kind: 'picture' | 'movie'; owner: VisualDefinitionOwner;
    imageId?: string; videoId?: string;
    x: number; y: number; width: number; height: number;
    anchorX?: number; anchorY?: number; layer?: number; opacity?: number;
    objectFit?: 'contain' | 'cover' | 'fill'; muted?: boolean; loop?: boolean; trimStart?: number; trimEnd?: number;
}
export interface ParticleRecipe { id: string; name: string; config: VNParticleConfig; }
export interface PointerEffectUse { particleEffectId: string; offsetX?: number; offsetY?: number; overrides?: Partial<VNParticleConfig>; }
export interface PointerFeedback {
    trail?: PointerEffectUse & { mode: 'time' | 'distance'; rate: number; spacing: number };
    burst?: PointerEffectUse & { count: number };
    clickSoundId?: string; scope?: 'controls' | 'area'; menus?: boolean; placement?: 'above' | 'below';
}
export interface RuntimeOwner { kind: 'scene' | 'screen'; id: string; visitId: string; phase?: 'closing'; }
export interface RuntimeVisual {
    visualId: string; instanceId: string; owner: RuntimeOwner;
    x: number; y: number; visible: boolean; elapsedMs?: number;
    opacity?: number;
    definition?: ControlVisual; onEndActions?: VNUIAction[]; ended?: boolean;
}
export interface RuntimeBackground {
    backgroundId?: string; color?: string; replaceLayers?: boolean; operationId: string;
    durationMs?: number;
    videoId?: string; objectFit?: 'cover' | 'contain' | 'fill'; layer?: number;
    loop?: boolean; trimStart?: number; trimEnd?: number; elapsedMs?: number;
}
export interface RuntimeMediaOperation {
    id: string; owner: RuntimeOwner; target: 'background' | 'picture'; visualId?: string;
    background?: RuntimeBackground; visual?: RuntimeVisual;
    resetCamera?: boolean; phase: 'loading' | 'transition'; durationMs: number; remainingMs: number;
}
export interface RuntimeSurface { owner: RuntimeOwner; background?: RuntimeBackground; }
export interface ActionRunFrame { actions: VNUIAction[]; index: number; }
export interface ActionRun {
    id: string; listId: string; owner: RuntimeOwner; frames: ActionRunFrame[];
    resumeAtCurrent?: boolean;
    closingSceneId?: string | null;
    waiting?: { kind: 'transition' | 'event' | 'confirmation' | 'dialogue' | 'character'; remainingMs?: number; operationId?: string; requestId?: string };
}
export interface InteractionSnapshot {
    version: 1;
    characters?: import('../character-actions/persistence').CharacterSnapshot;
    dialogues?: import('../dialogue-actions/contracts').ActionDialogueSnapshot;
    runs: ActionRun[];
    visuals: RuntimeVisual[];
    positions: Record<string, { x: number; y: number; owner: RuntimeOwner; target?: VisualTarget; instance?: string; placement?: string; base?: { x: number; y: number };  flip?: boolean }>;
    arrivals: Record<string, { inside: boolean; fired: boolean; pending?: boolean; hotspotId?: string; target?: VisualTarget; owner: RuntimeOwner }>;
    surfaces?: RuntimeSurface[];
    mediaOperations?: RuntimeMediaOperation[];
}
