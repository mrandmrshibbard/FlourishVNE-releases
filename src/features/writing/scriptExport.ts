import type { VNProject } from '../../types/project';
import type { VNCommand } from '../scene/types';
import { CommandType } from '../scene/types';
import { UIActionType, type VNCondition } from '../../types/shared';
import { tokenizeDialogueText } from '../../components/live-preview/dialogueTextCodes';
import { groupTagMatcher } from '../dialogue-effects/groups';
import { startOfText } from '../dialogue-effects/model';
import { extraCommandSummary } from '../scene/commandSummary';
import { findCharacterByName } from './scriptLines';
import { CHOICE_WORDS, NARRATOR_WORDS, norm, plainName, projectBooks } from './scriptNames';
import { conditionWorld, writeConditions } from './scriptConditions';
import { KEEP_QUOTES, readCue, readLine, readsAsMore, readSet, readShown, readWait, type ScriptSpeaker } from './scriptImport';
import { runsOffEnd } from './storyEnd';

export type ExportKind = 'script' | 'lines' | 'voice';
export interface ExportParagraph { heading?: 1 | 2; depth: number; text: string; speaker?: string; answer?: boolean }

export interface ExportWords {
    narrator: string; player: string; otherwiseIf: string; otherwise: string; endIf: string; lineN: (n: number) => string; linesBy: (name: string, count: number) => string;
    commandName: (type: string) => string; actionName: (type: string) => string;
    timeLimit: string; noAnswer: string; ownTransition: string; looped: string; once: string; sceneRule: string;
    events: string; phone: string; elsewhere: string;
}

interface Spoken { who: { characterId?: string | null; characterSource?: string }; text: string }
const NO_LINES = new Set('extension extensions metadata plugins pluginRegistry code customCode javascript localization'.split(' '));
function spokenIn(node: any, talk?: 'call' | 'texts', out: Spoken[] = []): Spoken[] {
    if (Array.isArray(node)) node.forEach(n => spokenIn(n, talk, out));
    else if (node && typeof node === 'object') {
        const shown = node.type === UIActionType.DisplayDialogue, id = node.speakerId ?? node.senderId;
        if (typeof node.text === 'string' && node.text.trim() && (shown || (id && (talk === 'call' || node.voiceAudioId))))
            out.push({ who: shown ? node : id === 'player' ? { characterSource: 'player' } : { characterId: id }, text: node.text });
        for (const [key, value] of Object.entries(node)) if (value && typeof value === 'object' && !NO_LINES.has(key))
            spokenIn(value, key === 'textConversations' ? 'texts' : key.startsWith('callConversation') || (key === 'conversation' && !talk) ? 'call' : talk, out);
    }
    return out;
}

const withoutMarks = (text?: string) => (text ?? '').replace(groupTagMatcher(), '');
const oneLine = (text?: string) => withoutMarks(text).replace(/\r\n?|\n|\u2028|\u2029/g, '[br]').replace(/\t/g, '    ').trim();
const readAloud = (text?: string) => tokenizeDialogueText(withoutMarks(text)).map(t => t.kind === 'text' ? t.value : t.kind === 'br' ? ' ' : '').join('').replace(/\s+/g, ' ').trim();

