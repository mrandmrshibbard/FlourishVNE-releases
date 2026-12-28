import type { VNProject } from '../../../types/project';
import { buildCharacterMedia } from '../../../features/character-actions/media';
import { resolvePoseId } from '../../../features/character/poseArt';
import { OLD_EMBEDDED, OLD_MANAGED } from '../../../utils/builtArtNames';

type Fields = Record<string, any>;
const isFields = (value: unknown): value is Fields => !!value && typeof value === 'object' && !Array.isArray(value);
const isAddress = (value: unknown): value is string => typeof value === 'string' && value.startsWith('assets/');
const COMMAND_LISTS = new Set(['commands', 'currentCommands', 'commandsSnapshot', 'lists']);

function eachAddress(node: any, visit: (address: string) => string | undefined, seen = new WeakSet<object>()): void {
    if (!node || typeof node !== 'object' || seen.has(node)) return;
    seen.add(node);
    for (const key of Object.keys(node)) {
        const value = node[key];
        if (isAddress(value)) { const now = visit(value); if (now !== undefined && now !== value) node[key] = now; }
        else if (typeof value === 'object' && !(Array.isArray(node) ? false : COMMAND_LISTS.has(key))) eachAddress(value, visit, seen);
    }
}

interface ProjectArt { places: Map<string, string[]>; at: Map<string, string> }
const indexed = new WeakMap<object, ProjectArt>();
function projectArt(project: VNProject): ProjectArt {
    let art = indexed.get(project);
    if (art) return art;
    art = { places: new Map(), at: new Map() };
    const walk = (node: any, path: string) => {
        if (!node || typeof node !== 'object') return;
        for (const [key, value] of Object.entries(node)) {
            const place = path + '/' + key;
            if (isAddress(value)) { art!.at.set(place, value); art!.places.set(value, [...art!.places.get(value) ?? [], place]); }
            else walk(value, place);
        }
    };
    for (const library of ['backgrounds', 'images', 'videos', 'audio', 'characters'] as const) walk(project[library], library);
    indexed.set(project, art);
    return art;
}

export function savedArtPaths(save: unknown, project: VNProject): Record<string, string[]> | undefined {
    const { places } = projectArt(project), found: Record<string, string[]> = {};
    if (places.size) eachAddress(save, address => { const at = places.get(address); if (at) found[address] = at; return undefined; });
    return Object.keys(found).length ? found : undefined;
}

const isPlainBackground = (command: any) => command?.type === 'SetBackground' && !!command.backgroundId && !command.backgroundColor && !command.liveConditions && !command.stack;

function backgroundsBefore(list: any[], at: number): { ids: string[]; settled: boolean } {
    const ids: string[] = [];
    let closed = 0, otherSide = false;
    for (let i = Math.min(at, list.length) - 1; i >= 0; i--) {
        const command = list[i];
        if (command?.type === 'BranchEnd') closed++;
        else if (command?.type === 'BranchStart') { if (closed) closed--; else otherSide = false; }
        else if (!closed && (command?.type === 'BranchElse' || command?.type === 'BranchElseIf')) otherSide = true;
        else if (!otherSide && isPlainBackground(command)) {
            ids.push(command.backgroundId);
            if (!closed && !command.conditions?.length) return { ids, settled: true };
        }
    }
    return { ids, settled: false };
}

