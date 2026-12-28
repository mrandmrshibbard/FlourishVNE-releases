
import React from 'react';
import { VNID } from '../../../types';
import { VNProject } from '../../../types/project';
import { VNCondition } from '../../../types/shared';
import { PlayerState, StageState, MusicState } from '../types/gameState';
import { CommandScheduler } from '../runtime/commandScheduler';
import { RuntimeVariableStore } from '../runtime/runtimeVariableStore';
import { RuntimeDiagnostics } from '../runtime/runtimeDiagnostics';

export interface RuntimeCommandHelpers {
    scheduler: CommandScheduler;
    variableStore: RuntimeVariableStore;
    diagnostics: RuntimeDiagnostics;
}

export interface CommandContext {
    characterOperations?: {
        show(command: import('../../../features/scene/types').ShowCharacterCommand, context: CommandContext): string | undefined;
        hide(command: import('../../../features/scene/types').HideCharacterCommand, context: CommandContext): string | undefined;
        cancel(characterId: string): void;
    };
    movementOwner?: {kind:'scene'|'screen';id:string};
    walkedTo?: (type: import('../systems/tweenManager').TweenTargetType, id: VNID) => { x: number; y: number } | undefined;
    project: VNProject;
    playerState: PlayerState;
    navigateToScene?: (targetSceneId: VNID, variables: PlayerState['variables']) => VNID | null;
    assetResolver: (assetId: VNID | null, type: 'audio' | 'video' | 'image') => string | null;
    getAssetMetadata: (assetId: VNID | null, type: 'audio' | 'video' | 'image') => { isVideo: boolean; loop: boolean };
    musicAudioRef: React.RefObject<HTMLAudioElement>;
    fadeAudio: (audio: HTMLAudioElement, targetVolume: number, duration?: number, onComplete?: () => void, targetNow?: () => number) => void;
    getMusicVolume?: () => number;
    playSound: (soundId: VNID | null, volume?: number, loop?: boolean, adjust?: import('../../../features/scene/types').VNAudioAdjust | null, channel?: import('../../../utils/soundChannels').SoundChannel) => HTMLAudioElement | null | void;
    playVoice?: (soundId: VNID | null, volume?: number) => HTMLAudioElement | null | void;
    stopAllSfx: () => void;
    stopSfx: (audioId?: VNID | null, fadeDuration?: number) => void;
    settings: {
        textSpeed: number;
        musicVolume: number;
        sfxVolume: number;
        voiceVolume?: number;
        enableSkip: boolean;
    };
    advance: () => void;
    setPlayerState: React.Dispatch<React.SetStateAction<PlayerState | null>>;
    activeEffectTimeoutsRef: React.MutableRefObject<number[]>;
    runtime?: RuntimeCommandHelpers;
    runtimeVariables?: Record<VNID, string | number | boolean>;
    scriptValues?: import('../runtime/scriptValues').ScriptValues;
    readVariables?: () => Record<VNID, string | number | boolean>;
    storyWaitsHere?: () => boolean;
    scriptAlive?: () => boolean;
    evaluateConditions: (conditions: VNCondition[] | undefined, variables: Record<VNID, string | number | boolean>) => boolean;
    notify?: (message: string, type?: 'info' | 'success' | 'warning' | 'error') => void;
    runCommand?: (type: string, params: Record<string, any>) => Promise<any>;
    runUIAction?: (actionType: string, params: Record<string, any>) => void;
    isStandalone?: boolean;
}

export interface CommandResult {
    advance: boolean;
    updates?: {
        stageState?: Partial<StageState>;
        musicState?: Partial<MusicState>;
        uiState?: Partial<PlayerState['uiState']>;
        variables?: Record<VNID, string | number | boolean>;
        currentIndex?: number;
        currentSceneId?: VNID;
        currentCommands?: any[];
        commandStack?: any[];
        pendingUIActions?: PlayerState['pendingUIActions'];
    };
    writtenVariableIds?: VNID[];
    stagePatch?: (prev: StageState) => Partial<StageState>;
    uiStatePatch?: (prev: PlayerState['uiState']) => Partial<PlayerState['uiState']>;
    delay?: number;
    callback?: () => void;
    goTo?: { scene: VNID; keepStage?: boolean; ignoreConditions?: boolean } | { label: string } | { event: VNID; arguments: Record<string, string | number | boolean> };
}

export interface NavigationResult {
    sceneId: VNID;
    commands: any[];
}
