
export interface FitSize { width: number; height: number; }

export interface ContentBoxInsets { left: number; top: number; right: number; bottom: number; }

export interface FitPlacement { scale: number; x: number; y: number; }

export function computeCharacterFitPlacement(mode: 'height' | 'width', stage: FitSize, box?: ContentBoxInsets): FitPlacement {
    const top = box?.top ?? 0, bottom = box?.bottom ?? 0, left = box?.left ?? 0, right = box?.right ?? 0;
    const visH = Math.max(0.05, 1 - top - bottom);
    const visW = Math.max(0.05, 1 - left - right);
    const sw = stage.width || 1, sh = stage.height || 1;
    const wL = ((0.9 * sh * 0.75) / sw) * 100;
    const heightScale = 1 / (0.9 * visH);
    let scale = mode === 'height' ? heightScale : Math.min(100 / (visW * wL), heightScale);
    scale = Math.max(0.1, Math.min(3, scale));
    const y = 10 + 90 * bottom * scale;
    const x = 50 - wL / 2 - (wL * scale * (left - right)) / 2;
    const r2 = (n: number) => Math.round(n * 100) / 100;
    return { scale: r2(scale), x: r2(x), y: r2(y) };
}

export function computeCharacterFitScale(mode: 'height' | 'width', stage: FitSize, _box?: ContentBoxInsets): number {
    const clamp = (s: number) => Math.round(Math.max(0.1, Math.min(3, s)) * 100) / 100;
    const heightScale = 1 / 0.9;
    if (mode === 'height') return clamp(heightScale);
    const sw = stage.width || 1;
    const sh = stage.height || 1;
    const baseWidthPx = 0.9 * sh * (3 / 4);
    const widthScale = baseWidthPx > 0 ? sw / baseWidthPx : 1;
    return clamp(Math.min(widthScale, heightScale));
}
