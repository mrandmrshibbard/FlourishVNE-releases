import React from 'react';
import { useTranslation } from 'react-i18next';
import { useProject } from '../../contexts/ProjectContext';
import type { VNID } from '../../types';
import { UIElementType, VNUIElement, VNStyleKind } from '../../features/ui/types';
import { STYLE_KINDS, STYLE_KIND_TYPE, setStyleActions, styleKindFor, styleUsage, styleUpdatesForElement, styleValuesFrom } from '../../features/themes/styles';

export function stylesForElement(el: VNUIElement): VNStyleKind[] {
    if (el.type === UIElementType.Image && (el as any).background?.type !== 'color') return [];
    return STYLE_KINDS.filter(k => STYLE_KIND_TYPE[k] === el.type);
}

export default function StyleLinkRow({ element, screenId }: { element: VNUIElement; screenId: VNID }) {
    const { t } = useTranslation('ui');
    const { project, dispatch } = useProject();
    const options = stylesForElement(element);
    if (!options.length) return null;
    const kind = element.styleRef;
    const styles = project.uiStyles || {};
    const usage = styleUsage(project as any);
    const kindLabel = (k: VNStyleKind) => t(`styles.kind.${k}`, ({ button: 'Button', panel: 'Panel', heading: 'Heading text', label: 'Label text', slider: 'Slider', toggle: 'Toggle', saveSlot: 'Save slots' } as Record<VNStyleKind, string>)[k]);
    const run = (label: string, actions: any[]) => { if (actions.length) (dispatch as any)({ type: 'APPLY_PROJECT_TRANSACTION', payload: { label, actions } }); };
    const update = (updates: Record<string, unknown>) => ({ type: 'UPDATE_UI_ELEMENT', payload: { screenId, elementId: element.id, updates } });

    const choose = (next: VNStyleKind | '') => {
        if (!next) return run(t('styles.unlinkLabel', 'Stop using style'), [update({ styleRef: undefined, styleOverrides: undefined })]);
        const linked = { ...element, styleRef: next, styleOverrides: undefined } as VNUIElement;
        if (styles[next]) return run(t('styles.linkLabel', 'Use style'), [update({ styleRef: next, styleOverrides: undefined, ...styleUpdatesForElement(linked, next, styles[next]) })]);
        run(t('styles.linkLabel', 'Use style'), [...setStyleActions(project as any, next, styleValuesFrom(element, next)), update({ styleRef: next, styleOverrides: undefined })]);
    };
    const updateStyle = () => {
        if (!kind) return;
        const values = styleValuesFrom(element, kind);
        run(t('styles.updateLabel', 'Update style'), [...setStyleActions(project as any, kind, values), update({ styleOverrides: undefined })]);
    };
    const resetToStyle = () => {
        if (!kind || !styles[kind]) return;
        run(t('styles.resetLabel', 'Reset to style'), [update({ styleOverrides: undefined, ...styleUpdatesForElement({ ...element, styleOverrides: undefined } as VNUIElement, kind, styles[kind]) })]);
    };
    const own = element.styleOverrides?.length ?? 0;
    const suggested = !kind ? styleKindFor(element) : null;

    return (
        <div className="rounded-lg border border-[var(--border-subtle)] p-2 space-y-1.5" data-style-row>
            <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                <span className="font-semibold text-white">{t('styles.label', 'Style')}</span>
                <select className="flex-1 bg-[var(--bg-primary)] border border-[var(--border-default)] rounded px-2 py-1 text-xs text-white"
                    value={kind ?? ''} onChange={e => choose(e.target.value as VNStyleKind | '')} aria-label={t('styles.label', 'Style')}>
                    <option value="">{t('styles.none', 'None')}</option>
                    {options.map(k => <option key={k} value={k}>{styles[k] ? kindLabel(k) : t('styles.newFrom', '{{kind}} (new, from this item)', { kind: kindLabel(k) })}</option>)}
                </select>
            </label>
            {kind && <p className="text-[10px] text-[var(--text-muted)]">{t('styles.usedBy', 'Used by {{count}} items. Text sizes and places stay each item’s own.', { count: usage[kind] ?? 0 })}</p>}
            {!kind && suggested && styles[suggested] && <p className="text-[10px] text-[var(--text-muted)]">{t('styles.suggest', 'Pick “{{kind}}” to give this item your {{kind}} look.', { kind: kindLabel(suggested) })}</p>}
            {kind && own > 0 && (
                <div className="space-y-1">
                    <p className="text-[11px] text-amber-300">{t('styles.ownChanges', 'This item has its own changes.')}</p>
                    <div className="flex flex-wrap gap-1.5">
                        <button type="button" onClick={updateStyle} title={t('styles.updateStyleTip', 'Give every item using this style the same look as this one')}
                            className="text-xs px-2 py-1 rounded bg-sky-700 hover:bg-sky-600 text-white">{t('styles.updateStyle', 'Update style to match')}</button>
                        <button type="button" onClick={resetToStyle} disabled={!styles[kind]}
                            className="text-xs px-2 py-1 rounded border border-[var(--border-default)] hover:bg-[var(--bg-tertiary)] disabled:opacity-40">{t('styles.resetToStyle', 'Reset to style')}</button>
                    </div>
                </div>
            )}
        </div>
    );
}
