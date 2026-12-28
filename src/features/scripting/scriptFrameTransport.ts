import { SCRIPT_REALM_SOURCE, type ScriptTransport } from './scriptSandbox';

export const FRAME_SCRIPT = 'var realm = (' + SCRIPT_REALM_SOURCE + ')(function (m) { parent.postMessage(m, "*"); });'
    + 'addEventListener("message", function (e) { if (e.source === parent) realm.receive(e.data); });';
const FRAME_PAGE = '<!doctype html><meta charset="utf-8"><script>' + FRAME_SCRIPT
    + '<' + '/script>';

export function createScriptFrameTransport(): ScriptTransport {
    const frame = document.createElement('iframe');
    frame.setAttribute('sandbox', 'allow-scripts');
    frame.setAttribute('aria-hidden', 'true');
    frame.tabIndex = -1;
    frame.style.cssText = 'position:fixed;width:0;height:0;border:0;visibility:hidden';
    const handlers = new Set<(message: any) => void>();
    const queue: unknown[] = [];
    let loaded = false;
    frame.addEventListener('load', () => {
        loaded = true;
        for (const message of queue.splice(0)) frame.contentWindow?.postMessage(message, '*');
    });
    window.addEventListener('message', event => {
        if (event.source === frame.contentWindow) handlers.forEach(handler => handler(event.data));
    });
    frame.srcdoc = FRAME_PAGE;
    document.body.appendChild(frame);
    return {
        send: message => { if (loaded) frame.contentWindow?.postMessage(message, '*'); else queue.push(message); },
        onMessage: handler => { handlers.add(handler); return () => { handlers.delete(handler); }; },
    };
}
