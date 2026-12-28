import type { VNProject } from '../types/project';
import {isInteractiveElement} from './interactiveElements';

export function screenParallaxScale(depth: number | undefined, intensity: number | undefined, width: number, height: number): number {
    if (!depth) return 1;
    return 1 + 2 * depth * 40 * Math.max(1, intensity ?? 1) * 1.1 / Math.min(width || 1280, height || 720);
}

export function screenBackgroundAsset(project: VNProject, background: { type: string; assetId?: string | null }) {
    const id = background.type !== 'color' ? background.assetId : undefined;
    return id ? project.backgrounds[id] || project.images[id] || project.videos[id] : undefined;
}

export function screenBackgroundIsVideo(project: VNProject, background: { type: string; assetId?: string | null }): boolean {
    const asset = screenBackgroundAsset(project, background) as any;
    return background.type === 'video' || !!(asset?.isVideo || asset?.videoUrl);
}

export function changeScreenBackgroundType(background: any, type: 'color' | 'image' | 'video') {
    return { ...background, type, ...(type === 'color' ? { value: background.value ?? '#000000' } : { assetId: background.assetId ?? null }) };
}

export function screenElementVideoSettings(element: any, authored: boolean) {
    const result={...element.background};
    if(authored && isInteractiveElement(element)) {
        for(const [from,to] of [['videoLoop','loop'],['videoMuted','muted'],['videoTrimStart','trimStart'],['videoTrimEnd','trimEnd']]) {
            if(element[from] !== undefined) result[to]=element[from];
        }
    }
    return result;
}