export function relinkSavedArt(save: any, project: VNProject): void {
    const { places, at } = projectArt(project);
    if (!places.size || !isFields(save)) return;
    const gone = (value: unknown): value is string => isAddress(value) && !places.has(value);
    let anyGone = false;
    eachAddress(save, address => { anyGone ||= gone(address); return undefined; });
    if (!anyGone) return;

    const known = new Map<string, string>();
    const either = new Map<string, string>();
    for (const [address, paths] of Object.entries(isFields(save.artPaths) ? save.artPaths : {})) {
        const now = new Set((Array.isArray(paths) ? paths : []).map(path => at.get(path)).filter(isAddress));
        if (gone(address) && now.size) (now.size === 1 ? known : either).set(address, [...now][0]);
    }

    const library = (id: string | undefined | null): Fields | undefined => id ? project.backgrounds?.[id] ?? project.images?.[id] ?? project.videos?.[id] : undefined;
    const pictureOf = (id: string | undefined | null) => { const art = library(id), url = art?.videoUrl || art?.imageUrl; return isAddress(url) ? { url, video: !!art!.videoUrl } : undefined; };
    const state: Fields = isFields(save.playerStateData) ? save.playerStateData : {};
    const history: Fields[] = Array.isArray(save.runtime?.history) ? save.runtime.history.filter(isFields) : [];

    const commands = new Map<string, Fields>();
    const addCommands = (list: any) => { if (Array.isArray(list)) for (const command of list) if (typeof command?.id === 'string' && !commands.has(command.id)) commands.set(command.id, command); };
    for (const scene of Object.values(project.scenes ?? {})) addCommands(scene?.commands);
    for (const event of Object.values(project.commonEvents ?? {})) addCommands((event as any)?.commands);
    for (const place of [state, ...history]) { addCommands(place.currentCommands ?? place.commandsSnapshot); for (const frame of place.commandStack ?? place.commandStackSnapshot ?? []) addCommands(frame?.commands); }

    const isGone = (value: unknown) => gone(value) && !known.has(value);
    const learn = (old: unknown, now: string | undefined) => { if (now && isGone(old)) known.set(old as string, now); };
    const seen = new WeakSet<object>();
    const relinkEntries = (node: any): void => {
        if (!node || typeof node !== 'object' || seen.has(node)) return;
        seen.add(node);
        if (!Array.isArray(node)) {
            if (typeof node.charId === 'string' && Array.isArray(node.imageUrls)) relinkCharacter(node);
            const command = commands.get(node.commandId ?? node.id);
            if (command?.type === 'ShowImage' && (isGone(node.imageUrl) || isGone(node.videoUrl))) {
                const now = pictureOf(command.imageId);
                learn(node.imageUrl ?? node.videoUrl, now?.url);
                if (now && now.video !== !!node.isVideo) Object.assign(node, { imageUrl: now.video ? undefined : now.url, videoUrl: now.video ? now.url : undefined, isVideo: now.video });
            } else if (command?.type === 'ShowButton' || command?.type === 'ShowItem') {
                if (isGone(node.imageUrl)) learn(node.imageUrl, pictureOf((command.image ?? (command.type === 'ShowItem' ? project.items?.[command.itemId]?.icon : undefined))?.id)?.url);
                if (isGone(node.hoverImageUrl)) learn(node.hoverImageUrl, pictureOf(command.hoverImage?.id)?.url);
            } else if (command?.type === 'PlayMovie' && isGone(node.url)) learn(node.url, pictureOf(command.videoId)?.url);
            else if (command?.type === 'SetBackground') {
                if (isGone(node.url)) learn(node.url, pictureOf(command.backgroundId)?.url);
                if (isGone(node.stage?.backgroundUrl)) learn(node.stage.backgroundUrl, pictureOf(command.backgroundId)?.url);
            }
        }
        for (const key of Object.keys(node)) if (Array.isArray(node) || !COMMAND_LISTS.has(key)) relinkEntries(node[key]);
    };
    const relinkCharacter = (entry: Fields): void => {
        const old: unknown[] = [...entry.imageUrls, ...entry.videoUrls ?? []], character = project.characters?.[entry.charId];
        if (!old.some(isGone) || !character || !isFields(entry.layerSelections)) return;
        const media = buildCharacterMedia(character, entry.layerSelections, url => url, resolvePoseId(character, entry.poseId));
        if (!media.imageUrls.length && !media.videoUrls.length) return;
        if (media.imageUrls.length === entry.imageUrls.length) entry.imageUrls.forEach((url: unknown, i: number) => learn(url, media.imageUrls[i]));
        if (media.videoUrls.length === entry.videoUrls?.length) entry.videoUrls.forEach((url: unknown, i: number) => learn(url, media.videoUrls[i]));
        const mixed = media.imageUrls.length > 0 && media.videoUrls.length > 0;
        const parts: Fields = { imageUrls: media.imageUrls, videoUrls: media.videoUrls, videoTrims: media.videoTrims, isVideo: media.hasVideo, videoLoop: media.videoLoop,
            imageBoxes: media.imageBoxes.some(Boolean) ? media.imageBoxes : undefined, videoBoxes: media.videoBoxes.some(Boolean) ? media.videoBoxes : undefined,
            imageZs: mixed ? media.imageZs : undefined, videoZs: mixed ? media.videoZs : undefined };
        for (const [key, value] of Object.entries(parts)) if (value === undefined) delete entry[key]; else entry[key] = value;
    };
    relinkEntries(state.stageState); relinkEntries(save.runtime);

    const place = (address: string) => { const managed = OLD_MANAGED.exec(address), embedded = managed ? null : OLD_EMBEDDED.exec(address);
        return managed ? { list: project.oldArtNames?.managed ?? [], n: Number(managed[1]) } : embedded ? { list: project.oldArtNames?.embedded ?? [], n: Number(embedded[1]) } : undefined; };
    const moved = (old: string, step: number | undefined): string | undefined => {
        const from = place(old), now = from && step !== undefined ? from.list[from.n + step - 1] : undefined;
        return now && kindOf(now) === kindOf(old) ? now : undefined;
    };
    const facts = [...known].flatMap(([old, now]) => { const from = place(old), n = from ? from.list.lastIndexOf(now) + 1 : 0; return from && n ? [{ list: from.list, n: from.n, step: n - from.n }] : []; }).sort((x, y) => x.n - y.n);
    const around = (old: string) => {
        const from = place(old), near = facts.filter(fact => fact.list === from?.list), before = near.filter(fact => fact.n < from!.n).at(-1), after = near.find(fact => fact.n > from!.n);
        const sure = before && after && before.step === after.step ? before.step : undefined;
        const nearest = !after || before && from!.n - before.n <= after.n - from!.n ? before : after;
        return { sure, nearest: nearest?.step, steps: [nearest, before, after].flatMap(fact => fact ? [fact.step] : []) };
    };

    interface Seen { before: string[]; anywhere: Set<string> }
    const backgrounds = new Map<string, Seen[]>();
    const addressesOf = (ids: string[], video: boolean) => ids.flatMap(id => { const now = pictureOf(id); return now && now.video === video ? [now.url] : []; });
    const everyEvent = Object.values(project.commonEvents ?? {}).flatMap((event: any) => Array.isArray(event?.commands) ? event.commands : []);
    const look = (stage: any, positions: Array<[any, any]>) => {
        const old = stage?.backgroundUrl;
        if (!isGone(old)) return;
        const lists = positions.filter(([list, index]) => Array.isArray(list) && Number.isInteger(index)), ids: string[] = [];
        for (const [list, index] of lists) { const found = backgroundsBefore(list, index); ids.push(...found.ids); if (found.settled) break; }
        const all = [...lists.flatMap(([list]) => list), ...everyEvent].filter(isPlainBackground).map(command => command.backgroundId);
        backgrounds.set(old, [...backgrounds.get(old) ?? [], { before: addressesOf(ids, !!stage.backgroundIsVideo), anywhere: new Set(addressesOf(all, !!stage.backgroundIsVideo)) }]);
    };
    const callers = (stack: any): Array<[any, any]> => Array.isArray(stack) ? [...stack].reverse().map(frame => [frame?.commands, frame?.index]) : [];
    look(state.stageState, [[state.currentCommands ?? project.scenes?.[state.currentSceneId]?.commands, state.currentIndex], ...callers(state.commandStack)]);
    for (const line of history) look(line.stageSnapshot, [[line.commandsSnapshot ?? project.scenes?.[line.sceneId]?.commands, line.commandIndex], ...callers(line.commandStackSnapshot)]);

    const byCommands = (seenAt: Seen[]) => {
        const score = new Map<string, number>();
        for (const { before } of seenAt) before.forEach((url, i) => score.set(url, (score.get(url) ?? 0) + 1 + (i ? 0 : 0.01)));
        return [...score].sort((x, y) => y[1] - x[1])[0]?.[0];
    };
    const steps = new Set([...backgrounds.keys()].flatMap(old => around(old).steps).concat(0));
    for (const [old, seenAt] of backgrounds) { const from = place(old), now = byCommands(seenAt); if (from && now) steps.add(from.list.lastIndexOf(now) + 1 - from.n); }
    let shared: number | undefined, best = 0;
    for (const step of steps) {
        const fits = [...backgrounds].map(([old, seenAt]) => { const now = moved(old, step); return !now || !seenAt.every(({ anywhere }) => anywhere.has(now)) ? 0 : seenAt.every(({ before }) => before.includes(now)) ? 3 : 1; });
        const score = fits.reduce<number>((sum, fit) => sum + fit, 0);
        if (fits.every(Boolean) && score > best) { shared = step; best = score; }
    }
    const settle = (old: string): string | undefined => {
        const { sure, nearest } = around(old), seenAt = backgrounds.get(old);
        return moved(old, sure) ?? (seenAt && (moved(old, shared) ?? byCommands(seenAt))) ?? either.get(old) ?? moved(old, nearest ?? 0);
    };
    eachAddress(save, address => {
        if (!gone(address)) return undefined;
        if (!known.has(address)) known.set(address, settle(address) ?? address);
        return known.get(address);
    });
}

const KINDS: Record<string, string> = { mp4: 'video', webm: 'video', ogv: 'video', mov: 'video', m4v: 'video', mp3: 'sound', wav: 'sound', ogg: 'sound', m4a: 'sound', aac: 'sound', flac: 'sound', opus: 'sound', ttf: 'font', otf: 'font', woff: 'font', woff2: 'font' };
const kindOf = (address: string) => KINDS[address.split('.').pop()!.toLowerCase()] ?? 'picture';
