import type { DialogueCommand } from '../scene/types';
import type { RuntimeOwner } from '../player-controls/types';
import type { TextEffectStack } from '../dialogue-effects/model';

export type ActionDialogueContent = Pick<DialogueCommand,
    'characterId' | 'characterSource' | 'text' | 'textEffectGroups' | 'voiceAudioId' | 'voiceDisabled' | 'textEffect' |
    'textEffectDisabled' | 'textboxThemeId' | 'thought' | 'textSpeed' | 'timeLimit' | 'timeLimitLocked' |
    'showTimer' | 'typingBlip' | 'noPunctuationPauses'> & { textEffects?: TextEffectStack; showInHistory?: boolean };
export interface DialogueRequest {
    id: string; runId: string; actionId: string; owner: RuntimeOwner; content: ActionDialogueContent;
    menuOnly?: boolean;
}
export interface DialoguePresentation {
    speaker: string; text: string; characterId?: string | null; voiceAudioId?: string | null;
    textboxThemeId?: string | null;
}
export interface ActiveDialogue {
    request: DialogueRequest; presentation: DialoguePresentation;
    revealed: number; elapsedMs: number; voiceTime: number; phase: 'revealing' | 'reading';
}
export interface ActionDialogueSnapshot { version: 1; active?: ActiveDialogue; queue: DialogueRequest[]; }
