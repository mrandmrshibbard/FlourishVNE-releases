import { collectTranslatableText, type TextSite } from '../localization/walkTranslatable';
import { tokenizeDialogueText } from '../../components/live-preview/dialogueTextCodes';
import { characterEffectLabel, groupTagMatcher } from '../dialogue-effects/groups';
import { CommandType } from '../scene/types';
import { UIActionType } from '../../types/shared';
import type { VNProject } from '../../types/project';

export const READING_WORDS_PER_MINUTE = 200;

type Segmenter = { segment(text: string): Iterable<{ isWordLike?: boolean }> };
let segmenter: Segmenter | null | undefined;
const wordSegmenter = (): Segmenter | null => {
    if (segmenter === undefined) {
        const Seg = (Intl as unknown as { Segmenter?: new (l?: string, o?: { granularity: string }) => Segmenter }).Segmenter;
        segmenter = Seg ? new Seg(undefined, { granularity: 'word' }) : null;
    }
    return segmenter;
};

export function countWords(raw: string): number {
    if (!raw) return 0;
    let text = '';
    const plain = raw.replace(groupTagMatcher(), '');
    try {
        for (const token of tokenizeDialogueText(plain)) {
            if (token.kind === 'text') text += token.value;
            else if (token.kind === 'br') text += ' ';
        }
    } catch {
        text = plain;
    }
    text = text.replace(/\{[^{}]+\}(?=\{)/g, 'x ').replace(/\{[^{}]+\}/g, 'x');
    const seg = wordSegmenter();
    if (seg) {
        let n = 0;
        for (const part of seg.segment(text)) if (part.isWordLike) n++;
        return n;
    }
    return text.split(/\s+/).filter(w => /[\p{L}\p{N}]/u.test(w)).length;
}

export interface WordCountRow { id: string; name: string; words: number; lines: number }
export interface WordCounts {
    total: number;
    story: number;
    lines: number;
    scenes: WordCountRow[];
    events: WordCountRow[];
    speakers: WordCountRow[];
    otherWords: number;
    readingMinutes: number;
}

const getIn = (root: unknown, path: (string | number)[]): any =>
    path.reduce<any>((value, key) => (value == null ? undefined : value[key]), root);

function lineSpeaker(project: VNProject, site: TextSite): string | null {
    if (site.path[site.path.length - 1] !== 'text') return null;
    const holder = getIn(project, site.path.slice(0, -1));
    if (!holder || (holder.type !== CommandType.Dialogue && holder.type !== UIActionType.DisplayDialogue)) return null;
    if (holder.characterSource === 'player') return 'player';
    return holder.characterId || '';
}

export function countProjectWords(project: VNProject, names: { narrator: string; player: string }): WordCounts {
    const scenes = new Map<string, WordCountRow>();
    for (const [id, scene] of Object.entries(project.scenes ?? {})) scenes.set(id, { id, name: scene.name || id, words: 0, lines: 0 });
    const events = new Map<string, WordCountRow>();
    const speakers = new Map<string, WordCountRow>();
    let total = 0, lines = 0, otherWords = 0;
    for (const site of collectTranslatableText(project)) {
        const words = countWords(site.value);
        total += words;
        const speaker = lineSpeaker(project, site);
        if (speaker !== null) lines++;
        if (site.owner?.kind === 'scene') {
            const row = scenes.get(site.owner.id) ?? { id: site.owner.id, name: site.owner.label || site.owner.id, words: 0, lines: 0 };
            row.words += words;
            if (speaker !== null) row.lines++;
            scenes.set(site.owner.id, row);
        } else if (site.owner?.kind === 'event') {
            const row = events.get(site.owner.id) ?? { id: site.owner.id, name: site.owner.label || site.owner.id, words: 0, lines: 0 };
            row.words += words;
            if (speaker !== null) row.lines++;
            events.set(site.owner.id, row);
        } else {
            otherWords += words;
        }
        if (speaker !== null) {
            const name = speaker === '' ? names.narrator : speaker === 'player' ? names.player : (characterEffectLabel(project.characters?.[speaker]).replace(groupTagMatcher(), '') || speaker);
            const row = speakers.get(speaker) ?? { id: speaker, name, words: 0, lines: 0 };
            row.words += words;
            row.lines++;
            speakers.set(speaker, row);
        }
    }
    return {
        total, lines, otherWords, story: total - otherWords,
        scenes: [...scenes.values()],
        events: [...events.values()].filter(e => e.words > 0),
        speakers: [...speakers.values()].sort((a, b) => b.words - a.words || a.name.localeCompare(b.name)),
        readingMinutes: total - otherWords ? Math.max(1, Math.ceil((total - otherWords) / READING_WORDS_PER_MINUTE)) : 0,
    };
}
