import { appendGroupText, type TextEffectGroups } from '../../../features/dialogue-effects/groups';
import { smartJoin, stripDialogueTextCodes } from '../dialogueTextCodes';

export interface LineText { text: string; textEffectGroups?: TextEffectGroups }

export function addToLine(before: LineText, part: LineText): LineText & { from: number } {
    const added = appendGroupText(before, part);
    let text = smartJoin(before.text, added.text);
    if (before.textEffectGroups !== undefined || part.textEffectGroups !== undefined) {
        const left = stripDialogueTextCodes(before.text, before.textEffectGroups), right = stripDialogueTextCodes(part.text, part.textEffectGroups);
        text = before.text + (smartJoin(left, right).length > left.length + right.length ? ' ' : '') + added.text;
    }
    return { text, ...(added.textEffectGroups !== undefined ? { textEffectGroups: added.textEffectGroups } : {}), from: text.length - added.text.length };
}
