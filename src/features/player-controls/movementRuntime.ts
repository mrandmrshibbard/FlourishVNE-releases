import { ArrivalRuntime, type ArrivalTargetSample } from './arrivalRuntime';
import type { VNProject } from '../../types/project';
import type { MovementControl, RuntimeOwner, VisualTarget } from './types';
import { ownerKey, targetKey, positionKey, movementDelta } from './model';
import { retargetPositions } from '../character-actions/characterSwap';
import { InteractionStore } from './runtimeStore';
import { PlayerInputDispatcher } from './inputDispatcher';
import { alongAxes, boundedDelta, enclosing, inverse, oversizedFor, rectPoints, transformPoint, type Point } from './movementModel';
import { elementMatrix, visualFootprint } from './movementGeometry';
import { projectHasMovement, isTrackedTarget } from './movementTargets';
import type { ArrivalTrigger } from './types';
import { TweenManager, type TweenTargetType } from '../../components/live-preview/systems/tweenManager';
import type { InputOwner, InputState } from './inputDispatcher';
import { between, facingFlip, pickWanderDirection, wanderTimes, followStep, type FollowState } from './movementReactions';

interface WanderState { phase: 'rest' | 'walk'; left: number; dir: Point; blocked?: Point }
export interface MovementMotion { moving: boolean; since: number }

