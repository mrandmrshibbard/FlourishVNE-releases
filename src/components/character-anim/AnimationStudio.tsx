import { characterEffectLabel } from '../../features/dialogue-effects/groups';
import React, { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { clipGroupsForStack } from '../../features/character/clipping';
import ClipMask from '../ui/ClipMask';
import { useTranslation } from 'react-i18next';
import { useProject } from '../../contexts/ProjectContext';
import { useToast } from '../../contexts/ToastContext';
import {
    AnimLaneKind, getAnimClipboard, setAnimClipboard,
    copyAnimationToClipboard, copyLaneToClipboard,
    remapAnimationForCharacter, remapLaneKeysForLayer,
    lanesCompatible, keysPastDuration, copyAnimationsToClipboard } from './animClipboard';
import { useStudioDraftBoundary } from '../../hooks/useStudioDraftBoundary';
import { sameProjectValue } from '../../utils/projectHistory';
import { projectTransaction } from '../../state/projectTransaction';
import { VNID } from '../../types';
import { VNCharacter, VNCharacterAnimation, VNAnimationTrack } from '../../features/character/types';
import { applyAnimationFrame, rotationAt, layerAdjustAt, layerAdjustParts, characterMotionAt } from '../../features/character/spriteAnim';
import { layerBoxStyle, layerBoxTransform } from '../../features/character/layout';
import { buildCharacterMedia } from '../live-preview/command-handlers/characterHandler';
import { resolveFieldUrl } from '../../utils/assetStore';
import { PlusIcon, TrashIcon, XMarkIcon } from '../icons';
import UIActionsListEditor from '../ui/UIActionsListEditor';
import { AnimationEffectsFields, effectsSummary } from './AnimationEffectsFields';
import { NumberField } from '../ui/NumberField';
import ConditionsEditor from '../ui/ConditionsEditor';
import { DEFAULT_POSE_OWNER, animationForPose, animationsInPose, expressionsInPose, layerInPose } from '../../features/character/poseVersions';
import { playCountChoices, playCountOf, playCountUpdate, triggerUpdate, showsWhenItEnds, type AnimationTrigger, type PlayCount } from '../../features/character/animationPlayCount';
import { animationTurn, TURN_PLAYS_LIMIT, TURN_MS_LIMIT } from '../../features/character/animationTurn';
import { idleWait, IDLE_MIN_MS, IDLE_MAX_MS } from '../../features/character/animationWait';
import { PoseOwnerSelect } from '../character-poses/PoseOwnerSelect';

const inputCls = 'bg-[var(--bg-primary)] text-white p-1 rounded-md border border-[var(--border-default)] text-xs min-w-0';
const secondsOf = (ms: number) => Math.round(ms / 100) / 10;
export const speedRange = (from: number, to: number): { speedMin?: number; speedMax?: number } => {
    const clamp = (v: number) => Number.isFinite(v) ? Math.min(400, Math.max(10, Math.round(v))) : 100;
    const a = clamp(from), b = clamp(to);
    return a === 100 && b === 100 ? { speedMin: undefined, speedMax: undefined } : { speedMin: a, speedMax: b };
};

export const SNAP_OPTIONS: Array<{ ms: number; label: string }> = [
    { ms: Math.round(1000 / 24), label: '1/24 s' },
    { ms: Math.round(1000 / 12), label: '1/12 s' },
    { ms: 100, label: '1/10 s' },
    { ms: 250, label: '1/4 s' },
    { ms: 0, label: 'Free' },
];
export const DEFAULT_SNAP_MS = Math.round(1000 / 12);
const SNAP_STORAGE_KEY = 'flourish:animSnapMs';
export const savedSnapMs = (): number => {
    try {
        const raw = localStorage.getItem(SNAP_STORAGE_KEY);
        const ms = raw == null ? NaN : Number(raw);
        return SNAP_OPTIONS.some(o => o.ms === ms) ? ms : DEFAULT_SNAP_MS;
    } catch { return DEFAULT_SNAP_MS; }
};
const saveSnapMs = (ms: number) => { try { localStorage.setItem(SNAP_STORAGE_KEY, String(ms)); } catch {  } };

export const snapTo = (ms: number, snap: number, max: number): number => {
    const v = snap > 0 ? Math.round(ms / snap) * snap : Math.round(ms);
    return Math.min(Math.max(0, v), max);
};

export const rulerStepMs = (pxPerMs: number): number => {
    for (const step of [50, 100, 250, 500, 1000, 2000, 5000]) {
        if (step * pxPerMs >= 60) return step;
    }
    return 10000;
};

type PickerState = {
    trackIndex: number;
    atMs: number;
    keyIndex?: number;
};

export const AnimationStudio: React.FC<{
    character: VNCharacter;
    projectId: string;
    onClose: () => void;
    poseId?: VNID | null;
    onPoseChange?: (poseId: VNID | null) => void;
}> = ({ character, projectId, onClose, poseId, onPoseChange }) => {
    const { t } = useTranslation('characters');
    const { dispatch, project } = useProject();
    const [ownPose, setOwnPose] = useState<VNID | null>(poseId ?? null);
    const rawPose = onPoseChange ? (poseId ?? null) : ownPose;
    const pose = rawPose && character.poses?.[rawPose] ? rawPose : null;
    const setPose = (id: VNID | null) => { if (onPoseChange) onPoseChange(id); else setOwnPose(id); };
    const poseList = Object.values(character.poses || {}) as Array<{ id: VNID; name: string }>;
    const anims = animationsInPose(character, pose);
    const [selectedId, setSelectedId] = useState<VNID | null>(anims[0]?.id ?? null);
    useEffect(() => {
        if (selectedId && anims.some(a => a.id === selectedId)) return;
        const here = selectedId ? animationForPose(character, selectedId, pose) : undefined;
        setSelectedId(here && anims.some(a => a.id === here.id) ? here.id : anims[0]?.id ?? null);
    }, [pose, selectedId, character.animations]);
    const addAnim = () => {
        const newAnimationId = `anim-${Math.random().toString(36).substring(2, 9)}` as VNID;
        dispatch({ type: 'ADD_CHARACTER_ANIMATION', payload: { characterId: character.id, name: t('anim.newName', 'New animation'), newAnimationId, ...(pose ? { poseId: pose } : {}) } });
        setSelectedId(newAnimationId);
    };
    const [clickEditorOpen, setClickEditorOpen] = useState(false);
    const [effectsEditorOpen, setEffectsEditorOpen] = useState(false);
    const [conditionsEditorOpen, setConditionsEditorOpen] = useState(false);
    const anim = selectedId ? character.animations?.[selectedId] : undefined;

    const [timeMs, setTimeMs] = useState(0);
    const [playing, setPlaying] = useState(false);
    const [pxPerMs, setPxPerMs] = useState(0.6);
    const [snapMs, setSnapMsState] = useState(savedSnapMs);
    const setSnapMs = (ms: number) => { setSnapMsState(ms); saveSnapMs(ms); };
    const [picker, setPicker] = useState<PickerState | null>(null);
    const [drag, setDrag] = useState<{ trackIndex: number; keyIndex: number; atMs: number } | null>(null);
    const dragAtMsRef = useRef(0);
    const dragMovedRef = useRef(false);
    const [rotDrag, setRotDrag] = useState<{ trackIndex: number; keyIndex: number; atMs: number } | null>(null);
    const rotDragAtMsRef = useRef(0);
    const rotDragMovedRef = useRef(false);
    const [rotPicker, setRotPicker] = useState<{ trackIndex: number; atMs: number; keyIndex?: number; deg: number } | null>(null);
    const [sclDrag, setSclDrag] = useState<{ trackIndex: number; keyIndex: number; atMs: number } | null>(null);
    const sclDragAtMsRef = useRef(0);
    const sclDragMovedRef = useRef(false);
    const [sclPicker, setSclPicker] = useState<{ trackIndex: number; atMs: number; keyIndex?: number; sx: number; sy: number } | null>(null);
    const [fadDrag, setFadDrag] = useState<{ trackIndex: number; keyIndex: number; atMs: number } | null>(null);
    const fadDragAtMsRef = useRef(0);
    const fadDragMovedRef = useRef(false);
    const [fadPicker, setFadPicker] = useState<{ trackIndex: number; atMs: number; keyIndex?: number; opacity: number } | null>(null);
    const [movDrag, setMovDrag] = useState<{ trackIndex: number; keyIndex: number; atMs: number } | null>(null);
    const movDragAtMsRef = useRef(0);
    const movDragMovedRef = useRef(false);
    const [movPicker, setMovPicker] = useState<{ trackIndex: number; atMs: number; keyIndex?: number; dx: number; dy: number } | null>(null);
    const [movPlaceDrag, setMovPlaceDrag] = useState<{ startX: number; startY: number; baseDx: number; baseDy: number } | null>(null);
    const [motDrag, setMotDrag] = useState<{ keyIndex: number; atMs: number } | null>(null);
    const motDragAtMsRef = useRef(0);
    const motDragMovedRef = useRef(false);
    const [motPicker, setMotPicker] = useState<{ atMs: number; keyIndex?: number; dx: number; dy: number } | null>(null);
    const [motPlaceDrag, setMotPlaceDrag] = useState<{ startX: number; startY: number; baseDx: number; baseDy: number } | null>(null);
    const [adjPicker, setAdjPicker] = useState<number | null>(null);
    const gesturePaused=useRef(false);
    const clearEditors = () => {
        gesturePaused.current=false;
        setPicker(null); setRotPicker(null); setSclPicker(null); setFadPicker(null);
        setMovPicker(null); setMotPicker(null); setAdjPicker(null);
        setDrag(null);setRotDrag(null);setSclDrag(null);setFadDrag(null);setMovDrag(null);setMotDrag(null);setLiveNudge(null);liveNudgeRef.current=null;setNudgeDrag(null);setMovPlaceDrag(null);setMotPlaceDrag(null);pendingBase.current=null;
    };
    const closeEditors = () => {
        if(draftDirty){boundary.requestClose();return false;}clearEditors();return true;
    };

    const toast = useToast();
    const [, bumpClip] = useReducer((x: number) => x + 1, 0);
    const clip = getAnimClipboard();
    const newAnimId = () => `anim-${Math.random().toString(36).substring(2, 9)}` as VNID;

    const duplicateAnim = () => {
        if (!anim) return;
        const newId = newAnimId();
        dispatch({ type: 'DUPLICATE_CHARACTER_ANIMATION', payload: { characterId: character.id, animationId: anim.id, newAnimationId: newId } });
        setSelectedId(newId);
    };
    const [ticked, setTicked] = useState<Set<VNID>>(new Set());
    const tickedAnims = anims.filter(a => ticked.has(a.id));
    const copyTicked = () => {
        if (!tickedAnims.length) return;
        setAnimClipboard(tickedAnims.length === 1 ? copyAnimationToClipboard(character, tickedAnims[0]) : copyAnimationsToClipboard(character, tickedAnims));
        bumpClip();
        toast.success(tickedAnims.length === 1 ? t('anim.copied', 'Copied — open any character’s Animation Studio and press Paste')
            : t('anim.copiedMany', 'Copied {{count}} animations — open any character’s Animation Studio and press Paste', { count: tickedAnims.length }));
        setTicked(new Set());
    };
    const pasteMany = () => {
        const c = getAnimClipboard();
        if (c?.kind !== 'animations') return;
        let matched = 0, total = 0, kept = 0;
        const ids = new Map<VNID, VNID>(c.items.map(item => [item.anim.id, newAnimId()]));
        const pasted = c.items.map(item => {
            const { animation, matchedTracks, totalTracks, keptActions } = remapAnimationForCharacter(item, character, ids.get(item.anim.id)!, pose, ids);
            if (c.sourceCharacterId === character.id) animation.name = `${animation.name} (copy)`;
            if (pose) animation.poseId = pose; else delete animation.poseId;
            matched += matchedTracks; total += totalTracks; kept += keptActions;
            return animation;
        });
        dispatch({ type: 'APPLY_PROJECT_TRANSACTION', payload: { actions: pasted.map(animation => ({ type: 'IMPORT_CHARACTER_ANIMATION', payload: { characterId: character.id, animation } })) } } as any);
        setSelectedId(pasted[0]?.id ?? null);
        if (matched < total) toast.info(t('anim.pasteManyMatched', 'Pasted {{count}} animations. Matched {{m}} of {{n}} rows by layer name — unmatched rows say “Pick a layer…”', { count: pasted.length, m: matched, n: total }));
        else toast.success(t('anim.pastedMany', 'Pasted {{count}} animations', { count: pasted.length }));
        clicksKeptNote(kept, c.sourceCharacterId);
    };
    const clicksKeptNote = (kept: number, sourceCharacterId: VNID) => {
        if (kept > 0) toast.info(t('anim.pasteClicksKept', 'Some On click actions still act on {{name}}, because this character has nothing with the same name. Check them under On click.', { name: project.characters?.[sourceCharacterId]?.name ?? '?' }));
    };
    const copyAnim = () => {
        if (!anim) return;
        setAnimClipboard(copyAnimationToClipboard(character, anim));
        bumpClip();
        toast.success(t('anim.copied', 'Copied — open any character’s Animation Studio and press Paste'));
    };
    const pasteAnim = () => {
        const c = getAnimClipboard();
        if (c?.kind !== 'animation') return;
        const newId = newAnimId();
        const { animation, matchedTracks, totalTracks, keptActions } = remapAnimationForCharacter(c, character, newId, pose);
        if (pose) animation.poseId = pose; else delete animation.poseId;
        if (c.sourceCharacterId === character.id) animation.name = `${animation.name} (copy)`;
        dispatch({ type: 'IMPORT_CHARACTER_ANIMATION', payload: { characterId: character.id, animation } });
        setSelectedId(newId);
        if (matchedTracks < totalTracks) {
            toast.info(t('anim.pasteMatched', 'Matched {{m}} of {{n}} rows by layer name — unmatched rows say “Pick a layer…”', { m: matchedTracks, n: totalTracks }));
        } else {
            toast.success(t('anim.pasted', 'Pasted'));
        }
        clicksKeptNote(keptActions, c.sourceCharacterId);
    };
    const copyLane = (lane: AnimLaneKind, keys: Array<{ atMs: number }> | undefined, layerId?: VNID) => {
        if (!keys?.length) return;
        setAnimClipboard(copyLaneToClipboard(character, lane, keys as any, layerId));
        bumpClip();
        toast.success(t('anim.laneCopied', 'Keys copied — a Paste button appears on matching strips'));
    };
    const pasteLane = (lane: AnimLaneKind, ti: number, layerId?: VNID) => {
        const c = getAnimClipboard();
        if (c?.kind !== 'lane' || !anim || !lanesCompatible(c.lane, lane)) return;
        const keys = remapLaneKeysForLayer(c, character, layerId) as any[];
        const track = anim.tracks[ti];
        if (lane === 'frames') { if (track) setTrack(ti, { ...track, keys: [...keys].sort((a, b) => a.atMs - b.atMs) }); }
        else if (lane === 'rot') setRotKeys(ti, keys);
        else if (lane === 'scl') setSclKeys(ti, keys);
        else if (lane === 'fade') setFadeKeys(ti, keys);
        else if (lane === 'mov') setMovKeys(ti, keys);
        else setMotKeys(keys);
        if (keysPastDuration(keys, duration)) {
            toast.info(t('anim.pasteLate', 'Some keys sit after {{ms}} ms — lengthen the animation to play them', { ms: duration }));
        } else {
            toast.success(t('anim.lanePasted', 'Keys pasted'));
        }
    };
    const laneCopyBtn = (lane: AnimLaneKind, keys: Array<{ atMs: number }> | undefined, layerId?: VNID) => (
        <button
            onClick={e => { e.stopPropagation(); copyLane(lane, keys, layerId); }}
            disabled={!keys?.length}
            className="flex-shrink-0 w-5 h-5 flex items-center justify-center rounded border border-[var(--border-default)] text-[10px] text-[var(--text-muted)] hover:text-white hover:bg-[var(--bg-tertiary)] disabled:opacity-30"
            title={t('anim.laneCopy', 'Copy this strip’s keys — paste them on any matching strip, even another character’s')}
        >⧉</button>
    );
    const lanePasteBtn = (lane: AnimLaneKind, ti: number, layerId?: VNID) => {
        const c = getAnimClipboard();
        if (c?.kind !== 'lane' || !lanesCompatible(c.lane, lane)) return null;
        return (
            <button
                onClick={e => { e.stopPropagation(); pasteLane(lane, ti, layerId); }}
                className="flex-shrink-0 h-5 px-1 flex items-center justify-center rounded border border-fuchsia-400/60 bg-fuchsia-500/10 text-[10px] text-fuchsia-300 hover:bg-fuchsia-500/20"
                title={t('anim.lanePaste', 'Paste {{n}} copied keys here — replaces this strip’s keys (undo brings them back)', { n: c.keys.length })}
            >⤓{c.keys.length}</button>
        );
    };

    const update = (updates: Partial<VNCharacterAnimation>) => {
        if(!anim)return false;
        const original=pendingBase.current;
        const action={type:'UPDATE_CHARACTER_ANIMATION' as const,payload:{characterId:character.id,animationId:original?.animation.id||anim.id,updates}};
        const accepted=original?projectTransaction(dispatch,'Edit animation key',send=>{send(action);return true;},{projectId:original.projectId,path:['characters',original.characterId,'animations',original.animation.id],value:original.animation}):(dispatch as (action:any)=>unknown)(action)!==false;
        if(!accepted)setDraftError(t("localization.AnimationStudio.the_animation_changed_or_its_edit_was_not_accepted", "The animation changed or its edit was not accepted. Your pending values are still here."));
        return !!accepted;
    };

    const setTrack = (i: number, track: VNAnimationTrack | null) => {
        if (!anim) return;
        const tracks = track === null ? anim.tracks.filter((_, j) => j !== i) : anim.tracks.map((tr, j) => (j === i ? track : tr));
        return update({ tracks });
    };

    const layers = (Object.values(character.layers || {}) as any[]).filter(l => layerInPose(character, l, pose));
    const duration = Math.max(1, anim?.durationMs || 1);

    useEffect(() => {
        if (!playing || !anim) return;
        let raf = 0;
        const start = performance.now() - timeMs;
        const tick = (now: number) => {
            raf = requestAnimationFrame(tick);
            const t = now - start;
            if (anim.loop) setTimeMs(((t % duration) + duration) % duration);
            else if (t >= duration) { setTimeMs(duration); setPlaying(false); }
            else setTimeMs(t);
        };
        raf = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(raf);
    }, [playing, anim?.id, anim?.loop, duration]);

    const previewAnim = useMemo(() => {
        if (!anim) return anim;
        const splice = <K extends { atMs: number }>(keys: K[] | undefined, entry: K, keyIndex: number | null | undefined): K[] => {
            const arr = [...(keys || [])];
            if (keyIndex != null) arr[keyIndex] = entry; else arr.push(entry);
            return arr.sort((a, b) => a.atMs - b.atMs);
        };
        const patchTrack = (ti: number, patch: (tr: VNAnimationTrack) => VNAnimationTrack): VNCharacterAnimation =>
            ({ ...anim, tracks: anim.tracks.map((tr, i) => (i === ti ? patch(tr) : tr)) });
        if (rotPicker && anim.tracks[rotPicker.trackIndex]) {
            return patchTrack(rotPicker.trackIndex, tr => ({ ...tr, rotationKeys: splice(tr.rotationKeys, { atMs: rotPicker.atMs, deg: rotPicker.deg }, rotPicker.keyIndex) }));
        }
        if (sclPicker && anim.tracks[sclPicker.trackIndex]) {
            return patchTrack(sclPicker.trackIndex, tr => ({ ...tr, scaleKeys: splice(tr.scaleKeys, { atMs: sclPicker.atMs, sx: sclPicker.sx, sy: sclPicker.sy }, sclPicker.keyIndex) }));
        }
        if (fadPicker && anim.tracks[fadPicker.trackIndex]) {
            return patchTrack(fadPicker.trackIndex, tr => ({ ...tr, fadeKeys: splice(tr.fadeKeys, { atMs: fadPicker.atMs, opacity: fadPicker.opacity }, fadPicker.keyIndex) }));
        }
        if (movPicker && anim.tracks[movPicker.trackIndex]) {
            return patchTrack(movPicker.trackIndex, tr => ({ ...tr, moveKeys: splice(tr.moveKeys, { atMs: movPicker.atMs, dx: movPicker.dx, dy: movPicker.dy }, movPicker.keyIndex) }));
        }
        if (motPicker) {
            return { ...anim, motionKeys: splice(anim.motionKeys, { atMs: motPicker.atMs, dx: motPicker.dx, dy: motPicker.dy }, motPicker.keyIndex) };
        }
        return anim;
    }, [anim, rotPicker, sclPicker, fadPicker, movPicker, motPicker]);

    const preview = useMemo(() => {
        const firstExpr = expressionsInPose(character, pose)[0] as any;
        const baseSel = firstExpr?.layerConfiguration ?? {};
        const sel = previewAnim ? applyAnimationFrame(baseSel, previewAnim, timeMs) : baseSel;
        const wrap = (u: string) => resolveFieldUrl(projectId, u) || u;
        const media = buildCharacterMedia(character as any, sel, wrap, pose ?? undefined);
        return {
            ...media,
            clips: clipGroupsForStack(character, media.imageUrls.map((url, i) => ({ layerId: media.imageLayerIds[i], url, box: media.imageBoxes[i] }))),
            adjust: previewAnim ? layerAdjustAt(previewAnim, timeMs) : {},
            motion: previewAnim ? characterMotionAt(previewAnim, timeMs) : null,
        };
    }, [character, previewAnim, timeMs, projectId, pose]);

    const laneRefs = useRef<Map<number, HTMLDivElement>>(new Map());
    useEffect(() => {
        if (!drag || !anim) return;
        const lane = laneRefs.current.get(drag.trackIndex);
        const onMove = (e: PointerEvent) => {
            if(gesturePaused.current)return;
            if (!lane) return;
            const rect = lane.getBoundingClientRect();
            const ms = snapTo((e.clientX - rect.left) / pxPerMs, snapMs, duration);
            dragMovedRef.current = true;
            dragAtMsRef.current = ms;
            setDrag(d => (d ? { ...d, atMs: ms } : d));
        };
        const onUp = () => {
            if(gesturePaused.current)return;
            const finalAtMs = dragAtMsRef.current;
            const track = anim.tracks[drag.trackIndex];
            if (track && dragMovedRef.current && track.keys[drag.keyIndex]?.atMs !== finalAtMs) {
                if(!setTrack(drag.trackIndex,{...track,keys:track.keys.map((k,j)=>j===drag.keyIndex?{...k,atMs:finalAtMs}:k)}))return;
            } else if (!dragMovedRef.current) {
                if(!closeEditors())return;
                setPlaying(false);
                setTimeMs(track?.keys[drag.keyIndex]?.atMs ?? drag.atMs);
                setPicker({ trackIndex: drag.trackIndex, atMs: drag.atMs, keyIndex: drag.keyIndex });
            }
            setDrag(null);
        };
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp, { once: true });
        return () => { window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); };
    }, [drag?.trackIndex, drag?.keyIndex, pxPerMs, snapMs, duration, anim]);

    const setRotKeys = (ti: number, keys: Array<{ atMs: number; deg: number }>) => {
        if (!anim) return;
        const track = anim.tracks[ti];
        if (!track) return;
        return setTrack(ti, { ...track, rotationKeys: keys.length ? [...keys].sort((a, b) => a.atMs - b.atMs) : undefined });
    };

    const setSclKeys = (ti: number, keys: Array<{ atMs: number; sx: number; sy: number }>) => {
        if (!anim) return;
        const track = anim.tracks[ti];
        if (!track) return;
        return setTrack(ti, { ...track, scaleKeys: keys.length ? [...keys].sort((a, b) => a.atMs - b.atMs) : undefined });
    };

    const sclLaneRefs = useRef<Map<number, HTMLDivElement>>(new Map());
    useEffect(() => {
        if (!sclDrag || !anim) return;
        const lane = sclLaneRefs.current.get(sclDrag.trackIndex);
        const onMove = (e: PointerEvent) => {
            if(gesturePaused.current)return;
            if (!lane) return;
            const rect = lane.getBoundingClientRect();
            const ms = snapTo((e.clientX - rect.left) / pxPerMs, snapMs, duration);
            sclDragMovedRef.current = true;
            sclDragAtMsRef.current = ms;
            setSclDrag(d => (d ? { ...d, atMs: ms } : d));
        };
        const onUp = () => {
            if(gesturePaused.current)return;
            const finalAtMs = sclDragAtMsRef.current;
            const track = anim.tracks[sclDrag.trackIndex];
            const keys = track?.scaleKeys || [];
            if (track && sclDragMovedRef.current && keys[sclDrag.keyIndex]?.atMs !== finalAtMs) {
                if(!setSclKeys(sclDrag.trackIndex, keys.map((k, j) => (j === sclDrag.keyIndex ? { ...k, atMs: finalAtMs } : k))))return;
            } else if (!sclDragMovedRef.current) {
                const k = keys[sclDrag.keyIndex];
                if (k) { if(!closeEditors())return; setPlaying(false); setTimeMs(k.atMs); setSclPicker({ trackIndex: sclDrag.trackIndex, atMs: k.atMs, keyIndex: sclDrag.keyIndex, sx: k.sx ?? 1, sy: k.sy ?? 1 }); }
            }
            setSclDrag(null);
        };
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp, { once: true });
        return () => { window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); };
    }, [sclDrag?.trackIndex, sclDrag?.keyIndex, pxPerMs, snapMs, duration, anim]);

    const setFadeKeys = (ti: number, keys: Array<{ atMs: number; opacity: number }>) => {
        if (!anim) return;
        const track = anim.tracks[ti];
        if (!track) return;
        return setTrack(ti, { ...track, fadeKeys: keys.length ? [...keys].sort((a, b) => a.atMs - b.atMs) : undefined });
    };

    const fadLaneRefs = useRef<Map<number, HTMLDivElement>>(new Map());
    useEffect(() => {
        if (!fadDrag || !anim) return;
        const lane = fadLaneRefs.current.get(fadDrag.trackIndex);
        const onMove = (e: PointerEvent) => {
            if(gesturePaused.current)return;
            if (!lane) return;
            const rect = lane.getBoundingClientRect();
            const ms = snapTo((e.clientX - rect.left) / pxPerMs, snapMs, duration);
            fadDragMovedRef.current = true;
            fadDragAtMsRef.current = ms;
            setFadDrag(d => (d ? { ...d, atMs: ms } : d));
        };
        const onUp = () => {
            if(gesturePaused.current)return;
            const finalAtMs = fadDragAtMsRef.current;
            const track = anim.tracks[fadDrag.trackIndex];
            const keys = track?.fadeKeys || [];
            if (track && fadDragMovedRef.current && keys[fadDrag.keyIndex]?.atMs !== finalAtMs) {
                if(!setFadeKeys(fadDrag.trackIndex, keys.map((k, j) => (j === fadDrag.keyIndex ? { ...k, atMs: finalAtMs } : k))))return;
            } else if (!fadDragMovedRef.current) {
                const k = keys[fadDrag.keyIndex];
                if (k) { if(!closeEditors())return; setPlaying(false); setTimeMs(k.atMs); setFadPicker({ trackIndex: fadDrag.trackIndex, atMs: k.atMs, keyIndex: fadDrag.keyIndex, opacity: k.opacity ?? 1 }); }
            }
            setFadDrag(null);
        };
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp, { once: true });
        return () => { window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); };
    }, [fadDrag?.trackIndex, fadDrag?.keyIndex, pxPerMs, snapMs, duration, anim]);

    const setMovKeys = (ti: number, keys: Array<{ atMs: number; dx: number; dy: number }>) => {
        if (!anim) return;
        const track = anim.tracks[ti];
        if (!track) return;
        return setTrack(ti, { ...track, moveKeys: keys.length ? [...keys].sort((a, b) => a.atMs - b.atMs) : undefined });
    };

    const movLaneRefs = useRef<Map<number, HTMLDivElement>>(new Map());
    useEffect(() => {
        if (!movDrag || !anim) return;
        const lane = movLaneRefs.current.get(movDrag.trackIndex);
        const onMove = (e: PointerEvent) => {
            if(gesturePaused.current)return;
            if (!lane) return;
            const rect = lane.getBoundingClientRect();
            const ms = snapTo((e.clientX - rect.left) / pxPerMs, snapMs, duration);
            movDragMovedRef.current = true;
            movDragAtMsRef.current = ms;
            setMovDrag(d => (d ? { ...d, atMs: ms } : d));
        };
        const onUp = () => {
            if(gesturePaused.current)return;
            const finalAtMs = movDragAtMsRef.current;
            const track = anim.tracks[movDrag.trackIndex];
            const keys = track?.moveKeys || [];
            if (track && movDragMovedRef.current && keys[movDrag.keyIndex]?.atMs !== finalAtMs) {
                if(!setMovKeys(movDrag.trackIndex, keys.map((k, j) => (j === movDrag.keyIndex ? { ...k, atMs: finalAtMs } : k))))return;
            } else if (!movDragMovedRef.current) {
                const k = keys[movDrag.keyIndex];
                if (k) { if(!closeEditors())return; setPlaying(false); setTimeMs(k.atMs); setMovPicker({ trackIndex: movDrag.trackIndex, atMs: k.atMs, keyIndex: movDrag.keyIndex, dx: k.dx ?? 0, dy: k.dy ?? 0 }); }
            }
            setMovDrag(null);
        };
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp, { once: true });
        return () => { window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); };
    }, [movDrag?.trackIndex, movDrag?.keyIndex, pxPerMs, snapMs, duration, anim]);

    const setMotKeys = (keys: Array<{ atMs: number; dx: number; dy: number }>) => {
        if (!anim) return;
        return update({ motionKeys: keys.length ? [...keys].sort((a, b) => a.atMs - b.atMs) : undefined });
    };

    const motLaneRef = useRef<HTMLDivElement | null>(null);
    useEffect(() => {
        if (!motDrag || !anim) return;
        const lane = motLaneRef.current;
        const onMove = (e: PointerEvent) => {
            if(gesturePaused.current)return;
            if (!lane) return;
            const rect = lane.getBoundingClientRect();
            const ms = snapTo((e.clientX - rect.left) / pxPerMs, snapMs, duration);
            motDragMovedRef.current = true;
            motDragAtMsRef.current = ms;
            setMotDrag(d => (d ? { ...d, atMs: ms } : d));
        };
        const onUp = () => {
            if(gesturePaused.current)return;
            const finalAtMs = motDragAtMsRef.current;
            const keys = anim.motionKeys || [];
            if (motDragMovedRef.current && keys[motDrag.keyIndex]?.atMs !== finalAtMs) {
                if(!setMotKeys(keys.map((k, j) => (j === motDrag.keyIndex ? { ...k, atMs: finalAtMs } : k))))return;
            } else if (!motDragMovedRef.current) {
                const k = keys[motDrag.keyIndex];
                if (k) { if(!closeEditors())return; setPlaying(false); setTimeMs(k.atMs); setMotPicker({ atMs: k.atMs, keyIndex: motDrag.keyIndex, dx: k.dx ?? 0, dy: k.dy ?? 0 }); }
            }
            setMotDrag(null);
        };
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp, { once: true });
        return () => { window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); };
    }, [motDrag?.keyIndex, pxPerMs, snapMs, duration, anim]);

    const previewRef = useRef<HTMLDivElement | null>(null);
    const [liveNudge, setLiveNudge] = useState<{ dx: number; dy: number } | null>(null);
    const liveNudgeRef = useRef<{ dx: number; dy: number } | null>(null);
    const [nudgeDrag, setNudgeDrag] = useState<{ startX: number; startY: number; baseDx: number; baseDy: number } | null>(null);

    const editedTrack = picker && picker.keyIndex != null && anim ? anim.tracks[picker.trackIndex] : undefined;
    const editedKey = editedTrack && picker?.keyIndex != null ? editedTrack.keys[picker.keyIndex] : undefined;
    const editedLayerId = editedTrack?.layerId;

    const setKeyNudge = (ti: number, ki: number, dx: number, dy: number) => {
        if (!anim) return;
        const track = anim.tracks[ti];
        if (!track) return;
        const r = (v: number) => Math.round(v * 10) / 10;
        return setTrack(ti, {
            ...track,
            keys: track.keys.map((k, j) => (j === ki ? { ...k, dx: r(dx) || undefined, dy: r(dy) || undefined } : k)),
        });
    };

    const slideNudge = (dx: number, dy: number) => {
        const next = { dx, dy };
        liveNudgeRef.current = next;
        setLiveNudge(next);
    };
    const commitSlideNudge = () => {
        const final = liveNudgeRef.current;
        if(final&&picker?.keyIndex!=null&&!setKeyNudge(picker.trackIndex,picker.keyIndex,final.dx,final.dy))return;
        liveNudgeRef.current = null;
        setLiveNudge(null);
    };

    useEffect(() => {
        if (!nudgeDrag || !picker || picker.keyIndex == null) return;
        const box = previewRef.current?.getBoundingClientRect();
        const onMove = (e: PointerEvent) => {
            if(gesturePaused.current)return;
            if (!box || box.width <= 0) return;
            const next = {
                dx: nudgeDrag.baseDx + ((e.clientX - nudgeDrag.startX) / box.width) * 100,
                dy: nudgeDrag.baseDy + ((e.clientY - nudgeDrag.startY) / box.height) * 100,
            };
            liveNudgeRef.current = next;
            setLiveNudge(next);
        };
        const onUp = () => {
            if(gesturePaused.current)return;
            const final = liveNudgeRef.current;
            if(final&&picker.keyIndex!=null&&!setKeyNudge(picker.trackIndex,picker.keyIndex,final.dx,final.dy))return;
            liveNudgeRef.current = null;
            setLiveNudge(null);
            setNudgeDrag(null);
        };
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp, { once: true });
        return () => { window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); };
    }, [nudgeDrag]);

    useEffect(() => {
        if (!picker || picker.keyIndex == null) return;
        const onKey = (e: KeyboardEvent) => {
            if((e.target as HTMLElement)?.closest('[role=dialog]'))return;
            if (!e.key.startsWith('Arrow')) return;
            const target = e.target as HTMLElement | null;
            if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) return;
            e.preventDefault();
            const step = e.shiftKey ? 2 : 0.5;
            const dx = (editedKey?.dx ?? 0) + (e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0);
            const dy = (editedKey?.dy ?? 0) + (e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0);
            setKeyNudge(picker.trackIndex, picker.keyIndex!, dx, dy);
        };
        window.addEventListener('keydown', onKey, true);
        return () => window.removeEventListener('keydown', onKey, true);
    }, [picker?.trackIndex, picker?.keyIndex, editedKey?.dx, editedKey?.dy]);

    const alignGhost = useMemo(() => {
        if (!picker || picker.keyIndex == null || !editedTrack || !editedLayerId) return null;
        const prev = editedTrack.keys[picker.keyIndex - 1];
        if (!prev?.assetId) return null;
        const wrap = (u: string) => resolveFieldUrl(projectId, u) || u;
        const media = buildCharacterMedia(character as any, { [editedLayerId]: prev.assetId } as any, wrap, undefined);
        const idx = (media.imageLayerIds as Array<string | null>).findIndex(l => l === editedLayerId);
        if (idx < 0) return null;
        return {
            url: media.imageUrls[idx],
            box: media.imageBoxes[idx],
            dx: prev.dx ?? 0,
            dy: prev.dy ?? 0,
        };
    }, [picker, editedTrack, editedLayerId, character, projectId]);

    useEffect(() => {
        if (!movPlaceDrag) return;
        const box = previewRef.current?.getBoundingClientRect();
        const r = (v: number) => Math.round(v * 10) / 10;
        const onMove = (e: PointerEvent) => {
            if(gesturePaused.current)return;
            if (!box || box.width <= 0) return;
            setMovPicker(p => p ? {
                ...p,
                dx: r(movPlaceDrag.baseDx + ((e.clientX - movPlaceDrag.startX) / box.width) * 100),
                dy: r(movPlaceDrag.baseDy + ((e.clientY - movPlaceDrag.startY) / box.height) * 100),
            } : p);
        };
        const onUp = () => setMovPlaceDrag(null);
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp, { once: true });
        return () => { window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); };
    }, [movPlaceDrag]);

    useEffect(() => {
        if (!motPlaceDrag) return;
        const box = previewRef.current?.getBoundingClientRect();
        const r = (v: number) => Math.round(v * 10) / 10;
        const onMove = (e: PointerEvent) => {
            if(gesturePaused.current)return;
            if (!box || box.width <= 0) return;
            setMotPicker(p => p ? {
                ...p,
                dx: r(motPlaceDrag.baseDx + ((e.clientX - motPlaceDrag.startX) / box.width) * 100),
                dy: r(motPlaceDrag.baseDy + ((e.clientY - motPlaceDrag.startY) / box.height) * 100),
            } : p);
        };
        const onUp = () => setMotPlaceDrag(null);
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp, { once: true });
        return () => { window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); };
    }, [motPlaceDrag]);


    const pivotMarker = useMemo(() => {
        const ti = rotPicker?.trackIndex ?? sclPicker?.trackIndex ?? adjPicker;
        if (ti == null || !anim) return null;
        const track = anim.tracks[ti];
        if (!track) return null;
        const idx = ((preview.imageLayerIds ?? []) as Array<string | null>).findIndex(l => l === track.layerId);
        const box = (idx >= 0 ? preview.imageBoxes[idx] : undefined) ?? { x: 0, y: 0, width: 100, height: 100 };
        const px = track.pivotX ?? 50;
        const py = track.pivotY ?? 50;
        return { left: box.x + (box.width * px) / 100, top: box.y + (box.height * py) / 100 };
    }, [rotPicker?.trackIndex, sclPicker?.trackIndex, adjPicker, anim, preview]);

    const setTrackAdjust = (ti: number, patch: { offsetX?: number; offsetY?: number; pivotX?: number; pivotY?: number }) => {
        if (!anim) return;
        const track = anim.tracks[ti];
        if (!track) return;
        const next: any = { ...track, ...patch };
        if (!next.offsetX) delete next.offsetX;
        if (!next.offsetY) delete next.offsetY;
        if (next.pivotX === 50 || next.pivotX === undefined || !Number.isFinite(next.pivotX)) delete next.pivotX;
        if (next.pivotY === 50 || next.pivotY === undefined || !Number.isFinite(next.pivotY)) delete next.pivotY;
        setTrack(ti, next);
    };

    const rotLaneRefs = useRef<Map<number, HTMLDivElement>>(new Map());
    useEffect(() => {
        if (!rotDrag || !anim) return;
        const lane = rotLaneRefs.current.get(rotDrag.trackIndex);
        const onMove = (e: PointerEvent) => {
            if(gesturePaused.current)return;
            if (!lane) return;
            const rect = lane.getBoundingClientRect();
            const ms = snapTo((e.clientX - rect.left) / pxPerMs, snapMs, duration);
            rotDragMovedRef.current = true;
            rotDragAtMsRef.current = ms;
            setRotDrag(d => (d ? { ...d, atMs: ms } : d));
        };
        const onUp = () => {
            if(gesturePaused.current)return;
            const finalAtMs = rotDragAtMsRef.current;
            const track = anim.tracks[rotDrag.trackIndex];
            const keys = track?.rotationKeys || [];
            if (track && rotDragMovedRef.current && keys[rotDrag.keyIndex]?.atMs !== finalAtMs) {
                if(!setRotKeys(rotDrag.trackIndex, keys.map((k, j) => (j === rotDrag.keyIndex ? { ...k, atMs: finalAtMs } : k))))return;
            } else if (!rotDragMovedRef.current) {
                const k = keys[rotDrag.keyIndex];
                if (k) { if(!closeEditors())return; setPlaying(false); setTimeMs(k.atMs); setRotPicker({ trackIndex: rotDrag.trackIndex, atMs: k.atMs, keyIndex: rotDrag.keyIndex, deg: k.deg }); }
            }
            setRotDrag(null);
        };
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp, { once: true });
        return () => { window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); };
    }, [rotDrag?.trackIndex, rotDrag?.keyIndex, pxPerMs, snapMs, duration, anim]);

    const assetsOf = (layerId: VNID) => {
        const layer = character.layers?.[layerId];
        return layer ? (Object.values(layer.assets || {}) as any[]).filter(a => !a.videoUrl && !a.isVideo) : [];
    };
    const thumbOf = (layerId: VNID, assetId: VNID | null): string | null => {
        if (!assetId) return null;
        const asset = character.layers?.[layerId]?.assets?.[assetId];
        const url = asset?.imageUrl;
        return url ? (resolveFieldUrl(projectId, url) || url) : null;
    };

    const commitPickerChoice = (assetId: VNID | null) => {
        if (!picker || !anim) return;
        const track = anim.tracks[picker.trackIndex];
        if (!track) { setPicker(null); return; }
        const keys = picker.keyIndex != null
            ? track.keys.map((k, j) => (j === picker.keyIndex ? { ...k, assetId } : k))
            : [...track.keys, { atMs: picker.atMs, assetId }];
        setTrack(picker.trackIndex, { ...track, keys });
        setPicker(null);
    };
    const deletePickedKey = () => {
        if (!picker || picker.keyIndex == null || !anim) return;
        const track = anim.tracks[picker.trackIndex];
        if (track) setTrack(picker.trackIndex, { ...track, keys: track.keys.filter((_, j) => j !== picker.keyIndex) });
        setPicker(null);
    };

    const pendingBase=useRef<{projectId:string;characterId:string;animation:VNCharacterAnimation;baseProject:typeof project;initial:unknown}|null>(null);
    const [draftError,setDraftError]=useState('');
    const numeric=rotPicker?{lane:'rotationKeys',...rotPicker}:sclPicker?{lane:'scaleKeys',...sclPicker}:fadPicker?{lane:'fadeKeys',...fadPicker}:movPicker?{lane:'moveKeys',...movPicker}:motPicker?{lane:'motionKeys',...motPicker}:null;
    const dragging=drag?{lane:'keys',...drag}:rotDrag?{lane:'rotationKeys',...rotDrag}:sclDrag?{lane:'scaleKeys',...sclDrag}:fadDrag?{lane:'fadeKeys',...fadDrag}:movDrag?{lane:'moveKeys',...movDrag}:motDrag?{lane:'motionKeys',...motDrag}:null;
    const hasPending=!!(numeric||dragging||liveNudge);
    if(hasPending&&!pendingBase.current&&anim)pendingBase.current={projectId,characterId:character.id,animation:structuredClone(anim),baseProject:project?structuredClone(project):undefined,initial:structuredClone(numeric)};
    if(!hasPending)pendingBase.current=null;
    const draftUpdates=():Partial<VNCharacterAnimation>=>{
        const original=pendingBase.current?.animation;if(!original)return {};
        const next=structuredClone(original);
        const keyEdit:any=numeric||dragging;
        if(keyEdit){
            const {lane,trackIndex,keyIndex,...values}=keyEdit;
            const target:any=lane==='motionKeys'?next:next.tracks[trackIndex];
            if(!target)throw Error(t("localization.AnimationStudio.the_original_animation_track_is_missing", "The original animation track is missing."));
            const keys=[...(target[lane]||[])];
            if(keyIndex!=null){if(!keys[keyIndex])throw Error(t("localization.AnimationStudio.the_original_animation_key_is_missing", "The original animation key is missing."));keys[keyIndex]={...keys[keyIndex],...values};}
            else keys.push(values);
            target[lane]=keys.sort((a,b)=>a.atMs-b.atMs);
        }
        if(liveNudge&&picker?.keyIndex!=null){
            const key=next.tracks[picker.trackIndex]?.keys[picker.keyIndex];if(!key)throw Error(t("localization.AnimationStudio.the_original_frame_is_missing", "The original frame is missing."));
            Object.assign(key,{dx:Math.round(liveNudge.dx*10)/10,dy:Math.round(liveNudge.dy*10)/10});
        }
        const updates:Partial<VNCharacterAnimation>={};
        if(!sameProjectValue(next.tracks,original.tracks))updates.tracks=next.tracks;
        if(!sameProjectValue(next.motionKeys,original.motionKeys))updates.motionKeys=next.motionKeys;
        return updates;
    };
    const draftDirty=!!pendingBase.current&&((!!numeric&&!sameProjectValue(numeric,pendingBase.current.initial))||!!dragging&&Object.keys(draftUpdates()).length>0||!!liveNudge&&Object.keys(draftUpdates()).length>0);
    const applyDraft=()=>{
        if(!pendingBase.current)return true;
        if(numeric&&!draftDirty&&numeric.keyIndex!=null){clearEditors();return true;}
        const updates=draftUpdates();
        if(Object.keys(updates).length&&!update(updates))return false;
        clearEditors();setDraftError('');return true;
    };
    const boundary=useStudioDraftBoundary(draftDirty,clearEditors,applyDraft,{
        applyKeepsOpen:true,applyLabel:t("localization.AnimationStudio.apply_key", "Apply key"),applyError:draftError||undefined,
        beforeReview:()=>{gesturePaused.current=true;setPlaying(false);setMovPlaceDrag(null);setMotPlaceDrag(null);setNudgeDrag(null);},
        recovery:()=>{
            const original=pendingBase.current;if(!original)throw Error(t("localization.AnimationStudio.the_animation_draft_is_unavailable", "The animation draft is unavailable."));
            return {projectId:original.projectId,projectTitle:project?.title||'Project',baseProject:original.baseProject,kind:'animation',label:characterEffectLabel(character)+' / '+original.animation.name,
                guard:{projectId:original.projectId,path:['characters',original.characterId,'animations',original.animation.id],value:original.animation},
                actions:[{type:'UPDATE_CHARACTER_ANIMATION',payload:{characterId:original.characterId,animationId:original.animation.id,updates:draftUpdates()}}],editorState:{numeric,dragging,liveNudge}};
        },
    });
    const leaveStudio=()=>boundary.requestTransition(()=>{clearEditors();onClose();},t("localization.AnimationStudio.close_animation_studio", "close Animation Studio"));
    const editorOpen=!!(picker||rotPicker||sclPicker||fadPicker||movPicker||motPicker||adjPicker!==null||hasPending);
    const onStudioKeyDown=(e:React.KeyboardEvent)=>{
        if(e.key==='Escape'&&!e.defaultPrevented&&clickEditorOpen){e.preventDefault();e.stopPropagation();setClickEditorOpen(false);return;}
        if(e.key==='Escape'&&!e.defaultPrevented&&effectsEditorOpen){e.preventDefault();e.stopPropagation();setEffectsEditorOpen(false);return;}
        if(e.key==='Escape'&&!e.defaultPrevented&&conditionsEditorOpen){e.preventDefault();e.stopPropagation();setConditionsEditorOpen(false);return;}
        if(e.key==='Escape'&&!e.defaultPrevented&&!editorOpen){e.preventDefault();e.stopPropagation();leaveStudio();return;}
        boundary.onKeyDown(e);
    };

    const timelineWidth = Math.max(200, duration * pxPerMs);
    const step = rulerStepMs(pxPerMs);
    const rulerMarks: number[] = [];
    for (let m = 0; m <= duration; m += step) rulerMarks.push(m);

    return (
        <div ref={boundary.studioRef} tabIndex={-1} onMouseDown={e=>e.stopPropagation()} onKeyDownCapture={boundary.onKeyDownCapture} onKeyDown={onStudioKeyDown} className="fixed inset-0 z-[10000] bg-black/70 flex items-center justify-center p-4">
            {boundary.dialog}
            <div className="bg-[var(--bg-secondary)] border border-[var(--border-subtle)] rounded-xl w-[96vw] max-w-[1700px] h-[92vh] flex flex-col overflow-hidden">
                <div className="flex items-center justify-between px-4 py-2 border-b border-[var(--border-subtle)]">
                    <h2 className="text-sm font-bold text-white">{t('anim.title', 'Animations')} — {characterEffectLabel(character)}</h2>
                    <button onClick={leaveStudio} className="p-1 text-[var(--text-muted)] hover:text-white" title={t('anim.close', 'Close')}><XMarkIcon className="w-4 h-4" /></button>
                </div>
                {hasPending ? boundary.notice : <p className="px-4 py-2 text-sm text-[var(--text-secondary)]">{t("localization.AnimationStudio.animation_settings_apply_to_the_project_immediately", "Animation settings apply to the project immediately. Apply key edits in their editor, then Save the project file.")}</p>}
                <div className="flex flex-1 min-h-0">
                    <div className="w-48 border-r border-[var(--border-subtle)] p-2 space-y-1 overflow-y-auto flex-shrink-0">
                        {poseList.length > 0 && (
                            <label className="block text-[10px] text-[var(--text-muted)] pb-1">{t('anim.pose', 'Pose')}
                                <select aria-label={t('anim.pose', 'Pose')} value={pose ?? ''} onChange={e => boundary.requestTransition(() => { clearEditors(); setPose((e.target.value || null) as VNID | null); setTimeMs(0); setPlaying(false); }, t('anim.switchPose', 'switch pose'))} className={`${inputCls} w-full mt-0.5`}>
                                    <option value="">{t('poses.default', 'Default')}</option>
                                    {poseList.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                                </select>
                            </label>
                        )}
                        {anims.map(a => (
                            <div key={a.id} className="flex items-center gap-1">
                            <input type="checkbox" checked={ticked.has(a.id)} aria-label={t('anim.tickToCopy', 'Tick to copy several: {{name}}', { name: a.name })} title={t('anim.tickToCopyHint', 'Tick animations to copy several at once')}
                                onChange={e => setTicked(prev => { const next = new Set(prev); if (e.target.checked) next.add(a.id); else next.delete(a.id); return next; })} className="flex-shrink-0" />
                            <button onClick={() => boundary.requestTransition(()=>{clearEditors();setSelectedId(a.id);setTimeMs(0);setPlaying(false);},t("localization.AnimationStudio.switch_animation", "switch animation"))}
                                className={`w-full text-left px-2 py-1 rounded text-xs truncate ${a.id === selectedId ? 'bg-[var(--accent-cyan)]/15 text-white ring-1 ring-[var(--accent-cyan)]/40' : 'text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)]'}`}>
                                {a.name}
                            </button>
                            </div>
                        ))}
                        {anims.length > 1 && (
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] pt-0.5">
                                {tickedAnims.length < anims.length && <button onClick={() => setTicked(new Set(anims.map(a => a.id)))} className="text-[var(--text-secondary)] hover:text-white underline">{t('anim.selectAll', 'Select all')}</button>}
                                {tickedAnims.length > 0 && <>
                                    <button onClick={copyTicked} className="text-fuchsia-300 hover:text-fuchsia-200 font-semibold">⎘ {t('anim.copyMany', 'Copy {{count}}', { count: tickedAnims.length })}</button>
                                    <button onClick={() => setTicked(new Set())} className="text-[var(--text-muted)] hover:text-white">{t('anim.clearTicks', 'Clear')}</button>
                                </>}
                            </div>
                        )}
                        <button onClick={() => addAnim()}
                            className="text-sky-400 hover:text-sky-300 text-xs flex items-center gap-1 mt-1">
                            <PlusIcon className="w-4 h-4" />{t('anim.add', 'Add animation')}
                        </button>
                        <label className="block text-[11px] text-[var(--text-secondary)] pt-1" title={t('anim.charSpeedHint', '100 = as made, 50 = half speed, 200 = twice as fast. On top of each animation\'s own Speed. Change Animation Speed changes it while the game runs.')}>
                            {t('anim.charSpeed', 'Speed of all animations (%)')}
                            <NumberField mode="optional" value={character.animationSpeed} default={100} min={10} max={1000} step={10}
                                onChange={n => dispatch({ type: 'UPDATE_CHARACTER', payload: { characterId: character.id, updates: { animationSpeed: n === undefined || n === 100 ? undefined : n } } } as any)} />
                        </label>
                        {clip?.kind === 'animation' && (
                            <button onClick={()=>boundary.requestTransition(()=>{clearEditors();pasteAnim();},t("localization.AnimationStudio.paste_animation", "paste animation"))}
                                className="text-fuchsia-300 hover:text-fuchsia-200 text-xs flex items-center gap-1 mt-1 text-left"
                                title={t('anim.pasteTip', 'Pastes the copied animation onto THIS character. Rows land on layers with the same name; the rest say “Pick a layer…”.')}>
                                ⎘ {t('anim.pasteAnim', 'Paste “{{name}}”', { name: clip.anim.name })}
                            </button>
                        )}
                        {clip?.kind === 'animations' && (
                            <button onClick={()=>boundary.requestTransition(()=>{clearEditors();pasteMany();},t("localization.AnimationStudio.paste_animation", "paste animation"))}
                                className="text-fuchsia-300 hover:text-fuchsia-200 text-xs flex items-center gap-1 mt-1 text-left"
                                title={t('anim.pasteManyTip', 'Pastes the copied animations onto THIS character. Rows land on layers with the same name; the rest say “Pick a layer…”.')}>
                                ⎘ {t('anim.pasteMany', 'Paste {{count}} animations', { count: clip.items.length })}
                            </button>
                        )}
                        {anim && <>
                            <div className="pt-2 mt-2 border-t border-[var(--border-subtle)] space-y-2">
                                <div className="flex items-center gap-1">
                                    <input value={anim.name} onChange={e => update({ name: e.target.value })} className={`${inputCls} flex-1 font-bold w-full`} />
                                    <button onClick={() => boundary.requestTransition(()=>{const result=(dispatch as (a:any)=>unknown)({type:'DELETE_CHARACTER_ANIMATION',payload:{characterId:character.id,animationId:anim.id}});if(result===false)return false;clearEditors();setSelectedId(null);},t("localization.AnimationStudio.delete_this_animation", "delete this animation"),false)}
                                        className="p-1 text-red-500 hover:text-red-400" title={t('anim.delete', 'Delete this animation')}>
                                        <TrashIcon className="w-4 h-4" />
                                    </button>
                                </div>
                                <div className="flex gap-1">
                                    <button onClick={()=>boundary.requestTransition(()=>{clearEditors();duplicateAnim();},t("localization.AnimationStudio.duplicate_animation", "duplicate animation"))}
                                        className="flex-1 text-[10px] py-1 rounded border border-[var(--border-default)] text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)] hover:text-white"
                                        title={t('anim.duplicateTip', 'Make a same-character copy of this animation to tweak')}>
                                        ⧉ {t('anim.duplicate', 'Duplicate')}
                                    </button>
                                    <button onClick={copyAnim}
                                        className="flex-1 text-[10px] py-1 rounded border border-[var(--border-default)] text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)] hover:text-white"
                                        title={t('anim.copyTip', 'Copy this animation — then open any character’s Animation Studio and press Paste. Rows land on layers with the same name.')}>
                                        ⎘ {t('anim.copy', 'Copy')}
                                    </button>
                                </div>
                                {poseList.length > 0 && (
                                    <div className="space-y-1">
                                        <label className="block text-[10px] text-[var(--text-muted)]">{t('anim.showsIn', 'Plays in')}
                                            <PoseOwnerSelect character={character} value={anim.poseId} label={t('anim.showsIn', 'Plays in')} className="w-full mt-0.5"
                                                onChange={owner => dispatch({ type: 'UPDATE_CHARACTER_ANIMATION', payload: { characterId: character.id, animationId: anim.id, updates: { poseId: owner } } })} />
                                        </label>
                                        {!anim.poseId && (
                                            <button onClick={() => boundary.requestTransition(() => { clearEditors(); const newAnimationId = newAnimId(); dispatch({ type: 'DUPLICATE_CHARACTER_ANIMATION', payload: { characterId: character.id, animationId: anim.id, newAnimationId, newName: anim.name, poseId: pose || DEFAULT_POSE_OWNER } }); setSelectedId(newAnimationId); }, t('anim.makeVersion', 'make a version'))}
                                                className="w-full text-[10px] py-1 rounded border border-[var(--border-default)] text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)] hover:text-white"
                                                title={t('poses.makeVersionAnimHint', 'Give this pose its own copy, with the same name, to change its frames and timing. While in this pose, it plays instead of the shared one.')}>
                                                {t('poses.makeVersion', 'Make a {{pose}} version', { pose: pose ? character.poses![pose].name : t('poses.default', 'Default') })}
                                            </button>
                                        )}
                                    </div>
                                )}
                                <label className="block text-[10px] text-[var(--text-muted)]">
                                    {t('anim.trigger', 'When does it play?')}
                                    <select value={anim.trigger ?? 'manual'} onChange={e => update(triggerUpdate(anim, e.target.value as AnimationTrigger))} className={`${inputCls} w-full mt-0.5`} data-testid="anim-trigger">
                                        <option value="manual">{t('anim.triggerManual', 'When told to (command)')}</option>
                                        <option value="always">{t('anim.triggerAlways', 'All the time')}</option>
                                        <option value="idle">{t('anim.triggerIdle', 'Now and then (blinking)')}</option>
                                        <option value="speaking">{t('anim.triggerSpeaking', 'While they speak (talking)')}</option>
                                    </select>
                                </label>
                                {(() => {
                                    const trigger: AnimationTrigger = anim.trigger ?? 'manual', choices = playCountChoices(trigger), count = playCountOf(anim);
                                    const label = (c: PlayCount) => c === 'repeat' ? t('anim.countRepeat', 'Repeat')
                                        : c === 'untilClicked' ? t('anim.countUntilClicked', 'Repeat until clicked')
                                        : c === 'untilClickedOnce' ? t('anim.countUntilClickedOnce', 'Once, then wait for click')
                                        : c === 'times' ? (trigger === 'idle' ? t('anim.countTimes', 'A few times each time') : trigger === 'always' ? t('anim.countTimesAppear', 'A few times, when they appear') : t('anim.countTimesTold', 'A few times'))
                                        : c === 'seconds' ? (trigger === 'idle' ? t('anim.countSeconds', 'For a while each time') : trigger === 'always' ? t('anim.countSecondsAppear', 'For a while, when they appear') : t('anim.countSecondsTold', 'For a while'))
                                        : trigger === 'always' ? t('anim.countOnceAppear', 'Once, when they appear')
                                        : trigger === 'idle' ? t('anim.countOnceTurn', 'Once each time')
                                        : t('anim.countOnce', 'Once');
                                    const note = !choices.length ? t('anim.countSpeaking', 'It repeats while they speak.')
                                        : trigger === 'manual' && count === 'repeat' ? t('anim.countNoteRepeat', 'It plays until another animation is played or it’s stopped.')
                                        : trigger === 'idle' && count === 'once' ? t('anim.countNoteTurn', 'After its turn, the character goes back to normal.')
                                        : trigger === 'idle' && (count === 'times' || count === 'seconds') ? null
                                        : trigger === 'idle' ? t('anim.countNoteClick', 'A click ends it.')
                                        : null;
                                    const turn = trigger === 'idle' || trigger === 'manual' || trigger === 'always' ? animationTurn(anim) : null;
                                    const told = trigger !== 'idle';
                                    const turnTip = told ? t('anim.turnHintTold', 'A new number is picked each time it plays. Use the same number twice to always get that one.')
                                        : t('anim.turnHint', 'A new number is picked each turn. Use the same number twice to always get that one.');
                                    const turnNumber = (v: string, min: number, max: number, fallback: number) => { const n = parseFloat(v); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback; };
                                    return <>
                                        {choices.length > 0 && (
                                            <label className="block text-[10px] text-[var(--text-muted)]">
                                                {t('anim.count', 'How many times?')}
                                                <select value={count ?? ''} onChange={e => update(playCountUpdate(anim, e.target.value as PlayCount))} className={`${inputCls} w-full mt-0.5`} data-testid="anim-count">
                                                    {choices.map(c => <option key={c} value={c}>{label(c)}</option>)}
                                                </select>
                                            </label>
                                        )}
                                        {turn?.kind === 'times' && <>
                                            <div className="text-[10px] text-[var(--text-muted)]" title={turnTip}>
                                                {t('anim.turnTimes', 'Times')}
                                                <div className="flex items-center gap-1 mt-0.5">
                                                    <input type="number" min="1" max={TURN_PLAYS_LIMIT} step="1" aria-label={t('anim.speedFrom', 'From')} value={anim.turnPlaysMin ?? turn.min} data-testid="anim-turn-from"
                                                        onChange={e => update({ turnPlaysMin: Math.round(turnNumber(e.target.value, 1, TURN_PLAYS_LIMIT, anim.turnPlaysMin ?? turn.min)), turnPlaysMax: anim.turnPlaysMax ?? turn.max })} className={`${inputCls} w-full`} />
                                                    <span>{t('anim.speedTo', 'to')}</span>
                                                    <input type="number" min="1" max={TURN_PLAYS_LIMIT} step="1" aria-label={t('anim.speedToLabel', 'To')} value={anim.turnPlaysMax ?? turn.max} data-testid="anim-turn-to"
                                                        onChange={e => update({ turnPlaysMin: anim.turnPlaysMin ?? turn.min, turnPlaysMax: Math.round(turnNumber(e.target.value, 1, TURN_PLAYS_LIMIT, anim.turnPlaysMax ?? turn.max)) })} className={`${inputCls} w-full`} />
                                                </div>
                                            </div>
                                            <p className="text-[10px] text-[var(--text-muted)]" data-testid="anim-count-note">
                                                {told
                                                    ? (turn.max > turn.min
                                                        ? t('anim.turnNoteTimesRangeTold', { min: turn.min, count: turn.max, defaultValue_one: 'It plays {{min}} to {{count}} time in a row.', defaultValue_other: 'It plays {{min}} to {{count}} times in a row.' })
                                                        : t('anim.turnNoteTimesSameTold', { count: turn.min, defaultValue_one: 'It plays {{count}} time.', defaultValue_other: 'It plays {{count}} times in a row.' }))
                                                    : turn.max > turn.min
                                                    ? t('anim.turnNoteTimesRange', { min: turn.min, count: turn.max, defaultValue_one: 'It plays {{min}} to {{count}} time in a row, then waits for its next turn.', defaultValue_other: 'It plays {{min}} to {{count}} times in a row, then waits for its next turn.' })
                                                    : t('anim.turnNoteTimesSame', { count: turn.min, defaultValue_one: 'It plays {{count}} time, then waits for its next turn.', defaultValue_other: 'It plays {{count}} times in a row, then waits for its next turn.' })}
                                            </p>
                                        </>}
                                        {turn?.kind === 'seconds' && <>
                                            <div className="text-[10px] text-[var(--text-muted)]" title={turnTip}>
                                                {t('anim.turnSeconds', 'Seconds')}
                                                <div className="flex items-center gap-1 mt-0.5">
                                                    <input type="number" min="0.1" max={TURN_MS_LIMIT / 1000} step="0.5" aria-label={t('anim.speedFrom', 'From')} value={secondsOf(anim.turnMsMin ?? turn.minMs)} data-testid="anim-turn-from"
                                                        onChange={e => update({ turnMsMin: Math.round(turnNumber(e.target.value, 0, TURN_MS_LIMIT / 1000, (anim.turnMsMin ?? turn.minMs) / 1000) * 1000), turnMsMax: anim.turnMsMax ?? turn.maxMs })} className={`${inputCls} w-full`} />
                                                    <span>{t('anim.speedTo', 'to')}</span>
                                                    <input type="number" min="0.1" max={TURN_MS_LIMIT / 1000} step="0.5" aria-label={t('anim.speedToLabel', 'To')} value={secondsOf(anim.turnMsMax ?? turn.maxMs)} data-testid="anim-turn-to"
                                                        onChange={e => update({ turnMsMin: anim.turnMsMin ?? turn.minMs, turnMsMax: Math.round(turnNumber(e.target.value, 0, TURN_MS_LIMIT / 1000, (anim.turnMsMax ?? turn.maxMs) / 1000) * 1000) })} className={`${inputCls} w-full`} />
                                                </div>
                                            </div>
                                            <p className="text-[10px] text-[var(--text-muted)]" data-testid="anim-count-note">
                                                {turn.maxMs > turn.minMs
                                                    ? t('anim.turnNoteSecondsRange', { min: secondsOf(turn.minMs), count: secondsOf(turn.maxMs), defaultValue_one: 'It repeats for {{min}} to {{count}} second, then finishes the repeat it’s on.', defaultValue_other: 'It repeats for {{min}} to {{count}} seconds, then finishes the repeat it’s on.' })
                                                    : t('anim.turnNoteSecondsSame', { count: secondsOf(turn.minMs), defaultValue_one: 'It repeats for {{count}} second, then finishes the repeat it’s on.', defaultValue_other: 'It repeats for {{count}} seconds, then finishes the repeat it’s on.' })}
                                            </p>
                                        </>}
                                        {showsWhenItEnds(anim) ? (
                                            <label className="block text-[10px] text-[var(--text-muted)]" title={t('anim.atEndHint', 'Go back: the character returns to its usual look and its own animations. Stay: it keeps the last frame until another animation plays or it’s stopped.')}>
                                                {t('anim.atEnd', 'When it ends')}
                                                <select value={anim.atEnd === 'back' ? 'back' : 'hold'} onChange={e => update({ atEnd: e.target.value as 'back' | 'hold' })} className={`${inputCls} w-full mt-0.5`} data-testid="anim-at-end">
                                                    <option value="back">{t('anim.atEndBack', 'Go back to normal')}</option>
                                                    <option value="hold">{t('anim.atEndHold', 'Stay on the last frame')}</option>
                                                </select>
                                            </label>
                                        ) : note && <p className="text-[10px] text-[var(--text-muted)]" data-testid="anim-count-note">{note}</p>}
                                    </>;
                                })()}
                                <label className="block text-[10px] text-[var(--text-muted)]">
                                    {t('anim.duration', 'Length (ms)')}
                                    <input type="number" min="50" step="50" value={anim.durationMs}
                                        onChange={e => { const n = parseInt(e.target.value, 10); if (Number.isFinite(n) && n > 0) update({ durationMs: n }); }}
                                        className={`${inputCls} w-full mt-0.5`} />
                                </label>
                                <div className="text-[10px] text-[var(--text-muted)]" title={t('anim.speedHint', 'A new speed is picked each time it plays or repeats. Use the same number twice for a fixed speed. 100 = as made.')}>
                                    {t('anim.speed', 'Speed (%)')}
                                    <div className="flex items-center gap-1 mt-0.5">
                                        <input type="number" min="10" max="400" step="10" aria-label={t('anim.speedFrom', 'From')} value={anim.speedMin ?? 100}
                                            onChange={e => update(speedRange(parseFloat(e.target.value), anim.speedMax ?? anim.speedMin ?? 100))} className={`${inputCls} w-full`} />
                                        <span>{t('anim.speedTo', 'to')}</span>
                                        <input type="number" min="10" max="400" step="10" aria-label={t('anim.speedToLabel', 'To')} value={anim.speedMax ?? anim.speedMin ?? 100}
                                            onChange={e => update(speedRange(anim.speedMin ?? 100, parseFloat(e.target.value)))} className={`${inputCls} w-full`} />
                                    </div>
                                </div>
                                {anim.trigger === 'idle' && <>
                                    <label className="block text-[10px] text-[var(--text-muted)]">
                                        {t('anim.idleMinSec', 'Wait at least (seconds)')}
                                        <input type="number" min="0.1" step="0.5" value={secondsOf(anim.idleMinMs ?? IDLE_MIN_MS)}
                                            onChange={e => { const n = parseFloat(e.target.value); update({ idleMinMs: Number.isFinite(n) && n >= 0 ? Math.round(n * 1000) : undefined }); }}
                                            className={`${inputCls} w-full mt-0.5`} />
                                    </label>
                                    <label className="block text-[10px] text-[var(--text-muted)]">
                                        {t('anim.idleMaxSec', 'At most (seconds)')}
                                        <input type="number" min="0.1" step="0.5" value={secondsOf(anim.idleMaxMs ?? IDLE_MAX_MS)}
                                            onChange={e => { const n = parseFloat(e.target.value); update({ idleMaxMs: Number.isFinite(n) && n >= 0 ? Math.round(n * 1000) : undefined }); }}
                                            className={`${inputCls} w-full mt-0.5`} />
                                    </label>
                                    {(() => {
                                        const wait = idleWait(anim);
                                        return (
                                            <p className="text-[10px] text-[var(--text-muted)]" data-testid="anim-wait-note">
                                                {wait.max > wait.min
                                                    ? t('anim.waitNoteRange', { min: wait.min, count: wait.max, defaultValue_one: 'Its turn comes every {{min}} to {{count}} second.', defaultValue_other: 'Its turn comes every {{min}} to {{count}} seconds.' })
                                                    : t('anim.waitNoteSame', { count: wait.min, defaultValue_one: 'Its turn comes every {{count}} second.', defaultValue_other: 'Its turn comes every {{count}} seconds.' })}
                                                {wait.maxLower && <>{' '}{t('anim.waitNoteMaxLower', 'At most is lower than Wait at least, so it isn’t used.')}</>}
                                                {!!anim.conditions?.length && <>{' '}{t('anim.waitNoteConditions', 'Play only when… is checked each turn.')}</>}
                                            </p>
                                        );
                                    })()}
                                </>}
                                {(anim.trigger === 'always' || anim.trigger === 'idle') && (
                                    <label className="block text-[10px] text-[var(--text-muted)]"
                                        title={anim.trigger === 'always' ? t('anim.chanceAlwaysHint', 'Rolled each time the character appears.') : t('anim.chanceIdleHint', 'Rolled each time its turn comes.')}>
                                        {t('anim.chance', 'Chance it plays (%)')}
                                        <input type="number" min="0" max="100" step="5" value={anim.chance ?? 100}
                                            onChange={e => { const n = parseFloat(e.target.value); update({ chance: Number.isFinite(n) && n < 100 ? Math.max(0, n) : undefined }); }}
                                            className={`${inputCls} w-full mt-0.5`} />
                                    </label>
                                )}
                                {anim.trigger !== 'always' && (
                                    <label className="flex items-center gap-1.5 text-[10px] text-[var(--text-muted)]" title={t('anim.holdStillHint', 'Walking and wandering wait while it plays.')}>
                                        <input type="checkbox" checked={!!anim.holdStill} onChange={e => update({ holdStill: e.target.checked || undefined })} className="w-4 h-4" />
                                        {t('anim.holdStill', 'Stop moving while it plays')}
                                    </label>
                                )}
                                <label className="flex items-center gap-1.5 text-[10px] text-[var(--text-muted)]" title={t('anim.hideRestHint', 'While it plays, only the layers it has rows for show. Use it for whole-body frames, like a walk from a sprite sheet.')}>
                                    <input type="checkbox" checked={!!anim.hideRest} onChange={e => update({ hideRest: e.target.checked || undefined })} className="w-4 h-4" />
                                    {t('anim.hideRest', 'Hide the rest of the character')}
                                </label>
                                {(
                                    <div className="pt-2 mt-1 border-t border-[var(--border-subtle)] text-[10px] text-[var(--text-muted)]">
                                        <div className="flex items-center justify-between gap-1">
                                            <span className="font-semibold text-[var(--text-secondary)]">{t('anim.playOnlyWhen', 'Play only when…')}</span>
                                            <button onClick={() => setConditionsEditorOpen(true)} className="text-sky-400 hover:text-sky-300">{t('anim.playOnlyWhenEdit', 'Edit…')}</button>
                                        </div>
                                        <p>{anim.conditions?.length ? t('anim.playOnlyWhenCount', 'Conditions: {{n}}', { n: anim.conditions.length }) : t('anim.playOnlyWhenNone', 'Any time.')}</p>
                                    </div>
                                )}
                                <div className="pt-2 mt-1 border-t border-[var(--border-subtle)] text-[10px] text-[var(--text-muted)]">
                                    <div className="flex items-center justify-between gap-1">
                                        <span className="font-semibold text-[var(--text-secondary)]">{t('anim.onClick', 'On click')}</span>
                                        <button onClick={() => setClickEditorOpen(true)} className="text-sky-400 hover:text-sky-300">{t('anim.onClickEdit', 'Edit…')}</button>
                                    </div>
                                    <p>{anim.clickActions?.length
                                        ? t('anim.onClickCount', 'Actions while it plays: {{n}}', { n: anim.clickActions.length })
                                        : t('anim.onClickNone', 'None. Clicking the character while it plays can run actions.')}</p>
                                </div>
                                <div className="pt-2 mt-1 border-t border-[var(--border-subtle)] text-[10px] text-[var(--text-muted)]">
                                    <div className="flex items-center justify-between gap-1">
                                        <span className="font-semibold text-[var(--text-secondary)]">{t('anim.effects', 'Effects')}</span>
                                        <button onClick={() => setEffectsEditorOpen(true)} className="text-sky-400 hover:text-sky-300">{t('anim.effectsEdit', 'Edit…')}</button>
                                    </div>
                                    <p>{effectsSummary(anim.effects, t)}</p>
                                </div>
                            </div>
                        </>}
                    </div>

                    <div className="flex-1 min-w-0 flex flex-col">
                        {!anim && anims.length === 0 ? (
                            <div className="flex-1 flex items-center justify-center p-8">
                                <div className="text-center max-w-sm space-y-3">
                                    <button onClick={() => addAnim()}
                                        className="px-5 py-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-white text-sm font-semibold inline-flex items-center gap-2">
                                        <PlusIcon className="w-4 h-4" />{t('anim.addFirst', 'Add your first animation')}
                                    </button>
                                    <p className="text-xs text-[var(--text-muted)]">{t('anim.examples', 'For example: a blink, a talking mouth, or a floating strand of hair.')}</p>
                                </div>
                            </div>
                        ) : !anim ? (
                            <p className="text-xs text-[var(--text-muted)] p-4">{t('anim.empty', 'Add an animation to get started — a blink, a talking mouth, a floating strand of hair…')}</p>
                        ) : <>
                            <div className="flex-1 min-h-0 flex items-center justify-center p-3">
                                <div
                                    ref={previewRef}
                                    className="relative h-full aspect-[3/4] max-h-[46vh] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] overflow-hidden"
                                    data-testid="anim-preview"
                                    style={(editedKey || movPicker || motPicker) ? { cursor: 'move', touchAction: 'none' } : undefined}
                                    onPointerDown={(editedKey || movPicker || motPicker) ? (e => {
                                        if (e.button !== 0) return;
                                        e.preventDefault();
                                        if (editedKey) setNudgeDrag({ startX: e.clientX, startY: e.clientY, baseDx: editedKey.dx ?? 0, baseDy: editedKey.dy ?? 0 });
                                        else if (movPicker) setMovPlaceDrag({ startX: e.clientX, startY: e.clientY, baseDx: movPicker.dx, baseDy: movPicker.dy });
                                        else if (motPicker) setMotPlaceDrag({ startX: e.clientX, startY: e.clientY, baseDx: motPicker.dx, baseDy: motPicker.dy });
                                    }) : undefined}
                                >
                                    <div className="absolute inset-0" style={preview.motion ? {
                                        transform: `translate(${preview.motion.dx.toFixed(2)}%, ${preview.motion.dy.toFixed(2)}%)`,
                                        transition: 'transform 40ms linear',
                                    } : undefined}>
                                    {alignGhost && (
                                        <img src={alignGhost.url} alt="" draggable={false} aria-hidden
                                            className="absolute inset-0 w-full h-full object-contain pointer-events-none"
                                            style={{
                                                opacity: 0.35,
                                                filter: 'grayscale(0.6)',
                                                ...(alignGhost.box ? { position: 'absolute', inset: 'auto', objectFit: 'fill', ...layerBoxStyle(alignGhost.box) } : {}),
                                                ...((alignGhost.dx || alignGhost.dy) ? {
                                                    transform: `${layerAdjustParts({ dx: alignGhost.dx, dy: alignGhost.dy, pivotX: 50, pivotY: 50 }, alignGhost.box).pre}${layerBoxTransform(alignGhost.box)}`.trim(),
                                                } : {}),
                                            }} />
                                    )}
                                    {preview.imageUrls.map((url, i) => {
                                        const base: React.CSSProperties = preview.imageBoxes[i]
                                            ? { position: 'absolute', inset: 'auto', objectFit: 'fill', ...layerBoxStyle(preview.imageBoxes[i]) }
                                            : {};
                                        const lid = preview.imageLayerIds?.[i];
                                        let a = lid != null ? preview.adjust[lid] : undefined;
                                        if (liveNudge && editedKey && lid === editedLayerId) {
                                            const b = a ?? { dx: 0, dy: 0, pivotX: 50, pivotY: 50 };
                                            a = { ...b, dx: b.dx - (editedKey.dx ?? 0) + liveNudge.dx, dy: b.dy - (editedKey.dy ?? 0) + liveNudge.dy };
                                        }
                                        if (a) {
                                            const box = preview.imageBoxes[i];
                                            const p = layerAdjustParts(a, box);
                                            const boxTf = layerBoxTransform(box);
                                            if (p.pre || p.rot || p.scl) base.transform = `${p.pre}${boxTf ? boxTf + ' ' : ''}${p.rot}${p.scl}`.trim();
                                            if (p.origin) base.transformOrigin = p.origin;
                                            if (a.opacity !== undefined && a.opacity < 1) base.opacity = Math.max(0, a.opacity);
                                        }
                                        const img = (
                                            <img key={`${i}-${url}`} src={url} alt="" draggable={false}
                                                className="absolute inset-0 w-full h-full object-contain pointer-events-none"
                                                style={Object.keys(base).length ? base : undefined} />
                                        );
                                        return preview.clips?.[i] ? <ClipMask key={`${i}-${url}`} groups={preview.clips[i]}>{img}</ClipMask> : img;
                                    })}
                                    </div>
                                    {pivotMarker && (
                                        <div className="absolute pointer-events-none" style={{ left: `${pivotMarker.left}%`, top: `${pivotMarker.top}%` }}>
                                            <span className="block -translate-x-1/2 -translate-y-1/2 text-amber-300 text-xl font-bold leading-none select-none" style={{ textShadow: '0 0 4px rgba(0,0,0,0.95), 0 0 8px rgba(0,0,0,0.8)' }}>⌖</span>
                                        </div>
                                    )}
                                    {editedKey && (
                                        <div className="absolute bottom-1 left-1/2 -translate-x-1/2 bg-slate-900/85 text-slate-200 text-[10px] px-2 py-1 rounded-full whitespace-nowrap pointer-events-none">
                                            {t('anim.nudgeDragHint', 'Drag the piece into place — arrow keys for tiny steps')}
                                        </div>
                                    )}
                                    {!editedKey && movPicker && (
                                        <div className="absolute bottom-1 left-1/2 -translate-x-1/2 bg-slate-900/85 text-emerald-200 text-[10px] px-2 py-1 rounded-full whitespace-nowrap pointer-events-none">
                                            {t('anim.movDragHint', 'Drag the piece to where it should glide — or use the sliders')}
                                        </div>
                                    )}
                                    {!editedKey && !movPicker && motPicker && (
                                        <div className="absolute bottom-1 left-1/2 -translate-x-1/2 bg-slate-900/85 text-fuchsia-200 text-[10px] px-2 py-1 rounded-full whitespace-nowrap pointer-events-none">
                                            {t('anim.motDragHint', 'Drag the character to where it should move — or use the sliders')}
                                        </div>
                                    )}
                                </div>
                            </div>
                            <div className="flex items-center gap-2 px-3 pb-2">
                                <button onClick={() => setPlaying(p => !p)}
                                    className="px-2.5 py-1 rounded-md text-xs font-semibold bg-[var(--accent-cyan)]/15 text-[var(--accent-cyan)] hover:bg-[var(--accent-cyan)]/25"
                                    title={playing ? t('anim.pause', 'Pause') : t('anim.play', 'Play the animation')}>
                                    {playing ? '⏸' : '▶'}
                                </button>
                                <input type="range" min={0} max={duration} step={1} value={Math.round(timeMs)}
                                    onChange={e => { setPlaying(false); setTimeMs(parseInt(e.target.value, 10) || 0); }}
                                    className="flex-1" aria-label={t('anim.scrub', 'Scrub through the animation')} />
                                <span className="text-[10px] tabular-nums text-[var(--text-muted)] w-20 text-right">{(timeMs / 1000).toFixed(2)} s / {(duration / 1000).toFixed(2)} s</span>
                            </div>
                            <div className="flex items-center gap-4 px-3 py-2 border-t border-[var(--border-subtle)] text-[11px] text-[var(--text-secondary)]">
                                <label className="flex items-center gap-1.5">
                                    {t('anim.snap', 'Snap to')}
                                    <select value={snapMs} onChange={e => setSnapMs(parseInt(e.target.value, 10))} className={inputCls} data-testid="anim-snap">
                                        {SNAP_OPTIONS.map(o => <option key={o.label} value={o.ms}>{o.label === 'Free' ? t('anim.snapFree', 'Free') : o.label}</option>)}
                                    </select>
                                </label>
                                <div className="flex items-center gap-1.5">
                                    <button onClick={() => setPxPerMs(z => Math.max(0.04, z / 1.5))}
                                        className="px-2.5 py-1 rounded-md border border-[var(--border-default)] font-semibold hover:bg-[var(--bg-tertiary)] hover:text-white"
                                        title={t('anim.zoomOut', 'Zoom out')}>
                                        🔍−
                                    </button>
                                    <span className="tabular-nums w-12 text-center" title={t('anim.zoom', 'Zoom')}>{Math.round((pxPerMs / 0.6) * 100)}%</span>
                                    <button onClick={() => setPxPerMs(z => Math.min(4, z * 1.5))}
                                        className="px-2.5 py-1 rounded-md border border-[var(--border-default)] font-semibold hover:bg-[var(--bg-tertiary)] hover:text-white"
                                        title={t('anim.zoomIn', 'Zoom in')}>
                                        🔍+
                                    </button>
                                </div>
                                <span className="italic text-[10px] text-[var(--text-muted)]">{t('anim.timelineHint', 'Click an empty spot on a row to add a frame change · drag a chip to move it · click a chip to change or remove it')}</span>
                            </div>
                            <div className="overflow-x-auto overflow-y-auto max-h-[38vh] border-t border-[var(--border-subtle)]">
                                <div style={{ width: timelineWidth + 176 }}>
                                    <div className="flex sticky top-0 bg-[var(--bg-secondary)] z-10">
                                        <div className="w-44 flex-shrink-0" />
                                        <div className="relative h-7" style={{ width: timelineWidth }}>
                                            {rulerMarks.map(m => (
                                                <div key={m} className="absolute top-0 h-full border-l border-[var(--border-subtle)] pl-0.5 text-[10px] text-[var(--text-muted)]" style={{ left: m * pxPerMs }}>
                                                    {m >= 1000 ? `${(m / 1000).toFixed(m % 1000 ? 2 : 0)}s` : `${m}`}
                                                </div>
                                            ))}
                                            <div className="absolute top-0 bottom-0 w-px bg-[var(--accent-cyan)]" style={{ left: timeMs * pxPerMs }} />
                                        </div>
                                    </div>
                                    <div className="flex items-stretch border-t border-[var(--border-subtle)]/50">
                                        <div className="w-44 flex-shrink-0 flex items-center justify-between gap-1 px-2 py-1">
                                            <span className="text-[11px] font-semibold text-fuchsia-300/90 flex items-center gap-1" title={t('anim.motLaneTip', 'This strip moves the whole character, all pieces together. Click it to add a movement key; the character glides between keys. Good for hops, leans and bobs. Their spot on stage doesn’t change.')}>
                                                <span className="text-sm">⇱</span> {t('anim.motLane', 'Move whole character')}
                                            </span>
                                            <span className="flex items-center gap-1">
                                                {laneCopyBtn('motion', anim.motionKeys)}
                                                {lanePasteBtn('motion', -1)}
                                            </span>
                                        </div>
                                        <div
                                            ref={motLaneRef}
                                            className="relative h-12 bg-fuchsia-500/5 cursor-copy border-l border-[var(--border-subtle)]/30"
                                            style={{ width: timelineWidth }}
                                            data-testid="anim-motlane"
                                            title={t('anim.motLaneTip', 'This strip moves the whole character, all pieces together. Click it to add a movement key; the character glides between keys. Good for hops, leans and bobs. Their spot on stage doesn’t change.')}
                                            onClick={e => {
                                                if ((e.target as HTMLElement).closest('[data-motchip]')) return;
                                                const rect = e.currentTarget.getBoundingClientRect();
                                                const ms = snapTo((e.clientX - rect.left) / pxPerMs, snapMs, duration);
                                                const cur = anim ? characterMotionAt(anim, ms) : null;
                                                if(!closeEditors())return;
                                                setPlaying(false);
                                                setTimeMs(ms);
                                                setMotPicker({ atMs: ms, dx: Math.round((cur?.dx ?? 0) * 10) / 10, dy: Math.round((cur?.dy ?? 0) * 10) / 10 });
                                            }}
                                        >
                                            <span className="absolute left-1.5 top-1/2 -translate-y-1/2 text-sm text-fuchsia-300/60 pointer-events-none">⇱</span>
                                            {(anim.motionKeys || []).map((mk, ki) => {
                                                const at = motDrag && motDrag.keyIndex === ki ? motDrag.atMs : mk.atMs;
                                                return (
                                                    <div key={ki} data-motchip
                                                        className="absolute top-1 h-10 min-w-16 px-2 -ml-8 rounded-lg border-2 border-fuchsia-400/80 bg-[var(--bg-secondary)] text-fuchsia-300 text-xs font-bold shadow cursor-grab active:cursor-grabbing flex items-center justify-center gap-0.5 tabular-nums"
                                                        style={{ left: Math.max(32, Math.min(at * pxPerMs, timelineWidth - 32)) }}
                                                        title={`${at} ms — ${mk.dx ?? 0}, ${mk.dy ?? 0}%`}
                                                        onPointerDown={e => {
                                                            e.preventDefault(); e.stopPropagation();
                                                                    if(draftDirty){boundary.requestClose();return;}
                                                                    clearEditors();
                                                            motDragMovedRef.current = false;
                                                            motDragAtMsRef.current = mk.atMs;
                                                            setMotDrag({ keyIndex: ki, atMs: mk.atMs });
                                                        }}
                                                    >
                                                        {mk.dx ?? 0},{mk.dy ?? 0}%
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                    {anim.tracks.map((track, ti) => {
                                        const layer = character.layers?.[track.layerId];
                                        return (
                                            <div key={ti} className="flex items-stretch border-t border-[var(--border-subtle)]/50">
                                                <div className="w-44 flex-shrink-0 flex flex-col px-2">
                                                    <div className="h-16 flex-shrink-0 flex items-center gap-1">
                                                        <select value={track.layerId} onChange={e => setTrack(ti, { ...track, layerId: e.target.value as VNID })} className={`${inputCls} flex-1`}>
                                                            <option value="">{t('anim.pickLayer', 'Pick a layer…')}</option>
                                                            {layer && !layers.some(l => l.id === layer.id) && <option value={layer.id}>{layer.name}</option>}
                                                            {layers.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
                                                        </select>
                                                        {laneCopyBtn('frames', track.keys, track.layerId)}
                                                        {lanePasteBtn('frames', ti, track.layerId)}
                                                        <button onClick={() => setTrack(ti, null)} className="p-0.5 text-red-500 hover:text-red-400" title={t('anim.removeTrack', 'Remove this row')}>
                                                            <XMarkIcon className="w-3.5 h-3.5" />
                                                        </button>
                                                    </div>
                                                    <div className="h-12 flex-shrink-0 flex items-center justify-between gap-1">
                                                        <span className="text-[11px] font-semibold text-amber-300/90 flex items-center gap-1" title={t('anim.rotLaneTip', 'The Spin/Tilt lane: click to add a rotation key. The piece turns smoothly between keys, around the middle of its box, without moving its position.')}>
                                                            <span className="text-sm">↻</span> {t('anim.rotLane', 'Spin / Tilt')}
                                                        </span>
                                                        {laneCopyBtn('rot', track.rotationKeys)}
                                                        {lanePasteBtn('rot', ti)}
                                                        <button
                                                            onClick={() => { if(!closeEditors())return; setAdjPicker(ti); }}
                                                            className={`flex-shrink-0 w-9 h-8 flex items-center justify-center gap-0.5 rounded-md border-2 text-base font-bold ${(track.offsetX || track.offsetY || (track.pivotX != null && track.pivotX !== 50) || (track.pivotY != null && track.pivotY !== 50)) ? 'border-amber-400/80 text-amber-300 bg-amber-500/10' : 'border-[var(--border-default)] text-[var(--text-secondary)] hover:text-white hover:bg-[var(--bg-tertiary)]'}`}
                                                            title={t('anim.adjustOpen', 'Move & pivot — move this piece while the animation plays, and choose the point it spins around')}
                                                        >
                                                            ⌖
                                                        </button>
                                                    </div>
                                                    <div className="h-12 flex-shrink-0 flex items-center justify-between gap-1">
                                                        <span className="text-[11px] font-semibold text-cyan-300/90 flex items-center gap-1" title={t('anim.sclLaneTip', 'The Squash/Stretch lane: click to add a size key. Width and height can differ, so the piece can squash flat or stretch tall. It resizes around the same pivot as Spin.')}>
                                                            <span className="text-sm">⇕</span> {t('anim.sclLane', 'Squash / Stretch')}
                                                        </span>
                                                        <span className="flex items-center gap-1">
                                                            {laneCopyBtn('scl', track.scaleKeys)}
                                                            {lanePasteBtn('scl', ti)}
                                                        </span>
                                                    </div>
                                                    <div className="h-12 flex-shrink-0 flex items-center justify-between gap-1">
                                                        <span className="text-[11px] font-semibold text-emerald-300/90 flex items-center gap-1" title={t('anim.movLaneTip', 'The Glide lane: click to add a movement key. The piece slides smoothly between keys, unlike frame nudges, which jump with each frame. Good for sways and bobs.')}>
                                                            <span className="text-sm">⇄</span> {t('anim.movLane', 'Glide (smooth move)')}
                                                        </span>
                                                        <span className="flex items-center gap-1">
                                                            {laneCopyBtn('mov', track.moveKeys)}
                                                            {lanePasteBtn('mov', ti)}
                                                        </span>
                                                    </div>
                                                    <div className="h-12 flex-shrink-0 flex items-center justify-between gap-1">
                                                        <span className="text-[11px] font-semibold text-violet-300/90 flex items-center gap-1" title={t('anim.fadLaneTip', 'The Fade lane: click to add a fade key. The piece fades smoothly between keys, from fully see-through (0%) to fully visible (100%). Good for glows that pulse or pieces that fade in.')}>
                                                            <span className="text-sm">◐</span> {t('anim.fadLane', 'Fade')}
                                                        </span>
                                                        <span className="flex items-center gap-1">
                                                            {laneCopyBtn('fade', track.fadeKeys)}
                                                            {lanePasteBtn('fade', ti)}
                                                        </span>
                                                    </div>
                                                </div>
                                                <div className="flex flex-col">
                                                <div
                                                    ref={el => { if (el) laneRefs.current.set(ti, el); else laneRefs.current.delete(ti); }}
                                                    className="relative h-16 bg-[var(--bg-primary)]/40 cursor-copy"
                                                    style={{
                                                        width: timelineWidth,
                                                        ...(snapMs > 0 && snapMs * pxPerMs >= 5 ? {
                                                            backgroundImage: 'repeating-linear-gradient(90deg, color-mix(in srgb, var(--accent-cyan) 22%, transparent) 0px, color-mix(in srgb, var(--accent-cyan) 22%, transparent) 1px, transparent 1px, transparent ' + (snapMs * pxPerMs) + 'px)',
                                                        } : {}),
                                                    }}
                                                    data-testid={`anim-lane-${ti}`}
                                                    onClick={e => {
                                                        if ((e.target as HTMLElement).closest('[data-chip]')) return;
                                                        const rect = e.currentTarget.getBoundingClientRect();
                                                        const ms = snapTo((e.clientX - rect.left) / pxPerMs, snapMs, duration);
                                                        if(!closeEditors())return;
                                                        setPlaying(false);
                                                        setTimeMs(ms);
                                                        setPicker({ trackIndex: ti, atMs: ms });
                                                    }}
                                                >
                                                    {!layer && <span className="absolute inset-0 flex items-center text-[9px] text-[var(--text-muted)] pl-2">{t('anim.laneNoLayer', 'Pick a layer for this row first')}</span>}
                                                    {track.keys.map((key, ki) => {
                                                        const at = drag && drag.trackIndex === ti && drag.keyIndex === ki ? drag.atMs : key.atMs;
                                                        const thumb = thumbOf(track.layerId, key.assetId);
                                                        return (
                                                            <div key={ki} data-chip
                                                                className="absolute top-2 h-12 w-12 -ml-6 rounded-md border-2 border-[var(--accent-cyan)]/60 bg-[var(--bg-secondary)] shadow cursor-grab active:cursor-grabbing flex items-center justify-center overflow-hidden"
                                                                style={{ left: Math.max(24, Math.min(at * pxPerMs, timelineWidth - 24)) }}
                                                                title={`${at} ms — ${key.assetId ? (character.layers?.[track.layerId]?.assets?.[key.assetId]?.name ?? key.assetId) : t('anim.keyHidden', '(hidden)')}${(key.dx || key.dy) ? ` · ${t('anim.nudgeShort', 'nudged')} ${key.dx ?? 0}, ${key.dy ?? 0}%` : ''}`}
                                                                onPointerDown={e => {
                                                                    e.preventDefault(); e.stopPropagation();
                                                                    if(draftDirty){boundary.requestClose();return;}
                                                                    clearEditors();
                                                                    dragMovedRef.current = false;
                                                                    dragAtMsRef.current = key.atMs;
                                                                    setDrag({ trackIndex: ti, keyIndex: ki, atMs: key.atMs });
                                                                }}
                                                            >
                                                                {thumb ? <img src={thumb} alt="" className="w-full h-full object-contain pointer-events-none" draggable={false} />
                                                                    : <span className="text-[10px] text-[var(--text-muted)]">∅</span>}
                                                                {(key.dx || key.dy) ? (
                                                                    <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[var(--accent-cyan)] text-slate-900 text-[9px] font-bold flex items-center justify-center pointer-events-none">⊹</span>
                                                                ) : null}
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                                <div
                                                    ref={el => { if (el) rotLaneRefs.current.set(ti, el); else rotLaneRefs.current.delete(ti); }}
                                                    className="relative h-12 bg-amber-500/5 cursor-copy border-t border-dashed border-amber-400/30"
                                                    style={{ width: timelineWidth }}
                                                    data-testid={`anim-rotlane-${ti}`}
                                                    title={t('anim.rotLaneTip', 'The Spin/Tilt lane: click to add a rotation key. The piece turns smoothly between keys, around the middle of its box, without moving its position.')}
                                                    onClick={e => {
                                                        if ((e.target as HTMLElement).closest('[data-rotchip]')) return;
                                                        const rect = e.currentTarget.getBoundingClientRect();
                                                        const ms = snapTo((e.clientX - rect.left) / pxPerMs, snapMs, duration);
                                                        const cur = anim ? rotationAt(anim, ms)[track.layerId] : undefined;
                                                        if(!closeEditors())return;
                                                        setPlaying(false);
                                                        setTimeMs(ms);
                                                        setRotPicker({ trackIndex: ti, atMs: ms, deg: Math.round(cur ?? 0) });
                                                    }}
                                                >
                                                    <span className="absolute left-1.5 top-1/2 -translate-y-1/2 text-sm text-amber-300/60 pointer-events-none">↻</span>
                                                    {(track.rotationKeys || []).map((rk, ki) => {
                                                        const at = rotDrag && rotDrag.trackIndex === ti && rotDrag.keyIndex === ki ? rotDrag.atMs : rk.atMs;
                                                        return (
                                                            <div key={ki} data-rotchip
                                                                className="absolute top-1 h-10 min-w-14 px-2 -ml-7 rounded-lg border-2 border-amber-400/80 bg-[var(--bg-secondary)] text-amber-300 text-sm font-bold shadow cursor-grab active:cursor-grabbing flex items-center justify-center gap-0.5 tabular-nums"
                                                                style={{ left: Math.max(28, Math.min(at * pxPerMs, timelineWidth - 28)) }}
                                                                title={`${at} ms — ${rk.deg}°`}
                                                                onPointerDown={e => {
                                                                    e.preventDefault(); e.stopPropagation();
                                                                    if(draftDirty){boundary.requestClose();return;}
                                                                    clearEditors();
                                                                    rotDragMovedRef.current = false;
                                                                    rotDragAtMsRef.current = rk.atMs;
                                                                    setRotDrag({ trackIndex: ti, keyIndex: ki, atMs: rk.atMs });
                                                                }}
                                                            >
                                                                <span className="text-amber-400/80 text-xs">↻</span>{rk.deg}°
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                                <div
                                                    ref={el => { if (el) sclLaneRefs.current.set(ti, el); else sclLaneRefs.current.delete(ti); }}
                                                    className="relative h-12 bg-cyan-500/5 cursor-copy border-t border-dashed border-cyan-400/30"
                                                    style={{ width: timelineWidth }}
                                                    data-testid={`anim-scllane-${ti}`}
                                                    title={t('anim.sclLaneTip', 'The Squash/Stretch lane: click to add a size key. Width and height can differ, so the piece can squash flat or stretch tall. It resizes around the same pivot as Spin.')}
                                                    onClick={e => {
                                                        if ((e.target as HTMLElement).closest('[data-sclchip]')) return;
                                                        const rect = e.currentTarget.getBoundingClientRect();
                                                        const ms = snapTo((e.clientX - rect.left) / pxPerMs, snapMs, duration);
                                                        const cur = anim ? layerAdjustAt(anim, ms)[track.layerId] : undefined;
                                                        if(!closeEditors())return;
                                                        setPlaying(false);
                                                        setTimeMs(ms);
                                                        setSclPicker({ trackIndex: ti, atMs: ms, sx: Math.round((cur?.sx ?? 1) * 100) / 100, sy: Math.round((cur?.sy ?? 1) * 100) / 100 });
                                                    }}
                                                >
                                                    <span className="absolute left-1.5 top-1/2 -translate-y-1/2 text-sm text-cyan-300/60 pointer-events-none">⇕</span>
                                                    {(track.scaleKeys || []).map((sk, ki) => {
                                                        const at = sclDrag && sclDrag.trackIndex === ti && sclDrag.keyIndex === ki ? sclDrag.atMs : sk.atMs;
                                                        return (
                                                            <div key={ki} data-sclchip
                                                                className="absolute top-1 h-10 min-w-16 px-2 -ml-8 rounded-lg border-2 border-cyan-400/80 bg-[var(--bg-secondary)] text-cyan-300 text-xs font-bold shadow cursor-grab active:cursor-grabbing flex items-center justify-center gap-0.5 tabular-nums"
                                                                style={{ left: Math.max(32, Math.min(at * pxPerMs, timelineWidth - 32)) }}
                                                                title={`${at} ms — ${Math.round((sk.sx ?? 1) * 100)}% × ${Math.round((sk.sy ?? 1) * 100)}%`}
                                                                onPointerDown={e => {
                                                                    e.preventDefault(); e.stopPropagation();
                                                                    if(draftDirty){boundary.requestClose();return;}
                                                                    clearEditors();
                                                                    sclDragMovedRef.current = false;
                                                                    sclDragAtMsRef.current = sk.atMs;
                                                                    setSclDrag({ trackIndex: ti, keyIndex: ki, atMs: sk.atMs });
                                                                }}
                                                            >
                                                                {Math.round((sk.sx ?? 1) * 100)}×{Math.round((sk.sy ?? 1) * 100)}%
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                                <div
                                                    ref={el => { if (el) movLaneRefs.current.set(ti, el); else movLaneRefs.current.delete(ti); }}
                                                    className="relative h-12 bg-emerald-500/5 cursor-copy border-t border-dashed border-emerald-400/30"
                                                    style={{ width: timelineWidth }}
                                                    data-testid={`anim-movlane-${ti}`}
                                                    title={t('anim.movLaneTip', 'The Glide lane: click to add a movement key. The piece slides smoothly between keys, unlike frame nudges, which jump with each frame. Good for sways and bobs.')}
                                                    onClick={e => {
                                                        if ((e.target as HTMLElement).closest('[data-movchip]')) return;
                                                        const rect = e.currentTarget.getBoundingClientRect();
                                                        const ms = snapTo((e.clientX - rect.left) / pxPerMs, snapMs, duration);
                                                        const keys = track.moveKeys || [];
                                                        let seedDx = 0, seedDy = 0;
                                                        if (keys.length && anim) {
                                                            const withOnlyGlide = { ...anim, tracks: [{ layerId: track.layerId, keys: [], moveKeys: keys }] } as any;
                                                            const cur = layerAdjustAt(withOnlyGlide, ms)[track.layerId];
                                                            seedDx = Math.round((cur?.dx ?? 0) * 10) / 10;
                                                            seedDy = Math.round((cur?.dy ?? 0) * 10) / 10;
                                                        }
                                                        if(!closeEditors())return;
                                                        setPlaying(false);
                                                        setTimeMs(ms);
                                                        setMovPicker({ trackIndex: ti, atMs: ms, dx: seedDx, dy: seedDy });
                                                    }}
                                                >
                                                    <span className="absolute left-1.5 top-1/2 -translate-y-1/2 text-sm text-emerald-300/60 pointer-events-none">⇄</span>
                                                    {(track.moveKeys || []).map((mk, ki) => {
                                                        const at = movDrag && movDrag.trackIndex === ti && movDrag.keyIndex === ki ? movDrag.atMs : mk.atMs;
                                                        return (
                                                            <div key={ki} data-movchip
                                                                className="absolute top-1 h-10 min-w-16 px-2 -ml-8 rounded-lg border-2 border-emerald-400/80 bg-[var(--bg-secondary)] text-emerald-300 text-xs font-bold shadow cursor-grab active:cursor-grabbing flex items-center justify-center gap-0.5 tabular-nums"
                                                                style={{ left: Math.max(32, Math.min(at * pxPerMs, timelineWidth - 32)) }}
                                                                title={`${at} ms — ${mk.dx ?? 0}, ${mk.dy ?? 0}%`}
                                                                onPointerDown={e => {
                                                                    e.preventDefault(); e.stopPropagation();
                                                                    if(draftDirty){boundary.requestClose();return;}
                                                                    clearEditors();
                                                                    movDragMovedRef.current = false;
                                                                    movDragAtMsRef.current = mk.atMs;
                                                                    setMovDrag({ trackIndex: ti, keyIndex: ki, atMs: mk.atMs });
                                                                }}
                                                            >
                                                                {mk.dx ?? 0},{mk.dy ?? 0}%
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                                <div
                                                    ref={el => { if (el) fadLaneRefs.current.set(ti, el); else fadLaneRefs.current.delete(ti); }}
                                                    className="relative h-12 bg-violet-500/5 cursor-copy border-t border-dashed border-violet-400/30"
                                                    style={{ width: timelineWidth }}
                                                    data-testid={`anim-fadlane-${ti}`}
                                                    title={t('anim.fadLaneTip', 'The Fade lane: click to add a fade key. The piece fades smoothly between keys, from fully see-through (0%) to fully visible (100%). Good for glows that pulse or pieces that fade in.')}
                                                    onClick={e => {
                                                        if ((e.target as HTMLElement).closest('[data-fadchip]')) return;
                                                        const rect = e.currentTarget.getBoundingClientRect();
                                                        const ms = snapTo((e.clientX - rect.left) / pxPerMs, snapMs, duration);
                                                        const cur = anim ? layerAdjustAt(anim, ms)[track.layerId] : undefined;
                                                        if(!closeEditors())return;
                                                        setPlaying(false);
                                                        setTimeMs(ms);
                                                        setFadPicker({ trackIndex: ti, atMs: ms, opacity: Math.round((cur?.opacity ?? 1) * 100) / 100 });
                                                    }}
                                                >
                                                    <span className="absolute left-1.5 top-1/2 -translate-y-1/2 text-sm text-violet-300/60 pointer-events-none">◐</span>
                                                    {(track.fadeKeys || []).map((fk, ki) => {
                                                        const at = fadDrag && fadDrag.trackIndex === ti && fadDrag.keyIndex === ki ? fadDrag.atMs : fk.atMs;
                                                        return (
                                                            <div key={ki} data-fadchip
                                                                className="absolute top-1 h-10 min-w-14 px-2 -ml-7 rounded-lg border-2 border-violet-400/80 bg-[var(--bg-secondary)] text-violet-300 text-xs font-bold shadow cursor-grab active:cursor-grabbing flex items-center justify-center gap-0.5 tabular-nums"
                                                                style={{ left: Math.max(28, Math.min(at * pxPerMs, timelineWidth - 28)) }}
                                                                title={`${at} ms — ${Math.round((fk.opacity ?? 1) * 100)}%`}
                                                                onPointerDown={e => {
                                                                    e.preventDefault(); e.stopPropagation();
                                                                    if(draftDirty){boundary.requestClose();return;}
                                                                    clearEditors();
                                                                    fadDragMovedRef.current = false;
                                                                    fadDragAtMsRef.current = fk.atMs;
                                                                    setFadDrag({ trackIndex: ti, keyIndex: ki, atMs: fk.atMs });
                                                                }}
                                                            >
                                                                {Math.round((fk.opacity ?? 1) * 100)}%
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                    <div className="flex items-center border-t border-[var(--border-subtle)]/50">
                                        <div className="w-44 flex-shrink-0 px-2 py-1.5">
                                            <button onClick={() => update({ tracks: [...anim.tracks, { layerId: (layers[0]?.id ?? '') as VNID, keys: [] }] })}
                                                className="text-sky-400 hover:text-sky-300 text-[11px] flex items-center gap-1">
                                                <PlusIcon className="w-3.5 h-3.5" />{t('anim.addTrack', 'Add a layer row')}
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </>}
                    </div>
                </div>
            </div>

            {adjPicker != null && anim && (() => {
                const track = anim.tracks[adjPicker];
                if (!track) return null;
                const layerName = character.layers?.[track.layerId]?.name || '';
                const px = track.pivotX ?? 50;
                const py = track.pivotY ?? 50;
                return (
                    <div className="fixed inset-y-0 right-4 z-[10001] flex items-center pointer-events-none">
                        <div className="bg-[var(--bg-secondary)] border border-[var(--border-subtle)] rounded-xl p-4 w-96 max-h-[85vh] overflow-y-auto shadow-2xl pointer-events-auto">
                            <p className="text-sm font-bold text-white mb-0.5">⌖ {t('anim.adjustTitle', 'Move & pivot')}{layerName ? ` — ${layerName}` : ''}</p>
                            <p className="text-[11px] text-[var(--text-muted)] mb-3">{t('anim.adjustHint', 'Only while this animation plays — the layer’s real position never changes. Press ▶ to watch it live while you adjust.')}</p>

                            <p className="text-xs font-semibold text-[var(--text-secondary)] mb-1">{t('anim.adjustMove', 'Move the piece while it plays')}</p>
                            <label className="block text-[11px] text-[var(--text-muted)] mb-1">
                                {t('anim.adjustX', 'Sideways (%)')}
                                <div className="flex items-center gap-2 mt-0.5">
                                    <input type="range" min={-50} max={50} step={0.5} value={Math.max(-50, Math.min(50, track.offsetX ?? 0))}
                                        onChange={e => { const n = parseFloat(e.target.value); setTrackAdjust(adjPicker, { offsetX: Number.isFinite(n) ? n : 0 }); }}
                                        className="flex-1 accent-amber-400" />
                                    <input type="number" step="0.5" value={track.offsetX ?? 0}
                                        onChange={e => { const n = parseFloat(e.target.value); setTrackAdjust(adjPicker, { offsetX: Number.isFinite(n) ? n : 0 }); }}
                                        className={`${inputCls} w-16 text-sm p-1.5`} />
                                </div>
                            </label>
                            <label className="block text-[11px] text-[var(--text-muted)] mb-1">
                                {t('anim.adjustY', 'Up / down (%)')}
                                <div className="flex items-center gap-2 mt-0.5">
                                    <input type="range" min={-50} max={50} step={0.5} value={Math.max(-50, Math.min(50, track.offsetY ?? 0))}
                                        onChange={e => { const n = parseFloat(e.target.value); setTrackAdjust(adjPicker, { offsetY: Number.isFinite(n) ? n : 0 }); }}
                                        className="flex-1 accent-amber-400" />
                                    <input type="number" step="0.5" value={track.offsetY ?? 0}
                                        onChange={e => { const n = parseFloat(e.target.value); setTrackAdjust(adjPicker, { offsetY: Number.isFinite(n) ? n : 0 }); }}
                                        className={`${inputCls} w-16 text-sm p-1.5`} />
                                </div>
                            </label>
                            <p className="text-[10px] text-[var(--text-muted)] mb-3">{t('anim.adjustMoveHint', 'Negative sideways = left, negative up/down = up.')}</p>

                            <p className="text-xs font-semibold text-[var(--text-secondary)] mb-1">{t('anim.adjustPivot', 'Spins around this point')}</p>
                            <p className="text-[10px] text-[var(--text-muted)] mb-2">{t('anim.adjustPivotHint', 'If the drawing sits off-centre in its box, move the pivot onto the drawing so a spin doesn’t swing it sideways.')}</p>
                            <div className="flex items-center gap-3 mb-3">
                                <div className="grid grid-cols-3 gap-1 flex-shrink-0">
                                    {[0, 50, 100].map(gy => [0, 50, 100].map(gx => (
                                        <button key={`${gx}-${gy}`}
                                            onClick={() => setTrackAdjust(adjPicker, { pivotX: gx, pivotY: gy })}
                                            className={`w-8 h-8 rounded border flex items-center justify-center text-sm ${px === gx && py === gy ? 'border-amber-400 bg-amber-500/20 text-amber-300' : 'border-[var(--border-default)] text-[var(--text-muted)] hover:bg-[var(--bg-tertiary)] hover:text-white'}`}
                                            title={`${gx}% , ${gy}%`}
                                        >
                                            {px === gx && py === gy ? '●' : '○'}
                                        </button>
                                    )))}
                                </div>
                                <div className="flex-1 space-y-1.5">
                                    <label className="block text-[11px] text-[var(--text-muted)]">
                                        {t('anim.adjustPivotX', 'Across (%)')}
                                        <div className="flex items-center gap-2 mt-0.5">
                                            <input type="range" min={0} max={100} step={1} value={px}
                                                onChange={e => { const n = parseFloat(e.target.value); setTrackAdjust(adjPicker, { pivotX: Number.isFinite(n) ? n : 50 }); }}
                                                className="flex-1 accent-amber-400" />
                                            <input type="number" step="5" min="0" max="100" value={px}
                                                onChange={e => { const n = parseFloat(e.target.value); setTrackAdjust(adjPicker, { pivotX: Number.isFinite(n) ? Math.max(0, Math.min(100, n)) : 50 }); }}
                                                className={`${inputCls} w-14 text-sm p-1.5`} />
                                        </div>
                                    </label>
                                    <label className="block text-[11px] text-[var(--text-muted)]">
                                        {t('anim.adjustPivotY', 'Down (%)')}
                                        <div className="flex items-center gap-2 mt-0.5">
                                            <input type="range" min={0} max={100} step={1} value={py}
                                                onChange={e => { const n = parseFloat(e.target.value); setTrackAdjust(adjPicker, { pivotY: Number.isFinite(n) ? n : 50 }); }}
                                                className="flex-1 accent-amber-400" />
                                            <input type="number" step="5" min="0" max="100" value={py}
                                                onChange={e => { const n = parseFloat(e.target.value); setTrackAdjust(adjPicker, { pivotY: Number.isFinite(n) ? Math.max(0, Math.min(100, n)) : 50 }); }}
                                                className={`${inputCls} w-14 text-sm p-1.5`} />
                                        </div>
                                    </label>
                                </div>
                            </div>
                            <p className="text-[10px] text-amber-300/80 mb-3">{t('anim.pivotShown', 'The ⌖ mark on the preview is the point the piece turns and sizes around.')}</p>

                            <div className="flex justify-between items-center">
                                <button onClick={() => setTrackAdjust(adjPicker, { offsetX: 0, offsetY: 0, pivotX: 50, pivotY: 50 })}
                                    className="text-xs text-[var(--text-muted)] hover:text-white">{t('anim.adjustReset', 'Reset')}</button>
                                <button onClick={() => setAdjPicker(null)}
                                    className="text-sm font-semibold px-3 py-1.5 rounded bg-[var(--accent-cyan)]/15 text-[var(--accent-cyan)] hover:bg-[var(--accent-cyan)]/25">{t('anim.adjustDone', 'Done')}</button>
                            </div>
                        </div>
                    </div>
                );
            })()}

            {movPicker && anim && (
                <div className="fixed inset-y-0 right-4 z-[10001] flex items-center pointer-events-none">
                    <div className="bg-[var(--bg-secondary)] border border-[var(--border-subtle)] rounded-xl p-3 w-80 max-h-[85vh] overflow-y-auto shadow-2xl pointer-events-auto">
                        <p className="text-xs font-bold text-white mb-1">
                            {movPicker.keyIndex != null
                                ? t('anim.movChange', 'Change the glide at {{ms}} ms', { ms: movPicker.atMs })
                                : t('anim.movAdd', 'Add a glide key at {{ms}} ms', { ms: movPicker.atMs })}
                        </p>
                        <p className="text-[10px] text-[var(--text-muted)] mb-1">{t('anim.movHint', 'The piece glides to this position (a percentage of the character frame; negative = left or up). It flows between keys, unlike a frame nudge. The layer’s real position doesn’t change.')}</p>
                        <p className="text-[10px] text-emerald-300/80 mb-2">{t('anim.liveHint', 'The preview follows as you slide — press ▶ to watch the whole motion with this change.')}</p>
                        <label className="block text-[10px] text-[var(--text-muted)] mb-1">
                            {t('anim.adjustX', 'Sideways (%)')}
                            <div className="flex items-center gap-2 mt-0.5">
                                <input type="range" min={-50} max={50} step={0.5} value={Math.max(-50, Math.min(50, movPicker.dx))}
                                    onChange={e => { const n = parseFloat(e.target.value); setMovPicker(p => p ? { ...p, dx: Number.isFinite(n) ? n : 0 } : p); }}
                                    className="flex-1 accent-emerald-400" />
                                <input type="number" step="0.5" value={movPicker.dx}
                                    onChange={e => { const n = parseFloat(e.target.value); setMovPicker(p => p ? { ...p, dx: Number.isFinite(n) ? n : 0 } : p); }}
                                    className={`${inputCls} w-16`} />
                            </div>
                        </label>
                        <label className="block text-[10px] text-[var(--text-muted)]">
                            {t('anim.adjustY', 'Up / down (%)')}
                            <div className="flex items-center gap-2 mt-0.5">
                                <input type="range" min={-50} max={50} step={0.5} value={Math.max(-50, Math.min(50, movPicker.dy))}
                                    onChange={e => { const n = parseFloat(e.target.value); setMovPicker(p => p ? { ...p, dy: Number.isFinite(n) ? n : 0 } : p); }}
                                    className="flex-1 accent-emerald-400" />
                                <input type="number" step="0.5" value={movPicker.dy}
                                    onChange={e => { const n = parseFloat(e.target.value); setMovPicker(p => p ? { ...p, dy: Number.isFinite(n) ? n : 0 } : p); }}
                                    className={`${inputCls} w-16`} />
                            </div>
                        </label>
                        <div className="flex justify-between items-center mt-3">
                            {movPicker.keyIndex != null ? (
                                <button onClick={() => {
                                    const track = anim.tracks[movPicker.trackIndex];
                                    if (!track || !setMovKeys(movPicker.trackIndex, (track.moveKeys || []).filter((_, j) => j !== movPicker.keyIndex)))return;
                                    setMovPicker(null);
                                }} className="text-red-500 hover:text-red-400 text-xs flex items-center gap-1">
                                    <TrashIcon className="w-3.5 h-3.5" />{t('anim.movRemove', 'Remove this glide key')}
                                </button>
                            ) : <span />}
                            <div className="flex gap-2">
                                <button onClick={boundary.requestClose} className="text-xs text-[var(--text-muted)] hover:text-white">{t('anim.cancel', 'Cancel')}</button>
                                <button onClick={boundary.apply} className="text-xs font-semibold px-2.5 py-1 rounded bg-[var(--accent-cyan)]/15 text-[var(--accent-cyan)] hover:bg-[var(--accent-cyan)]/25">{t("localization.AnimationStudio.apply_key", "Apply key")}</button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {motPicker && anim && (
                <div className="fixed inset-y-0 right-4 z-[10001] flex items-center pointer-events-none">
                    <div className="bg-[var(--bg-secondary)] border border-[var(--border-subtle)] rounded-xl p-3 w-80 max-h-[85vh] overflow-y-auto shadow-2xl pointer-events-auto">
                        <p className="text-xs font-bold text-white mb-1">
                            {motPicker.keyIndex != null
                                ? t('anim.motChange', 'Change the whole-character move at {{ms}} ms', { ms: motPicker.atMs })
                                : t('anim.motAdd', 'Add a whole-character move at {{ms}} ms', { ms: motPicker.atMs })}
                        </p>
                        <p className="text-[10px] text-[var(--text-muted)] mb-1">{t('anim.motHint', 'The whole character glides to this position (a percentage of the character frame; negative = left or up). Good for hops, leans and bobs. Their spot on stage doesn’t change.')}</p>
                        <p className="text-[10px] text-fuchsia-300/80 mb-2">{t('anim.liveHint', 'The preview follows as you slide — press ▶ to watch the whole motion with this change.')}</p>
                        <label className="block text-[10px] text-[var(--text-muted)] mb-1">
                            {t('anim.adjustX', 'Sideways (%)')}
                            <div className="flex items-center gap-2 mt-0.5">
                                <input type="range" min={-50} max={50} step={0.5} value={Math.max(-50, Math.min(50, motPicker.dx))}
                                    onChange={e => { const n = parseFloat(e.target.value); setMotPicker(p => p ? { ...p, dx: Number.isFinite(n) ? n : 0 } : p); }}
                                    className="flex-1 accent-fuchsia-400" />
                                <input type="number" step="0.5" value={motPicker.dx}
                                    onChange={e => { const n = parseFloat(e.target.value); setMotPicker(p => p ? { ...p, dx: Number.isFinite(n) ? n : 0 } : p); }}
                                    className={`${inputCls} w-16`} />
                            </div>
                        </label>
                        <label className="block text-[10px] text-[var(--text-muted)]">
                            {t('anim.adjustY', 'Up / down (%)')}
                            <div className="flex items-center gap-2 mt-0.5">
                                <input type="range" min={-50} max={50} step={0.5} value={Math.max(-50, Math.min(50, motPicker.dy))}
                                    onChange={e => { const n = parseFloat(e.target.value); setMotPicker(p => p ? { ...p, dy: Number.isFinite(n) ? n : 0 } : p); }}
                                    className="flex-1 accent-fuchsia-400" />
                                <input type="number" step="0.5" value={motPicker.dy}
                                    onChange={e => { const n = parseFloat(e.target.value); setMotPicker(p => p ? { ...p, dy: Number.isFinite(n) ? n : 0 } : p); }}
                                    className={`${inputCls} w-16`} />
                            </div>
                        </label>
                        <div className="flex justify-between items-center mt-3">
                            {motPicker.keyIndex != null ? (
                                <button onClick={() => {
                                    if(!setMotKeys((anim.motionKeys || []).filter((_, j) => j !== motPicker.keyIndex)))return;
                                    setMotPicker(null);
                                }} className="text-red-500 hover:text-red-400 text-xs flex items-center gap-1">
                                    <TrashIcon className="w-3.5 h-3.5" />{t('anim.motRemove', 'Remove this move key')}
                                </button>
                            ) : <span />}
                            <div className="flex gap-2">
                                <button onClick={boundary.requestClose} className="text-xs text-[var(--text-muted)] hover:text-white">{t('anim.cancel', 'Cancel')}</button>
                                <button onClick={boundary.apply} className="text-xs font-semibold px-2.5 py-1 rounded bg-[var(--accent-cyan)]/15 text-[var(--accent-cyan)] hover:bg-[var(--accent-cyan)]/25">{t("localization.AnimationStudio.apply_key", "Apply key")}</button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {sclPicker && anim && (
                <div className="fixed inset-y-0 right-4 z-[10001] flex items-center pointer-events-none">
                    <div className="bg-[var(--bg-secondary)] border border-[var(--border-subtle)] rounded-xl p-3 w-80 max-h-[85vh] overflow-y-auto shadow-2xl pointer-events-auto">
                        <p className="text-xs font-bold text-white mb-1">
                            {sclPicker.keyIndex != null
                                ? t('anim.sclChange', 'Change the size at {{ms}} ms', { ms: sclPicker.atMs })
                                : t('anim.sclAdd', 'Add a size change at {{ms}} ms', { ms: sclPicker.atMs })}
                        </p>
                        <p className="text-[10px] text-[var(--text-muted)] mb-1">{t('anim.sclHint', 'The piece resizes smoothly to this width and height. Make them different to squash (wider, flatter) or stretch (narrower, taller). It resizes around the Spin pivot (the ⌖ button); the layer’s real size doesn’t change.')}</p>
                        <p className="text-[10px] text-cyan-300/80 mb-2">{t('anim.liveHint', 'The preview follows as you slide — press ▶ to watch the whole motion with this change.')}</p>
                        <label className="block text-[10px] text-[var(--text-muted)] mb-1">
                            {t('anim.sclWidth', 'Width (%)')}
                            <div className="flex items-center gap-2 mt-0.5">
                                <input type="range" min={25} max={250} step={5} value={Math.max(25, Math.min(250, Math.round(sclPicker.sx * 100)))}
                                    onChange={e => { const n = parseFloat(e.target.value); setSclPicker(p => p ? { ...p, sx: Number.isFinite(n) ? n / 100 : 1 } : p); }}
                                    className="flex-1 accent-cyan-400" />
                                <input type="number" step="5" min="5" max="400" value={Math.round(sclPicker.sx * 100)}
                                    onChange={e => { const n = parseFloat(e.target.value); setSclPicker(p => p ? { ...p, sx: Number.isFinite(n) ? Math.max(0.05, Math.min(4, n / 100)) : 1 } : p); }}
                                    className={`${inputCls} w-16`} />
                            </div>
                        </label>
                        <label className="block text-[10px] text-[var(--text-muted)]">
                            {t('anim.sclHeight', 'Height (%)')}
                            <div className="flex items-center gap-2 mt-0.5">
                                <input type="range" min={25} max={250} step={5} value={Math.max(25, Math.min(250, Math.round(sclPicker.sy * 100)))}
                                    onChange={e => { const n = parseFloat(e.target.value); setSclPicker(p => p ? { ...p, sy: Number.isFinite(n) ? n / 100 : 1 } : p); }}
                                    className="flex-1 accent-cyan-400" />
                                <input type="number" step="5" min="5" max="400" value={Math.round(sclPicker.sy * 100)}
                                    onChange={e => { const n = parseFloat(e.target.value); setSclPicker(p => p ? { ...p, sy: Number.isFinite(n) ? Math.max(0.05, Math.min(4, n / 100)) : 1 } : p); }}
                                    className={`${inputCls} w-16`} />
                            </div>
                        </label>
                        <div className="flex flex-wrap gap-1 mt-1.5">
                            {([
                                [t('anim.sclPresetNormal', 'Normal'), 1, 1],
                                [t('anim.sclPresetSquash', 'Squash'), 1.2, 0.8],
                                [t('anim.sclPresetStretch', 'Stretch'), 0.85, 1.15],
                                ['125%', 1.25, 1.25],
                                ['80%', 0.8, 0.8],
                            ] as Array<[string, number, number]>).map(([label, sx, sy]) => (
                                <button key={label} onClick={() => setSclPicker(p => p ? { ...p, sx, sy } : p)}
                                    className="px-1.5 py-0.5 rounded border border-[var(--border-default)] text-[10px] text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)] hover:text-white">{label}</button>
                            ))}
                        </div>
                        <div className="flex justify-between items-center mt-3">
                            {sclPicker.keyIndex != null ? (
                                <button onClick={() => {
                                    const track = anim.tracks[sclPicker.trackIndex];
                                    if (!track || !setSclKeys(sclPicker.trackIndex, (track.scaleKeys || []).filter((_, j) => j !== sclPicker.keyIndex)))return;
                                    setSclPicker(null);
                                }} className="text-red-500 hover:text-red-400 text-xs flex items-center gap-1">
                                    <TrashIcon className="w-3.5 h-3.5" />{t('anim.sclRemove', 'Remove this size change')}
                                </button>
                            ) : <span />}
                            <div className="flex gap-2">
                                <button onClick={boundary.requestClose} className="text-xs text-[var(--text-muted)] hover:text-white">{t('anim.cancel', 'Cancel')}</button>
                                <button onClick={boundary.apply} className="text-xs font-semibold px-2.5 py-1 rounded bg-[var(--accent-cyan)]/15 text-[var(--accent-cyan)] hover:bg-[var(--accent-cyan)]/25">{t("localization.AnimationStudio.apply_key", "Apply key")}</button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {fadPicker && anim && (
                <div className="fixed inset-y-0 right-4 z-[10001] flex items-center pointer-events-none">
                    <div className="bg-[var(--bg-secondary)] border border-[var(--border-subtle)] rounded-xl p-3 w-80 max-h-[85vh] overflow-y-auto shadow-2xl pointer-events-auto">
                        <p className="text-xs font-bold text-white mb-1">
                            {fadPicker.keyIndex != null
                                ? t('anim.fadChange', 'Change the fade at {{ms}} ms', { ms: fadPicker.atMs })
                                : t('anim.fadAdd', 'Add a fade at {{ms}} ms', { ms: fadPicker.atMs })}
                        </p>
                        <p className="text-[10px] text-[var(--text-muted)] mb-1">{t('anim.fadHint', 'The piece fades smoothly to this amount: 0% is fully see-through, 100% is fully visible. The layer itself doesn’t change.')}</p>
                        <p className="text-[10px] text-violet-300/80 mb-2">{t('anim.liveHint', 'The preview follows as you slide — press ▶ to watch the whole motion with this change.')}</p>
                        <label className="block text-[10px] text-[var(--text-muted)]">
                            {t('anim.fadAmount', 'Visible (%)')}
                            <div className="flex items-center gap-2 mt-0.5">
                                <input type="range" min={0} max={100} step={5} value={Math.round(fadPicker.opacity * 100)}
                                    onChange={e => { const n = parseFloat(e.target.value); setFadPicker(p => p ? { ...p, opacity: Number.isFinite(n) ? Math.max(0, Math.min(1, n / 100)) : 1 } : p); }}
                                    className="flex-1 accent-violet-400" />
                                <input type="number" step="5" min="0" max="100" value={Math.round(fadPicker.opacity * 100)}
                                    onChange={e => { const n = parseFloat(e.target.value); setFadPicker(p => p ? { ...p, opacity: Number.isFinite(n) ? Math.max(0, Math.min(1, n / 100)) : 1 } : p); }}
                                    className={`${inputCls} w-16`} />
                            </div>
                        </label>
                        <div className="flex flex-wrap gap-1 mt-1.5">
                            {([
                                [t('anim.fadPresetHidden', 'Hidden'), 0],
                                ['25%', 0.25],
                                ['50%', 0.5],
                                ['75%', 0.75],
                                [t('anim.fadPresetFull', 'Fully visible'), 1],
                            ] as Array<[string, number]>).map(([label, v]) => (
                                <button key={label} onClick={() => setFadPicker(p => p ? { ...p, opacity: v } : p)}
                                    className="px-1.5 py-0.5 rounded border border-[var(--border-default)] text-[10px] text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)] hover:text-white">{label}</button>
                            ))}
                        </div>
                        <div className="flex justify-between items-center mt-3">
                            {fadPicker.keyIndex != null ? (
                                <button onClick={() => {
                                    const track = anim.tracks[fadPicker.trackIndex];
                                    if (!track || !setFadeKeys(fadPicker.trackIndex, (track.fadeKeys || []).filter((_, j) => j !== fadPicker.keyIndex)))return;
                                    setFadPicker(null);
                                }} className="text-red-500 hover:text-red-400 text-xs flex items-center gap-1">
                                    <TrashIcon className="w-3.5 h-3.5" />{t('anim.fadRemove', 'Remove this fade')}
                                </button>
                            ) : <span />}
                            <div className="flex gap-2">
                                <button onClick={boundary.requestClose} className="text-xs text-[var(--text-muted)] hover:text-white">{t('anim.cancel', 'Cancel')}</button>
                                <button onClick={boundary.apply} className="text-xs font-semibold px-2.5 py-1 rounded bg-[var(--accent-cyan)]/15 text-[var(--accent-cyan)] hover:bg-[var(--accent-cyan)]/25">{t("localization.AnimationStudio.apply_key", "Apply key")}</button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {rotPicker && anim && (
                <div className="fixed inset-y-0 right-4 z-[10001] flex items-center pointer-events-none">
                    <div className="bg-[var(--bg-secondary)] border border-[var(--border-subtle)] rounded-xl p-3 w-80 max-h-[85vh] overflow-y-auto shadow-2xl pointer-events-auto">
                        <p className="text-xs font-bold text-white mb-1">
                            {rotPicker.keyIndex != null
                                ? t('anim.rotChange', 'Change the turn at {{ms}} ms', { ms: rotPicker.atMs })
                                : t('anim.rotAdd', 'Add a turn at {{ms}} ms', { ms: rotPicker.atMs })}
                        </p>
                        <p className="text-[10px] text-[var(--text-muted)] mb-1">{t('anim.rotHint', 'The piece turns smoothly to this angle, spinning around the middle of its box. 360 = one full spin. Its real position never changes.')}</p>
                        <p className="text-[10px] text-amber-300/80 mb-2">{t('anim.liveHint', 'The preview follows as you slide — press ▶ to watch the whole motion with this change.')} {t('anim.pivotShown', 'The ⌖ mark on the preview is the point the piece turns and sizes around.')}</p>
                        <label className="block text-[10px] text-[var(--text-muted)]">
                            {t('anim.rotDegrees', 'Angle (degrees)')}
                            <div className="flex items-center gap-2 mt-0.5">
                                <input type="range" min={-180} max={180} step={1} value={Math.max(-180, Math.min(180, rotPicker.deg))}
                                    onChange={e => { const n = parseFloat(e.target.value); setRotPicker(p => p ? { ...p, deg: Number.isFinite(n) ? n : 0 } : p); }}
                                    className="flex-1 accent-amber-400" />
                                <input type="number" step="5" value={rotPicker.deg}
                                    onChange={e => { const n = parseFloat(e.target.value); setRotPicker(p => p ? { ...p, deg: Number.isFinite(n) ? n : 0 } : p); }}
                                    className={`${inputCls} w-16`} />
                                <span className="text-sm font-bold text-amber-300 tabular-nums">°</span>
                            </div>
                        </label>
                        <div className="flex flex-wrap gap-1 mt-1.5">
                            {[-90, -45, 0, 45, 90, 180, 360].map(q => (
                                <button key={q} onClick={() => setRotPicker(p => p ? { ...p, deg: q } : p)}
                                    className="px-1.5 py-0.5 rounded border border-[var(--border-default)] text-[10px] text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)] hover:text-white tabular-nums">{q}°</button>
                            ))}
                        </div>
                        <div className="flex justify-between items-center mt-3">
                            {rotPicker.keyIndex != null ? (
                                <button onClick={() => {
                                    const track = anim.tracks[rotPicker.trackIndex];
                                    if (!track || !setRotKeys(rotPicker.trackIndex, (track.rotationKeys || []).filter((_, j) => j !== rotPicker.keyIndex)))return;
                                    setRotPicker(null);
                                }} className="text-red-500 hover:text-red-400 text-xs flex items-center gap-1">
                                    <TrashIcon className="w-3.5 h-3.5" />{t('anim.rotRemove', 'Remove this turn')}
                                </button>
                            ) : <span />}
                            <div className="flex gap-2">
                                <button onClick={boundary.requestClose} className="text-xs text-[var(--text-muted)] hover:text-white">{t('anim.cancel', 'Cancel')}</button>
                                <button onClick={boundary.apply} className="text-xs font-semibold px-2.5 py-1 rounded bg-[var(--accent-cyan)]/15 text-[var(--accent-cyan)] hover:bg-[var(--accent-cyan)]/25">{t("localization.AnimationStudio.apply_key", "Apply key")}</button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {picker && anim && (() => {
                const editing = picker.keyIndex != null;
                const body = (
                    <div className={`bg-[var(--bg-secondary)] border border-[var(--border-subtle)] rounded-xl p-3 w-80 max-h-[70vh] overflow-y-auto ${editing ? 'shadow-2xl pointer-events-auto' : ''}`} onClick={e => e.stopPropagation()}>
                        <div className="flex items-center justify-between mb-2">
                            <p className="text-xs font-bold text-white">
                                {editing
                                    ? t('anim.pickChange', 'Change this frame ({{ms}} ms)', { ms: picker.atMs })
                                    : t('anim.pickAdd', 'Add a frame change at {{ms}} ms', { ms: picker.atMs })}
                            </p>
                            {editing && (
                                <button onClick={() => setPicker(null)} className="p-0.5 text-[var(--text-muted)] hover:text-white" title={t('anim.done', 'Done')}>
                                    <XMarkIcon className="w-4 h-4" />
                                </button>
                            )}
                        </div>
                        {editing && (
                            <div className="mb-2 p-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)]/50">
                                <p className="text-[10px] font-semibold text-[var(--text-secondary)] mb-1">{t('anim.nudgeLabel', 'Nudge this frame (%)')}</p>
                                <p className="text-[10px] text-[var(--text-muted)] mb-1.5">{t('anim.nudgeHint', 'Lines this frame up with the others — drag the piece in the preview, or type. The faded copy is the previous frame. Only this animation moves; the layer itself stays put.')}</p>
                                <label className="block text-[10px] text-[var(--text-muted)] mb-1">
                                    {t('anim.adjustX', 'Sideways (%)')}
                                    <div className="flex items-center gap-2 mt-0.5">
                                        <input type="range" min={-50} max={50} step={0.5}
                                            value={Math.max(-50, Math.min(50, liveNudge ? liveNudge.dx : (editedKey?.dx ?? 0)))}
                                            onChange={e => { const n = parseFloat(e.target.value); slideNudge(Number.isFinite(n) ? n : 0, liveNudgeRef.current?.dy ?? (editedKey?.dy ?? 0)); }}
                                            onPointerUp={commitSlideNudge} onKeyUp={commitSlideNudge} onBlur={commitSlideNudge}
                                            className="flex-1 accent-[var(--accent-cyan)]" />
                                        <input type="number" step="0.5" value={liveNudge ? Math.round(liveNudge.dx * 10) / 10 : (editedKey?.dx ?? 0)}
                                            onChange={e => { const n = parseFloat(e.target.value); if (picker.keyIndex != null) setKeyNudge(picker.trackIndex, picker.keyIndex, Number.isFinite(n) ? n : 0, editedKey?.dy ?? 0); }}
                                            className={`${inputCls} w-16`} />
                                    </div>
                                </label>
                                <label className="block text-[10px] text-[var(--text-muted)]">
                                    {t('anim.adjustY', 'Up / down (%)')}
                                    <div className="flex items-center gap-2 mt-0.5">
                                        <input type="range" min={-50} max={50} step={0.5}
                                            value={Math.max(-50, Math.min(50, liveNudge ? liveNudge.dy : (editedKey?.dy ?? 0)))}
                                            onChange={e => { const n = parseFloat(e.target.value); slideNudge(liveNudgeRef.current?.dx ?? (editedKey?.dx ?? 0), Number.isFinite(n) ? n : 0); }}
                                            onPointerUp={commitSlideNudge} onKeyUp={commitSlideNudge} onBlur={commitSlideNudge}
                                            className="flex-1 accent-[var(--accent-cyan)]" />
                                        <input type="number" step="0.5" value={liveNudge ? Math.round(liveNudge.dy * 10) / 10 : (editedKey?.dy ?? 0)}
                                            onChange={e => { const n = parseFloat(e.target.value); if (picker.keyIndex != null) setKeyNudge(picker.trackIndex, picker.keyIndex, editedKey?.dx ?? 0, Number.isFinite(n) ? n : 0); }}
                                            className={`${inputCls} w-16`} />
                                    </div>
                                </label>
                            </div>
                        )}
                        <div className="grid grid-cols-3 gap-2">
                            <button onClick={() => commitPickerChoice(null)}
                                className="h-20 rounded-md border border-dashed border-[var(--border-default)] text-[10px] text-[var(--text-muted)] hover:bg-[var(--bg-tertiary)] flex items-center justify-center">
                                {t('anim.keyHidden', '(hidden)')}
                            </button>
                            {assetsOf(anim.tracks[picker.trackIndex]?.layerId).map((a: any) => {
                                const url = a.imageUrl ? (resolveFieldUrl(projectId, a.imageUrl) || a.imageUrl) : null;
                                return (
                                    <button key={a.id} onClick={() => commitPickerChoice(a.id)}
                                        className="h-20 rounded-md border border-[var(--border-subtle)] hover:border-[var(--accent-cyan)]/60 hover:bg-[var(--bg-tertiary)] p-1 flex flex-col items-center justify-center gap-1">
                                        {url ? <img src={url} alt="" className="flex-1 min-h-0 w-full object-contain" draggable={false} /> : <span className="text-lg">🖼️</span>}
                                        <span className="text-[9px] text-[var(--text-secondary)] truncate w-full text-center">{a.name}</span>
                                    </button>
                                );
                            })}
                        </div>
                        <div className="flex justify-between mt-3">
                            {editing ? (
                                <button onClick={deletePickedKey} className="text-red-500 hover:text-red-400 text-xs flex items-center gap-1">
                                    <TrashIcon className="w-3.5 h-3.5" />{t('anim.removeKey', 'Remove this frame change')}
                                </button>
                            ) : <span />}
                            <button onClick={() => setPicker(null)} className="text-xs text-[var(--text-muted)] hover:text-white">
                                {editing ? t('anim.done', 'Done') : t('anim.cancel', 'Cancel')}
                            </button>
                        </div>
                    </div>
                );
                return editing ? (
                    <div className="fixed inset-y-0 right-4 z-[10001] flex items-center pointer-events-none">
                        {body}
                    </div>
                ) : (
                    <div className="fixed inset-0 z-[10001] bg-black/50 flex items-center justify-center p-6" onMouseDown={e => { if (e.target === e.currentTarget) setPicker(null); }}>
                        {body}
                    </div>
                );
            })()}
            {conditionsEditorOpen && anim && (
                <div className="fixed inset-0 z-[10001] bg-black/50 flex items-center justify-center p-6" role="dialog" aria-modal="true" aria-label={t('anim.playOnlyWhenTitle', 'Play “{{name}}” only when…', { name: anim.name })}
                    onMouseDown={e => { if (e.target === e.currentTarget) setConditionsEditorOpen(false); }}
                    onKeyDown={e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setConditionsEditorOpen(false); } }}>
                    <div className="bg-[var(--bg-secondary)] border border-[var(--border-subtle)] rounded-xl w-full max-w-xl max-h-[80vh] flex flex-col p-4 gap-3">
                        <h3 className="text-sm font-bold text-white">{t('anim.playOnlyWhenTitle', 'Play “{{name}}” only when…', { name: anim.name })}</h3>
                        <p className="text-xs text-[var(--text-muted)]">{t('anim.playOnlyWhenHint', 'It plays by itself, or as a walking or standing animation, only while these are true. For example, a happy hop only while Happy is 80 or more. Play Animation still plays it.')}</p>
                        <div className="overflow-y-auto flex-1 min-h-0">
                            <ConditionsEditor project={project} conditions={anim.conditions} onChange={next => update({ conditions: next?.length ? next : undefined })} />
                        </div>
                        <div className="flex justify-end">
                            <button autoFocus onClick={() => setConditionsEditorOpen(false)} className="px-3 py-1.5 rounded bg-sky-600 hover:bg-sky-500 text-white text-xs">{t('anim.done', 'Done')}</button>
                        </div>
                    </div>
                </div>
            )}
            {effectsEditorOpen && anim && (
                <div className="fixed inset-0 z-[10001] bg-black/50 flex items-center justify-center p-6" role="dialog" aria-modal="true" aria-label={t('anim.effectsTitle', 'Effects for “{{name}}”', { name: anim.name })}
                    onMouseDown={e => { if (e.target === e.currentTarget) setEffectsEditorOpen(false); }}
                    onKeyDown={e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setEffectsEditorOpen(false); } }}>
                    <div className="bg-[var(--bg-secondary)] border border-[var(--border-subtle)] rounded-xl w-full max-w-xl max-h-[80vh] flex flex-col p-4 gap-3">
                        <h3 className="text-sm font-bold text-white">{t('anim.effectsTitle', 'Effects for “{{name}}”', { name: anim.name })}</h3>
                        <p className="text-xs text-[var(--text-muted)]">{t('anim.effectsHint', 'Particles, sounds and variable changes that go with this animation on the stage. Repeating animations do it every loop, except “Once, when it begins”.')}</p>
                        <div className="overflow-y-auto flex-1 min-h-0">
                            <AnimationEffectsFields effects={anim.effects ?? []} project={project} onChange={next => update({ effects: next.length ? next : undefined })} />
                        </div>
                        <div className="flex justify-end">
                            <button autoFocus onClick={() => setEffectsEditorOpen(false)} className="px-3 py-1.5 rounded bg-sky-600 hover:bg-sky-500 text-white text-xs">{t('anim.done', 'Done')}</button>
                        </div>
                    </div>
                </div>
            )}
            {clickEditorOpen && anim && (
                <div className="fixed inset-0 z-[10001] bg-black/50 flex items-center justify-center p-6" role="dialog" aria-modal="true" aria-label={t('anim.onClickTitle', 'On click while “{{name}}” plays', { name: anim.name })}
                    onMouseDown={e => { if (e.target === e.currentTarget) setClickEditorOpen(false); }}
                    onKeyDown={e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setClickEditorOpen(false); } }}>
                    <div className="bg-[var(--bg-secondary)] border border-[var(--border-subtle)] rounded-xl w-full max-w-xl max-h-[80vh] flex flex-col p-4 gap-3">
                        <h3 className="text-sm font-bold text-white">{t('anim.onClickTitle', 'On click while “{{name}}” plays', { name: anim.name })}</h3>
                        <p className="text-xs text-[var(--text-muted)]">{t('anim.onClickHint', 'When the player clicks the character while this animation plays, these actions run. The character can be clicked even without its own On click.')}</p>
                        <div className="overflow-y-auto flex-1 min-h-0">
                            <UIActionsListEditor project={project} actions={anim.clickActions ?? []} orderedParent label={t('anim.onClick', 'On click')}
                                onChange={acts => update({ clickActions: acts.length ? acts : undefined })} />
                        </div>
                        <label className="block text-xs text-[var(--text-secondary)]">
                            {t('anim.clickMode', 'The character’s own On click')}
                            <select value={anim.clickMode === 'also' ? 'also' : 'instead'} onChange={e => update({ clickMode: e.target.value === 'also' ? 'also' : undefined })} className={`${inputCls} w-full mt-0.5`}>
                                <option value="instead">{t('anim.clickInstead', 'Skip it while this plays (use these instead)')}</option>
                                <option value="also">{t('anim.clickAlso', 'Run it too, after these')}</option>
                            </select>
                        </label>
                        <div className="flex justify-end">
                            <button autoFocus onClick={() => setClickEditorOpen(false)} className="px-3 py-1.5 rounded bg-sky-600 hover:bg-sky-500 text-white text-xs">{t('anim.done', 'Done')}</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default AnimationStudio;
