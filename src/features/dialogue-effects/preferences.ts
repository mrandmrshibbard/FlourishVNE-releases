import { useEffect, useState } from 'react';
import type { FeedbackPreferences } from '../pointer-feedback/model';
export function textMotionPreference(choice: FeedbackPreferences['particleMotion'], reduced: boolean): 'full' | 'reduced' | 'off' {
    return choice === 'off' ? 'off' : choice === 'full' ? 'full' : choice === 'reduced' || reduced ? 'reduced' : 'full';
}
export function useTextMotionPreference(choice?: FeedbackPreferences['particleMotion']) {
    const [reduced, setReduced] = useState(() => window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ?? false);
    useEffect(() => {
        const media = window.matchMedia?.('(prefers-reduced-motion: reduce)'), update = () => setReduced(!!media?.matches);
        media?.addEventListener('change', update); return () => media?.removeEventListener('change', update);
    }, []);
    return textMotionPreference(choice, reduced);
}
