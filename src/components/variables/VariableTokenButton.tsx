import React, { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useProject } from '../../contexts/ProjectContext';
import { VNVariable } from '../../features/variables/types';
import VariablePicker from './VariablePicker';
import { useEventParameterDefinitions } from './EventParametersEditor';
import SearchableSelect from '../ui/SearchableSelect';

export const VariableTokenButton: React.FC<{
    targetRef: React.RefObject<HTMLInputElement | HTMLTextAreaElement | null>;
    value: string;
    onChange: (next: string) => void;
    className?: string;
    allowCreate?: boolean;
    label?: string;
}> = ({ targetRef, value, onChange, className = '', allowCreate = true, label }) => {
    const { t } = useTranslation('variables');
    const { project } = useProject();
    const eventParameters = useEventParameterDefinitions();
    const [open, setOpen] = useState(false);
    const wrapRef = useRef<HTMLSpanElement>(null);

    const insert = (id: string) => {
        const variable = (eventParameters[id] ?? project.variables[id]) as VNVariable | undefined;
        if (!variable) return;
        const token = `{${variable.name}}`;

        const el = targetRef.current;
        const start = el?.selectionStart ?? value.length;
        const end = el?.selectionEnd ?? value.length;
        const next = value.slice(0, start) + token + value.slice(end);
        onChange(next);
        setOpen(false);

        requestAnimationFrame(() => {
            if (!el) return;
            el.focus();
            const caret = start + token.length;
            el.setSelectionRange(caret, caret);
        });
    };

    return (
        <span ref={wrapRef} className={`relative inline-flex ${className}`}>
            {!open ? (
                <button
                    type="button"
                    onClick={() => setOpen(true)}
                    title={t('token.insert', 'Put a variable into this text — it will show the value while the game runs')}
                    className="text-[10px] px-1.5 py-0.5 rounded border border-[var(--border-default)] text-[var(--text-secondary)] hover:text-white hover:border-[var(--accent-lavender)] transition-colors font-mono leading-none"
                >
                    {'{ }'}{label && <span className="ml-1 font-sans">{label}</span>}
                </button>
            ) : (
                <span className="w-40">
                    {allowCreate ? <VariablePicker
                        value=""
                        onChange={insert}
                        placeholder={t('token.pick', 'Which variable?')}
                    /> : <SearchableSelect value="" onChange={insert} placeholder={t('token.pick', 'Which variable?')}
                        options={(Object.values({...project.variables,...eventParameters}) as VNVariable[]).filter(v=>!v.isInternal).map(v=>({value:v.id,label:v.name}))} />}
                </span>
            )}
        </span>
    );
};

export default VariableTokenButton;
