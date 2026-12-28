
import { useState, useEffect, useCallback, useRef } from 'react';
import { TweenManager, TweenableProperties, TweenTargetType } from '../systems/tweenManager';

export function useTween(
    targetId: string,
    targetType: TweenTargetType
): TweenableProperties | null {
    const [values, setValues] = useState<TweenableProperties | null>(
        () => TweenManager.getCurrentValues(targetId, targetType)
    );
    const targetIdRef = useRef(targetId);
    const targetTypeRef = useRef(targetType);
    targetIdRef.current = targetId;
    targetTypeRef.current = targetType;

    useEffect(() => {
        const unsubscribe = TweenManager.subscribe((tweens) => {
            let found: TweenableProperties | null = null;
            for (const tween of tweens.values()) {
                if (tween.targetId === targetIdRef.current && tween.targetType === targetTypeRef.current && !tween.finished) {
                    found = tween.current;
                    break;
                }
            }
            if (found === null) {
                found = TweenManager.getCurrentValues(targetIdRef.current, targetTypeRef.current);
            }
            setValues((prev) => {
                if (found === null && prev === null) return prev;
                return found;
            });
        });

        return unsubscribe;
    }, []);

    useEffect(() => {
        setValues(TweenManager.getCurrentValues(targetId, targetType));
    }, [targetId, targetType]);

    return values;
}
