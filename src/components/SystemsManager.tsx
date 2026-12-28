import ParticleLibrary from '../features/particles/ParticleLibrary';
import HelpTip from './ui/HelpTip';
import PhonePlaySample from './PhonePlaySample';
import PhoneAvailabilityControl from './PhoneAvailabilityControl';
import {useSystemGenerationReview} from './useSystemGenerationReview';
import {VariableNameField} from './variables/VariableIdentityFields';
import { projectTransaction } from '../state/projectTransaction';
import React, { useMemo, useState } from 'react';
import { useRememberedState } from '../hooks/useRememberedState';
import { useTranslation } from 'react-i18next';
import { VNProject } from '../types/project';
import { VNItem, VNItemCollection, RestockAmountMode, RestockTrigger } from '../features/items/types';
import { VNStat } from '../features/stats/types';
import { useProject } from '../contexts/ProjectContext';
import { getScreenCategory } from '../utils/screenCategory';
import { createUIElement } from '../utils/uiElementFactory';
import { UIElementType, UIInventoryGridElement, UIMeterElement, VNProjectUI } from '../features/ui/types';
import { findSystemScreenLinks, SystemScreenLink } from '../utils/systemScreenLinks';
import SystemWizard from './menu-editor/SystemWizard';
import CharacterCreatorWizard from './menu-editor/CharacterCreatorWizard';
import MapEditor from './MapEditor';
import { applySystemWizardResult } from '../features/systems/applySystem';
import { applyCharacterCreator, applyDressUp } from '../features/systems/applyCharacterCreator';
import { applyPhoneSetup, removePhoneAppShortcut, PHONE_STYLE_PRESETS, PhoneStylePresetId, PhoneSetupResult } from '../features/systems/applyPhoneSetup';
import { PHONE_APP_CHOICES } from './live-preview/phone/phoneApps';
import { PHONE_GLYPHS } from '../features/ui/phoneIcons';
import { UIActionType, VNCondition } from '../types/shared';
import { VNID } from '../types';
import { FormField, TextInput, TextArea, Select, ColorInput } from './ui/Form';
import { NumberField } from './ui/NumberField';
import AssetSelector from './ui/AssetSelector';
import UIActionsListEditor from './ui/UIActionsListEditor';
import ConditionsEditor from './ui/ConditionsEditor';
import { CollapsibleSection } from './ui/CollapsibleSection';
import { PlusIcon, TrashIcon, SparklesIcon, ArchiveBoxIcon, GridIcon, PencilIcon, ChevronDownIcon, ChevronRightIcon, AdjustmentsIcon } from './icons';
import { assetValues } from '../utils/assetFolders';

type SystemId = 'inventory' | 'items' | 'stats' | 'characterCreator' | 'maps' | 'phone' | 'particles';

interface SystemsManagerProps {
    project?: VNProject;
    onOpenScreenInEditor?: (screenId: VNID, elementId?: VNID) => void;
    onOpenInGameUI?: () => void;
    initialSelection?: { system: SystemId; id?: VNID } | null;
    onSelectionConsumed?: () => void;
}

