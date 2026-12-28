import background from './night-desk/background.webp?inline';
import starOn from './night-desk/star_on.png?inline';
import starOff from './night-desk/star_off.png?inline';
import type { ThemePicture } from '../types';

const pictures: Record<string, ThemePicture> = {
    background: { name: 'Night Desk background', dataUrl: background, collection: 'backgrounds' },
    starOn: { name: 'Night Desk star (on)', dataUrl: starOn, collection: 'images' },
    starOff: { name: 'Night Desk star (off)', dataUrl: starOff, collection: 'images' },
};
export default pictures;
