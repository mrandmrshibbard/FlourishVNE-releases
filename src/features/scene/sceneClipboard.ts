import type { VNProject, VNLocalization } from '../../types/project';
import type { VNScene, VNAct } from './types';
import { duplicateScenesContent, duplicateControlVisuals } from '../../utils/duplicateContent';
import { collectTranslatableText } from '../localization/walkTranslatable';
import { buildSceneSections, commitSceneSections, insertSceneRows, sceneSectionIndex } from './sceneSections';

export type SceneListTarget = { kind: 'scene'; id: string } | { kind: 'act'; id: string; sectionSceneId?: string };
export interface SceneListSelection { sceneIds: string[]; actIds: string[] }
export interface SceneClipboard { projectId: string; scenes: VNScene[]; acts: VNAct[]; translations?: VNLocalization['strings']; controlVisuals?: VNProject['controlVisuals'] }
export interface ScenePaste extends SceneClipboard { target: SceneListTarget | null }

let clipboard: SceneClipboard | null = null;
export const readSceneClipboard = (projectId: string) => clipboard?.projectId === projectId ? clipboard : null;
export const writeSceneClipboard = (value: SceneClipboard) => { clipboard = value; };

export function copySceneSelection(project: VNProject, selection: SceneListSelection): SceneClipboard {
    const sections = buildSceneSections(Object.values(project.scenes), project.acts);
    const actOrder = [...new Set(sections.flatMap(s => s.act && selection.actIds.includes(s.act.id) ? [s.act.id] : []))];
    const acts = actOrder.map(id => project.acts![id]);
    const actIds = new Set(acts.map(a => a.id)), sceneIds = new Set(selection.sceneIds);
    const scenes = Object.values(project.scenes).filter(s => sceneIds.has(s.id) || !!s.actId && actIds.has(s.actId));
    const translations = Object.fromEntries(collectTranslatableText({ scenes: Object.fromEntries(scenes.map(s => [s.id, s])) })
        .filter(site => project.localization?.strings?.[site.key])
        .map(site => [site.key, project.localization!.strings[site.key]]));
    const included = new Set(scenes.map(s => s.id));
    const copyActs = acts.map(act => {
        const index = sections.findIndex(s => s.act?.id === act.id);
        return sections[index].scenes.length ? act : { ...act,
            emptyBeforeSceneId: sections.slice(index + 1).flatMap(s => s.scenes).find(s => included.has(s.id))?.id ?? null };
    });
    const visuals = Object.fromEntries(Object.entries(project.controlVisuals ?? {}).filter(([,v]) => v.owner.kind === "scene" && included.has(v.owner.sceneId)));
    return structuredClone({ projectId: project.id, acts: copyActs, scenes,
        ...(Object.keys(visuals).length ? { controlVisuals: visuals } : {}),
        ...(Object.keys(translations).length ? { translations } : {}) });
}

export function prepareScenePaste(clip: SceneClipboard, target: SceneListTarget | null, copyName: (name: string) => string): ScenePaste {
    const fresh = (prefix: string) => `${prefix}-${crypto.randomUUID()}`;
    const sceneIds = new Map(clip.scenes.map(s => [s.id, fresh('scene')]));
    const actIds = new Map(clip.acts.map(a => [a.id, fresh('act')]));
    const visualCopy = duplicateControlVisuals(clip.controlVisuals, { scenes: sceneIds }, duplicateScenesContent(clip.scenes, sceneIds, () => fresh('cmd')), () => fresh('visual'));
    const scenes = visualCopy.content;
    scenes.forEach((scene, i) => {
        scene.name = copyName(clip.scenes[i].name);
        const act = clip.scenes[i].actId;
        if (act && actIds.has(act)) scene.actId = actIds.get(act);
        else delete scene.actId;
    });
    const sourceSites = collectTranslatableText({ scenes: Object.fromEntries(clip.scenes.map(s => [s.id, s])) });
    const copiedSites = collectTranslatableText({ scenes: Object.fromEntries(scenes.map(s => [s.id, s])) });
    const byPath = new Map(copiedSites.map(site => [JSON.stringify(site.path), site.key]));
    const translations: VNLocalization['strings'] = {};
    for (const site of sourceSites) {
        const key = byPath.get(JSON.stringify([site.path[0], sceneIds.get(String(site.path[1])), ...site.path.slice(2)]));
        if (key && clip.translations?.[site.key]) translations[key] = structuredClone(clip.translations[site.key]);
    }
    return { projectId: clip.projectId, target, scenes, ...(visualCopy.visuals ? { controlVisuals: visualCopy.visuals } : {}), ...(Object.keys(translations).length ? { translations } : {}),
        acts: clip.acts.map(a => ({ ...structuredClone(a), id: actIds.get(a.id)!, name: copyName(a.name),
            ...(a.emptyBeforeSceneId !== undefined ? { emptyBeforeSceneId: sceneIds.get(a.emptyBeforeSceneId || '') ?? null } : {}) })) };
}

export function applyScenePaste(project: VNProject, paste: ScenePaste): VNProject {
    if (paste.projectId !== project.id || !paste.scenes.length && !paste.acts.length) return project;
    if (paste.scenes.some(s => project.scenes[s.id]) || paste.acts.some(a => project.acts?.[a.id])) return project;
    const target = paste.target;
    let next: VNProject;
    if (!paste.acts.length) {
        next = insertSceneRows(project, paste.scenes, target ? { target, position: target.kind === 'act' ? 'inside' : 'after' } : { target: null, position: 'end' });
    } else {
        const sections = buildSceneSections(Object.values(project.scenes), project.acts);
        const index = target ? sceneSectionIndex(sections, target) : -1;
        if (target && index < 0) return project;
        let at = target ? index + 1 : sections.length;
        if (target?.kind === 'scene' && !sections[index].act) {
            const section = sections[index], split = section.scenes.findIndex(s => s.id === target.id) + 1;
            sections.splice(index, 1, { act: undefined, scenes: section.scenes.slice(0, split) }, { act: undefined, scenes: section.scenes.slice(split) });
            at = index + 1;
        }
        const copyActs = Object.fromEntries(paste.acts.map(a => [a.id, a]));
        sections.splice(at, 0, ...buildSceneSections(paste.scenes, copyActs));
        next = commitSceneSections({ ...project, acts: { ...project.acts, ...copyActs } }, sections);
    }
    if (next === project) return project;
    return { ...next,
        ...(paste.controlVisuals ? { controlVisuals: { ...project.controlVisuals, ...paste.controlVisuals } } : {}),
        ...(project.localization && paste.translations ? { localization: { ...project.localization,
            strings: { ...project.localization.strings, ...paste.translations } } } : {}),
    };
}

export function deleteSceneSelection(project: VNProject, selection: SceneListSelection): VNProject {
    const sceneIds = new Set(selection.sceneIds), actIds = new Set(selection.actIds);
    const scenes = Object.fromEntries(Object.entries(project.scenes).filter(([id]) => !sceneIds.has(id)));
    if (!Object.keys(scenes).length) return project;
    const acts = project.acts && Object.fromEntries(Object.entries(project.acts).filter(([id]) => !actIds.has(id)));
    return { ...project, scenes, ...(acts ? { acts } : {}) };
}
