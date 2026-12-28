import {unusedSystemVariableName} from './systemNames';
import {rootReducer} from '../../state/rootReducer';
import { VNID } from '../../types';
import { VNProject } from '../../types/project';
import { UIActionType, VNCondition, VNUIAction } from '../../types/shared';
import { UIElementType, UITextElement, UIButtonElement, UITextInputElement, UICharacterPreviewElement, UICustomizerElement, UICustomizerCategory } from '../ui/types';
import { createUIElement } from '../../utils/uiElementFactory';
import { DetectedOutfitRule, detectOutfitRules, rulesToOptionMeta } from './outfitRules';
import { findOrCreateOutfitVar } from './outfitVars';
import { storyLook, suggestedDressUpLayers } from './dressUpParts';
import { releaseLayerActions } from './dressUpLinks';

const gid = (p: string) => `${p}-${Math.random().toString(36).substring(2, 9)}`;

function findOrCreatePlayerVar(
    project: VNProject,
    dispatch: Dispatch,
    pointer: 'playerCharacterVarId' | 'playerCharacterNameVarId',
    name: string,
    defaultValue: string,
): VNID {
    const pointed = project.ui?.[pointer];
    if (pointed && project.variables?.[pointed]?.type==='string') return pointed;
    const existing = (Object.values(project.variables || {}) as any[])
        .find(v => v.type === 'string' && v.name === name);
    if (existing) return existing.id;
    const id = gid('var');
    dispatch({ type: 'ADD_VARIABLE', payload: { id, name:unusedSystemVariableName(project,name), type: 'string', defaultValue, scope: 'global' } });
    return id;
}

export interface DressUpPartChoice { layerId: VNID; label?: string; pickerStyle?: UICustomizerCategory['pickerStyle'] }

export interface CharacterCreatorConfig {
    screenName: string;
    offeredCharacterIds: VNID[];
    customize: boolean;
    parts?: Record<VNID, DressUpPartChoice[]>;
    includeName: boolean;
    namePrompt?: string;
    namePlaceholder?: string;
    hideNonFitting?: boolean;
    screenMode?: 'shared' | 'perCharacter';
}

type Dispatch = (action: any) => void;

function buildCategories(project: VNProject, dispatch: Dispatch, characterId: VNID, parts: DressUpPartChoice[]): UICustomizerCategory[] {
    const ch = project.characters[characterId];
    return parts.filter((p, i) => ch.layers[p.layerId] && parts.findIndex(o => o.layerId === p.layerId) === i).map(({ layerId, label, pickerStyle }): UICustomizerCategory => {
        const layer = ch.layers[layerId];
        return { layerId, label: label || layer.name, variableId: findOrCreateOutfitVar(project, dispatch, ch.name, layer, 'global'), pickerStyle: pickerStyle || 'arrows' };
    });
}

function releaseLeftOut(project: () => VNProject, dispatch: Dispatch, characterId: VNID, kept: DressUpPartChoice[]) {
    for (const layerId of Object.keys(project().characters[characterId]?.layers ?? {}))
        if (!kept.some(p => p.layerId === layerId)) releaseLayerActions(project(), characterId, layerId).forEach(dispatch);
}

