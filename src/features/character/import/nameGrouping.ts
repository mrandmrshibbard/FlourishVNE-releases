
export const splitNameTokens = (name: string): string[] =>
    name.toLowerCase().split(/[_\-\s.]+/).filter(Boolean);

export const stripExtension = (name: string): string => name.replace(/\.[^/.]+$/, '');

export function stripOrderPrefix(name: string): { order: number | null; name: string } {
    const m = name.match(/^(\d{1,3})[_\-.\s]+(.+)$/);
    return m ? { order: parseInt(m[1], 10), name: m[2] } : { order: null, name };
}

export const LAYER_ORDER_HINTS: { match: string[]; order: number }[] = [
    { match: ['hairback', 'backhair', 'hair_back', 'hair back', 'hair-b'], order: 50 },
    { match: ['base', 'body', 'skin', 'torso'], order: 100 },
    { match: ['leg', 'pant', 'bottom', 'skirt'], order: 200 },
    { match: ['feet', 'shoe', 'sock', 'boot'], order: 220 },
    { match: ['shirt', 'top', 'dress', 'outfit', 'cloth'], order: 300 },
    { match: ['jacket', 'coat', 'vest', 'cape', 'cloak'], order: 350 },
    { match: ['arm', 'hand'], order: 380 },
    { match: ['neck', 'collar', 'tie', 'scarf'], order: 400 },
    { match: ['face', 'head'], order: 500 },
    { match: ['blush', 'shadow', 'shading'], order: 520 },
    { match: ['brow', 'eyebrow'], order: 540 },
    { match: ['eye', 'pupil', 'sclera'], order: 560 },
    { match: ['nose'], order: 570 },
    { match: ['mouth', 'lip'], order: 580 },
    { match: ['ear'], order: 590 },
    { match: ['hair', 'bang', 'fringe'], order: 600 },
    { match: ['glasses'], order: 620 },
    { match: ['hat', 'cap', 'crown', 'horn'], order: 700 },
    { match: ['acc', 'prop', 'wing', 'tail'], order: 750 },
    { match: ['fx', 'effect', 'glow', 'highlight', 'shine'], order: 900 },
];
const UNKNOWN_ORDER = 800;

export function orderHintFor(layerName: string): number {
    const n = layerName.toLowerCase().replace(/[_\-\s]/g, '');
    for (const { match, order } of LAYER_ORDER_HINTS) {
        if (match.some(m => n.includes(m.replace(/[_\-\s]/g, '')))) return order;
    }
    return UNKNOWN_ORDER;
}

export const isKnownLayerName = (name: string): boolean => orderHintFor(name) !== UNKNOWN_ORDER;


export interface NameEntry {
    key: string;
    name: string;
    groupPath?: string[];
    sourceOrder?: number;
    visible?: boolean;
}

export interface PlannedVariant { key: string; name: string }

export type LayerMode = 'variants' | 'parts';

export interface PlannedLayer {
    name: string;
    order: number;
    variants: PlannedVariant[];
    mode: LayerMode;
    ambiguous?: boolean;
}
export interface PlannedExpression {
    name: string;
    selection: Record<string, string | null>;
    guesses?: string[];
}

export interface GroupOptions {
    useVisibility?: boolean;
}

const stem = (s: string) => s.toLowerCase().replace(/s$/, '');

export function partLayerName(groupName: string, variantName: string): string {
    const g = groupName.trim();
    const v = titleCase(variantName.trim());
    if (!v || /^default$/i.test(v)) return g;
    const gStem = stem(g);
    if (splitNameTokens(v).some(tk => stem(tk) === gStem)) return v;
    return `${g} ${v}`;
}


const titleCase = (s: string) => s.replace(/\b\w/g, c => c.toUpperCase());

