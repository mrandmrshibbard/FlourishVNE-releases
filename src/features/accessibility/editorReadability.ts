import { accessibilityManager } from './AccessibilityManager';
import { editorSpeech } from './editorSpeech';

const excluded = '[data-vn-surface],script,style,svg,canvas';

export function installEditorReadability() {
    let frame = 0;
    const marked = new Set<HTMLElement>();
    const surfaces = new Set<HTMLElement>();
    let lastSection = '';
    let readerEnabled = false;
    let spokenSection = '';
    let spokenVoice = '';
    const observer = new MutationObserver(records => {
        if (records.some(record => {
            const element = record.target instanceof Element ? record.target : record.target.parentElement;
            return !element?.closest(excluded);
        })) schedule();
    });
    const observe = () => {
        observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class', 'style', 'data-vn-surface', 'data-editor-active-tab', 'aria-label', 'aria-current'] });
        observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'style'] });
    };
    function clear() {
        for (const el of marked) {
            el.removeAttribute('data-editor-font');
            el.style.removeProperty('--editor-font-size');
        }
        marked.clear();
        for (const el of surfaces) {
            el.style.removeProperty('--editor-surface-font');
            el.style.removeProperty('--editor-surface-color');
        }
        surfaces.clear();
    }
    function refresh() {
        frame = 0;
        observer.disconnect();
        clear();
        const root = document.documentElement;
        const contrast = root.classList.contains('high-contrast');
        root.classList.remove('high-contrast');
        const surfaceDefaults = Array.from(document.querySelectorAll<HTMLElement>('[data-vn-surface]'))
            .map(el => [el, getComputedStyle(el).fontSize, getComputedStyle(el).color] as const);
        root.classList.toggle('high-contrast', contrast);
        for (const [el, font, color] of surfaceDefaults) {
            el.style.setProperty('--editor-surface-font', font);
            el.style.setProperty('--editor-surface-color', color);
            surfaces.add(el);
        }
        const active = document.querySelector('[data-editor-active-tab]')?.getAttribute('data-editor-active-tab');
        const preferences = accessibilityManager.getPreferences();
        const name = document.querySelector('[data-editor-tab][aria-current="page"]')?.getAttribute('aria-label')?.trim();
        const section = active && name ? `${active}:${name}` : '';
        if (preferences.screenReaderMode && section && (section !== lastSection || !readerEnabled)) accessibilityManager.announce(name!);
        if (!preferences.screenReaderMode && readerEnabled) accessibilityManager.clearAnnouncement();
        lastSection = section; readerEnabled = preferences.screenReaderMode;
        if (preferences.speakEditorSections && document.hasFocus() && section) {
            if (section !== spokenSection || preferences.editorVoice !== spokenVoice) {
                spokenSection = section; spokenVoice = preferences.editorVoice;
                void editorSpeech.speak(name!, preferences.editorVoice);
            }
        } else if (spokenSection) { spokenSection = ''; editorSpeech.stop(); }
        if (accessibilityManager.getPreferences().largeText) {
            const sizes = Array.from(document.body.querySelectorAll<HTMLElement>('*'))
                .filter(el => el instanceof HTMLElement && !el.closest(excluded))
                .map(el => [el, Number.parseFloat(getComputedStyle(el).fontSize)] as const);
            for (const [el, size] of sizes) {
                if (!Number.isFinite(size) || size === 0) continue;
                el.style.setProperty('--editor-font-size', `${Math.max(12, size) * 1.2}px`);
                el.setAttribute('data-editor-font', '');
                marked.add(el);
            }
        }
        observe();
    }
    function schedule() { if (!frame) frame = requestAnimationFrame(refresh); }
    const unsubscribe = accessibilityManager.subscribe(schedule);
    const blur = () => { spokenSection = ''; editorSpeech.stop(); };
    window.addEventListener('focus', schedule);
    window.addEventListener('blur', blur);
    observe(); schedule();
    return () => { unsubscribe(); window.removeEventListener('focus', schedule); window.removeEventListener('blur', blur); editorSpeech.stop(); accessibilityManager.clearAnnouncement(); observer.disconnect(); cancelAnimationFrame(frame); clear(); };
}
