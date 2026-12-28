import { useEffect, useState } from 'react';
import type { FeedbackPreferences } from './model';
export function particleMotionScale(choice: FeedbackPreferences['particleMotion'], reduced: boolean) {
    return choice === 'off' ? 0 : choice === 'full' ? 1 : choice === 'reduced' || reduced ? .2 : 1;
}
export function useParticleMotion(choice?: FeedbackPreferences['particleMotion']) {
    const [reduced, setReduced] = useState(() => window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false);
    useEffect(() => { const media = window.matchMedia?.('(prefers-reduced-motion: reduce)'); const change = () => setReduced(!!media?.matches); media?.addEventListener('change', change); return () => media?.removeEventListener('change', change); }, []);
    return particleMotionScale(choice, reduced);
}
