import { VNID } from '../../../types';
import { VNProject } from '../../../types/project';
import { VNCharacter, VNCharacterAnimation, VNCharacterExpression, VNCharacterLayer } from '../types';
import { ImportPlan, ImportedDoc, PlanLayer } from './types';
import { CommitOptions, runSpriteImport } from './commit';
import { poseKey, DEFAULT_POSE_OWNER } from '../poseVersions';

const gid = () => Math.random().toString(36).substring(2, 9);

export interface SheetAnimationSpec {
    name: string;
    frameKeys: string[];
    frameDurationsMs: number[];
    loop: boolean;
    trigger?: VNCharacterAnimation['trigger'];
    idleMinMs?: number;
    idleMaxMs?: number;
}

export interface SheetAnimationPlan {
    doc: ImportedDoc;
    layer: PlanLayer;
    animations: SheetAnimationSpec[];
    resizeTo: { width: number; height: number } | null;
    addLayerToExistingExpressions: boolean;
}

export interface SheetCommitResult {
    layers: Record<VNID, VNCharacterLayer>;
    expressions: Record<VNID, VNCharacterExpression>;
    animations: Record<VNID, VNCharacterAnimation>;
    assetCount: number;
    animationCount: number;
}

export function buildSheetAnimations(
    specs: SheetAnimationSpec[],
    layerId: VNID,
    assetIdByKey: Map<string, VNID>,
    existing?: Record<VNID, VNCharacterAnimation>,
): Record<VNID, VNCharacterAnimation> {
    const takenNames = new Set(
        Object.values(existing ?? {}).map(a => a.name.trim().toLowerCase()),
    );
    const out: Record<VNID, VNCharacterAnimation> = {};

    for (const spec of specs) {
        const keys: Array<{ atMs: number; assetId: VNID | null }> = [];
        let t = 0;
        for (let i = 0; i < spec.frameKeys.length; i++) {
            const assetId = assetIdByKey.get(spec.frameKeys[i]);
            const dur = Math.max(1, Math.round(spec.frameDurationsMs[i] ?? 0) || 1);
            if (assetId) {
                keys.push({ atMs: Math.round(t), assetId });
                t += dur;
            }
        }
        if (!keys.length) continue;

        let name = spec.name.trim() || 'Animation';
        if (takenNames.has(name.toLowerCase())) {
            let n = 2;
            while (takenNames.has(`${name} (${n})`.toLowerCase())) n++;
            name = `${name} (${n})`;
        }
        takenNames.add(name.toLowerCase());

        const id = `anim-${gid()}` as VNID;
        out[id] = {
            id,
            name,
            durationMs: Math.max(1, Math.round(t)),
            tracks: [{ layerId, keys }],
            ...(spec.loop ? { loop: true } : {}),
            atEnd: 'back',
            ...(spec.trigger && spec.trigger !== 'manual' ? { trigger: spec.trigger } : {}),
            ...(spec.trigger === 'idle' && spec.idleMinMs != null ? { idleMinMs: spec.idleMinMs } : {}),
            ...(spec.trigger === 'idle' && spec.idleMaxMs != null ? { idleMaxMs: spec.idleMaxMs } : {}),
        };
    }
    return out;
}

export async function runSheetAnimationImport(
    project: VNProject,
    character: VNCharacter,
    plan: SheetAnimationPlan,
    opts: CommitOptions = {},
): Promise<SheetCommitResult> {
    const spritePlan: ImportPlan = {
        doc: plan.doc,
        layers: [plan.layer],
        expressions: [],
        resizeTo: plan.resizeTo,
        addLayersToExistingExpressions: plan.addLayerToExistingExpressions,
    };
    const res = await runSpriteImport(project, character, spritePlan, opts);

    const layerId = res.layerIdByName[plan.layer.name.trim().toLowerCase()];
    if (!layerId) {
        return { layers: res.layers, expressions: res.expressions, animations: character.animations ?? {}, assetCount: 0, animationCount: 0 };
    }

    const built = buildSheetAnimations(
        plan.animations,
        layerId,
        new Map(Object.entries(res.assetIdByKey)) as Map<string, VNID>,
        character.animations,
    );
    const owner = poseKey(character, opts.poseId);
    if (owner !== DEFAULT_POSE_OWNER) for (const anim of Object.values(built)) anim.poseId = owner;

    return {
        layers: res.layers,
        expressions: res.expressions,
        animations: { ...(character.animations ?? {}), ...built },
        assetCount: res.assetCount,
        animationCount: Object.keys(built).length,
    };
}
