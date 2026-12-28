import react from '../vendor/offline/react-18.3.1.js?raw';
import reactDom from '../vendor/offline/react-dom-18.3.1.js?raw';
import tailwind from '../vendor/offline/tailwind-3.4.17.js?raw';
import fonts from '../vendor/offline/fonts/fonts.inline.txt?raw';
import notices from '../vendor/offline/THIRD_PARTY_NOTICES.txt?raw';

export function getOfflineRuntime() {
    const resources = { react, reactDom, tailwind, fonts, notices };
    for (const [name, contents] of Object.entries(resources)) {
        if (!contents.trim()) {
            throw new Error(`The installed game resource "${name}" is missing. Repair the Flourish installation before building again.`);
        }
    }
    return resources;
}

export function inlineScript(source: string): string {
    return source.replace(/<\/script/gi, '<\\/script');
}