export function exportScript(project: VNProject, sceneIds: string[], kind: ExportKind, words: ExportWords, numbered = false): ExportParagraph[] {
    const out: ExportParagraph[] = [], script = kind === 'script';
    const books = projectBooks(project), world = conditionWorld(project, project.variables as any);
    const known = (name: string) => !!findCharacterByName(project.characters, name);
    const byCharacter = new Map<string, { name: string; lines: Array<{ place: string; where: string; text: string }> }>();
    const speak = (who: Spoken['who'], text: string, place: string, where: string) => {
        const player = who.characterSource === 'player', id = player ? 'player:' : who.characterId;
        const name = player ? words.player : books.characters.label(id);
        if (!id || !name) return;
        const kept = byCharacter.get(id) ?? { name, lines: [] };
        kept.lines.push({ place, where, text: readAloud(text) }); byCharacter.set(id, kept);
    };

    const push = (text: string, depth: number) => { out.push({ depth, text }); };
    const conditionCue = (word: string, conditions: VNCondition[] | undefined, depth: number) => {
        const { text, sure } = writeConditions(conditions, world);
        push(`[${sure ? '' : '*'}${word} ${text}]`, depth);
    };
    const ifOf = (conditions: VNCondition[]) => { const { text, sure } = writeConditions(conditions, world); return `[${sure ? '' : '*'}if ${text}]`; };

    const subject = (c: any): string => {
        const named = (list: any, id: unknown) => typeof id === 'string' && list?.[id]?.name || '';
        const p = project as any;
        const said = c.type === CommandType.Dialogue || c.type === UIActionType.DisplayDialogue ? '' : extraCommandSummary(c, project);
        const what = said || [c.characterSource === 'player' ? words.player : books.characters.label(c.characterId), named(p.uiScreens, c.screenId ?? c.targetScreenId), named(p.items, c.itemId), named(p.maps, c.mapId),
            named(p.miniGames, c.gameId), named(p.commonEvents, c.commonEventId), books.variables.label(c.variableId), books.pictures.label(c.imageId ?? c.videoId ?? (c.backgroundColor ? '' : c.backgroundId)),
            books.sounds.label(c.audioId), books.scenes.label(c.targetSceneId), c.backgroundColor, c.labelId ?? c.targetLabel, typeof c.text === 'string' ? readAloud(c.text) : '',
            c.name, c.title, c.url].filter(v => typeof v === 'string' && v.trim()).slice(0, 2).join(', ');
        return what ? plainName(what) : '';
    };
    const star = (name: string, c: any, depth: number, about = subject(c)) => {
        const text = startOfText(about, 60), when = c?.conditions?.length ? `, if ${writeConditions(c.conditions, world).text}` : '';
        push(`[* ${plainName(name)}${text ? `: ${text}${text.length < about.length ? '…' : ''}` : ''}${when}]`, depth);
    };
    const command = (c: any, depth: number, about?: string) => star(words.commandName(c.type), c, depth, about);

    const written = (who: Spoken['who'], text: string, depth: number): boolean => {
        const id = who.characterSource === 'player' ? null : who.characterId, name = books.characters.label(id), player = who.characterSource === 'player';
        const comesBack = (speaker: ScriptSpeaker, said: string) => said === text
            && (player ? speaker.kind === 'player' : name ? speaker.kind === 'character' && speaker.id === id : speaker.kind === 'narrator');
        const names = player ? [words.player] : name ? [name] : [undefined, words.narrator, ...NARRATOR_WORDS];
        for (const speaker of names) for (const gap of speaker ? ['', KEEP_QUOTES] : ['']) {
            if (!speaker && readsAsMore(text)) continue;
            const read = readLine((speaker ? `${speaker}: ` : '') + gap + text, project.characters);
            if (!comesBack(read.speaker, read.text)) continue;
            out.push({ depth, text: gap + text, ...(speaker ? { speaker } : {}) });
            return true;
        }
        return false;
    };

    const readAll = (cmds: VNCommand[], sceneId: string, title: string, place: string) => {
        let n = 0;
        const line = (c: any, depth: number) => {
            n++;
            speak(c, c.text, place, `${title}, ${words.lineN(n)}`);
            if (kind === 'voice') return;
            if (script) { const text = oneLine(c.text); if (!text || !written(c, text, depth)) star(c.type === CommandType.Dialogue ? words.commandName(c.type) : words.actionName(c.type), { ...c, conditions: undefined }, depth); return; }
            const player = c.characterSource === 'player', who = player ? words.player : withoutMarks(project.characters[c.characterId]?.name).trim();
            const prefix = numbered ? words.lineN(n) + ' ' : '';
            out.push(who ? { depth, speaker: prefix + who, text: readAloud(c.text) } : { depth, text: prefix + readAloud(c.text) });
        };
        const when = (c: { conditions?: VNCondition[] }, depth: number, write: () => void) => {
            if (!script || !c.conditions?.length) { write(); return; }
            push(ifOf(c.conditions), depth); write(); push(`[${words.endIf}]`, depth);
        };

        const setCue = (c: any): string | null => {
            const name = books.variables.label(c.variableId), type = (project.variables as any)[c.variableId]?.type;
            if (!name || c.valueSource || !['add', 'subtract', 'set'].includes(c.operator)) return null;
            const value = type === 'number' && typeof c.value === 'string' && c.value.trim() ? Number(c.value) : c.value;
            const cue = setText({ operator: c.operator, value }, name), read = cue.includes('\n') ? null : readCue(cue.slice(1, -1));
            const set = read?.cue === 'set' ? readSet(read.arg, books.variables) : null;
            return set && books.variables.find(set.name) === c.variableId && set.operator === c.operator && set.value === value && plainName(cue.slice(1, -1)) === cue.slice(1, -1) ? cue : null;
        };
        const cue = (name: string, arg: string): string | null => {
            const read = arg ? readCue(`${name} ${arg}`) : null;
            return read?.cue === name && read.arg === arg ? `[${name} ${arg}]` : null;
        };
        const direction = (c: any): string | null => {
            if (c.liveConditions && c.conditions?.length) return null;
            switch (c.type) {
                case CommandType.SetBackground: return c.backgroundColor || c.stack ? null : cue('background', books.pictures.label(c.backgroundId));
                case CommandType.ShowCharacter: {
                    const ch = c.characterSource === 'player' ? undefined : project.characters[c.characterId];
                    if (!ch) return null;
                    const faces = books.faces(ch as any), first = Object.values(ch.expressions ?? {})[0]?.id, face = c.expressionId !== first ? faces.label(c.expressionId) : '';
                    const arg = `${books.characters.label(ch.id)}${face ? ' ' + face : ''}`, read = readShown(arg, known);
                    return findCharacterByName(project.characters, read.name)?.id === ch.id && (faces.find(read.face) ?? '') === (face ? c.expressionId : '') ? cue('show', arg) : null;
                }
                case CommandType.HideCharacter: {
                    const name = c.characterSource === 'player' ? '' : books.characters.label(c.characterId);
                    return name && !readShown(name, known).face ? cue('hide', name) : null;
                }
                case CommandType.PlayMusic: return cue('music', books.sounds.label(c.audioId));
                case CommandType.StopMusic: return '[music stop]';
                case CommandType.PlaySoundEffect: return cue('sound', books.sounds.label(c.audioId));
                case CommandType.Wait: {
                    if (c.waitForItems || c.waitForCondition) return null;
                    const arg = c.waitIndefinitelyForInput ? 'click' : `${c.duration ?? 1}${c.waitForInput ? ' or click' : ''}`;
                    return c.waitIndefinitelyForInput || readWait(arg).duration === (c.duration ?? 1) ? `[wait ${arg}]` : null;
                }
                case CommandType.SetVariable: return setCue(c);
                default: return null;
            }
        };

        const repeats = (c: any) => c.type === CommandType.PlayMusic && !c.loop ? words.once : c.type === CommandType.PlaySoundEffect && c.loop ? words.looped : '';

        const answers = (actions: any[], depth: number, ordered = false) => {
            const jumps = (a: any) => a?.type === UIActionType.JumpToScene || a?.type === UIActionType.JumpToLabel;
            const list = ordered ? actions : [...actions.filter(a => !jumps(a)), ...actions.filter(jumps)];
            for (const a of list) {
                if (!a || a.type === UIActionType.None) continue;
                if (a.type === UIActionType.RunActionList) { when(a, depth, () => answers(a.actions ?? [], depth, true)); continue; }
                if (a.type === UIActionType.DisplayDialogue && ordered) { when(a, depth, () => line(a, depth)); continue; }
                for (const s of spokenIn(a)) speak(s.who, s.text, place, `${title}, ${words.actionName(a.type)}`);
                if (!script) continue;
                const set = a.type === UIActionType.SetVariable ? setCue(a) : null;
                const target = a.type === UIActionType.JumpToScene ? books.scenes.label(a.targetSceneId) : '';
                const jump = target && !(a.targetSceneId === sceneId && a.sameScene && a.sameScene !== 'restart');
                if (jump && a.transition) star(words.actionName(a.type), { ...a, conditions: undefined }, depth, `${target}, ${words.ownTransition}`);
                if (set || jump) when(a, depth, () => push(set ?? '-> ' + target, depth));
                else star(words.actionName(a.type), a, depth);
            }
        };

        const importedChoice = (i: number): { marks: number[]; set: (k: number) => string | null } | null => {
            const c = cmds[i] as any, next = cmds[i + 1] as any;
            if (next?.type !== CommandType.BranchStart || !c.options?.length || c.conditions?.length) return null;
            const acts: any[] = c.options.map((o: any) => o.actions?.length === 1 && o.actions[0].type === UIActionType.SetVariable && o.actions[0].operator === 'set' && !o.actions[0].valueSource
                && !o.actions[0].conditions?.length ? o.actions[0] : null);
            if (acts.some(a => !a) || new Set(acts.map(a => a.variableId)).size !== 1 || new Set(acts.map(a => String(a.value))).size !== acts.length) return null;
            const marks: number[] = [];
            for (let j = i + 1; j < cmds.length; j++) if ((cmds[j] as any).branchId === next.branchId) { marks.push(j); if (cmds[j].type === CommandType.BranchEnd) break; }
            if (marks.length !== acts.length + 1 || cmds[marks[marks.length - 1]].type !== CommandType.BranchEnd) return null;
            const fits = acts.every((a, k) => {
                const part = cmds[marks[k]] as any, only = part.conditions?.length === 1 ? part.conditions[0] : null;
                if (part.type === CommandType.BranchElse) return k > 0 && k === acts.length - 1;
                return only && !only.group && only.variableId === a.variableId && only.operator === '==' && only.compareVariableId === undefined && String(only.value) === String(a.value);
            });
            if (!fits) return null;
            const own = CHOICE_WORDS.has(norm((project.variables as any)[acts[0].variableId]?.name ?? '')) && acts.every((a, k) => a.value === String.fromCharCode(65 + k));
            if (!own && script && acts.some(a => !setCue(a))) return null;
            return { marks, set: k => own ? null : setCue(acts[k]) };
        };
        const answer = (c: any, o: any, depth: number) => {
            const said = script ? oneLine(o.text) : readAloud(o.text), picture = said ? '' : books.pictures.label(o.image?.id);
            out.push({ depth, answer: true, text: `> ${said || `(${picture || '…'})`}` + (script && o.conditions?.length ? ' ' + ifOf(o.conditions) : '') });
            if (picture && script) star(words.commandName(c.type), {}, depth + 1, picture);
        };

        const walk = (from: number, to: number, depth: number) => {
            for (let i = from; i < to; i++) {
                const c = cmds[i] as any;
                if (c.type === CommandType.Dialogue) { when(c, depth, () => line(c, depth)); continue; }
                if (c.type === CommandType.Choice) {
                    const imported = importedChoice(i);
                    when(c, depth, () => {
                        if (script && c.timeLimit > 0) star(words.commandName(c.type), {}, depth, `${words.timeLimit} ${c.timeLimit} s`);
                        if (script && c.emptyChoice) star(words.commandName(c.type), {}, depth, words.noAnswer);
                        let last = out.length - 1;
                        while (last >= 0 && out[last].depth > depth) last--;
                        if (script && out[last]?.answer && out[last].depth === depth) push('[next choice]', depth);
                        (c.options ?? []).forEach((o: any, k: number) => {
                            if (kind !== 'voice') answer(c, o, depth);
                            const set = imported?.set(k);
                            if (set && script) push(set, depth + 1);
                            if (imported) walk(imported.marks[k] + 1, imported.marks[k + 1], depth + 1);
                            else answers(o.actions ?? (o.targetSceneId ? [{ type: UIActionType.JumpToScene, targetSceneId: o.targetSceneId }] : []), depth + 1);
                        });
                    });
                    for (const s of spokenIn([c.timeoutActions, c.emptyChoice])) speak(s.who, s.text, place, `${title}, ${words.commandName(c.type)}`);
                    if (imported) i = imported.marks[imported.marks.length - 1];
                    continue;
                }
                for (const s of spokenIn(c)) speak(s.who, s.text, place, `${title}, ${words.commandName(c.type)}`);
                if (!script) continue;
                switch (c.type) {
                    case CommandType.BranchStart: conditionCue('if', c.conditions, depth); break;
                    case CommandType.BranchElseIf: conditionCue(words.otherwiseIf, c.conditions, depth); break;
                    case CommandType.BranchElse: push(`[${words.otherwise}]`, depth); break;
                    case CommandType.BranchEnd: push(`[${words.endIf}]`, depth); break;
                    case CommandType.Group: break;
                    case CommandType.Jump: {
                        const target = books.scenes.label(c.targetSceneId);
                        if (target && c.transition) command({ ...c, conditions: undefined }, depth, `${target}, ${words.ownTransition}`);
                        if (target) when(c, depth, () => push('-> ' + target, depth)); else command(c, depth);
                        break;
                    }
                    default: {
                        const text = direction(c), also = text && repeats(c);
                        if (also) command({ ...c, conditions: undefined }, depth, `${books.sounds.label(c.audioId)}, ${also}`);
                        if (text) when(c, depth, () => push(text, depth)); else command(c, depth);
                    }
                }
            }
        };
        walk(0, cmds.length, 0);
    };

    const all = Object.values(project.scenes);
    sceneIds.forEach((sceneId, k) => {
        const scene = project.scenes[sceneId];
        if (!scene) return;
        const title = withoutMarks(scene.name).trim();
        out.push({ heading: 1, depth: 0, text: script ? books.scenes.label(sceneId) : title });
        if (script && scene.conditions?.length) push(`[* ${words.sceneRule} ${writeConditions(scene.conditions, world).text}]`, 0);
        readAll(scene.commands, sceneId, title, '');
        for (const s of spokenIn(scene.playerControls)) speak(s.who, s.text, '', title);
        const next = all[all.indexOf(scene) + 1];
        if (script && next && next.id !== sceneIds[k + 1] && runsOffEnd(scene)) push('-> ' + books.scenes.label(next.id), 0);
    });
    if (kind !== 'voice') return out;

    if (all.every(s => sceneIds.includes(s.id))) {
        const p = project as any, clean = (o: any) => withoutMarks(o?.name).trim();
        for (const e of Object.values<any>(p.commonEvents ?? {})) readAll(e.commands ?? [], '', clean(e), words.events);
        const phone = [...Object.values<any>(p.ui?.phoneContacts ?? {})];
        for (const c of phone) for (const s of spokenIn(c)) speak(s.who, s.text, words.phone, clean(c) || clean(p.characters?.[c.characterId]) || words.phone);
        for (const [key, value] of Object.entries<any>({ ...p, ui: { ...p.ui, phoneContacts: undefined } })) {
            if (key === 'scenes' || key === 'commonEvents' || NO_LINES.has(key) || !value || typeof value !== 'object') continue;
            for (const part of Object.values<any>(value)) for (const s of spokenIn(part)) speak(s.who, s.text, words.elsewhere, clean(part) || words.elsewhere);
        }
    }
    const voice: ExportParagraph[] = [];
    for (const { name, lines } of byCharacter.values()) {
        voice.push({ heading: 1, depth: 0, text: words.linesBy(name, lines.length) });
        for (const place of ['', words.events, words.phone, words.elsewhere]) {
            const here = lines.filter(l => l.place === place);
            if (place && here.length) voice.push({ heading: 2, depth: 0, text: place });
            for (const l of here) voice.push({ depth: 0, speaker: l.where, text: l.text });
        }
    }
    return voice;
}

