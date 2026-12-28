export const OLD_MANAGED = /^assets\/managed\/(\d+)\.\w+$/;
export const OLD_EMBEDDED = /^assets\/[^/]+_(\d+)\.\w+$/;

export interface OldArtNames { managed?: string[]; embedded?: string[] }

export function contentName(text: string): string {
    let a = 0xdeadbeef, b = 0x41c6ce57;
    for (let i = 0; i < text.length; i++) { const c = text.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
    b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    return [a, b].map(half => (half >>> 0).toString(16).padStart(8, '0')).join('');
}

export function storedArtNamer(): (identity: string, storedPath: string, extension: string) => { name: string; isNew: boolean } {
    const taken = new Map<string, string>();
    return (identity, storedPath, extension) => {
        const stem = storedPath.split('/').pop()!.replace(/\.[^.]*$/, '');
        const hashed = /^[0-9a-f]{64}$/i.test(stem);
        const plain = stem.replace(/[^a-zA-Z0-9_-]+/g, '-').slice(0, 60);
        const base = hashed ? stem.slice(0, 16).toLowerCase() : /[a-zA-Z_-]/.test(plain) ? plain : 'file-' + plain;
        const content = hashed ? stem.toLowerCase() + '.' + extension : identity;
        for (let n = 1; ; n++) {
            const name = 'assets/managed/' + base + (n > 1 ? '-' + n : '') + '.' + extension, by = taken.get(name.toLowerCase());
            if (by === content) return { name, isNew: false };
            if (by === undefined) { taken.set(name.toLowerCase(), content); return { name, isNew: true }; }
        }
    };
}
