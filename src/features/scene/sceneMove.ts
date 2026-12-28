import type { VNProject } from '../../types/project';
import type { SceneListSelection, SceneListTarget } from './sceneClipboard';
import { buildSceneSections, commitSceneSections, insertSceneRows, sceneSectionIndex, type SceneSection } from './sceneSections';

export type SceneDrop = { target: SceneListTarget; position: 'before' | 'after' | 'inside' }
    | { target: null; position: 'end' };
export interface SceneMove { projectId: string; selection: SceneListSelection; drop: SceneDrop }

export function moveSceneSelection(project: VNProject, move: SceneMove): VNProject {
    const { selection, drop } = move;
    if (move.projectId !== project.id || !selection.sceneIds.length && !selection.actIds.length) return project;
    if (selection.sceneIds.some(id => !project.scenes[id]) || selection.actIds.some(id => !project.acts?.[id])) return project;
    const explicit = new Set(selection.sceneIds), actIds = new Set(selection.actIds);
    if (!actIds.size) return insertSceneRows(project, Object.values(project.scenes).filter(s => explicit.has(s.id)), drop, explicit);
    const target = drop.target;
    if (drop.position === 'inside' || target?.kind === 'act' && actIds.has(target.id)) return project;
    const sections = buildSceneSections(Object.values(project.scenes), project.acts);
    const index = target ? sceneSectionIndex(sections, target) : -1;
    if (target && index < 0) return project;
    const destination = sections[index];
    if (destination?.act && actIds.has(destination.act.id)) return project;
    if (target?.kind === 'scene' && !destination.act && explicit.has(target.id)) return project;
    const moving: SceneSection[] = [], remaining: SceneSection[] = [];
    let insertion = -1;
    sections.forEach((section, i) => {
        if (section.act && actIds.has(section.act.id)) { moving.push(section); return; }
        if (!section.act) {
            const selected = section.scenes.filter(s => explicit.has(s.id));
            if (selected.length) moving.push({ act: undefined, scenes: selected });
            const rest = section.scenes.filter(s => !explicit.has(s.id));
            if (i === index && target?.kind === 'scene') {
                const at = rest.findIndex(s => s.id === target.id) + (drop.position === 'before' ? 0 : 1);
                if (at) remaining.push({ act: undefined, scenes: rest.slice(0, at) });
                insertion = remaining.length;
                if (at < rest.length) remaining.push({ act: undefined, scenes: rest.slice(at) });
                return;
            }
            if (rest.length) remaining.push({ act: undefined, scenes: rest });
        } else {
            if (i === index && drop.position === 'before') insertion = remaining.length;
            remaining.push(section);
            if (i === index && drop.position === 'after') insertion = remaining.length;
        }
    });
    remaining.splice(insertion < 0 ? remaining.length : insertion, 0, ...moving);
    return commitSceneSections(project, remaining);
}
