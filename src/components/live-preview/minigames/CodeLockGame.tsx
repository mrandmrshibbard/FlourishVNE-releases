import React, { useEffect, useRef, useState } from 'react';
import { VNCodeLockStage } from '../../../types/miniGames';
import { MiniGameRenderCtx } from './types';
import { PlayerInputContext } from '../../../features/player-controls/InputContext';
import { textCharacters } from '../../../features/dialogue-effects/model';
import UnfinishedStage from './UnfinishedStage';
import FitToHost from './FitToHost';

const whole = (text: string) => textCharacters(text.normalize('NFC').toUpperCase()).map(c => c.text);
const DIGITS = [...'1234567890'], LETTERS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'];

export const CodeLockGameSurface: React.FC<{ ctx: MiniGameRenderCtx }> = ({ ctx }) => {
    const stage = ctx.stage as VNCodeLockStage;
    const codeRef = useRef<string[] | null>(null);
    if (codeRef.current === null) {
        const fromVar = stage.codeVariableId ? ctx.variables[stage.codeVariableId] : undefined;
        codeRef.current = whole(String(fromVar !== undefined && fromVar !== '' ? fromVar : (stage.code ?? '')).replace(/\s+/g, ''));
    }
    const code = codeRef.current;
    const digitsOnly = !/\p{L}/u.test(code.join(''));
    const usual = digitsOnly ? DIGITS : LETTERS;
    const extra = [...new Set<string>(code)].filter(c => !usual.includes(c)).sort();
    const [entry, setEntry] = useState<string[]>([]);
    const entryRef = useRef<string[]>([]);
    const [state, setState] = useState<'idle' | 'wrong' | 'right'>('idle');
    const busyRef = useRef(false);
    const timers = useRef<number[]>([]);
    const later = (fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, ms)); };
    useEffect(() => () => { timers.current.forEach(id => clearTimeout(id)); }, []);

    const setBoth = (v: string[]) => { entryRef.current = v; setEntry(v); };
    const submit = (value = entryRef.current) => {
        if (busyRef.current || !value.length) return;
        busyRef.current = true;
        if (value.join('') === code.join('')) { setState('right'); ctx.reportHit(); ctx.stopClock(); later(() => ctx.reportWin(), 600); return; }
        ctx.reportMistake(); setState('wrong');
        later(() => { setState('idle'); setBoth([]); busyRef.current = false; }, 650);
    };
    const press = (ch: string) => {
        if (busyRef.current || ctx.paused) return;
        const next = [...entryRef.current, ...whole(ch)].slice(0, code.length);
        ctx.playInteractSound();
        setBoth(next);
        if (next.length === code.length && stage.autoCheck !== false) submit(next);
    };
    const back = () => { if (!busyRef.current) setBoth(entryRef.current.slice(0, -1)); };
    const onPad = (k: string) => textCharacters(k).length === 1 && whole(k).every(c => usual.includes(c) || extra.includes(c));
    const keyRef = useRef({ press, back, submit, onPad });
    keyRef.current = { press, back, submit, onPad };
    const playerInput = React.useContext(PlayerInputContext);
    useEffect(() => {
        const handler = (e: KeyboardEvent) => {
            const k = e.key;
            if (k === 'Backspace') { e.preventDefault(); e.stopPropagation(); keyRef.current.back(); }
            else if (k === 'Enter') { e.preventDefault(); e.stopPropagation(); keyRef.current.submit(); }
            else if (keyRef.current.onPad(k)) { e.preventDefault(); e.stopPropagation(); keyRef.current.press(k); }
        };
        return playerInput?.register('qte', handler);
    }, [stage.id]);

    if (!code.length) return <UnfinishedStage ctx={ctx} glyph="🔐" issue="noCode" />;

    const BACK = { sign: '⌫', name: 'Delete', run: back }, OK = { sign: '✓', name: 'OK', run: () => submit() };
    const char = (c: string) => ({ sign: c, name: c, run: () => press(c) });
    const keys = digitsOnly ? [...DIGITS.slice(0, 9).map(char), BACK, char('0'), OK, ...extra.map(char)] : [...LETTERS.map(char), ...extra.map(char), BACK, OK];
    const keyBg = stage.keyColor || 'rgba(15,23,42,0.85)';
    const edge = state === 'wrong' ? '#ef4444' : state === 'right' ? '#34d399' : 'rgba(255,255,255,0.6)';
    return (
        <FitToHost style={{ userSelect: 'none' }}>
            {!!stage.clue && <div style={{ color: '#fff', fontSize: 18, textAlign: 'center', textShadow: '0 1px 4px rgba(0,0,0,0.8)', maxWidth: '85%' }}>{stage.clue}</div>}
            <div data-code-display style={{ display: 'flex', gap: 8, padding: '8px 12px', borderRadius: 10, background: stage.displayColor || 'rgba(0,0,0,0.6)', border: `3px solid ${edge}`, transition: 'border-color 0.15s' }}>
                {Array.from({ length: code.length }, (_, i) => (
                    <span key={i} style={{ minWidth: 30, height: 40, borderBottom: '3px solid rgba(255,255,255,0.5)', color: '#fff', fontSize: 28, fontWeight: 700, textAlign: 'center', lineHeight: '40px', fontFamily: 'monospace' }}>{entry[i] || ''}</span>
                ))}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: `repeat(${digitsOnly ? 3 : 8}, ${digitsOnly ? 64 : 40}px)`, gap: 8 }}>
                {keys.map(k => (
                    <button key={k.name} type="button" aria-label={k.name}
                        onClick={k.run}
                        style={{ height: digitsOnly ? 56 : 40, borderRadius: 10, border: '2px solid rgba(255,255,255,0.4)', background: k === OK ? 'rgba(16,185,129,0.6)' : keyBg, color: '#fff', fontSize: digitsOnly ? 22 : 16, fontWeight: 700, cursor: 'pointer', touchAction: 'manipulation' }}>
                        {k.sign}
                    </button>
                ))}
            </div>
        </FitToHost>
    );
};

export default CodeLockGameSurface;
