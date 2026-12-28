import { VNProject } from '../types/project';
import {sameProjectValue} from './projectHistory';

export type DiffStatus = 'new' | 'changed' | 'identical' | 'yoursOnly';

export type EntityKind =
    | 'scene' | 'character' | 'imageAsset' | 'audioAsset' | 'videoAsset'
    | 'screen' | 'variable' | 'commonEvent' | 'generic';

export interface DiffEntry {
    id: string;
    name: string;
    status: DiffStatus;
    theirs?: any;
    yours?: any;
}

export interface DiffCategory {
    key: string;
    label: string;
    kind: EntityKind;
    entries: DiffEntry[];
    counts: { new: number; changed: number; identical: number; yoursOnly: number };
}

export interface ProjectDiff {
    categories: DiffCategory[];
    totals: { new: number; changed: number; identical: number; yoursOnly: number };
}

const SAME_FILE = /^flourish-asset:\/\/[^/]+\/(assets\/[a-zA-Z0-9_-]+\/[a-f0-9]{64}\.[a-zA-Z0-9_-]+)$/;
const comparable = (value: string): string => value.replace(SAME_FILE, 'flourish-asset://*/$1');

function stableStringify(value: any): string {
    if (typeof value === 'string') return JSON.stringify(comparable(value));
    if (value === null || typeof value !== 'object') return JSON.stringify(value);
    if (Array.isArray(value)) return '[' + value.map(stableStringify).join(',') + ']';
    const keys = Object.keys(value).sort();
    return '{' + keys.map(k => JSON.stringify(k) + ':' + stableStringify(value[k])).join(',') + '}';
}

function entityName(entity: any, id: string): string {
    if (entity && typeof entity === 'object') {
        for (const f of ['name', 'title', 'label']) {
            if (typeof entity[f] === 'string' && entity[f].trim()) return entity[f];
        }
    }
    return id;
}

export type CatDef = { key: string; label: string; kind: EntityKind; get: (p: VNProject) => Record<string, any> | undefined };

export const IMPORT_SETTING_FIELDS = ['runtimeRules','runtimeLifecycle','persistentLoadPolicy','playerSaveThumbnail','ui','localization','dayNightCycle','dayNight','buildOptions','gameResolution','startSceneId','autoArrangeCharacters','glossary','artPalettes','storyBible','flowMap','variableFolders'] as const;
export const CATEGORIES: CatDef[] = [
    { key: 'scenes', label: 'Scenes', kind: 'scene', get: p => p.scenes },
    { key: 'characters', label: 'Characters', kind: 'character', get: p => p.characters },
    { key: 'backgrounds', label: 'Backgrounds', kind: 'imageAsset', get: p => p.backgrounds },
    { key: 'images', label: 'Images', kind: 'imageAsset', get: p => p.images },
    { key: 'audio', label: 'Audio', kind: 'audioAsset', get: p => p.audio },
    { key: 'videos', label: 'Videos', kind: 'videoAsset', get: p => p.videos },
    { key: 'uiScreens', label: 'UI Screens', kind: 'screen', get: p => p.uiScreens },
    { key: 'variables', label: 'Variables', kind: 'variable', get: p => p.variables },
    { key: 'commonEvents', label: 'Common Events', kind: 'commonEvent', get: p => p.commonEvents },
    { key: 'items', label: 'Items', kind: 'generic', get: p => p.items },
    { key: 'itemCollections', label: 'Item Collections', kind: 'generic', get: p => p.itemCollections },
    { key: 'stats', label: 'Stats', kind: 'generic', get: p => p.stats },
    { key: 'textboxThemes', label: 'Character Textboxes', kind: 'generic', get: p => p.textboxThemes },
    { key: 'fonts', label: 'Fonts', kind: 'generic', get: p => p.fonts },
    { key: 'cgGallery', label: 'CG Gallery', kind: 'generic', get: p => p.cgGallery?.entries },
    { key: 'musicGallery', label: 'Music Gallery', kind: 'generic', get: p => p.musicGallery?.entries },
    ...(['acts','maps','miniGames','scripts','customTransitions'] as const).map(key=>({key,label:({acts:'Acts',maps:'Maps',miniGames:'Mini games',scripts:'Scripts',customTransitions:'Custom transitions'})[key],kind:'generic' as const,get:(p:VNProject)=>(p as any)[key]})),
    {key:'chapters',label:'Chapters',kind:'generic',get:p=>p.chapters?.entries},
    {key:'projectSettings',label:'Project configuration (replace selected sections)',kind:'generic',get:p=>Object.fromEntries(IMPORT_SETTING_FIELDS.filter(k=>(p as any)[k]!==undefined).map(k=>[k,(p as any)[k]]))},
    {key:'catalogSettings',label:'Gallery and chapter configuration (entries stay separate)',kind:'generic',get:p=>Object.fromEntries(['cgGallery','musicGallery','chapters'].filter(k=>(p as any)[k]).map(k=>[k,Object.fromEntries(Object.entries((p as any)[k]).filter(([field])=>field!=='entries'))]))},
];

