import background from './storybook/background.webp?inline';
import oldNewspaper from './storybook/OldNewspaperTypes-Regular.ttf?inline';
import type { ThemeFont, ThemePicture } from '../types';

export const pictures: Record<string, ThemePicture> = {
    background: { name: 'Storybook background', dataUrl: background, collection: 'backgrounds' },
};
export const fonts: ThemeFont[] = [
    { family: 'OldNewspaper Types', name: 'OldNewspaper Types', fileName: 'OldNewspaperTypes-Regular.ttf', dataUrl: oldNewspaper },
];
