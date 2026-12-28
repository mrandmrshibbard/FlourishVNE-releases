import background from './paper-sunrise/background.webp?inline';
import brush from './paper-sunrise/brush.webp?inline';
import brushHover from './paper-sunrise/brush_hover.webp?inline';
import starIdle from './paper-sunrise/star_idle.png?inline';
import starSelected from './paper-sunrise/star_selected.png?inline';
import starOn from './paper-sunrise/star_on.png?inline';
import barEmpty from './paper-sunrise/bar_empty.png?inline';
import slotHover from './paper-sunrise/slot_hover.png?inline';
import textbox from './paper-sunrise/textbox.webp?inline';
import type { ThemePicture } from '../types';

const pictures: Record<string, ThemePicture> = {
    background: { name: 'Paper Sunrise background', dataUrl: background, collection: 'backgrounds' },
    brush: { name: 'Paper Sunrise brush', dataUrl: brush, collection: 'images' },
    brushHover: { name: 'Paper Sunrise brush (hover)', dataUrl: brushHover, collection: 'images' },
    starIdle: { name: 'Paper Sunrise star', dataUrl: starIdle, collection: 'images' },
    starSelected: { name: 'Paper Sunrise star (light)', dataUrl: starSelected, collection: 'images' },
    starOn: { name: 'Paper Sunrise star (on)', dataUrl: starOn, collection: 'images' },
    barEmpty: { name: 'Paper Sunrise slider bar', dataUrl: barEmpty, collection: 'images' },
    slotHover: { name: 'Paper Sunrise slot frame', dataUrl: slotHover, collection: 'images' },
    textbox: { name: 'Paper Sunrise text box', dataUrl: textbox, collection: 'images' },
};
export default pictures;
