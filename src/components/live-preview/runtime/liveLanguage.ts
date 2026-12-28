import type { VNProject } from '../../../types/project';
import type { PlayerState } from '../types/gameState';
import { gameIn, translationsOf } from '../../../features/localization/applyGameLanguage';
import { visitTranslatableText } from '../../../features/localization/walkTranslatable';
import { CommandType } from '../../../features/scene/types';
import { interpolateVariables } from '../../../utils/variableInterpolation';
import { resolveFieldUrl } from '../../../utils/assetStore';
import { shownCharacterName } from '../command-handlers/dialogueHandler';
import { stripDialogueTextCodes } from '../dialogueTextCodes';
import { fillGroupLine, findPhoneGroup, GROUP_LINE_DEFAULTS, groupMemberName, phoneGroupName } from '../phone/groupChats';
import { addToLine, type LineText } from './addedLine';
import type { RewindTarget } from '../rewind';
import { relinkSavedPosition } from './saveRestoration';
import { withFrameIdentity } from './storyHold';

type Fields = Record<string, any>;
type Values = PlayerState['variables'];
type Line = NonNullable<PlayerState['uiState']['dialogue']>;
type Position = Pick<PlayerState, 'currentSceneId' | 'currentIndex'> & Partial<Pick<PlayerState, 'currentCommands' | 'commandStack'>>;

interface Entry { id?: string; field: string; group: string; value: string; texts: Record<string, string> }
interface Book { byId: Map<string, Entry[]>; byText: Map<string, Entry[]> }

const books = new WeakMap<object, Book>();
function bookOf(project: VNProject): Book {
    let book = books.get(project);
    if (book) return book;
    book = { byId: new Map(), byText: new Map() };
    const add = (map: Map<string, Entry[]>, key: string, entry: Entry) => { const list = map.get(key); if (!list) map.set(key, [entry]); else if (!list.includes(entry)) list.push(entry); };
    visitTranslatableText(project, site => {
        let node: any = project, id: string | undefined;
        for (const key of site.path) { node = node?.[key]; if (typeof node?.id === 'string') id = node.id; }
        const entry: Entry = { id, field: String(site.path.at(-1)), group: site.group, value: site.value, texts: translationsOf(project, site) };
        if (id) add(book!.byId, id, entry);
        for (const text of [entry.value, ...Object.values(entry.texts)]) add(book!.byText, text.trim(), entry);
    });
    books.set(project, book);
    return book;
}

const TEXTS = new Set(['text', 'title', 'caption', 'newName', 'prompt', 'placeholder', 'defaultValue', 'displayLabel', 'label']);
const OWN_WAY = new Set(['dialogue', 'keptDialogue', 'resumeDialogue', 'commands', 'currentCommands', 'commandStack', 'history', 'variables', 'savedVariables', 'transitionElement']);
const isPlain = (value: any): value is Fields => !!value && typeof value === 'object' && !value.$$typeof
    && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);

export interface LiveLanguage {
    project: VNProject;
    piece<T>(value: T, id?: string): T;
    line<T extends Line>(line: T, values: Values): T;
    position<T extends Position>(state: T): T;
    command<T extends { id: string }>(command: T): T;
    state<T extends Position & Pick<PlayerState, 'variables' | 'stageState' | 'uiState' | 'pendingUIActions'>>(state: T): T;
}

