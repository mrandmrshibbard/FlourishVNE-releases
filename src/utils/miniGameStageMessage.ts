import { isUnfinished, STAGE_ISSUE_TEXT, stageIssueValues, type StageIssue } from '../components/live-preview/minigames/stageIssues';

const KIND: Record<string, string> = { wipe: 'wipe away', assemble: 'assemble', paint: 'painting', memory: 'memory match', hidden: 'hidden objects', sliding: 'sliding puzzle', qte: 'quick taps', meter: 'timing meter', codelock: 'code lock', quiz: 'quiz', spotdiff: 'spot the difference', targets: 'target practice', cards21: 'blackjack', rps: 'rock, paper, scissors', match3: 'match-3', dice: 'dice roll', lockpick: 'lockpick' };
const SKIPPED = ' Players will skip this stage.';

export function stageIssueMessage(gameName: string, index: number, stage: any, issue: StageIssue): string {
    const kind = KIND[stage.stageType] ? ` (${KIND[stage.stageType]})` : '', values = stageIssueValues(stage);
    const text = STAGE_ISSUE_TEXT[issue].replace(/\{\{(\w+)\}\}/g, (_, name) => String(values[name]));
    return `Mini game "${gameName}" stage ${index + 1}${kind}: ${text}${isUnfinished(issue) ? SKIPPED : ''}`;
}

export interface StageIssueParts { game: string; stage: string; type?: string; kind?: string; issue: StageIssue; values: Record<string, string>; skipped: boolean }
const plain = (text: string) => text.replace(/[.*+?^$()|[\]\\]/g, '\\$&');

export function readStageIssueMessage(message: string): StageIssueParts | null {
    const match = message.match(/^Mini game "([\s\S]*)" stage (\d+)(?: \(([^()]*)\))?: ([\s\S]*)$/);
    if (!match) return null;
    const [, game, stage, kind, rest] = match, skipped = rest.endsWith(SKIPPED), said = skipped ? rest.slice(0, -SKIPPED.length) : rest;
    for (const [issue, text] of Object.entries(STAGE_ISSUE_TEXT) as [StageIssue, string][]) {
        const names: string[] = [];
        const found = said.match(new RegExp(`^${plain(text).replace(/\{\{(\w+)\}\}/g, (_, name) => { names.push(name); return '(-?\\d+)'; })}$`));
        if (found) return { game, stage, kind, type: Object.keys(KIND).find(type => KIND[type] === kind), issue, values: Object.fromEntries(names.map((name, i) => [name, found[i + 1]])), skipped };
    }
    return null;
}
