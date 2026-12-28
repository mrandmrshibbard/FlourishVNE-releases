export interface ResolvedVideoTrim { start?: number; end?: number; }

type TrimSource = { trimStart?: number; trimEnd?: number } | null | undefined;

export function resolveVideoTrim(perUse?: TrimSource, asset?: TrimSource): ResolvedVideoTrim {
    return {
        start: perUse?.trimStart ?? asset?.trimStart,
        end: perUse?.trimEnd ?? asset?.trimEnd,
    };
}
