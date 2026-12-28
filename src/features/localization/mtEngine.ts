
export function modelFor(from: string, to: string): string | null {
    const base = (code: string) => (code || '').split('-')[0].toLowerCase();
    const source = base(from), target = base(to);
    if (!source || !target || source === target) return null;
    return `Xenova/opus-mt-${source}-${target}`;
}

const SUPPORTED_FROM_EN = ['es', 'fr', 'de', 'it', 'pt', 'ru', 'uk', 'ja', 'zh', 'ar', 'nl', 'pl', 'tr', 'fi', 'sv', 'cs', 'hi', 'id', 'vi', 'ko'];

const SUPPORTED_TO_EN = ['es', 'fr', 'de', 'it', 'ru', 'uk', 'ja', 'zh', 'ar', 'nl', 'pl', 'tr', 'fi', 'sv', 'cs', 'hi', 'id', 'vi', 'ko'];

export function canMachineTranslate(from: string, to: string): boolean {
    const base = (code: string) => (code || '').split('-')[0].toLowerCase();
    const source = base(from), target = base(to);
    if (!source || !target || source === target) return false;
    if (source === 'en') return SUPPORTED_FROM_EN.includes(target);
    if (target === 'en') return SUPPORTED_TO_EN.includes(source);
    return false;
}

export interface ModelProgress {
    status: string;
    file?: string;
    percent?: number;
    loaded?: number;
    total?: number;
}

type Pending = { resolve: (result: any) => void; reject: (error: Error) => void };

export class MachineTranslator {
    private worker: Worker | null = null;
    private pending = new Map<number, Pending>();
    private nextId = 1;
    private stopped = false;
    constructor(private onProgress?: (progress: ModelProgress) => void) {}

    private fail(error: Error): void {
        for (const pending of this.pending.values()) pending.reject(error);
        this.pending.clear();
        this.worker?.terminate();
        this.worker = null;
    }
    private ensureWorker(): Worker {
        if (this.stopped) throw new Error('Translation was stopped.');
        if (this.worker) return this.worker;
        const worker = new Worker(new URL('./mtWorker.ts', import.meta.url), { type: 'module' });
        this.worker = worker;
        worker.onmessage = (event: MessageEvent<any>) => {
            if (this.worker !== worker) return;
            const message = event.data;
            if (message?.type === 'progress') { this.onProgress?.(message); return; }
            const pending = this.pending.get(message?.id);
            if (!pending) return;
            if (message.type === 'ready') pending.resolve(undefined);
            else if (message.type === 'result') pending.resolve(message.texts || []);
            else if (message.type === 'error') pending.reject(new Error(message.message || 'The translator failed.'));
            else return;
            this.pending.delete(message.id);
        };
        worker.onerror = () => { if (this.worker === worker) this.fail(new Error('The translator stopped unexpectedly. Retry the download or draft.')); };
        worker.onmessageerror = () => { if (this.worker === worker) this.fail(new Error('The translator returned an unreadable response. Retry the draft.')); };
        return worker;
    }
    private request(type: 'load' | 'translate', from: string, to: string, extra: object = {}): Promise<any> {
        if (!canMachineTranslate(from, to)) return Promise.reject(new Error('There is no translator for that pair of languages.'));
        const worker = this.ensureWorker(), id = this.nextId++;
        return new Promise((resolve, reject) => {
            this.pending.set(id, { resolve, reject });
            try { worker.postMessage({ type, id, model: modelFor(from, to), ...extra }); }
            catch (error) { this.pending.delete(id); reject(error); }
        });
    }
    async load(from: string, to: string, redownload = false): Promise<void> {
        await this.request('load', from, to, { redownload });
    }
    translate = async (texts: string[], from: string, to: string): Promise<string[]> => this.request('translate', from, to, { texts });
    dispose(): void {
        this.stopped = true;
        this.fail(new Error('Translation was stopped.'));
    }
}

export function machineTranslationAvailable(): boolean {
    return typeof window !== 'undefined'
        && !!(window as any).electronAPI
        && typeof Worker !== 'undefined';
}