const SystemsManager: React.FC<SystemsManagerProps> = ({ project: projectProp, onOpenScreenInEditor, onOpenInGameUI, initialSelection, onSelectionConsumed }) => {
    const { t } = useTranslation('ui');
    const { project: ctxProject, dispatch } = useProject();
    const project = projectProp || ctxProject;
    const {reviewTransaction,review:systemGenerationReview}=useSystemGenerationReview(project,dispatch,result=>{if(result?.screenId) onOpenScreenInEditor?.(result.screenId,result.elementId);
 if(result?.addedButtons!==undefined)setPhoneApplied(result);});
    const [selectedSystem, setSelectedSystem] = useRememberedState<SystemId>(project.id, 'systems.rail', r => r ?? 'items');
    const [selectedItemId, setSelectedItemId] = useRememberedState<string | null>(project.id, 'systems.item', r => (r && (project.items as any)?.[r]) ? r : null);
    const [selectedListId, setSelectedListId] = useRememberedState<VNID | null>(project.id, 'systems.list', r => (r && (project.itemCollections as any)?.[r]) ? r : null);
    const [selectedStatId, setSelectedStatId] = useRememberedState<VNID | null>(project.id, 'systems.stat', r => r ?? null);
    const [inventoryExpanded, setInventoryExpanded] = useState(true);
    const [systemSearch,setSystemSearch]=useRememberedState<string>(project.id, 'systems.search', r => r ?? '');
    const matchesSearch=(entry:{name:string;description?:string})=>`${entry.name} ${entry.description??''}`.toLocaleLowerCase().includes(systemSearch.toLocaleLowerCase());
    const [wizardKind, setWizardKind] = useState<'shop' | 'inventory' | null>(null);
    const [creatorWizardMode, setCreatorWizardMode] = useState<'player' | 'dressup' | null>(null);
    const [showMapEditor, setShowMapEditor] = useState(false);
    const [referenceMapId,setReferenceMapId]=useState<VNID|null>(null);
    const [phonePreset, setPhonePreset] = useState<PhoneStylePresetId>('keep');
    const [phoneApps, setPhoneApps] = useState<Set<string>>(() => new Set(['chat', 'contacts', 'history', 'gallery', 'settings']));
    const [phoneContactChars, setPhoneContactChars] = useState<Set<VNID>>(() => new Set());
    const [phoneWallpaperIds, setPhoneWallpaperIds] = useState<Set<VNID>>(() => new Set());
    const [phoneApplied, setPhoneApplied] = useState<PhoneSetupResult | null>(null);

    const dressUpScreens = useMemo(() => {
        const out: { screen: any; customizer: any; charName: string }[] = [];
        (Object.values(project.uiScreens || {}) as any[]).forEach(screen => {
            if (screen.id === project.ui.characterCreatorScreenId) return;
            (Object.values(screen.elements || {}) as any[]).forEach(el => {
                if (el.type === 'Customizer') {
                    out.push({ screen, customizer: el, charName: project.characters[el.characterId]?.name || '—' });
                }
            });
        });
        return out;
    }, [project.uiScreens, project.ui.characterCreatorScreenId, project.characters]);

    React.useEffect(() => {
        if (!initialSelection) return;
        setSelectedSystem(initialSelection.system);
        if (initialSelection.system === 'inventory') { setSelectedListId(initialSelection.id || null); setInventoryExpanded(true); }
        else if (initialSelection.system === 'items') setSelectedItemId(initialSelection.id || null);
        else if (initialSelection.system === 'stats') setSelectedStatId(initialSelection.id || null);
        else if (initialSelection.system === 'maps') {setShowMapEditor(true);setReferenceMapId(initialSelection.id??null);}
        onSelectionConsumed?.();
    }, [initialSelection]);

    const items = useMemo(() => (Object.values(project.items || {}) as VNItem[]).sort((a, b) => (a.order ?? 0) - (b.order ?? 0)), [project.items]);
    const selected = selectedItemId ? project.items?.[selectedItemId] : null;
    const collections = useMemo(() => (Object.values(project.itemCollections || {}) as VNItemCollection[]).sort((a, b) => (a.order ?? 0) - (b.order ?? 0)), [project.itemCollections]);
    const selectedList = selectedListId ? project.itemCollections?.[selectedListId] : null;

    const addList = () => {
        const id = `coll-${Math.random().toString(36).substring(2, 9)}`;
        dispatch({ type: 'ADD_ITEM_COLLECTION', payload: { id, name: `List ${collections.length + 1}` } });
        setSelectedSystem('inventory');
        setSelectedListId(id);
        setInventoryExpanded(true);
    };
    const updateList = (collectionId: VNID, updates: Partial<VNItemCollection>) => dispatch({ type: 'UPDATE_ITEM_COLLECTION', payload: { collectionId, updates } });
    const removeList = (collectionId: VNID) => {
        dispatch({ type: 'DELETE_ITEM_COLLECTION', payload: { collectionId, deleteCountVariables: true } });
        if (selectedListId === collectionId) setSelectedListId(null);
    };
    const addEntry = (collectionId: VNID, itemId: VNID) => dispatch({ type: 'ADD_COLLECTION_ENTRY', payload: { collectionId, itemId, startQty: 0 } });
    const updateEntry = (collectionId: VNID, itemId: VNID, updates: { startQty?: number; restockTo?: number; restockMin?: number; price?: number; infiniteStock?: boolean }) => dispatch({ type: 'UPDATE_COLLECTION_ENTRY', payload: { collectionId, itemId, updates } });
    const removeEntry = (collectionId: VNID, itemId: VNID) => dispatch({ type: 'REMOVE_COLLECTION_ENTRY', payload: { collectionId, itemId } });

    const systemScreens = useMemo(
        () => Object.values(project.uiScreens || {}).filter((s:any) => Object.values(s.elements??{}).some((e:any)=>e.type===UIElementType.Inventory)),
        [project.uiScreens]
    );
    const systemScreenCount = systemScreens.length;

    const createInventoryScreen = (collectionId?: VNID, screenName = 'Inventory') => {
        const result = reviewTransaction(dispatch, 'Create inventory screen', dispatch => {
            const screenId: VNID = `screen-${Math.random().toString(36).substring(2, 9)}`;
            dispatch({ type: 'ADD_UI_SCREEN', payload: { id: screenId, name: screenName } });
            dispatch({ type: 'UPDATE_UI_SCREEN', payload: { screenId, updates: { category: 'system', showDialogue: false, pauseSceneWhileOpen: true, backdropOpacity: 0.6 } } });
            const grid = createUIElement(UIElementType.Inventory, project) as UIInventoryGridElement | null;
            if (grid && collectionId) { grid.collectionId = collectionId; grid.hideUnowned = false; }
            if(grid){grid.showNames=undefined;grid.showQuantity=undefined;grid.columns=undefined;}
            if (grid) dispatch({ type: 'ADD_UI_ELEMENT', payload: { screenId, element: grid } });
            const closeBtn = createUIElement(UIElementType.Button, project) as any;
            if (closeBtn) {
                closeBtn.name = 'Close'; closeBtn.text = '✕';
                closeBtn.x = 94; closeBtn.y = 6; closeBtn.width = 7; closeBtn.height = 7; closeBtn.anchorX = 0.5; closeBtn.anchorY = 0.5;
                closeBtn.action = { type: UIActionType.None };
                closeBtn.actions = [{ type: UIActionType.ReturnToGame }];
                dispatch({ type: 'ADD_UI_ELEMENT', payload: { screenId, element: closeBtn } });
            }
            return { screenId, elementId: grid?.id };
        });
        if (result) onOpenScreenInEditor?.(result.screenId, result.elementId);
    };

    const createStatMeterScreen = (stat: VNStat) => {
        const result = reviewTransaction(dispatch, 'Create stat meter screen', dispatch => {
            const screenId: VNID = `screen-${Math.random().toString(36).substring(2, 9)}`;
            dispatch({ type: 'ADD_UI_SCREEN', payload: { id: screenId, name: `${stat.name} Meters` } });
            dispatch({ type: 'UPDATE_UI_SCREEN', payload: { screenId, updates: { category: 'system', showDialogue: false, pauseSceneWhileOpen: true, backdropOpacity: 0.6 } } });
            for(const [text,y,height] of [[stat.name,3,7],[stat.description??'',10,5]] as const){
                const heading=createUIElement(UIElementType.Text,project) as any;
                Object.assign(heading,{name:y===3?'Stat title':'Stat description',text,x:5,y,width:80,height,anchorX:0,anchorY:0});dispatch({type:'ADD_UI_ELEMENT',payload:{screenId,element:heading}});
            }
            if(stat.icon){const icon=createUIElement(UIElementType.Image,project) as any;Object.assign(icon,{name:'Stat icon',image:stat.icon,x:86,y:3,width:8,height:10,anchorX:0,anchorY:0});dispatch({type:'ADD_UI_ELEMENT',payload:{screenId,element:icon}});}
            const targets = Object.entries(stat.variableIds);
            let firstMeterId: VNID | undefined;
            targets.forEach(([target, varId], i) => {
                const meter = createUIElement(UIElementType.Meter, project) as UIMeterElement | null;
                if (!meter) return;
                meter.variableId = varId;
                meter.fillColor = stat.color || meter.fillColor;
                meter.name = target === 'global' ? stat.name : (project.characters[target]?.name || stat.name);
                const columns=Math.max(1,Math.ceil(targets.length/7)), col=Math.floor(i/7), row=i%7;
                meter.x = 5+col*90/columns; meter.y = 20 + row * 10; meter.width = 80/columns; meter.height = 6;meter.anchorX=0;meter.anchorY=0;
                const label=createUIElement(UIElementType.Text,project) as any;
                Object.assign(label,{name:meter.name+' label',text:meter.name,x:meter.x,y:meter.y-4,width:meter.width,height:4,anchorX:0,anchorY:0});
                dispatch({type:'ADD_UI_ELEMENT',payload:{screenId,element:label}});
                dispatch({ type: 'ADD_UI_ELEMENT', payload: { screenId, element: meter } });
                if (!firstMeterId) firstMeterId = meter.id;
            });
            const closeBtn = createUIElement(UIElementType.Button, project) as any;
            if (closeBtn) {
                closeBtn.name = 'Close'; closeBtn.text = '✕';
                closeBtn.x = 94; closeBtn.y = 6; closeBtn.width = 7; closeBtn.height = 7; closeBtn.anchorX = 0.5; closeBtn.anchorY = 0.5;
                closeBtn.action = { type: UIActionType.None };
                closeBtn.actions = [{ type: UIActionType.ReturnToGame }];
                dispatch({ type: 'ADD_UI_ELEMENT', payload: { screenId, element: closeBtn } });
            }
            return { screenId, elementId: firstMeterId };
        });
        if (result) onOpenScreenInEditor?.(result.screenId, result.elementId);
    };

    const ConnectedScreens: React.FC<{ links: SystemScreenLink[]; emptyHint: string }> = ({ links, emptyHint }) => (
        <div className="mt-3">
            <h4 className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-1.5">{t('f07.systems.screenUses', 'Screens that display or use this')}</h4>
            {links.length === 0
                ? <p className="text-[11px] text-[var(--text-muted)] italic">{emptyHint}</p>
                : <div className="space-y-1">
                    {links.map(l => (
                        <div key={`${l.screenId}-${l.elementId}`} className="flex items-center gap-2 bg-[var(--bg-secondary)]/40 rounded-lg p-2 border border-transparent hover:border-[var(--border-default)]">
                            <GridIcon className="w-4 h-4 text-[var(--accent-mint)] flex-shrink-0" />
                            <span className="text-sm text-white truncate flex-1">{l.screenName}{l.elementName ? ` / ${l.elementName}` : ''}</span>
                            <button onClick={() => onOpenScreenInEditor?.(l.screenId, l.elementId)} className="flex items-center gap-1 text-xs text-sky-400 hover:text-sky-300"><PencilIcon className="w-3.5 h-3.5" /> {t('systems.editScreen', 'Edit screen')}</button>
                        </div>
                    ))}
                </div>}
        </div>
    );

    const addItem = () => {
        const id = `item-${Math.random().toString(36).substring(2, 9)}`;
        dispatch({ type: 'ADD_ITEM', payload: { id, name: `Item ${items.length + 1}`, scope: 'global', usable: false } });
        setSelectedSystem('items');
        setSelectedItemId(id);
    };
    const update = (itemId: string, updates: Partial<VNItem>) => dispatch({ type: 'UPDATE_ITEM', payload: { itemId, updates } });
    const remove = (itemId: string) => {
        dispatch({ type: 'DELETE_ITEM', payload: { itemId, deleteCountVariable: true } });
        if (selectedItemId === itemId) setSelectedItemId(null);
    };
    const moveItem = (itemId: string, dir: -1 | 1) => {
        const arr = [...items];
        const i = arr.findIndex(x => x.id === itemId);
        const j = i + dir;
        if (i < 0 || j < 0 || j >= arr.length) return;
        [arr[i], arr[j]] = [arr[j], arr[i]];
        projectTransaction(dispatch, 'Reorder items', dispatch => {
            arr.forEach((it, idx) => { if ((it.order ?? -1) !== idx) dispatch({ type: 'UPDATE_ITEM', payload: { itemId: it.id, updates: { order: idx } } }); });
        });
    };

    const stats = useMemo(() => (Object.values(project.stats || {}) as VNStat[]).sort((a, b) => (a.order ?? 0) - (b.order ?? 0)), [project.stats]);
    const selectedStat = selectedStatId ? project.stats?.[selectedStatId] : null;
    const addStat = () => {
        const id = `stat-${Math.random().toString(36).substring(2, 9)}`;
        dispatch({ type: 'ADD_STAT', payload: { id, name: `Stat ${stats.length + 1}`, min: 0, max: 100, defaultValue: 0 } });
        setSelectedSystem('stats');
        setSelectedStatId(id);
    };
    const updateStat = (statId: VNID, updates: Partial<VNStat>) => dispatch({ type: 'UPDATE_STAT', payload: { statId, updates } });
    const removeStat = (statId: VNID) => {
        dispatch({ type: 'DELETE_STAT', payload: { statId, deleteVariables: true } });
        if (selectedStatId === statId) setSelectedStatId(null);
    };
    const setStatCharacters = (statId: VNID, characterIds: VNID[]) => dispatch({ type: 'SET_STAT_CHARACTERS', payload: { statId, characterIds } });
    const allCharacters = useMemo(() => Object.values(project.characters || {}) as any[], [project.characters]);

    const countVar = selected ? project.variables[selected.countVariableId] : null;
    const countVarName = countVar?.name || selected?.name || '';
    const startQty = Number(countVar?.defaultValue ?? 0);
    const setStartQty = (n: number) => {
        if (selected) dispatch({ type: 'UPDATE_VARIABLE', payload: { variableId: selected.countVariableId, updates: { defaultValue: Math.max(0, Math.floor(n) || 0) } } });
    };

    const iconUrlFor = (it: VNItem): string | null =>
        it.icon?.id ? ((project.images[it.icon.id] as any)?.imageUrl || (project.videos?.[it.icon.id] as any)?.videoUrl || null) : null;

    const pui = project.ui || ({} as VNProjectUI);
    const updateUI = (u: Partial<VNProjectUI>) => dispatch({ type: 'UPDATE_UI', payload: u });
    const setItemStartQty = (it: VNItem, n: number) => dispatch({ type: 'UPDATE_VARIABLE', payload: { variableId: it.countVariableId, updates: { defaultValue: Math.max(0, Math.floor(n) || 0) } } });
    const playerSetupTextVars = useMemo(
        () => (Object.values(project.variables || {}) as any[])
            .filter(v => v.type === 'string')
            .sort((a, b) => (a.name || '').localeCompare(b.name || '')),
        [project.variables],
    );
    const usedCategories = useMemo(() => Array.from(new Set(items.map(i => i.category).filter(Boolean))) as string[], [items]);
    const orderedCategories = useMemo(() => {
        const o = pui.inventoryCategoryOrder || [];
        return [...o.filter(c => usedCategories.includes(c)), ...usedCategories.filter(c => !o.includes(c))];
    }, [pui.inventoryCategoryOrder, usedCategories]);
    const moveCategory = (cat: string, dir: -1 | 1) => {
        const arr = [...orderedCategories];
        const i = arr.indexOf(cat); const j = i + dir;
        if (i < 0 || j < 0 || j >= arr.length) return;
        [arr[i], arr[j]] = [arr[j], arr[i]];
        updateUI({ inventoryCategoryOrder: arr });
    };

    const sysBtn = (id: SystemId, icon: React.ReactNode, label: string, badge?: React.ReactNode) => (
        <button onClick={() => { setSelectedSystem(id); setSelectedListId(null); }}
            className={`w-full flex items-center gap-2.5 p-3 rounded-lg text-left transition-all border ${selectedSystem === id ? 'bg-gradient-to-r from-[var(--accent-lavender)]/20 to-transparent border-[var(--accent-lavender)]/50' : 'bg-[var(--bg-secondary)]/40 border-transparent hover:bg-[var(--bg-secondary)]'}`}>
            <span className="text-[var(--accent-lavender)]">{icon}</span>
            <span className="font-medium text-white text-sm flex-1">{label}</span>
            {badge}
        </button>
    );

    return (
        <div className="flex h-full">
            <div style={{ width: 'var(--sidebar-width)' }} className="bg-[var(--bg-primary)] border-r border-[var(--border-subtle)] flex flex-col">
                <div className="p-4 border-b border-[var(--border-subtle)]">
                    <h2 className="text-lg font-bold text-white flex items-center gap-2"><SparklesIcon className="w-5 h-5 text-[var(--accent-lavender)]" /> {t('systems.title', 'Systems')}</h2>
                    <p className="text-xs text-[var(--text-secondary)] mt-1">{t('systems.subtitle', 'Opt-in gameplay mechanics for your project.')}</p>
                    <input className="mt-3 w-full rounded bg-[var(--bg-secondary)] p-2 text-sm" aria-label={t('f07.systems.search','Find items, lists or stats')} placeholder={t('f07.systems.search','Find items, lists or stats')} value={systemSearch} onChange={e=>setSystemSearch(e.target.value)}/>
                </div>
                <div className="p-3 space-y-2 overflow-y-auto">
                    <div>
                        <div className={`w-full flex items-center gap-1.5 p-3 rounded-lg text-left transition-all border ${selectedSystem === 'inventory' && !selectedListId ? 'bg-gradient-to-r from-[var(--accent-lavender)]/20 to-transparent border-[var(--accent-lavender)]/50' : 'bg-[var(--bg-secondary)]/40 border-transparent hover:bg-[var(--bg-secondary)]'}`}>
                            <button onClick={() => setInventoryExpanded(e => !e)} className="text-[var(--text-muted)] hover:text-white flex-shrink-0" title={inventoryExpanded ? t('systems.collapse', 'Collapse') : t('systems.expand', 'Expand')}>
                                {inventoryExpanded ? <ChevronDownIcon className="w-3.5 h-3.5" /> : <ChevronRightIcon className="w-3.5 h-3.5" />}
                            </button>
                            <button onClick={() => { setSelectedSystem('inventory'); setSelectedListId(null); }} className="flex items-center gap-2 flex-1 min-w-0 text-left">
                                <span className="text-[var(--accent-lavender)]"><ArchiveBoxIcon className="w-5 h-5" /></span>
                                <span className="font-medium text-white text-sm flex-1">{t('systems.inventory', 'Inventory')}</span>
                                {systemScreenCount > 0 && <span className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--bg-secondary)] text-[var(--text-secondary)]">{systemScreenCount === 1 ? t('systems.screenBadgeOne', '{{count}} screen', { count: systemScreenCount }) : t('systems.screenBadgeMany', '{{count}} screens', { count: systemScreenCount })}</span>}
                            </button>
                        </div>
                        {inventoryExpanded && (
                            <div className="mt-1 ml-3 pl-2 border-l border-[var(--border-subtle)] space-y-0.5">
                                <button onClick={() => { setSelectedSystem('inventory'); setSelectedListId(null); }}
                                    className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-left text-xs transition-colors ${selectedSystem === 'inventory' && !selectedListId ? 'bg-[var(--accent-lavender)]/15 text-white' : 'text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)]'}`}>
                                    🎒 <span className="flex-1 truncate">{t('systems.playerInventoryRow', 'Player Inventory (all owned items)')}</span>
                                    <span className="text-[9px] text-[var(--text-muted)]">{t('systems.builtIn', 'built-in')}</span>
                                </button>
                                {collections.filter(matchesSearch).map(col => (
                                    <button key={col.id} onClick={() => { setSelectedSystem('inventory'); setSelectedListId(col.id); }}
                                        className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-left text-xs transition-colors ${selectedListId === col.id ? 'bg-[var(--accent-lavender)]/15 text-white' : 'text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)]'}`}>
                                        🗃️ <span className="flex-1 truncate">{col.name}</span>
                                        <span className="text-[9px] text-[var(--text-muted)]">{col.entries.length}</span>
                                    </button>
                                ))}
                                <button onClick={addList} className="w-full flex items-center gap-1.5 px-2 py-1.5 rounded-md text-left text-xs text-sky-400 hover:bg-[var(--bg-secondary)]">
                                    <PlusIcon className="w-3.5 h-3.5" /> {t('systems.newList', 'New list')}
                                </button>
                            </div>
                        )}
                    </div>
                    {sysBtn('items', <GridIcon className="w-5 h-5" />, t('systems.itemsNav', 'Items'),
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--bg-secondary)] text-[var(--text-secondary)]">{items.length}</span>)}
                    {sysBtn('particles', <SparklesIcon className="w-5 h-5" />, t('particleLibrary.title'))}
                    {sysBtn('stats', <AdjustmentsIcon className="w-5 h-5" />, t('systems.statsNav', 'Stats'),
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--bg-secondary)] text-[var(--text-secondary)]">{stats.length}</span>)}
                    {sysBtn('characterCreator', <SparklesIcon className="w-5 h-5" />, t('systems.creatorNav', 'Character Creator & Dress-Up'))}
                    {sysBtn('maps', <GridIcon className="w-5 h-5" />, t('systems.mapsNav', 'Maps & Travel'),
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--bg-secondary)] text-[var(--text-secondary)]">{Object.keys(project.maps || {}).length}</span>)}
                    {sysBtn('phone', <span className="text-base leading-none">📱</span>, t('systems.phoneNav', 'Phone'),
                        project.ui.phoneEnabled
                            ? <span className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--accent-mint)]/20 text-[var(--accent-mint)]">{t('f07.phone.configured', 'Setup added')}</span>
                            : <span className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--bg-secondary)] text-[var(--text-secondary)]">{t('f07.phone.unconfigured', 'No setup yet')}</span>)}
                </div>
            </div>

            {selectedSystem === 'particles' ? <ParticleLibrary/> : selectedSystem === 'phone' ? (
                <div className="flex-1 overflow-y-auto p-6">
                    <div className="max-w-xl">
                        <h3 className="text-lg font-bold text-white flex items-center gap-2">📱 {t('systems.phoneTitle', 'In-Game Phone')}</h3>
                        <p className="text-sm text-[var(--text-secondary)] mt-2 mb-3">{t('systems.phoneIntro', 'A working phone inside your story: texts with photos, voiced calls, contacts, a travel map, a photo gallery, notifications and wallpapers. This quick setup covers the basics — you can restyle every color, font and screen later in')} <b>{t('systems.phoneIntroPath', 'In-Game UI → Phone')}</b>.</p>

                        <PhoneAvailabilityControl disabled={project.ui.phoneDisabled} onChange={phoneDisabled=>dispatch({type:'UPDATE_UI_CONFIG',payload:{key:'phoneDisabled',value:phoneDisabled}})}/>
                        <div className="flex flex-wrap gap-1.5 mb-4">
                            {(() => {
                                const chip = (ok: boolean, label: string) => (
                                    <span key={label} className={`text-[10px] px-2 py-0.5 rounded-full ${ok ? 'bg-[var(--accent-mint)]/20 text-[var(--accent-mint)]' : 'bg-[var(--bg-secondary)] text-[var(--text-muted)]'}`}>{ok ? '✓ ' : ''}{label}</span>
                                );
                                const appBtnCount = (project.ui.phoneButtons || []).filter(b => b.appId).length;
                                const contactCount = (project.ui.phoneContacts || []).length;
                                const wpCount = (project.ui.phoneWallpapers || []).length;
                                return <>
                                    {chip(!!project.ui.phoneEnabled, project.ui.phoneEnabled ? t('f07.phone.configured', 'Setup added') : t('f07.phone.unconfigured', 'No setup yet'))}
                                    {chip(appBtnCount > 0, appBtnCount === 1 ? t('systems.appIconOne', '{{count}} app icon', { count: appBtnCount }) : t('systems.appIconMany', '{{count}} app icons', { count: appBtnCount }))}
                                    {chip(contactCount > 0, contactCount === 1 ? t('systems.contactOne', '{{count}} contact', { count: contactCount }) : t('systems.contactMany', '{{count}} contacts', { count: contactCount }))}
                                    {chip(!!project.ui.phoneMapId, project.ui.phoneMapId ? t('systems.mapAppSet', 'Map app set') : t('systems.noMapApp', 'No map app'))}
                                    {chip(wpCount > 0, wpCount === 1 ? t('systems.wallpaperOne', '{{count}} wallpaper', { count: wpCount }) : t('systems.wallpaperMany', '{{count}} wallpapers', { count: wpCount }))}
                                </>;
                            })()}
                        </div>

                        {phoneApplied ? (
                            <div className="bg-[var(--bg-secondary)]/40 rounded-lg p-4 border border-[var(--accent-mint)]/30">
                                <h4 className="text-sm font-bold text-[var(--accent-mint)]">✓ {t('systems.phoneDone', 'Phone set up')}</h4>
                                <p className="text-xs text-[var(--text-secondary)] mt-1.5">{t('f07.phone.doneSummary', 'Added {{icons}}, {{contacts}} and {{wallpapers}}. Applied the appearance changes shown in your review.', {
                                    icons: phoneApplied.addedButtons === 1 ? t('systems.appIconOne', '{{count}} app icon', { count: 1 }) : t('systems.appIconMany', '{{count}} app icons', { count: phoneApplied.addedButtons }),
                                    contacts: phoneApplied.addedContacts === 1 ? t('systems.contactOne', '{{count}} contact', { count: 1 }) : t('systems.contactMany', '{{count}} contacts', { count: phoneApplied.addedContacts }),
                                    wallpapers: phoneApplied.addedWallpapers === 1 ? t('systems.wallpaperOne', '{{count}} wallpaper', { count: 1 }) : t('systems.wallpaperMany', '{{count}} wallpapers', { count: phoneApplied.addedWallpapers }),
                                })}</p>
                                <div className="flex flex-wrap gap-2 mt-3">
                                    {onOpenInGameUI && <button onClick={onOpenInGameUI} className="px-3 py-1.5 text-xs rounded-lg bg-[var(--accent-lavender)]/20 text-[var(--accent-lavender)] border border-[var(--accent-lavender)]/40 hover:bg-[var(--accent-lavender)]/30">🎨 {t('systems.phoneStyleIt', 'Style it: In-Game UI → Phone')}</button>}
                                    <button onClick={() => { setSelectedSystem('maps'); }} className="px-3 py-1.5 text-xs rounded-lg bg-[var(--accent-lavender)]/20 text-[var(--accent-lavender)] border border-[var(--accent-lavender)]/40 hover:bg-[var(--accent-lavender)]/30">🗺️ {t('systems.phoneAddMap', 'Add a travel map')}</button>
                                    <button onClick={() => setPhoneApplied(null)} className="px-3 py-1.5 text-xs rounded-lg bg-[var(--bg-secondary)] text-[var(--text-secondary)] hover:text-white">{t('systems.phoneRunAgain', 'Run setup again')}</button>
                                </div>
                                <p className="text-[11px] text-[var(--text-muted)] mt-3">{t('systems.phoneDoneHint', 'In your scenes, use the Phone commands (Incoming Text, Make Phone Call, Phone Notification…). Players open the phone with its hotkey, or with a Show Phone command or button action.')}</p>
                            </div>
                        ) : <>
                            <PhonePlaySample project={project}/>
                            <h4 className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-2">{t('systems.phoneStep1', '1 · Look')}</h4>
                            <div className="grid grid-cols-2 gap-2 mb-4">
                                <button onClick={() => setPhonePreset('keep')}
                                    className={`p-2.5 rounded-lg text-left border transition-all ${phonePreset === 'keep' ? 'border-[var(--accent-lavender)] bg-[var(--accent-lavender)]/10' : 'border-[var(--border-subtle)] bg-[var(--bg-secondary)]/40 hover:bg-[var(--bg-secondary)]'}`}>
                                    <div className="text-sm text-white font-medium">{t('systems.phoneKeepLook', 'Keep my current look')}</div>
                                    <div className="text-[11px] text-[var(--text-muted)]">{t('systems.phoneKeepLookHint', 'Only add wiring — no colors touched.')}</div>
                                </button>
                                {(Object.entries(PHONE_STYLE_PRESETS) as Array<[PhoneStylePresetId, typeof PHONE_STYLE_PRESETS.midnight]>).map(([id, p]) => (
                                    <button key={id} onClick={() => setPhonePreset(id)}
                                        className={`p-2.5 rounded-lg text-left border transition-all ${phonePreset === id ? 'border-[var(--accent-lavender)] bg-[var(--accent-lavender)]/10' : 'border-[var(--border-subtle)] bg-[var(--bg-secondary)]/40 hover:bg-[var(--bg-secondary)]'}`}>
                                        <div className="text-sm text-white font-medium flex items-center gap-1.5">
                                            {p.name}
                                            <span className="inline-flex gap-0.5">
                                                {[p.fields.phoneShellColor, p.fields.phoneScreenColor, p.fields.phoneOutgoingBubbleColor].map((c, i) => (
                                                    <span key={i} className="w-3 h-3 rounded-full border border-white/20" style={{ background: c }} />
                                                ))}
                                            </span>
                                        </div>
                                        <div className="text-[11px] text-[var(--text-muted)]">{p.blurb}</div>
                                    </button>
                                ))}
                            </div>

                            <h4 className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-2">{t('systems.phoneStep2', '2 · Home-screen apps')}</h4>
                            <div className="grid grid-cols-2 gap-1.5 mb-1">
                                {PHONE_APP_CHOICES.map(app => {
                                    const already = (project.ui.phoneButtons || []).some(b => b.appId === app.id);
                                    const mapMissing = app.id === 'map' && !project.maps?.[project.ui.phoneMapId??''];
                                    return (
                                        <label key={app.id} className={`flex items-center gap-2 p-2 rounded-lg border text-sm ${already ? 'border-[var(--accent-mint)]/30 bg-[var(--accent-mint)]/5 text-[var(--text-muted)]' : 'border-[var(--border-subtle)] bg-[var(--bg-secondary)]/40 text-white cursor-pointer hover:bg-[var(--bg-secondary)]'}`}>
                                            <input type="checkbox" className="w-4 h-4"
                                                checked={already || phoneApps.has(app.id)}
                                                onChange={e => {
                                                    const checked = e.target.checked;
                                                    setPhoneApps(prev => { const n = new Set(prev); checked ? n.add(app.id) : n.delete(app.id); return n; });
                                                    if (already && !checked) {
                                                        const title = t('systems.phoneRemoveApp', 'Remove {{name}} shortcut', { name: app.label });
                                                        reviewTransaction(dispatch, title, d => removePhoneAppShortcut(app.id, project, d), {
                                                            title,
                                                            explain: t('systems.phoneRemoveReview', 'This removes the selected apps’ home-screen buttons. Messages, contacts, wallpapers and story actions are kept. Check the list below. Cancel changes nothing, and Undo brings the buttons back after applying.'),
                                                            apply: t('common.apply', 'Apply'),
                                                        });
                                                    }
                                                }} />
                                            <span>{PHONE_GLYPHS[app.glyph] || ''} {app.label}</span>
                                            {already && <span className="text-[9px] text-[var(--accent-mint)] ml-auto">✓ {t('systems.phoneAppAdded', 'added')}</span>}
                                            {mapMissing && !already && <span className="text-[9px] text-amber-400 ml-auto" title={t('systems.phoneNeedsMapHint', "Works once a map is assigned as the phone's Map app.")}>{t('systems.phoneNeedsMap', 'needs a map')}</span>}
                                        </label>
                                    );
                                })}
                            </div>
                            <p className="text-[11px] text-[var(--text-muted)] mb-4">{t('f07.phone.appsHint', 'New app buttons follow your current layout (a grid if none is set). Map needs a map chosen, Settings needs wallpapers, and Contacts needs conversations or scene messages.')}</p>
                            <p className="text-xs text-[var(--text-secondary)] mb-4">{t('systems.phoneRemoveHelp', 'Uncheck an app to remove its home-screen button — you’ll review it first. Its content and story actions are kept. To turn off the whole phone, use “Include phone in game” above.')}</p>

                            <h4 className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-2">{t('systems.phoneStep3', '3 · Contacts')}</h4>
                            {Object.keys(project.characters).length === 0
                                ? <p className="text-[11px] text-amber-400 mb-4">{t('systems.phoneNoCharacters', 'No characters yet — add some in the Characters tab and re-run this setup.')}</p>
                                : <div className="max-h-44 overflow-y-auto space-y-1 mb-4 pr-1">
                                    {(Object.values(project.characters) as any[]).map(ch => {
                                        const already = (project.ui.phoneContacts || []).some(c => c.characterId === ch.id);
                                        return (
                                            <label key={ch.id} className={`flex items-center gap-2 p-1.5 rounded-md text-sm ${already ? 'text-[var(--text-muted)]' : 'text-white cursor-pointer hover:bg-[var(--bg-secondary)]'}`}>
                                                <input type="checkbox" className="w-4 h-4" disabled={already}
                                                    checked={already || phoneContactChars.has(ch.id)}
                                                    onChange={e => setPhoneContactChars(prev => { const n = new Set(prev); e.target.checked ? n.add(ch.id) : n.delete(ch.id); return n; })} />
                                                <span className="truncate">{ch.name}</span>
                                                {already && <span className="text-[9px] text-[var(--accent-mint)] ml-auto">✓ {t('systems.phoneAlreadyContact', 'contact')}</span>}
                                            </label>
                                        );
                                    })}
                                </div>}

                            <h4 className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-2">{t('systems.phoneStep4', '4 · Player wallpapers')} <span className="normal-case font-normal">{t('systems.optionalSuffix', '(optional)')}</span></h4>
                            <p className="text-[11px] text-[var(--text-muted)] mb-1.5">{t('systems.phoneWallpapersHint', 'Images the player can pick as their phone wallpaper in the Settings app.')}</p>
                            {(() => {
                                const assets = [...(assetValues(project.backgrounds) as any[]), ...(assetValues(project.images) as any[])];
                                if (assets.length === 0) return <p className="text-[11px] text-[var(--text-muted)] italic mb-4">{t('systems.phoneNoImages', 'No image assets yet — upload backgrounds/images in the Assets tab.')}</p>;
                                return <div className="max-h-44 overflow-y-auto space-y-1 mb-4 pr-1">
                                    {assets.map(a => {
                                        const already = (project.ui.phoneWallpapers || []).some(w => w.image?.id === a.id);
                                        return (
                                            <label key={a.id} className={`flex items-center gap-2 p-1.5 rounded-md text-sm ${already ? 'text-[var(--text-muted)]' : 'text-white cursor-pointer hover:bg-[var(--bg-secondary)]'}`}>
                                                <input type="checkbox" className="w-4 h-4" disabled={already}
                                                    checked={already || phoneWallpaperIds.has(a.id)}
                                                    onChange={e => setPhoneWallpaperIds(prev => { const n = new Set(prev); e.target.checked ? n.add(a.id) : n.delete(a.id); return n; })} />
                                                <span className="truncate">{a.name || a.id}</span>
                                                {already && <span className="text-[9px] text-[var(--accent-mint)] ml-auto">✓ {t('systems.phoneAlreadyWallpaper', 'wallpaper')}</span>}
                                            </label>
                                        );
                                    })}
                                </div>;
                            })()}

                            <button onClick={() => {
                                const result = reviewTransaction(dispatch, 'Set up phone', dispatch => applyPhoneSetup({
                                    stylePreset: phonePreset,
                                    appIds: [...phoneApps],
                                    contactCharacterIds: [...phoneContactChars],
                                    wallpaperImageIds: [...phoneWallpaperIds],
                                }, project, dispatch));
                                if (result) setPhoneApplied(result);
                            }}
                                className="flex items-center justify-center gap-2 px-4 py-2.5 bg-[var(--accent-lavender)]/20 hover:bg-[var(--accent-lavender)]/30 text-[var(--accent-lavender)] rounded-lg font-medium transition-all border border-[var(--accent-lavender)]/40">
                                <SparklesIcon className="w-4 h-4" /> {t('systems.phoneSetupBtn', 'Set up my phone')}
                            </button>
                            <p className="text-[11px] text-[var(--text-muted)] mt-2">{t('f07.phone.rerun', 'Existing icons, contacts and wallpapers are kept. “Keep my style” keeps your look; picking a preset replaces its colors. You’ll review every change before it’s applied.')}</p>
                        </>}
                    </div>
                </div>
            ) : selectedSystem === 'maps' ? (
                <div className="flex-1 overflow-y-auto p-6">
                    <div className="max-w-xl">
                        <h3 className="text-lg font-bold text-white flex items-center gap-2">🗺️ {t('systems.mapsTitle', 'Maps & Travel')}</h3>
                        <div className="text-sm text-[var(--text-secondary)] mt-2 mb-4 flex items-start gap-1.5"><span>{t('systems.mapsShort', 'Clickable travel maps: players tap a location marker to go to that scene.')}</span><HelpTip topic={t('systems.mapsTitle', 'Maps & Travel')}><p>{t('systems.mapsIntro', 'Lock locations behind conditions so the world opens up as the story goes on. Open a map with the Show Map command, a button’s Show Map action, or the phone’s Map app (set it up in In-Game UI → Phone).')}</p></HelpTip></div>
                        <button onClick={() => setShowMapEditor(true)}
                            className="flex items-center justify-center gap-2 px-4 py-2.5 bg-[var(--accent-lavender)]/20 hover:bg-[var(--accent-lavender)]/30 text-[var(--accent-lavender)] rounded-lg font-medium transition-all border border-[var(--accent-lavender)]/40">
                            <SparklesIcon className="w-4 h-4" /> {t('systems.openMapEditor', 'Open the Map Editor')}
                        </button>
                        {Object.keys(project.maps || {}).length > 0 && (
                            <div className="mt-5">
                                <h4 className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-2">{t('systems.mapsInProject', 'Maps in this project')}</h4>
                                <div className="space-y-1.5">
                                    {(Object.values(project.maps || {}) as any[]).map(m => (
                                        <div key={m.id} className="flex items-center gap-2 bg-[var(--bg-secondary)]/40 rounded-lg p-2 border border-transparent hover:border-[var(--border-default)]">
                                            <span className="text-base">🗺️</span>
                                            <span className="text-sm text-white truncate flex-1">{m.name} <span className="text-[var(--text-muted)]">· {m.locations.length === 1 ? t('systems.locationOne', '{{count}} location', { count: 1 }) : t('systems.locationMany', '{{count}} locations', { count: m.locations.length })}</span></span>
                                            {project.ui.phoneMapId === m.id && <span className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--accent-mint)]/20 text-[var(--accent-mint)]">📱 {t('systems.phoneAppBadge', 'phone app')}</span>}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            ) : selectedSystem === 'characterCreator' ? (
                <div className="flex-1 overflow-y-auto p-6">
                    <div className="max-w-xl">
                        <h3 className="text-lg font-bold text-white flex items-center gap-2"><SparklesIcon className="w-5 h-5 text-[var(--accent-lavender)]" /> {t('systems.creatorTitle', 'Character Creator & Dress-Up')}</h3>
                        <div className="text-sm text-[var(--text-secondary)] mt-2 mb-4 flex items-start gap-1.5"><span>{t('systems.creatorShort', 'Let players make their own character, or dress up any story character.')}</span><HelpTip topic={t('systems.creatorTitle', 'Character Creator & Dress-Up')}><p>{t('systems.creatorIntro', 'Players choose, dress up and name their own character, who then appears wherever you use ⟨Player\'s Character⟩. A dress-up screen changes a story character’s look, and the new look carries into your scenes automatically. Guided setup builds the whole screen and connects it for you.')}</p></HelpTip></div>
                        <div className="grid grid-cols-2 gap-2">
                            <button onClick={() => setCreatorWizardMode('player')} disabled={Object.keys(project.characters).length === 0}
                                className="flex items-center justify-center gap-2 px-4 py-2.5 bg-[var(--accent-lavender)]/20 hover:bg-[var(--accent-lavender)]/30 text-[var(--accent-lavender)] rounded-lg font-medium transition-all border border-[var(--accent-lavender)]/40 disabled:opacity-50">
                                🎮 {t('systems.creatorPlayerBtn', 'Player character creator')}
                            </button>
                            <button onClick={() => setCreatorWizardMode('dressup')} disabled={Object.keys(project.characters).length === 0}
                                className="flex items-center justify-center gap-2 px-4 py-2.5 bg-[var(--accent-lavender)]/20 hover:bg-[var(--accent-lavender)]/30 text-[var(--accent-lavender)] rounded-lg font-medium transition-all border border-[var(--accent-lavender)]/40 disabled:opacity-50">
                                🧥 {t('systems.creatorDressupBtn', 'Dress-up for a character')}
                            </button>
                        </div>
                        {Object.keys(project.characters).length === 0 && <p className="text-[11px] text-amber-400 mt-2">{t('systems.creatorNoChars', 'Add at least one character (with layers/outfits) in the Characters tab first.')}</p>}

                        {(project.ui.playerCharacterVarId || dressUpScreens.length > 0) && (
                            <div className="mt-5">
                                <h4 className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-2">{t('systems.inThisProject', 'In this project')}</h4>
                                <div className="space-y-1.5">
                                    {project.ui.playerCharacterVarId && (
                                        <div className="flex items-center gap-2 bg-[var(--bg-secondary)]/40 rounded-lg p-2 border border-transparent hover:border-[var(--border-default)]">
                                            <span className="text-base">🎮</span>
                                            <span className="text-sm text-white truncate flex-1">{t('systems.creatorPlayerRow', 'Player character creator')} <span className="text-[var(--accent-mint)]">✓ {t('systems.creatorConfigured', "⟨Player's Character⟩ configured")}</span></span>
                                            {project.ui.characterCreatorScreenId && project.uiScreens[project.ui.characterCreatorScreenId] && (
                                                <button onClick={() => onOpenScreenInEditor?.(project.ui.characterCreatorScreenId!)} className="flex items-center gap-1 text-xs text-sky-400 hover:text-sky-300"><PencilIcon className="w-3.5 h-3.5" /> {t('systems.editBtn', 'Edit')}</button>
                                            )}
                                        </div>
                                    )}
                                    {dressUpScreens.map(({ screen, customizer, charName }) => (
                                        <div key={screen.id} className="flex items-center gap-2 bg-[var(--bg-secondary)]/40 rounded-lg p-2 border border-transparent hover:border-[var(--border-default)]">
                                            <span className="text-base">🧥</span>
                                            <span className="text-sm text-white truncate flex-1">{screen.name} <span className="text-[var(--text-muted)]">· {charName}</span></span>
                                            <button onClick={() => onOpenScreenInEditor?.(screen.id, customizer.id)} className="flex items-center gap-1 text-xs text-sky-400 hover:text-sky-300"><PencilIcon className="w-3.5 h-3.5" /> {t('systems.editBtn', 'Edit')}</button>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        <div className="mt-6 pt-4 border-t border-[var(--border-subtle)]">
                            <h4 className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-1">{t('systems.playerSetupTitle', 'Player character setup')}</h4>
                            <p className="text-[11px] text-[var(--text-secondary)] mb-3">{t('systems.playerSetupIntro', "Guided setup fills these in. Change them by hand only if you built your own creator screen, or want a second creator to update the same character.")}</p>
                            <div className="space-y-2">
                                <FormField label={t('systems.playerCharVar', "Remembers which character the player picked")}>
                                    <Select value={pui.playerCharacterVarId || ''} onChange={e => updateUI({ playerCharacterVarId: e.target.value || undefined })}>
                                        <option value="">{t('systems.playerSetupNone', 'Not set')}</option>
                                        {playerSetupTextVars.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}
                                    </Select>
                                </FormField>
                                <FormField label={t('systems.playerNameVar', "Remembers the name the player typed")}>
                                    <Select value={pui.playerCharacterNameVarId || ''} onChange={e => updateUI({ playerCharacterNameVarId: e.target.value || undefined })}>
                                        <option value="">{t('systems.playerSetupNone', 'Not set')}</option>
                                        {playerSetupTextVars.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}
                                    </Select>
                                </FormField>
                                <FormField label={t('systems.playerCreatorScreen', "The creator screen the Edit button above opens")}>
                                    <Select value={pui.characterCreatorScreenId || ''} onChange={e => updateUI({ characterCreatorScreenId: e.target.value || undefined })}>
                                        <option value="">{t('systems.playerSetupNone', 'Not set')}</option>
                                        {Object.values(project.uiScreens || {}).map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}
                                    </Select>
                                </FormField>
                                <p className="text-[11px] text-[var(--text-muted)]">{t('systems.playerSetupNote', "Only the first two affect your game — ⟨Player's Character⟩ reads them. The third just tells the Edit button which screen to open.")}</p>
                            </div>
                        </div>

                        <p className="text-[11px] text-[var(--text-muted)] mt-4">{t('systems.creatorTip', "Tip: open a generated screen in-game with a Show Screen command (e.g. at the start of your first scene) or a button's Toggle Screen action. Its Start/Done button closes it and the story continues.")}</p>
                    </div>
                </div>
            ) : selectedSystem === 'items' ? (
                <>
                    <div className="w-72 flex-shrink-0 bg-[var(--bg-primary)] border-r border-[var(--border-subtle)] flex flex-col">
                        <div className="flex items-center justify-between px-3 py-2.5 border-b border-[var(--border-subtle)]">
                            <span className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">{t('systems.itemsPaneTitle', 'Items')}</span>
                            <button onClick={addItem} className="text-sky-400 hover:text-sky-300 text-xs flex items-center gap-1"><PlusIcon className="w-4 h-4" /> {t('systems.addBtn', 'Add')}</button>
                        </div>
                        <div className="flex-1 overflow-y-auto p-2 space-y-1">
                            {items.length === 0 && <p className="text-xs text-[var(--text-muted)] italic px-1 py-2">{t('systems.noItemsYet', 'No items yet. Click "Add" to create one.')}</p>}
                            {items.map((it, idx) => {
                                if(!matchesSearch(it))return null;
                                const url = iconUrlFor(it);
                                return (
                                    <div key={it.id}
                                        className={`group w-full flex items-center gap-1 p-2 rounded-lg transition-colors border ${selectedItemId === it.id ? 'bg-sky-500/15 border-sky-500/50' : 'bg-[var(--bg-secondary)]/40 border-transparent hover:bg-[var(--bg-secondary)]'}`}>
                                        <button onClick={() => setSelectedItemId(it.id)} className="flex items-center gap-2 flex-1 min-w-0 text-left">
                                            <div className="w-8 h-8 rounded bg-[var(--bg-secondary)] flex-shrink-0 overflow-hidden flex items-center justify-center">
                                                {url ? <img src={url} alt="" className="w-full h-full object-cover" /> : <ArchiveBoxIcon className="w-4 h-4 text-[var(--text-muted)]" />}
                                            </div>
                                            <span className="text-sm text-white truncate flex-1">{it.name}</span>
                                            {it.usable && <span className="text-[9px] px-1 rounded bg-emerald-500/20 text-emerald-300">{t('systems.usableBadge', 'usable')}</span>}
                                        </button>
                                        <div className="flex flex-col flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                                            <button onClick={() => moveItem(it.id, -1)} disabled={idx === 0} title={t('systems.moveUp', 'Move up')} className="text-[var(--text-muted)] hover:text-white disabled:opacity-20 leading-none text-[10px] px-1">▲</button>
                                            <button onClick={() => moveItem(it.id, 1)} disabled={idx === items.length - 1} title={t('systems.moveDown', 'Move down')} className="text-[var(--text-muted)] hover:text-white disabled:opacity-20 leading-none text-[10px] px-1">▼</button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    <div className="flex-1 overflow-y-auto bg-[var(--bg-primary)]">
                        {!selected ? (
                            <div className="h-full flex items-center justify-center text-center p-8">
                                <div className="max-w-sm">
                                    <ArchiveBoxIcon className="w-14 h-14 text-slate-700 mx-auto mb-3" />
                                    <h3 className="text-white font-bold mb-1">{t('systems.selectItemTitle', 'Select or add an item')}</h3>
                                    <p className="text-sm text-[var(--text-secondary)]">{t('systems.selectItemHint', 'Items can be given, removed, checked in conditions, and shown in an inventory.')}</p>
                                </div>
                            </div>
                        ) : (
                            <div className="max-w-2xl mx-auto p-5 space-y-3">
                                <div className="flex items-center justify-between">
                                    <h3 className="text-xl font-bold text-white">{selected.name}</h3>
                                    <button onClick={() => remove(selected.id)} className="flex items-center gap-1 text-xs text-red-400 hover:text-red-300 font-medium"><TrashIcon className="w-4 h-4" /> {t('systems.deleteBtn', 'Delete')}</button>
                                </div>

                                <CollapsibleSection title={t('systems.secBasics', 'Basics')} defaultOpen>
                                    <div className="space-y-3">
                                        <FormField label={t('systems.nameLabel', 'Name')}><VariableNameField value={selected.name} onCommit={name => update(selected.id, { name })} /></FormField>
                                        <FormField label={t('systems.descLabel', 'Description (optional)')}><TextArea value={selected.description || ''} onChange={e => update(selected.id, { description: e.target.value })} placeholder={t('systems.itemDescPh', 'Shown in tooltips / detail panes.')} /></FormField>
                                        <AssetSelector label={t('systems.iconLabel', 'Icon')} assetType="images" allowVideo value={selected.icon?.id || null}
                                            onChange={id => update(selected.id, { icon: id ? { type: project.videos?.[id] || (project.images?.[id] as any)?.videoUrl ? 'video' : 'image', id } : null })} />
                                        <div className="grid grid-cols-2 gap-3">
                                            <FormField label={t('systems.categoryLabel', 'Category (optional)')}><TextInput value={selected.category || ''} onChange={e => update(selected.id, { category: e.target.value })} placeholder={t('systems.categoryPh', 'e.g. Consumables')} /></FormField>
                                            <FormField label={t('systems.priceLabel', 'Shop price (optional)')}><TextInput type="number" min={0} step={1} value={selected.price ?? ''} onChange={e => update(selected.id, { price: e.target.value === '' ? undefined : Math.max(0,Math.floor(Number(e.target.value)||0)) })} /></FormField>
                                        </div>
                                    </div>
                                </CollapsibleSection>

                                <CollapsibleSection title={t('systems.secQuantity', 'Quantity & rarity')} defaultOpen>
                                    <div className="space-y-2">
                                        <FormField label={t('systems.startsWith', 'Starts with')}><NumberField mode="required" value={startQty} min={0} step={1} onChange={n => { if (n === undefined) return; if (Number.isFinite(n)) setStartQty(Math.max(0,Math.floor(n))); }} /></FormField>
                                        <p className="text-[11px] text-[var(--text-muted)] -mt-1">{t('systems.startsWithHint', 'How many the player is holding when a new game begins (0 = not in their inventory at the start).')}</p>
                                        <label className="flex items-center gap-2 cursor-pointer pt-1">
                                            <input type="checkbox" checked={!!selected.unique} onChange={e => update(selected.id, { unique: e.target.checked || undefined })} className="w-4 h-4" />
                                            <span className="text-sm text-[var(--text-primary)]">{t('systems.uniqueLabel', 'Unique (owned 0 or 1 — a key item, not stackable)')}</span>
                                        </label>
                                        <p className="text-[11px] text-[var(--text-muted)] bg-[var(--bg-secondary)]/40 rounded-lg p-2.5 mt-1">
                                            {t('systems.countTipA', 'Tip: show how many the player owns by writing')} <span className="font-mono">{'{'}{selected.name}{'}'}</span> {t('systems.countTipB', 'in any dialogue or label, or check the count in conditions.')} <span className="opacity-70">{t('systems.countTipC', "(Advanced: it's stored in the number variable")} <span className="font-mono">{countVarName}</span>.)</span>
                                        </p>
                                    </div>
                                </CollapsibleSection>

                                <CollapsibleSection title={t('systems.secUse', 'Use & interaction')} defaultOpen={!!selected.usable}>
                                    <div className="space-y-2">
                                        <label className="flex items-center gap-2 cursor-pointer">
                                            <input type="checkbox" checked={!!selected.usable} onChange={e => update(selected.id, { usable: e.target.checked })} className="w-4 h-4" />
                                            <span className="text-sm text-[var(--text-primary)]">{t('systems.usableLabel', 'Usable (player can "Use" it from an inventory)')}</span>
                                        </label>
                                        {selected.usable && (
                                            <div className="pl-2 border-l-2 border-[var(--accent-lavender)]/40 space-y-2">
                                                <label className="flex items-center gap-2 cursor-pointer">
                                                    <input type="checkbox" checked={selected.consumeOnUse !== false} onChange={e => update(selected.id, { consumeOnUse: e.target.checked ? undefined : false })} className="w-4 h-4" />
                                                    <span className="text-sm text-[var(--text-primary)]">{t('systems.consumeLabel', 'Using decreases the count by one (consumable)')}</span>
                                                </label>
                                                <p className="text-[11px] text-[var(--text-muted)] -mt-1">{t('systems.consumeHint', 'Uncheck for a reusable item (a tool/key) that runs its effect without being spent.')}</p>
                                                <p className="text-[11px] text-[var(--text-muted)] mb-1">{selected.consumeOnUse !== false ? t('systems.useEffectIntroConsume', "What happens when it's used (the count is decremented automatically):") : t('systems.useEffectIntro', "What happens when it's used:")}</p>
                                                <UIActionsListEditor actions={selected.useEffect || []} project={project} onChange={acts => update(selected.id, { useEffect: acts })} label={t('systems.useEffectLabel', 'Use effect')} />

                                                <label className="flex items-center gap-2 cursor-pointer pt-1">
                                                    <input type="checkbox" checked={!!selected.carryToUse} onChange={e => update(selected.id, { carryToUse: e.target.checked || undefined })} className="w-4 h-4" />
                                                    <span className="text-sm text-[var(--text-primary)]">{t('systems.carryToUseLabel', 'Click and drag to use')}</span>
                                                </label>
                                                <p className="text-[11px] text-[var(--text-muted)] -mt-1">{t('systems.carryToUseHint', 'On: “Use” puts the item on the cursor and closes the inventory. The player then clicks a drop zone to use it there — handy for keys and tools. The effect happens only on a successful drop.')}</p>
                                                {selected.carryToUse && (
                                                    <label className="block">
                                                        <span className="text-xs font-semibold text-[var(--text-secondary)]">{t('systems.dragTagLabel', 'Drag tag')}</span>
                                                        <input
                                                            type="text"
                                                            value={selected.dragTag || ''}
                                                            placeholder={t('systems.dragTagPh', 'e.g. key')}
                                                            onChange={e => update(selected.id, { dragTag: e.target.value || undefined })}
                                                            className="w-full mt-0.5 bg-[var(--bg-primary)] border border-[var(--border-default)] rounded px-2 py-1 text-white text-xs"
                                                        />
                                                        <span className="block text-[11px] text-[var(--text-muted)] mt-0.5">{t('systems.dragTagHint', 'Drop zones whose “Accept objects tagged” matches this word accept this item. Give several items the same tag (e.g. “key”) to make them interchangeable.')}</span>
                                                    </label>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                </CollapsibleSection>

                                <CollapsibleSection title={t('systems.secSlotActions', 'Slot button actions')}>
                                    <p className="text-[11px] text-[var(--text-muted)] mb-1">{t('systems.slotActionsIntro', "Extra actions that run after this item’s Use, Buy or Sell button does its normal job — for example a unique sound, a story flag or a Common Event.")}</p>
                                    <UIActionsListEditor actions={selected.slotButtonActions || []} project={project} onChange={acts => update(selected.id, { slotButtonActions: acts })} label={t('systems.slotActionsLabel', "When this item's button is clicked, also run")} />
                                    <p className="text-[11px] text-[var(--text-muted)] mt-1">{t('systems.slotActionsReplace', "When set, these replace the grid's element-level slot-button actions for this item.")}</p>
                                </CollapsibleSection>

                                <CollapsibleSection title={t('systems.secInvDisplay', 'Inventory display')}>
                                    <label className="flex items-center gap-2 cursor-pointer">
                                        <input type="checkbox" checked={!!selected.hideWhenEmpty} onChange={e => update(selected.id, { hideWhenEmpty: e.target.checked || undefined })} className="w-4 h-4" />
                                        <span className="text-sm text-[var(--text-primary)]">{t('systems.hideWhenEmptyLabel', 'Hide from inventory when the count reaches 0')}</span>
                                    </label>
                                    <p className="text-[11px] text-[var(--text-muted)] mt-1">{t('systems.hideWhenEmptyHint', 'Removes this item from inventory grids once the player has none left, even on grids that show empty slots.')}</p>
                                </CollapsibleSection>
                            </div>
                        )}
                    </div>
                </>
            ) : selectedSystem === 'stats' ? (
                <>
                    <div className="w-72 flex-shrink-0 bg-[var(--bg-primary)] border-r border-[var(--border-subtle)] flex flex-col">
                        <div className="flex items-center justify-between px-3 py-2.5 border-b border-[var(--border-subtle)]">
                            <span className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider">{t('systems.statsPaneTitle', 'Stats')}</span>
                            <button onClick={addStat} className="text-sky-400 hover:text-sky-300 text-xs flex items-center gap-1"><PlusIcon className="w-4 h-4" /> {t('systems.addBtn', 'Add')}</button>
                        </div>
                        <div className="flex-1 overflow-y-auto p-2 space-y-1">
                            {stats.length === 0 && (
                                <div className="text-xs text-[var(--text-muted)] px-1 py-2 space-y-1.5">
                                    <p className="italic">{t('systems.noStatsYet', 'No stats yet.')}</p>
                                    <p>{t('systems.noStatsHint', 'Stats track gameplay numbers — affection, health, XP, reputation. Define one once and it works in conditions, choices, and meters.')}</p>
                                </div>
                            )}
                            {stats.filter(matchesSearch).map(st => (
                                <button key={st.id} onClick={() => setSelectedStatId(st.id)}
                                    className={`w-full flex items-center gap-2 p-2 rounded-lg text-left transition-colors border ${selectedStatId === st.id ? 'bg-sky-500/15 border-sky-500/50' : 'bg-[var(--bg-secondary)]/40 border-transparent hover:bg-[var(--bg-secondary)]'}`}>
                                    <span className="w-3 h-3 rounded-full flex-shrink-0" style={{ background: st.color || 'var(--accent-lavender)' }} />
                                    <span className="text-sm text-white truncate flex-1">{st.name}</span>
                                    <span className="text-[9px] text-[var(--text-muted)]">{st.appliesTo === 'characters' ? ((st.characterIds || []).length === 1 ? t('systems.charBadgeOne', '{{count}} char', { count: 1 }) : t('systems.charBadgeMany', '{{count}} chars', { count: (st.characterIds || []).length })) : t('systems.globalBadge', 'global')}</span>
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="flex-1 overflow-y-auto bg-[var(--bg-primary)]">
                        {!selectedStat ? (
                            <div className="h-full flex items-center justify-center text-center p-8">
                                <div className="max-w-sm">
                                    <AdjustmentsIcon className="w-14 h-14 text-slate-700 mx-auto mb-3" />
                                    <h3 className="text-white font-bold mb-1">{t('systems.selectStatTitle', 'Select or add a stat')}</h3>
                                    <p className="text-sm text-[var(--text-secondary)]">{t('systems.selectStatHint', 'A stat is a number you track, like affection, health or XP — one shared value, or one per character. Change it in choices, check it in conditions and show it with a Meter.')}</p>
                                </div>
                            </div>
                        ) : (
                            <div className="max-w-2xl mx-auto p-5 space-y-4">
                                <div className="flex items-center justify-between">
                                    <h3 className="text-xl font-bold text-white">{selectedStat.name}</h3>
                                    <button onClick={() => removeStat(selectedStat.id)} className="flex items-center gap-1 text-xs text-red-400 hover:text-red-300 font-medium"><TrashIcon className="w-4 h-4" /> {t('systems.deleteBtn', 'Delete')}</button>
                                </div>

                                <FormField label={t('systems.nameLabel', 'Name')}><VariableNameField value={selectedStat.name} onCommit={name => updateStat(selectedStat.id, { name })} /></FormField>
                                <FormField label={t('systems.descLabel', 'Description (optional)')}><TextArea value={selectedStat.description || ''} onChange={e => updateStat(selectedStat.id, { description: e.target.value })} placeholder={t('systems.statDescPh', 'What this stat means in your story.')} /></FormField>
                                <AssetSelector label={t('systems.iconOptLabel', 'Icon (optional)')} assetType="images" allowVideo value={selectedStat.icon?.id || null}
                                    onChange={id => updateStat(selectedStat.id, { icon: id ? { type: project.videos?.[id] || (project.images?.[id] as any)?.videoUrl ? 'video' : 'image', id } : null })} />

                                <div className="grid grid-cols-4 gap-3">
                                    <FormField label={t('systems.minLabel', 'Minimum')}><NumberField mode="required" value={selectedStat.min} onChange={n => { if (n === undefined) return; if (Number.isFinite(n)) updateStat(selectedStat.id, { min: n }); }} /></FormField>
                                    <FormField label={t('systems.maxLabel', 'Maximum')}><NumberField mode="required" value={selectedStat.max} onChange={n => { if (n === undefined) return; if (Number.isFinite(n)) updateStat(selectedStat.id, { max: n }); }} /></FormField>
                                    <FormField label={t('systems.startsAtLabel', 'Starts at')}><NumberField mode="required" value={selectedStat.defaultValue} onChange={n => { if (n === undefined) return; if (Number.isFinite(n)) updateStat(selectedStat.id, { defaultValue: n }); }} /></FormField>
                                    <FormField label={t('systems.meterColorLabel', 'Meter color')}>
                                        <ColorInput value={selectedStat.color || '#a78bfa'} onChange={v => updateStat(selectedStat.id, { color: v })} />
                                    </FormField>
                                </div>

                                <FormField label={t('systems.appliesToLabel', 'Who has this stat?')}>
                                    <Select value={selectedStat.appliesTo} onChange={e => {
                                        const appliesTo = e.target.value as 'global' | 'characters';
                                        if (appliesTo === selectedStat.appliesTo) return;
                                        dispatch({type:'SET_STAT_SCOPE',payload:{statId:selectedStat.id,appliesTo}});
                                    }}>
                                        <option value="global">{t('systems.appliesGlobal', 'One shared value (e.g. money, reputation)')}</option>
                                        <option value="characters">{t('systems.appliesCharacters', 'One value per character (e.g. affection)')}</option>
                                    </Select>
                                </FormField>

                                {selectedStat.appliesTo === 'characters' && (
                                    <div className="pl-2 border-l-2 border-[var(--accent-lavender)]/40 space-y-1.5">
                                        <p className="text-xs font-semibold text-[var(--text-secondary)]">{t('systems.charsWithStat', 'Characters with this stat:')}</p>
                                        {allCharacters.length === 0 && <p className="text-xs text-[var(--text-muted)] italic">{t('systems.noCharsInProject', 'No characters in the project yet — add some in the Characters tab first.')}</p>}
                                        {allCharacters.map(ch => {
                                            const has = (selectedStat.characterIds || []).includes(ch.id);
                                            return (
                                                <label key={ch.id} className="flex items-center gap-2 cursor-pointer">
                                                    <input type="checkbox" checked={has} onChange={e => {
                                                        const cur = selectedStat.characterIds || [];
                                                        setStatCharacters(selectedStat.id, e.target.checked ? [...cur, ch.id] : cur.filter(id => id !== ch.id));
                                                    }} className="w-4 h-4" />
                                                    <span className="text-sm text-[var(--text-primary)]">{ch.name}</span>
                                                </label>
                                            );
                                        })}
                                    </div>
                                )}

                                <div className="text-[11px] text-[var(--text-muted)] bg-[var(--bg-secondary)]/40 rounded-lg p-2.5 mt-2">
                                    {selectedStat.appliesTo === 'global' ? (
                                        <>{t('systems.statVarTipGlobalA', 'Tracked by the number variable')} <span className="font-mono text-[var(--text-secondary)]">{project.variables[selectedStat.variableIds.global]?.name || selectedStat.name}</span>. {t('systems.statVarTipGlobalB', 'Use {{token}} in any text, change it with Set Variable, check it in conditions, or show it with a Meter element.', { token: `{${project.variables[selectedStat.variableIds.global]?.name || selectedStat.name}}` })}</>
                                    ) : (
                                        <>{t('systems.statVarTipCharsA', 'Each character gets their own number variable (e.g.')} <span className="font-mono text-[var(--text-secondary)]">{allCharacters[0]?.name || 'Alice'} — {selectedStat.name}</span>). {t('systems.statVarTipCharsB', 'Use {{token}} in text, change them with Set Variable in choices, check them in conditions, or show them with Meter elements.', { token: `{${allCharacters[0]?.name || 'Alice'} — ${selectedStat.name}}` })}</>
                                    )}
                                </div>

                                <button onClick={() => createStatMeterScreen(selectedStat)}
                                    disabled={Object.keys(selectedStat.variableIds).length === 0}
                                    className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-[var(--accent-mint)]/20 hover:bg-[var(--accent-mint)]/30 text-[var(--accent-mint)] rounded-lg font-medium transition-all border border-[var(--accent-mint)]/40 disabled:opacity-40 disabled:cursor-not-allowed">
                                    <PlusIcon className="w-4 h-4" /> {t('systems.createMeterScreen', 'Create meter screen')}
                                </button>
                                <p className="text-[11px] text-[var(--text-muted)] -mt-2">{selectedStat.appliesTo === 'characters' ? t('systems.meterScreenHintChars', 'Creates a screen with one bar per character and takes you to the UI editor to style it. You can also add a single Meter element to any existing screen.') : t('systems.meterScreenHintGlobal', 'Creates a screen with one bar per value and takes you to the UI editor to style it. You can also add a single Meter element to any existing screen.')}</p>

                                <ConnectedScreens links={findSystemScreenLinks(project, { kind: 'stat', id: selectedStat.id })}
                                    emptyHint={t('systems.statNotShownHint', 'Not displayed anywhere yet — create a meter screen above, or add a Meter element to any screen in the UI editor.')} />
                            </div>
                        )}
                    </div>
                </>
            ) : selectedList ? (
                <div className="flex-1 overflow-y-auto bg-[var(--bg-primary)] p-6">
                    <div className="max-w-2xl space-y-4">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <span className="text-2xl">🗃️</span>
                                <h3 className="text-xl font-bold text-white">{selectedList.name}</h3>
                            </div>
                            <button onClick={() => removeList(selectedList!.id)} className="flex items-center gap-1 text-xs text-red-400 hover:text-red-300 font-medium"><TrashIcon className="w-4 h-4" /> {t('systems.deleteList', 'Delete list')}</button>
                        </div>
                        <p className="text-sm text-[var(--text-secondary)] -mt-2">{selectedList.tracksOwnedItems
                            ? t('systems.listIntroOwned', "The player’s inventory: the items they own, kept in sync with Give, Buy, Use and Sell. Leave the list empty to show everything, or add items to choose which appear.")
                            : t('systems.listIntroStock', "A separate stock, like a shop, library or chest. Each item has its own quantity here, apart from the player’s inventory. Connect a screen’s item grid to this list to show it in-game.")}</p>

                        <FormField label={t('systems.listNameLabel', 'List name')}><VariableNameField value={selectedList.name} onCommit={name => updateList(selectedList!.id, { name })} /></FormField>
                        <FormField label={t('systems.descLabel', 'Description (optional)')}><TextArea value={selectedList.description || ''} onChange={e => updateList(selectedList!.id, { description: e.target.value })} placeholder={t('systems.listDescPh', 'A note for yourself.')} /></FormField>

                        <label className={`flex items-center gap-2 ${selectedList.entries.length === 0 ? 'cursor-pointer' : 'opacity-50 cursor-not-allowed'}`} title={selectedList.entries.length === 0 ? '' : t('systems.removeItemsFirst', 'Remove all items first to change this')}>
                            <input type="checkbox" checked={!!selectedList.tracksOwnedItems} disabled={selectedList.entries.length > 0} onChange={e => updateList(selectedList!.id, { tracksOwnedItems: e.target.checked || undefined })} className="w-4 h-4" />
                            <span className="text-sm text-[var(--text-primary)]">{t('systems.tracksOwnedLabel', "This is the player's inventory (tracks owned items, not a separate shop stock)")}</span>
                        </label>
                        {selectedList.tracksOwnedItems && (
                            <p className="text-[11px] text-[var(--text-muted)] -mt-1">{t('systems.tracksOwnedHint', "Shows how many of each item the player owns, like Player Inventory. Use it for a filtered view, not a separate stock — so currency, selling and restocking are hidden.")}{(Object.values(project.itemCollections || {}) as any[]).filter(c => c.tracksOwnedItems && c.id !== selectedList!.id).length > 0 ? ' ' + t('systems.multiOwnedWarn', '⚠ You have more than one owned-items view — they all show the same global counts.') : ''}</p>
                        )}

                        <button onClick={() => createInventoryScreen(selectedList!.id, selectedList!.name)}
                            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-[var(--accent-mint)]/20 hover:bg-[var(--accent-mint)]/30 text-[var(--accent-mint)] rounded-lg font-medium transition-all border border-[var(--accent-mint)]/40">
                            <PlusIcon className="w-4 h-4" /> {t('systems.buildScreenForList', 'Build a screen for this list')}
                        </button>
                        <p className="text-[11px] text-[var(--text-muted)] mt-1">{t('systems.buildScreenHint', 'Makes a screen with an item grid connected to this list and opens it in the UI editor. To set up items and currency from scratch, use the Create inventory/shop wizard instead.')}</p>

                        <div>
                            <h4 className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-2">{t('systems.itemsInList', 'Items in this list')}</h4>
                            <div className="space-y-1.5">
                                {selectedList.entries.length === 0 && <p className="text-xs text-[var(--text-muted)] italic">{t('systems.noListItems', 'No items yet. Add one below.')}</p>}
                                {selectedList.entries.map(entry => {
                                    const it = project.items?.[entry.itemId];
                                    const isRandom = selectedList!.restock?.amount === 'randomRange';
                                    return (
                                        <div key={entry.itemId} className="flex items-center gap-2 bg-[var(--bg-secondary)]/40 rounded-lg p-2">
                                            <span className="text-sm text-white truncate flex-1">{it?.name || t('systems.deletedItem', '(deleted item)')}</span>
                                            {!selectedList!.tracksOwnedItems && <>
                                                <label className="text-[10px] text-[var(--text-muted)] flex items-center gap-1">{t('systems.entryStart', 'Start')}
                                                    <input type="number" min={0} value={entry.startQty ?? 0} onChange={e => updateEntry(selectedList!.id, entry.itemId, { startQty: Math.max(0, parseInt(e.target.value, 10) || 0) })} className="w-14 bg-[var(--bg-primary)] border border-[var(--border-subtle)] rounded px-1 py-0.5 text-white" />
                                                </label>
                                                <label className="text-[10px] text-[var(--text-muted)] flex items-center gap-1">{isRandom ? t('systems.entryMax', 'Max') : t('systems.entryRestock', 'Restock')}
                                                    <input type="number" min={0} value={entry.restockTo ?? entry.startQty ?? 0} onChange={e => updateEntry(selectedList!.id, entry.itemId, { restockTo: Math.max(0, parseInt(e.target.value, 10) || 0) })} className="w-14 bg-[var(--bg-primary)] border border-[var(--border-subtle)] rounded px-1 py-0.5 text-white" />
                                                </label>
                                                {isRandom && (
                                                    <label className="text-[10px] text-[var(--text-muted)] flex items-center gap-1">{t('systems.entryMin', 'Min')}
                                                        <input type="number" min={0} value={entry.restockMin ?? 0} onChange={e => updateEntry(selectedList!.id, entry.itemId, { restockMin: Math.max(0, parseInt(e.target.value, 10) || 0) })} className="w-14 bg-[var(--bg-primary)] border border-[var(--border-subtle)] rounded px-1 py-0.5 text-white" />
                                                    </label>
                                                )}
                                                <label className="text-[10px] text-[var(--text-muted)] flex items-center gap-1" title={t('systems.entryPriceHint', "Price in this shop (blank = the item's base price)")}>{t('systems.entryPrice', 'Price')}
                                                    <input type="number" min={0} value={entry.price ?? ''} placeholder={String(it?.price ?? 0)} onChange={e => updateEntry(selectedList!.id, entry.itemId, { price: e.target.value === '' ? undefined : Math.max(0, parseInt(e.target.value, 10) || 0) })} className="w-14 bg-[var(--bg-primary)] border border-[var(--border-subtle)] rounded px-1 py-0.5 text-white" />
                                                </label>
                                                <label className="text-[10px] text-[var(--text-muted)] flex items-center gap-1" title={t('systems.infiniteStockHint', "Never runs out — buying doesn't reduce stock")}>
                                                    <input type="checkbox" checked={!!entry.infiniteStock} onChange={e => updateEntry(selectedList!.id, entry.itemId, { infiniteStock: e.target.checked || undefined })} />∞
                                                </label>
                                            </>}
                                            <button onClick={() => removeEntry(selectedList!.id, entry.itemId)} className="text-red-400 hover:text-red-300 flex-shrink-0"><TrashIcon className="w-4 h-4" /></button>
                                        </div>
                                    );
                                })}
                            </div>
                            {(() => {
                                const available = items.filter(it => !selectedList!.entries.some(e => e.itemId === it.id));
                                return (
                                    <div className="mt-2">
                                        <Select value="" onChange={e => { if (e.target.value) addEntry(selectedList!.id, e.target.value); }}>
                                            <option value="">{available.length ? t('systems.addItemToList', '+ Add item to this list…') : t('systems.allItemsAdded', 'All items already added')}</option>
                                            {available.map(it => <option key={it.id} value={it.id}>{it.name}</option>)}
                                        </Select>
                                    </div>
                                );
                            })()}
                        </div>

                        {!selectedList.tracksOwnedItems && (
                        <CollapsibleSection title={t('systems.secShop', 'Shop (buy, sell & restock)')}>
                            <div className="space-y-3">
                                <div className="text-[11px] text-[var(--text-muted)] flex items-start gap-1.5"><span>{t('systems.shopShort', 'Set a currency to turn this list into a shop.')}</span><HelpTip topic={t('systems.shopTopic', 'Making a shop')}><p>{t('systems.shopIntro', 'On a screen, give the shop’s item grid a Buy button, and give the player’s inventory grid a Sell button aimed at this list. Prices come from each item’s Shop price unless you change them above.')}</p></HelpTip></div>
                                <div className="grid grid-cols-2 gap-3">
                                    <FormField label={t('systems.currencyLabel', 'Currency variable')}>
                                        <Select value={selectedList.currencyVariableId || ''} onChange={e => updateList(selectedList!.id, { currencyVariableId: e.target.value || undefined })}>
                                            <option value="">{t('systems.currencyNone', 'None (free / not a shop)')}</option>
                                            {(Object.values(project.variables) as any[]).filter(v => v.type === 'number' && !v.isInternal).map(v => <option key={v.id} value={v.id}>{v.name}</option>)}
                                        </Select>
                                    </FormField>
                                    <FormField label={t('systems.sellRateLabel', 'Sell rate (× price)')}>
                                        <NumberField mode="required" value={selectedList.sellMultiplier} default={0.5} min={0} max={2} step={0.05} onChange={n => { if (n === undefined) return; updateList(selectedList!.id, { sellMultiplier: Math.max(0, n) }); }} />
                                    </FormField>
                                </div>
                                <label className="flex items-center gap-2 cursor-pointer">
                                    <input type="checkbox" checked={!!selectedList.sellRestocksShop} onChange={e => updateList(selectedList!.id, { sellRestocksShop: e.target.checked || undefined })} className="w-4 h-4" />
                                    <span className="text-xs text-[var(--text-primary)]">{t('systems.sellRestocksLabel', "Sold items go back into this shop's stock")}</span>
                                </label>

                                <div className="border-t border-[var(--border-subtle)] pt-3">
                                    <h5 className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-2">{t('systems.restockTitle', 'Restock')}</h5>
                                    {!selectedList.restock ? (
                                        <button onClick={() => updateList(selectedList!.id, { restock: { amount: 'reset', trigger: 'manual' } })} className="text-xs text-sky-400 hover:text-sky-300 flex items-center gap-1"><PlusIcon className="w-3.5 h-3.5" /> {t('systems.addRestockRule', 'Add a restock rule')}</button>
                                    ) : (
                                        <div className="space-y-3 bg-[var(--bg-secondary)]/40 rounded-lg p-3">
                                            <div className="grid grid-cols-2 gap-3">
                                                <FormField label={t('systems.restockAmountLabel', 'Amount')}>
                                                    <Select value={selectedList.restock.amount} onChange={e => updateList(selectedList!.id, { restock: { ...selectedList!.restock!, amount: e.target.value as RestockAmountMode } })}>
                                                        <option value="reset">{t('systems.restockReset', 'Reset to restock amount')}</option>
                                                        <option value="randomRange">{t('systems.restockRandom', 'Random (min–max per item)')}</option>
                                                    </Select>
                                                </FormField>
                                                <FormField label={t('systems.restockTriggerLabel', 'Trigger')}>
                                                    <Select value={selectedList.restock.trigger} onChange={e => updateList(selectedList!.id, { restock: { ...selectedList!.restock!, trigger: e.target.value as RestockTrigger } })}>
                                                        <option value="manual">{t('systems.trigManual', 'Manual (command / button)')}</option>
                                                        <option value="condition">{t('systems.trigCondition', 'Auto when a condition is true')}</option>
                                                        <option value="variableChange">{t('systems.trigVarChange', 'When a variable changes')}</option>
                                                    </Select>
                                                </FormField>
                                            </div>
                                            {selectedList.restock.trigger === 'condition' && (
                                                <div>
                                                    <p className="text-[11px] text-[var(--text-muted)] mb-1">{t('systems.restockCondIntro', 'Restocks once each time these conditions become true:')}</p>
                                                    <ConditionsEditor conditions={selectedList.restock.condition} project={project} onChange={(conds: VNCondition[] | undefined) => updateList(selectedList!.id, { restock: { ...selectedList!.restock!, condition: conds } })} />
                                                </div>
                                            )}
                                            {selectedList.restock.trigger === 'variableChange' && (
                                                <FormField label={t('systems.watchVarLabel', 'Watch variable')}>
                                                    <Select value={selectedList.restock.watchVariableId || ''} onChange={e => updateList(selectedList!.id, { restock: { ...selectedList!.restock!, watchVariableId: e.target.value } })}>
                                                        <option value="">{t('systems.selectVarPh', 'Select a variable…')}</option>
                                                        {Object.values(project.variables).filter((v: any) => !v.isInternal).map((v: any) => <option key={v.id} value={v.id}>{v.name}</option>)}
                                                    </Select>
                                                </FormField>
                                            )}
                                            <div className="flex justify-between items-center">
                                                <p className="text-[10px] text-[var(--text-muted)]">{t('systems.restockManualHint', 'Manual lists restock via the Restock Item List command/action.')}</p>
                                                <button onClick={() => updateList(selectedList!.id, { restock: undefined })} className="text-[11px] text-red-400 hover:text-red-300">{t('systems.removeRule', 'Remove rule')}</button>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </CollapsibleSection>
                        )}

                        <ConnectedScreens links={findSystemScreenLinks(project, { kind: 'collection', id: selectedList.id })}
                            emptyHint={t('systems.listNotShownHint', 'Not displayed anywhere yet — use the create-screen button above, or bind an existing Inventory grid to this list in the UI editor.')} />
                    </div>
                </div>
            ) : (
                <div className="flex-1 overflow-y-auto bg-[var(--bg-primary)] p-6">
                    <div className="max-w-2xl">
                        <div className="flex items-center gap-2 mb-2">
                            <ArchiveBoxIcon className="w-6 h-6 text-[var(--accent-mint)]" />
                            <h3 className="text-xl font-bold text-white">{t('systems.inventory', 'Inventory')}</h3>
                        </div>
                        <div className="text-sm text-[var(--text-secondary)] mb-4 flex items-start gap-1.5"><span>{t('systems.inventoryShort', 'Show players the items they’re carrying.')}</span><HelpTip topic={t('systems.inventoryTopic', 'What an inventory is')}><p>{t('systems.inventoryIntro', 'An inventory is a normal screen (marked System in the UI editor) with an item grid that lays itself out, so you can arrange it like any other screen.')}</p></HelpTip></div>
                        <div className="grid grid-cols-2 gap-3 mb-4">
                            <div className="bg-[var(--bg-secondary)]/40 rounded-lg p-3 text-center">
                                <div className="text-2xl font-bold text-[var(--accent-mint)]">{items.length}</div>
                                <div className="text-xs text-[var(--text-secondary)] mt-0.5">{items.length === 1 ? t('systems.itemsDefinedOne', 'item defined') : t('systems.itemsDefinedMany', 'items defined')}</div>
                            </div>
                            <div className="bg-[var(--bg-secondary)]/40 rounded-lg p-3 text-center">
                                <div className="text-2xl font-bold text-[var(--accent-mint)]">{systemScreenCount}</div>
                                <div className="text-xs text-[var(--text-secondary)] mt-0.5">{systemScreenCount === 1 ? t('systems.invScreensOne', 'inventory screen') : t('systems.invScreensMany', 'inventory screens')}</div>
                            </div>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                            <button onClick={() => setWizardKind('inventory')}
                                className="flex items-center justify-center gap-2 px-4 py-2.5 bg-[var(--accent-mint)]/20 hover:bg-[var(--accent-mint)]/30 text-[var(--accent-mint)] rounded-lg font-medium transition-all border border-[var(--accent-mint)]/40">
                                <SparklesIcon className="w-4 h-4" /> {t('systems.createInventory', 'Create inventory')}
                            </button>
                            <button onClick={() => setWizardKind('shop')}
                                className="flex items-center justify-center gap-2 px-4 py-2.5 bg-[var(--accent-mint)]/20 hover:bg-[var(--accent-mint)]/30 text-[var(--accent-mint)] rounded-lg font-medium transition-all border border-[var(--accent-mint)]/40">
                                <SparklesIcon className="w-4 h-4" /> {t('systems.createShop', 'Create shop')}
                            </button>
                        </div>
                        <p className="text-[11px] text-[var(--text-muted)] mt-1.5">{t('systems.wizardHint', "Guided setup makes items, a currency and a finished screen in three steps. You can restyle the screen afterwards. Open it in-game with a button’s Toggle Screen action.")}</p>
                        <button onClick={() => createInventoryScreen()} className="text-[11px] text-sky-400 hover:text-sky-300 mt-2 flex items-center gap-1">
                            <PlusIcon className="w-3 h-3" /> {t('systems.quickBlankScreen', 'Quick blank screen (empty item grid, no setup)')}
                        </button>

                        {systemScreens.length > 0 && (
                            <div className="mt-4">
                                <h4 className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-2">{t('systems.invScreensTitle', 'Inventory screens')}</h4>
                                <div className="space-y-1.5">
                                    {systemScreens.map(s => (
                                        <div key={s.id} className="flex items-center gap-2 bg-[var(--bg-secondary)]/40 rounded-lg p-2 border border-transparent hover:border-[var(--border-default)]">
                                            <ArchiveBoxIcon className="w-4 h-4 text-[var(--accent-mint)] flex-shrink-0" />
                                            <span className="text-sm text-white truncate flex-1">{s.name}</span>
                                            <button onClick={() => onOpenScreenInEditor?.(s.id)} className="flex items-center gap-1 text-xs text-sky-400 hover:text-sky-300"><PencilIcon className="w-3.5 h-3.5" /> {t('systems.editBtn', 'Edit')}</button>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        <div className="mt-5">
                            <h4 className="text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-2">{t('systems.playerInvSettings', 'Player Inventory settings')}</h4>
                            <div className="space-y-2">
                                <CollapsibleSection title={t('systems.secStartingItems', 'Starting items')}>
                                    {items.length === 0
                                        ? <p className="text-[11px] text-[var(--text-muted)]">{t('systems.noItemsAddInTab', 'No items yet — add them in the Items tab.')}</p>
                                        : <div className="space-y-1">
                                            {items.map(it => { const u = iconUrlFor(it); return (
                                                <div key={it.id} className="flex items-center gap-2">
                                                    {u ? <img src={u} alt="" className="w-6 h-6 object-contain rounded flex-shrink-0" /> : <div className="w-6 h-6 rounded bg-[var(--bg-secondary)] flex-shrink-0" />}
                                                    <span className="text-sm text-[var(--text-primary)] flex-1 truncate">{it.name}</span>
                                                    <input type="number" min={0} value={Number(project.variables[it.countVariableId]?.defaultValue ?? 0)}
                                                        onChange={e => setItemStartQty(it, parseFloat(e.target.value))}
                                                        className="w-16 bg-[var(--bg-primary)] border border-[var(--border-default)] rounded px-2 py-1 text-white text-xs" />
                                                </div>
                                            ); })}
                                        </div>}
                                    <p className="text-[11px] text-[var(--text-muted)] mt-1">{t('systems.startingItemsHint', 'How many of each item the player owns at the start of a new game.')}</p>
                                </CollapsibleSection>

                                <CollapsibleSection title={t('systems.secSortOrder', 'Default sort order')}>
                                    <Select value={(pui.inventoryDefaultSort === 'category' ? 'manual' : (pui.inventoryDefaultSort || 'manual'))} onChange={e => updateUI({ inventoryDefaultSort: e.target.value as VNProjectUI['inventoryDefaultSort'] })}>
                                        <option value="manual">{t('systems.sortManual', 'Manual (your drag order)')}</option>
                                        <option value="alpha">{t('systems.sortAlpha', 'Alphabetical (A–Z)')}</option>
                                    </Select>
                                    <p className="text-[11px] text-[var(--text-muted)] mt-1">{t('systems.sortOrderHint', 'The order of items in player-inventory grids (and inside each group). To sort by category, use Group by category below. Shops and connected lists keep their own order.')}</p>
                                </CollapsibleSection>

                                <CollapsibleSection title={t('systems.secDefaultDisplay', 'Default display')}>
                                    <p className="text-[11px] text-[var(--text-muted)] mb-1">{t('systems.defaultDisplayHint', "Applied to player-inventory grids that haven't overridden the setting; won't change grids you've already configured.")}</p>
                                    <label className="flex items-center gap-2 cursor-pointer text-sm text-[var(--text-primary)]">
                                        <input type="checkbox" checked={pui.inventoryDefaultHideUnowned !== false} onChange={e => updateUI({ inventoryDefaultHideUnowned: e.target.checked })} className="w-4 h-4" /> {t('systems.hideUnowned', 'Hide unowned items')}
                                    </label>
                                    <label className="flex items-center gap-2 cursor-pointer text-sm text-[var(--text-primary)]">
                                        <input type="checkbox" checked={pui.inventoryDefaultShowNames !== false} onChange={e => updateUI({ inventoryDefaultShowNames: e.target.checked })} className="w-4 h-4" /> {t('systems.showNames', 'Show names')}
                                    </label>
                                    <label className="flex items-center gap-2 cursor-pointer text-sm text-[var(--text-primary)]">
                                        <input type="checkbox" checked={pui.inventoryDefaultShowQuantity !== false} onChange={e => updateUI({ inventoryDefaultShowQuantity: e.target.checked })} className="w-4 h-4" /> {t('systems.showQtyBadge', 'Show quantity badge')}
                                    </label>
                                    <FormField label={t('systems.defaultColumns', 'Default columns')}><NumberField mode="required" value={pui.inventoryDefaultColumns} default={4} min={1} max={10} onChange={n => { if (n === undefined) return; updateUI({ inventoryDefaultColumns: Math.max(1, Math.min(10,Math.floor(n))) }); }} /></FormField>
                                </CollapsibleSection>

                                <CollapsibleSection title={t('systems.secCategories', 'Categories & grouping')}>
                                    <label className="flex items-center gap-2 cursor-pointer text-sm text-[var(--text-primary)]">
                                        <input type="checkbox" checked={!!pui.inventoryGroupByCategory} onChange={e => updateUI({ inventoryGroupByCategory: e.target.checked || undefined })} className="w-4 h-4" /> {t('systems.groupByCategory', 'Group items under category headers')}
                                    </label>
                                    {orderedCategories.length === 0
                                        ? <p className="text-[11px] text-[var(--text-muted)] mt-1">{t('systems.noCategoriesHint', "No categories yet — set an item's Category in the Items tab.")}</p>
                                        : <div className="space-y-1 mt-2">
                                            {orderedCategories.map((c, i) => (
                                                <div key={c} className="flex items-center gap-1 bg-[var(--bg-secondary)]/40 rounded px-2 py-1">
                                                    <span className="text-sm text-[var(--text-primary)] flex-1 truncate">{c}</span>
                                                    <button onClick={() => moveCategory(c, -1)} disabled={i === 0} className="text-xs px-1 text-[var(--text-secondary)] hover:text-white disabled:opacity-30">↑</button>
                                                    <button onClick={() => moveCategory(c, 1)} disabled={i === orderedCategories.length - 1} className="text-xs px-1 text-[var(--text-secondary)] hover:text-white disabled:opacity-30">↓</button>
                                                </div>
                                            ))}
                                        </div>}
                                    <p className="text-[11px] text-[var(--text-muted)] mt-1">{t('systems.categoryOrderHint', 'Order categories appear in (uncategorized always last). Grouping shows each category under its own header.')}</p>
                                </CollapsibleSection>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {systemGenerationReview}
            {wizardKind && (
                <SystemWizard
                    key={wizardKind}
                    isOpen
                    kind={wizardKind}
                    project={project}
                    onClose={() => setWizardKind(null)}
                    onGenerate={(result) => {
                        const applied = reviewTransaction(dispatch, 'Create ' + result.kind, dispatch => applySystemWizardResult(result, project, dispatch));
                        if (!applied) return;
                        const { screenId } = applied;
                        setWizardKind(null);
                        if (screenId) onOpenScreenInEditor?.(screenId);
                    }}
                />
            )}

            {showMapEditor && <MapEditor isOpen initialMapId={referenceMapId} onClose={() => setShowMapEditor(false)} />}

            {creatorWizardMode && (
                <CharacterCreatorWizard
                    isOpen
                    project={project}
                    initialMode={creatorWizardMode}
                    onClose={() => setCreatorWizardMode(null)}
                    onGenerate={(result) => {
                        const applied = reviewTransaction(dispatch, 'Create character setup', dispatch => result.kind === 'player'
                            ? applyCharacterCreator(result.config, project, dispatch)
                            : applyDressUp(result.config, project, dispatch));
                        if (!applied) return;
                        const { screenId } = applied;
                        setCreatorWizardMode(null);
                        if (screenId) onOpenScreenInEditor?.(screenId);
                    }}
                />
            )}
        </div>
    );
};

export default SystemsManager;
