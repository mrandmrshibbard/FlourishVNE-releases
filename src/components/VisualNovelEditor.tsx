import ProjectSearch from './ProjectSearch';
import { HowDoIButton } from '../features/help/HowDoIButton';
import { isPixelArt, usePixelArtPage } from '../features/pixel-art/pixelArt';
import { useWorkspaceScroll } from '../hooks/useWorkspaceScroll';
import { keyboardTab, inGameSectionForPath } from '../utils/editorNavigation';
import { isCtrlLetter, isEditorModalOpen, isEditorShortcutBlocked } from '../utils/editorShortcuts';
import { focusCommandSearch } from './CommandPalette';
import React, { Suspense, useEffect, useRef, useState } from 'react';
import {referenceReadiness,ReferenceReadinessIssue} from '../utils/referenceReadiness';
import ReferencePreviewReview from './references/ReferencePreviewReview';
import { rememberValue, recallValue } from '../hooks/useRememberedState';
import { pluginManager } from '../features/plugins/PluginManagerService';
import { useTranslation } from 'react-i18next';
import { useToast } from '../contexts/ToastContext';
import { useProject } from '../contexts/ProjectContext';
import Header from './Header';
import { seasonalEditorBackground, useSeasonTheme } from './seasonal/SeasonalDecor';
import PropertiesInspector from './PropertiesInspector';
import { VNID } from '../types';
import LivePreview from './LivePreview';
import { ShareEditorToast } from '../features/community/ShareGameCta';
import Panel from './ui/Panel';
import InspectorPanel from './InspectorPanel';
import { isManagerWindow, isMultiWindowSupported, openManagerWindow, syncEditorContext, onPanelWindowState, onEditorContextUpdate } from '../utils/windowManager';
import NavigationTabs, { NavigationTab } from './NavigationTabs';
import SceneManager from './SceneManager';
import CharacterManager from './CharacterManager';
import UIManager from './UIManager';
import ErrorBoundary from './ErrorBoundary';
import ScreenInspector from './menu-editor/ScreenInspector';
import UIElementInspector from './menu-editor/UIElementInspector';
import { HotSpotProperties, InteractiveElementProperties } from './interactive-elements/InteractiveElementInspectors';
import { isHotSpotElement, isInteractiveElement } from '../utils/interactiveElements';
import { VNUIElement } from '../features/ui/types';
import { UsageLocation } from '../utils/variableUsage';
import { assetIds } from '../utils/assetFolders';
const AssetManager = React.lazy(() => import('./AssetManager'));
const VariableManager = React.lazy(() => import('./VariableManager'));
const SettingsManager = React.lazy(() => import('./SettingsManager'));
const CommonEventsManager = React.lazy(() => import('./CommonEventsManager'));
const SystemsManager = React.lazy(() => import('./SystemsManager'));
const MiniGamesManager = React.lazy(() => import('./MiniGamesManager'));
const StoryBibleManager = React.lazy(() => import('./story-bible/StoryBibleManager'));
const TemplateGallery = React.lazy(() => import('./templates/TemplateGallery'));
const TemplateConfigComponent = React.lazy(() => import('./templates/TemplateConfig').then(m => ({ default: m.TemplateConfigComponent })));
import InfoModal from './ui/InfoModal';
import KeyboardShortcutsModal from './ui/KeyboardShortcutsModal';
import GuidedTour from './GuidedTour';
import { PhotoIcon, Cog6ToothIcon } from './icons';
import { toggleBackgroundMusic, isBgmPlaying } from '../utils/hubAudio';
import { resolveFieldUrl } from '../utils/assetStore';
import { loadFontOnce } from '../utils/styleUtils';
import { testPlayState } from '../utils/testPlayState';
import { TemplateService } from '../features/templates/TemplateService';
import { TemplateGenerator } from '../features/templates/TemplateGenerator';
import { Template, TemplateConfig as TConfig } from '../types/template';

const templateService = new TemplateService();
const templateGenerator = new TemplateGenerator();

function isEditorDebugEnabled(): boolean {
    try {
        return window.localStorage.getItem('flourish:editorDebug') === '1';
    } catch {
        return false;
    }
}

function editorDebugLog(...args: unknown[]): void {
    if (!isEditorDebugEnabled()) return;
    console.log(...args);
}


