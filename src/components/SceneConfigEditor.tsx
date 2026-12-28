import PlayerControlsEditor from '../features/player-controls/PlayerControlsEditor';
import HelpTip from './ui/HelpTip';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { useProject } from '../contexts/ProjectContext';
import { VNID } from '../types';
import { VNScene } from '../features/scene/types';
import Panel from './ui/Panel';
import { FormField, Select, TextInput, RangeInput, ColorInput } from './ui/Form';
import { NumberField } from './ui/NumberField';
import ConditionsEditor from './ui/ConditionsEditor';
import LookAroundSettings from './ui/LookAroundSettings';

const Section: React.FC<{ id: string; title: string; summary?: string; problem?: boolean; open: Set<string>; onToggle: (id: string, isOpen: boolean) => void; children: React.ReactNode }> = ({ id, title, summary, problem, open, onToggle, children }) => (
    <details className={`mb-3 rounded-lg border ${problem ? 'border-amber-500/60' : 'border-[var(--border-subtle)]'}`} open={open.has(id) || !!problem} onToggle={e => { const isOpen = (e.currentTarget as HTMLDetailsElement).open; if (isOpen !== open.has(id)) onToggle(id, isOpen); }}>
        <summary className="cursor-pointer px-3 py-2 flex items-center gap-2 select-none">
            <span className="font-bold text-[var(--accent-cyan)] text-sm">{title}</span>
            {summary && <span className="ml-auto text-[10px] text-[var(--text-muted)] truncate max-w-[50%]" title={summary}>{summary}</span>}
        </summary>
        <div className="px-3 pb-3">{children}</div>
    </details>
);

