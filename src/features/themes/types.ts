import type { UIAsset, VNProjectUI, VNUIStyles, VNUIScreen } from '../ui/types';

export interface ThemeFont { family: string; name: string; fileName: string; dataUrl: string }

export interface ThemePicture { name: string; dataUrl: string; collection: 'images' | 'backgrounds' }

export interface ThemeLook {
    background: VNUIScreen['background'];
    styles: VNUIStyles;
    inGame: Partial<VNProjectUI>;
}

export interface UITheme {
    id: string;
    nameKey: string; name: string;
    descriptionKey: string; description: string;
    kind: 'full' | 'color';
    swatches: { background: string; panel: string; accent: string; text: string; button: string; buttonText: string };
    loadPictures?: () => Promise<Record<string, ThemePicture>>;
    loadFonts?: () => Promise<ThemeFont[]>;
    build: (picture: (key: string) => UIAsset | null) => ThemeLook;
}
