export function advanceTimedStage<T extends { particleEffects?: Record<string, any>; screen: any; characters?: Record<string, any> }>(stage: T, elapsedMs: number): T {
    let changed = false;
    const tick = (entry: any) => {
        const duration = entry.fadingOut ? entry.fadeRemainingMs : entry.remainingMs;
        if (typeof duration !== 'number') return entry;
        changed = true;
        const remaining = Math.max(0, duration - elapsedMs);
        if (remaining === 0) return null;
        return { ...entry, [entry.fadingOut ? 'fadeRemainingMs' : 'remainingMs']: remaining };
    };
    const particles: Record<string, any> = {};
    for (const [id, entry] of Object.entries(stage.particleEffects ?? {})) { const next = entry.config?.behaviorVersion === 'particles-v1' ? entry : tick(entry); if (next) particles[id] = next; }
    const overlays = (stage.screen.overlayEffects ?? []).map(tick).filter(Boolean);
    let characters = stage.characters;
    for (const key of ['movementSpeedFor', 'animationSpeedFor'] as const) for (const id of Object.keys(stage.characters ?? {})) {
        const c = (characters ?? stage.characters)![id];
        const left = c?.[key]?.remainingMs;
        if (typeof left !== 'number') continue;
        changed = true;
        if (characters === stage.characters) characters = { ...stage.characters };
        const remaining = Math.max(0, left - elapsedMs);
        if (remaining === 0) { const { [key]: _done, ...rest } = c; characters![id] = rest; }
        else characters![id] = { ...c, [key]: { ...c[key], remainingMs: remaining } };
    }
    for (const id of Object.keys(stage.characters ?? {})) {
        const c = (characters ?? stage.characters)![id], timed = c?.animationSpeedsFor;
        if (!timed || typeof timed !== 'object') continue;
        const next: Record<string, any> = {};
        let touched = false;
        for (const [anim, entry] of Object.entries<any>(timed)) {
            if (typeof entry?.remainingMs !== 'number') { next[anim] = entry; continue; }
            touched = true;
            const remaining = Math.max(0, entry.remainingMs - elapsedMs);
            if (remaining > 0) next[anim] = { ...entry, remainingMs: remaining };
        }
        if (!touched) continue;
        changed = true;
        if (characters === stage.characters) characters = { ...stage.characters };
        if (Object.keys(next).length) characters![id] = { ...c, animationSpeedsFor: next };
        else { const { animationSpeedsFor: _done, ...rest } = c; characters![id] = rest; }
    }
    return changed ? { ...stage, particleEffects: particles, screen: { ...stage.screen, overlayEffects: overlays }, ...(characters !== stage.characters ? { characters } : {}) } : stage;
}
