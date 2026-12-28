import type { VNProject, VNCompanyLogo, LogoTransition } from '../types/project';
import { resolveVideoTrim } from './videoTrim';

export function resolveCompanyLogoMedia(project: VNProject, logo: VNCompanyLogo) {
    const id = logo.assetId;
    const asset = id ? project.videos?.[id] || project.images?.[id] || project.backgrounds?.[id] : undefined;
    const video = !!asset && (!!(asset as any).videoUrl || !!(asset as any).isVideo);
    const url = asset ? (video ? (asset as any).videoUrl || (asset as any).imageUrl : (asset as any).imageUrl) : undefined;
    return { url: url as string | undefined, video, trim: resolveVideoTrim(logo, asset as any) };
}

export function logoTransitionFrames(kind: LogoTransition = 'fade', exiting = false): Keyframe[] {
    const shown: Keyframe = { opacity: 1, transform: 'none', clipPath: 'inset(0)' };
    let hidden: Keyframe;
    switch (kind) {
        case 'none': return [shown, shown];
        case 'slide-left': hidden = { ...shown, transform: 'translateX(-100%)' }; break;
        case 'slide-right': hidden = { ...shown, transform: 'translateX(100%)' }; break;
        case 'slide-up': hidden = { ...shown, transform: 'translateY(-100%)' }; break;
        case 'slide-down': hidden = { ...shown, transform: 'translateY(100%)' }; break;
        case 'zoom': hidden = { ...shown, opacity: 0, transform: 'scale(0.65)' }; break;
        case 'wipe': hidden = { ...shown, clipPath: 'inset(0 100% 0 0)' }; break;
        default: hidden = { ...shown, opacity: 0 };
    }
    return exiting ? [shown, hidden] : [hidden, shown];
}

export function companyLogoIssues(project: VNProject): string[] {
    const logo = project.buildOptions?.companyLogo;
    if (!logo?.enabled) return [];
    const media = resolveCompanyLogoMedia(project, logo);
    const issues: string[] = [];
    if (!media.url) issues.push('Choose an image or video for the company logo, or turn the logo screen off.');
    for (const [key, min, max] of [ ['duration', 0, 3600], ['transitionInDuration', 0, 60], ['transitionOutDuration', 0, 60], ['opacity', 0, 1], ['volume', 0, 1], ['width', 1, 100], ['height', 1, 100], ['x', 0, 100], ['y', 0, 100], ['rotation', -360, 360] ] as const) {
        const n = logo[key];
        if (n !== undefined && (!Number.isFinite(n) || n < min || n > max)) issues.push(`Company logo ${key} must be between ${min} and ${max}.`);
    }
    if (media.video && ((media.trim.start != null && (!Number.isFinite(media.trim.start) || media.trim.start < 0)) || (media.trim.end != null && (!Number.isFinite(media.trim.end) || media.trim.end <= (media.trim.start ?? 0))))) {
        issues.push('Company logo video trim must end after its start, in seconds.');
    }
    return issues;
}
