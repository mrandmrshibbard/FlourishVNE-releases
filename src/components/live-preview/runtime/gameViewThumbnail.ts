export async function gameViewThumbnail(root: HTMLElement | null): Promise<string | undefined> {
    if (!root || !root.clientWidth || !root.clientHeight) return undefined;
    const width = root.clientWidth, height = root.clientHeight;
    const tasks: Promise<void>[] = [];
    const resources = new Map<string, Promise<string>>();
    const raster = (source: CanvasImageSource, w: number, h: number) => {
        const canvas = document.createElement('canvas');
        const scale = Math.min(1, 960 / Math.max(w, h));
        canvas.width = Math.max(1, Math.round(w * scale)); canvas.height = Math.max(1, Math.round(h * scale));
        const ctx = canvas.getContext('2d'); if (!ctx || !w || !h) throw Error('Image unavailable');
        ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
        return canvas.toDataURL('image/png');
    };
    const embed = (url: string) => {
        if (url.startsWith('data:')) return Promise.resolve(url);
        if (!resources.has(url)) resources.set(url, new Promise((resolve, reject) => {
            const image = new Image();
            const timeout = setTimeout(() => { image.src = ''; reject(Error('Image timeout')); }, 1800);
            image.onload = () => { clearTimeout(timeout); try { resolve(raster(image, image.naturalWidth, image.naturalHeight)); } catch (e) { reject(e); } };
            image.onerror = () => { clearTimeout(timeout); reject(Error('Image unavailable')); };
            image.src = url;
        }));
        return resources.get(url)!;
    };
    try {
        const copy = (source: Node, revealDialogue = false): Node | null => {
            if (!(source instanceof Element)) return source.cloneNode(false);
            if (source.matches('[data-vn-menu-screen], [data-vn-thumbnail-exclude], script, style, audio')) return null;
            revealDialogue ||= source.hasAttribute('data-vn-thumbnail-dialogue');
            const computed = getComputedStyle(source);
            if (computed.display === 'none' || computed.visibility === 'hidden' && !revealDialogue) return null;
            let target: Element;
            if (source instanceof HTMLVideoElement || source instanceof HTMLCanvasElement) {
                target = document.createElement('img');
                const w = source instanceof HTMLVideoElement ? source.videoWidth : source.width;
                const h = source instanceof HTMLVideoElement ? source.videoHeight : source.height;
                if (w && h) target.setAttribute('src', raster(source, w, h));
            } else target = source.cloneNode(false) as Element;
            target.removeAttribute('class'); target.removeAttribute('id'); target.removeAttribute('inert');
            for (const attr of [...target.attributes]) if (attr.name.startsWith('on')) target.removeAttribute(attr.name);
            const style = (target as HTMLElement | SVGElement).style;
            if (style) {
                for (const name of computed) style.setProperty(name, computed.getPropertyValue(name));
                style.animation = 'none'; style.transition = 'none'; style.caretColor = 'transparent';
                if (revealDialogue) style.visibility = 'visible';
                for (const name of ['background-image', 'mask-image', '-webkit-mask-image']) {
                    const value = style.getPropertyValue(name);
                    const urls = [...value.matchAll(/url\(["']?([^"')]+)["']?\)/g)];
                    if (urls.length) tasks.push(Promise.all(urls.map(async match => [match[0], await embed(match[1])] as const)).then(pairs => {
                        let result = value; for (const [original, data] of pairs) result = result.replace(original, `url("${data}")`);
                        style.setProperty(name, result);
                    }));
                }
            }
            if (source instanceof HTMLImageElement) {
                target.removeAttribute('srcset'); target.removeAttribute('loading');
                if (source.complete && source.naturalWidth) target.setAttribute('src', raster(source, source.naturalWidth, source.naturalHeight));
                else if (source.currentSrc || source.src) tasks.push(embed(source.currentSrc || source.src).then(data => { target.setAttribute('src', data); }));
            }
            if (source instanceof HTMLInputElement) target.setAttribute('value', source.value);
            if (source instanceof HTMLTextAreaElement) target.textContent = source.value;
            if (!(source instanceof HTMLVideoElement || source instanceof HTMLCanvasElement || source instanceof HTMLTextAreaElement)) {
                for (const child of [...source.childNodes]) { const cloned = copy(child, revealDialogue); if (cloned) target.appendChild(cloned); }
            }
            return target;
        };
        const clone = copy(root) as HTMLElement;
        clone.style.width = `${width}px`; clone.style.height = `${height}px`;
        clone.style.position = 'relative'; clone.style.margin = '0'; clone.style.transform = 'none';
        await Promise.all(tasks);
        const html = new XMLSerializer().serializeToString(clone);
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><foreignObject width="100%" height="100%">${html}</foreignObject></svg>`;
        return await new Promise<string | undefined>(resolve => {
            const image = new Image();
            const timer = setTimeout(() => { image.src = ''; resolve(undefined); }, 1800);
            image.onerror = () => { clearTimeout(timer); resolve(undefined); };
            image.onload = () => {
                clearTimeout(timer);
                try {
                    const canvas = document.createElement('canvas'), scale = 480 / Math.max(width, height);
                    canvas.width = Math.max(1, Math.round(width * scale)); canvas.height = Math.max(1, Math.round(height * scale));
                    const ctx = canvas.getContext('2d'); if (!ctx) return resolve(undefined);
                    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, canvas.width, canvas.height);
                    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
                    resolve(canvas.toDataURL('image/jpeg', .72));
                } catch { resolve(undefined); }
            };
            image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
        });
    } catch {
        await Promise.allSettled(tasks);
        return undefined;
    }
}
