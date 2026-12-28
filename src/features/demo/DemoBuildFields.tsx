import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { VNProject } from '../../types/project';
import type { VNID } from '../../types';
import { DEMO_DEFAULTS, demoEndScene, demoScenes, includedDemoScenes, type DemoBuildSettings } from './demoBuild';

const box: React.CSSProperties = { margin: '12px 0', padding: '12px 16px', borderRadius: '8px', background: 'rgba(30, 41, 59, 0.5)', border: '1px solid rgba(100,116,139,0.3)', textAlign: 'left', color: '#e2e8f0' };
const field: React.CSSProperties = { background: 'rgba(15,23,42,0.8)', color: '#e2e8f0', border: '1px solid rgba(100,116,139,0.4)', borderRadius: '6px', padding: '5px 8px', fontSize: '12px', width: '100%' };
const label: React.CSSProperties = { display: 'block', fontSize: '12px', margin: '10px 0 3px', opacity: 0.9 };
const hint: React.CSSProperties = { display: 'block', fontSize: '11px', opacity: 0.7, marginTop: '3px' };

export function DemoBuildFields({ project, on, onToggle, value, onChange }: {
    project: VNProject; on: boolean; onToggle: (on: boolean) => void;
    value: DemoBuildSettings; onChange: (patch: Partial<DemoBuildSettings>) => void;
}) {
    const { t } = useTranslation('gameBuilder');
    const order = Object.values(project.scenes);
    const reachable = useMemo(() => demoScenes(project, value.endSceneId), [project.scenes, project.commonEvents, project.uiScreens, project.startSceneId, value.endSceneId]);
    const included = useMemo(() => includedDemoScenes(project, value), [project.scenes, value, reachable]);
    const inDemo = new Set(included);
    const endScene = demoEndScene(project, value);
    const toggleScene = (id: VNID, yes: boolean) => {
        const next = new Set(included);
        if (yes) next.add(id); else next.delete(id);
        onChange({ included: order.map(s => s.id).filter(sid => next.has(sid)) });
    };
    const screens = Object.values(project.uiScreens || {});
    return <div style={box} data-testid="demo-build">
        <div style={{ fontWeight: 'bold', fontSize: '13px', marginBottom: '8px' }}>{t('demo.title', 'Demo build')}</div>
        <label style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', cursor: 'pointer', fontSize: '13px' }}>
            <input type="checkbox" checked={on} onChange={e => onToggle(e.target.checked)} style={{ marginTop: '2px', accentColor: '#8b5cf6' }} data-testid="demo-make" />
            <span>
                <span style={{ fontWeight: 'bold' }}>{t('demo.make', 'Make a demo')}</span>
                <span style={hint}>{t('demo.makeHint', 'Builds a shorter version that ends where you choose. Your project isn’t changed.')}</span>
            </span>
        </label>
        {on && <div style={{ marginLeft: '24px' }}>
            <label style={label} htmlFor="demo-end">{t('demo.endAt', 'The demo ends when the player reaches')}</label>
            <select id="demo-end" style={field} value={endScene?.id ?? ''} onChange={e => onChange({ endSceneId: (e.target.value || undefined) as VNID | undefined, included: undefined })} data-testid="demo-end">
                <option value="">{t('demo.chooseScene', 'Choose a scene…')}</option>
                {order.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            {value.endSceneId && !endScene && <span role="status" style={{ ...hint, opacity: 1, color: '#fbbf24' }} data-testid="demo-end-gone">{t('demo.endGone', 'The scene where the demo ended was deleted. Choose another one.')}</span>}
            {endScene && <>
                <span style={hint} data-testid="demo-count">{t('demo.count', { count: included.length, total: order.length, defaultValue_one: '{{count}} of {{total}} scenes is in the demo.', defaultValue_other: '{{count}} of {{total}} scenes are in the demo.' })}</span>
                <details style={{ marginTop: '6px' }}>
                    <summary style={{ cursor: 'pointer', fontSize: '12px' }}>{t('demo.chooseScenes', 'Choose the scenes')}</summary>
                    <span style={hint}>{t('demo.chooseScenesHint', 'Ticked: the scenes a player can reach before the end. Untick any you want to keep for the full game.')}</span>
                    <div style={{ maxHeight: '160px', overflowY: 'auto', margin: '6px 0' }}>
                        {order.filter(s => s.id !== value.endSceneId).map(s => <label key={s.id} style={{ display: 'flex', gap: '8px', alignItems: 'center', fontSize: '12px', padding: '2px 0' }}>
                            <input type="checkbox" checked={inDemo.has(s.id)} onChange={e => toggleScene(s.id, e.target.checked)} />{s.name}
                        </label>)}
                    </div>
                    {value.included && <button type="button" style={{ fontSize: '11px', textDecoration: 'underline', background: 'none', border: 0, color: '#c4b5fd', cursor: 'pointer', padding: 0 }}
                        onClick={() => onChange({ included: undefined })}>{t('demo.reset', 'Go back to the scenes before the end')}</button>}
                </details>
            </>}
            <label style={label} htmlFor="demo-screen">{t('demo.endScreen', 'At the end, show')}</label>
            <select id="demo-screen" style={field} value={value.endScreenId ?? ''} onChange={e => onChange({ endScreenId: (e.target.value || undefined) as VNID | undefined })}>
                <option value="">{t('demo.readyMade', 'A ready-made “Thanks for playing” screen')}</option>
                {screens.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            {!value.endScreenId && <>
                <label style={label}>{t('demo.titleLabel', 'Title')}<input style={field} value={value.title ?? ''} placeholder={DEMO_DEFAULTS.title} onChange={e => onChange({ title: e.target.value || undefined })} /></label>
                <label style={label}>{t('demo.messageLabel', 'Message')}<input style={field} value={value.message ?? ''} placeholder={DEMO_DEFAULTS.message} onChange={e => onChange({ message: e.target.value || undefined })} /></label>
                <label style={label}>{t('demo.storeLabel', 'Link for “Get the full game” (optional)')}<input style={field} value={value.storeUrl ?? ''} placeholder="https://store.steampowered.com/app/…" onChange={e => onChange({ storeUrl: e.target.value || undefined })} /></label>
                <span style={hint}>{t('demo.storeHint', 'A store or wishlist page. Leave it empty for no button.')}</span>
            </>}
            <span style={{ ...hint, marginTop: '10px' }}>{t('demo.leftOut', 'Scenes that aren’t in the demo are left out of the build, with most of the pictures and sounds only they use. Characters, menus and galleries stay as they are.')}</span>
        </div>}
    </div>;
}