const VisualNovelEditor: React.FC<{ onExit: () => void; initialTab?: NavigationTab }> = ({ onExit, initialTab }) => {
    const { t } = useTranslation('editorTools');
    const { project, dispatch } = useProject();
    usePixelArtPage(isPixelArt(project));
    const seasonBackground = seasonalEditorBackground(useSeasonTheme());
    const [activeSceneId, setActiveSceneId] = useState<VNID>(project.startSceneId);
    const [selectedCommandIndex, setSelectedCommandIndex] = useState<number | null>(null);
    const [branchIfIndex, setBranchIfIndex] = useState<number | null>(null);
    const [activeMenuScreenId, setActiveMenuScreenId] = useState<VNID | null>(null);
    useEffect(() => {
        if (!activeMenuScreenId || project.uiScreens?.[activeMenuScreenId]) return;
        const title = (project.ui as any)?.titleScreenId;
        setActiveMenuScreenId(title && project.uiScreens?.[title] ? title : Object.keys(project.uiScreens || {})[0] ?? null);
        setSelectedUIElementIds([]);
    }, [activeMenuScreenId, project.uiScreens]);
    const [selectedUIElementIds, setSelectedUIElementIds] = useState<VNID[]>([]);
    const [activeCharacterId, setActiveCharacterId] = useState<VNID | null>(null);
    const [selectedExpressionId, setSelectedExpressionId] = useState<VNID | null>(null);
    const [selectedVariableId, setSelectedVariableId] = useState<VNID | null>(null);
    const [isPlaying, setIsPlayingState] = useState(false);
    const [previewIssues,setPreviewIssues]=useState<ReferenceReadinessIssue[]|null>(null);
    const toast = useToast();
    const acceptedErrors = useRef('');
    const noticedIssues = useRef('');
    const issueKey = (list: ReferenceReadinessIssue[]) => list.map(i => i.message + '|' + i.location).join('\n');
    useEffect(()=>{document.body.toggleAttribute('data-test-play',isPlaying);return()=>document.body.removeAttribute('data-test-play');},[isPlaying]);
    const setIsPlaying=(playing:boolean)=>{
        if(playing){
            const issues=referenceReadiness(project);
            const errorKey=issueKey(issues.filter(i=>i.severity==='error'));
            if(errorKey&&errorKey!==acceptedErrors.current){setPreviewIssues(issues);return;}
            const allKey=issueKey(issues);
            if(allKey&&allKey!==noticedIssues.current){
                noticedIssues.current=allKey;
                toast.info(t('ui:playCheck.notice',{count:issues.length}),{duration:6000,action:{label:t('ui:playCheck.show','Show'),onClick:()=>window.dispatchEvent(new CustomEvent('flourish:references'))}});
            }
        }
        setIsPlayingState(playing);
    };
    const [playStartAt, setPlayStartAt] = useState<{ sceneId: VNID; index: number } | null>(null);
    const [playStartScreenId, setPlayStartScreenId] = useState<VNID | null>(null);
    useEffect(() => { pluginManager.setTestPlayActive(isPlaying); testPlayState.set(isPlaying); }, [isPlaying]);
    const [activeTab, setActiveTab] = useState<NavigationTab>(initialTab || 'scenes');
    const [isSceneEditorCollapsed, setIsSceneEditorCollapsed] = useState(false);
    const [isTemplateGalleryOpen, setIsTemplateGalleryOpen] = useState(false);
    const [showKeyboardShortcuts, setShowKeyboardShortcuts] = useState(false);
    const [showTour, setShowTour] = useState(() => !localStorage.getItem('flourish:tourCompleted'));
    const [uiEditorMode, setUiEditorMode] = useState<'screens' | 'ingame'>('screens');
    const [systemsSelection, setSystemsSelection] = useState<{ system: 'items' | 'inventory' | 'stats' | 'maps' | 'phone'; id?: VNID } | null>(null);
    const [referenceSettingsSection,setReferenceSettingsSection]=useState<string|null>(null);
    const [referenceAsset,setReferenceAsset]=useState<{category:string;id:string}|null>(null);
    const [referenceMiniGame,setReferenceMiniGame]=useState<{id:string;stageId?:string}|null>(null);
    const [commonEventSelection, setCommonEventSelection] = useState<{ eventId: VNID; commandIndex?: number } | null>(null);

    const isFocusedRef = useRef<boolean>(typeof document !== 'undefined' ? document.hasFocus() : true);
    const ctxRef = useRef<any>(null);
    useEffect(() => {
        const ctx = {
            activeTab,
            uiEditorMode,
            activeSceneId,
            selectedCommandIndex,
            activeMenuScreenId,
            selectedUIElementIds,
            activeCharacterId,
            selectedVariableId,
        };
        ctxRef.current = ctx;
        (window as any).__FLOURISH_EDITOR_CONTEXT__ = ctx;
        if (isFocusedRef.current) syncEditorContext(ctx);
    }, [activeTab, uiEditorMode, activeSceneId, selectedCommandIndex, activeMenuScreenId, selectedUIElementIds, activeCharacterId, selectedVariableId]);

    useEffect(() => {
        const onFocus = () => { isFocusedRef.current = true; if (ctxRef.current) syncEditorContext(ctxRef.current); };
        const onBlur = () => { isFocusedRef.current = false; };
        window.addEventListener('focus', onFocus);
        window.addEventListener('blur', onBlur);
        return () => { window.removeEventListener('focus', onFocus); window.removeEventListener('blur', onBlur); };
    }, []);

    useEffect(() => {
        onEditorContextUpdate((incoming) => {
            if (isFocusedRef.current) return;
            const cur = ctxRef.current;
            if (!cur || !incoming) return;
            if (incoming.activeMenuScreenId && incoming.activeMenuScreenId === cur.activeMenuScreenId && Array.isArray(incoming.selectedUIElementIds)) {
                setSelectedUIElementIds(incoming.selectedUIElementIds);
            }
            if (incoming.activeSceneId && incoming.activeSceneId === cur.activeSceneId && incoming.selectedCommandIndex !== undefined) {
                setSelectedCommandIndex(incoming.selectedCommandIndex);
            }
        });
    }, []);

    const [openPanels, setOpenPanels] = useState<{ inspector: boolean; canvas: boolean }>(
        () => ((window as any).__FLOURISH_PANELS_OPEN__ || { inspector: false, canvas: false })
    );
    useEffect(() => {
        onPanelWindowState((panels) => {
            (window as any).__FLOURISH_PANELS_OPEN__ = panels;
            setOpenPanels({ inspector: !!panels?.inspector, canvas: !!panels?.canvas });
        });
    }, []);


    useEffect(() => {
        const loadProjectFonts = async () => {
            const projectFonts = (project as any).fonts || {};
            for (const fontId in projectFonts) {
                const font = projectFonts[fontId];
                if (font?.fontUrl && font?.fontFamily) {
                    await loadFontOnce(font.fontFamily, resolveFieldUrl(project.id, font.fontUrl) || font.fontUrl);
                }
            }
            for (const charId in project.characters) {
                const char = project.characters[charId];
                if ((char as any).fontUrl && (char as any).fontFamily) {
                    await loadFontOnce((char as any).fontFamily, resolveFieldUrl(project.id, (char as any).fontUrl) || (char as any).fontUrl);
                }
            }
        };
        loadProjectFonts();
    }, [(project as any).fonts, project.characters, project.id]);

    useEffect(() => {
        const isElectron = navigator.userAgent.toLowerCase().includes('electron');
        
        if (isElectron) {
            return;
        }

        const handleBeforeUnload = (e: BeforeUnloadEvent) => {
            e.preventDefault();
            e.returnValue = 'You have unsaved changes that will be lost. Are you sure you want to leave?';
            return e.returnValue;
        };

        window.addEventListener('beforeunload', handleBeforeUnload);

        return () => {
            window.removeEventListener('beforeunload', handleBeforeUnload);
        };
    }, []);

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (isEditorShortcutBlocked(e)) return;
            const target = e.target as HTMLElement;
            if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) {
                return;
            }
            if (e.key === '?' || (e.shiftKey && e.key === '/')) {
                e.preventDefault();
                setShowKeyboardShortcuts(true);
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, []);
    
    useEffect(() => {
        if (!activeCharacterId) { setSelectedExpressionId(null); return; }
        const character = project.characters[activeCharacterId];
        setSelectedExpressionId(prev =>
            prev && character?.expressions?.[prev]
                ? prev
                : (character ? (Object.keys(character.expressions)[0] as VNID) ?? null : null)
        );
    }, [activeCharacterId, project.characters]);

    const handleTitleChange = (newTitle: string) => {
        dispatch({ type: 'UPDATE_PROJECT_TITLE', payload: { title: newTitle } });
    };

    const handleSetActiveScene = (id: VNID) => {
        setActiveSceneId(id);
        setSelectedCommandIndex(null);
        setActiveMenuScreenId(null);
        setActiveCharacterId(null);
    }
    const handleSetActiveMenuScreen = (id: VNID | null) => {
        setActiveMenuScreenId(id);
        setSelectedCommandIndex(null);
        setSelectedUIElementIds([]);
        setActiveCharacterId(null);
    }
    const handleOpenScreenInUIEditor = (screenId: VNID, elementId?: VNID) => {
        beginLinkedNavigation('ui');
        setUiEditorMode('screens');
        handleSetActiveMenuScreen(screenId);
        if (elementId) setSelectedUIElementIds([elementId]);
    };
    const handleOpenInSystems = (sel: { system: 'items' | 'inventory' | 'stats'; id?: VNID }) => {
        beginLinkedNavigation('systems');
        setSystemsSelection(sel);
        setActiveTab('systems');
    };
     const handleSetActiveCharacter = (id: VNID | null) => {
        setActiveCharacterId(id);
        setActiveMenuScreenId(null);
        setSelectedCommandIndex(null);
        setSelectedUIElementIds([]);
    }
    const handleOpenCharacter = (charId: VNID) => {
        beginLinkedNavigation('characters');
        handleSetActiveCharacter(charId);
    };

    const handleJumpToUsage = (loc: UsageLocation) => {
        switch (loc.area) {
            case 'scene':
                if (!loc.sceneId) return;
                beginLinkedNavigation('scenes');
                try{localStorage.setItem('flourish:sceneManagerView','list');}catch{}
                window.dispatchEvent(new CustomEvent('flourish:scene-view',{detail:'list'}));
                setIsSceneEditorCollapsed(false);
                handleSetActiveScene(loc.sceneId);
                if (loc.commandIndex !== undefined) setSelectedCommandIndex(loc.commandIndex);
                break;
            case 'screen':
                if (!loc.screenId) return;
                handleOpenScreenInUIEditor(loc.screenId, loc.elementId);
                break;
            case 'commonEvent':
                beginLinkedNavigation('commonEvents');
                setCommonEventSelection(loc.commonEventId ? { eventId: loc.commonEventId,commandIndex:loc.commandIndex } : null);
                setActiveTab('commonEvents');
                break;
            case 'systems':
                handleOpenInSystems({ system: loc.statId ? 'stats' : 'items', id: loc.statId ?? loc.itemId });
                break;
            case 'map':
                beginLinkedNavigation('systems');setSystemsSelection({system:'maps',id:loc.mapId});setActiveTab('systems');break;
            case 'character':
                if(loc.characterId)handleOpenCharacter(loc.characterId);break;
            case 'miniGame':
                beginLinkedNavigation('miniGames');
                if(loc.miniGameId)setReferenceMiniGame({id:loc.miniGameId});
                break;
            default:
                break;
        }
    };

    useEffect(()=>{
        const navigate=(event:Event)=>{
            const p=(event as CustomEvent).detail as (string|number)[];if(!Array.isArray(p))return;
            const [root,id,field,entry]=p;
            if(root==='scenes'&&id===undefined){beginLinkedNavigation('scenes');return;}
            if(['scenes','commonEvents','uiScreens','characters','variables','maps','items','stats','itemCollections','miniGames'].includes(String(root)) && !(project as any)[root]?.[id]) {
                showModal(t('f10.missingTitle','This item is no longer available'),t('f10.missingBody','It may have been removed or changed. Search again or review the project issues to find the current item.'));return;
            }
            if(root==='scenes'){handleJumpToUsage({area:'scene',sceneId:String(id),commandIndex:field==='commands'&&typeof entry==='number'?entry:undefined});if(field==='playerControls')setSelectedCommandIndex(null);}
            else if(root==='commonEvents')handleJumpToUsage({area:'commonEvent',commonEventId:String(id),commandIndex:field==='commands'&&typeof entry==='number'?entry:undefined});
            else if(root==='uiScreens')handleOpenScreenInUIEditor(String(id),field==='elements'?String(entry):undefined);
            else if(root==='characters'){
                handleOpenCharacter(String(id));
                if(field==='expressions')setSelectedExpressionId(String(entry));
                if(field==='poses')rememberValue(project.id,`character.${id}.pose`,String(entry));
                if(['expressions','poses','layers'].includes(String(field)))rememberValue(project.id,`character.${id}.area`,'appearance');
                else if(String(field).includes('voice')||String(field).includes('textbox'))rememberValue(project.id,`character.${id}.area`,'voice');
            }
            else if(root==='variables'){beginLinkedNavigation('variables');setSelectedVariableId(String(id));}
            else if(root==='maps'){beginLinkedNavigation('systems');rememberValue(project.id,'maps.map',String(id));rememberValue(project.id,'maps.location',field==='locations'?project.maps?.[id]?.locations?.[Number(entry)]?.id:null);setSystemsSelection({system:'maps',id:String(id)});}
            else if(root==='items'||root==='stats'||root==='itemCollections'){setSystemsSelection({system:root==='itemCollections'?'inventory':root,id:String(id)});beginLinkedNavigation('systems');}
            else if(root==='miniGames'){setReferenceMiniGame({id:String(id),stageId:field==='stages'?project.miniGames?.[id]?.stages?.[Number(entry)]?.id:undefined});beginLinkedNavigation('miniGames');}
            else if(['images','backgrounds','audio','videos'].includes(String(root))){setReferenceAsset({category:String(root),id:String(id)});beginLinkedNavigation('assets');}
            else if(root==='glossary'||root==='storyBible'){
                beginLinkedNavigation('storyBible');
                if(root==='glossary'){rememberValue(project.id,'storyBible.mode','glossary');rememberValue(project.id,'storyBible.entry',String(field));}
                else {rememberValue(project.id,'storyBible.mode','sections');rememberValue(project.id,'storyBible.section',project.storyBible?.sections?.[Number(field)]?.id);}
                window.dispatchEvent(new CustomEvent('flourish:story-location',{detail:p}));
            }
            else if(root==='scripts'||root==='localization'||root==='buildOptions')return;
            else if(root==='acts'){beginLinkedNavigation('scenes');}
            else if(root==='ui'&&(id==='cursors'||id==='pointerFeedback')){setReferenceSettingsSection('mouse-pointer');beginLinkedNavigation('settings');}
            else if(root==='playerControls'){setReferenceSettingsSection('player-controls');beginLinkedNavigation('settings');}
            else if(root==='ui'&&!String(id).endsWith('ScreenId')||root==='textboxThemes'||root==='customTransitions'){beginLinkedNavigation('ui');rememberValue(project.id,'inGame.section',inGameSectionForPath(p));if(root==='textboxThemes')rememberValue(project.id,'inGame.theme',String(id));if(root==='customTransitions')rememberValue(project.id,'inGame.transition',String(id));setUiEditorMode('ingame');}
            else if(root==='ui'){setReferenceSettingsSection('screens');beginLinkedNavigation('settings');}
            else {beginLinkedNavigation('settings');if(id==='entries')rememberValue(project.id,root==='cgGallery'?'settings.cg.entry':root==='chapters'?'settings.chapter.entry':'settings.music.entry',String(field));setReferenceSettingsSection(root==='fonts'?'fonts':root==='chapters'?'chapters':root==='cgGallery'?'cg-gallery':root==='musicGallery'?'music-gallery':['dayNight','dayNightCycle'].includes(String(root))?'day-night':'general');rememberValue(project.id,'settings.generalTab',root==='gameResolution'?'window':['playerSaveThumbnail','runtimeRules','renderingRules','settingsRules'].includes(String(root))?'behavior':'info');}
        };
        const usage=(event:Event)=>handleJumpToUsage((event as CustomEvent).detail);window.addEventListener('flourish:variable-usage',usage);window.addEventListener('flourish:reference-location',navigate,true);return()=>{window.removeEventListener('flourish:reference-location',navigate,true);window.removeEventListener('flourish:variable-usage',usage);};
    });
    const renderInspector = () => (
        <InspectorPanel
            activeTab={activeTab}
            uiEditorMode={uiEditorMode}
            activeSceneId={activeSceneId}
            selectedCommandIndex={selectedCommandIndex}
            branchIfIndex={branchIfIndex}
            setSelectedCommandIndex={setSelectedCommandIndex}
            activeMenuScreenId={activeMenuScreenId}
            selectedUIElementIds={selectedUIElementIds}
            setSelectedUIElementIds={setSelectedUIElementIds}
            activeCharacterId={activeCharacterId}
            selectedVariableId={selectedVariableId}
            setSelectedVariableId={setSelectedVariableId}
            onOpenInSystems={handleOpenInSystems}
            onOpenCharacters={handleOpenCharacter}
        />
    );

    const sceneCount = project.scenes ? Object.keys(project.scenes).length : 0;
    const characterCount = project.characters ? Object.keys(project.characters).length : 0;
    const uiScreenCount = project.uiScreens ? Object.keys(project.uiScreens).length : 0;
    const assetCount = (project.backgrounds ? assetIds(project.backgrounds).length : 0) +
                      (project.images ? assetIds(project.images).length : 0) +
                      (project.audio ? assetIds(project.audio).length : 0) +
                      (project.videos ? assetIds(project.videos).length : 0);
    const variableCount = project.variables ? Object.keys(project.variables).length : 0;
    const commonEventCount = (project as any).commonEvents ? Object.keys((project as any).commonEvents).length : 0;
    const systemItemCount = project.items ? Object.keys(project.items).length : 0;
    const miniGameCount = project.miniGames ? Object.keys(project.miniGames).length : 0;
    
    const [selectedTemplateId, setSelectedTemplateId] = useState<VNID | undefined>(undefined);
    const [previewTemplate, setPreviewTemplate] = useState<any | null>(null);
    const [configuringTemplate, setConfiguringTemplate] = useState<Template | null>(null);
    const [templateConfigDraft, setTemplateConfigDraft] = useState<TConfig | null>(null);
    const [isTemplateConfigValid, setIsTemplateConfigValid] = useState(true);
    
    const [modalState, setModalState] = useState<{
        isOpen: boolean;
        title: string;
        message: string;
    }>({
        isOpen: false,
        title: '',
        message: ''
    });
    
    const showModal = (title: string, message: string) => {
        setModalState({ isOpen: true, title, message });
    };
    
    const closeModal = () => {
        setModalState({ isOpen: false, title: '', message: '' });
    };
    
    const handleSelectTemplate = (template: any) => {
        setSelectedTemplateId(template.id);
        editorDebugLog('Template selected:', template);
    };
    
    const handlePreviewTemplate = (template: any) => {
        setPreviewTemplate(template);
        editorDebugLog('Previewing template:', template);
        
        const details = `${template.description}\n\nCategory: ${template.category}\nVersion: ${template.version}\nTags: ${template.tags.join(', ')}\n\nClick "Apply" to use this template.`;
        showModal(template.name, details);
    };
    
    const applyTemplateWithConfig = async (template: Template, config: TConfig) => {
        editorDebugLog('Applying template:', template);
        try {
            const clonedConfig = JSON.parse(JSON.stringify(config));

            const result = await templateGenerator.generateInstance(
                template,
                clonedConfig,
                project.id,
                {
                    validateBeforeGeneration: true,
                    trackUsage: true,
                    generateIds: true
                }
            );

            if (!result.success) {
                showModal(t('visualNovelEditor.templateApplyFailed'), result.errors.join('\n'));
                return;
            }

            if (result.generatedScreens && result.generatedScreens.length > 0) {
                result.generatedScreens.forEach(screen => {
                    dispatch({
                        type: 'ADD_UI_SCREEN',
                        payload: {
                            name: screen.name,
                            id: screen.id
                        }
                    });

                    dispatch({
                        type: 'UPDATE_UI_SCREEN',
                        payload: {
                            screenId: screen.id,
                            updates: {
                                background: screen.background,
                                music: screen.music,
                                ambientNoise: screen.ambientNoise,
                                transitionIn: screen.transitionIn,
                                transitionOut: screen.transitionOut,
                                transitionDuration: screen.transitionDuration,
                                showDialogue: screen.showDialogue
                            }
                        }
                    });

                    Object.values(screen.elements).forEach(element => {
                        dispatch({
                            type: 'ADD_UI_ELEMENT',
                            payload: {
                                screenId: screen.id,
                                element: element
                            }
                        });
                    });
                });
            }

            if (result.generatedVariables && result.generatedVariables.length > 0) {
                result.generatedVariables.forEach(variable => {
                    dispatch({
                        type: 'ADD_VARIABLE',
                        payload: {
                            id: variable.id,
                            name: variable.name,
                            type: variable.type,
                            defaultValue: variable.defaultValue
                        }
                    });
                });
            }

            const message =
                t('visualNovelEditor.templateAppliedMsg', {
                    screens: result.generatedScreens.length,
                    variables: result.generatedVariables.length,
                }) +
                (result.warnings.length > 0 ? t('visualNovelEditor.templateAppliedWarnings', { warnings: result.warnings.join('\n') }) : '');

            showModal(t('visualNovelEditor.templateAppliedTitle', { name: template.name }), message);

            if (result.generatedScreens.length > 0) {
                setActiveTab('ui');
                handleSetActiveMenuScreen(result.generatedScreens[0].id as VNID);
            }
        } catch (error) {
            console.error('Failed to apply template:', error);
            showModal(t('visualNovelEditor.templateApplyError'), t('visualNovelEditor.templateApplyErrorMsg'));
        }
    };

    const handleApplyTemplate = async (template: Template) => {
        setConfiguringTemplate(template);
        setTemplateConfigDraft(JSON.parse(JSON.stringify(template.defaultConfig)));
        setIsTemplateConfigValid(true);
    };

    const handleTabChange = (tab: NavigationTab) => {
        if (tab === activeTab) return;
        if (activeTab === 'scenes') rememberValue(project.id, 'tab.scenes', { activeSceneId, selectedCommandIndex, branchIfIndex });
        else if (activeTab === 'ui') rememberValue(project.id, 'tab.ui', { activeMenuScreenId, selectedUIElementIds });
        else if (activeTab === 'characters') rememberValue(project.id, 'tab.characters', { activeCharacterId, selectedExpressionId });
        else if (activeTab === 'variables') rememberValue(project.id, 'tab.variables', { selectedVariableId });
        setActiveSceneId(project.startSceneId);
        setSelectedCommandIndex(null);
        setBranchIfIndex(null);
        setActiveMenuScreenId(null);
        setSelectedUIElementIds([]);
        setActiveCharacterId(null);
        setSelectedExpressionId(null);
        setSelectedVariableId(null);
        setActiveTab(tab);
        if (tab === 'scenes') {
            const r = recallValue<{ activeSceneId: VNID; selectedCommandIndex: number | null; branchIfIndex: number | null }>(project.id, 'tab.scenes');
            const sceneId = r && project.scenes?.[r.activeSceneId] ? r.activeSceneId : project.startSceneId;
            setActiveSceneId(sceneId);
            const cmdCount = project.scenes?.[sceneId]?.commands?.length ?? 0;
            const cmdIdx = r && r.selectedCommandIndex !== null && r.selectedCommandIndex < cmdCount ? r.selectedCommandIndex : null;
            setSelectedCommandIndex(cmdIdx);
            setBranchIfIndex(cmdIdx !== null && r?.branchIfIndex !== null && r?.branchIfIndex !== undefined && r.branchIfIndex < cmdCount ? r.branchIfIndex : null);
        } else if (tab === 'ui') {
            const r = recallValue<{ activeMenuScreenId: VNID | null; selectedUIElementIds: VNID[] }>(project.id, 'tab.ui');
            const screenId = r?.activeMenuScreenId && project.uiScreens?.[r.activeMenuScreenId]
                ? r.activeMenuScreenId
                : ((Object.keys(project.uiScreens || {})[0] as VNID | undefined) || null);
            setActiveMenuScreenId(screenId);
            const elements: any = screenId ? (project.uiScreens as any)?.[screenId]?.elements || {} : {};
            setSelectedUIElementIds((r?.selectedUIElementIds || []).filter(id => elements[id]));
        } else if (tab === 'characters') {
            const r = recallValue<{ activeCharacterId: VNID | null; selectedExpressionId: VNID | null }>(project.id, 'tab.characters');
            const charId = r?.activeCharacterId && project.characters?.[r.activeCharacterId]
                ? r.activeCharacterId
                : ((Object.keys(project.characters || {})[0] as VNID | undefined) || null);
            setActiveCharacterId(charId);
            setSelectedExpressionId(charId && charId === r?.activeCharacterId ? (r?.selectedExpressionId ?? null) : null);
        } else if (tab === 'variables') {
            const r = recallValue<{ selectedVariableId: VNID | null }>(project.id, 'tab.variables');
            setSelectedVariableId(r?.selectedVariableId && project.variables?.[r.selectedVariableId] ? r.selectedVariableId : null);
        }
    };

    const [showProjectSearch, setShowProjectSearch] = useState(false);
    const [workspaceLayout,setWorkspaceLayout]=useState<'balanced'|'writing'|'staging'>('balanced');
    const workspaceRef = useWorkspaceScroll(project.id, [activeTab, activeSceneId, activeMenuScreenId, activeCharacterId, selectedVariableId, uiEditorMode].join(':'));
    const [navigationBack, setNavigationBack] = useState<any[]>([]);
    useEffect(()=>setNavigationBack([]),[project.id]);
    const contextKeys = ['commonEvents.event','commonEvents.command','events.search','variables.search','systems.rail','systems.item','systems.list','systems.stat','systems.search','miniGames.game','miniGames.stage','assets.category','assets.selected','assets.search','assets.path','inGame.section','inGame.theme','inGame.transition','storyBible.mode','storyBible.section','storyBible.entry','settings.section','settings.search','settings.cg.entry','settings.chapter.entry','settings.music.entry','maps.map','maps.location'];
    const beginLinkedNavigation = (tab: NavigationTab) => {
        let sceneView='list';try{sceneView=localStorage.getItem('flourish:sceneManagerView') || 'list';}catch{}
        const keys=[...contextKeys,`character.${activeCharacterId}.area`,`character.${activeCharacterId}.pose`];
        const snapshot={ activeTab, activeSceneId, selectedCommandIndex, branchIfIndex, branchCommandId:branchIfIndex===null?null:project.scenes[activeSceneId]?.commands[branchIfIndex]?.id, activeMenuScreenId, selectedUIElementIds, activeCharacterId, selectedExpressionId, selectedVariableId, uiEditorMode, commandId:selectedCommandIndex===null?null:project.scenes[activeSceneId]?.commands[selectedCommandIndex]?.id, sceneView, context:Object.fromEntries(keys.map(key=>[key,recallValue(project.id,key)])) };
        setNavigationBack(previous => [...previous.slice(-19), snapshot]);
        const searchKey=({commonEvents:'events.search',variables:'variables.search',systems:'systems.search',assets:'assets.search',settings:'settings.search'} as Partial<Record<NavigationTab,string>>)[tab];
        if(searchKey)rememberValue(project.id,searchKey,'');
        handleTabChange(tab);
    };
    const returnToPreviousEditor = () => {
        const previous = navigationBack[navigationBack.length - 1];
        if (!previous) return;
        for(const [key,value] of Object.entries(previous.context ?? {}))rememberValue(project.id,key,value);
        try{if(previous.sceneView)localStorage.setItem('flourish:sceneManagerView',previous.sceneView);}catch{}
        window.dispatchEvent(new CustomEvent('flourish:scene-view',{detail:previous.sceneView || 'list'}));
        handleTabChange(previous.activeTab);
        setNavigationBack(history => history.slice(0, -1));
        if (project.scenes[previous.activeSceneId]) {
            setActiveSceneId(previous.activeSceneId);
            const index=previous.commandId?project.scenes[previous.activeSceneId].commands.findIndex(command=>command.id===previous.commandId):-1;setSelectedCommandIndex(index>=0?index:null);
            const branchIndex=previous.branchCommandId?project.scenes[previous.activeSceneId].commands.findIndex(command=>command.id===previous.branchCommandId):-1;
            setBranchIfIndex(branchIndex>=0?branchIndex:null);
        }
        const screen = project.uiScreens[previous.activeMenuScreenId];
        setActiveMenuScreenId(screen ? previous.activeMenuScreenId : null);
        setSelectedUIElementIds(screen ? previous.selectedUIElementIds.filter((id: string) => screen.elements[id]) : []);
        setActiveCharacterId(project.characters[previous.activeCharacterId] ? previous.activeCharacterId : null);
        setSelectedExpressionId(previous.selectedExpressionId);
        setSelectedVariableId(project.variables[previous.selectedVariableId] ? previous.selectedVariableId : null);
        setUiEditorMode(previous.uiEditorMode);
    };

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (isEditorShortcutBlocked(e)) return;
            const target = e.target as HTMLElement;
            if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) {
                return;
            }

            if (e.shiftKey || e.ctrlKey || e.altKey || e.metaKey) return;
            const newTab = keyboardTab(e);
            if (newTab) {
                e.preventDefault();
                handleTabChange(newTab);
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    });

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (!isCtrlLetter(e, 'k') || e.defaultPrevented || e.isComposing || isEditorModalOpen() || document.querySelector('[data-vn-player]')) return;
            e.preventDefault();
            if (e.repeat) return;
            try { localStorage.setItem('flourish:sceneManagerView', 'list'); } catch {  }
            window.dispatchEvent(new CustomEvent('flourish:scene-view', { detail: 'list' }));
            handleTabChange('scenes');
            focusCommandSearch();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    });

    return (
        <div 
            className="text-slate-100 h-screen flex flex-col relative overflow-hidden"
            style={{
                background: seasonBackground ?? `
                    radial-gradient(ellipse at 10% 20%, rgba(255, 126, 179, 0.08) 0%, transparent 40%),
                    radial-gradient(ellipse at 90% 80%, rgba(126, 255, 255, 0.06) 0%, transparent 40%),
                    radial-gradient(ellipse at 50% 50%, rgba(184, 126, 255, 0.05) 0%, transparent 50%),
                    radial-gradient(ellipse at 80% 20%, rgba(126, 255, 184, 0.04) 0%, transparent 35%),
                    linear-gradient(180deg, var(--bg-primary) 0%, #080510 100%)
                `
            }}
        >
            <Header
                title={project.title}
                onTitleChange={handleTitleChange}
                onPlay={() => {
                    if (isBgmPlaying()) {
                        toggleBackgroundMusic(false);
                    }
                    setIsPlaying(true);
                }}
                onExit={onExit}
                navigationTabs={
                    <NavigationTabs
                        activeTab={activeTab}
                        onTabChange={handleTabChange}
                        sceneCount={sceneCount}
                        characterCount={characterCount}
                        uiScreenCount={uiScreenCount}
                        assetCount={assetCount}
                        variableCount={variableCount}
                        commonEventCount={commonEventCount}
                        storyBibleCount={project.storyBible?.sections?.length ?? 0}
                        systemItemCount={systemItemCount}
                        miniGameCount={miniGameCount}
                    />
                }
                onShowKeyboardShortcuts={() => setShowKeyboardShortcuts(true)}
            />
            {navigationBack.length > 0 && <button type="button" className="text-sm text-left px-3 py-1" onClick={returnToPreviousEditor}>{t('f10.return', 'Back to previous editor')}</button>}
            <div className="flex flex-wrap items-center gap-3 px-3 py-1 text-sm border-b border-[var(--border-default)]">
                <button onClick={() => setShowProjectSearch(true)}>{t('ui:f10.find', 'Find in project')}</button>
                <button onClick={() => window.dispatchEvent(new CustomEvent('flourish:references'))}>{t('f10.reviewIssues', 'Review project issues')}</button>
                <HowDoIButton tab={activeTab} />
                {activeTab === 'scenes' && <label>{t('f10.workspace','Workspace')} <select className="bg-[var(--bg-primary)]" value={workspaceLayout} onChange={e=>setWorkspaceLayout(e.target.value as typeof workspaceLayout)}>
                    <option value="balanced">{t('f10.balanced','Scenes and stage')}</option><option value="writing">{t('f10.writing','Focus on writing')}</option><option value="staging">{t('f10.staging','Focus on staging')}</option>
                </select></label>}
                {activeTab === 'ui' && selectedUIElementIds.length > 1 && <span>{t('f10.selectionScope', '{{count}} selected. Properties edit only {{name}}; move and delete use the selection.', {count:selectedUIElementIds.length,name:project.uiScreens[activeMenuScreenId ?? '']?.elements[selectedUIElementIds[selectedUIElementIds.length-1]]?.name})}</span>}
            </div>
            {showProjectSearch && <ProjectSearch onClose={()=>setShowProjectSearch(false)} />}
            <main ref={workspaceRef} data-workspace-layout={workspaceLayout} data-editor-workspace data-editor-active-tab={activeTab} className="flex-grow flex overflow-hidden min-h-0">
                <div className="flex-1 flex flex-col min-w-0">
                    {configuringTemplate && templateConfigDraft ? (
                        <div className="flex-1 overflow-auto p-4">
                            <Suspense fallback={<div className="text-slate-300">{t('visualNovelEditor.loadingTemplateConfigurator')}</div>}>
                                <TemplateConfigComponent
                                    template={configuringTemplate}
                                    initialConfig={templateConfigDraft}
                                    onConfigChange={(cfg, isValid) => {
                                        setTemplateConfigDraft(cfg);
                                        setIsTemplateConfigValid(isValid);
                                    }}
                                    onCancel={() => {
                                        setConfiguringTemplate(null);
                                        setTemplateConfigDraft(null);
                                    }}
                                    onSave={async (cfg) => {
                                        if (!isTemplateConfigValid) {
                                            showModal(t('visualNovelEditor.fixTemplateSettings'), t('visualNovelEditor.fixTemplateSettingsMsg'));
                                            return;
                                        }
                                        const tpl = configuringTemplate;
                                        setConfiguringTemplate(null);
                                        setTemplateConfigDraft(null);
                                        await applyTemplateWithConfig(tpl, cfg);
                                    }}
                                    showPreview={true}
                                />
                            </Suspense>
                        </div>
                    ) : activeTab === 'scenes' ? (
                        <ErrorBoundary panelName="Scene Manager">
                            <SceneManager
                                project={project}
                                activeSceneId={activeSceneId}
                                setActiveSceneId={handleSetActiveScene}
                                selectedCommandIndex={selectedCommandIndex}
                                setSelectedCommandIndex={setSelectedCommandIndex}
                                branchIfIndex={branchIfIndex}
                                setBranchIfIndex={setBranchIfIndex}
                                setSelectedVariableId={setSelectedVariableId}
                                onConfigureScene={() => {
                                    setSelectedCommandIndex(null);
                                }}
                                isCollapsed={isSceneEditorCollapsed}
                                onToggleCollapse={() => setIsSceneEditorCollapsed(prev => !prev)}
                                onPlayFromHere={(index: number) => {
                                    if (!activeSceneId) return;
                                    if (isBgmPlaying()) toggleBackgroundMusic(false);
                                    setPlayStartAt({ sceneId: activeSceneId, index });
                                    setIsPlaying(true);
                                }}
                                onOpenCommonEvent={(eventId: VNID, commandIndex: number) => {
                                    beginLinkedNavigation('commonEvents');
                                    setCommonEventSelection({ eventId, commandIndex });
                                    setActiveTab('commonEvents');
                                }}
                            />
                        </ErrorBoundary>
                    ) : activeTab === 'characters' ? (
                        <ErrorBoundary panelName="Character Manager">
                            <CharacterManager
                                project={project}
                                activeCharacterId={activeCharacterId}
                                setActiveCharacterId={handleSetActiveCharacter}
                                selectedExpressionId={selectedExpressionId}
                                setSelectedExpressionId={setSelectedExpressionId}
                            />
                        </ErrorBoundary>
                    ) : activeTab === 'ui' ? (
                        <ErrorBoundary panelName="UI Manager">
                            <UIManager
                                project={project}
                                activeMenuScreenId={activeMenuScreenId}
                                setActiveMenuScreenId={handleSetActiveMenuScreen}
                                selectedUIElementIds={selectedUIElementIds}
                                setSelectedUIElementIds={setSelectedUIElementIds}
                                onEditorModeChange={setUiEditorMode}
                                initialEditorMode={uiEditorMode}
                                isPlaying={isPlaying}
                                onTestScreen={(screenId: VNID) => {
                                    if (isBgmPlaying()) toggleBackgroundMusic(false);
                                    setPlayStartScreenId(screenId);
                                    setIsPlaying(true);
                                }}
                            />
                        </ErrorBoundary>
                    ) : activeTab === 'assets' ? (
                        <ErrorBoundary panelName="Asset Manager">
                            <Suspense fallback={<div className="text-slate-300 p-4">{t('visualNovelEditor.loadingAssets')}</div>}>
                                <AssetManager project={project} initialReference={referenceAsset} onReferenceConsumed={()=>setReferenceAsset(null)}/>
                            </Suspense>
                        </ErrorBoundary>
                    ) : activeTab === 'variables' ? (
                        <ErrorBoundary panelName="Variable Manager">
                            <Suspense fallback={<div className="text-slate-300 p-4">{t('visualNovelEditor.loadingVariables')}</div>}>
                                <VariableManager project={project} selectedVariableId={selectedVariableId} setSelectedVariableId={setSelectedVariableId} onJumpToUsage={handleJumpToUsage} />
                            </Suspense>
                        </ErrorBoundary>
                    ) : activeTab === 'settings' ? (
                        <ErrorBoundary panelName="Settings">
                            <Suspense fallback={<div className="text-slate-300 p-4">{t('visualNovelEditor.loadingSettings')}</div>}>
                                <SettingsManager project={project} onOpenScreenInEditor={handleOpenScreenInUIEditor} initialReferenceSection={referenceSettingsSection} onReferenceConsumed={()=>setReferenceSettingsSection(null)}/>
                            </Suspense>
                        </ErrorBoundary>
                    ) : activeTab === 'commonEvents' ? (
                        <ErrorBoundary panelName="Common Events">
                            <Suspense fallback={<div className="text-slate-300 p-4">{t('visualNovelEditor.loadingCommonEvents')}</div>}>
                                <CommonEventsManager project={project} initialSelection={commonEventSelection} onSelectionConsumed={() => setCommonEventSelection(null)} />
                            </Suspense>
                        </ErrorBoundary>
                    ) : activeTab === 'systems' ? (
                        <ErrorBoundary panelName="Systems">
                            <Suspense fallback={<div className="text-slate-300 p-4">{t('hc.loadingSystems', 'Loading systems…')}</div>}>
                                <SystemsManager project={project} onOpenScreenInEditor={handleOpenScreenInUIEditor} onOpenInGameUI={() => { setActiveTab('ui'); setUiEditorMode('ingame'); }} initialSelection={systemsSelection} onSelectionConsumed={() => setSystemsSelection(null)} />
                            </Suspense>
                        </ErrorBoundary>
                    ) : activeTab === 'miniGames' ? (
                        <ErrorBoundary panelName="Mini Games">
                            <Suspense fallback={<div className="text-slate-300 p-4">{t('hc.loadingMiniGames', 'Loading mini games…')}</div>}>
                                <MiniGamesManager project={project} initialReference={referenceMiniGame} onReferenceConsumed={()=>setReferenceMiniGame(null)}/>
                            </Suspense>
                        </ErrorBoundary>
                    ) : activeTab === 'storyBible' ? (
                        <ErrorBoundary panelName="Story Bible">
                            <Suspense fallback={<div className="text-slate-300 p-4">{t('hc.loadingStoryBible', 'Loading story bible…')}</div>}>
                                <StoryBibleManager project={project} />
                            </Suspense>
                        </ErrorBoundary>
                    ) : null}
                </div>

                {(() => {
                    if (openPanels.inspector) return null;
                    const inspectorNode = renderInspector();
                    if (!inspectorNode) return null;
                    return (
                        <div className="relative flex-shrink-0 flex flex-col min-h-0">
                            {isMultiWindowSupported() && !isManagerWindow() && (
                                <button
                                    onClick={() => openManagerWindow('inspector')}
                                    title={t('visualNovelEditor.popOutProperties', { defaultValue: 'Open Properties in its own window' })}
                                    className="absolute top-1.5 right-1.5 z-20 w-6 h-6 flex items-center justify-center rounded-md text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-black/20 hover:bg-black/40 border border-[var(--border-subtle)] transition-all"
                                >
                                    ⧉
                                </button>
                            )}
                            <div className="flex-1 min-h-0 overflow-y-auto">
                                {inspectorNode}
                            </div>
                        </div>
                    );
                })()}
            </main>
            {previewIssues&&<ReferencePreviewReview project={project} issues={previewIssues} startAt={playStartAt} onCancel={()=>{setPreviewIssues(null);setPlayStartAt(null);setPlayStartScreenId(null);}} onContinue={()=>{acceptedErrors.current=issueKey(previewIssues.filter(i=>i.severity==='error'));noticedIssues.current=issueKey(previewIssues);setPreviewIssues(null);setIsPlayingState(true);}}/>}
            {isPlaying && (
                <ErrorBoundary panelName="Live Preview">
                    <LivePreview startAt={playStartAt} startScreenId={playStartScreenId} onClose={() => {
                        setIsPlaying(false);
                        setPlayStartAt(null);
                        setPlayStartScreenId(null);
                        try { window.dispatchEvent(new CustomEvent('flourish:playended')); } catch {  }
                    }} />
                </ErrorBoundary>
            )}
            
            <InfoModal
                isOpen={modalState.isOpen}
                onClose={closeModal}
                title={modalState.title}
            >
                {modalState.message}
            </InfoModal>
            
            <KeyboardShortcutsModal
                isOpen={showKeyboardShortcuts}
                onClose={() => setShowKeyboardShortcuts(false)}
            />
            
            <GuidedTour isActive={showTour} onComplete={() => setShowTour(false)} />
            {!showTour && <ShareEditorToast />}
        </div>
    );
};

export default VisualNovelEditor;
