export type VariableValue = string | number | boolean;
export type VariableValues = Record<string, VariableValue>;

export interface ScriptValuesHost {
    values(): VariableValues;
    state(): unknown;
    fit(id: string, value: VariableValue): VariableValue | undefined;
    apply(id: string, value: VariableValue, previous: VariableValue | undefined, handled: () => void): void;
}

export class ScriptValues {
    private waiting = new Map<string, { value: VariableValue; state: unknown; handled: boolean }>();
    constructor(private host: ScriptValuesHost) {}
    read(): VariableValues {
        const state = this.host.state(), values = { ...this.host.values() };
        for (const [id, own] of this.waiting) {
            if (own.handled && own.state !== state) this.waiting.delete(id);
            else values[id] = own.value;
        }
        return values;
    }
    write(id: string, value: VariableValue): void {
        const fitting = this.host.fit(id, value);
        if (fitting === undefined) return;
        const previous = this.read()[id];
        const own = { value: fitting, state: this.host.state(), handled: false };
        this.waiting.set(id, own);
        this.host.apply(id, fitting, previous, () => { own.handled = true; });
    }
    clear(): void { this.waiting.clear(); }
}

export function changedVariables(result: Record<string, any> | undefined, start: Record<string, any>, named: readonly string[] = []): VariableValues {
    const out: VariableValues = {};
    for (const [id, value] of Object.entries(result ?? {})) if (value !== undefined && (value !== start[id] || named.includes(id))) out[id] = value;
    return out;
}
