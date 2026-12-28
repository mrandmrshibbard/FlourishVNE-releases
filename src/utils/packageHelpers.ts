
export const dataUrlToBlob = async (dataUrl: string): Promise<{ blob: Blob, mimeType: string }> => {
    const parts = dataUrl.split(',');
    if (parts.length < 2) {
        console.error("Malformed data URL:", dataUrl);
        return { blob: new Blob(), mimeType: 'application/octet-stream' };
    }
    const meta = parts[0];
    const data = parts[1];

    const mimeMatch = meta.match(/:(.*?);/);
    const mimeType = (mimeMatch && mimeMatch[1]) ? mimeMatch[1] : 'application/octet-stream';

    const isBase64 = meta.includes(';base64');

    let byteString;
    try {
        byteString = isBase64 ? atob(data) : decodeURIComponent(data);
    } catch (e) {
        console.error("Failed to decode data URL content:", e);
        return { blob: new Blob(), mimeType: 'application/octet-stream' };
    }

    const arrayBuffer = new ArrayBuffer(byteString.length);
    const intArray = new Uint8Array(arrayBuffer);
    for (let i = 0; i < byteString.length; i++) {
        intArray[i] = byteString.charCodeAt(i);
    }

    const blob = new Blob([intArray], { type: mimeType });
    return { blob, mimeType };
};

export const fetchUrlToBlob = async (url: string): Promise<{ blob: Blob, mimeType: string } | null> => {
    try {
        const res = await fetch(url);
        if (!res.ok) return null;
        const blob = await res.blob();
        return { blob, mimeType: blob.type || (res.headers.get('content-type') || '') };
    } catch (e) {
        console.warn('Could not fetch remote asset for embedding:', url, e);
        return null;
    }
};

export const mimeToExtension = (mimeType: string): string => {
    if (!mimeType) return 'bin';

    const mimeMap: { [key: string]: string } = {
        'image/jpeg': 'jpg',
        'image/png': 'png',
        'image/gif': 'gif',
        'image/webp': 'webp',
        'image/svg+xml': 'svg',
        'audio/mpeg': 'mp3',
        'audio/ogg': 'ogg',
        'audio/wav': 'wav',
        'audio/webm': 'weba',
        'audio/mp4': 'm4a',
        'video/mp4': 'mp4',
        'video/webm': 'webm',
        'video/ogg': 'ogv',
        'font/ttf': 'ttf',
        'font/otf': 'otf',
        'application/x-font-ttf': 'ttf',
        'application/x-font-otf': 'otf',
        'application/font-sfnt': 'ttf',
        'application/octet-stream': 'bin',
    };

    if (mimeMap[mimeType]) {
        return mimeMap[mimeType];
    }

    const parts = mimeType.split('/');
    if (parts.length < 2) return 'bin';

    return parts[1].split('+')[0];
};

export const extensionToMime = (extension: string): string => {
    const ext = extension.toLowerCase();
    const mimeMap: { [key: string]: string } = {
        'jpg': 'image/jpeg',
        'jpeg': 'image/jpeg',
        'png': 'image/png',
        'gif': 'image/gif',
        'webp': 'image/webp',
        'svg': 'image/svg+xml',
        'mp3': 'audio/mpeg',
        'ogg': 'audio/ogg',
        'wav': 'audio/wav',
        'weba': 'audio/webm',
        'm4a': 'audio/mp4',
        'mp4': 'video/mp4',
        'webm': 'video/webm',
        'ogv': 'video/ogg',
        'ttf': 'font/ttf',
        'otf': 'font/otf',
        'bin': 'application/octet-stream',
    };
    return mimeMap[ext] || 'application/octet-stream';
};

export const sanitizeFilename = (name: string, fallback: string): string => {
    if (!name || name.trim() === '') {
        return fallback;
    }
    return name.replace(/[^a-z0-9_.\-]/gi, '_').replace(/_{2,}/g, '_').toLowerCase();
};
