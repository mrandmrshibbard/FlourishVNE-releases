import React, { useMemo } from 'react';
import { useProject } from '../../contexts/ProjectContext';
import { Select } from './Form';
import { popularFonts } from './FontEditor';

export const FontFamilySelect: React.FC<{
    value: string | undefined;
    onChange: (family: string | undefined) => void;
    optionalLabel?: string;
    disabled?: boolean;
}> = ({ value, onChange, optionalLabel, disabled }) => {
    const { project } = useProject();
    const options = useMemo(() => {
        const opts = [...popularFonts];
        const projectFonts = (project as any).fonts || {};
        for (const f of Object.values(projectFonts) as any[]) {
            if (f?.fontFamily && !opts.includes(f.fontFamily)) opts.unshift(f.fontFamily);
        }
        if (value && !opts.includes(value)) opts.unshift(value);
        return opts;
    }, [(project as any).fonts, value]);

    return (
        <Select value={value || ''} disabled={disabled}
            onChange={e => onChange(e.target.value || undefined)}>
            {optionalLabel !== undefined && <option value="">{optionalLabel}</option>}
            {options.map(family => (
                <option key={family} value={family} style={{ fontFamily: family }}>
                    {family.split(',')[0]}
                </option>
            ))}
        </Select>
    );
};

export default FontFamilySelect;
