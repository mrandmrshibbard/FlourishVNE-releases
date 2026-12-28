
import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import LivePreview from './LivePreview';
import { pluginManager } from '../features/plugins/PluginManagerService';
import { onEditorContextUpdate, EditorContext } from '../utils/windowManager';

const TestPlayWindow: React.FC = () => {
    const { t } = useTranslation('ui');
    const [runKey, setRunKey] = useState(0);

    useEffect(() => {
        try { pluginManager.setTestPlayActive(true); } catch {  }
        return () => { try { pluginManager.setTestPlayActive(false); } catch {  } };
    }, []);

    const ctxRef = useRef<Partial<EditorContext> | null>((window as any).__FLOURISH_EDITOR_CONTEXT__ || null);
    useEffect(() => {
        onEditorContextUpdate((incoming: EditorContext) => {
            ctxRef.current = incoming;
            (window as any).__FLOURISH_EDITOR_CONTEXT__ = incoming;
        });
    }, []);

    const reloadToLine = () => {
        const ctx = ctxRef.current || (window as any).__FLOURISH_EDITOR_CONTEXT__;
        if (!ctx || !ctx.activeSceneId) { setRunKey(k => k + 1); return; }
        window.dispatchEvent(new CustomEvent('flourish:hotReload', {
            detail: { sceneId: ctx.activeSceneId, commandIndex: ctx.selectedCommandIndex ?? 0 },
        }));
    };

    const btn: React.CSSProperties = {
        border: '1px solid rgba(255,255,255,0.25)', background: 'rgba(0,0,0,0.55)', color: '#fff',
        borderRadius: 6, padding: '4px 10px', fontSize: 12, cursor: 'pointer', backdropFilter: 'blur(4px)',
    };

    return (
        <div style={{ width: '100vw', height: '100vh', background: '#000', overflow: 'hidden', position: 'relative' }}>
            <div style={{ position: 'fixed', top: 64, right: 12, zIndex: 100000, display: 'flex', gap: 6 }}>
                <button style={btn} title={t('hc.hotReloadJumpToScene', "Hot reload: jump to the scene + command you're editing with the latest edits, keeping variables & inventory")} onClick={reloadToLine}>{t('hc.reloadToLine', '⟲ Reload to line')}</button>
                <button style={btn} title={t('hc.restartTheGameFromBeginning', 'Restart the game from the beginning with the latest edits from the editor')} onClick={() => setRunKey(k => k + 1)}>{t('hc.restart', '↻ Restart')}</button>
                <button style={btn} title={t('hc.closeThisWindow', 'Close this window')} onClick={() => window.close()}>✕</button>
            </div>
            <LivePreview key={runKey} onClose={() => window.close()} hideCloseButton={true} autoStartMusic={true} />
        </div>
    );
};

export default TestPlayWindow;
