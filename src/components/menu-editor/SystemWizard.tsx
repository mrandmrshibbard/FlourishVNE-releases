import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ColorInput } from '../ui/Form';
import { createPortal } from 'react-dom';
import { VNProject } from '../../types/project';
import { VNID } from '../../types';
import { VNItem } from '../../features/items/types';
import { SystemWizardResult, WizardItemSpec, systemWizardIssues } from '../../features/systems/applySystem';
import AssetSelector from '../ui/AssetSelector';
import { SparklesIcon, CheckIcon, ChevronRightIcon, XMarkIcon, PlusIcon, TrashIcon } from '../icons';

interface Props {
    isOpen: boolean;
    kind: 'shop' | 'inventory';
    project: VNProject;
    onClose: () => void;
    onGenerate: (result: SystemWizardResult) => void;
}

type Step = 'basics' | 'items' | 'review';

interface ItemRow extends WizardItemSpec { _rowId: string; }

const rid = () => Math.random().toString(36).substring(2, 9);

const SystemWizard: React.FC<Props> = ({ isOpen, kind, project, onClose, onGenerate }) => {
    const { t } = useTranslation('ui');
    const isShop = kind === 'shop';
    const [step, setStep] = useState<Step>('basics');
    const [screenName, setScreenName] = useState(isShop ? 'Shop' : 'Inventory');
    const [backgroundColor, setBackgroundColor] = useState('#1a102c');
    const [columns, setColumns] = useState(isShop ? 3 : 4);
    const [hideUnowned, setHideUnowned] = useState(true);
    const [addHudButton, setAddHudButton] = useState(false);
    const [inventoryOutput, setInventoryOutput] = useState<'screen' | 'hud' | 'both'>('both');
    const [currencyName, setCurrencyName] = useState('Gold');
    const [currencyVariableId,setCurrencyVariableId]=useState('');
    const [startAmount, setStartAmount] = useState(100);
    const [items, setItems] = useState<ItemRow[]>([]);

    const registryItems = Object.values(project.items || {}) as VNItem[];

    const reset = () => { setStep('basics'); setItems([]); };

    const addNewItem = () => setItems(prev => [...prev, { _rowId: rid(), name: `Item ${prev.length + 1}`, iconAssetId: null, price: isShop ? 50 : undefined, usable: !isShop, unique: false }]);
    const addExisting = (itemId: VNID) => {
        const it = project.items?.[itemId];
        if (!it || items.some(row=>row.itemId===itemId)) return;
        setItems(prev => [...prev, { _rowId: rid(), itemId, name: it.name, iconAssetId: it.icon?.id ?? null, price: undefined, usable: it.usable, unique: it.unique }]);
    };
    const updateItem = (rowId: string, patch: Partial<ItemRow>) => setItems(prev => prev.map(r => r._rowId === rowId ? { ...r, ...patch } : r));
    const removeItem = (rowId: string) => setItems(prev => prev.filter(r => r._rowId !== rowId));

    const makeResult = ():SystemWizardResult => ({
            kind, screenName, backgroundColor, columns,
            hideUnowned: !isShop ? hideUnowned : undefined,
            inventoryOutput: !isShop ? inventoryOutput : undefined,
            currency: isShop ? { name: currencyVariableId ? project.variables[currencyVariableId]?.name || currencyName : currencyName, variableId:currencyVariableId||undefined, startAmount } : undefined,
            items: items.map(({ _rowId, ...spec }) => spec),
            addHudButton: addHudButton && (isShop || inventoryOutput!=='hud'),
        });
    const issues=systemWizardIssues(makeResult(),project);
    const handleGenerate = () => {
        if(issues.length)return;
        onGenerate(makeResult());
        onClose();
        reset();
    };

    if (!isOpen) return null;
    const backdrop = (e: React.MouseEvent) => { if (e.target === e.currentTarget) onClose(); };

    const renderBasics = () => (
        <div className="space-y-4">
            <label className="block">
                <span className="text-sm text-slate-300">{t('sysWizard.screenName', 'Screen name')}</span>
                <input value={screenName} onChange={e => setScreenName(e.target.value)} className="mt-1 w-full bg-slate-800 border border-slate-600 rounded px-3 py-2 outline-none focus:border-purple-500" />
            </label>

            {isShop && (
                <div className="grid grid-cols-3 gap-3 p-3 rounded-lg bg-slate-800/50 border border-slate-700">
                    <label className="block col-span-1"><span className="text-xs text-slate-400">{t('sysWizard.currencyName', 'Currency name')}</span>
                        <input disabled={!!currencyVariableId} value={currencyName} onChange={e => setCurrencyName(e.target.value)} className="mt-1 w-full bg-slate-900 border border-slate-600 rounded px-2 py-1.5 outline-none" /></label>
                    <label className="block col-span-1"><span className="text-xs text-slate-400">{t('f07.wizard.currency','Currency to use')}</span><select className="bg-slate-900 w-full p-2" value={currencyVariableId} onChange={e=>setCurrencyVariableId(e.target.value)}><option value="">{t('f07.wizard.newCurrency','Create new currency')}</option>{Object.values(project.variables).filter((v:any)=>v.type==='number'&&!v.isInternal).map((v:any)=><option key={v.id} value={v.id}>{v.name}</option>)}</select></label>
                    <label className="block col-span-1"><span className="text-xs text-slate-400">{t('sysWizard.startingAmount', 'Starting amount')}</span>
                        <input disabled={!!currencyVariableId} type="number" min={0} step={1} value={currencyVariableId ? Number(project.variables[currencyVariableId]?.defaultValue??0) : startAmount} onChange={e => setStartAmount(parseInt(e.target.value) || 0)} className="mt-1 w-full bg-slate-900 border border-slate-600 rounded px-2 py-1.5 outline-none" /></label>
                </div>
            )}

            <div className="grid grid-cols-2 gap-3">
                <label className="block"><span className="text-xs text-slate-400">{t('sysWizard.columns', 'Columns')}</span>
                    <input type="number" min={1} max={10} step={1} value={columns} onChange={e => setColumns(Math.min(10, Math.max(1, parseInt(e.target.value) || 1)))} className="mt-1 w-full bg-slate-900 border border-slate-600 rounded px-2 py-1.5 outline-none" /></label>
                <label className="block"><span className="text-xs text-slate-400">{t('f07.wizard.panelColor', 'Item panel color')}</span>
                    <ColorInput value={backgroundColor} onChange={v => setBackgroundColor(v)} /></label>
            </div>
            <p className="text-[10px] text-slate-500">{isShop ? t('sysWizard.shopBlurb', 'Builds a shop: an item list with your currency + a bound item grid you can buy from.') : t('sysWizard.invBlurb', 'Builds a player-inventory screen with an item grid (gets your sort / grouping / display settings).')}</p>

            {!isShop && (
                <div>
                    <span className="text-sm text-slate-300">{t('sysWizard.whereLive', 'Where does the inventory live?')}</span>
                    <div className="mt-1 grid grid-cols-3 gap-2">
                        {([
                            { v: 'screen' as const, t: t('sysWizard.outScreen', 'Full screen'), d: t('sysWizard.outScreenDesc', 'Open a dedicated inventory screen') },
                            { v: 'hud' as const, t: t('sysWizard.outHud', 'HUD bar'), d: t('sysWizard.outHudDesc', 'Always-on quick-use strip during play') },
                            { v: 'both' as const, t: t('sysWizard.outBoth', 'Both'), d: t('sysWizard.outBothDesc', 'Screen + HUD bar') },
                        ]).map(o => (
                            <button key={o.v} type="button" onClick={() => setInventoryOutput(o.v)}
                                className={`p-2 rounded-lg border text-left ${inventoryOutput === o.v ? 'border-purple-500 bg-purple-500/10' : 'border-slate-700 hover:border-slate-500'}`}>
                                <div className="text-sm font-medium">{o.t}</div>
                                <div className="text-[10px] text-slate-400">{o.d}</div>
                            </button>
                        ))}
                    </div>
                    <p className="text-[10px] text-slate-500 mt-1">{t('sysWizard.hudBarHint', "Shows the player’s items during play; they can click usable ones to use them. It’s placed on the Game HUD screen (created for you if needed).")}</p>
                </div>
            )}

            <div className="flex justify-end gap-3 pt-3 border-t border-slate-700">
                <button onClick={onClose} className="px-4 py-2 rounded-lg bg-slate-700 hover:bg-slate-600">{t('sysWizard.cancel', 'Cancel')}</button>
                <button onClick={() => setStep('items')} className="px-4 py-2 rounded-lg bg-purple-600 hover:bg-purple-500 flex items-center gap-2">{t('sysWizard.next', 'Next')} <ChevronRightIcon className="w-4 h-4" /></button>
            </div>
        </div>
    );

    const renderItems = () => (
        <div className="space-y-3">
            <p className="text-sm text-slate-400">{t('sysWizard.itemsIntro', 'Define the items. Each becomes a registry item backed by a count variable you can edit later, plus assets you can swap.')} {isShop ? t('sysWizard.itemsIntroShop', 'Prices are paid in your currency.') : t('sysWizard.itemsIntroInv', 'Usable items get a "Use" control that consumes one and runs its effect.')}</p>
            <div className="space-y-2 max-h-[360px] overflow-y-auto pr-1">
                {items.length === 0 && (
                    <p className="text-sm text-slate-500 italic p-3 rounded-lg border border-dashed border-slate-700 text-center">{t('sysWizard.noItems', 'No items yet — use “New item” or “Add existing item” below. Only items you add here are created.')}</p>
                )}
                {items.map((row, i) => (
                    <div key={row._rowId} className="p-3 rounded-lg border border-slate-700 bg-slate-800/50 space-y-2">
                        <div className="flex items-center gap-2">
                            <span className="text-xs text-slate-500 w-5">{i + 1}</span>
                            <input disabled={!!row.itemId} value={row.name} onChange={e => updateItem(row._rowId, { name: e.target.value })} placeholder={t('sysWizard.itemNamePh', 'Item name')} className="flex-1 bg-slate-900 border border-slate-600 rounded px-2 py-1.5 outline-none" />
                            {row.itemId && <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-700/40 text-emerald-300">{t('sysWizard.registryBadge', 'registry')}</span>}
                            <button onClick={() => removeItem(row._rowId)} className="p-1 text-slate-500 hover:text-red-400"><TrashIcon className="w-4 h-4" /></button>
                        </div>
                        <div className="grid grid-cols-2 gap-2 pl-7">
                            {!row.itemId && <AssetSelector label={t('sysWizard.icon', 'Icon')} assetType="images" value={row.iconAssetId ?? null} onChange={id => updateItem(row._rowId, { iconAssetId: id })} />}
                            {isShop && (
                                <label className="block"><span className="text-xs text-slate-400">{t('sysWizard.price', 'Price')}</span>
                                    <input type="number" min={0} step={1} placeholder={row.itemId ? String(project.items?.[row.itemId]?.price??0) : '0'} value={row.price ?? ''} onChange={e => updateItem(row._rowId, { price: e.target.value==='' ? undefined : Number(e.target.value) })} className="mt-1 w-full bg-slate-900 border border-slate-600 rounded px-2 py-1.5 outline-none" /></label>
                            )}
                        </div>
                        <div className="flex gap-4 pl-7 text-sm">
                            {!isShop && (
                                <label className="flex items-center gap-1.5 cursor-pointer"><input disabled={!!row.itemId} type="checkbox" checked={!!row.usable} onChange={e => updateItem(row._rowId, { usable: e.target.checked })} /> {t('sysWizard.usableCheck', 'Usable (consumable)')}</label>
                            )}
                            <label className="flex items-center gap-1.5 cursor-pointer"><input disabled={!!row.itemId} type="checkbox" checked={!!row.unique} onChange={e => updateItem(row._rowId, { unique: e.target.checked })} /> {t('sysWizard.uniqueCheck', 'One-of (unique)')}</label>
                        </div>
                    </div>
                ))}
            </div>
            <div className="flex flex-wrap gap-2">
                <button onClick={addNewItem} className="px-3 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-sm flex items-center gap-1"><PlusIcon className="w-4 h-4" /> {t('sysWizard.newItem', 'New item')}</button>
                {registryItems.length > 0 && (
                    <select onChange={e => { if (e.target.value) { addExisting(e.target.value as VNID); e.target.value = ''; } }} defaultValue="" className="px-2 py-1.5 rounded-lg bg-slate-700 text-sm border border-slate-600">
                        <option value="">{t('sysWizard.addExisting', '+ Add existing item…')}</option>
                        {registryItems.filter(it=>!items.some(row=>row.itemId===it.id)).map(it => <option key={it.id} value={it.id}>{it.name}</option>)}
                    </select>
                )}
            </div>
            <div className="flex justify-between gap-3 pt-3 border-t border-slate-700">
                <button onClick={() => setStep('basics')} className="px-4 py-2 rounded-lg bg-slate-700 hover:bg-slate-600">{t('sysWizard.back', 'Back')}</button>
                <button onClick={() => setStep('review')} disabled={items.length === 0} className="px-4 py-2 rounded-lg bg-purple-600 hover:bg-purple-500 disabled:opacity-50 flex items-center gap-2">{t('sysWizard.next', 'Next')} <ChevronRightIcon className="w-4 h-4" /></button>
            </div>
        </div>
    );

    const renderReview = () => (
        <div className="space-y-4">
            {issues.length>0&&<p role="alert" className="text-amber-300">{t('f07.wizard.invalid','Some entries need fixing: each new item needs its own name (or pick it from the existing list), a new currency needs a name, prices must be whole numbers of 0 or more, and columns must be 1–10.')}</p>}
            <p className="text-sm text-slate-300">{t('f07.wizard.linked','Existing items keep their name, art and use behavior — edit those in Systems → Items. Leave a shop price empty to use the item’s base price.')}</p>
            {!isShop&&inventoryOutput!=='screen'&&<p>{t('f07.wizard.liveHud','A live item grid is added to the game HUD. It uses the selected items and follows their current art, quantities and effects.')}</p>}
            {currencyVariableId&&<p>{t('f07.wizard.keepCurrency','Existing currency keeps its current starting amount and limits.')}</p>}
            <p className="text-sm text-slate-400">{t('sysWizard.reviewIntro', 'Everything below is generated as ordinary screen elements + variables you can freely edit afterward.')}</p>
            <div className="bg-slate-900 rounded-lg p-4 space-y-2 text-sm">
                {(isShop || inventoryOutput !== 'hud') && <Row ok label={t('sysWizard.rowScreen', 'Screen "{{name}}" with an item grid', { name: screenName })} />}
                {isShop && !currencyVariableId && <Row ok label={t('sysWizard.rowCurrency', 'Currency "{{name}}" starting at {{amount}}', { name: currencyName, amount: startAmount })} />}
                <Row ok label={t('sysWizard.rowItems', '{{count}} item(s) → {{fresh}} new registry item(s)', { count: items.length, fresh: items.filter(r => !r.itemId).length })} />
                {!isShop && <Row ok label={hideUnowned ? t('sysWizard.rowOwnedOnly', 'Only owned items shown') : t('sysWizard.rowAllSlots', 'All item slots shown')} />}
                {addHudButton && (isShop || inventoryOutput !== 'hud') && <Row ok label={t('sysWizard.rowHudButton', 'Open-button added to the game HUD')} />}
            </div>
            {!isShop && (
                <label className="flex items-center gap-2 text-sm cursor-pointer"><input type="checkbox" checked={hideUnowned} onChange={e => setHideUnowned(e.target.checked)} /> {t('sysWizard.hideUnownedCheck', "Hide items the player doesn't own")}</label>
            )}
            <label className="flex items-center gap-2 text-sm cursor-pointer"><input type="checkbox" checked={addHudButton && (isShop || inventoryOutput !== 'hud')} onChange={e => setAddHudButton(e.target.checked)} disabled={!isShop && inventoryOutput==='hud'} /> {t('sysWizard.addHudBtnCheck', 'Add an "Open {{name}}" button to the game HUD', { name: screenName })}</label>
            <div className="flex justify-between gap-3 pt-3 border-t border-slate-700">
                <button onClick={() => setStep('items')} className="px-4 py-2 rounded-lg bg-slate-700 hover:bg-slate-600">{t('sysWizard.back', 'Back')}</button>
                <button disabled={issues.length>0} onClick={handleGenerate} className="px-4 py-2 rounded-lg bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 font-semibold flex items-center gap-2"><SparklesIcon className="w-4 h-4" /> {isShop ? t('sysWizard.generateShop', 'Generate Shop') : t('sysWizard.generateInventory', 'Generate Inventory')}</button>
            </div>
        </div>
    );

    return createPortal(
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm" onMouseDown={backdrop}>
            <div className="bg-gradient-to-b from-slate-800 to-slate-900 rounded-xl shadow-2xl w-full max-w-2xl m-4 border border-slate-700">
                <div className="flex items-center justify-between p-4 border-b border-slate-700">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-purple-500/20 rounded-lg"><SparklesIcon className="w-6 h-6 text-purple-400" /></div>
                        <div>
                            <h2 className="text-lg font-semibold text-white">{isShop ? t('sysWizard.titleShop', 'Shop Wizard') : t('sysWizard.titleInventory', 'Inventory Wizard')}</h2>
                            <p className="text-sm text-slate-400">
                                {step === 'basics' && t('sysWizard.step1', 'Step 1: Basics & style')}
                                {step === 'items' && t('sysWizard.step2', 'Step 2: Items')}
                                {step === 'review' && t('sysWizard.step3', 'Step 3: Review & generate')}
                            </p>
                        </div>
                    </div>
                    <button onClick={onClose} className="p-2 hover:bg-slate-700 rounded-lg"><XMarkIcon className="w-5 h-5 text-slate-400" /></button>
                </div>
                <div className="p-6">
                    {step === 'basics' && renderBasics()}
                    {step === 'items' && renderItems()}
                    {step === 'review' && renderReview()}
                </div>
            </div>
        </div>,
        document.body,
    );
};

const Row: React.FC<{ ok?: boolean; label: string }> = ({ label }) => (
    <div className="flex items-center gap-2 text-slate-200"><CheckIcon className="w-4 h-4 text-green-400" /><span>{label}</span></div>
);

export default SystemWizard;
