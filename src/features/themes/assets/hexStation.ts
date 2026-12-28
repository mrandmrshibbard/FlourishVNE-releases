import background from './hex-station/background.webp?inline';
import button from './hex-station/button.webp?inline';
import buttonHover from './hex-station/button_hover.webp?inline';
import windowFrame from './hex-station/window.webp?inline';
import namebar from './hex-station/namebar.webp?inline';
import checkOn from './hex-station/check_on.webp?inline';
import checkOff from './hex-station/check_off.webp?inline';
import octagon from './hex-station/octagon.webp?inline';
import type { ThemePicture } from '../types';

const pictures: Record<string, ThemePicture> = {
    background: { name: 'Hex Station background', dataUrl: background, collection: 'backgrounds' },
    button: { name: 'Hex Station button', dataUrl: button, collection: 'images' },
    buttonHover: { name: 'Hex Station button (hover)', dataUrl: buttonHover, collection: 'images' },
    window: { name: 'Hex Station text box', dataUrl: windowFrame, collection: 'images' },
    namebar: { name: 'Hex Station name bar', dataUrl: namebar, collection: 'images' },
    checkOn: { name: 'Hex Station check (on)', dataUrl: checkOn, collection: 'images' },
    checkOff: { name: 'Hex Station check (off)', dataUrl: checkOff, collection: 'images' },
    octagon: { name: 'Hex Station slider handle', dataUrl: octagon, collection: 'images' },
};
export default pictures;