export function groupSpriteNames(entries: NameEntry[], opts?: GroupOptions): PlannedLayer[] {
    const useVisibility = !!opts?.useVisibility;

    const byLayer = new Map<string, { variants: PlannedVariant[]; orders: number[]; ambiguous: boolean; visibleCount: number }>();

    const add = (layerName: string, variantName: string, key: string, order: number | null, visible: boolean, ambiguous = false) => {
        const k = layerName.trim() || 'Layer';
        const cur = byLayer.get(k) ?? { variants: [], orders: [], ambiguous: false, visibleCount: 0 };
        cur.variants.push({ key, name: variantName.trim() || 'default' });
        if (order !== null) cur.orders.push(order);
        if (visible) cur.visibleCount++;
        cur.ambiguous = cur.ambiguous || ambiguous;
        byLayer.set(k, cur);
    };

    const implicit: { key: string; tokens: string[]; order: number | null; raw: string; visible: boolean }[] = [];
    for (const e of entries) {
        const explicitGroup = e.groupPath?.length ? e.groupPath[e.groupPath.length - 1] : null;
        const base = stripExtension(e.name);
        const { order, name } = stripOrderPrefix(base);
        const visible = e.visible !== false;

        if (explicitGroup) {
            add(explicitGroup, name, e.key, e.sourceOrder ?? order, visible);
            continue;
        }
        const tokens = splitNameTokens(name);
        if (!tokens.length) { add(name || 'Layer', 'default', e.key, e.sourceOrder ?? order, visible); continue; }
        implicit.push({ key: e.key, tokens, order: e.sourceOrder ?? order, raw: name, visible });
    }

    const prefixCount = new Map<string, number>();
    for (const it of implicit) {
        for (let n = 1; n < it.tokens.length; n++) {
            const p = it.tokens.slice(0, n).join(' ');
            prefixCount.set(p, (prefixCount.get(p) ?? 0) + 1);
        }
    }
    for (const it of implicit) {
        let best: string | null = null;
        for (let n = it.tokens.length - 1; n >= 1; n--) {
            const p = it.tokens.slice(0, n).join(' ');
            if ((prefixCount.get(p) ?? 0) >= 2 || isKnownLayerName(p)) { best = p; break; }
        }
        if (best) {
            const variant = it.tokens.slice(best.split(' ').length).join(' ');
            add(best, variant, it.key, it.order, it.visible);
        } else {
            add(it.tokens.join(' '), 'default', it.key, it.order, it.visible);
        }
    }

    const layers: PlannedLayer[] = [];
    for (const [name, v] of byLayer) {
        const names = v.variants.map(x => x.name);
        const ambiguous = v.ambiguous || new Set(names).size !== names.length;

        const mode: LayerMode = useVisibility && v.variants.length > 1 && v.visibleCount >= 2 ? 'parts' : 'variants';

        layers.push({
            name: titleCase(name),
            order: v.orders.length ? Math.min(...v.orders) : orderHintFor(name),
            variants: v.variants,
            mode,
            ...(ambiguous ? { ambiguous: true } : {}),
        });
    }

    return layers.sort((a, b) => a.order - b.order);
}


const STOP_TOKENS = new Set(['default', 'base', 'normal', 'neutral', 'layer', 'copy', 'png', 'psd']);

export const tickedFromStart = (name: string, characterHas: string[]) =>
    name !== 'Default' || !characterHas.length || characterHas.some(n => n.trim().toLowerCase() === 'default');

const isDefaultName = (name: string) => /^(default|base|neutral|normal)$/i.test(name);

export function defaultVariantOf(layer: PlannedLayer): PlannedVariant | undefined {
    return layer.variants.find(v => isDefaultName(v.name)) ?? layer.variants[0];
}

export function deriveExpressions(layers: PlannedLayer[], opts?: { max?: number }): PlannedExpression[] {
    const max = opts?.max ?? 12;
    const out: PlannedExpression[] = [];
    const expression = (name: string, fits?: Map<string, string>): PlannedExpression => {
        const selection: Record<string, string | null> = {}, guesses: string[] = [];
        for (const l of layers) {
            const fit = fits?.get(l.name), fallback = fit ? undefined : defaultVariantOf(l);
            selection[l.name] = fit ?? fallback?.key ?? null;
            if (fallback && !isDefaultName(fallback.name)) guesses.push(l.name);
        }
        return { name, selection, ...(guesses.length ? { guesses } : {}) };
    };

    out.push(expression('Default'));

    const allVariantTokens = layers.flatMap(l => l.variants.map(v => splitNameTokens(v.name)));
    const ubiquitous = new Set<string>();
    if (allVariantTokens.length > 1) {
        for (const tk of allVariantTokens[0] ?? []) {
            if (allVariantTokens.every(list => list.includes(tk))) ubiquitous.add(tk);
        }
    }

    const words = [...ubiquitous].filter(tk => !STOP_TOKENS.has(tk) && !/^(v|ver|version)?\d+$/.test(tk));
    if (words.length && layers.length >= 2 && allVariantTokens.every(list => list.every(tk => ubiquitous.has(tk)))) {
        out.push(expression(titleCase(words.join(' ')), new Map(layers.map(l => [l.name, l.variants[0].key]))));
        return out;
    }

    const layersByToken = new Map<string, Map<string, string>>();
    for (const l of layers) {
        for (const v of l.variants) {
            for (const tk of splitNameTokens(v.name)) {
                if (STOP_TOKENS.has(tk) || ubiquitous.has(tk) || /^\d+$/.test(tk)) continue;
                const m = layersByToken.get(tk) ?? new Map<string, string>();
                if (!m.has(l.name)) m.set(l.name, v.key);
                layersByToken.set(tk, m);
            }
        }
    }

    const candidates = [...layersByToken.entries()]
        .filter(([, m]) => m.size >= 2)
        .sort((a, b) => b[1].size - a[1].size || a[0].localeCompare(b[0]));

    for (const [token, hits] of candidates.slice(0, max)) out.push(expression(titleCase(token), hits));

    return out;
}