export function liveLanguage(authored: VNProject | null | undefined, language: string, from?: string): LiveLanguage | null {
    const localization = (authored as any)?.localization;
    if (!authored || !localization || !language || from === language) return null;
    if (!Object.keys(localization.strings ?? {}).length && !Object.keys(localization.assetOverrides ?? {}).length) return null;
    const project = gameIn(authored, language) as VNProject, before = from === undefined ? undefined : gameIn(authored, from) as VNProject;
    const book = bookOf(authored);
    const inNow = (entry: Entry) => entry.texts[language] ?? entry.value;
    const inFrom = (entry: Entry) => from === undefined ? undefined : entry.texts[from] ?? entry.value;

    const said = (text: string, id: string | undefined, field: string, group?: string): string => {
        const bare = text.trim();
        if (!bare) return text;
        const is = (words: string | undefined) => words?.trim() === bare;
        const best = (entries: Entry[]) => entries.find(e => is(inFrom(e)) && e.field === field && (!group || e.group === group))
            ?? entries.find(e => is(inFrom(e))) ?? entries.find(e => e.field === field) ?? entries[0];
        const known = book.byText.get(bare) ?? [];
        const own = id === undefined ? [] : known.filter(e => e.id === id || e.id === id.replace(/-\d+$/, ''));
        const entry = own.length ? best(own) : from !== undefined && known.some(e => is(inFrom(e))) ? best(known) : known.some(e => is(inNow(e))) ? undefined : best(known);
        if (!entry) return text;
        const now = inNow(entry);
        return is(now) ? text : text === bare ? now.trim() : now;
    };

    const addresses = new Map<string, string>();
    const overrides: Fields = localization.assetOverrides ?? {};
    for (const [code, assets] of Object.entries(overrides)) for (const id of Object.keys(assets ?? {})) for (const library of ['images', 'backgrounds', 'videos'] as const) {
        const now = (project as any)[library]?.[id], then = (gameIn(authored, code) as any)?.[library]?.[id], first = (authored as any)[library]?.[id];
        if (now) for (const field of ['imageUrl', 'videoUrl']) for (const art of from === undefined ? [then, first] : [(before as any)[library]?.[id]]) {
            const old = art?.[field];
            if (!old || !now[field] || old === now[field]) continue;
            addresses.set(old, now[field]);
            const drawn = resolveFieldUrl(project.id, old), drawnNow = resolveFieldUrl(project.id, now[field]);
            if (drawn && drawnNow && drawn !== old) addresses.set(drawn, drawnNow);
        }
    }

    const walk = (value: any, id?: string, group?: string): any => {
        if (typeof value === 'string') return addresses.size ? addresses.get(value) ?? value : value;
        if (Array.isArray(value)) { const next = value.map(item => walk(item, id, group)); return next.some((item, i) => item !== value[i]) ? next : value; }
        if (!isPlain(value)) return value;
        const own = typeof value.id === 'string' ? value.id : typeof value.commandId === 'string' ? value.commandId : id;
        let next = value;
        for (const [key, item] of Object.entries(value)) {
            if (OWN_WAY.has(key)) continue;
            const now = typeof item === 'string' && TEXTS.has(key) ? said(item, own, key, group)
                : key === 'groupNames' && isPlain(item) ? walk(Object.fromEntries(Object.entries(item).map(([chat, name]) => [chat, typeof name === 'string' ? said(name, undefined, 'newName', 'Phone') : name])))
                : walk(item, own, key === 'phone' ? 'Phone' : group);
            if (now === item || key === 'groupNames' && Object.keys(now).every(chat => now[chat] === (item as Fields)[chat])) continue;
            if (next === value) next = { ...value };
            next[key] = now;
        }
        return next;
    };

    let commands: Map<string, { list: any[]; at: number }> | undefined;
    const commandAt = (id: string | undefined) => {
        if (!commands) {
            commands = new Map();
            for (const owner of [...Object.values(project.scenes ?? {}), ...Object.values(project.commonEvents ?? {})] as Fields[])
                if (Array.isArray(owner?.commands)) owner.commands.forEach((command: any, at: number) => { if (typeof command?.id === 'string' && !commands!.has(command.id)) commands!.set(command.id, { list: owner.commands, at }); });
        }
        return id === undefined ? undefined : commands.get(id);
    };

    const joined = (parts: LineText[]): LineText => parts.slice(1).reduce<LineText>((line, part) => { const { from: _, ...next } = addToLine(line, part); return next; }, parts[0]);
    const words = (line: LineText) => stripDialogueTextCodes(line.text, line.textEffectGroups);
    const partsOf = (line: Line): Fields[] | undefined => {
        const place = commandAt(line.lineId);
        if (!place) return undefined;
        const shown = words(line), languages = [...new Set([from, localization.sourceLanguage, ...Object.keys(localization.strings ?? {}).flatMap(key => Object.keys(localization.strings[key] ?? {}))])];
        const textIn = (command: Fields, code: string | undefined): LineText => {
            const entry = book.byId.get(command.id)?.find(e => e.field === 'text');
            return { text: entry ? (code !== undefined ? entry.texts[code] : undefined) ?? entry.value : command.text ?? '', textEffectGroups: command.textEffectGroups };
        };
        for (let start = place.at; start >= 0 && place.list[start]?.type === CommandType.Dialogue; start--) {
            const parts = place.list.slice(start, place.at + 1);
            if (languages.some(code => words(joined(parts.map(command => textIn(command, code)))) === shown)) return parts;
            if (!place.list[start].append) break;
        }
        return undefined;
    };
    const line = <T extends Line>(shown: T, values: Values): T => {
        let next = shown;
        const parts = partsOf(shown);
        if (parts) {
            const now = joined(parts.map(command => ({ text: command.text ?? '', textEffectGroups: command.textEffectGroups })));
            if (words(now) !== words(shown)) next = { ...next, ...now, appendRevealFrom: now.text.length, appendPauseMs: 0 };
        }
        const character = shown.characterId ? (project.characters as Fields)?.[shown.characterId] : undefined;
        const name = character && book.byId.get(shown.characterId!)?.find(e => e.field === 'name' && e.group === 'Characters');
        if (name) {
            const shownAs = (text: string) => shownCharacterName({ ...character, name: text }, values, project);
            const now = shownAs(inNow(name));
            if (now.characterName !== shown.characterName && [name.value, ...Object.values(name.texts)].some(text => shownAs(text).characterName === shown.characterName)) {
                const { nameEffectSpans: _, ...rest } = next;
                next = { ...rest, ...now } as T;
            }
        }
        return next;
    };

    const groupLine = (message: Fields, phoneNow: Fields, phoneBefore: Fields): Fields => {
        const command = message.system && before ? commandAt(String(message.id).replace(/-\d+$/, '')) : undefined, event = command?.list[command.at];
        if (event?.type !== CommandType.PhoneGroupEvent || !['joined', 'left', 'renamed'].includes(event.event)) return message;
        const said = (game: VNProject, phone: Fields, newName: string | undefined) => {
            const ui = game.ui as Fields, group = findPhoneGroup(game.ui, event.chatGroupId), current = group ? phoneGroupName(group, phone) : '';
            const template = event.event === 'joined' ? ui.phoneGroupJoinedText || GROUP_LINE_DEFAULTS.joined : event.event === 'left' ? ui.phoneGroupLeftText || GROUP_LINE_DEFAULTS.left : ui.phoneGroupRenamedText || GROUP_LINE_DEFAULTS.renamed;
            return fillGroupLine(template, { name: groupMemberName(game, event.characterId), group: event.event === 'renamed' ? newName?.trim() || current : current }).trim();
        };
        const newName = book.byId.get(event.id)?.find(e => e.field === 'newName');
        if (said(before!, phoneBefore, newName && inFrom(newName)) !== message.text) return message;
        return { ...message, text: said(project, phoneNow, newName && inNow(newName)) };
    };

    const lists = new Map<any, any[]>();
    if (before) for (const kind of ['scenes', 'commonEvents'] as const) for (const [id, owner] of Object.entries((before as Fields)[kind] ?? {}) as [string, Fields][])
        if (owner?.commands) lists.set(owner.commands, (project as Fields)[kind][id].commands);
    const position = <T extends Position>(state: T): T => {
        if ((!state.currentCommands || lists.has(state.currentCommands)) && (state.commandStack ?? []).every(frame => lists.has(frame.commands))) {
            const stack = state.commandStack?.map(frame => lists.get(frame.commands) === frame.commands ? frame : withFrameIdentity(frame, { ...frame, commands: lists.get(frame.commands)! }));
            const moved = stack?.some((frame, i) => frame !== state.commandStack![i]);
            const list = state.currentCommands && lists.get(state.currentCommands);
            return !moved && list === state.currentCommands ? state : { ...state, ...(list ? { currentCommands: list } : {}), ...(moved ? { commandStack: stack } : {}) };
        }
        const next = relinkSavedPosition(state, project);
        return { ...next, ...(next.commandStack ? { commandStack: next.commandStack.map((frame, i) => frame === state.commandStack![i] ? frame : withFrameIdentity(state.commandStack![i], frame)) } : {}) };
    };

    const state = <T extends Position & Pick<PlayerState, 'variables' | 'stageState' | 'uiState' | 'pendingUIActions'>>(old: T): T => {
        const values = old.variables ?? {}, next = { ...position(old) } as T;
        next.stageState = walk(old.stageState);
        if (next.stageState) next.stageState = { ...next.stageState, textOverlays: (next.stageState.textOverlays ?? []).map(overlay => {
            const raw = overlay.rawText === undefined ? undefined : said(overlay.rawText, overlay.id, 'text');
            return raw === undefined || raw === overlay.rawText ? overlay : { ...overlay, rawText: raw, text: interpolateVariables(raw, values, project) };
        }) };
        const ui = { ...walk(old.uiState) } as PlayerState['uiState'];
        if (ui.dialogue) ui.dialogue = line(ui.dialogue, values);
        if (ui.keptDialogue) ui.keptDialogue = ui.keptDialogue.map(kept => line(kept, values));
        if (ui.textInput) ui.textInput = walk(old.uiState.textInput, next.currentCommands?.[next.currentIndex]?.id);
        if (ui.phone?.messages) { const phone = ui.phone; ui.phone = { ...phone, messages: phone.messages.map(message => groupLine(message, phone, old.uiState.phone!) as typeof message) }; }
        next.uiState = ui;
        if (old.pendingUIActions) next.pendingUIActions = walk(old.pendingUIActions);
        if (next.commandStack) next.commandStack = next.commandStack.map(frame => {
            const actions = walk(frame.pendingUIActions), resume = frame.resumeDialogue && line(frame.resumeDialogue, values);
            return actions === frame.pendingUIActions && resume === frame.resumeDialogue ? frame : withFrameIdentity(frame, { ...frame, ...(actions ? { pendingUIActions: actions } : {}), ...(resume ? { resumeDialogue: resume } : {}) });
        });
        return next;
    };

    const command = <T extends { id: string }>(old: T): T => { const place = commandAt(old.id); return place ? place.list[place.at] as T : walk(old); };
    return { project, piece: walk, line, position, command, state };
}

