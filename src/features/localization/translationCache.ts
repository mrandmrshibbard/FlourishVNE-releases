const DATABASE = 'flourish-translation-resources-v1';
const STORE = 'resources';
type Entry = { data: Blob; hash: string; headers: [string, string][] };
const digest = async (data: ArrayBuffer) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', data)), b => b.toString(16).padStart(2, '0')).join('');

export class TranslationCache {
    private database?: Promise<IDBDatabase>;
    writeError: Error | null = null;
    private open(): Promise<IDBDatabase> {
        return this.database ??= new Promise((resolve, reject) => {
            const request = indexedDB.open(DATABASE, 1);
            request.onupgradeneeded = () => request.result.createObjectStore(STORE);
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => { this.database = undefined; reject(new Error('The translation download cache could not be opened.')); };
            request.onblocked = () => { this.database = undefined; reject(new Error('Close other translation windows and retry.')); };
        });
    }
    private async transaction<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
        const db = await this.open();
        return new Promise((resolve, reject) => {
            const tx = db.transaction(STORE, mode), request = action(tx.objectStore(STORE));
            tx.oncomplete = () => resolve(request.result);
            tx.onabort = tx.onerror = () => reject(new Error('Translation resources could not be saved. Check free storage and retry the download.'));
        });
    }
    async match(key: string): Promise<Response | undefined> {
        const entry = await this.transaction<Entry | undefined>('readonly', store => store.get(key));
        if (!entry) return undefined;
        if (!(entry.data instanceof Blob) || typeof entry.hash !== 'string' || !Array.isArray(entry.headers)) {
            await this.remove(key); return undefined;
        }
        const data = await entry.data.arrayBuffer();
        if (!data.byteLength || await digest(data) !== entry.hash) {
            await this.transaction('readwrite', store => store.delete(key));
            return undefined;
        }
        return new Response(data, { headers: entry.headers });
    }
    async remove(key: string): Promise<void> {
        await this.transaction('readwrite', store => store.delete(key));
    }
    async put(key: string, response: Response): Promise<void> {
        try {
            if (!response.ok) throw new Error('The translation resource download was incomplete.');
            const data = await response.arrayBuffer();
            if (!data.byteLength) throw new Error('The translation resource download was empty.');
            if (/\.json(?:\?|$)/.test(key)) JSON.parse(new TextDecoder().decode(data));
            const headers: [string, string][] = [];
            response.headers.forEach((value, name) => headers.push([name, value]));
            const entry: Entry = { data: new Blob([data]), hash: await digest(data), headers };
            await this.transaction('readwrite', store => store.put(entry, key));
        } catch (error) {
            this.writeError = error instanceof Error ? error : new Error('The translation download could not be saved.');
            throw this.writeError;
        }
    }
    async clearModel(model: string): Promise<void> {
        const keys = await this.transaction<IDBValidKey[]>('readonly', store => store.getAllKeys());
        for (const key of keys) if (typeof key === 'string' && (key.startsWith(`https://huggingface.co/${model}/`) || key === `https://huggingface.co/api/models/${model}`)) {
            await this.transaction('readwrite', store => store.delete(key));
        }
        this.writeError = null;
    }
    async revision(model: string): Promise<string> {
        const url = `https://huggingface.co/api/models/${model}`;
        const cached = await this.match(url);
        const response = cached || await fetch(url, { signal: AbortSignal.timeout(60000) });
        if (!response.ok) throw new Error('This language download is unavailable. Check your connection and retry.');
        const info = await response.clone().json();
        if (!/^[a-f0-9]{40}$/.test(info.sha)) throw new Error('The language download has no valid version identifier.');
        if (!cached) await this.put(url, response);
        return info.sha;
    }
}

export const TRANSLATION_WASM = {
    url: 'https://cdn.jsdelivr.net/npm/@xenova/transformers@2.17.2/dist/ort-wasm-simd.wasm',
    sha256: '9bd07bababc65f53d061f457233eeae501be7ceb8a2adb9eef52d87fe776d865',
};

export async function prepareTranslationWasm(cache: TranslationCache): Promise<string> {
    const cached = await cache.match(TRANSLATION_WASM.url);
    const response = cached || await fetch(TRANSLATION_WASM.url, { signal: AbortSignal.timeout(120000) });
    if (!response.ok) throw new Error('The translation runtime could not be downloaded. Check your connection and retry.');
    const data = await response.arrayBuffer();
    if (await digest(data) !== TRANSLATION_WASM.sha256) {
        if (cached) await cache.remove(TRANSLATION_WASM.url);
        throw new Error('The translation runtime download is damaged. Retry the download.');
    }
    if (!cached) await cache.put(TRANSLATION_WASM.url, new Response(data, { headers: { 'Content-Type': 'application/wasm' } }));
    return URL.createObjectURL(new Blob([data], { type: 'application/wasm' }));
}
