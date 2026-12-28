import type { VNProject } from '../types/project';
import { NEW_PROJECT_BEHAVIOR } from './newProjectDefaults';

export function migrateBehaviorUpdates(project: VNProject): VNProject {
    const p: any = project;
    if (Object.entries(NEW_PROJECT_BEHAVIOR).every(([k, v]) => p[k] === v)) return project;
    let next: any = { ...p };

    if (p.renderingRules !== 'authored-v1') {
        const clearZeros = (obj: any, keys: string[]) => {
            if (!obj || typeof obj !== 'object' || !keys.some(k => obj[k] === 0)) return obj;
            const copy = { ...obj }; for (const k of keys) if (copy[k] === 0) delete copy[k]; return copy;
        };
        const BUTTON = ['width', 'height', 'anchorX', 'anchorY', 'fontSize', 'borderRadius', 'duration'];
        const ITEM = ['width', 'height', 'duration'];
        const command = (c: any) => c?.type === 'ShowButton' ? clearZeros(c, BUTTON) : c?.type === 'ShowItem' ? clearZeros(c, ITEM) : c?.type === 'HideButton' ? clearZeros(c, ['duration']) : c;
        const commands = (list: any[] | undefined) => { if (!Array.isArray(list)) return list; const out = list.map(command); return out.some((c, i) => c !== list[i]) ? out : list; };
        const records = (map: any, field: string, fix: (v: any) => any) => {
            if (!map || typeof map !== 'object') return map; let changed = false; const out: any = {};
            for (const [id, rec] of Object.entries<any>(map)) { const fixed = rec && typeof rec === 'object' ? { ...rec, [field]: fix(rec[field]) } : rec; out[id] = rec && fixed[field] !== rec[field] ? fixed : rec; if (out[id] !== rec) changed = true; }
            return changed ? out : map;
        };
        next.scenes = records(next.scenes, 'commands', commands);
        next.commonEvents = records(next.commonEvents, 'commands', commands);
        next.uiScreens = records(next.uiScreens, 'elements', (elements: any) => {
            if (!elements || typeof elements !== 'object') return elements; let changed = false; const out: any = {};
            for (const [id, el] of Object.entries<any>(elements)) {
                let fixed = el;
                if (el?.transitionIn && el.transitionIn !== 'none') fixed = clearZeros(fixed, ['transitionDuration']);
                if (el?.type === 'CGGallery') fixed = clearZeros(fixed, ['gap', 'thumbnailBorderRadius']);
                out[id] = fixed; if (fixed !== el) changed = true;
            }
            return changed ? out : elements;
        });
        if (next.cgGallery) next.cgGallery = clearZeros(next.cgGallery, ['gap', 'thumbnailBorderRadius']);
    }

    if (p.settingsRules !== 'checked-v1') {
        const entries = next.cgGallery?.entries;
        if (entries && typeof entries === 'object' && Object.values<any>(entries).some(e => e?.unlockable && !e.unlockVariableId)) {
            next.cgGallery = { ...next.cgGallery, entries: Object.fromEntries(Object.entries<any>(entries).map(([id, e]) => [id, e?.unlockable && !e.unlockVariableId ? { ...e, unlockable: false } : e])) };
        }
        const galleryColumns = next.cgGallery?.columns;
        if (galleryColumns && galleryColumns !== 4 && next.uiScreens) {
            next.uiScreens = Object.fromEntries(Object.entries<any>(next.uiScreens).map(([id, screen]) => {
                const els = screen?.elements; if (!els || !Object.values<any>(els).some(el => el?.type === 'CGGallery' && !el.columns)) return [id, screen];
                return [id, { ...screen, elements: Object.fromEntries(Object.entries<any>(els).map(([eid, el]) => [eid, el?.type === 'CGGallery' && !el.columns ? { ...el, columns: 4 } : el])) }];
            }));
        }
    }

    return { ...next, ...NEW_PROJECT_BEHAVIOR };
}
