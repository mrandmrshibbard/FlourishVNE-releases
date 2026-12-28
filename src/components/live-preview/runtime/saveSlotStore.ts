
export interface SlotStorage {
    getItem(key: string): Promise<unknown>;
    setItem(key: string, value: unknown): Promise<void>;
    removeItem(key: string): Promise<void>;
    listKeys(prefix: string): Promise<string[] | null>;
}

export const legacyKeyOf = (projectId: string) => `vn-saves-${projectId}`;
export const slotKeyOf = (projectId: string, slot: number) => `vn-saves-${projectId}-slot-${slot}`;
export const indexKeyOf = (projectId: string) => `vn-saves-${projectId}-slots`;

const PROBE_MAX_SLOT = 40;

const SLOT_KEY_RE = /-slot-(\d+)$/;

type Normalized = { ok: true; data: any; raw?: undefined } | { ok: false; raw: string; data?: undefined };
function normalize(value: unknown): Normalized | null {
    if (value == null) return null;
    if (typeof value !== 'string') return { ok: true, data: value };
    try {
        return { ok: true, data: JSON.parse(value) };
    } catch {
        return { ok: false, raw: value };
    }
}

async function quarantine(storage: SlotStorage, key: string, raw: string): Promise<boolean> {
    try {
        const qKey = `${key}-corrupt`;
        if ((await storage.getItem(qKey)) == null) await storage.setItem(qKey, raw);
        return (await storage.getItem(qKey)) === raw;
    } catch { return false;  }
}

export async function migrateLegacySaves(storage: SlotStorage, projectId: string): Promise<void> {
    const legacyKey = legacyKeyOf(projectId);
    const rawValue = await storage.getItem(legacyKey);
    if (rawValue == null) return;

    const parsed = normalize(rawValue);
    if (!parsed) return;
    if (!parsed.ok) {
        if (await quarantine(storage, legacyKey, parsed.raw)) await storage.removeItem(legacyKey);
        return;
    }

    const saves = parsed.data as Record<string, unknown>;
    if (!saves || typeof saves !== 'object' || Array.isArray(saves)) throw new Error('Save migration: invalid legacy collection; keeping source data.');
    const slots = Object.keys(saves).filter(k => /^\d+$/.test(k));

    for (const slot of slots) {
        const key = slotKeyOf(projectId, Number(slot));
        if ((await storage.getItem(key)) != null) continue;
        await storage.setItem(key, saves[slot]);
        const readBack = normalize(await storage.getItem(key));
        if (!readBack?.ok || JSON.stringify(readBack.data) !== JSON.stringify(saves[slot])) {
            throw new Error(`Save migration: slot ${slot} did not read back; keeping legacy data.`);
        }
    }
    await storage.setItem(indexKeyOf(projectId), [...new Set([...await discoverSlots(storage, projectId), ...slots.map(Number)])]);

    await storage.setItem(`${legacyKey}-legacy-backup`, parsed.data);
    await storage.removeItem(legacyKey);
}

async function discoverSlots(storage: SlotStorage, projectId: string): Promise<number[]> {
    const prefix = `vn-saves-${projectId}-slot-`;
    const keys = await storage.listKeys(prefix);
    if (keys) {
        return keys
            .map(k => SLOT_KEY_RE.exec(k)?.[1])
            .filter((m): m is string => m != null)
            .map(Number);
    }
    const idx = normalize(await storage.getItem(indexKeyOf(projectId)));
    if (idx?.ok && Array.isArray(idx.data)) {
        return (idx.data as unknown[]).filter((n): n is number => typeof n === 'number');
    }
    const found: number[] = [];
    for (let n = 0; n <= PROBE_MAX_SLOT; n++) {
        if ((await storage.getItem(slotKeyOf(projectId, n))) != null) found.push(n);
    }
    return found;
}

export async function readAllSaves<T>(storage: SlotStorage, projectId: string): Promise<Record<number, T>> {
    const out: Record<number, T> = {};
    try {
        await migrateLegacySaves(storage, projectId);
    } catch (e) {
        const legacy = normalize(await storage.getItem(legacyKeyOf(projectId)));
        if (legacy?.ok && legacy.data && typeof legacy.data === 'object' && !Array.isArray(legacy.data)) {
            for (const [slot, data] of Object.entries(legacy.data)) if (/^\d+$/.test(slot)) out[Number(slot)] = data as T;
        }
    }

    for (const slot of await discoverSlots(storage, projectId)) {
        const key = slotKeyOf(projectId, slot);
        const value = normalize(await storage.getItem(key));
        if (!value) continue;
        if (!value.ok) {
            if (await quarantine(storage, key, value.raw)) await storage.removeItem(key);
            continue;
        }
        out[slot] = value.data as T;
    }
    return out;
}

export async function writeSlot<T>(storage: SlotStorage, projectId: string, slot: number, save: T): Promise<void> {
    await storage.setItem(slotKeyOf(projectId, slot), save);
    try {
        const slots = new Set(await discoverSlots(storage, projectId));
        slots.add(slot);
        await storage.setItem(indexKeyOf(projectId), [...slots].sort((a, b) => a - b));
    } catch {  }
}

export async function deleteSlot(storage: SlotStorage, projectId: string, slot: number): Promise<void> {
    await storage.removeItem(slotKeyOf(projectId, slot));
    try {
        const slots = new Set(await discoverSlots(storage, projectId));
        slots.delete(slot);
        await storage.setItem(indexKeyOf(projectId), [...slots].sort((a, b) => a - b));
    } catch {  }
}


export type UnstoredSaves<T> = Record<number, T>;

export async function readSlots<T>(storage: SlotStorage, projectId: string, waiting: UnstoredSaves<T>): Promise<Record<number, T>> {
    return { ...await readAllSaves<T>(storage, projectId), ...waiting };
}

async function storeWaiting<T>(storage: SlotStorage, projectId: string, waiting: UnstoredSaves<T>, first?: number): Promise<boolean> {
    const slots = Object.keys(waiting).map(Number).sort((a, b) => Number(b === first) - Number(a === first));
    for (const slot of slots) {
        const save = waiting[slot];
        if (save === undefined) continue;
        try {
            await writeSlot(storage, projectId, slot, save);
            if (waiting[slot] === save) delete waiting[slot];
        } catch (e) {
            console.error('Failed to save to storage:', e);
        }
    }
    return Object.keys(waiting).length === 0;
}

export async function storeSlot<T>(storage: SlotStorage, projectId: string, waiting: UnstoredSaves<T>, slot: number, save: T): Promise<boolean> {
    waiting[slot] = save;
    return storeWaiting(storage, projectId, waiting, slot);
}

export async function eraseSlot<T>(storage: SlotStorage, projectId: string, waiting: UnstoredSaves<T>, slot: number): Promise<boolean> {
    delete waiting[slot];
    await deleteSlot(storage, projectId, slot);
    return storeWaiting(storage, projectId, waiting);
}
