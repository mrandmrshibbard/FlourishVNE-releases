
export type ImportSourceKind = 'files' | 'ora' | 'psd' | 'sheet';

export interface Rect { x: number; y: number; w: number; h: number }

export type WarnCode =
    | 'color-mode' | 'bit-depth'
    | 'layer-effects' | 'adjustment-layer' | 'blend-mode' | 'clipping-mask' | 'layer-mask'
    | 'no-alpha' | 'size-mismatch' | 'aspect-mismatch' | 'empty-layer' | 'parse';

export interface ImportWarning {
    code: WarnCode;
    severity: 'info' | 'warn' | 'error';
    message: string;
    layerName?: string;
}

export interface ImportedLayer {
    key: string;
    name: string;
    groupPath: string[];
    visible: boolean;
    opacity: number;
    blendMode: string;
    rect: Rect;
    order: number;

    getSource(): Promise<CanvasImageSource>;
    getThumbnail(maxPx?: number): Promise<string>;
    getAlphaMask?(): Promise<AlphaMask | null>;
    originalFile?: File;
    release(): void;

    warnings: ImportWarning[];
}

export interface AlphaMask {
    src: CanvasImageSource;
    rect: Rect;
    kind: 'luminance' | 'alpha';
    defaultColor?: 0 | 255;
}

export interface ImportedDoc {
    kind: ImportSourceKind;
    width: number;
    height: number;
    layers: ImportedLayer[];
    warnings: ImportWarning[];
    sheet?: {
        tags: Array<{ name: string; from: number; to: number; direction: 'forward' | 'reverse' | 'pingpong' }>;
        hasDurations: boolean;
        frameDurationsMs: number[];
    };
    dispose(): void;
}


export interface PlanVariant {
    key: string;
    name: string;
    include: boolean;
}

export interface PlanLayer {
    name: string;
    plannedName?: string;
    variants: PlanVariant[];
    mode: 'variants' | 'parts';
    ambiguous?: boolean;
}

export interface PlanExpression {
    name: string;
    include: boolean;
    selection: Record<string, string | null>;
    guesses?: string[];
}

export interface ImportPlan {
    doc: ImportedDoc;
    layers: PlanLayer[];
    expressions: PlanExpression[];
    resizeTo: { width: number; height: number } | null;
    addLayersToExistingExpressions: boolean;
}
