const ALLOWED = new Set([
    'div', 'span', 'p', 'br', 'hr', 'b', 'strong', 'i', 'em', 'u', 's', 'small', 'sub', 'sup', 'mark', 'code', 'pre', 'blockquote',
    'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'li', 'dl', 'dt', 'dd', 'table', 'thead', 'tbody', 'tfoot', 'tr', 'td', 'th', 'caption',
    'figure', 'figcaption', 'img', 'picture', 'source', 'video', 'audio', 'canvas', 'label', 'button', 'progress', 'meter',
    'svg', 'g', 'path', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'rect', 'text', 'tspan', 'defs', 'lineargradient', 'radialgradient', 'stop', 'clippath', 'mask', 'use', 'title',
]);
const DROPPED = new Set(['script', 'style', 'link', 'meta', 'base', 'iframe', 'frame', 'frameset', 'object', 'embed', 'applet', 'template', 'noscript', 'form', 'input', 'textarea', 'select', 'option', 'foreignobject', 'animate', 'set', 'animatemotion', 'animatetransform']);
const URL_ATTRS = new Set(['src', 'href', 'xlink:href', 'poster', 'srcset', 'background', 'action', 'formaction']);

const safeUrl = (value: string) => {
    const v = value.replace(/[\x00-\x20]/g, '').toLowerCase();
    if (/^(javascript|vbscript):/.test(v)) return false;
    if (v.startsWith('data:')) return /^data:(image\/(png|jpe?g|gif|webp|avif|bmp)|audio\/|video\/)/.test(v);
    return true;
};

export function sanitizeHtml(html: string): string {
    if (typeof DOMParser === 'undefined') return '';
    const doc = new DOMParser().parseFromString(`<body>${String(html ?? '')}</body>`, 'text/html');
    const clean = (node: Element) => {
        for (const child of Array.from(node.children)) {
            const tag = child.tagName.toLowerCase();
            if (DROPPED.has(tag)) { child.remove(); continue; }
            for (const attr of Array.from(child.attributes)) {
                const name = attr.name.toLowerCase();
                if (name.startsWith('on') || name === 'srcdoc' || name === 'formaction' || name === 'action') child.removeAttribute(attr.name);
                else if (URL_ATTRS.has(name) && (tag === 'use' ? !attr.value.trim().startsWith('#') : !safeUrl(attr.value))) child.removeAttribute(attr.name);
                else if (name === 'style' && /expression\s*\(|javascript:/i.test(attr.value)) child.removeAttribute(attr.name);
            }
            clean(child);
            if (!ALLOWED.has(tag)) child.replaceWith(...Array.from(child.childNodes));
        }
    };
    clean(doc.body);
    return doc.body.innerHTML;
}
