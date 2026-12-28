import React, { useState } from 'react';
import TrimmedVideo from './TrimmedVideo';
import { extractTextGradientStyle } from '../../utils/styleUtils';
const scalePx = (n: number) => `calc(var(--font-scale,1) * ${n}px)`;

export default function InputBoxContents({ chrome: c, prompt, placeholder, maxLength, onSubmit, playMedia = true, animate = false, initialValue, readOnly }: {
    chrome: any; prompt: string; placeholder?: string; maxLength?: number; onSubmit?: (value: string) => void; playMedia?: boolean; animate?: boolean;
    initialValue?: string;
    readOnly?: boolean;
}) {
    const [value, setValue] = useState(initialValue ?? '');
    const blank = !!onSubmit && !value.trim();
    return <div className="relative" style={{ ...c.borderWrapperStyle, ...(animate ? { animation: 'vnDialogueIn 0.25s ease-out' } : {}) }}>
        <div className="relative" style={c.boxStyle}>
            {playMedia && c.boxMedia.isVideo && c.boxMedia.url && <TrimmedVideo src={c.boxMedia.url} autoPlay loop muted trimStart={c.boxMedia.trimStart} trimEnd={c.boxMedia.trimEnd} className="absolute inset-0 w-full h-full -z-10" style={{pointerEvents:'none',objectFit:c.videoFit,borderRadius:scalePx(c.borderRadiusPx)}} />}
            <div style={c.innerStyle}>
                <p className="mb-4" style={c.promptStyle}><span style={extractTextGradientStyle(c.promptFont) || undefined}>{prompt}</span></p>
                <form onSubmit={e => {e.preventDefault(); if (blank) return; onSubmit?.(value);}}>
                    <input type="text" value={value} readOnly={readOnly} onChange={e => setValue(e.target.value)} placeholder={placeholder} maxLength={maxLength} className="w-full px-3 py-2 focus:outline-none transition-colors" style={c.fieldStyle} autoFocus={!!onSubmit} />
                    <button type="submit" disabled={blank} aria-disabled={blank} className={`w-full mt-4 px-4 py-2 transition-colors ${c.submitUsesDefaultHover ? 'hover:brightness-110' : ''}`} style={{ ...c.submitBase, ...(blank ? { opacity: 0.5, cursor: 'not-allowed' } : {}) }}
                        onMouseEnter={e => {if(c.submitHover.textColor)e.currentTarget.style.color=c.submitHover.textColor;if(c.submitHover.imgUrl)e.currentTarget.style.backgroundImage=`url(${c.submitHover.imgUrl})`;else if(c.submitHover.color)e.currentTarget.style.backgroundColor=c.submitHover.color;}}
                        onMouseLeave={e => {if(c.submitHover.textColor)e.currentTarget.style.color=String(c.submitBase.color ?? '');if(c.submitHover.imgUrl || c.submitHover.color){e.currentTarget.style.backgroundImage=c.submitBase.backgroundImage || 'none';e.currentTarget.style.backgroundColor=c.submitBase.backgroundColor || '';}}}>
                        <span style={extractTextGradientStyle(c.submitFont) || undefined}>{c.submitLabel}</span>
                    </button>
                </form>
            </div>
        </div>
    </div>;
}