const SceneConfigEditor: React.FC<{
    activeSceneId: VNID;
}> = ({ activeSceneId }) => {
    const { project, dispatch } = useProject();
    const { t } = useTranslation('scenes');
    const activeScene = project.scenes[activeSceneId];
    const [openSections, setOpenSections] = React.useState<Set<string>>(() => new Set());
    const toggleSection = (id: string, isOpen: boolean) => setOpenSections(prev => { const next = new Set(prev); if (isOpen) next.add(id); else next.delete(id); return next; });

    if (!activeScene) {
        return (
            <Panel title={t('config.title')} className="w-72 min-w-[280px] max-w-[320px] flex-shrink-0 h-full">
                <div className="flex items-center justify-center h-full text-[var(--text-muted)] text-xs italic">
                    <p>{t('config.notFound')}</p>
                </div>
            </Panel>
        );
    }

    const updateScene = (updates: Partial<Pick<VNScene, 'playerControls' | 'lookAround' | 'openingPolicy' | 'conditions' | 'fallbackSceneId' | 'outTransition' | 'outTransitionDuration' | 'outTransitionColor' | 'inTransition' | 'inTransitionDuration' | 'inTransitionColor' | 'parallax' | 'dayNight'>>) => {
        dispatch({ type: 'UPDATE_SCENE_CONFIG', payload: { sceneId: activeSceneId, updates } });
    };
    const px = activeScene.parallax;
    const transitionName = (v: string) => v.startsWith('custom:') ? ((project.customTransitions?.[v.slice(7)] as { name?: string } | undefined)?.name ?? '') : t(`config.transitions.${v}`);
    const missing = (v?: string) => !!v?.startsWith('custom:') && !project.customTransitions?.[v.slice(7)];
    const exitMissing = missing(activeScene.outTransition), openingMissing = missing(activeScene.inTransition);
    const missingLabel = t('f06.scene.missing', 'Missing transition — review in References and repair');
    const exitSummary = exitMissing ? missingLabel : activeScene.outTransition ? transitionName(activeScene.outTransition) : t('config.automatic', 'Automatic');
    const openingSummary = openingMissing ? missingLabel : activeScene.inTransition ? transitionName(activeScene.inTransition) : t('config.fromPrevious', 'From the previous scene');
    const parallaxSummary = ({ off: t('hc.off', 'Off'), mouse: t('hc.followMouse', 'Follow mouse'), camera: t('hc.cameraPanZoom', 'Camera (pan/zoom)'), both: t('hc.both', 'Both') } as Record<string, string>)[px?.mode || 'off'];
    const dayNightSummary = ({ cycle: t('config.dayNightCycle', 'Follow the cycle'), fixed: t('config.dayNightFixed', 'Fixed time'), off: t('config.dayNightOff', 'No grading') } as Record<string, string>)[activeScene.dayNight?.mode || 'cycle'];

    return (
        <Panel title={t('config.titleNamed', { name: activeScene.name })} className="w-72 min-w-[280px] max-w-[320px] flex-shrink-0 h-full">
            <div className="flex flex-col h-full">
                <div className="flex-grow overflow-y-auto pr-1">
                    <p className="text-xs text-[var(--text-secondary)] mb-3">{t('config.intro', 'Settings for this whole scene. To change a line of the story, select it in the command list.')}</p>
                    <Section id="exit" problem={exitMissing} open={openSections} onToggle={toggleSection} title={t('config.exitTransition')} summary={exitSummary}>
                        <p className="text-xs text-[var(--text-secondary)] mb-3">
                            {t('config.exitTransitionDesc')}
                        </p>
                        <FormField label={t('config.transitionStyle')}>
                            <Select
                                value={activeScene.outTransition || ''}
                                onChange={e => updateScene({ outTransition: (e.target.value as VNScene['outTransition']) || undefined })}
                            >
                                <option value="">{t('f06.scene.defaultExit','Automatic (follow the next scene; otherwise Fade)')}</option>
                                {activeScene.outTransition?.startsWith('custom:')&&!project.customTransitions?.[activeScene.outTransition.slice(7)]&&<option value={activeScene.outTransition}>{t('f06.scene.missing','Missing transition — review in References and repair')}</option>}
                                <option value="fade">{t('config.transitions.fade')}</option>
                                <option value="dissolve">{t('config.transitions.dissolve')}</option>
                                <option value="iris-out">{t('config.transitions.iris-out')}</option>
                                <option value="wipe-right">{t('config.transitions.wipe-right')}</option>
                                <option value="slide-left">{t('config.transitions.slide-left')}</option>
                                <option value="instant">{t('config.transitions.instant')}</option>
                                {Object.values(project.customTransitions ?? {}).length > 0 && (
                                    <optgroup label={t('config.yourTransitions', 'Your transitions')}>
                                        {(Object.values(project.customTransitions ?? {}) as { id: VNID; name: string }[]).map(ct => (
                                            <option key={ct.id} value={`custom:${ct.id}`}>{ct.name}</option>
                                        ))}
                                    </optgroup>
                                )}
                            </Select>
                        </FormField>
                        {(activeScene.outTransition || '').startsWith('custom:') && (
                            <p className="text-[10px] text-[var(--text-secondary)] mb-2">
                                {t('config.customTransitionHint', 'Plays your closing animation, changes the scene while the screen is covered, then plays your opening animation. Set the timing in In-Game UI → Scene Transitions.')}
                            </p>
                        )}
                        {(activeScene.outTransition || 'fade') !== 'instant' && !(activeScene.outTransition || '').startsWith('custom:') && (
                            <FormField label={t('config.fadeColor', 'Fade color')}>
                                <ColorInput
                                    value={activeScene.outTransitionColor || '#000000'}
                                    onChange={val => updateScene({ outTransitionColor: val || undefined })}
                                />
                                <p className="text-sm mt-1">{activeScene.outTransitionColor?t('f06.scene.explicitColor','A color is selected, including black. For a Fade exit without a separate opening, the game fades out and back in through this color.'):t('f06.scene.defaultColor','Using the original black cover. For a Fade exit without a separate opening, the game fades out and then cuts to the next scene.')}</p>
                                {!!activeScene.outTransitionColor&&<button className="underline text-sm" onClick={()=>updateScene({outTransitionColor:undefined})}>{t('f06.scene.resetColor','Use original black cover')}</button>}
                                {!activeScene.outTransitionColor&&<button className="underline text-sm" onClick={()=>updateScene({outTransitionColor:'#000000'})}>{t('f06.scene.explicitBlack','Also fade back in from black')}</button>}
                            </FormField>
                        )}
                        {(activeScene.outTransition || 'fade') !== 'instant' && !(activeScene.outTransition || '').startsWith('custom:') && (
                            <FormField label={t('config.duration')}>
                                <NumberField mode="optional" unit="s"
                                    value={activeScene.outTransitionDuration} default={0.5}
                                    min={0.1} max={5} step={0.1}
                                    onChange={n => updateScene({ outTransitionDuration: n })}
                                />
                            </FormField>
                        )}
                    </Section>

                    <Section id="opening" problem={openingMissing} open={openSections} onToggle={toggleSection} title={t('config.openingTransition', 'Opening Transition')} summary={openingSummary}>
                        <p className="text-xs text-[var(--text-secondary)] mb-3">
                            {t('f06.scene.openingHelp','Choose how this scene appears. The default lets the previous scene decide, as before. An Instant or motion exit from the previous scene may still override this — play from that scene to check.')}
                        </p>
                        <FormField label={t('config.transitionStyle')}>
                            <Select
                                value={activeScene.inTransition || ''}
                                onChange={e => updateScene({ inTransition: (e.target.value as VNScene['inTransition']) || undefined })}
                            >
                                <option value="">{t('config.previousSceneDecides', 'Previous scene decides (default)')}</option>
                                {activeScene.inTransition?.startsWith('custom:')&&!project.customTransitions?.[activeScene.inTransition.slice(7)]&&<option value={activeScene.inTransition}>{t('f06.scene.missing','Missing transition — review in References and repair')}</option>}
                                <option value="instant">{t('config.transitions.instant')}</option>
                                <option value="fade">{t('config.transitions.fade')}</option>
                                <option value="dissolve">{t('config.transitions.dissolve')}</option>
                                <option value="iris-out">{t('config.transitions.iris-out')}</option>
                                <option value="wipe-right">{t('config.transitions.wipe-right')}</option>
                                <option value="slide-left">{t('config.transitions.slide-left')}</option>
                                {Object.values(project.customTransitions ?? {}).length > 0 && (
                                    <optgroup label={t('config.yourTransitions', 'Your transitions')}>
                                        {(Object.values(project.customTransitions ?? {}) as { id: VNID; name: string }[]).map(ct => (
                                            <option key={ct.id} value={`custom:${ct.id}`}>{ct.name}</option>
                                        ))}
                                    </optgroup>
                                )}
                            </Select>
                        </FormField>
                        {!!activeScene.inTransition && activeScene.inTransition!=='instant' && !(activeScene.inTransition || '').startsWith('custom:') && (
                            <>
                                <FormField label={t('config.fadeColor', 'Fade color')}>
                                    <ColorInput
                                        value={activeScene.inTransitionColor || '#000000'}
                                        onChange={val => updateScene({ inTransitionColor: val || undefined })}
                                    />
                                </FormField>
                                <FormField label={t('config.duration')}>
                                    <NumberField mode="optional" unit="s"
                                        value={activeScene.inTransitionDuration} default={0.5}
                                        min={0.1} max={5} step={0.1}
                                        onChange={n => updateScene({ inTransitionDuration: n })}
                                    />
                                </FormField>
                            </>
                        )}

                    <label className="flex items-start gap-2 text-sm mb-2">
                        <input type="checkbox" checked={activeScene.openingPolicy === 'always'} onChange={e => updateScene({ openingPolicy: e.target.checked ? 'always' : undefined })} />
                        {t('f06.opening.always', 'Always play this scene’s chosen opening')}
                    </label>
                    <div className="text-sm text-[var(--text-secondary)] mb-4 flex items-start gap-1.5"><span>{t('f06.opening.helpShort', 'Off: an Instant or motion exit can skip this opening.')}</span><HelpTip topic={t('f06.opening.always', 'Always play this scene’s chosen opening')}><p>{t('f06.opening.help', 'On: the opening plays after the exit, even after a jump from the first line of dialogue. This can add time or a second reveal. An Instant opening is also instant when the game starts. Preview the route before releasing; Undo restores your previous choice.')}</p></HelpTip></div>
                    </Section>

                    <Section id="parallax" open={openSections} onToggle={toggleSection} title={t('hc.parallax', 'Parallax')} summary={parallaxSummary}>
                        <p className="text-xs text-[var(--text-secondary)] mb-3">
                            Shifts stage visuals by their per-command <em>{t('hc.parallaxDepth', 'Parallax depth')}</em> {t('hc.setInAVisualS', '(set in a visual\'s Transform group) for a sense of depth.')} <em>{t('hc.followMouse', 'Follow mouse')}</em> {t('hc.tracksThePointer', "tracks the pointer;")} <em>{t('hc.camera', "Camera")}</em> {t('hc.reactsToPanZoomScreen', "reacts to Pan/Zoom Screen moves (nearer/higher-depth layers sweep past farther ones);")} <em>{t('hc.both', "Both")}</em> {t('hc.combinesThem', "combines them.")}
                        </p>
                        <FormField label={t('hc.mode', 'Mode')}>
                            <Select
                                value={px?.mode || 'off'}
                                onChange={e => {
                                    const mode = e.target.value as NonNullable<VNScene['parallax']>['mode'];
                                    updateScene({ parallax: { ...px, mode } });
                                }}
                            >
                                <option value="off">{t('hc.off', 'Off')}</option>
                                <option value="mouse">{t('hc.followMouse', 'Follow mouse')}</option>
                                <option value="camera">{t('hc.cameraPanZoom', 'Camera (pan/zoom)')}</option>
                                <option value="both">{t('hc.both', 'Both')}</option>
                            </Select>
                        </FormField>
                        {px?.mode && px.mode !== 'off' && (
                            <FormField label={`Intensity: ${(px.intensity ?? 1).toFixed(2)}×`}>
                                <RangeInput min="0" max="3" step="0.05"
                                    value={px.intensity ?? 1}
                                    onChange={e => updateScene({ parallax: { ...px, intensity: parseFloat(e.target.value) || 0 } })}
                                    className="w-full accent-[var(--accent-cyan)]"
                                />
                            </FormField>
                        )}
                        {(px?.mode === 'camera' || px?.mode === 'both') && (
                            <p className="text-[10px] text-[var(--text-secondary)] mt-1">{t('hc.cameraParallaxIsDrivenBy', 'Camera parallax is driven by')} <em>{t('hc.panZoomScreen', 'Pan/Zoom Screen')}</em> {t('hc.commandsDepth0LayersMove', 'commands — depth-0 layers move with the camera, higher-depth layers move more. Add some pan to see it.')}</p>
                        )}
                    </Section>

                    {project.dayNightCycle?.enabled && (() => {
                        const dn = activeScene.dayNight;
                        const mode = dn?.mode || 'cycle';
                        return (
                            <Section id="dayNight" open={openSections} onToggle={toggleSection} title={t('config.dayNight', 'Day / Night')} summary={dayNightSummary}>
                                <p className="text-xs text-[var(--text-secondary)] mb-3">{t('config.dayNightDesc', 'How this scene reacts to the day/night cycle.')}</p>
                                <FormField label={t('config.dayNightMode', 'Mode')}>
                                    <Select value={mode} onChange={e => {
                                        const m = e.target.value as 'cycle' | 'fixed' | 'off';
                                        updateScene({ dayNight: { ...dn, mode: m } });
                                    }}>
                                        <option value="cycle">{t('config.dayNightCycle', 'Follow the cycle')}</option>
                                        <option value="fixed">{t('config.dayNightFixed', 'Fixed time')}</option>
                                        <option value="off">{t('config.dayNightOff', 'No grading')}</option>
                                    </Select>
                                </FormField>
                                {mode === 'fixed' && (
                                    <FormField label={t('config.dayNightFixedHour', 'Fixed hour (0–24)')}>
                                        <NumberField mode="optional" min={0} max={24} step={0.5} value={dn?.fixedHour} default={12} onChange={fixedHour => updateScene({ dayNight: { ...dn, mode: 'fixed', fixedHour } })} />
                                    </FormField>
                                )}
                            </Section>
                        );
                    })()}


                    <Section id="conditions" open={openSections} onToggle={toggleSection} title={t('config.sceneConditions')} summary={activeScene.conditions?.length ? String(activeScene.conditions.length) : ''}>
                        <p className="text-xs text-[var(--text-secondary)] mb-3">
                            {t('config.sceneConditionsDesc')}
                        </p>
                        <ConditionsEditor 
                            conditions={activeScene.conditions} 
                            project={project} 
                            onChange={(cs) => updateScene({ conditions: cs })}
                        />
                    
                    {activeScene.conditions && activeScene.conditions.length > 0 && (
                        <div className="mt-4">
                            <FormField label={t('config.fallbackScene')}>
                                <p className="text-xs text-[var(--text-secondary)] mb-2">
                                    {t('config.fallbackDesc')}
                                </p>
                                <Select
                                    value={activeScene.fallbackSceneId || ''}
                                    onChange={e => updateScene({ fallbackSceneId: e.target.value || undefined })}
                                >
                                    <option value="">{t('config.skipToNext')}</option>
                                    {Object.values(project.scenes).filter((s: VNScene) => s.id !== activeSceneId).map((s: VNScene) => (
                                        <option key={s.id} value={s.id}>{s.name}</option>
                                    ))}
                                </Select>
                            </FormField>
                        </div>
                    )}
                    </Section>
                    <Section id="more" open={openSections} onToggle={toggleSection} title={t('config.moreOptions', 'More options')}>
                        <PlayerControlsEditor owner={{ kind: 'scene', id: activeSceneId }} />
                        <LookAroundSettings roomId={'scene:'+activeSceneId} value={activeScene.lookAround} onChange={lookAround=>updateScene({lookAround})}/>
                    </Section>
                </div>
            </div>
        </Panel>
    );
};

export default SceneConfigEditor;
