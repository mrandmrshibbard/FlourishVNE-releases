import background from './sweetheart/background.webp?inline';
import heartOn from './sweetheart/heart_on.png?inline';
import heartOff from './sweetheart/heart_off.png?inline';
import momo from './sweetheart/MomoSignature-Regular.woff2?inline';
import quicksand from './sweetheart/Quicksand-Bold.ttf?inline';
import type { ThemeFont, ThemePicture } from '../types';

export const pictures: Record<string, ThemePicture> = {
    background: { name: 'Sweetheart background', dataUrl: background, collection: 'backgrounds' },
    heartOn: { name: 'Sweetheart heart', dataUrl: heartOn, collection: 'images' },
    heartOff: { name: 'Sweetheart heart (outline)', dataUrl: heartOff, collection: 'images' },
};
export const fonts: ThemeFont[] = [
    { family: 'Momo Signature', name: 'Momo Signature', fileName: 'MomoSignature-Regular.woff2', dataUrl: momo },
    { family: 'Quicksand', name: 'Quicksand Bold', fileName: 'Quicksand-Bold.ttf', dataUrl: quicksand },
];
