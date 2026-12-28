import { createContext } from 'react';
export type WinPolicy = 'legacy' | 'opening' | 'edge' | 'game';
export interface WinRecord { fired: boolean; met: boolean; }
export interface WinSnapshot { records: Record<string, WinRecord>; open?: string[]; }
export const winPolicy = (win: { type: string; operator?: string; repeat?: WinPolicy }): WinPolicy =>
    win.repeat ?? (win.type === 'variable' && !win.operator ? 'opening' : 'legacy');

export class ScreenWins {
    private records: Record<string, WinRecord> = {};
    private open = new Set<string>();
    sync(ids: string[]) {
        const next = new Set(ids);
        for (const id of this.open) if (!next.has(id)) {
            delete this.records[`${id}:opening`]; delete this.records[`${id}:edge`];
        }
        this.open = next;
    }
    observe(id: string, policy: WinPolicy | undefined, met: boolean): boolean {
        if (!policy || policy === 'legacy') return met;
        if (!this.open.has(id)) return false;
        const key = `${id}:${policy}`, previous = this.records[key];
        const fire = met && (policy === 'edge' ? !previous?.met : !previous?.fired);
        this.records[key] = { fired: !!previous?.fired || fire, met };
        return fire;
    }
    snapshot(): WinSnapshot { return { records: structuredClone(this.records), open: [...this.open] }; }
    restore(snapshot?: WinSnapshot) {
        this.records = {};
        for (const [key, record] of Object.entries(snapshot?.records ?? {})) {
            if (record && typeof record.fired === 'boolean' && typeof record.met === 'boolean') this.records[key] = { ...record };
        }
        this.open = new Set((snapshot?.open ?? []).filter(id => typeof id === 'string'));
    }
    reset() { this.restore(); }
}
export const ScreenWinsContext = createContext<ScreenWins | null>(null);
