import type { VNPosition } from '../../types';
import { characterSpot, characterWidth, spotMiddle } from '../../components/live-preview/systems/stageSpots';

export type DialogueBoxShape = 'box' | 'speech' | 'thought';

const SHAPES: readonly DialogueBoxShape[] = ['box', 'speech', 'thought'];
const valid = (s: unknown): s is DialogueBoxShape => SHAPES.includes(s as DialogueBoxShape);

export function resolveBoxShape(
    lineIsThought: boolean | undefined,
    speakerLook: { dialogueBoxShape?: unknown } | null | undefined,
    project: { dialogueBoxShape?: unknown } | null | undefined,
): DialogueBoxShape {
    if (lineIsThought) return 'thought';
    if (valid(speakerLook?.dialogueBoxShape)) return speakerLook!.dialogueBoxShape as DialogueBoxShape;
    if (valid(project?.dialogueBoxShape)) return project!.dialogueBoxShape as DialogueBoxShape;
    return 'box';
}

export function shapeRadius(shape: DialogueBoxShape, authored: number): number {
    if (shape === 'thought') return 9999;
    if (shape === 'speech') return Math.max(authored, 24);
    return authored;
}

export function speakerStageX(position: VNPosition | undefined | null, arrangedX: number | undefined, stage: { width: number; height: number } | null | undefined): number | null {
    if (position == null && arrangedX === undefined) return null;
    if (typeof position === 'object' && position && !Number.isFinite(position.x)) return null;
    return spotMiddle(characterSpot(position ?? undefined, arrangedX), characterWidth(stage));
}

export interface BubbleTail {
    side: 'top' | 'bottom';
    xPct: number;
    yPct: number;
}

export function bubbleTail(box: { x: number; y: number; w: number; h: number }, speakerX: number | null | undefined): BubbleTail | null {
    if (speakerX == null || !Number.isFinite(speakerX)) return null;
    const side = box.y + box.h / 2 > 50 ? 'top' : 'bottom';
    const margin = Math.min(box.w * 0.12, 8);
    const xPct = Math.min(box.x + box.w - margin, Math.max(box.x + margin, speakerX));
    return { side, xPct, yPct: side === 'top' ? box.y : box.y + box.h };
}


export interface BoxRect { x: number; y: number; w: number; h: number }

export const SPEAKER_BOX_DEFAULT = { y: 5, w: 42, h: 18 };

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

export function placeDialogueBox(
    base: BoxRect,
    look: { dialogueBoxPlacement?: unknown; dialogueBoxRect?: Partial<BoxRect> | null } | null | undefined,
    speakerX: number | null | undefined,
): BoxRect | null {
    const placement = look?.dialogueBoxPlacement;
    if (placement !== 'speaker' && placement !== 'custom') return null;
    const r = look?.dialogueBoxRect || {};
    const num = (v: unknown, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
    const w = clamp(num(r.w, placement === 'speaker' ? SPEAKER_BOX_DEFAULT.w : base.w), 10, 100);
    const h = clamp(num(r.h, placement === 'speaker' ? SPEAKER_BOX_DEFAULT.h : base.h), 5, 100);
    const y = clamp(num(r.y, placement === 'speaker' ? SPEAKER_BOX_DEFAULT.y : base.y), 0, 100 - h);
    if (placement === 'custom') return { x: clamp(num(r.x, base.x), 0, 100 - w), y, w, h };
    if (speakerX == null || !Number.isFinite(speakerX)) return null;
    return { x: clamp(speakerX - w / 2, 0, 100 - w), y, w, h };
}

export function usualBoxRect(ui: { dialogueBoxWidth?: number; dialogueBoxHeight?: number; dialogueBoxX?: number; dialogueBoxY?: number; dialogueBoxBottomMargin?: number }, gameH = 1080): BoxRect {
    const w = ui.dialogueBoxWidth ?? 100;
    const h = ui.dialogueBoxHeight ? (ui.dialogueBoxHeight * 100) / gameH : 20;
    return { x: ui.dialogueBoxX ?? (100 - w) / 2, y: ui.dialogueBoxY ?? (100 - h - ((ui.dialogueBoxBottomMargin ?? 20) * 100) / gameH), w, h };
}


export function speakerLook(
    project: { textboxThemes?: Record<string, any>; characters: Record<string, any> },
    characterId: string | null | undefined,
    lineThemeId?: string | null,
): Record<string, any> | undefined {
    const themes = project.textboxThemes || {};
    if (lineThemeId && themes[lineThemeId]) return themes[lineThemeId];
    const speaker = characterId ? project.characters[characterId] : null;
    const base = speaker?.textboxThemeId ? themes[speaker.textboxThemeId] : undefined;
    return base || speaker?.textbox ? { ...(base || {}), ...(speaker?.textbox || {}) } : undefined;
}

export function placementKey(look: { dialogueBoxPlacement?: unknown; dialogueBoxRect?: unknown } | null | undefined, characterId: string | null | undefined): string {
    if (look?.dialogueBoxPlacement === 'custom') return `custom:${JSON.stringify(look.dialogueBoxRect ?? {})}`;
    if (look?.dialogueBoxPlacement === 'speaker') return `speaker:${characterId ?? ''}`;
    return 'usual';
}

export function keptStackIndexes(keptKeys: string[], activeKey: string | null): number[] {
    const next = new Map<string, number>();
    if (activeKey) next.set(activeKey, 1);
    const out = new Array<number>(keptKeys.length);
    for (let i = keptKeys.length - 1; i >= 0; i--) {
        const n = next.get(keptKeys[i]) ?? 0;
        out[i] = n;
        next.set(keptKeys[i], n + 1);
    }
    return out;
}

export function advanceKept<T extends { characterId?: string | null; keepOnScreen?: boolean }>(kept: T[], ended: T, flow?: string): T[] {
    if (!ended.keepOnScreen || flow === 'log') return [];
    return [...kept.filter(k => (k.characterId ?? null) !== (ended.characterId ?? null)), ended];
}
