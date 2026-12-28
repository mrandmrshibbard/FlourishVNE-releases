import { targetExists } from './movementTargets';
import { validateCharacterWaits } from '../character-actions/persistence';
import type { VNProject } from '../../types/project';
import type { InteractionSnapshot, RuntimeBackground, RuntimeOwner, RuntimeVisual, RuntimeMediaOperation } from './types';
import { ownerKey, ownerSlot, validateInteractionSnapshot } from './model';
import { resolveVideoTrim } from '../../utils/videoTrim';

export class InteractionStore {
    private owners = new Map<string, RuntimeOwner>();
    private visuals = new Map<string, RuntimeVisual>();
    private backgrounds = new Map<string, RuntimeBackground>();
    private media = new Map<string, RuntimeMediaOperation>();
    private results = new Map<string, 'complete' | 'cancelled' | 'failed'>();
    private playbackSamples = new Map<string, () => void>();
    trackPlayback(id: string, sample: () => void) { this.playbackSamples.set(id, sample); return () => { if (this.playbackSamples.get(id) === sample) this.playbackSamples.delete(id); }; }
    private listeners = new Set<() => void>();
    private version = 0;
    epoch = 0;
    positions: InteractionSnapshot['positions'] = {};
    arrivals: InteractionSnapshot['arrivals'] = {};
    subscribe = (fn: () => void) => { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; };
    revision = () => this.version;
    changed = () => { this.version++; this.listeners.forEach(fn => fn()); };
    owner(kind: RuntimeOwner['kind'], id: string, phase?: RuntimeOwner['phase']): RuntimeOwner {
        const key = ownerSlot({ kind, id, phase });
        if (!this.owners.has(key)) this.owners.set(key, { kind, id, visitId: crypto.randomUUID(), ...(phase ? { phase } : {}) });
        return this.owners.get(key)!;
    }
    findOwner(kind: RuntimeOwner['kind'], id: string, phase?: RuntimeOwner['phase']): RuntimeOwner | undefined { return this.owners.get(ownerSlot({ kind, id, phase })); }
    isCurrent(owner: RuntimeOwner): boolean { return this.owners.get(ownerSlot(owner))?.visitId === owner.visitId; }
    background(kind: RuntimeOwner['kind'], id: string): RuntimeBackground | undefined { return this.backgrounds.get(JSON.stringify([kind, id])); }
    operations(): RuntimeMediaOperation[] { return [...this.media.values()]; }
    operationStatus(id: string) { return this.media.has(id) ? 'pending' : this.results.get(id) ?? 'cancelled'; }
    private settle(id: string, result: 'complete' | 'cancelled' | 'failed') {
        this.media.delete(id); this.results.set(id, result);
        if (this.results.size > 512) this.results.delete(this.results.keys().next().value!);
    }
    begin(operation: RuntimeMediaOperation): string {
        validateInteractionSnapshot({ version: 1, runs: [], visuals: [], positions: {}, arrivals: {}, mediaOperations: [operation] });
        if (operation.owner.phase || !this.isCurrent(operation.owner)) throw Error('That screen or scene has closed.');
        if (this.media.size >= 128 && ![...this.media.values()].some(old => ownerKey(old.owner) === ownerKey(operation.owner) && old.target === operation.target && old.visualId === operation.visualId)) throw Error('Too many pictures are changing at once.');
        for (const old of this.media.values()) if (ownerKey(old.owner) === ownerKey(operation.owner) && old.target === operation.target && old.visualId === operation.visualId) this.settle(old.id, 'cancelled');
        this.media.set(operation.id, structuredClone(operation)); this.changed(); return operation.id;
    }
    ready(id: string): void {
        const op = this.media.get(id); if (!op || !this.isCurrent(op.owner)) return;
        op.phase = 'transition'; if (!op.remainingMs) this.finish(op); this.changed();
    }
    fail(id: string): void { if (this.media.has(id)) { this.settle(id, 'failed'); this.changed(); } }
    private finish(op: RuntimeMediaOperation) {
        if (op.target === 'background') {
            if (op.background) this.backgrounds.set(ownerSlot(op.owner), op.background);
            else this.backgrounds.delete(ownerSlot(op.owner));
        } else {
            const key = ownerKey(op.owner) + ':' + op.visualId;
            if (op.visual) this.visuals.set(key, op.visual); else this.visuals.delete(key);
        }
        this.settle(op.id, 'complete');
    }
    tickMedia(elapsedMs: number, active: (owner: RuntimeOwner) => boolean): void {
        const ms = Math.max(0, Math.min(100, Number.isFinite(elapsedMs) ? elapsedMs : 0)); let changed = false;
        for (const op of [...this.media.values()]) if (op.phase === 'transition' && active(op.owner)) {
            op.remainingMs = Math.max(0, op.remainingMs - ms); changed = true;
            if (!op.remainingMs) this.finish(op);
        }
        if (changed) this.changed();
    }
    setBackground(owner: RuntimeOwner, value: RuntimeBackground): boolean {
        if (owner.phase || !this.isCurrent(owner)) return false;
        this.backgrounds.set(ownerSlot(owner), structuredClone(value)); this.changed(); return true;
    }
    show(owner: RuntimeOwner, visualId: string, x: number, y: number): RuntimeVisual {
        if (owner.phase || !this.isCurrent(owner)) throw Error('That screen or scene has closed.');
        const visual = { owner: { ...owner }, visualId, instanceId: crypto.randomUUID(), x, y, visible: true };
        this.visuals.set(ownerKey(owner) + ':' + visualId, visual); this.changed(); return visual;
    }
    hide(owner: RuntimeOwner, visualId: string, expectedInstance?: string): void {
        const key = ownerKey(owner) + ':' + visualId, visual = this.visuals.get(key);
        if (!visual || expectedInstance && visual.instanceId !== expectedInstance) return;
        this.visuals.delete(key); this.changed();
    }
    forOwner(kind: RuntimeOwner['kind'], id: string): RuntimeVisual[] {
        return [...this.visuals.values()].filter(v => v.owner.kind === kind && v.owner.id === id && this.isCurrent(v.owner));
    }
    close(owner: RuntimeOwner): void {
        if (!this.isCurrent(owner)) return;
        this.owners.delete(ownerSlot(owner));
        this.backgrounds.delete(ownerSlot(owner));
        for (const op of [...this.media.values()]) if (ownerKey(op.owner) === ownerKey(owner)) this.settle(op.id, 'cancelled');
        for (const [key, v] of this.visuals) if (ownerKey(v.owner) === ownerKey(owner)) this.visuals.delete(key);
        for (const [key, p] of Object.entries(this.positions)) if (ownerKey(p.owner) === ownerKey(owner)) delete this.positions[key];
        for (const [key, a] of Object.entries(this.arrivals)) if (ownerKey(a.owner) === ownerKey(owner)) delete this.arrivals[key];
        this.changed();
    }
    retain(sceneId: string | undefined, screens: Set<string>, closing = new Set<string>()): RuntimeOwner[] {
        const removed: RuntimeOwner[] = [];
        for (const owner of [...this.owners.values()]) if (owner.phase === 'closing' ? !closing.has(ownerKey(owner)) : owner.kind === 'scene' ? owner.id !== sceneId : !screens.has(owner.id)) { removed.push(owner); this.close(owner); }
        return removed;
    }
    clear(): void {
        this.epoch++; this.playbackSamples.clear(); this.owners.clear(); this.visuals.clear(); this.backgrounds.clear(); this.media.clear(); this.results.clear(); this.positions = {}; this.arrivals = {}; this.changed();
    }
    snapshot(runs: InteractionSnapshot['runs'] = []): InteractionSnapshot | undefined {
        this.playbackSamples.forEach(sample => sample());
        if (!this.owners.size && !this.visuals.size && !this.backgrounds.size && !this.media.size && !runs.length && !Object.keys(this.positions).length && !Object.keys(this.arrivals).length) return;
        return structuredClone({ version: 1, runs, visuals: [...this.visuals.values()], positions: this.positions, arrivals: this.arrivals,
            ...(this.media.size ? { mediaOperations: this.operations() } : {}),
            surfaces: [...this.owners.values()].map(owner => ({ owner, ...(this.backgrounds.get(ownerSlot(owner)) ? { background: this.backgrounds.get(ownerSlot(owner)) } : {}) })) });
    }
    restore(value: unknown, project: VNProject): InteractionSnapshot['runs'] {
        if (value === undefined) { this.clear(); return []; }
        validateInteractionSnapshot(value);
        const allowed = (owner: RuntimeOwner) => owner.kind === 'scene' ? !!project.scenes[owner.id] : !!project.uiScreens[owner.id] && project.uiScreens[owner.id].saveLoadPolicy !== 'restart';
        for (const run of value.runs) if (run.waiting?.kind === 'transition' && run.waiting.operationId && !value.mediaOperations?.some(op => op.id === run.waiting!.operationId)) throw Error('This save is missing a picture transition. Your current game was kept.');
        validateCharacterWaits(value);
        const saved = structuredClone(value);
        const there = (owner: RuntimeOwner) => owner.kind === 'scene' || !!project.uiScreens[owner.id];
        saved.surfaces = saved.surfaces?.filter(s => there(s.owner)); saved.runs = saved.runs.filter(r => there(r.owner));
        saved.visuals = saved.visuals.filter(v => there(v.owner)); saved.mediaOperations = saved.mediaOperations?.filter(op => there(op.owner));
        saved.positions = Object.fromEntries(Object.entries(saved.positions).filter(([, p]) => there(p.owner)));
        saved.arrivals = Object.fromEntries(Object.entries(saved.arrivals).filter(([, a]) => there(a.owner)));
        for (const owner of [
            ...(saved.surfaces ?? []).map(s => s.owner), ...saved.runs.map(r => r.owner),
            ...saved.visuals.map(v => v.owner), ...Object.values(saved.positions).map(p => p.owner),
            ...(saved.mediaOperations ?? []).map(op => op.owner),
            ...Object.values(saved.arrivals).map(a => a.owner),
        ]) if (owner.kind === 'scene' && !project.scenes[owner.id]) {
            throw Error('This save uses a scene that is no longer available. Your current game was kept.');
        }
        for (const run of saved.runs) if (run.closingSceneId && !project.scenes[run.closingSceneId]) throw Error('This save uses a scene that is no longer available. Your current game was kept.');
        for (const v of [...saved.visuals, ...(saved.mediaOperations ?? []).flatMap(op => op.visual ? [op.visual] : [])]) if (!project.controlVisuals?.[v.visualId]) {
            throw Error('This save uses a picture or video that is no longer available. Your current game was kept.');
        }
        for (const p of Object.values(saved.positions)) if (p.target && !targetExists(project, p.target)) throw Error('A saved moving object is no longer available. Your current game was kept.');
        for (const a of Object.values(saved.arrivals)) {
            if (a.target && !targetExists(project,a.target)) throw Error('A saved moving object is no longer available. Your current game was kept.');
            if (a.hotspotId && !(a.owner.kind==='screen' ? project.uiScreens[a.owner.id]?.elements[a.hotspotId]?.type==='HotSpot'
                : project.scenes[a.owner.id]?.commands.some(c=>c.id===a.hotspotId&&c.type==='ShowHotSpot'))
                && !Object.values(project.commonEvents??{}).some(e=>e.commands.some(c=>c.id===a.hotspotId&&c.type==='ShowHotSpot'))) {
                throw Object.assign(Error('A saved hot spot is no longer available. Your current game was kept.'), {code:'arrival_hotspot_missing'});
            }
        }
        const media = (id?: string | null): any => id ? project.images[id] ?? project.backgrounds[id] ?? project.videos[id] : undefined;
        const artOf = (def: NonNullable<RuntimeVisual['definition']>) => def.kind === 'movie' ? def.videoId : def.imageId;
        const asItIsNow = (v: RuntimeVisual): boolean => {
            const own = project.controlVisuals![v.visualId], art = artOf(v.definition ?? own);
            if (!art || media(art)) return true;
            const now = media(artOf(own)), trim = now && resolveVideoTrim(own, now);
            if (now) v.definition = { ...structuredClone(own), trimStart: trim.start, trimEnd: trim.end };
            return !!now;
        };
        const stillThere = (bg?: RuntimeBackground): RuntimeBackground | undefined => {
            if (!bg || [bg.backgroundId, bg.videoId].every(id => !id || media(id))) return bg;
            const { backgroundId: _picture, videoId: _video, ...rest } = bg;
            return rest.color ? rest : undefined;
        };
        saved.visuals = saved.visuals.filter(asItIsNow);
        for (const s of saved.surfaces ?? []) if (s.background && !(s.background = stillThere(s.background))) delete s.background;
        for (const op of saved.mediaOperations ?? []) {
            if (op.visual && !asItIsNow(op.visual)) delete op.visual;
            if (op.background && !(op.background = stillThere(op.background))) delete op.background;
        }
        this.epoch++; this.playbackSamples.clear(); this.owners.clear(); this.visuals.clear(); this.backgrounds.clear(); this.media.clear(); this.results.clear(); this.positions = {}; this.arrivals = {};
        const keep = (owner: RuntimeOwner) => { if (!allowed(owner)) return false; this.owners.set(ownerSlot(owner), owner); return true; };
        for (const surface of saved.surfaces ?? []) if (keep(surface.owner) && surface.background) this.backgrounds.set(ownerSlot(surface.owner), surface.background);
        for (const op of saved.mediaOperations ?? []) if (keep(op.owner)) this.media.set(op.id, { ...op, phase: 'loading' });
        for (const v of saved.visuals) if (keep(v.owner) && project.controlVisuals?.[v.visualId]) this.visuals.set(ownerKey(v.owner) + ':' + v.visualId, v);
        for (const [key, p] of Object.entries(saved.positions)) if (keep(p.owner)) this.positions[key] = p;
        for (const [key, a] of Object.entries(saved.arrivals)) if (keep(a.owner)) this.arrivals[key] = a;
        const runs = saved.runs.filter(run => keep(run.owner)); this.changed(); return runs;
    }
}
