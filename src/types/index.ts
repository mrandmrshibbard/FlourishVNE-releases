export type VNID = string;
export type VNPositionPreset = 'left' | 'center' | 'right' | 'off-left' | 'off-right';
export interface VNPositionCustom {
    x: number;
    y: number;
}
export type VNPosition = VNPositionPreset | VNPositionCustom;
export interface VNContentBox { left: number; top: number; right: number; bottom: number; }
export type VNTransition = 'fade' | 'dissolve' | 'slide' | 'iris-in' | 'wipe-right' | 'instant' | 'cross-fade';
export type VNSceneTransition = 'fade' | 'dissolve' | 'iris-out' | 'wipe-right' | 'slide-left' | 'instant';

export * from './context-panels';

export * from './screen-effects';
