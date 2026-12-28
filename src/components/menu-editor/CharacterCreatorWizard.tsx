import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { createPortal } from 'react-dom';
import { VNProject } from '../../types/project';
import { VNID } from '../../types';
import { CharacterCreatorConfig, DressUpConfig, DressUpPartChoice } from '../../features/systems/applyCharacterCreator';
import { DetectedOutfitRule, detectOutfitRules } from '../../features/systems/outfitRules';
import { DressUpPartsList, startingParts, type PartConfig } from './DressUpPartsList';
import { SparklesIcon, CheckIcon, XMarkIcon, ChevronRightIcon } from '../icons';


export type UnifiedWizardResult =
    | { kind: 'player'; config: CharacterCreatorConfig }
    | { kind: 'dressup'; config: DressUpConfig };

interface Props {
    isOpen: boolean;
    project: VNProject;
    onClose: () => void;
    onGenerate: (result: UnifiedWizardResult) => void;
    currentScreenId?: VNID;
    initialMode?: 'player' | 'dressup';
}

type Step = 'audience' | 'player' | 'du-character' | 'du-parts' | 'du-rules' | 'du-output';

const CharacterCreatorWizard: React.FC<Props> = ({ isOpen, project, onClose, onGenerate, currentScreenId, initialMode }) => {
    const { t } = useTranslation('ui');
    const characters = Object.values(project.characters || {}) as any[];

    const [step, setStep] = useState<Step>(initialMode === 'player' ? 'player' : initialMode === 'dressup' ? 'du-character' : 'audience');

    const [screenName, setScreenName] = useState(() => t('charCreatorWizard.defaultScreenName', 'Character Creator'));
    const [selected, setSelected] = useState<Set<VNID>>(() => new Set(characters.slice(0, 1).map(c => c.id)));
    const [customize, setCustomize] = useState(true);
    const [includeName, setIncludeName] = useState(true);
    const [namePrompt, setNamePrompt] = useState(() => t('charCreatorWizard.defaultNamePrompt', 'Your name:'));
    const [hideNonFitting, setHideNonFitting] = useState(true);
    const [screenMode, setScreenMode] = useState<'shared' | 'perCharacter'>('shared');

    const [partsBy, setPartsBy] = useState<Record<VNID, Record<VNID, PartConfig>>>({});
    const partsFor = (id: VNID): Record<VNID, PartConfig> => partsBy[id] ?? startingParts(project.characters[id]);
    const setPart = (id: VNID, layerId: VNID, patch: Partial<PartConfig>) => setPartsBy(prev => {
        const parts = prev[id] ?? startingParts(project.characters[id]);
        return { ...prev, [id]: { ...parts, [layerId]: { ...parts[layerId], ...patch } } };
    });
    const included = (id: VNID) => (Object.entries(partsFor(id)) as [VNID, PartConfig][]).filter(([, p]) => p.include);
    const choicesFor = (id: VNID): DressUpPartChoice[] => included(id).map(([layerId, p]) => ({ layerId, label: p.label, pickerStyle: p.pickerStyle }));

    const [duCharId, setDuCharId] = useState<VNID | null>(null);
    const [duAccepted, setDuAccepted] = useState<Set<string>>(new Set());
    const [duOutput, setDuOutput] = useState<'new' | 'current'>('new');
    const [duScreenName, setDuScreenName] = useState('');

    const duChar = duCharId ? project.characters[duCharId] : null;
    const duParts = useMemo(() => duCharId ? partsFor(duCharId) : {}, [duCharId, partsBy, project.characters]);

    const duRules = useMemo<DetectedOutfitRule[]>(() => {
        if (!duChar) return [];
        return detectOutfitRules(duChar).filter(r => duParts[r.targetLayerId]?.include && duParts[r.dependsLayerId]?.include);
    }, [duChar, duParts]);

    if (!isOpen) return null;
    const backdrop = (e: React.MouseEvent) => { if (e.target === e.currentTarget) onClose(); };

    const toggleChar = (id: VNID) => setSelected(prev => {
        const next = new Set(prev);
        if (next.has(id)) next.delete(id); else next.add(id);
        return next;
    });
    const offeredIds = characters.filter(c => selected.has(c.id)).map(c => c.id);
    const canGeneratePlayer = offeredIds.length > 0;
    const dressUp = customize && offeredIds.some(id => included(id).length > 0);
    const generatePlayer = () => {
        if (!canGeneratePlayer) return;
        onGenerate({ kind: 'player', config: {
            screenName: screenName.trim() || t('charCreatorWizard.defaultScreenName', 'Character Creator'),
            offeredCharacterIds: offeredIds,
            customize,
            parts: Object.fromEntries(offeredIds.map(id => [id, choicesFor(id)])),
            includeName,
            namePrompt: includeName ? namePrompt : undefined,
            hideNonFitting,
            screenMode,
        } });
        onClose();
    };

    const pickDuCharacter = (id: VNID) => {
        setDuCharId(id);
        const ch = project.characters[id];
        setDuScreenName(t('charCreatorWizard.dressUpScreenName', '{{name}} Dress-Up', { name: ch?.name || t('charCreatorWizard.characterFallback', 'Character') }));
        setDuAccepted(new Set());
    };
    const duIncludedCount = duCharId ? included(duCharId).length : 0;
    const enterRulesStep = () => {
        setDuAccepted(new Set(duRules.map(r => r.id)));
        setStep(duRules.length > 0 ? 'du-rules' : 'du-output');
    };
    const generateDressUp = () => {
        if (!duChar || duIncludedCount === 0) return;
        onGenerate({ kind: 'dressup', config: {
            characterId: duChar.id,
            screenName: duScreenName.trim() || t('charCreatorWizard.dressUpScreenName', '{{name}} Dress-Up', { name: duChar.name }),
            target: duOutput === 'current' && currentScreenId ? { kind: 'existing-screen', screenId: currentScreenId } : { kind: 'new-screen' },
            layers: choicesFor(duChar.id),
            acceptedRules: duRules.filter(r => duAccepted.has(r.id)),
        } });
        onClose();
    };

    const subtitle: Record<Step, string> = {
        'audience': t('charCreatorWizard.subAudience', 'Who will use this?'),
        'player': t('charCreatorWizard.subPlayer', 'Player character creator — choose, dress up, and name.'),
        'du-character': t('charCreatorWizard.subDuCharacter', 'Dress-up · Step 1: Pick the character'),
        'du-parts': t('charCreatorWizard.subDuParts', 'Dress-up · Step 2: What can players change?'),
        'du-rules': t('charCreatorWizard.subDuRules', 'Dress-up · Step 3: Smart fit rules'),
        'du-output': t('charCreatorWizard.subDuOutput', 'Dress-up · Step 4: Where should this go?'),
    };


    const renderAudience = () => (
        <div className="space-y-3">
            <button onClick={() => setStep('player')} className="w-full text-left bg-slate-800/60 hover:bg-slate-800 border border-slate-600/60 hover:border-purple-500/60 rounded-xl p-4 transition-colors">
                <div className="text-base font-semibold text-white">🎮 {t('charCreatorWizard.audiencePlayer', "The player's own character")}</div>
                <p className="text-sm text-slate-400 mt-1">{t('charCreatorWizard.audiencePlayerDesc', "Players pick who they'll play as, dress them up, and type a name. Your story can then show them and speak as ⟨Player's Character⟩ anywhere.")}</p>
            </button>
            <button onClick={() => setStep('du-character')} className="w-full text-left bg-slate-800/60 hover:bg-slate-800 border border-slate-600/60 hover:border-purple-500/60 rounded-xl p-4 transition-colors">
                <div className="text-base font-semibold text-white">🧥 {t('charCreatorWizard.audienceDressup', 'A story character (dress-up)')}</div>
                <p className="text-sm text-slate-400 mt-1">{t('charCreatorWizard.audienceDressupDesc', 'A dress-up screen for any character. Players change hair, outfits and more — and the character wears their new look in your scenes automatically.')}</p>
            </button>
            {characters.length === 0 && (
                <p className="text-sm text-amber-400 bg-amber-400/10 rounded-lg p-3">{t('charCreatorWizard.noCharsWarn', 'You have no characters yet. Create at least one character (with layers/outfits) in the Characters tab first.')}</p>
            )}
        </div>
    );

    const renderPlayer = () => (
        <div className="space-y-5">
            {characters.length === 0 && (
                <p className="text-sm text-amber-400 bg-amber-400/10 rounded-lg p-3">{t('charCreatorWizard.noCharsWarn', 'You have no characters yet. Create at least one character (with layers/outfits) in the Characters tab first.')}</p>
            )}
            <label className="block">
                <span className="text-sm text-slate-300">{t('charCreatorWizard.screenName', 'Screen name')}</span>
                <input value={screenName} onChange={e => setScreenName(e.target.value)} className="mt-1 w-full bg-slate-800 border border-slate-600 rounded px-3 py-2 outline-none focus:border-purple-500" />
            </label>
            <div>
                <span className="text-sm text-slate-300">{t('charCreatorWizard.chooseFrom', 'Characters the player can choose from')}</span>
                <p className="text-[11px] text-slate-500 mb-2">{t('charCreatorWizard.chooseFromHint', 'Pick one for a single fixed protagonist, or several to let the player choose. Each keeps its own outfits.')}</p>
                <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                    {characters.map(c => (
                        <label key={c.id} className="flex items-center gap-2 text-sm cursor-pointer bg-slate-800/50 rounded-lg px-3 py-2 hover:bg-slate-800">
                            <input type="checkbox" checked={selected.has(c.id)} onChange={() => toggleChar(c.id)} className="w-4 h-4" />
                            <span className="flex-1 text-white">{c.name}</span>
                            <span className="text-[10px] text-slate-500">{Object.keys(c.layers || {}).length === 1 ? t('charCreatorWizard.layerOne', '{{count}} layer', { count: 1 }) : t('charCreatorWizard.layerMany', '{{count}} layers', { count: Object.keys(c.layers || {}).length })}</span>
                        </label>
                    ))}
                </div>
            </div>
            <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input type="checkbox" checked={customize} onChange={e => setCustomize(e.target.checked)} className="w-4 h-4" />
                <span className="text-slate-200">{t('charCreatorWizard.customizeCheck', 'Let players customize the outfit')}</span>
                <span className="text-[11px] text-slate-500">{t('charCreatorWizard.customizeHint', '(adds a dress-up Customizer for each character)')}</span>
            </label>
            {customize && offeredIds.length > 0 && (
                <div className="ml-6 space-y-2">
                    <span className="text-sm text-slate-300">{t('charCreatorWizard.partsTitle', 'What can players change?')}</span>
                    {offeredIds.map(id => {
                        const names = included(id).map(([, p]) => p.label).join(', ');
                        return (
                            <details key={id} open={offeredIds.length === 1 || undefined} className="rounded-lg border border-slate-700 px-3 py-2">
                                <summary className="cursor-pointer text-sm text-slate-200">
                                    {project.characters[id].name}: <span className={names ? 'text-slate-400' : 'text-amber-400'}>{names || t('charCreatorWizard.partsNone', 'nothing checked, so no dress-up')}</span>
                                </summary>
                                <div className="mt-2 max-h-72 overflow-y-auto pr-1">
                                    <DressUpPartsList project={project} character={project.characters[id]} parts={partsFor(id)} onChange={(layerId, patch) => setPart(id, layerId, patch)} />
                                </div>
                            </details>
                        );
                    })}
                </div>
            )}
            {customize && (
                <label className="flex items-center gap-2 text-sm cursor-pointer ml-6">
                    <input type="checkbox" checked={hideNonFitting} onChange={e => setHideNonFitting(e.target.checked)} className="w-4 h-4" />
                    <span className="text-slate-200">{t('charCreatorWizard.hideNonFitting', "Hide pieces that don't fit (recommended)")}</span>
                    <span className="text-[11px] text-slate-500">{t('charCreatorWizard.hideNonFittingHint', '(reads your art file names, e.g. jacket_slim only with body_slim)')}</span>
                </label>
            )}
            {customize && offeredIds.length > 1 && (
                <div className="ml-6">
                    <span className="text-sm text-slate-300">{t('charCreatorWizard.screenModeLabel', 'Where does the dress-up happen?')}</span>
                    <div className="mt-1 grid grid-cols-2 gap-2">
                        {([
                            { v: 'shared' as const, title: t('charCreatorWizard.screenModeShared', 'One shared screen'), desc: t('charCreatorWizard.screenModeSharedDesc', 'Pick and dress up in one place; only the chosen character’s options show.') },
                            { v: 'perCharacter' as const, title: t('charCreatorWizard.screenModePer', 'A screen each'), desc: t('charCreatorWizard.screenModePerDesc', 'Picking opens that character’s own screen — style them separately.') },
                        ]).map(o => (
                            <button key={o.v} type="button" onClick={() => setScreenMode(o.v)}
                                className={`p-2 rounded-lg border text-left ${screenMode === o.v ? 'border-purple-500 bg-purple-500/10' : 'border-slate-700 hover:border-slate-500'}`}>
                                <div className="text-sm font-medium">{o.title}</div>
                                <div className="text-[10px] text-slate-400">{o.desc}</div>
                            </button>
                        ))}
                    </div>
                </div>
            )}
            <div className="space-y-2">
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                    <input type="checkbox" checked={includeName} onChange={e => setIncludeName(e.target.checked)} className="w-4 h-4" />
                    <span className="text-slate-200">{t('charCreatorWizard.includeName', 'Let players name their character')}</span>
                    <span className="text-[11px] text-slate-500">{t('charCreatorWizard.includeNameHint', '(shown as the speaker name in dialogue)')}</span>
                </label>
                {includeName && (
                    <input value={namePrompt} onChange={e => setNamePrompt(e.target.value)} placeholder={t('charCreatorWizard.namePromptPh', 'Name prompt (e.g. Your name:)')} className="w-full bg-slate-800 border border-slate-600 rounded px-3 py-2 text-sm outline-none focus:border-purple-500" />
                )}
            </div>
            <div className="bg-slate-800/40 rounded-lg p-3 text-[11px] text-slate-400 leading-relaxed">
                <b className="text-slate-300">{t('charCreatorWizard.howItRuns', 'How it runs:')}</b> {t('charCreatorWizard.howItRunsBody', "the Start button closes the creator screen, which saves the player’s choices and moves the story on. To open the screen, add a Show Screen command for it (or a button with a Toggle Screen action) — for example at the start of your first scene, or on your title’s New Game button.")}
            </div>
            <div className="bg-slate-900 rounded-lg p-4 space-y-2 text-sm">
                <Row label={t('charCreatorWizard.rowScreen', 'Screen "{{name}}"', { name: screenName || t('charCreatorWizard.defaultScreenName', 'Character Creator') })} />
                <Row label={t('charCreatorWizard.rowPicksFrom', 'Player picks from {{count}} character(s)', { count: offeredIds.length })} />
                {dressUp && <Row label={t('charCreatorWizard.rowCustomizer', 'Dress-up Customizer per character (outfit remembered)')} />}
                {dressUp && offeredIds.length > 1 && screenMode === 'perCharacter' && <Row label={t('charCreatorWizard.rowPerScreen', 'A separate dress-up screen per character, wired up')} />}
                {dressUp && hideNonFitting && <Row label={t('charCreatorWizard.rowHidden', "Pieces that don't fit are hidden automatically")} />}
                {includeName && <Row label={t('charCreatorWizard.rowNameEntry', 'Name entry → shown as the speaker name in dialogue')} />}
                <Row label={t('charCreatorWizard.rowWired', "⟨Player's Character⟩ is wired up automatically")} />
            </div>
        </div>
    );

    const renderDuCharacter = () => (
        <div className="space-y-3">
            {characters.length === 0 && (
                <p className="text-sm text-amber-400 bg-amber-400/10 rounded-lg p-3">{t('charCreatorWizard.noCharsWarn', 'You have no characters yet. Create at least one character (with layers/outfits) in the Characters tab first.')}</p>
            )}
            <div className="grid grid-cols-2 gap-2 max-h-72 overflow-y-auto pr-1">
                {characters.map(c => {
                    const layerCount = Object.keys(c.layers || {}).length;
                    const pieceCount = (Object.values(c.layers || {}) as any[]).reduce((n, l) => n + Object.keys(l.assets || {}).length, 0);
                    const isSel = duCharId === c.id;
                    return (
                        <button key={c.id} onClick={() => pickDuCharacter(c.id)}
                            className={`text-left rounded-xl p-3 border transition-colors ${isSel ? 'bg-purple-500/20 border-purple-500/60' : 'bg-slate-800/60 border-slate-600/60 hover:bg-slate-800'}`}>
                            <div className="font-semibold text-white text-sm truncate">{c.name}</div>
                            <div className="text-[11px] text-slate-400 mt-0.5">{layerCount === 1 ? t('charCreatorWizard.layerOne', '{{count}} layer', { count: 1 }) : t('charCreatorWizard.layerMany', '{{count}} layers', { count: layerCount })} · {t('charCreatorWizard.piecesOfArt', '{{count}} piece(s) of art', { count: pieceCount })}</div>
                        </button>
                    );
                })}
            </div>
            {duChar && Object.keys(duChar.layers || {}).length === 0 && (
                <p className="text-sm text-amber-400 bg-amber-400/10 rounded-lg p-3">{t('charCreatorWizard.noLayersWarn', '"{{name}}" has no layers yet — there\'d be nothing to dress up. Add layers (Hair, Outfit…) with art in the Characters tab first.', { name: duChar.name })}</p>
            )}
        </div>
    );

    const renderDuParts = () => (
        <div className="space-y-2">
            <p className="text-[11px] text-slate-500">{t('charCreatorWizard.partsIntro', 'Each checked part becomes a picker players can use. Give it the label players will see.')}</p>
            <div className="max-h-80 overflow-y-auto pr-1">
                {duChar && <DressUpPartsList project={project} character={duChar} parts={duParts} onChange={(layerId, patch) => setPart(duChar.id, layerId, patch)} />}
            </div>
            {duIncludedCount === 0 && <p className="text-sm text-amber-400">{t('charCreatorWizard.checkOnePart', 'Check at least one part players can change.')}</p>}
        </div>
    );

    const renderDuRules = () => {
        const byLayer = new Map<VNID, DetectedOutfitRule[]>();
        duRules.forEach(r => { const l = byLayer.get(r.targetLayerId) || []; l.push(r); byLayer.set(r.targetLayerId, l); });
        return (
            <div className="space-y-3">
                <div>
                    <h3 className="text-sm font-semibold text-white">{t('charCreatorWizard.rulesTitle', 'Some pieces look like they only fit certain choices')}</h3>
                    <p className="text-[11px] text-slate-400 mt-1">{t('charCreatorWizard.rulesIntro', "We matched pieces using your art file names. Checked rules hide a piece when it wouldn’t fit. You can change this later in the Customizer’s Properties.")}</p>
                </div>
                <div className="flex gap-2">
                    <button onClick={() => setDuAccepted(new Set(duRules.map(r => r.id)))} className="px-2.5 py-1 rounded-lg bg-slate-700 hover:bg-slate-600 text-xs">{t('charCreatorWizard.checkAll', 'Check all')}</button>
                    <button onClick={() => setDuAccepted(new Set())} className="px-2.5 py-1 rounded-lg bg-slate-700 hover:bg-slate-600 text-xs">{t('charCreatorWizard.uncheckAll', 'Uncheck all')}</button>
                </div>
                <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
                    {[...byLayer.entries()].map(([layerId, rules]) => (
                        <div key={layerId}>
                            <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wide mb-1">{duParts[layerId]?.label || rules[0].targetLayerName}</div>
                            <div className="space-y-1">
                                {rules.map(r => (
                                    <label key={r.id} className="flex items-start gap-2 text-sm cursor-pointer bg-slate-800/50 rounded-lg px-3 py-2 hover:bg-slate-800">
                                        <input type="checkbox" checked={duAccepted.has(r.id)}
                                            onChange={e => setDuAccepted(prev => { const next = new Set(prev); if (e.target.checked) next.add(r.id); else next.delete(r.id); return next; })}
                                            className="w-4 h-4 mt-0.5" />
                                        <span className="text-slate-200 leading-snug">
                                            {t('charCreatorWizard.ruleShow', 'Show')} <b className="text-white">"{r.targetAssetName}"</b> {t('charCreatorWizard.ruleOnlyWhen', 'only when')} <b className="text-white">{duParts[r.dependsLayerId]?.label || r.dependsLayerName}</b> {t('charCreatorWizard.ruleIs', 'is')} {r.dependsAssetNames.map((n, i) => (
                                                <React.Fragment key={i}>{i > 0 && <span className="text-slate-400"> {t('charCreatorWizard.ruleOr', 'or')} </span>}<b className="text-white">"{n}"</b></React.Fragment>
                                            ))}
                                        </span>
                                    </label>
                                ))}
                            </div>
                        </div>
                    ))}
                </div>
                <p className="text-[11px] text-slate-500">{t('charCreatorWizard.uncheckedAvailable', 'Unchecked pieces are always available.')}</p>
            </div>
        );
    };

    const renderDuOutput = () => (
        <div className="space-y-4">
            <div className="space-y-2">
                <label className={`flex items-start gap-2 rounded-xl border p-3 cursor-pointer ${duOutput === 'new' ? 'bg-purple-500/15 border-purple-500/60' : 'bg-slate-800/50 border-slate-600/60'}`}>
                    <input type="radio" name="du-out" checked={duOutput === 'new'} onChange={() => setDuOutput('new')} className="mt-1" />
                    <span>
                        <span className="text-sm font-semibold text-white block">{t('charCreatorWizard.outNew', 'A new, ready-to-use screen')}</span>
                        <span className="text-[11px] text-slate-400">{t('charCreatorWizard.outNewDesc', 'Open it with a Show Screen command in any scene. When the player clicks Done, the story continues with the new outfit.')}</span>
                    </span>
                </label>
                {duOutput === 'new' && (
                    <input value={duScreenName} onChange={e => setDuScreenName(e.target.value)} placeholder={t('charCreatorWizard.screenName', 'Screen name')} className="w-full bg-slate-800 border border-slate-600 rounded px-3 py-2 text-sm outline-none focus:border-purple-500" />
                )}
                {currentScreenId && (
                    <label className={`flex items-start gap-2 rounded-xl border p-3 cursor-pointer ${duOutput === 'current' ? 'bg-purple-500/15 border-purple-500/60' : 'bg-slate-800/50 border-slate-600/60'}`}>
                        <input type="radio" name="du-out" checked={duOutput === 'current'} onChange={() => setDuOutput('current')} className="mt-1" />
                        <span>
                            <span className="text-sm font-semibold text-white block">{t('charCreatorWizard.outCurrent', "Drop it onto the screen I'm editing now")}</span>
                            <span className="text-[11px] text-slate-400">{t('charCreatorWizard.outCurrentDesc', 'Adds the configured Customizer to "{{name}}" — position and style it like any element.', { name: project.uiScreens?.[currentScreenId]?.name || t('charCreatorWizard.thisScreen', 'this screen') })}</span>
                        </span>
                    </label>
                )}
            </div>
            <div className="bg-slate-900 rounded-lg p-4 space-y-2 text-sm">
                <Row label={t('charCreatorWizard.rowDressupFor', 'Dress-up for {{name}}', { name: duChar?.name || '—' })} />
                <Row label={t('charCreatorWizard.rowCanChange', 'Players can change: {{parts}}', { parts: (Object.values(duParts) as PartConfig[]).filter(p => p.include).map(p => p.label).join(', ') || '—' })} />
                {duAccepted.size > 0 && <Row label={t('charCreatorWizard.rowRules', '{{count}} smart fit rule(s)', { count: duAccepted.size })} />}
                <Row label={duOutput === 'current' && currentScreenId ? t('charCreatorWizard.rowAddedTo', 'Added to "{{name}}"', { name: project.uiScreens?.[currentScreenId]?.name || t('charCreatorWizard.currentScreen', 'current screen') }) : t('charCreatorWizard.rowNewScreen', 'New screen "{{name}}" with a Done button', { name: duScreenName || t('charCreatorWizard.dressUpScreenName', '{{name}} Dress-Up', { name: duChar?.name }) })} />
                <Row label={t('charCreatorWizard.rowAutoLook', 'The new look shows on the character in your scenes automatically')} />
            </div>
        </div>
    );


    const footer = () => {
        const next = (label: string, target: Step | (() => void), disabled = false) => (
            <button onClick={() => (typeof target === 'function' ? target() : setStep(target))} disabled={disabled}
                className="px-4 py-2 rounded-lg bg-purple-600 hover:bg-purple-500 disabled:opacity-50 flex items-center gap-2">{label} <ChevronRightIcon className="w-4 h-4" /></button>
        );
        const back = (target: Step) => (
            <button onClick={() => setStep(target)} className="px-4 py-2 rounded-lg bg-slate-700 hover:bg-slate-600">{t('charCreatorWizard.back', 'Back')}</button>
        );
        const cancel = <button onClick={onClose} className="px-4 py-2 rounded-lg bg-slate-700 hover:bg-slate-600">{t('charCreatorWizard.cancel', 'Cancel')}</button>;
        const showAudienceBack = !initialMode;
        const nextLabel = t('charCreatorWizard.next', 'Next');
        switch (step) {
            case 'audience': return <>{cancel}<span /></>;
            case 'player': return <>
                {showAudienceBack ? back('audience') : cancel}
                <button onClick={generatePlayer} disabled={!canGeneratePlayer} className="px-4 py-2 rounded-lg bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 disabled:opacity-50 font-semibold flex items-center gap-2"><SparklesIcon className="w-4 h-4" /> {t('charCreatorWizard.generatePlayer', 'Generate Character Creator')}</button>
            </>;
            case 'du-character': return <>
                {showAudienceBack ? back('audience') : cancel}
                {next(nextLabel, 'du-parts', !duChar || Object.keys(duChar.layers || {}).length === 0)}
            </>;
            case 'du-parts': return <>{back('du-character')}{next(nextLabel, enterRulesStep, duIncludedCount === 0)}</>;
            case 'du-rules': return <>{back('du-parts')}{next(nextLabel, 'du-output')}</>;
            case 'du-output': return <>
                {back(duRules.length > 0 ? 'du-rules' : 'du-parts')}
                <button onClick={generateDressUp} disabled={!duChar || duIncludedCount === 0} className="px-4 py-2 rounded-lg bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 disabled:opacity-50 font-semibold flex items-center gap-2"><SparklesIcon className="w-4 h-4" /> {t('charCreatorWizard.generateDressup', 'Generate Dress-Up')}</button>
            </>;
        }
    };

    return createPortal(
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm" onMouseDown={backdrop}>
            <div className="bg-gradient-to-b from-slate-800 to-slate-900 rounded-xl shadow-2xl w-full max-w-2xl m-4 border border-slate-700 max-h-[90vh] flex flex-col">
                <div className="flex items-center justify-between p-4 border-b border-slate-700 flex-shrink-0">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-purple-500/20 rounded-lg"><SparklesIcon className="w-6 h-6 text-purple-400" /></div>
                        <div>
                            <h2 className="text-lg font-semibold text-white">{t('charCreatorWizard.title', 'Character Creator & Dress-Up')}</h2>
                            <p className="text-sm text-slate-400">{subtitle[step]}</p>
                        </div>
                    </div>
                    <button onClick={onClose} className="p-2 hover:bg-slate-700 rounded-lg"><XMarkIcon className="w-5 h-5 text-slate-400" /></button>
                </div>

                <div className="p-6 overflow-y-auto">
                    {step === 'audience' && renderAudience()}
                    {step === 'player' && renderPlayer()}
                    {step === 'du-character' && renderDuCharacter()}
                    {step === 'du-parts' && renderDuParts()}
                    {step === 'du-rules' && renderDuRules()}
                    {step === 'du-output' && renderDuOutput()}
                </div>

                <div className="flex justify-between gap-3 p-4 border-t border-slate-700 flex-shrink-0">
                    {footer()}
                </div>
            </div>
        </div>,
        document.body,
    );
};

const Row: React.FC<{ label: string }> = ({ label }) => (
    <div className="flex items-center gap-2 text-slate-200"><CheckIcon className="w-4 h-4 text-green-400" /><span>{label}</span></div>
);

export default CharacterCreatorWizard;
