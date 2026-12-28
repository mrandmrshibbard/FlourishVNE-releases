import JSZip from 'jszip';
import { buildLeanProject, collectAllAssets, generateStandaloneHTML, pruneUnusedAssets, resolveProjectAssets, stripBuildExcludedPlugins } from './gameBundler';
import { decodeDataUrl } from './dataUrlBytes';
import { getOfflineRuntime } from './offlineRuntime';
import type { VNProject } from '../types/project';

function safeAssetPath(value: string): boolean {
    return value.startsWith('assets/') && !/[\\\x00-\x1f]/.test(value)
        && value.split('/').every(part => part && part !== '.' && part !== '..');
}

export async function buildArchivedGame(input: Uint8Array): Promise<Map<string, string | Uint8Array>> {
    const zip = await JSZip.loadAsync(input);
    const entry = zip.file('project.json');
    if (!entry) throw new Error('The archive has no project.json. Export a project from Flourish first.');
    const project = JSON.parse(await entry.async('string')) as VNProject;
    if (!project || typeof project !== 'object' || !project.id || !project.scenes) {
        throw new Error('The archive does not contain a valid Flourish project.');
    }
    const files = new Map<string, string | Uint8Array>();
    const copied = new Map<string, string>();
    const readAsset = async (url: string): Promise<string> => {
        let decoded: string;
        try { decoded = decodeURIComponent(url); } catch { throw new Error('Invalid archive asset path.'); }
        if (!safeAssetPath(url) || !safeAssetPath(decoded)) {
            throw new Error('This media is not stored in the project archive. Open the project in Flourish, import the original file, then export again.');
        }
        const asset = zip.file(url) || zip.file(decoded);
        if (!asset || (asset.unsafeOriginalName && !safeAssetPath(asset.unsafeOriginalName))) {
            throw new Error(`The archive is missing a usable file: ${url}`);
        }
        const previous = copied.get(asset.name);
        if (previous) return previous;
        const bytes = await asset.async('uint8array');
        if (!bytes.length) throw new Error(`The archived file is empty: ${url}`);
        const extension = asset.name.match(/\.([a-zA-Z0-9]+)$/)?.[1] || 'bin';
        const output = `assets/archived/${copied.size + 1}.${extension}`;
        copied.set(asset.name, output);
        files.set(output, bytes);
        return output;
    };
    const copy = JSON.parse(JSON.stringify(stripBuildExcludedPlugins(pruneUnusedAssets(project).project))) as VNProject;
    const walk = async (node: any): Promise<void> => {
        if (!node || typeof node !== 'object') return;
        for (const key of Object.keys(node)) {
            const value = node[key];
            if (typeof value === 'string' && /^(assets\/|flourish-asset:)/.test(value)) {
                try { node[key] = await readAsset(value); }
                catch (error) { throw new Error(`Couldn't package "${node.name || key}". ${(error as Error).message}`); }
            }
            else if (value && typeof value === 'object') await walk(value);
        }
    };
    await walk(copy);
    const prepared = await resolveProjectAssets(copy, undefined, { readAsset: url => files.has(url) ? Promise.resolve(url) : readAsset(url) });
    const inline = collectAllAssets(prepared);
    const lean = buildLeanProject(prepared, inline);
    for (const [name, url] of Object.entries(inline)) files.set(`assets/${name}`, decodeDataUrl(url).bytes);
    files.set('index.html', await generateStandaloneHTML(lean, {
        fullscreenButton: project.buildOptions?.webFullscreenButton ? { corner: project.buildOptions.webFullscreenCorner } : null,
    }));
    files.set('THIRD_PARTY_NOTICES.txt', getOfflineRuntime().notices);
    files.set('README.txt', 'Keep index.html and the assets folder together. Open index.html in a browser or upload the complete folder to your game host.\n');
    return files;
}
