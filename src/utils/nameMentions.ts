import { compileNeedles, NeedleMatch } from './glossaryMatcher';
import { resolveCharacterDisplayName } from './variableInterpolation';
import { stripDialogueTextCodes, processDialogueText } from '../components/live-preview/dialogueTextCodes';

export function mentionGroupsOf(char: {name?:string;nameTextEffectGroups?:import('../features/dialogue-effects/groups').TextEffectGroups} | undefined, variables: Record<string,string|number|boolean>, project: any, start: number) {
    if(!char?.nameTextEffectGroups)return undefined;
    return processDialogueText(char.name??'',s=>resolveCharacterDisplayName(s,variables,project)||'',char.nameTextEffectGroups).effectSpans
        .filter(s=>s.group).map(s=>({...s,start:s.start+start,end:s.end+start}));
}

export interface CompiledNameMentions {
    findMatches(text: string): NeedleMatch[];
}

export function compileNameMentions(
    characters: Record<string, { id: string; name?: string; nameTextEffectGroups?: import('../features/dialogue-effects/groups').TextEffectGroups } | undefined> | undefined,
    variables: Record<string, string | number | boolean>,
    project: unknown,
): CompiledNameMentions | null {
    if (!characters) return null;
    const specs: Array<{ needle: string; id: string }> = [];
    for (const c of Object.values(characters)) {
        if (!c?.id) continue;
        const resolved = resolveCharacterDisplayName(stripDialogueTextCodes(c.name || '', c.nameTextEffectGroups), variables, project as any).trim();
        if (resolved.length < 2) continue;
        specs.push({ needle: resolved, id: c.id });
    }
    if (specs.length === 0) return null;
    return compileNeedles(specs);
}

export function mentionEffectOf(
    char: { name?: string; nameTextEffect?: { type: string; speed?: number; intensity?: number }; nameTextEffects?: unknown } | undefined,
): { type: string; speed?: number; intensity?: number } | undefined {
    if (!char) return undefined;
    if (char.nameTextEffects !== undefined) return undefined;
    if (char.nameTextEffect?.type && char.nameTextEffect.type !== 'none') return char.nameTextEffect;
    const spans = processDialogueText(char.name || '', s => s).effectSpans;
    if (!spans.length) return undefined;
    return { type: spans[0].effect, ...(spans[0].intensity !== undefined ? { intensity: spans[0].intensity } : {}) };
}

export function subtractOverlaps(
    mentions: NeedleMatch[],
    reserved: Array<{ start: number; end: number }>,
): NeedleMatch[] {
    if (!mentions.length || !reserved.length) return mentions;
    return mentions.filter(m => !reserved.some(r => m.start < r.end && r.start < m.end));
}
