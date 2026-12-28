import { VNID } from '../../types';

export interface VNBackground {
    id: VNID;
    name: string;
    imageUrl?: string;
    videoUrl?: string;
    isVideo?: boolean;
    loop?: boolean;
    autoplay?: boolean;
    trimStart?: number;
    trimEnd?: number;
    path?: string;
    themeAsset?: string;
}
export interface VNImage {
    id: VNID;
    name: string;
    imageUrl?: string;
    videoUrl?: string;
    isVideo?: boolean;
    loop?: boolean;
    autoplay?: boolean;
    trimStart?: number;
    trimEnd?: number;
    path?: string;
    themeAsset?: string;
}
export interface VNAudio {
    id: VNID;
    name: string;
    audioUrl: string;
    path?: string;
    audioAdjust?: import('../scene/types').VNAudioAdjust;
    reversedAudioId?: VNID;
    reverseOf?: VNID;
}
export interface VNVideo {
    id: VNID;
    name: string;
    videoUrl: string;
    trimStart?: number;
    trimEnd?: number;
    path?: string;
}