export function applyCharacterCreator(config: CharacterCreatorConfig, project: VNProject, dispatch: Dispatch): { screenId: VNID } {
    const forward=dispatch;dispatch=action=>{project=rootReducer(project,action);forward(action);};
    const offered = [...new Set(config.offeredCharacterIds)].filter(id => project.characters[id]);
    if(!offered.length)throw Error('Choose at least one character before creating this screen.');
    const multi = offered.length > 1;

    const playerCharVarId = findOrCreatePlayerVar(project, dispatch, 'playerCharacterVarId', 'Player Character', offered[0] || '');
    dispatch({ type: 'UPDATE_UI_CONFIG', payload: { key: 'playerCharacterVarId', value: playerCharVarId } });

    let playerNameVarId: VNID | undefined;
    if (config.includeName) {
        playerNameVarId = findOrCreatePlayerVar(project, dispatch, 'playerCharacterNameVarId', 'Player Name', '');
        dispatch({ type: 'UPDATE_UI_CONFIG', payload: { key: 'playerCharacterNameVarId', value: playerNameVarId } });
    }

    const screenId = gid('screen');
    dispatch({ type: 'UPDATE_UI_CONFIG', payload: { key: 'characterCreatorScreenId', value: screenId } });
    dispatch({ type: 'ADD_UI_SCREEN', payload: { id: screenId, name: config.screenName } });
    dispatch({ type: 'UPDATE_UI_SCREEN', payload: { screenId, updates: {
        category: 'system', showDialogue: false, pauseSceneWhileOpen: true, resetElementVisibilityOnOpen: true,
        onCloseBehavior: 'advance',
        background: { type: 'color', value: '#1a102c' },
    } } });

    const elements: any[] = [];

    const partsOf = Object.fromEntries(offered.map(id => [id, !config.customize ? []
        : config.parts?.[id] ?? suggestedDressUpLayers(project.characters[id]).map(layer => ({ layerId: layer.id }))])) as Record<VNID, DressUpPartChoice[]>;
    const customize = offered.some(id => partsOf[id].length > 0);
    const perCharacter = config.screenMode === 'perCharacter' && multi && customize;
    const creatorScreenIds: Record<VNID, VNID> = {};
    if (perCharacter) offered.forEach(charId => { creatorScreenIds[charId] = gid('screen'); });

    const title = createUIElement(UIElementType.Text, project) as UITextElement;
    title.name = 'Title'; title.text = 'Create Your Character';
    title.x = 8; title.y = 4; title.width = 84; title.height = 8; title.textAlign = 'center'; (title as any).layer = 5;
    elements.push(title);

    if (offered.length > 0) {
        const n = Math.min(8,offered.length);
        const pageVar=offered.length>8?gid('var'):undefined;
        if(pageVar){dispatch({type:'ADD_VARIABLE',payload:{id:pageVar,name:unusedSystemVariableName(project,config.screenName+' character page'),type:'number',defaultValue:0}});dispatch({type:'UPDATE_VARIABLE',payload:{variableId:pageVar,updates:{min:0,max:Math.ceil(offered.length/8)-1}}});}
        const gap = 2;
        const totalW = 84;
        const btnW = Math.max(6, Math.min(24, totalW / n - gap));
        const rowW = btnW * n + gap * (n - 1);
        const startX = 50 - rowW / 2;
        offered.forEach((charId, i) => {
            const ch = project.characters[charId];
            const b = createUIElement(UIElementType.Button, project) as UIButtonElement;
            b.name = `Pick: ${ch.name}`; b.text = ch.name;
            b.x = startX + (i%8) * (btnW + gap); b.y = 14; b.width = btnW; b.height = 7; (b as any).layer = 6;
            const act: VNUIAction = { type: UIActionType.SetVariable, variableId: playerCharVarId, operator: 'set', value: charId } as any;
            const acts: VNUIAction[] = perCharacter
                ? [act, { type: UIActionType.GoToScreen, targetScreenId: creatorScreenIds[charId] } as any]
                : [act];
            if(pageVar)b.conditions=[{variableId:pageVar,operator:'==',value:Math.floor(i/8)}];
            b.action = {type:UIActionType.None}; b.actions = acts;
            elements.push(b);
        });
        if(pageVar)for(const direction of [-1,1]){const nav=createUIElement(UIElementType.Button,project) as UIButtonElement;Object.assign(nav,{name:direction<0?'Previous characters':'Next characters',text:direction<0?'Previous':'Next',x:direction<0?1:93,y:14,width:6,height:7,action:{type:UIActionType.None},actions:[{type:UIActionType.SetVariable,variableId:pageVar,operator:'add',value:direction}],disabledConditions:[{variableId:pageVar,operator:direction<0?'==':'>=',value:direction<0?0:Math.ceil(offered.length/8)-1}]});elements.push(nav);}
    }

    const buildCustomizer = (charId: VNID, topY: number): UICustomizerElement => {
        const ch = project.characters[charId];
        const cz = createUIElement(UIElementType.Customizer, project) as UICustomizerElement;
        cz.name = `Customize: ${ch.name}`;
        cz.characterId = charId;
        cz.x = 0; cz.y = 0; cz.width = 100; cz.height = 100;
        cz.layout = 'free';
        cz.previewRect = { x: 6, y: topY, width: 34, height: 60 };
        cz.pickersRect = { x: 44, y: topY, width: 50, height: 56 };
        cz.hidePickersPanel = false;
        (cz as any).layer = 3;
        Object.assign(cz, storyLook(ch));
        const cats = buildCategories(project, dispatch, charId, partsOf[charId]);
        cz.categories = cats;
        if (config.hideNonFitting !== false) {
            const layerVarMap: Record<VNID, VNID> = {};
            cats.forEach(c => { layerVarMap[c.layerId] = c.variableId; });
            const optionMeta = rulesToOptionMeta(detectOutfitRules(ch), layerVarMap);
            if (Object.keys(optionMeta).length > 0) cz.optionMeta = optionMeta;
        }
        return cz;
    };

    const buildPreview = (): UICharacterPreviewElement => {
        const preview = createUIElement(UIElementType.CharacterPreview, project) as UICharacterPreviewElement;
        preview.name = 'Chosen Character'; preview.characterSource = 'player';
        preview.x = 35; preview.y = 24; preview.width = 30; preview.height = 60; (preview as any).layer = 3;
        return preview;
    };

    if (customize && !perCharacter) {
        offered.forEach(charId => {
            const cz = partsOf[charId].length ? buildCustomizer(charId, 24) : buildPreview();
            if (multi) {
                const cond: VNCondition = { variableId: playerCharVarId, operator: '==', value: charId };
                (cz as any).conditions = [cond];
            }
            elements.push(cz);
        });
    } else {
        elements.push(buildPreview());
    }

    if (config.includeName && playerNameVarId && !perCharacter) {
        const label = createUIElement(UIElementType.Text, project) as UITextElement;
        label.name = 'Name Prompt'; label.text = config.namePrompt || 'Your name:';
        label.x = 30; label.y = 82; label.width = 40; label.height = 4; label.textAlign = 'center'; (label as any).layer = 6;
        elements.push(label);
        const input = createUIElement(UIElementType.TextInput, project) as UITextInputElement;
        input.name = 'Name Input'; input.variableId = playerNameVarId;
        input.placeholder = config.namePlaceholder || 'Type a name…';
        input.x = 32; input.y = 86; input.width = 36; input.height = 6; (input as any).layer = 6;
        elements.push(input);
    }

    if (!perCharacter) {
        const start = createUIElement(UIElementType.Button, project) as UIButtonElement;
        start.disabledConditions = [{variableId:playerCharVarId,operator:'!=',value:offered[0]}];
        if(multi) start.disabledConditions = offered.map((id,i)=>({variableId:playerCharVarId,operator:'!=',value:id,...(i?{connector:'and' as const}:{})}));
        start.name = 'Start'; start.text = 'Start ▶';
        start.x = 40; start.y = 93; start.width = 20; start.height = 6; (start as any).layer = 7;
        const startAct: VNUIAction = { type: UIActionType.ToggleScreen, targetScreenId: screenId } as any;
        start.action = {type:UIActionType.None}; start.actions = [startAct];
        elements.push(start);
    }

    elements.forEach(element => {element.anchorX=0;element.anchorY=0;dispatch({ type: 'ADD_UI_ELEMENT', payload: { screenId, element } });});

    if (perCharacter) {
        offered.forEach(charId => {
            const ch = project.characters[charId];
            const csId = creatorScreenIds[charId];
            dispatch({ type: 'ADD_UI_SCREEN', payload: { id: csId, name: `${config.screenName}: ${ch.name}` } });
            dispatch({ type: 'UPDATE_UI_SCREEN', payload: { screenId: csId, updates: {
                category: 'system', showDialogue: false, pauseSceneWhileOpen: true, resetElementVisibilityOnOpen: true,
                onCloseBehavior: 'resume',
                background: { type: 'color', value: '#1a102c' },
            } } });

            const csElements: any[] = [];
            const csTitle = createUIElement(UIElementType.Text, project) as UITextElement;
            csTitle.name = 'Title'; csTitle.text = ch.name;
            csTitle.x = 8; csTitle.y = 4; csTitle.width = 84; csTitle.height = 8; csTitle.textAlign = 'center'; (csTitle as any).layer = 5;
            csElements.push(csTitle);

            csElements.push(partsOf[charId].length ? buildCustomizer(charId, 16) : buildPreview());

            if (config.includeName && playerNameVarId) {
                const label = createUIElement(UIElementType.Text, project) as UITextElement;
                label.name = 'Name Prompt'; label.text = config.namePrompt || 'Your name:';
                label.x = 30; label.y = 80; label.width = 40; label.height = 4; label.textAlign = 'center'; (label as any).layer = 6;
                csElements.push(label);
                const input = createUIElement(UIElementType.TextInput, project) as UITextInputElement;
                input.name = 'Name Input'; input.variableId = playerNameVarId;
                input.placeholder = config.namePlaceholder || 'Type a name…';
                input.x = 32; input.y = 84; input.width = 36; input.height = 6; (input as any).layer = 6;
                csElements.push(input);
            }

            const done = createUIElement(UIElementType.Button, project) as UIButtonElement;
            done.name = 'Done'; done.text = 'Start ▶';
            done.x = 40; done.y = 92; done.width = 20; done.height = 6; (done as any).layer = 7;
            const doneActs: VNUIAction[] = [
                { type: UIActionType.ToggleScreen, targetScreenId: csId } as any,
                { type: UIActionType.CloseScreen, targetScreenId: screenId } as any,
            ];
            done.action = {type:UIActionType.None}; done.actions = doneActs;
            csElements.push(done);

            csElements.forEach(element => {element.anchorX=0;element.anchorY=0;dispatch({ type: 'ADD_UI_ELEMENT', payload: { screenId: csId, element } });});
        });
    }

    if (config.customize) offered.forEach(id => releaseLeftOut(() => project, dispatch, id, partsOf[id]));
    return { screenId };
}


