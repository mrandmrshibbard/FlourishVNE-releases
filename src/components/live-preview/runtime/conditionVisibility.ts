export interface ConditionVisibility {
    mount: boolean;
    style: {
        opacity?: number;
        pointerEvents?: 'none';
        transition?: string;
    };
}

export function conditionVisibilityOf(
    conditionsMet: boolean,
    element: { conditionTransition?: 'fade'; conditionTransitionDuration?: number },
): ConditionVisibility {
    if (element.conditionTransition !== 'fade') {
        return { mount: conditionsMet, style: {} };
    }
    const seconds = element.conditionTransitionDuration ?? 0.3;
    return {
        mount: true,
        style: {
            opacity: conditionsMet ? undefined : 0,
            ...(conditionsMet ? {} : { pointerEvents: 'none' as const }),
            transition: `opacity ${seconds}s ease`,
        },
    };
}
