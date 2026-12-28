import type { PluginManifest } from '../../types/plugins';

const FRAME_PAGE = `<!doctype html><meta charset="utf-8"><script>
addEventListener('message', function (event) {
  var data = event.data || {}, manifest = null;
  try {
    manifest = new Function('"use strict";\\n' + data.source + '\\nreturn typeof manifest !== "undefined" ? manifest : (typeof plugin !== "undefined" && plugin ? plugin.manifest : undefined);')();
    manifest = manifest === undefined ? null : JSON.parse(JSON.stringify(manifest));
  } catch (error) { manifest = null; }
  parent.postMessage({ nonce: data.nonce, manifest: manifest }, '*');
});
` + '<' + '/script>';

export function readManifestInSandbox(source: string, timeoutMs = 5000): Promise<PluginManifest | null> {
    return new Promise(resolve => {
        if (typeof document === 'undefined') { resolve(null); return; }
        const frame = document.createElement('iframe');
        frame.setAttribute('sandbox', 'allow-scripts');
        frame.setAttribute('aria-hidden', 'true');
        frame.tabIndex = -1;
        frame.style.cssText = 'position:fixed;width:0;height:0;border:0;visibility:hidden';
        const nonce = Math.random().toString(36).slice(2) + Date.now().toString(36);
        let settled = false;
        const finish = (manifest: unknown) => {
            if (settled) return;
            settled = true;
            window.removeEventListener('message', onMessage);
            clearTimeout(timer);
            frame.remove();
            resolve(manifest && typeof manifest === 'object' && !Array.isArray(manifest) ? manifest as PluginManifest : null);
        };
        const onMessage = (event: MessageEvent) => {
            if (event.source !== frame.contentWindow || event.data?.nonce !== nonce) return;
            finish(event.data.manifest);
        };
        const timer = setTimeout(() => finish(null), timeoutMs);
        window.addEventListener('message', onMessage);
        frame.addEventListener('load', () => frame.contentWindow?.postMessage({ nonce, source }, '*'));
        frame.srcdoc = FRAME_PAGE;
        document.body.appendChild(frame);
    });
}