export interface DressUpConfig {
    characterId: VNID;
    screenName?: string;
    target: { kind: 'new-screen' } | { kind: 'existing-screen'; screenId: VNID };
    layers: DressUpPartChoice[];
    acceptedRules: DetectedOutfitRule[];
}

export function applyDressUp(config: DressUpConfig, project: VNProject, dispatch: Dispatch): { screenId: VNID; elementId: VNID } {
    const forward=dispatch;dispatch=action=>{project=rootReducer(project,action);forward(action);};
    const ch = project.characters[config.characterId];
    if (!ch) return { screenId: '', elementId: '' };

    const cats = buildCategories(project, dispatch, config.characterId, config.layers);
    const layerVarMap: Record<VNID, VNID> = Object.fromEntries(cats.map(c => [c.layerId, c.variableId]));

    const cz = createUIElement(UIElementType.Customizer, project) as UICustomizerElement;
    cz.name = `${ch.name} Dress-Up`;
    cz.characterId = config.characterId;
    Object.assign(cz, storyLook(ch));
    cz.categories = cats;
    const optionMeta = rulesToOptionMeta(config.acceptedRules, layerVarMap);
    if (Object.keys(optionMeta).length > 0) cz.optionMeta = optionMeta;

    if (config.target.kind === 'existing-screen') {
        dispatch({ type: 'ADD_UI_ELEMENT', payload: { screenId: config.target.screenId, element: cz } });
        releaseLeftOut(() => project, dispatch, config.characterId, config.layers);
        return { screenId: config.target.screenId, elementId: cz.id };
    }

    const screenId = gid('screen');
    dispatch({ type: 'ADD_UI_SCREEN', payload: { id: screenId, name: config.screenName || `${ch.name} Dress-Up` } });
    dispatch({ type: 'UPDATE_UI_SCREEN', payload: { screenId, updates: {
        category: 'system', showDialogue: false, pauseSceneWhileOpen: true, resetElementVisibilityOnOpen: true,
        onCloseBehavior: 'advance',
        background: { type: 'color', value: '#1a102c' },
    } } });

    const title = createUIElement(UIElementType.Text, project) as UITextElement;
    title.name = 'Title'; title.text = config.screenName || `${ch.name} Dress-Up`;
    title.x = 8; title.y = 4; title.width = 84; title.height = 8; title.textAlign = 'center'; (title as any).layer = 5;

    cz.x = 0; cz.y = 0; cz.width = 100; cz.height = 100;
    cz.layout = 'free';
    cz.previewRect = { x: 6, y: 18, width: 34, height: 66 };
    cz.pickersRect = { x: 44, y: 18, width: 50, height: 62 };
    cz.hidePickersPanel = false;
    (cz as any).layer = 3;

    const done = createUIElement(UIElementType.Button, project) as UIButtonElement;
    done.name = 'Done'; done.text = 'Done ✓';
    done.x = 40; done.y = 91; done.width = 20; done.height = 6; (done as any).layer = 7;
    const doneAct: VNUIAction = { type: UIActionType.ToggleScreen, targetScreenId: screenId } as any;
    done.action = {type:UIActionType.None}; done.actions = [doneAct];

    [title, cz, done].forEach(element => {element.anchorX=0;element.anchorY=0;dispatch({ type: 'ADD_UI_ELEMENT', payload: { screenId, element } });});
    releaseLeftOut(() => project, dispatch, config.characterId, config.layers);
    return { screenId, elementId: cz.id };
}
