import { useEffect, useRef } from 'react';
import { anyButtonDown } from './gamepadModel';

export function useAnyPadButton(active: boolean, onPress: () => void) {
    const latest = useRef(onPress); latest.current = onPress;
    useEffect(() => {
        if (!active || typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return;
        let frame = 0, wasDown = true;
        const loop = () => {
            const down = Array.from(navigator.getGamepads?.() ?? []).some(pad => anyButtonDown(pad));
            if (down && !wasDown) latest.current();
            wasDown = down;
            frame = requestAnimationFrame(loop);
        };
        frame = requestAnimationFrame(loop);
        return () => cancelAnimationFrame(frame);
    }, [active]);
}
