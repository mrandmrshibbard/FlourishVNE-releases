import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import type { VNVariable } from '../../features/variables/types';
import { useModalFocus } from '../ui/useModalFocus';
import { NumberField } from '../ui/NumberField';
import { KindBadge } from './variableDisplay';

type Kind = VNVariable['type'];

export interface NewVariableSpec {
    name: string;
    type: Kind;
    defaultValue: string | number | boolean;
    min?: number;
    max?: number;
    icon?: string;
}

const START: Record<Kind, string | number | boolean> = { number: 0, boolean: false, string: '' };
const KINDS: Kind[] = ['number', 'boolean', 'string'];

export const NewVariableDialog: React.FC<{
    takenNames: string[];
    onCreate: (spec: NewVariableSpec) => void;
    onClose: () => void;
}> = ({ takenNames, onCreate, onClose }) => {
    const { t } = useTranslation('variables');
    const titleId = React.useId();
    const modalRef = useModalFocus(true, onClose);
    const taken = useMemo(() => new Set(takenNames.map(n => n.toLowerCase())), [takenNames]);
    const unique = (base: string) => {
        if (!taken.has(base.toLowerCase())) return base;
        let n = 2;
        while (taken.has(`${base} ${n}`.toLowerCase())) n++;
        return `${base} ${n}`;
    };
    const firstName = useMemo(() => {
        let n = takenNames.length + 1;
        while (taken.has(t('newVariableName', { n }).toLowerCase())) n++;
        return t('newVariableName', { n });
    }, []);

    const starters = useMemo(() => [
        { key: 'affection', icon: '💗', label: t('newVar.starterAffection', 'Affection (0 to 100)'), name: t('newVar.nameAffection', 'Affection'), type: 'number' as Kind, start: 0, min: 0, max: 100 },
        { key: 'money', icon: '🪙', label: t('newVar.starterMoney', 'Money'), name: t('newVar.starterMoney', 'Money'), type: 'number' as Kind, start: 0, min: 0 },
        { key: 'playerName', icon: '✍️', label: t('newVar.starterPlayerName', 'Player name'), name: t('newVar.starterPlayerName', 'Player name'), type: 'string' as Kind, start: '' },
        { key: 'flag', icon: '🚩', label: t('newVar.starterFlag', 'Story flag (Yes / No)'), name: t('newVar.nameFlag', 'Story flag'), type: 'boolean' as Kind, start: false },
    ], [t]);

    const [kind, setKind] = useState<Kind>('number');
    const [name, setName] = useState(firstName);
    const [start, setStart] = useState<string | number | boolean>(0);
    const [starter, setStarter] = useState<string | null>(null);

    const chosen = starters.find(s => s.key === starter);
    const trimmed = name.trim();
    const nameTaken = !!trimmed && taken.has(trimmed.toLowerCase());
    const canCreate = !!trimmed && !nameTaken;

    const pickKind = (k: Kind) => { setKind(k); setStart(START[k]); setStarter(null); };
    const pickStarter = (key: string) => {
        const s = starters.find(x => x.key === key)!;
        setStarter(key); setKind(s.type); setStart(s.start); setName(unique(s.name));
    };
    const create = () => {
        if (!canCreate) return;
        onCreate({
            name: trimmed, type: kind, defaultValue: start,
            ...(chosen ? { icon: chosen.icon } : {}),
            ...(chosen && 'min' in chosen ? { min: chosen.min } : {}),
            ...(chosen && 'max' in chosen ? { max: chosen.max } : {}),
        });
    };

    const kindHint: Record<Kind, string> = {
        number: t('picker.typeHint.number', 'Something you count or measure'),
        boolean: t('picker.typeHint.boolean', 'Something that either happened or didn’t'),
        string: t('picker.typeHint.string', 'Words — a name, a route, a colour'),
    };

    return createPortal(
        <div
            className="fixed inset-0 z-[50000] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
            onClick={e => { if (e.target === e.currentTarget) onClose(); }}
            style={{ animation: 'fade-in 0.2s ease-out' }}
        >
            <div
                ref={modalRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                tabIndex={-1}
                className="w-full max-w-[640px] max-h-full overflow-y-auto rounded-2xl border border-[var(--border-default)] bg-[var(--bg-secondary)] p-[22px] space-y-4 text-[var(--text-primary)] shadow-2xl"
                style={{ animation: 'modal-enter 0.3s cubic-bezier(0.4, 0, 0.2, 1)' }}
            >
                <h2 id={titleId} className="text-xl">{t('newVar.title', 'What should your story remember?')}</h2>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5" role="radiogroup" aria-label={t('typeLabel', 'Type')}>
                    {KINDS.map(k => (
                        <button
                            key={k}
                            type="button"
                            role="radio"
                            aria-checked={kind === k}
                            onClick={() => pickKind(k)}
                            className={`text-left rounded-xl border p-3 space-y-1.5 transition-colors ${kind === k
                                ? 'border-[var(--accent-lavender)] bg-[var(--bg-tertiary)]'
                                : 'border-[var(--border-default)] bg-[var(--bg-primary)] hover:border-[var(--border-strong)]'}`}
                        >
                            <KindBadge type={k} />
                            <span className="block font-semibold text-sm">{t(`picker.type.${k}`)}</span>
                            <span className="block text-xs text-[var(--text-tertiary)]">{kindHint[k]}</span>
                        </button>
                    ))}
                </div>

                <div>
                    <p className="text-sm text-[var(--text-tertiary)] mb-1.5">{t('newVar.starters', 'Or start from a ready-made one:')}</p>
                    <div className="flex flex-wrap gap-1.5">
                        {starters.map(s => (
                            <button
                                key={s.key}
                                type="button"
                                aria-pressed={starter === s.key}
                                onClick={() => pickStarter(s.key)}
                                className={`px-3 py-1 rounded-full text-xs border transition-colors ${starter === s.key
                                    ? 'bg-[var(--bg-tertiary)] border-[var(--accent-lavender)] text-[var(--text-primary)]'
                                    : 'bg-[var(--bg-primary)] border-[var(--border-default)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'}`}
                            >
                                {s.icon} {s.label}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="grid grid-cols-[90px_1fr] gap-x-3 gap-y-3 items-center">
                    <label htmlFor={`${titleId}-name`} className="text-sm text-[var(--text-tertiary)]">{t('f10.name', 'Name')}</label>
                    <div>
                        <input
                            id={`${titleId}-name`}
                            data-modal-initial-focus
                            type="text"
                            value={name}
                            onChange={e => setName(e.target.value)}
                            onFocus={e => e.currentTarget.select()}
                            onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); create(); } }}
                            aria-invalid={nameTaken || undefined}
                            className={`w-full bg-[var(--bg-primary)] text-[var(--text-primary)] px-3 py-2 rounded-lg border text-sm focus:outline-none ${nameTaken ? 'border-[var(--accent-coral)]' : 'border-[var(--border-default)] focus:border-[var(--accent-lavender)]'}`}
                        />
                        {nameTaken && <p className="text-xs mt-1" style={{ color: 'var(--accent-coral)' }}>{t('picker.nameTaken', 'A variable called that already exists.')}</p>}
                    </div>

                    <span className="text-sm text-[var(--text-tertiary)]">{t('card.startsAs', 'Starts as')}</span>
                    {kind === 'number' ? (
                        <NumberField mode="required" value={Number(start)} default={Number(start)} onChange={v => { if (v !== undefined) setStart(v); }} style={{ width: 110 }} />
                    ) : kind === 'boolean' ? (
                        <div role="group" aria-label={t('card.startsAs', 'Starts as')} className="inline-flex w-fit rounded-xl border border-[var(--border-default)] overflow-hidden">
                            {[false, true].map(b => (
                                <button
                                    key={String(b)}
                                    type="button"
                                    aria-pressed={start === b}
                                    onClick={() => setStart(b)}
                                    className={`px-5 py-1.5 text-sm transition-colors ${start === b ? 'font-semibold text-[var(--text-primary)]' : 'text-[var(--text-tertiary)] hover:text-[var(--text-primary)]'}`}
                                    style={start === b ? { background: 'color-mix(in srgb, var(--accent-mint) 20%, transparent)' } : undefined}
                                >
                                    {b ? t('boolean.true', 'Yes') : t('boolean.false', 'No')}
                                </button>
                            ))}
                        </div>
                    ) : (
                        <input
                            type="text"
                            value={String(start)}
                            onChange={e => setStart(e.target.value)}
                            placeholder={t('start.textPlaceholder', 'Leave empty to start blank')}
                            aria-label={t('card.startsAs', 'Starts as')}
                            className="w-full bg-[var(--bg-primary)] text-[var(--text-primary)] px-3 py-2 rounded-lg border border-[var(--border-default)] text-sm placeholder-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-lavender)]"
                        />
                    )}
                </div>

                <p className="text-sm text-[var(--text-tertiary)]">
                    {chosen && 'max' in chosen
                        ? t('newVar.hintRange', 'It stays between {{min}} and {{max}} and lasts for the whole playthrough. You can change that later, under “More settings”.', { min: chosen.min, max: chosen.max })
                        : t('newVar.hint', 'It lasts for the whole playthrough. You can change that later, under “More settings”.')}
                </p>

                <div className="flex flex-wrap justify-end gap-2">
                    <button
                        type="button"
                        onClick={onClose}
                        className="px-4 py-2 rounded-lg bg-[var(--bg-primary)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--border-default)] transition-all font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    >
                        {t('common:cancel', 'Cancel')}
                    </button>
                    <button
                        type="button"
                        onClick={create}
                        disabled={!canCreate}
                        className="px-5 py-2 rounded-lg font-bold text-[var(--bg-primary)] hover:brightness-110 transition disabled:opacity-50 disabled:hover:brightness-100"
                        style={{ background: 'var(--gradient-primary)' }}
                    >
                        {t('newVar.create', 'Create variable')}
                    </button>
                </div>
            </div>
        </div>,
        document.body,
    );
};

export default NewVariableDialog;
