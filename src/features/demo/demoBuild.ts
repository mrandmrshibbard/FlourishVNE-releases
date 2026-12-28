import type { VNID } from '../../types';
import type { VNProject } from '../../types/project';
import type { VNScene } from '../scene/types';
import { CommandType } from '../scene/types';
import { UIActionType } from '../../types/shared';
import { UIElementType, type VNUIElement, type VNUIScreen, type VNFontSettings } from '../ui/types';
import { makePanel } from '../themes/starterScreens';
import { styleKindFor, styleUpdatesForElement } from '../themes/styles';

export interface DemoBuildSettings {
    endSceneId?: VNID;
    included?: VNID[];
    endScreenId?: VNID;
    title?: string;
    message?: string;
    storeUrl?: string;
    fullGameLabel?: string;
    backLabel?: string;
}

export const DEMO_DEFAULTS = {
    title: 'Thanks for playing the demo!',
    message: 'The full game continues the story.',
    fullGameLabel: 'Get the full game',
    backLabel: 'Back to title',
};

function mentions(value: unknown, project: VNProject, out: { scenes: Set<string>; events: Set<string>; screens: Set<string> }, depth = 0) {
    if (depth > 40 || value == null) return;
    if (typeof value === 'string') {
        if (project.scenes[value]) out.scenes.add(value);
        else if (project.commonEvents?.[value]) out.events.add(value);
        else if (project.uiScreens?.[value]) out.screens.add(value);
        return;
    }
    if (Array.isArray(value)) { for (const v of value) mentions(v, project, out, depth + 1); return; }
    if (typeof value === 'object') for (const v of Object.values(value as Record<string, unknown>)) mentions(v, project, out, depth + 1);
}

export function demoScenes(project: VNProject, endSceneId: VNID | undefined): VNID[] {
    const order = Object.keys(project.scenes);
    const start = project.startSceneId && project.scenes[project.startSceneId] ? project.startSceneId : order[0];
    if (!start || start === endSceneId) return [];
    const seen = new Set<VNID>(), queue: VNID[] = [start];
    const walkedEvents = new Set<string>(), walkedScreens = new Set<string>();
    while (queue.length) {
        const id = queue.shift()!;
        if (id === endSceneId || seen.has(id) || !project.scenes[id]) continue;
        seen.add(id);
        const scene = project.scenes[id];
        const found = { scenes: new Set<string>(), events: new Set<string>(), screens: new Set<string>() };
        mentions(scene, project, found);
        for (let grew = true; grew;) {
            grew = false;
            for (const e of found.events) if (!walkedEvents.has(e)) { walkedEvents.add(e); mentions(project.commonEvents![e], project, found); grew = true; }
            for (const s of found.screens) if (!walkedScreens.has(s)) { walkedScreens.add(s); mentions(project.uiScreens[s], project, found); grew = true; }
        }
        const next = order[order.indexOf(id) + 1];
        if (next) found.scenes.add(next);
        for (const s of found.scenes) if (!seen.has(s)) queue.push(s);
    }
    return order.filter(id => seen.has(id));
}

export function includedDemoScenes(project: VNProject, settings: DemoBuildSettings): VNID[] {
    const order = Object.keys(project.scenes);
    const picked = settings.included ? new Set(settings.included) : new Set(demoScenes(project, settings.endSceneId));
    return order.filter(id => picked.has(id) && id !== settings.endSceneId);
}

const DEMO_END_SCREEN_ID = 'demo-end-screen' as VNID;
let n = 0;
const elId = () => `demo-el-${(n++).toString(36)}${Math.random().toString(36).slice(2, 7)}` as VNID;

function readyMadeEndScreen(project: VNProject, settings: DemoBuildSettings): VNUIScreen {
    const like = (project.ui.settingsScreenId && project.uiScreens[project.ui.settingsScreenId]) || (project.ui.titleScreenId && project.uiScreens[project.ui.titleScreenId]) || undefined;
    const font = (size: number, weight: 'normal' | 'bold' = 'normal'): VNFontSettings => ({ family: 'Poppins, sans-serif', size, color: '#f0e6ff', weight, italic: false });
    const styled = (el: VNUIElement) => {
        const kind = styleKindFor(el);
        const values = kind ? project.uiStyles?.[kind] : undefined;
        return kind && values ? { ...el, ...styleUpdatesForElement({ ...el, styleRef: kind } as VNUIElement, kind, values), styleRef: kind } as VNUIElement : el;
    };
    const text = (value: string, y: number, size: number, weight: 'normal' | 'bold', height: number): VNUIElement => styled({
        id: elId(), name: 'Demo ' + (weight === 'bold' ? 'title' : 'message'), type: UIElementType.Text, text: value, x: 50, y, width: 64, height,
        anchorX: 0.5, anchorY: 0.5, font: font(size, weight), textAlign: 'center', verticalAlign: 'middle',
    } as VNUIElement);
    const button = (label: string, x: number, action: any): VNUIElement => styled({
        id: elId(), name: 'Demo button: ' + label, type: UIElementType.Button, text: label, x, y: 68, width: 26, height: 9, anchorX: 0.5, anchorY: 0.5,
        font: font(26), action, image: null, hoverImage: null, clickSoundId: null, hoverSoundId: null,
    } as VNUIElement);
    const link = settings.storeUrl?.trim();
    const elements: VNUIElement[] = [
        makePanel(50, 50, 76, 56, 'Demo panel'),
        text(settings.title?.trim() || DEMO_DEFAULTS.title, 36, 46, 'bold', 12),
        text(settings.message?.trim() || DEMO_DEFAULTS.message, 50, 26, 'normal', 10),
        ...(link ? [button(settings.fullGameLabel?.trim() || DEMO_DEFAULTS.fullGameLabel, 35, { type: UIActionType.OpenURL, url: link })] : []),
        button(settings.backLabel?.trim() || DEMO_DEFAULTS.backLabel, link ? 65 : 50, { type: UIActionType.QuitToTitle }),
    ];
    return {
        id: DEMO_END_SCREEN_ID, name: 'End of demo',
        background: like?.background ? structuredClone(like.background) : { type: 'color', value: '#1a102c' },
        music: { audioId: null, policy: 'continue' }, ambientNoise: { audioId: null, policy: 'continue' },
        elements: Object.fromEntries(elements.map(e => [e.id, e])),
    } as VNUIScreen;
}

export const demoEndScene = (project: VNProject, settings: DemoBuildSettings): VNScene | undefined =>
    settings.endSceneId ? project.scenes[settings.endSceneId] : undefined;

export function makeDemoProject(project: VNProject, settings: DemoBuildSettings): VNProject {
    if (!demoEndScene(project, settings)) throw new Error('Choose the scene where the demo ends.');
    const keep = new Set(includedDemoScenes(project, settings));
    const endScreenId = settings.endScreenId && project.uiScreens[settings.endScreenId] ? settings.endScreenId : DEMO_END_SCREEN_ID;
    const uiScreens = endScreenId === DEMO_END_SCREEN_ID ? { ...project.uiScreens, [DEMO_END_SCREEN_ID]: readyMadeEndScreen(project, settings) } : project.uiScreens;
    const scenes: Record<VNID, VNScene> = {};
    for (const [id, scene] of Object.entries(project.scenes)) {
        scenes[id] = keep.has(id) ? scene : {
            id, name: 'End of demo',
            commands: [{ id: `demo-end-${id}`, type: CommandType.ShowScreen, screenId: endScreenId } as any],
        } as VNScene;
    }
    return { ...project, scenes, uiScreens };
}
