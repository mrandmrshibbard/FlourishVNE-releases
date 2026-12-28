
const LOCAL_HEADER = 0x04034b50;
const DATA_DESCRIPTOR = 0x08074b50;
const CENTRAL_HEADER = 0x02014b50;

export interface RepairedEntry { name: string; data: Uint8Array }

export interface RepairResult {
    entries: RepairedEntry[];
    truncated: boolean;
    lost: string[];
}

async function inflateRaw(data: Uint8Array): Promise<Uint8Array> {
    const ds = new DecompressionStream('deflate-raw');

    const writer = ds.writable.getWriter();
    const pump = (async () => {
        await writer.write(data as unknown as Uint8Array<ArrayBuffer>);
        await writer.close();
    })();
    pump.catch(() => {});

    const reader = ds.readable.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        chunks.push(value);
        total += value.length;
    }
    await pump;

    const out = new Uint8Array(total);
    let at = 0;
    for (const c of chunks) { out.set(c, at); at += c.length; }
    return out;
}

export async function recoverZipEntries(bytes: Uint8Array): Promise<RepairResult> {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const entries: RepairedEntry[] = [];
    const lost: string[] = [];
    let truncated = true;
    let offset = 0;

    while (offset + 30 <= bytes.length) {
        const sig = view.getUint32(offset, true);

        if (sig === CENTRAL_HEADER) { truncated = false; break; }
        if (sig !== LOCAL_HEADER) break;

        const flags = view.getUint16(offset + 6, true);
        const method = view.getUint16(offset + 8, true);
        const declaredSize = view.getUint32(offset + 18, true);
        const nameLen = view.getUint16(offset + 26, true);
        const extraLen = view.getUint16(offset + 28, true);
        const dataStart = offset + 30 + nameLen + extraLen;
        if (dataStart > bytes.length) break;

        const name = new TextDecoder().decode(bytes.subarray(offset + 30, offset + 30 + nameLen));
        const isDir = !name || name.endsWith('/');

        if (isDir) { offset = dataStart; continue; }

        const sizeUnknown = (flags & 0x08) !== 0;

        if (!sizeUnknown) {
            const dataEnd = dataStart + declaredSize;
            if (dataEnd > bytes.length) { lost.push(name); break; }
            await take(name, bytes.subarray(dataStart, dataEnd), method, entries, lost);
            offset = dataEnd;
            continue;
        }

        let decoded: Uint8Array | null = null;
        let dataEnd = -1;
        for (const end of candidateEnds(view, bytes.length, dataStart)) {
            if (end <= dataStart) continue;
            try {
                const raw = bytes.subarray(dataStart, end);
                decoded = method === 0 ? raw.slice() : await inflateRaw(raw);
                dataEnd = end;
                break;
            } catch {  }
        }

        if (dataEnd < 0) {
            lost.push(name);
            break;
        }
        if (decoded) entries.push({ name, data: decoded });

        const hasMarker = dataEnd + 4 <= bytes.length && view.getUint32(dataEnd, true) === DATA_DESCRIPTOR;
        offset = dataEnd + (hasMarker ? 16 : 12);
    }

    return { entries, truncated, lost };
}

async function take(
    name: string, raw: Uint8Array, method: number, entries: RepairedEntry[], lost: string[],
): Promise<void> {
    try {
        entries.push({ name, data: method === 0 ? raw.slice() : await inflateRaw(raw) });
    } catch {
        lost.push(name);
    }
}

function candidateEnds(view: DataView, length: number, from: number): number[] {
    const out: number[] = [];
    const seen = new Set<number>();
    const push = (n: number) => { if (n > from && n <= length && !seen.has(n)) { seen.add(n); out.push(n); } };

    for (let i = from; i + 4 <= length && out.length < 24; i++) {
        const sig = view.getUint32(i, true);
        if (sig === DATA_DESCRIPTOR) push(i);
        else if (sig === LOCAL_HEADER || sig === CENTRAL_HEADER) { push(i - 12); push(i - 16); }
    }
    push(length - 12);
    push(length - 16);
    push(length);

    return out.sort((a, b) => a - b);
}

export async function repairFlourishArchive(
    bytes: Uint8Array,
): Promise<{ archive: Uint8Array; recovered: string[]; lost: string[] } | null> {
    const JSZip = (await import('jszip')).default;
    const { entries, lost } = await recoverZipEntries(bytes);
    if (!entries.some(e => e.name === 'project.json')) return null;

    const zip = new JSZip();
    for (const e of entries) zip.file(e.name, e.data as any);
    const archive = await zip.generateAsync({ type: 'uint8array' });
    return { archive, recovered: entries.map(e => e.name), lost };
}
