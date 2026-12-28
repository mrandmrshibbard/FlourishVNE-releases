import { spotsOnStarter } from './starterArt';
import { diceRange } from '../../../utils/dice';

export type StageIssue =
    | 'noFaces' | 'noSceneImage' | 'noObjects' | 'noPuzzleImage' | 'noSliceImage'
    | 'noPieces' | 'noRegions' | 'noPrompts'
    | 'noCode' | 'noQuestions' | 'noAnswer' | 'noPictures' | 'noDifferences' | 'noTiles'
    | 'starterPicture'
    | 'starterObjects'
    | 'diceNever' | 'diceAlways';

export const STAGE_ISSUE_TEXT: Record<StageIssue, string> = {
    noFaces: 'No card faces yet.',
    noSceneImage: 'No scene picture yet.',
    noObjects: 'No objects placed yet.',
    noPuzzleImage: 'No puzzle picture yet.',
    noSliceImage: 'No picture to cut up yet.',
    noPieces: 'No pieces yet.',
    noRegions: 'No paint areas yet.',
    noPrompts: 'No prompts yet.',
    noCode: 'No code yet.',
    noQuestions: 'No questions yet.',
    noAnswer: 'No question has a right answer yet.',
    noPictures: 'Needs both pictures.',
    noDifferences: 'No differences marked yet.',
    noTiles: 'Needs at least 3 kinds of tiles.',
    starterPicture: 'Still uses the starter picture. Pick your own before you share your game.',
    starterObjects: 'Some objects are still where the starter picture had them. Move them onto your picture.',
    diceNever: 'No roll can reach {{target}}. The highest is {{max}}.',
    diceAlways: 'Every roll reaches {{target}}. The lowest is {{min}}.',
};

export const isUnfinished = (issue: StageIssue) => !['starterPicture', 'starterObjects', 'diceNever', 'diceAlways'].includes(issue);

export function stageIssueValues(st: any): Record<string, number> {
    if (st?.stageType !== 'dice') return {};
    return { ...diceRange({ count: st.diceCount ?? 2, sides: st.diceSides ?? 6, bonus: st.diceBonus }), target: Math.round(st.target ?? 7) };
}

export function stageIssues(st: any): StageIssue[] {
    const out: StageIssue[] = [];
    if (!st) return out;
    switch (st.stageType) {
        case 'memory':
            if (!(st.faces?.length)) out.push('noFaces');
            break;
        case 'hidden':
            if (!st.sceneImageId && !st.starter) out.push('noSceneImage');
            else if (!(st.hotspots || []).some((h: any) => !h.decoy)) out.push('noObjects');
            if (!st.sceneImageId && st.starter) out.push('starterPicture');
            else if (st.sceneImageId && st.starter && spotsOnStarter(st.hotspots)) out.push('starterObjects');
            break;
        case 'sliding':
            if (!st.imageId) out.push(st.starter ? 'starterPicture' : 'noPuzzleImage');
            break;
        case 'assemble': {
            const mode = st.sourceMode || (st.sliceImageId ? 'slice' : 'pieces');
            if (mode === 'slice' && !st.sliceImageId) out.push(st.starter ? 'starterPicture' : 'noSliceImage');
            if (mode === 'pieces' && !(st.pieces?.length)) out.push('noPieces');
            break;
        }
        case 'paint':
            if (!(st.regions?.length)) out.push('noRegions');
            break;
        case 'qte':
            if (!(st.prompts?.length)) out.push('noPrompts');
            break;
        case 'codelock':
            if (!String(st.code ?? '').trim() && !st.codeVariableId) out.push('noCode');
            break;
        case 'quiz':
            if (!(st.questions?.length)) out.push('noQuestions');
            else if (!st.questions.some((q: any) => q.answers?.some((a: any) => a.correct))) out.push('noAnswer');
            break;
        case 'spotdiff':
            if ((!st.leftImageId || !st.rightImageId) && !st.starter) out.push('noPictures');
            else if (!(st.hotspots || []).some((h: any) => !h.decoy)) out.push('noDifferences');
            if ((!st.leftImageId || !st.rightImageId) && st.starter) out.push('starterPicture');
            break;
        case 'match3':
            if ((st.tiles?.length ?? 0) < 3) out.push('noTiles');
            break;
        case 'dice': {
            if ((st.goal || 'total') !== 'total') break;
            const { min, max, target } = stageIssueValues(st);
            if (target > max) out.push('diceNever'); else if (target <= min) out.push('diceAlways');
            break;
        }
    }
    return out;
}

let translate: ((key: string, fallback: string) => string) | null = null;
export function setAuthorTextTranslator(fn: ((key: string, fallback: string) => string) | null): void { translate = fn; }
export function authorText(key: string, fallback: string): string {
    try { return translate ? translate(key, fallback) || fallback : fallback; } catch { return fallback; }
}
export const issueText = (issue: StageIssue) => authorText(`miniGames.issue.${issue}`, STAGE_ISSUE_TEXT[issue]);
