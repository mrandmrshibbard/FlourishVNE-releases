import type { VNProject } from '../types/project';
import type { ReferencePath } from './projectReferences';
import { collectTranslatableText } from '../features/localization/walkTranslatable';

export interface ProjectSearchEntry { path: ReferencePath; kind: string; text: string }
export function projectSearchEntries(project: VNProject): ProjectSearchEntry[] {
    const entries: ProjectSearchEntry[] = [];
    for (const kind of ['scenes','characters','uiScreens','variables','commonEvents','miniGames','items','stats','itemCollections','maps','images','backgrounds','audio','videos']) {
        for (const [id, value] of Object.entries((project as any)[kind] ?? {}) as [string, any][]) {
            entries.push({path:[kind,id],kind,text:[value.name,value.description].filter(Boolean).join(' ')});
            if (kind === 'scenes' || kind === 'commonEvents') (value.commands ?? []).forEach((command: any, index: number) => entries.push({path:[kind,id,'commands',index],kind,text:[value.name,command.type?.replace(/([a-z])([A-Z])/g,'$1 $2'),command.name,command.text,command.note].filter(Boolean).join(' ')}));
            if (kind === 'uiScreens') for (const element of Object.values(value.elements ?? {}) as any[]) entries.push({path:[kind,id,'elements',element.id],kind,text:[value.name,element.name,element.type,element.text].filter(Boolean).join(' ')});
        }
    }
    for (const site of collectTranslatableText(project)) entries.push({path:site.path,kind:String(site.path[0]),text:`${site.where} ${site.value}`});
    for (const [index, section] of (project.storyBible?.sections ?? []).entries()) {
        const collect=(value:any):string => typeof value==='string'?value:Array.isArray(value)?value.map(collect).join(' '):value&&typeof value==='object'?Object.entries(value).filter(([key])=>!['id','type'].includes(key)).map(([,value])=>collect(value)).join(' '):'';
        entries.push({path:['storyBible','sections',index],kind:'storyBible',text:collect(section)});
    }
    return entries;
}
export function searchProject(entries: ProjectSearchEntry[], query: string, kind = '') {
    const terms = query.toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);
    return entries.filter(entry => (!kind || entry.kind === kind) && terms.every(term => entry.text.toLocaleLowerCase().includes(term)));
}
