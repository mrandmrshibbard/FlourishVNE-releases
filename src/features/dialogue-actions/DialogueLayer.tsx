import React, { useLayoutEffect, useRef } from 'react';
import { PromptClockContext, type PromptClockState } from '../../components/live-preview/runtime/promptClock';

const labels: Record<string, [string, string]> = {
    en: ['Pause', 'History'], de: ['Pause', 'Verlauf'], es: ['Pausa', 'Historial'],
    fr: ['Pause', 'Historique'], it: ['Pausa', 'Cronologia'], ja: ['一時停止', '履歴'],
    uk: ['Пауза', 'Історія'], pt: ['Pausar', 'Histórico'], ru: ['Пауза', 'История'],
    zh: ['暂停', '历史记录'], 'zh-TW': ['暫停', '歷史記錄'],
};
export function DialogueLayer({ id, visible, language, onPause, onHistory, children, checkpoint }: {
    key?: string; id: string; visible: boolean; language?: string; onPause?: () => void; onHistory?: () => void; children: React.ReactNode; checkpoint?: PromptClockState;
}) {
    const root = useRef<HTMLDivElement>(null);
    const clocks = useRef<PromptClockState>({ clocks: {} });
    if (clocks.current.identity !== id) clocks.current = { identity: id, clocks: {} };
    const words = labels[language ?? 'en'] ?? labels[(language ?? 'en').split('-')[0]] ?? labels.en;
    useLayoutEffect(() => {
        if (!visible) return;
        const previous = document.activeElement as HTMLElement | null;
        root.current?.focus({ preventScroll: true });
        return () => { if (previous?.isConnected && !previous.closest('[inert]')) previous.focus({ preventScroll: true }); };
    }, [visible]);
    return <PromptClockContext.Provider value={{ state: checkpoint ?? clocks.current, identity: id, active: visible, hydrateFirstFrame: true }}>
        <div ref={root} tabIndex={-1} data-vn-action-dialogue={id} data-vn-no-advance
            data-vn-thumbnail-dialogue aria-hidden={!visible || undefined} inert={!visible ? true : undefined}
            style={{ position: 'absolute', inset: 0, zIndex: 1, isolation: 'isolate', visibility: visible ? 'visible' : 'hidden', outline: 'none' }}
            onClick={e => e.stopPropagation()} onPointerDown={e => e.stopPropagation()}>
            {children}
            <nav data-vn-thumbnail-exclude style={{ position: 'absolute', top: 8, left: 8, display: 'flex', gap: 8, zIndex: 50 }}>
                {[[onPause, words[0]], [onHistory, words[1]]].map(([action, label]) => action &&
                    <button key={label as string} type="button" onClick={action as () => void}
                        style={{ color: '#fff', background: '#172033', border: '1px solid #9ba9be', borderRadius: 6, padding: '6px 12px' }}>{label as string}</button>)}
            </nav>
        </div>
    </PromptClockContext.Provider>;
}