function diffCategory(def: CatDef, yours: VNProject, theirs: VNProject): DiffCategory {
    const yourRec = def.get(yours) || {};
    const theirRec = def.get(theirs) || {};
    const ids = new Set<string>([...Object.keys(yourRec), ...Object.keys(theirRec)]);
    const entries: DiffEntry[] = [];
    const counts = { new: 0, changed: 0, identical: 0, yoursOnly: 0 };

    for (const id of ids) {
        const y = yourRec[id];
        const t = theirRec[id];
        let status: DiffStatus;
        if (y === undefined && t !== undefined) status = 'new';
        else if (y !== undefined && t === undefined) status = 'yoursOnly';
        else status = stableStringify(y) === stableStringify(t) ? 'identical' : 'changed';
        counts[status]++;
        entries.push({ id, name: entityName(t ?? y, id), status, theirs: t, yours: y });
    }

    const order: Record<DiffStatus, number> = { changed: 0, new: 1, yoursOnly: 2, identical: 3 };
    entries.sort((a, b) => order[a.status] - order[b.status] || a.name.localeCompare(b.name));

    return { key: def.key, label: def.label, kind: def.kind, entries, counts };
}

export function diffProjects(yours: VNProject, theirs: VNProject): ProjectDiff {
    const categories = CATEGORIES.map(def => diffCategory(def, yours, theirs))
        .filter(c => c.entries.length > 0);

    const totals = { new: 0, changed: 0, identical: 0, yoursOnly: 0 };
    for (const c of categories) {
        totals.new += c.counts.new;
        totals.changed += c.counts.changed;
        totals.identical += c.counts.identical;
        totals.yoursOnly += c.counts.yoursOnly;
    }
    return { categories, totals };
}

export function sharesAncestry(diff: ProjectDiff): boolean {
    return diff.categories.filter(c=>!['projectSettings','catalogSettings'].includes(c.key)).some(c=>c.counts.changed+c.counts.identical>0);
}
export interface ChangedEntityField {path:(string|number)[];yours:unknown;theirs:unknown;yoursPresent:boolean;theirsPresent:boolean;}
export function changedEntityFields(yours:unknown,theirs:unknown):ChangedEntityField[]{
    const fields:ChangedEntityField[]=[];
    const walk=(a:any,b:any,path:(string|number)[],ap=true,bp=true)=>{
        if(ap===bp&&(sameProjectValue(a,b)||typeof a==='string'&&typeof b==='string'&&comparable(a)===comparable(b)))return;
        const ao=a!==null&&typeof a==='object',bo=b!==null&&typeof b==='object';
        if(ao||bo){
            if((ap&&bp&&(!ao||!bo||Array.isArray(a)!==Array.isArray(b))))fields.push({path,yours:ao?(Array.isArray(a)?'List':'Object'):a,theirs:bo?(Array.isArray(b)?'List':'Object'):b,yoursPresent:ap,theirsPresent:bp});
            const keys=new Set([...(ao?Object.keys(a):[]),...(bo?Object.keys(b):[])]);
            for(const key of keys)walk(ao?a[key]:undefined,bo?b[key]:undefined,[...path,Array.isArray(ao?a:b)?Number(key):key],ao&&Object.prototype.hasOwnProperty.call(a,key),bo&&Object.prototype.hasOwnProperty.call(b,key));
            if(!keys.size)fields.push({path,yours:a,theirs:b,yoursPresent:ap,theirsPresent:bp});
        }else fields.push({path,yours:a,theirs:b,yoursPresent:ap,theirsPresent:bp});
    };walk(yours,theirs,[]);return fields;
}
