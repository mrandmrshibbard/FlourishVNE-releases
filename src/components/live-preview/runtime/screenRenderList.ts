import { VNID } from '../../../types';

export interface RenderableScreen {
    id: VNID;
    isClosing: boolean;
    inert: boolean;
}

export interface ScreenRenderListInput {
    stack: readonly VNID[];
    impliedBaseId?: VNID | null;
    screens: Record<string, { showScreensBeneath?: boolean; transitionOut?: string } | undefined>;
    closingScreens: ReadonlySet<VNID>;
    maxDepth?: number;
}

export function computeScreenRenderList(input: ScreenRenderListInput): RenderableScreen[] {
    const { stack, impliedBaseId = null, screens, closingScreens } = input;
    const maxDepth = Math.max(1, input.maxDepth ?? 4);

    const closesBeneath = (id: VNID): boolean =>
        ((screens[id]?.transitionOut) || 'fade') === 'crossfade';

    const showsBeneath = (id: VNID | null | undefined): boolean =>
        !!(id && screens[id]?.showScreensBeneath);

    const chainEndingAt = (top: VNID, topIndexInStack: number): VNID[] => {
        const collected: VNID[] = [top];
        let current: VNID = top;
        let index = topIndexInStack;
        while (showsBeneath(current) && collected.length < maxDepth) {
            let next: VNID | null = null;
            for (let i = index - 1; i >= 0; i--) {
                const candidate = stack[i];
                if (!screens[candidate]) continue;
                if (collected.includes(candidate)) continue;
                next = candidate;
                index = i;
                break;
            }
            if (next === null) {
                if (impliedBaseId && screens[impliedBaseId] && !collected.includes(impliedBaseId)) {
                    collected.push(impliedBaseId);
                }
                break;
            }
            collected.push(next);
            current = next;
        }
        return collected.reverse();
    };

    const top: VNID | null = stack.length > 0 ? stack[stack.length - 1] : (impliedBaseId ?? null);
    if (!top) return [];

    const topClosing = closingScreens.has(top);

    if (topClosing && stack.length >= 2) {
        if (showsBeneath(top)) {
            const beneathChain = chainEndingAt(stack[stack.length - 2], stack.length - 2);
            const entries: RenderableScreen[] = beneathChain.map((id, i) => ({
                id,
                isClosing: false,
                inert: i < beneathChain.length - 1,
            }));
            entries.push({ id: top, isClosing: true, inert: true });
            return entries;
        }
        const revealedChain = chainEndingAt(stack[stack.length - 2], stack.length - 2);
        const revealedEntries = revealedChain.map((id, i) => ({
            id,
            isClosing: false,
            inert: i < revealedChain.length - 1,
        }));
        return closesBeneath(top)
            ? [{ id: top, isClosing: true, inert: true }, ...revealedEntries]
            : [...revealedEntries, { id: top, isClosing: true, inert: true }];
    }

    const closingEmitted = new Set<VNID>();
    const closingBelow: RenderableScreen[] = [];
    const closingAbove: RenderableScreen[] = [];
    for (const id of stack) {
        if (id !== top && closingScreens.has(id) && !closingEmitted.has(id)) {
            closingEmitted.add(id);
            (closesBeneath(id) ? closingBelow : closingAbove).push({ id, isClosing: true, inert: true });
        }
    }
    const entries: RenderableScreen[] = [...closingBelow];
    const chain = chainEndingAt(top, stack.length - 1);
    for (let i = 0; i < chain.length; i++) {
        const id = chain[i];
        const isTop = i === chain.length - 1;
        entries.push({
            id,
            isClosing: isTop ? closingScreens.has(id) : false,
            inert: !isTop,
        });
    }
    entries.push(...closingAbove);
    return entries;
}
