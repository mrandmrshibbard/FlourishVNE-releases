import type { VNQteStage } from '../types/miniGames';

type Prompt = VNQteStage['prompts'][number];
const windowOf = (p: Prompt) => p.windowMs ?? 1500;
const mouseMs = (p: Prompt) => p.kind === 'key' ? 0 : p.action === 'hold' ? Math.max(200, p.holdMs ?? 1000)
    : p.action === 'mash' ? Math.max(2, Math.round(p.mashCount ?? 5)) * 150 : 0;
const targetsAtOnce = (stage: VNQteStage) => Math.max(1, Math.min(4, Math.round(stage.targetsAtOnce ?? 1)));

export function timeForPrompt(stage: VNQteStage, i: number): number {
    const list = stage.prompts || [], n = targetsAtOnce(stage), first = i - i % n;
    return stage.randomOrder ? windowOf(list[i]) : Math.max(300, ...list.slice(first, first + n).map(windowOf));
}

export function groupsTooLongForOneMouse(stage: VNQteStage): { targets: number[]; needMs: number; haveMs: number }[] {
    const list = stage.prompts || [], n = targetsAtOnce(stage), all = list.map((_, i) => i);
    if (n < 2) return [];
    const groups = stage.randomOrder ? [[...all].sort((a, b) => mouseMs(list[b]) - mouseMs(list[a])).slice(0, n).sort((a, b) => a - b)]
        : all.filter(i => i % n === 0).map(i => all.slice(i, i + n));
    return groups.flatMap(group => {
        const busy = group.filter(i => mouseMs(list[i]) > 0);
        const needMs = busy.reduce((sum, i) => sum + mouseMs(list[i]), 0), haveMs = Math.max(300, ...group.map(i => windowOf(list[i])));
        return busy.length > 1 && needMs >= haveMs ? [{ targets: busy.map(i => i + 1), needMs, haveMs }] : [];
    });
}
