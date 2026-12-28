import type { VNProject } from '../../types/project';
import type { VNAct, VNScene } from './types';
import type { SceneListTarget } from './sceneClipboard';
import type { SceneDrop } from './sceneMove';

export type SceneSection = { act: VNAct | undefined; scenes: VNScene[] };

export function buildSceneSections(scenes: VNScene[], acts: VNProject['acts']): SceneSection[] {
    const populated = new Set(scenes.map(s => s.actId));
    const emptyAt = new Map<number, VNAct[]>();
    for (const act of Object.values(acts || {})) {
        if (populated.has(act.id)) continue;
        let at = scenes.findIndex(s => s.id === act.emptyBeforeSceneId);
        if (at < 0) at = scenes.length;
        const parent = scenes[at]?.actId;
        if (parent && acts?.[parent]) while (at > 0 && scenes[at - 1].actId === parent) at--;
        emptyAt.set(at, [...emptyAt.get(at) || [], act]);
    }
    const sections: SceneSection[] = [];
    for (let i = 0; i <= scenes.length; i++) {
        for (const act of emptyAt.get(i) || []) sections.push({ act, scenes: [] });
        if (i === scenes.length) break;
        const scene = scenes[i], act = scene.actId ? acts?.[scene.actId] : undefined;
        const last = sections.at(-1);
        if (last && last.scenes.length && last.act?.id === act?.id) last.scenes.push(scene);
        else sections.push({ act, scenes: [scene] });
    }
    return sections;
}

export function sceneSectionIndex(sections: SceneSection[], target: SceneListTarget): number {
    return sections.findIndex(s => target.kind === 'scene' ? s.scenes.some(scene => scene.id === target.id)
        : s.act?.id === target.id && (!target.sectionSceneId || s.scenes.some(scene => scene.id === target.sectionSceneId)));
}

export function commitSceneSections(project: VNProject, input: SceneSection[]): VNProject {
    const populated = new Set(input.filter(s => s.scenes.length).map(s => s.act?.id));
    const seenEmpty = new Set<string>();
    const sections = input.filter(s => {
        if (s.scenes.length) return true;
        if (!s.act || populated.has(s.act.id) || seenEmpty.has(s.act.id)) return false;
        seenEmpty.add(s.act.id); return true;
    });
    const ordered = sections.flatMap(s => s.scenes);
    const previous = Object.values(project.scenes);
    const sameScenes = ordered.length === previous.length && ordered.every((s, i) => s === previous[i]);
    const originalSections = buildSceneSections(previous, project.acts);
    const signature = (items: SceneSection[]) => JSON.stringify(items.flatMap(s => s.scenes.length
        ? s.scenes.map(scene => `scene:${scene.id}`) : s.act ? [`empty:${s.act.id}`] : []));
    if (sameScenes && signature(sections) === signature(originalSections)) return project;
    const updatedActs = new Map<string, VNAct>();
    let nextScene: string | null = null;
    for (const section of [...sections].reverse()) {
        if (section.scenes.length) nextScene = section.scenes[0].id;
        else if (section.act) {
            const act = section.act;
            updatedActs.set(act.id, (act.emptyBeforeSceneId ?? null) === nextScene ? act : { ...act, emptyBeforeSceneId: nextScene });
        }
    }
    const actIds = [...new Set([...sections.flatMap(s => s.act ? [s.act.id] : []), ...Object.keys(project.acts || {})])];
    const oldActIds = Object.keys(project.acts || {});
    const acts = Object.fromEntries(actIds.map(id => [id, updatedActs.get(id) || project.acts![id]]));
    const sameActs = actIds.every((id, i) => id === oldActIds[i] && acts[id] === project.acts![id]);
    return { ...project, scenes: sameScenes ? project.scenes : Object.fromEntries(ordered.map(s => [s.id, s])),
        ...(project.acts ? { acts: sameActs ? project.acts : acts } : {}) };
}

export function insertSceneRows(project: VNProject, rows: VNScene[], drop: SceneDrop, removeIds = new Set<string>()): VNProject {
    const original = buildSceneSections(Object.values(project.scenes), project.acts);
    const target = drop.target;
    const index = target ? sceneSectionIndex(original, target) : -1;
    if (target && (index < 0 || target.kind === 'scene' && (removeIds.has(target.id) || drop.position === 'inside'))) return project;
    const sections = original.map(s => ({ ...s, scenes: s.scenes.filter(scene => !removeIds.has(scene.id)) }));
    const section = sections[index];
    const actId = section?.act?.id;
    const inserted = rows.map(scene => {
        if (scene.actId === actId) return scene;
        const next = { ...scene }; if (actId) next.actId = actId; else delete next.actId;
        return next;
    });
    if (!target) sections.push({ act: undefined, scenes: inserted });
    else {
        const at = target.kind === 'scene' ? section.scenes.findIndex(s => s.id === target.id) + (drop.position === 'before' ? 0 : 1)
            : drop.position === 'before' ? 0 : section.scenes.length;
        section.scenes.splice(at, 0, ...inserted);
    }
    return commitSceneSections(project, sections);
}
