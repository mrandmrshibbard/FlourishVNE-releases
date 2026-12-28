import { isFinger } from '../../../utils/capturePointer';

let touchedAt = -Infinity;
if (typeof window !== 'undefined') for (const kind of ['pointerdown', 'pointerup'] as const)
    window.addEventListener(kind, e => { if (isFinger(e)) touchedAt = Date.now(); }, true);

export const onlyATap = () => Date.now() - touchedAt < 700;