export function saySave(save: any, live: LiveLanguage): void {
    const kept = save.playerStateData, runtime = save.runtime?.version === 1 ? save.runtime : undefined;
    const { uiState, ...rest } = live.state({ ...kept, uiState: { ...runtime?.uiState, phone: kept.phone } });
    Object.assign(kept, rest);
    if (kept.phone) kept.phone = uiState.phone;
    if (runtime?.uiState) runtime.uiState = { ...uiState, phone: runtime.uiState.phone };
    if (runtime?.timers) runtime.timers = live.piece(runtime.timers);
}

export function sayMoment(target: RewindTarget, live: LiveLanguage): void {
    const { entry } = target, moment = entry.runtimeSnapshot;
    const { uiState, ...rest } = live.state({ currentSceneId: target.sceneId, currentCommands: target.commands, currentIndex: target.commandIndex, commandStack: target.commandStack,
        variables: entry.variablesSnapshot ?? {}, stageState: entry.stageSnapshot!, uiState: moment?.uiState ?? {}, pendingUIActions: moment?.pendingUIActions });
    Object.assign(target, { commands: rest.currentCommands, commandIndex: rest.currentIndex, commandStack: rest.commandStack });
    entry.stageSnapshot = rest.stageState;
    if (!moment) return;
    if (moment.uiState) moment.uiState = uiState;
    if (moment.pendingUIActions) moment.pendingUIActions = rest.pendingUIActions;
    if (moment.timers) moment.timers = live.piece(moment.timers);
}
