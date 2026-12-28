import { decodeDataUrl } from './dataUrlBytes';

export interface PreparedAppIcon { dataUrl: string; bytes: ArrayBuffer }
const invalidIcon = () => new Error('This icon could not be read. Choose a valid PNG, JPEG or ICO image, or remove the custom icon.');

export async function prepareAppIcon(dataUrl: string, signal?: AbortSignal): Promise<PreparedAppIcon> {
    signal?.throwIfAborted();
    let bytes: Uint8Array;
    try { bytes = decodeDataUrl(dataUrl).bytes; } catch { throw invalidIcon(); }
    const starts = (...prefix: number[]) => prefix.every((value, index) => bytes[index] === value);
    const mime = starts(137, 80, 78, 71, 13, 10, 26, 10) ? 'image/png'
        : starts(255, 216, 255) ? 'image/jpeg'
        : starts(0, 0, 1, 0) ? 'image/x-icon' : null;
    if (!mime) throw invalidIcon();
    const url = URL.createObjectURL(new Blob([bytes as Uint8Array<ArrayBuffer>], { type: mime }));
    const img = new Image();
    try {
        await new Promise<void>((resolve, reject) => {
            const done = (error?: Error) => {
                clearTimeout(timeout); signal?.removeEventListener('abort', abort);
                img.onload = img.onerror = null;
                error ? reject(error) : resolve();
            };
            const abort = () => done(new DOMException('Icon preparation was cancelled.', 'AbortError'));
            const timeout = setTimeout(() => done(invalidIcon()), 30000);
            img.onload = () => done(); img.onerror = () => done(invalidIcon());
            signal?.addEventListener('abort', abort, { once: true });
            if (signal?.aborted) abort(); else img.src = url;
        });
        signal?.throwIfAborted();
        if (!img.naturalWidth || !img.naturalHeight) throw invalidIcon();
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 512;
        const context = canvas.getContext('2d');
        if (!context) throw new Error('The app icon could not be prepared. Restart Flourish and retry.');
        const scale = Math.min(512 / img.naturalWidth, 512 / img.naturalHeight);
        const width = img.naturalWidth * scale, height = img.naturalHeight * scale;
        context.drawImage(img, (512 - width) / 2, (512 - height) / 2, width, height);
        const png = canvas.toDataURL('image/png');
        const decoded = decodeDataUrl(png);
        if (decoded.mime !== 'image/png' || !decoded.bytes.length) throw invalidIcon();
        return { dataUrl: png, bytes: decoded.bytes.buffer as ArrayBuffer };
    } finally { img.src = ''; URL.revokeObjectURL(url); }
}

export async function readAppIcon(file: File, signal?: AbortSignal): Promise<PreparedAppIcon> {
    signal?.throwIfAborted();
    const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        const cleanup = () => signal?.removeEventListener('abort', abort);
        const abort = () => { reader.abort(); cleanup(); reject(new DOMException('Icon preparation was cancelled.', 'AbortError')); };
        reader.onload = () => { cleanup(); resolve(String(reader.result)); };
        reader.onerror = () => { cleanup(); reject(invalidIcon()); };
        reader.onabort = () => { cleanup(); reject(new DOMException('Icon preparation was cancelled.', 'AbortError')); };
        signal?.addEventListener('abort', abort, { once: true });
        reader.readAsDataURL(file);
    });
    return prepareAppIcon(dataUrl, signal);
}
