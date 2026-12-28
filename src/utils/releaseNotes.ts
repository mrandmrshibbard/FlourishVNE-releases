export interface ReleaseNotes { tag_name: string; body: string; published_at: string; html_url: string }
export const RELEASE_NOTES_KEY = 'githubLatestReleaseBodyCache';
const ENDPOINT = 'https://api.github.com/repos/mrandmrshibbard/FlourishVNE-releases/releases/latest';
const RELEASES = 'https://github.com/mrandmrshibbard/FlourishVNE-releases/releases/';
const MAX_AGE = 60 * 60 * 1000;

function validRelease(value: any): value is ReleaseNotes {
    return typeof value?.tag_name === 'string' && !!value.tag_name.trim()
        && typeof value.body === 'string' && typeof value.published_at === 'string'
        && typeof value.html_url === 'string' && value.html_url.startsWith(RELEASES);
}

export async function getReleaseNotes(signal?: AbortSignal): Promise<{ release: ReleaseNotes; stale: boolean }> {
    signal?.throwIfAborted();
    let cached: { release: ReleaseNotes; fetchedAt: number } | undefined;
    try {
        const value = JSON.parse(localStorage.getItem(RELEASE_NOTES_KEY) || 'null');
        if (validRelease(value?.release) && Number.isFinite(value.fetchedAt)) cached = value;
    } catch {  }
    if (cached && Date.now() >= cached.fetchedAt && Date.now() - cached.fetchedAt < MAX_AGE) return { release: cached.release, stale: false };
    const controller = new AbortController();
    const abort = () => controller.abort(); signal?.addEventListener('abort', abort, { once: true });
    const timeout = setTimeout(abort, 10000);
    try {
        if (typeof navigator !== 'undefined' && navigator.onLine === false) throw Error('Offline');
        const response = await fetch(ENDPOINT, { headers: { Accept: 'application/vnd.github+json' }, signal: controller.signal });
        if (!response.ok) throw Error('Release notes are unavailable.');
        const data = await response.json();
        const release = { ...data, body: data?.body ?? '' };
        if (!validRelease(release)) throw Error('Release notes are incomplete.');
        signal?.throwIfAborted();
        if (controller.signal.aborted) throw Error('Release check timed out.');
        try { localStorage.setItem(RELEASE_NOTES_KEY, JSON.stringify({ release, fetchedAt: Date.now() })); } catch {  }
        return { release, stale: false };
    } catch {
        signal?.throwIfAborted();
        if (cached) return { release: cached.release, stale: true };
        throw new Error('Release notes are unavailable. Connect to the internet and try again. You can keep editing and building offline.');
    } finally { clearTimeout(timeout); signal?.removeEventListener('abort', abort); }
}

export function isNewerRelease(candidate: string, current: string): boolean {
    const parse = (value: string) => /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/.exec(value);
    const a = parse(candidate), b = parse(current);
    if (!a || !b) return false;
    for (let i = 1; i <= 3; i++) {
        const x = BigInt(a[i]), y = BigInt(b[i]); if (x !== y) return x > y;
    }
    if (a[4] === b[4]) return false;
    if (!a[4]) return true; if (!b[4]) return false;
    const x = a[4].split('.'), y = b[4].split('.');
    for (let i = 0; i < Math.max(x.length, y.length); i++) {
        if (x[i] === undefined) return false; if (y[i] === undefined) return true;
        if (x[i] === y[i]) continue;
        const nx = /^\d+$/.test(x[i]), ny = /^\d+$/.test(y[i]);
        if (nx && ny) return BigInt(x[i]) > BigInt(y[i]);
        if (nx !== ny) return !nx;
        return x[i] > y[i];
    }
    return false;
}
