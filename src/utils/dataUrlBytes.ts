
export interface DecodedDataUrl {
    bytes: Uint8Array;
    mime: string;
}

export function decodeDataUrl(dataUrl: string): DecodedDataUrl {
    const comma = dataUrl.indexOf(',');
    if (!dataUrl.startsWith('data:') || comma < 0) {
        throw new Error('Not a data: URL');
    }
    const meta = dataUrl.slice(0, comma);
    const data = dataUrl.slice(comma + 1);
    const mime = meta.match(/^data:([^;,]+)/)?.[1] || 'application/octet-stream';

    if (/;base64/i.test(meta)) {
        let b64 = data.replace(/\s/g, '');
        if (b64.includes('%')) {
            try { b64 = decodeURIComponent(b64); } catch {  }
        }
        b64 = b64.replace(/-/g, '+').replace(/_/g, '/');
        const rem = b64.length % 4;
        if (rem === 2) b64 += '==';
        else if (rem === 3) b64 += '=';
        const bin = atob(b64);
        const out = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
        return { bytes: out, mime };
    }

    let text = data;
    try { text = decodeURIComponent(data); } catch {  }
    return { bytes: new TextEncoder().encode(text), mime };
}