export interface MovementAdapter {
    owner: RuntimeOwner; targets: VisualTarget[]; instance: string; placement: string;
    active?: boolean; selectable?: boolean; dragging?: boolean;
    contentBox?: import('../../types').VNContentBox;
    tween?: { id: string; type: TweenTargetType };
}
interface Entry {
    element: HTMLElement; read: () => MovementAdapter; key: string; epoch: number; tweenRevision: number;
    walkedOn?: string; takenOver?: number;
}
const leftTop = (element: HTMLElement) => element.style.left + '|' + element.style.top;
export class MovementRuntime {
    private entries = new Set<Entry>();
    private listeners = new Set<() => void>();
    private status = '';
    private version = 0;
    subscribe = (fn: () => void) => { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; };
    revision = () => this.version;
    private changed() { this.version++; this.listeners.forEach(fn => fn()); }
    private frame = 0;
    random: () => number = Math.random;
    held: (target: VisualTarget) => boolean = () => false;
    carries: () => Array<{ carried: VisualTarget; carrier: VisualTarget; x: number; y: number }> = () => [];
    private wanders = new Map<string, WanderState>();
    private follows = new Map<string, FollowState>();
    catchHost?: { running(owner: RuntimeOwner, control: MovementControl): boolean; run(owner: RuntimeOwner, control: MovementControl): void };
    private motions = new Map<string, MovementMotion>();
    motionOf(controlId: string): MovementMotion | undefined { return this.motions.get(controlId); }
    stagePaused: () => boolean = () => false;
    private stageIds: { project: VNProject; ids: Set<string> } | null = null;
    private stageMovementIds(): Set<string> {
        const project = this.project();
        if (this.stageIds?.project !== project) this.stageIds = { project, ids: new Set(Object.values(project.scenes ?? {}).flatMap(scene => (scene?.playerControls?.movements ?? []).map(m => m.id))) };
        return this.stageIds.ids;
    }
    private settle(moving: Set<string>, force = false) {
        const now = performance.now(), kept = !force && this.stagePaused() ? this.stageMovementIds() : null;
        for (const [id, m] of this.motions) if (m.moving !== moving.has(id) && !kept?.has(id)) this.motions.set(id, { moving: moving.has(id), since: now });
        for (const id of moving) if (!this.motions.has(id)) this.motions.set(id, { moving: true, since: now });
    }
    private wanderDirection(owner: InputOwner, control: MovementControl, entry: Entry, seconds: number, state: InputState): Point {
        if (state.foregroundDialogue || control.enabled === false || !state.conditions(control) || owner.canMove?.(control) === false) return { x: 0, y: 0 };
        const key = entry.key + '|' + control.id, times = wanderTimes(control);
        let w = this.wanders.get(key);
        if (!w) { w = { phase: 'rest', left: between(times.restMin, times.restMax, this.random), dir: { x: 0, y: 0 } }; this.wanders.set(key, w); }
        w.left -= seconds;
        if (w.left <= 0) {
            if (w.phase === 'rest') { w.phase = 'walk'; w.left = between(times.walkMin, times.walkMax, this.random); w.dir = pickWanderDirection(control.axes, w.blocked, this.random); w.blocked = undefined; }
            else { w.phase = 'rest'; w.left = between(times.restMin, times.restMax, this.random); }
        }
        return w.phase === 'walk' ? w.dir : { x: 0, y: 0 };
    }
    private followDirection(owner: InputOwner, control: MovementControl, entry: Entry, state: InputState): Point {
        if (state.foregroundDialogue || control.enabled === false || !state.conditions(control) || owner.canMove?.(control) === false || !control.followTarget || !owner.runtimeOwner) return { x: 0, y: 0 };
        const other = this.findTarget(owner.runtimeOwner, control.followTarget);
        if (!other || other === entry || !this.available(other, true)) return { x: 0, y: 0 };
        const self = enclosing(this.footprint(entry)), target = enclosing(this.footprint(other)), viewport = entry.element.closest<HTMLElement>('[data-vn-play-root]')?.getBoundingClientRect();
        if (!viewport?.width || !Number.isFinite(self.x) || !Number.isFinite(target.x)) return { x: 0, y: 0 };
        const key = entry.key + '|' + control.id;
        const step = followStep(control.driver === 'chase' ? 'chase' : 'follow', control.axes, self, target, viewport.width, this.follows.get(key) ?? {}, control.followDistance);
        this.follows.set(key, step.state);
        if (step.caught && control.catchActions?.length && this.catchHost && !this.catchHost.running(owner.runtimeOwner, control)) this.catchHost.run(owner.runtimeOwner, control);
        return step.dir;
    }
    speedFactor: (control: MovementControl) => number = () => 1;
    private carryStep(state: InputState) {
        for (const c of this.carries()) for (const owner of state.owners) {
            const ro = owner.runtimeOwner; if (!ro || ro.kind !== 'scene') continue;
            const carrier = this.findTarget(ro, c.carrier), carried = this.findTarget(ro, c.carried);
            if (!carrier || !carried || carrier === carried || !this.available(carrier, true)) continue;
            const cr = enclosing(this.footprint(carrier)), g = this.geometry(carried);
            if (!g || !Number.isFinite(cr.x)) break;
            const kr = enclosing(g.points), screen = { x: cr.x + cr.width * c.x / 100 - (kr.x + kr.width / 2), y: cr.y + cr.height * c.y / 100 - (kr.y + kr.height / 2) };
            if (Math.hypot(screen.x, screen.y) < 0.25) break;
            const p = this.position(carried, true); if (!p) break;
            const local = { x: g.inv.a * screen.x + g.inv.c * screen.y, y: g.inv.b * screen.x + g.inv.d * screen.y };
            p.x += local.x / g.width * 100; p.y += local.y / g.height * 100; this.draw(carried);
            break;
        }
    }
    private wanderBlocked(entry: Entry, control: MovementControl) {
        const w = this.wanders.get(entry.key + '|' + control.id); if (!w || w.phase !== 'walk') return;
        w.blocked = w.dir; w.phase = 'rest'; w.left = between(wanderTimes(control).restMin, wanderTimes(control).restMax, this.random);
    }
    readonly arrivals:ArrivalRuntime;
    private arrivalMotions=new Map<Entry,Point[]>();
    constructor(readonly store: InteractionStore, readonly input: PlayerInputDispatcher, private project: () => VNProject) {
        this.arrivals=new ArrivalRuntime(store,input,(owner,target,trigger)=>this.arrivalSample(owner,target,trigger));
    }
    private footprint(entry:Entry) {
        const matrix=elementMatrix(entry.element),inv=inverse(matrix);if(!inv)return [];
        return rectPoints(enclosing(visualFootprint(entry.element,entry.read().contentBox).map(p=>transformPoint(inv,p)))).map(p=>transformPoint(matrix,p));
    }
    private arrivalSample(owner:RuntimeOwner,target:VisualTarget,trigger?:ArrivalTrigger):ArrivalTargetSample|undefined {
        if(trigger?.anyMovement){
            const entry=this.findTarget(owner,target);
            if(!entry||!this.available(entry,true))return;
            const a=entry.read();
            if([...entry.element.querySelectorAll('img,video')].some(el=>el instanceof HTMLImageElement ? !el.complete || !el.naturalWidth : el instanceof HTMLVideoElement && el.readyState<1))return {identity:a.instance,points:[],waiting:true};
            return {identity:a.instance,points:this.footprint(entry),before:this.arrivalMotions.get(entry),continuous:true};
        }
        const state=this.input.currentState();
        const configured=state.owners.some(o=>o.runtimeOwner&&ownerKey(o.runtimeOwner)===ownerKey(owner)&&o.controls?.movements?.some(m=>m.enabled!==false&&targetKey(m.target)===targetKey(target)&&state.conditions(m)));
        if(!configured)return;
        const entry=[...this.entries].reverse().find(e=>{const a=e.read();return a.selectable!==false&&ownerKey(a.owner)===ownerKey(owner)&&a.targets.some(t=>targetKey(t)===targetKey(target));});
        if(!entry||!this.available(entry,true))return;
        const a=entry.read();
        if(!this.enabled(entry,true))return {identity:a.instance,points:[],waiting:true};
        return {identity:JSON.stringify([a.instance,a.placement,entry.tweenRevision]),points:this.footprint(entry),before:this.arrivalMotions.get(entry),dragging:a.dragging};
    }
    configured(owner: RuntimeOwner, targets: VisualTarget[], instance?: string) {
        const p = this.project(), controls = owner.kind === 'scene' ? p.scenes[owner.id]?.playerControls : p.uiScreens[owner.id]?.playerControls;
        return [...(controls?.movements ?? []), ...(owner.kind === 'scene' ? p.playerControls?.movements ?? [] : [])].some(m => targets.some(t => targetKey(t) === targetKey(m.target)))
            || targets.some(t => isTrackedTarget(p, owner, t))
            || instance !== undefined && targets.length > 0 && !!this.store.positions[positionKey(owner, targets[0], instance)];
    }
    private findTarget(owner: RuntimeOwner, target: VisualTarget) {
        return [...this.entries].reverse().find(e => { const a = e.read(); return a.selectable !== false && ownerKey(a.owner) === ownerKey(owner) && a.targets.some(t => targetKey(t) === targetKey(target)); });
    }
    footprintOf(owner: RuntimeOwner, target: VisualTarget): Point[] | undefined {
        const entry = this.findTarget(owner, target);
        return entry && this.available(entry, true) ? this.footprint(entry) : undefined;
    }
    private key(adapter: MovementAdapter) { return positionKey(adapter.owner, adapter.targets[0], adapter.instance); }
    retargetCharacter(from: string, to: string, fromInstance: string, toInstance: string) { retargetPositions(this.store.positions, from, to, fromInstance, toInstance); }
    private available(entry:Entry,allowDrag=false) {
        const a=entry.read();
        return a.active !== false && a.selectable !== false && (allowDrag || !a.dragging) && !a.owner.phase && this.store.isCurrent(a.owner)
            && entry.element.isConnected && ![entry.element,...this.ancestors(entry.element)].some(el=>{const s=getComputedStyle(el);return s.visibility==='hidden'||s.display==='none'||Number(s.opacity)===0;});
    }
    private *ancestors(element:HTMLElement){for(let p=element.parentElement;p;p=p.parentElement)yield p;}
    private enabled(entry: Entry, allowDrag=false) {
        const a = entry.read();
        return this.available(entry,allowDrag)
            && ![...entry.element.querySelectorAll('img,video')].some(el=>el instanceof HTMLImageElement ? !el.complete || !el.naturalWidth : el instanceof HTMLVideoElement && el.readyState<1)
            && !entry.element.getAnimations().some(animation => animation.playState === 'running' && Number.isFinite(animation.effect?.getTiming().iterations) && animation.effect?.getTiming().iterations !== 0)
            && !this.store.operations().some(op => ownerKey(op.owner) === ownerKey(a.owner) && a.targets.some(t => t.kind === 'visual' && t.visualId === op.visualId))
            && !(a.tween && TweenManager.hasTween(a.tween.id, a.tween.type))
            && !a.targets.some(t => this.held(t));
    }
    private find(owner: RuntimeOwner, control: MovementControl) {
        return [...this.entries].reverse().find(entry => { const a = entry.read(); return a.selectable !== false && ownerKey(a.owner) === ownerKey(owner) && a.targets.some(t => targetKey(t) === targetKey(control.target)); });
    }
    canMove(owner: RuntimeOwner, control: MovementControl) { const entry = this.find(owner, control); return !!entry && this.enabled(entry); }
    reason(owner: RuntimeOwner, control: MovementControl): 'missingTarget' | 'targetBusy' | 'oversized' | 'active' {
        const entry = this.find(owner, control); if (!entry) return 'missingTarget';
        if (!this.enabled(entry)) return 'targetBusy';
        const g = this.geometry(entry); if (!g) return 'targetBusy';
        const rect = enclosing(control.bounds ? g.points.map(p=>transformPoint(g.inv,p)) : g.points);
        const width=control.bounds ? control.bounds.width*g.width/100 : g.viewport.width, height=control.bounds ? control.bounds.height*g.height/100 : g.viewport.height;
        return oversizedFor(control.axes, rect, width, height) ? 'oversized' : 'active';
    }
    attach(element: HTMLElement, read: () => MovementAdapter) {
        const tween = read().tween;
        const entry = { element, read, key: this.key(read()), epoch: this.store.epoch, tweenRevision: tween ? TweenManager.movementRevision(tween.id,tween.type) : 0 }; this.entries.add(entry); this.draw(entry); this.changed();
        const untrack = this.store.trackPlayback('movement:' + crypto.randomUUID(), () => this.draw(entry));
        return () => { untrack(); this.entries.delete(entry); element.style.removeProperty('translate'); element.style.removeProperty('scale'); };
    }
    refresh(element: HTMLElement) { for(const entry of this.entries) if(entry.element === element) this.draw(entry); }
    private layout(entry: Entry) {
        const style = getComputedStyle(entry.element), parent = entry.element.offsetParent as HTMLElement | null;
        if (!parent) return null;
        const ps = getComputedStyle(parent), width = parseFloat(ps.width) || parent.clientWidth, height = parseFloat(ps.height) || parent.clientHeight;
        if (!width || !height) return null;
        return { parent, width, height, x: (parseFloat(style.left) || 0) / width * 100, y: (parseFloat(style.top) || 0) / height * 100 };
    }
    private position(entry: Entry, create = false) {
        const a = entry.read(), key = this.key(a);
        if (entry.key !== key || entry.epoch !== this.store.epoch) { entry.key = key; entry.epoch = this.store.epoch; entry.element.style.removeProperty('translate'); entry.element.style.removeProperty('scale'); }
        let p = this.store.positions[key];
        const revision = a.tween ? TweenManager.movementRevision(a.tween.id,a.tween.type) : 0;
        if (p?.placement !== undefined && p.placement !== a.placement || revision !== entry.tweenRevision || a.tween && TweenManager.isMoving(a.tween.id, a.tween.type)) {
            delete this.store.positions[key]; p = undefined; this.undraw(entry);
        }
        entry.tweenRevision = revision;
        if (!p && create) {
            const layout = this.layout(entry); if (!layout) return;
            p = this.store.positions[key] = { x: 0, y: 0, owner: { ...a.owner }, target: a.targets[0], instance: a.instance, placement: a.placement, base: { x: layout.x, y: layout.y } };
        }
        return p;
    }
    private undraw(entry: Entry) {
        const { tween } = entry.read(), now = performance.now();
        if (tween && entry.walkedOn === leftTop(entry.element) && TweenManager.isMoving(tween.id, tween.type) && now - (entry.takenOver ??= now) < 250) return;
        entry.walkedOn = entry.takenOver = undefined;
        entry.element.style.removeProperty('translate'); entry.element.style.removeProperty('scale');
    }
    private draw(entry: Entry) {
        const p = this.position(entry);
        if (!p) { this.undraw(entry); return; }
        if (p.flip) entry.element.style.scale = '-1 1'; else entry.element.style.removeProperty('scale');
        const layout = this.layout(entry); if (!layout) return;
        entry.walkedOn = leftTop(entry.element); entry.takenOver = undefined;
        entry.element.style.translate = `${(p.x + (p.base?.x ?? layout.x) - layout.x) * layout.width / 100}px ${(p.y + (p.base?.y ?? layout.y) - layout.y) * layout.height / 100}px`;
    }
    private geometry(entry: Entry) {
        const layout = this.layout(entry), viewport = entry.element.closest<HTMLElement>('[data-vn-play-root]');
        if (!layout || !viewport) return null;
        const matrix = elementMatrix(layout.parent), inv = inverse(matrix); if (!inv) return null;
        const rect = viewport.getBoundingClientRect(), project = this.project();
        const vw = parseFloat(getComputedStyle(viewport).width) || viewport.clientWidth, vh = parseFloat(getComputedStyle(viewport).height) || viewport.clientHeight;
        if (!vw || !vh) return null;
        return { ...layout, matrix, inv, points: visualFootprint(entry.element,entry.read().contentBox), viewport: { x: rect.left, y: rect.top, width: rect.width, height: rect.height },
            logicalWidth: layout.width / vw * (project.gameResolution?.width || 1920), logicalHeight: layout.height / vh * (project.gameResolution?.height || 1080) };
    }
    tick(seconds: number) {
        const state = this.input.currentState();
        this.arrivalMotions.clear();
        for (const entry of this.entries) this.draw(entry);
        const status = [...this.entries].map(e => e.key + this.enabled(e)).join('|') + state.token + state.suspended + state.blocking;
        if (status !== this.status) { this.status = status; this.changed(); }
        if (state.suspended || state.blocking || document.hidden) { this.settle(new Set()); return; }
        const moved = new Set<Entry>(), moving = new Set<string>();
        for (const owner of state.owners) for (const control of owner.controls?.movements ?? []) {
            if (!owner.runtimeOwner) continue;
            const entry = this.find(owner.runtimeOwner, control);
            if (!entry || moved.has(entry) || !this.enabled(entry)) continue;
            const direction = control.driver === 'wander' ? this.wanderDirection(owner, control, entry, seconds, state)
                : control.driver === 'follow' || control.driver === 'chase' ? this.followDirection(owner, control, entry, state)
                : this.input.movementDirection(owner.token, control);
            if (!direction.x && !direction.y) continue;
            const g = this.geometry(entry); if (!g) continue;
            const logical = movementDelta(direction.x, direction.y, control.speed * this.speedFactor(control), seconds);
            if(!logical.x && !logical.y)continue;
            const p = this.position(entry, true); if (!p) continue;
            const local = { x: logical.x / g.logicalWidth * g.width, y: logical.y / g.logicalHeight * g.height };
            let accepted: Point;
            if (control.bounds) {
                const b = control.bounds;
                if (![b.x,b.y,b.width,b.height].every(Number.isFinite) || b.width <= 0 || b.height <= 0) continue;
                accepted = boundedDelta(enclosing(g.points.map(p => transformPoint(g.inv, p))), { x: b.x * g.width / 100, y: b.y * g.height / 100, width: b.width * g.width / 100, height: b.height * g.height / 100 }, local);
            } else {
                const screen = { x: g.matrix.a * local.x + g.matrix.c * local.y, y: g.matrix.b * local.x + g.matrix.d * local.y };
                const bounded = boundedDelta(enclosing(g.points), g.viewport, screen);
                accepted = { x: g.inv.a * bounded.x + g.inv.c * bounded.y, y: g.inv.b * bounded.x + g.inv.d * bounded.y };
            }
            accepted = alongAxes(control.axes, accepted);
            if(accepted.x || accepted.y)this.arrivalMotions.set(entry,this.footprint(entry));
            const tiny = Math.hypot(accepted.x, accepted.y) < Math.hypot(local.x, local.y) * 1e-3;
            if (control.driver === 'wander' && tiny) this.wanderBlocked(entry, control);
            if (!tiny) {
                moving.add(control.id);
                const flip = facingFlip(control.facing, accepted.x);
                if (flip) p.flip = true; else if (flip === false) delete p.flip;
            }
            p.x += accepted.x / g.width * 100; p.y += accepted.y / g.height * 100;
            this.draw(entry); moved.add(entry);
        }
        this.carryStep(state);
        this.settle(moving);
        this.arrivals.tick();
    }
    takeDrag(owner: RuntimeOwner, target: VisualTarget): Point {
        const entry = [...this.entries].find(e => ownerKey(e.read().owner) === ownerKey(owner) && e.read().targets.some(t => targetKey(t) === targetKey(target)));
        if (!entry) return { x: 0, y: 0 };
        const p = this.position(entry), layout = this.layout(entry);
        const delta = p && layout ? { x: p.x + (p.base?.x ?? layout.x) - layout.x, y: p.y + (p.base?.y ?? layout.y) - layout.y } : { x: 0, y: 0 };
        delete this.store.positions[entry.key]; entry.element.style.removeProperty('translate'); return delta;
    }
    start() { this.stop(); if(!projectHasMovement(this.project()))return () => this.stop(); let last = performance.now(); const tick = (now: number) => { this.tick(Math.max(0, (now - last) / 1000)); last = now; this.frame = requestAnimationFrame(tick); }; this.frame = requestAnimationFrame(tick); return () => this.stop(); }
    stop() { cancelAnimationFrame(this.frame); this.frame = 0; this.input.cancel(); this.wanders.clear(); this.follows.clear(); this.settle(new Set(), true); }
}
