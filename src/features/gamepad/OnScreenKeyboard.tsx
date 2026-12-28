import React, { forwardRef, useState } from 'react';
import { startOfText, textCharacters } from '../dialogue-effects/model';

const ROWS = ['1234567890', 'qwertyuiop', 'asdfghjkl\'', 'zxcvbnm-.!'];

export function typeInto(target: HTMLInputElement | HTMLTextAreaElement, edit: (value: string) => string) {
    const proto = target instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    let next = edit(target.value);
    const max = target.maxLength;
    if (max > 0 && next.length > max) next = startOfText(next, max);
    Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(target, next);
    target.dispatchEvent(new Event('input', { bubbles: true }));
}

export const OnScreenKeyboard = forwardRef<HTMLDivElement, { target: HTMLInputElement | HTMLTextAreaElement; doneLabel: string; onClose: () => void }>(
    function OnScreenKeyboard({ target, doneLabel, onClose }, ref) {
        const [upper, setUpper] = useState(true);
        const [shown, setShown] = useState(target.value);
        const edit = (fn: (value: string) => string) => { typeInto(target, fn); setShown(target.value); };
        const key = (label: React.ReactNode, onPress: () => void, extra: React.CSSProperties = {}, aria?: string) =>
            <button type="button" data-vn-osk-key="" aria-label={aria} onClick={e => { e.stopPropagation(); onPress(); }}
                style={{ minWidth: '2.6em', padding: '0.45em 0.5em', margin: '0.18em', borderRadius: '0.45em', border: '1px solid rgba(255,255,255,0.25)',
                    background: 'rgba(30,27,46,0.95)', color: '#fff', fontSize: '1em', cursor: 'pointer', ...extra }}>{label}</button>;
        const typeChar = (ch: string) => { edit(v => v + (upper ? ch.toUpperCase() : ch)); if (upper) setUpper(false); };
        return <div ref={ref} data-vn-osk="" role="group" aria-label="Keyboard" onClick={e => e.stopPropagation()}
            style={{ position: 'absolute', left: '50%', bottom: '1.5%', transform: 'translateX(-50%)', zIndex: 70, padding: '0.5em', borderRadius: '0.8em',
                background: 'rgba(12,10,22,0.92)', boxShadow: '0 10px 40px rgba(0,0,0,0.6)', fontSize: 'calc(var(--font-scale, 1) * 22px)', textAlign: 'center', userSelect: 'none' }}>
            <div style={{ color: '#fff', marginBottom: '0.3em', minHeight: '1.4em', fontSize: '1.05em' }} aria-live="polite" data-vn-osk-text="">{shown || ' '}</div>
            {ROWS.map(row => <div key={row} style={{ display: 'flex', justifyContent: 'center' }}>
                {Array.from(row).map(ch => <React.Fragment key={ch}>{key(upper ? ch.toUpperCase() : ch, () => typeChar(ch))}</React.Fragment>)}
            </div>)}
            <div style={{ display: 'flex', justifyContent: 'center' }}>
                {key('⇧', () => setUpper(u => !u), upper ? { background: 'rgba(139,92,246,0.85)' } : {}, 'Shift')}
                {key(' ', () => edit(v => v + ' '), { minWidth: '9em' }, 'Space')}
                {key('⌫', () => edit(v => textCharacters(v).slice(0, -1).map(c => c.text).join('')), {}, 'Delete')}
                {key(doneLabel, onClose, { minWidth: '5em', background: 'linear-gradient(90deg,#ec4899,#8b5cf6)', fontWeight: 600 })}
            </div>
        </div>;
    });
