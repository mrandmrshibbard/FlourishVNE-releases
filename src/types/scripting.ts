
import { VNID } from './index';

export interface VNScript {
    id: VNID;
    name: string;
    description?: string;
    code: string;
    createdAt: string;
    updatedAt: string;
    trigger: ScriptTrigger;
    enabled: boolean;
    params?: ScriptParam[];
}

export interface ScriptParam {
    id: VNID;
    name: string;
    type: 'string' | 'number' | 'boolean';
    defaultValue: string | number | boolean;
    description?: string;
}

export type ScriptTrigger = 'command' | 'onSceneEnter' | 'onSceneExit' | 'global';

export interface ScriptAPI {
    getVariable: (nameOrId: string) => string | number | boolean | undefined;
    setVariable: (nameOrId: string, value: string | number | boolean) => void;
    getAllVariables: () => Record<string, string | number | boolean>;
    getVariables: () => Record<string, string | number | boolean>;
    getScenes: () => string[];
    getCharacters: () => Array<{ id: string; name: string }>;

    getItemCount: (nameOrId: string) => number;
    hasItem: (nameOrId: string) => boolean;
    addItem: (nameOrId: string, amount?: number) => void;
    removeItem: (nameOrId: string, amount?: number) => void;
    getItems: () => Array<{ id: string; name: string; count: number }>;

    showDialogue: (characterName: string, text: string) => void;
    jumpToScene: (nameOrId: string, options?: SceneJumpOptions) => void;
    jumpToLabel: (labelId: string) => void;
    runScript: (nameOrId: string, args?: Record<string, string | number | boolean>) => void | Promise<void>;
    callCommonEvent: (nameOrId: string, args?: Record<string, string | number | boolean>) => void;

    showCharacter?: (idOrName: string, opts?: { expression?: string; position?: string | { x: number; y: number }; transition?: string; duration?: number }) => Promise<void>;
    hideCharacter?: (idOrName: string, opts?: { transition?: string; duration?: number }) => Promise<void>;
    setBackground?: (idOrName: string, opts?: { transition?: string; duration?: number }) => Promise<void>;
    showImage?: (idOrName: string, opts?: { x?: number; y?: number; width?: number; height?: number; transition?: string; duration?: number }) => Promise<void>;

    shakeScreen?: (opts?: { intensity?: number; duration?: number }) => Promise<void>;
    flashScreen?: (opts?: { color?: string; duration?: number }) => Promise<void>;
    tintScreen?: (color: string, opts?: { duration?: number }) => Promise<void>;
    panZoom?: (opts?: { zoom?: number; panX?: number; panY?: number; duration?: number }) => Promise<void>;
    resetScreenEffects?: (opts?: { duration?: number }) => Promise<void>;
    spawnParticles?: (opts?: Record<string, any>) => Promise<void>;
    stopParticles?: (opts?: Record<string, any>) => Promise<void>;
    tween?: (opts?: Record<string, any>) => Promise<void>;

    dialogue?: (speaker: string, text: string) => Promise<void>;
    choice?: (options: Array<string | { text: string }>) => Promise<number>;
    textInput?: (prompt: string, opts?: { placeholder?: string; variable?: string }) => Promise<string>;

    runCommand?: (type: string, params?: Record<string, any>) => Promise<any>;
    ui?: (actionType: string, params?: Record<string, any>) => void;

    goToScreen?: (screenIdOrName: string) => void;
    toggleScreen?: (screenIdOrName: string) => void;
    returnToGame?: () => void;
    showElement?: (elementId: string) => void;
    hideElement?: (elementId: string) => void;
    changeImage?: (elementId: string, imageIdOrName: string) => void;
    playAnimation?: (elementId: string, animation: string, duration?: number) => void;
    saveGame?: (slot?: number) => void;
    loadGame?: (slot?: number) => void;
    quitToTitle?: () => void;
    exitGame?: () => void;
    openURL?: (url: string, newTab?: boolean) => void;

    setCharacterLayer?: (idOrName: string, opts?: Record<string, any>) => Promise<void>;
    showText?: (text: string, opts?: Record<string, any>) => Promise<void>;
    hideText?: (opts?: Record<string, any>) => Promise<void>;
    hideImage?: (idOrName: string) => Promise<void>;
    stopSFX?: (idOrName: string, fadeDuration?: number) => Promise<void>;
    lightning?: (opts?: Record<string, any>) => Promise<void>;
    fireworks?: (opts?: Record<string, any>) => Promise<void>;
    flashlight?: (opts?: Record<string, any>) => Promise<void>;
    flashlightOff?: () => Promise<void>;
    spotlight?: (opts?: Record<string, any>) => Promise<void>;
    spotlightOff?: () => Promise<void>;
    screenOverlay?: (effectType: string, opts?: Record<string, any>) => Promise<void>;
    creditRoll?: (opts?: Record<string, any>) => Promise<void>;
    playMovie?: (idOrName: string, opts?: Record<string, any>) => Promise<void>;
    stopMovie?: () => Promise<void>;

    playSFX: (nameOrId: string, volume?: number) => void;
    playMusic: (nameOrId: string, loop?: boolean, volume?: number) => void;
    stopMusic: (fadeDuration?: number) => void;

    log: (...args: any[]) => void;
    notify: (message: string, type?: 'info' | 'success' | 'warning' | 'error') => void;

    currentScene: string;
    currentSceneId: string;

    args: Record<string, string | number | boolean>;

    wait: (seconds: number) => Promise<void>;

    random: (min: number, max: number) => number;

    clamp: (value: number, min: number, max: number) => number;
    lerp: (start: number, end: number, t: number) => number;

    math: {
        clamp: (value: number, min: number, max: number) => number;
        lerp: (start: number, end: number, t: number) => number;
        randomFloat: (min: number, max: number) => number;
    };
}

export interface ScriptExecutionResult {
    success: boolean;
    error?: string;
    stack?: string;
    returnValue?: any;
    variableChanges?: Record<string, string | number | boolean>;
    navigationRequest?: {
        type: 'scene' | 'label';
        target: string;
    } & SceneJumpOptions;
    duration: number;
}

export interface ScriptValidationResult {
    isValid: boolean;
    errors: ScriptValidationError[];
    warnings: ScriptValidationError[];
}

export interface ScriptValidationError {
    line: number;
    column: number;
    message: string;
    severity: 'error' | 'warning';
}

export interface SceneJumpOptions {
    keepStage?: boolean;
    ignoreConditions?: boolean;
}
