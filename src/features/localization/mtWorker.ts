
import { TranslationCache, prepareTranslationWasm } from './translationCache';

type Incoming =
    | { type: 'load'; id: number; model: string; redownload?: boolean }
    | { type: 'translate'; id: number; texts: string[]; model: string };

type Outgoing =
    | { type: 'progress'; status: string; file?: string; loaded?: number; total?: number; percent?: number }
    | { type: 'ready'; id: number; model: string }
    | { type: 'result'; id: number; texts: string[] }
    | { type: 'error'; id?: number; message: string };

const post = (message: Outgoing) => (self as any).postMessage(message);

const pipelines = new Map<string, any>();
let transformers: any = null;
const cache = new TranslationCache();

async function loadTransformers() {
    if (transformers) return transformers;
    const loaded = await import('@xenova/transformers');
    loaded.env.allowLocalModels = false;
    loaded.env.useBrowserCache = false;
    loaded.env.useFSCache = false;
    loaded.env.useCustomCache = true;
    loaded.env.customCache = cache;
    const wasmUrl = await prepareTranslationWasm(cache);
    loaded.env.backends.onnx.wasm.numThreads = 1;
    loaded.env.backends.onnx.wasm.simd = true;
    loaded.env.backends.onnx.wasm.wasmPaths = { 'ort-wasm-simd.wasm': wasmUrl };
    transformers = loaded;
    return transformers;
}

async function getPipeline(model: string) {
    const existing = pipelines.get(model);
    if (existing) return existing;

    const { pipeline } = await loadTransformers();
    const revision = await cache.revision(model);
    const options = {
        revision,
        quantized: true,
        progress_callback: (report: any) => {
            post({
                type: 'progress',
                status: report?.status || 'loading',
                file: report?.file,
                loaded: report?.loaded,
                total: report?.total,
                percent: typeof report?.progress === 'number' ? Math.round(report.progress) : undefined,
            });
        },
    };
    let instance;
    try { instance = await pipeline('translation', model, { ...options, local_files_only: true }); }
    catch { instance = await pipeline('translation', model, options); }
    if (cache.writeError) throw cache.writeError;
    pipelines.set(model, instance);
    return instance;
}

self.onmessage = async (event: MessageEvent<Incoming>) => {
    const message = event.data;
    try {
        if (message.type === 'load') {
            if (message.redownload) { pipelines.delete(message.model); await cache.clearModel(message.model); }
            await getPipeline(message.model);
            post({ type: 'ready', id: message.id, model: message.model });
            return;
        }

        if (message.type === 'translate') {
            const translate = await getPipeline(message.model);
            const texts: string[] = [];
            for (const text of message.texts) {
                try {
                    const output = await translate(text);
                    const first = Array.isArray(output) ? output[0] : output;
                    texts.push(String(first?.translation_text ?? ''));
                } catch {
                    texts.push('');
                }
            }
            post({ type: 'result', id: message.id, texts });
        }
    } catch (error: any) {
        post({
            type: 'error',
            id: (message as any).id,
            message: 'The translator could not be prepared. Check your connection and free storage, then retry or download this language again. ' + (error?.message || ''),
        });
    }
};

export {};
