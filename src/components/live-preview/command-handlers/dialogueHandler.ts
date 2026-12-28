
import type { ActionDialogueContent } from '../../../features/dialogue-actions/contracts';
import { DialogueCommand } from '../../../features/scene/types';
import { VNTypingBlip } from '../../../features/character/types';
import { CommandContext, CommandResult } from './types';
import { resolveCommandCharacterId, resolvePlayerCharacterName } from '../../../utils/playerCharacter';
import { resolveCharacterDisplayName } from '../../../utils/variableInterpolation';
import { DEFAULT_PAUSE_MS, processDialogueText } from '../dialogueTextCodes';
import { addToLine } from '../runtime/addedLine';
import { resolvedTextEffectFields } from '../../../features/dialogue-effects/model';

export const handleDialogue = (
    command: DialogueCommand,
    context: CommandContext
): CommandResult => {
    const prepared = prepareDialogue(command, context);
    const { voiceAudioId, blip } = prepared;

    if (voiceAudioId) {
        const voiceVol = context.settings.voiceVolume ?? 1;
        if (context.playVoice) context.playVoice(voiceAudioId, voiceVol);
        else context.playSound(voiceAudioId, voiceVol);
    }

    if (command.append) {
        return {
            advance: false,
            uiStatePatch: (prev) => {
                const prevDialogue = prev.dialogue;
                if (!prevDialogue) {
                    return {
                        isWaitingForInput: true,
                        dialogue: { ...prepared, ...(command.id ? { lineId: command.id } : {}) },
                    };
                }
                const { from, ...joined } = addToLine(prevDialogue, command);
                return {
                    isWaitingForInput: true,
                    dialogue: {
                        ...prevDialogue,
                        ...joined,
                        appendRevealFrom: from,
                        appendPauseMs: Math.max(0, (command.appendPause ?? DEFAULT_PAUSE_MS / 1000) * 1000),
                        voiceAudioId: voiceAudioId,
                        blip,
                        noPunctuationPauses: command.noPunctuationPauses,
                        timeLimit: command.timeLimit,
                        timeLimitLocked: command.timeLimitLocked,
                        showTimer: command.showTimer,
                        ...(command.id ? { lineId: command.id } : {}),
                    },
                };
            },
        };
    }

    return {
        advance: false,
        updates: {
            uiState: {
                isWaitingForInput: true,
                dialogue: { ...prepared, ...(command.id ? { lineId: command.id } : {}) },
            }
        }
    };
};

export const shownCharacterName = (char: any, vars: CommandContext['playerState']['variables'], project: CommandContext['project']) => {
    const { cleanText, effectSpans } = processDialogueText(char?.name || '', s => resolveCharacterDisplayName(s, vars, project) || '', char?.nameTextEffectGroups);
    return { characterName: cleanText || 'Narrator', ...(effectSpans.length ? { nameEffectSpans: effectSpans } : {}) };
};

export const prepareDialogue = (
    command: ActionDialogueContent,
    context: Pick<CommandContext, 'project' | 'runtimeVariables'> & { playerState: Pick<CommandContext['playerState'], 'variables'> },
) => {
    const { project } = context;
    const resolvedCharacterId = resolveCommandCharacterId(command, project, context.playerState.variables) || command.characterId;
    const char = resolvedCharacterId ? project.characters[resolvedCharacterId] : null;
    const playerName = command.characterSource === 'player'
        ? resolvePlayerCharacterName(project, context.playerState.variables)
        : null;

    const voiceAudioId = command.voiceDisabled ? null : command.voiceAudioId || char?.defaultVoiceId || null;

    const textEffect = command.textEffectDisabled ? undefined : command.textEffect || char?.textEffect || undefined;

    const blip: VNTypingBlip | null =
        command.typingBlip === 'silent' ? null
        : (command.typingBlip as VNTypingBlip | undefined) ?? (voiceAudioId ? null : char?.typingBlip) ?? null;

    return freshDialogue(command, context, { playerName, char, resolvedCharacterId, voiceAudioId, textEffect, blip });
};

const freshDialogue = (
    command: ActionDialogueContent,
    context: Pick<CommandContext, 'project' | 'runtimeVariables'> & { playerState: Pick<CommandContext['playerState'], 'variables'> },
    r: { playerName: string | null; char: any; resolvedCharacterId: string | null; voiceAudioId: string | null; textEffect: any; blip: VNTypingBlip | null }
) => {
    const vars = context.runtimeVariables ?? context.playerState.variables;
    const name: ReturnType<typeof shownCharacterName> = r.playerName ? { characterName: r.playerName } : shownCharacterName(r.char, vars, context.project);
    return {
    text: command.text,
    ...(command.textEffectGroups !== undefined ? {textEffectGroups:command.textEffectGroups} : {}),
    ...name,
    ...(r.char?.nameTextEffect ? { nameTextEffect: r.char.nameTextEffect } : {}),
    ...(r.char?.nameTextEffects !== undefined ? { nameTextEffects: r.char.nameTextEffects } : {}),
    ...((command.textEffectGroups !== undefined || r.char?.nameTextEffectGroups !== undefined || command.textEffects !== undefined || r.char?.textEffects !== undefined || r.char?.nameTextEffects !== undefined || context.project.ui.dialogueNameMentions?.enabled && Object.values(context.project.characters).some(c => c.nameTextEffects !== undefined || c.nameTextEffectGroups !== undefined)) ? { textEffectKey: crypto.randomUUID() } : {}),
    characterColor: r.char?.color || '#FFFFFF',
    characterId: r.resolvedCharacterId || null,
    voiceAudioId: r.voiceAudioId,
    ...resolvedTextEffectFields(command, r.char),
    textboxThemeId: command.textboxThemeId ?? null,
    ...(command.thought ? { thought: true } : {}),
    ...((command as any).keepOnScreen ? { keepOnScreen: true } : {}),
    textSpeed: command.textSpeed,
    timeLimit: command.timeLimit,
    timeLimitLocked: command.timeLimitLocked,
    showTimer: command.showTimer,
    blip: r.blip,
    noPunctuationPauses: command.noPunctuationPauses,
    };
};
