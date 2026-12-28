import { VNVariable, VNVariableBand } from './types';

export function sortedBands(variable: VNVariable | undefined): VNVariableBand[] {
    if (!variable?.bands?.length) return [];
    return [...variable.bands].sort((a, b) => a.min - b.min);
}

export function hasBands(variable: VNVariable | undefined): boolean {
    return variable?.type === 'number' && !!variable.bands?.length;
}

export function resolveBand(variable: VNVariable | undefined, value: unknown): VNVariableBand | null {
    const bands = sortedBands(variable);
    if (!bands.length) return null;
    const n = Number(value);
    if (!Number.isFinite(n)) return null;
    let found: VNVariableBand | null = null;
    for (const b of bands) {
        if (n >= b.min) found = b;
        else break;
    }
    return found;
}

export function nextBand(variable: VNVariable | undefined, band: VNVariableBand): VNVariableBand | null {
    const bands = sortedBands(variable);
    const i = bands.findIndex(b => b.id === band.id);
    return i >= 0 && i < bands.length - 1 ? bands[i + 1] : null;
}

export type BandComparison = 'inBand' | 'atLeastBand' | 'belowBand';

export function compareBand(
    variable: VNVariable | undefined,
    value: unknown,
    bandId: string,
    op: BandComparison,
): boolean {
    const band = sortedBands(variable).find(b => b.id === bandId);
    if (!band) return false;
    const n = Number(value);
    if (!Number.isFinite(n)) return false;

    if (op === 'belowBand') return n < band.min;
    if (op === 'atLeastBand') return n >= band.min;

    if (n < band.min) return false;
    const above = nextBand(variable, band);
    return above ? n < above.min : true;
}

export function valueIsInBand(variable: VNVariable | undefined, value: unknown, bandId: string): boolean {
    return compareBand(variable, value, bandId, 'inBand');
}

export function isBandOperator(op: string): op is BandComparison {
    return op === 'inBand' || op === 'atLeastBand' || op === 'belowBand';
}

export function bandRange(variable: VNVariable | undefined, band: VNVariableBand): { from: number; to: number | null } {
    const above = nextBand(variable, band);
    if (above) {
        return { from: band.min, to: above.min };
    }
    return { from: band.min, to: null };
}

export function describeBand(variable: VNVariable | undefined, band: VNVariableBand, andUpLabel = 'and up'): string {
    const { from, to } = bandRange(variable, band);
    const icon = band.icon ? `${band.icon} ` : '';
    return to === null ? `${icon}${band.name} (${from} ${andUpLabel})` : `${icon}${band.name} (${from} to below ${to})`;
}

export function formatBandedValue(variable: VNVariable | undefined, value: unknown): string {
    const raw = String(value);
    if (!hasBands(variable) || !variable?.showAs || variable.showAs === 'number') return raw;
    const band = resolveBand(variable, value);
    if (!band) return raw;
    return variable.showAs === 'both' ? `${band.name} (${raw})` : band.name;
}

export function bandById(variable: VNVariable | undefined, bandId: unknown): VNVariableBand | undefined {
    return sortedBands(variable).find(b => b.id === String(bandId));
}

export function makeBand(variable: VNVariable | undefined, id: string): VNVariableBand {
    const bands = sortedBands(variable);
    const top = bands[bands.length - 1];
    const min = top ? top.min + 10 : (variable?.min ?? 0);
    return { id, name: '', min };
}

export function validateBands(variable: VNVariable | undefined): string[] {
    const bands = sortedBands(variable);
    if (!bands.length) return [];
    const problems: string[] = [];

    for (let i = 1; i < bands.length; i++) {
        if (bands[i].min === bands[i - 1].min) {
            problems.push(`"${bands[i].name || '…'}" and "${bands[i - 1].name || '…'}" both start at ${bands[i].min}. Give one of them a different starting number.`);
        }
    }
    if (variable?.max !== undefined && bands[bands.length - 1].min > variable.max) {
        problems.push(`"${bands[bands.length - 1].name || '…'}" starts at ${bands[bands.length - 1].min}, but this variable can never go above ${variable.max}, so it can never be reached.`);
    }
    if (variable?.min !== undefined && bands[0].min > variable.min) {
        problems.push(`Values from ${variable.min} to ${bands[0].min - 1} have no name yet — they will show as a plain number.`);
    }
    for (const b of bands) {
        if (!b.name.trim()) problems.push(`One band (starting at ${b.min}) has no name yet.`);
    }
    return problems;
}