function setText(a: { operator: string; value: unknown }, name: string): string {
    const v = typeof a.value === 'string' ? `"${a.value}"` : String(a.value);
    return a.operator === 'add' ? `[set ${name} +${v}]` : a.operator === 'subtract' ? `[set ${name} -${v}]` : `[set ${name} = ${v}]`;
}

export function toText(paragraphs: ExportParagraph[]): string {
    return paragraphs.map(p => p.heading ? `${p.heading === 1 ? '#' : '##'} ${p.text}` : '    '.repeat(p.depth) + (p.speaker ? `${p.speaker}: ` : '') + p.text)
        .join('\n').replace(/\n(#)/g, '\n\n$1') + '\n';
}

export function toMarkdown(paragraphs: ExportParagraph[]): string {
    return paragraphs.map(p => p.heading ? `${p.heading === 1 ? '#' : '##'} ${p.text}` : '    '.repeat(p.depth) + (p.answer ? '- ' : '') + (p.speaker ? `${p.speaker}: ` : '') + p.text)
        .join('\n\n') + '\n';
}

const esc = (s: string) => s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const run = (text: string, bold = false) => `<w:r>${bold ? '<w:rPr><w:b/></w:rPr>' : ''}<w:t xml:space="preserve">${esc(text)}</w:t></w:r>`;

export async function toDocx(paragraphs: ExportParagraph[], title: string): Promise<Uint8Array> {
    const JSZip = (await import('jszip')).default;
    const zip = new JSZip();
    const body = paragraphs.map(p => p.heading
        ? `<w:p><w:pPr><w:pStyle w:val="Heading${p.heading}"/></w:pPr>${run(p.text)}</w:p>`
        : `<w:p>${p.depth ? `<w:pPr><w:ind w:left="${p.depth * 720}"/></w:pPr>` : ''}${p.speaker ? run(p.speaker + ': ', true) : ''}${run(p.text)}</w:p>`).join('');
    zip.file('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>');
    zip.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>');
    zip.file('docProps/core.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${esc(title)}</dc:title></cp:coreProperties>`);
    zip.file('word/_rels/document.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>');
    zip.file('word/styles.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:pPr><w:spacing w:after="80"/></w:pPr><w:rPr><w:sz w:val="22"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="360" w:after="120"/><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:b/><w:sz w:val="32"/></w:rPr></w:style><w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:pPr><w:keepNext/><w:spacing w:before="240" w:after="80"/><w:outlineLvl w:val="1"/></w:pPr><w:rPr><w:b/><w:sz w:val="26"/></w:rPr></w:style></w:styles>');
    zip.file('word/document.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}<w:sectPr/></w:body></w:document>`);
    return zip.generateAsync({ type: 'uint8array' });
}
