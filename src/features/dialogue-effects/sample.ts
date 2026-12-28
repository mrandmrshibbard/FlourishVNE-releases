import type { VNProject } from '../../types/project';
import type { VNCharacter } from '../character/types';
import { processDialogueText } from '../../components/live-preview/dialogueTextCodes';
import type { AnimatedDialogueTextProps } from '../../components/live-preview/AnimatedDialogueText';
import { interpolateVariables } from '../../utils/variableInterpolation';
import { mentionGroupsOf, compileNameMentions, mentionEffectOf, subtractOverlaps } from '../../utils/nameMentions';
import { compileGlossary } from '../../utils/glossaryMatcher';
import { cssFontFamily, extractTextGradientStyle, fontSettingsToStyle } from '../../utils/styleUtils';
import { resolveCommandCharacterId } from '../../utils/playerCharacter';
import type { DialogueCommand } from '../scene/types';

export const effectSampleVariables = (project: VNProject) => Object.fromEntries(Object.values(project.variables).map(v => [v.id, v.defaultValue]));
export function effectSampleCharacter(project: VNProject, command: DialogueCommand) {
    const id = resolveCommandCharacterId(command, project, effectSampleVariables(project)) || command.characterId;
    return id ? project.characters[id] : undefined;
}
export function prepareEffectSample(project: VNProject, character: VNCharacter | undefined, raw: string, name = false, groups?: import('./groups').TextEffectGroups) {
    const variables = effectSampleVariables(project);
    const parsed = processDialogueText(raw, text => interpolateVariables(text, variables, project), groups ?? (name ? character?.nameTextEffectGroups : undefined));
    const font = name ? project.ui.dialogueNameFont : project.ui.dialogueTextFont;
    const style = { ...fontSettingsToStyle(font),
        ...(!name && character?.fontFamily ? { fontFamily: cssFontFamily(character.fontFamily) } : {}),
        ...(!name && character?.fontSize ? { fontSize: character.fontSize } : {}),
        ...(!name && character?.fontWeight ? { fontWeight: character.fontWeight } : {}),
        ...(!name && character?.fontItalic ? { fontStyle: 'italic' } : {}),
        ...(name && character?.color && character.color !== '#FFFFFF' ? { color: character.color } : {}),
    };
    const glossaryMatches: AnimatedDialogueTextProps['glossaryMatches'] = name ? [] : (compileGlossary(project.glossary)?.findMatches(parsed.cleanText) ?? []).map(m => ({ ...m,
        color: project.glossary?.entries[m.entryId]?.color || project.glossary?.settings?.defaultColor || '#7ee7ff', style: project.glossary?.settings?.highlightStyle || 'underline' }));
    const cfg = project.ui.dialogueNameMentions;
    const mentionSpans: AnimatedDialogueTextProps['mentionSpans'] = !name && cfg?.enabled ? subtractOverlaps(compileNameMentions(project.characters, variables, project)?.findMatches(parsed.cleanText) ?? [], glossaryMatches).map(m => {
        const c = project.characters[m.id];
        return { start: m.start, end: m.end, groupSpans: mentionGroupsOf(c,variables,project,m.start), ...(cfg.useColor !== false && c?.color ? { color: c.color } : {}),
            ...(cfg.useFont !== false && c?.fontFamily ? { fontFamily: cssFontFamily(c.fontFamily) } : {}), ...(cfg.bold ? { bold: true } : {}),
            ...(c?.nameTextEffects !== undefined ? { effects: c.nameTextEffects } : {}), ...(mentionEffectOf(c) ? { effect: mentionEffectOf(c) } : {}) };
    }) : [];
    return { text: parsed.cleanText, style, props: { fullText: parsed.cleanText, fullLength: parsed.cleanText.length, sizeSpans: parsed.sizeSpans,
        effectSpans: [...parsed.effectSpans, ...mentionSpans.filter(m => m.effect).map(m => ({ start: m.start, end: m.end, effect: m.effect!.type, speed: m.effect!.speed, intensity: m.effect!.intensity }))],
        mentionSpans, glossaryMatches, gradientStyle: extractTextGradientStyle(font) || undefined } satisfies Partial<AnimatedDialogueTextProps>, hasInline: parsed.effectSpans.length > 0 };
}
