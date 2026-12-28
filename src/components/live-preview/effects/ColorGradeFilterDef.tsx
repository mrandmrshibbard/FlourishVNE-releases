import React from 'react';
import type { ColorGradeState } from '../types/gameState';
import { gradeToMatrixValues, IDENTITY_MATRIX_VALUES } from './colorGrade';

const ColorGradeFilterDef: React.FC<{ id: string; grade: ColorGradeState }> = ({ id, grade }) => {
    const target = gradeToMatrixValues(grade);
    const prevRef = React.useRef<string>(IDENTITY_MATRIX_VALUES);
    const nonceRef = React.useRef(0);
    const lastTargetRef = React.useRef<string | null>(null);
    if (lastTargetRef.current !== target) {
        prevRef.current = lastTargetRef.current ?? IDENTITY_MATRIX_VALUES;
        lastTargetRef.current = target;
        nonceRef.current++;
    }
    const dur = Math.max(0, grade.durationSec ?? 0);
    const animate = dur > 0 && prevRef.current !== target;
    return (
        <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
            <defs>
                <filter id={id} x="-5%" y="-5%" width="110%" height="110%" colorInterpolationFilters="sRGB">
                    <feColorMatrix type="matrix" values={animate ? prevRef.current : target}>
                        {animate && (
                            <animate key={nonceRef.current} attributeName="values"
                                from={prevRef.current} to={target}
                                dur={`${dur}s`} fill="freeze" />
                        )}
                    </feColorMatrix>
                </filter>
            </defs>
        </svg>
    );
};

export default ColorGradeFilterDef;
