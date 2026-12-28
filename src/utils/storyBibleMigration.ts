import { VNProject, VNStoryBibleSection, VNStoryBibleSubsection } from '../types/project';

const PLUGIN_ID = 'com.flourish.story-bible';

const newId = () => `sb-${Math.random().toString(36).slice(2, 9)}`;

export function migrateStoryBiblePluginStorage(project: VNProject): VNProject {
    if (!project || project.storyBible) return project;
    const bible = project.pluginStorage?.[PLUGIN_ID]?.['bible'];
    if (!bible || !Array.isArray(bible.sections)) return project;

    const toSubsection = (raw: any): VNStoryBibleSubsection => ({
        id: typeof raw?.id === 'string' && raw.id ? raw.id : newId(),
        name: typeof raw?.name === 'string' ? raw.name : '',
        content: typeof raw?.content === 'string' ? raw.content : '',
    });
    const sections: VNStoryBibleSection[] = bible.sections
        .filter((s: any) => s && typeof s === 'object')
        .map((s: any): VNStoryBibleSection => ({
            id: typeof s.id === 'string' && s.id ? s.id : newId(),
            name: typeof s.name === 'string' ? s.name : '',
            content: typeof s.content === 'string' ? s.content : '',
            subsections: Array.isArray(s.subsections) ? s.subsections.filter((x: any) => x && typeof x === 'object').map(toSubsection) : [],
        }));

    return { ...project, storyBible: { sections } };
}
