import { projectForPlayers } from '../features/project/copyIdentity';
import { contentName, storedArtNamer } from './builtArtNames';
import { companyLogoIssues } from './companyLogo';
import {hasOpaqueAssetConsumers} from './opaqueAssetConsumers';
import {inventoryProjectReferences} from './projectReferences';

import JSZip from 'jszip';
import { getOfflineRuntime, inlineScript } from './offlineRuntime';
import { VNProject } from '../types/project';
import { VNPlugin } from '../types/plugins';
import { UIActionType } from '../types/shared';
import { getGameEngineCode } from './gameEngineBundle';
import { decodeDataUrl } from './dataUrlBytes';
import { FLOURISH_ITCH_URL } from './flourishLinks';
import { SLIDE_KEYFRAMES } from '../components/live-preview/systems/stageSpots';
import { emptyShrinkStats, shrinkEmbeddedMedia, shrinkKind, shrinkOptionsFor, shrinkStoredFile, shrinkVariant, type ShrinkOptions, type ShrinkStats } from './buildShrink';

export interface BuildProgress {
  step: string;
  progress: number;
  message: string;
  shrinkDone?: number;
  shrinkTotal?: number;
  shrinkStats?: import('./buildShrink').ShrinkStats;
}

export type ProgressCallback = (progress: BuildProgress) => void;

function extToMime(ext: string): string {
  const e = ext.toLowerCase();
  const map: Record<string, string> = {
    png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml', bmp: 'image/bmp',
    mp4: 'video/mp4', webm: 'video/webm', ogv: 'video/ogg', mov: 'video/quicktime', m4v: 'video/x-m4v',
    mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg', m4a: 'audio/mp4', aac: 'audio/aac', flac: 'audio/flac',
    ttf: 'font/ttf', otf: 'font/otf', woff: 'font/woff', woff2: 'font/woff2',
  };
  return map[e] || 'application/octet-stream';
}

function bytesToDataUrl(bytes: Uint8Array, mime: string): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode.apply(null, Array.from(bytes.subarray(i, i + chunk)) as any);
  }
  return `data:${mime};base64,${btoa(binary)}`;
}

async function fetchAsDataURL(url: string): Promise<string> {
  if (url.startsWith('flourish-asset:')) {
    const api = typeof window !== 'undefined' ? (window as any).electronAPI : undefined;
    const { store, rel } = managedAssetLocation(url);
    const bytes = await readManagedAsset(api, store, rel);
    return bytesToDataUrl(bytes, extToMime(rel.split('.').pop() || 'bin'));
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const resp = await fetch(url, { signal: controller.signal });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const blob = await resp.blob();
    if (!blob.size || /^text\/html\b/i.test(blob.type)) throw new Error('The file is missing or returned a web page.');
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } finally {
    clearTimeout(timeout);
  }
}

function managedAssetLocation(url: string): { store: string; rel: string } {
  const parsed = new URL(url);
  const rel = decodeURIComponent(parsed.pathname).replace(/^\//, '');
  if (!parsed.hostname || parsed.username || parsed.password || parsed.port || parsed.search || parsed.hash
      || !rel.startsWith('assets/') || /[\\\x00-\x1f]/.test(rel)
      || rel.split('/').some(part => !part || part === '.' || part === '..')) {
    throw new Error('Invalid managed asset location.');
  }
  return { store: parsed.hostname, rel };
}

async function readManagedAsset(api: any, store: string, rel: string): Promise<Uint8Array> {
  if (!api?.readProjectAsset) throw new Error('The project file store is unavailable in this window.');
  const result = await api.readProjectAsset(store, rel);
  if (!result?.success || !result.data) throw new Error('The project file could not be read.');
  const bytes = new Uint8Array(result.data);
  if (!bytes.byteLength) throw new Error('The project file is empty.');
  return bytes;
}

function assetBuildError(label: string, cause: unknown): Error {
  const detail = cause instanceof Error ? cause.message : 'The file could not be read.';
  return new Error(`Couldn't package "${label}". ${detail} Re-import the original file using its asset or font controls, then build again. For offline builds, import a local copy of any linked online media. Your project has not been changed.`);
}

export async function resolveProjectAssets(
  project: VNProject,
  onProgress?: ProgressCallback,
  options: { deferManaged?: boolean; readAsset?: (url: string) => Promise<string> } = {}
): Promise<VNProject> {
  const resolved: VNProject = JSON.parse(JSON.stringify(project));

  const isFilePath = (url: string | undefined | null): url is string =>
    !!url && !url.startsWith('data:') && !(options.deferManaged && url.startsWith('flourish-asset:'));

  const tasks: { obj: any; key: string; url: string }[] = [];

  Object.values(resolved.backgrounds || {}).forEach(bg => {
    if (isFilePath(bg.imageUrl)) tasks.push({ obj: bg, key: 'imageUrl', url: bg.imageUrl });
    if (isFilePath((bg as any).videoUrl)) tasks.push({ obj: bg, key: 'videoUrl', url: (bg as any).videoUrl });
  });

  Object.values(resolved.images || {}).forEach(img => {
    if (isFilePath(img.imageUrl)) tasks.push({ obj: img, key: 'imageUrl', url: img.imageUrl });
    if (isFilePath((img as any).videoUrl)) tasks.push({ obj: img, key: 'videoUrl', url: (img as any).videoUrl });
  });

  Object.values(resolved.audio || {}).forEach(audio => {
    if (isFilePath(audio.audioUrl)) tasks.push({ obj: audio, key: 'audioUrl', url: audio.audioUrl });
  });

  Object.values(resolved.videos || {}).forEach(video => {
    if (isFilePath(video.videoUrl)) tasks.push({ obj: video, key: 'videoUrl', url: video.videoUrl });
  });

  Object.values(resolved.characters || {}).forEach(char => {
    if (isFilePath(char.baseImageUrl)) tasks.push({ obj: char, key: 'baseImageUrl', url: char.baseImageUrl });
    if (isFilePath((char as any).baseVideoUrl)) tasks.push({ obj: char, key: 'baseVideoUrl', url: (char as any).baseVideoUrl });
    if (isFilePath(char.fontUrl)) tasks.push({ obj: char, key: 'fontUrl', url: char.fontUrl });
    Object.values(char.layers || {}).forEach(layer => {
      Object.values(layer.assets || {}).forEach(asset => {
        if (isFilePath(asset.imageUrl)) tasks.push({ obj: asset, key: 'imageUrl', url: asset.imageUrl });
        if (isFilePath((asset as any).videoUrl)) tasks.push({ obj: asset, key: 'videoUrl', url: (asset as any).videoUrl });
        Object.values((asset as any).poseArt || {}).forEach((art: any) => {
          if (isFilePath(art.imageUrl)) tasks.push({ obj: art, key: 'imageUrl', url: art.imageUrl });
          if (isFilePath(art.videoUrl)) tasks.push({ obj: art, key: 'videoUrl', url: art.videoUrl });
        });
      });
    });
    Object.values((char as any).poses || {}).forEach((pose: any) => {
      if (isFilePath(pose.baseImageUrl)) tasks.push({ obj: pose, key: 'baseImageUrl', url: pose.baseImageUrl });
      if (isFilePath(pose.baseVideoUrl)) tasks.push({ obj: pose, key: 'baseVideoUrl', url: pose.baseVideoUrl });
    });
  });

  Object.values((resolved as any).fonts || {}).forEach((font: any) => {
    if (font && isFilePath(font.fontUrl)) tasks.push({ obj: font, key: 'fontUrl', url: font.fontUrl });
  });

  if (tasks.length === 0) return resolved;

  onProgress?.({
    step: 'resolve-assets',
    progress: 5,
    message: `Resolving ${tasks.length} asset(s)...`
  });

  const BATCH = 10;
  for (let i = 0; i < tasks.length; i += BATCH) {
    const batch = tasks.slice(i, i + BATCH);
    const results = await Promise.all(batch.map(async t => {
      try {
        if (options.readAsset) return await options.readAsset(t.url);
        const api = typeof window !== 'undefined' ? (window as any).electronAPI : undefined;
        const source = t.url.startsWith('assets/') && api?.readProjectAsset
          ? `flourish-asset://${project.id}/${t.url}` : t.url;
        if (options.deferManaged && source.startsWith('flourish-asset:')) return source;
        return await fetchAsDataURL(source);
      }
      catch (error) { throw assetBuildError(`${t.obj.name || t.obj.id || 'Asset'} (${t.key})`, error); }
    }));
    batch.forEach((t, idx) => {
      t.obj[t.key] = results[idx];
    });
    onProgress?.({
      step: 'resolve-assets',
      progress: 5 + ((i + batch.length) / tasks.length) * 5,
      message: `Resolved ${Math.min(i + BATCH, tasks.length)}/${tasks.length} assets...`
    });
  }

  return resolved;
}

export type AddStoredFile = (relPath: string, store: string, storedPath: string, label: string) => void;
export interface BuildShrink { options: ShrinkOptions; stats: ShrinkStats }
const BUILD_CACHE_STORE = 'build-cache:';
export async function streamManagedAssets(
  project: VNProject,
  addFile: (relPath: string, bytes: Uint8Array) => void,
  addStored?: AddStoredFile,
  shrink?: BuildShrink,
  onProgress?: ProgressCallback,
): Promise<VNProject> {
  const api = typeof window !== 'undefined' ? (window as any).electronAPI : undefined;
  const clone: VNProject = JSON.parse(JSON.stringify(project));
  const written = new Map<string, string>(), nameFor = storedArtNamer(), inOldOrder: string[] = [];
  let shrinkTotal = 0, shrinkDone = 0;
  if (shrink) {
    const seen = new Set<string>();
    const count = (node: any): void => {
      if (!node || typeof node !== 'object') return;
      for (const value of Object.values(node)) {
        if (typeof value === 'string' && value.startsWith('flourish-asset:') && !seen.has(value)) {
          seen.add(value);
          const ext = value.match(/\.([a-zA-Z0-9]+)$/)?.[1] ?? '', kind = shrinkKind(ext);
          if (kind && shrinkVariant(kind, shrink.options)) shrinkTotal++;
        } else count(value);
      }
    };
    count(clone);
  }
  const handle = async (val: string, label: string): Promise<string> => {
    if (!val.startsWith('flourish-asset:')) return val;
    try {
      const { store, rel } = managedAssetLocation(val);
      const identity = store + '/' + rel;
      const previous = written.get(identity);
      if (previous) return previous;
      if (shrink) {
        const ext = rel.match(/\.([a-zA-Z0-9]+)$/)?.[1] ?? '', kind = shrinkKind(ext);
        if (kind && shrinkVariant(kind, shrink.options)) {
          onProgress?.({ step: 'assets', progress: 10, message: `Making the game smaller (${shrinkDone + 1}/${shrinkTotal})...`, shrinkDone, shrinkTotal });
          const shrunk = await shrinkStoredFile(store, rel, shrink.options, shrink.stats, () => readManagedAsset(api, store, rel));
          shrinkDone++;
          if (shrunk) {
            const { name: output, isNew } = nameFor(identity, rel, shrunk.ext);
            if (!isNew) {  }
            else if (addStored && shrunk.cacheRel) addStored(output, BUILD_CACHE_STORE + store, shrunk.cacheRel, label);
            else if (shrunk.bytes) addFile(output, shrunk.bytes);
            else {
              const read = await api?.buildCacheRead?.(store, shrunk.cacheRel);
              if (!read?.success || !read.data) throw new Error('A converted file could not be read.');
              addFile(output, new Uint8Array(read.data));
            }
            written.set(identity, output);
            inOldOrder.push(output);
            return output;
          }
        }
      }
      const extension = rel.match(/\.([a-zA-Z0-9]+)$/)?.[1] || 'bin';
      const { name: output, isNew } = nameFor(identity, rel, extension);
      if (!isNew) {  }
      else if (addStored) addStored(output, store, rel, label);
      else addFile(output, await readManagedAsset(api, store, rel));
      written.set(identity, output);
      inOldOrder.push(output);
      return output;
    } catch (error) { throw assetBuildError(label, error); }
  };
  const walk = async (node: any, path: string): Promise<void> => {
    if (!node || typeof node !== 'object') return;
    for (const key of Object.keys(node)) {
      const label = (node.name || path) + ' (' + key + ')';
      if (typeof node[key] === 'string') node[key] = await handle(node[key], label);
      else await walk(node[key], path + '.' + key);
    }
  };
  await walk(clone, 'Project');
  if (inOldOrder.length) clone.oldArtNames = { managed: inOldOrder };
  return clone;
}

export async function prepareGameAssets(
  project: VNProject,
  addFile: (relPath: string, bytes: Uint8Array) => void,
  onProgress?: ProgressCallback,
  addStored?: AddStoredFile,
  shrinkOptions?: ShrinkOptions,
): Promise<VNProject> {
  const logoIssues = companyLogoIssues(project);
  if (logoIssues.length) throw new Error(logoIssues.join(' '));
  const resolved = await resolveProjectAssets(stripBuildExcludedPlugins(project), onProgress, { deferManaged: true });
  if (!shrinkOptions) return streamManagedAssets(resolved, addFile, addStored);
  const shrink: BuildShrink = { options: shrinkOptions, stats: emptyShrinkStats() };
  const api = typeof window !== 'undefined' ? (window as any).electronAPI : undefined;
  await api?.buildCachePrune?.(project.id)?.catch?.(() => null);
  await shrinkEmbeddedMedia(resolved, shrinkOptions, shrink.stats, done => onProgress?.({ step: 'assets', progress: 10, message: `Making the game smaller (${done})...`, shrinkDone: done }));
  const out = await streamManagedAssets(resolved, addFile, addStored, shrink, onProgress);
  onProgress?.({ step: 'assets', progress: 10, message: 'Made the game smaller.', shrinkStats: shrink.stats });
  return out;
}

export async function buildStandaloneGame(
  project: VNProject,
  onProgress?: ProgressCallback,
  signal?: AbortSignal
): Promise<Blob> {
  const report = onProgress;
  onProgress = progress => { signal?.throwIfAborted(); report?.(progress); };
  signal?.throwIfAborted();
  const zip = new JSZip();

  const pruneResult = pruneUnusedAssets(project);
  if (pruneResult.pruned > 0) {
    console.log(`[Build] Skipped ${pruneResult.pruned} unused asset(s):`, pruneResult.prunedNames.slice(0, 20).join(', '));
  }
  project = pruneResult.project;

  const resolvedProject = await prepareGameAssets(project, (rel, bytes) => { zip.file(rel, bytes); }, onProgress, undefined, shrinkOptionsFor(project, 'web'));

  onProgress?.({
    step: 'prepare',
    progress: 10,
    message: 'Preparing game data...'
  });

  const assetUrls = collectAllAssets(resolvedProject);
  const leanProject = buildLeanProject(resolvedProject, assetUrls);

  onProgress?.({
    step: 'generate',
    progress: 30,
    message: 'Generating game files...'
  });

  const htmlContent = await generateStandaloneHTML(leanProject, {
    fullscreenButton: project.buildOptions?.webFullscreenButton
      ? { corner: project.buildOptions.webFullscreenCorner }
      : null,
  });
  zip.file('index.html', htmlContent);
  zip.file('THIRD_PARTY_NOTICES.txt', getOfflineRuntime().notices);

  onProgress?.({
    step: 'assets',
    progress: 50,
    message: 'Bundling assets...'
  });

  const assetsFolder = zip.folder('assets');
  if (!assetsFolder) throw new Error('Failed to create assets folder');
  let assetCount = 0;
  
  for (const [name, dataUrl] of Object.entries(assetUrls)) {
    assetCount++;
    const progressPercent = 50 + (assetCount / Object.keys(assetUrls).length) * 30;
    
    onProgress?.({
      step: 'assets',
      progress: progressPercent,
      message: `Copying asset ${assetCount}/${Object.keys(assetUrls).length}...`
    });

    if (dataUrl.startsWith('data:')) {
      try {
        const blob = dataURLToBlob(dataUrl);
        assetsFolder.file(name, blob);
      } catch {
        throw new Error(`Couldn't package the asset "${name}" — its stored data appears damaged. Try re-importing that file in the editor, then build again.`);
      }
    }
  }

  onProgress?.({
    step: 'finalize',
    progress: 90,
    message: 'Creating player guide...'
  });

  const readmeContent = generatePlayerReadme(project);
  zip.file('README.txt', readmeContent);

  onProgress?.({
    step: 'complete',
    progress: 100,
    message: 'Building game package...'
  });

  const blob = await zip.generateAsync({ type: 'blob' }, () => signal?.throwIfAborted());
  signal?.throwIfAborted();
  return blob;
}

export function stripBuildExcludedPlugins(project: VNProject): VNProject {
  const plugins = (project.plugins || {}) as Record<string, VNPlugin>;
  const keptPlugins: Record<string, VNPlugin> = {};
  const keptStorage: Record<string, any> = {};
  for (const [id, p] of Object.entries(plugins)) {
    const editorOnly = p?.manifest?.target === 'editor';
    const optedOut = (p as VNPlugin).includeInBuild === false;
    if (editorOnly || optedOut) continue;
    keptPlugins[id] = p;
    if (project.pluginStorage && project.pluginStorage[id] !== undefined) keptStorage[id] = project.pluginStorage[id];
  }
  const { storyBible: _privateNotes, ...rest } = project;
  return { ...rest, scenes: withoutCommandNotes(project.scenes), commonEvents: withoutCommandNotes(project.commonEvents) as VNProject['commonEvents'], plugins: keptPlugins, pluginStorage: keptStorage };
}

function withoutCommandNotes<T extends Record<string, any> | undefined>(records: T): T {
  if (!records) return records;
  let copy: Record<string, any> | null = null;
  for (const [id, record] of Object.entries(records)) {
    const commands = record?.commands;
    if (!Array.isArray(commands) || !commands.some((c: any) => c && c.note !== undefined)) continue;
    copy ??= { ...records };
    copy[id] = { ...record, commands: commands.map((c: any) => { if (!c || c.note === undefined) return c; const { note: _note, ...kept } = c; return kept; }) };
  }
  return (copy ?? records) as T;
}

export type FullscreenCorner = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';

export interface StandaloneHtmlOptions {
  fullscreenButton?: { corner?: FullscreenCorner } | null;
}

export function buildFullscreenButtonHtml(corner: FullscreenCorner = 'top-right'): string {
  const pos: Record<FullscreenCorner, string> = {
    'top-left': 'top: 12px; left: 12px;',
    'top-right': 'top: 12px; right: 12px;',
    'bottom-left': 'bottom: 12px; left: 12px;',
    'bottom-right': 'bottom: 12px; right: 12px;',
  };
  const place = pos[corner] || pos['top-right'];
  return `
  <button id="vn-fullscreen-btn" data-vn-page-control type="button" title="Fullscreen" aria-label="Fullscreen"
    style="position: fixed; ${place} z-index: 100000; width: 40px; height: 40px; padding: 8px; border: none; border-radius: 8px; background: rgba(0,0,0,0.45); color: #fff; cursor: pointer; display: none; align-items: center; justify-content: center; transition: opacity 0.2s, background 0.2s; opacity: 0.55;"
    onmouseenter="this.style.opacity='1'; this.style.background='rgba(0,0,0,0.7)';"
    onmouseleave="this.style.opacity='0.55'; this.style.background='rgba(0,0,0,0.45)';">
    <svg id="vn-fs-icon-expand" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:block;"><path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/></svg>
    <svg id="vn-fs-icon-compress" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:none;"><path d="M8 3v3a2 2 0 0 1-2 2H3"/><path d="M21 8h-3a2 2 0 0 1-2-2V3"/><path d="M3 16h3a2 2 0 0 1 2 2v3"/><path d="M16 21v-3a2 2 0 0 1 2-2h3"/></svg>
  </button>
  <script>
    (function () {
      var btn = document.getElementById('vn-fullscreen-btn');
      if (!btn) return;
      var doc = document;
      var canFullscreen = doc.fullscreenEnabled || doc.webkitFullscreenEnabled;
      if (!canFullscreen) return; // stays display:none where the browser forbids it
      btn.style.display = 'flex';
      function isFullscreen() {
        return !!(doc.fullscreenElement || doc.webkitFullscreenElement);
      }
      function updateIcon() {
        var full = isFullscreen();
        document.getElementById('vn-fs-icon-expand').style.display = full ? 'none' : 'block';
        document.getElementById('vn-fs-icon-compress').style.display = full ? 'block' : 'none';
        btn.title = full ? 'Exit fullscreen' : 'Fullscreen';
        btn.setAttribute('aria-label', btn.title);
      }
      btn.addEventListener('click', function (event) {
        // After a click, Space reads on in the game instead of pressing this button again. Reached with Tab, it stays put.
        if (event.detail > 0) btn.blur();
        try {
          if (isFullscreen()) {
            (doc.exitFullscreen || doc.webkitExitFullscreen).call(doc);
          } else {
            var root = doc.documentElement;
            (root.requestFullscreen || root.webkitRequestFullscreen).call(root);
          }
        } catch (e) { /* never break the game over a fullscreen refusal */ }
      });
      doc.addEventListener('fullscreenchange', updateIcon);
      doc.addEventListener('webkitfullscreenchange', updateIcon);
      updateIcon();
    })();
  </script>`;
}

export async function generateStandaloneHTML(project: VNProject, options?: StandaloneHtmlOptions): Promise<string> {
  const gameEngineCode = getMinimalGameEngine();
  const projectData = JSON.stringify(projectForPlayers(stripBuildExcludedPlugins(project)));

  const vendor = getOfflineRuntime();

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(project.title || 'Visual Novel')}</title>
  <!-- Shipped dependency licenses:
${vendor.notices.replace(/-->/g, '-- >')}
  -->
  <style>
    * {
      margin: 0;
      padding: 0;
      box-sizing: border-box;
    }
    
    body {
      font-family: var(--font-body);
      /* Build-env parity: the EDITOR page's body carries line-height 1.6 (src/index.css) and
         font smoothing, while a bare built page got preflight's 1.5 — so text metrics (and the
         natural height of every choice button) differed between authoring and the shipped game.
         Pin the authoring values here so both environments measure identically.
         🔴 font-size belongs to that same set and was missed: src/index.css sets body 14px, and a
         built page fell back to the browser default 16px. Every engine element sized in em with
         no explicit font-size — the advance arrow (1.4em), the CG close button, phone chrome,
         notification rows, quick-menu icons — therefore came out ~14% larger in a shipped game
         than in test play. (No backticks in this block: it is inside a template literal.) */
      font-size: 14px;
      line-height: 1.6;
      /* The editor page's text colour. Without it, text with no colour of its own was black in a
         finished game and light in test play. */
      color: var(--text-primary);
      -webkit-font-smoothing: antialiased;
      -moz-osx-font-smoothing: grayscale;
      background: #000;
      overflow: hidden;
      overscroll-behavior: none;
      user-select: none;
      -webkit-user-select: none;
      -moz-user-select: none;
      -ms-user-select: none;
    }
    
    /* Allow text selection in input elements */
    input, textarea, [contenteditable="true"] {
      user-select: text;
      -webkit-user-select: text;
      -moz-user-select: text;
      -ms-user-select: text;
    }
    
    #game-container {
      width: 100vw;
      height: 100vh;
      position: relative;
      overflow: hidden;
    }
    
    #loading-screen {
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      z-index: 9999;
      transition: opacity 0.5s;
    }
    
    #loading-screen.hidden {
      opacity: 0;
      pointer-events: none;
    }
    
    .spinner {
      width: 50px;
      height: 50px;
      border: 4px solid rgba(255,255,255,0.3);
      border-top-color: #fff;
      border-radius: 50%;
      animation: spin 1s linear infinite;
    }
    
    @keyframes spin {
      to { transform: rotate(360deg); }
    }
    
    .loading-text {
      color: white;
      margin-top: 20px;
      font-size: 18px;
    }
    
    .error-screen {
      display: none;
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      background: #1a1a1a;
      color: white;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 20px;
      text-align: center;
    }
    
    .error-screen.visible {
      display: flex;
    }
    
    /* CSS Variables and Theme */
    :root {
      --bg-primary: #1a102c;
      --bg-secondary: #2a1a45;
      --bg-tertiary: #4D3273;
      --accent-pink: #ff00a5;
      --accent-cyan: #00f2ea;
      --accent-purple: #8a2be2;
      --accent-sky: #0ea5e9;
      --accent-blue: #3b82f6;
      --accent-yellow: #fbbf24;
      --accent-red: #ef4444;
      --accent-green: #10b981;
      --text-primary: #f0e6ff;
      --text-secondary: #c0b4d4;
      --text-tertiary: #94a3b8;
      --text-muted: #64748b;
      --slate-900: #0f172a;
      --slate-800: #1e293b;
      --slate-700: #334155;
      --slate-600: #475569;
      --slate-500: #64748b;
      --slate-400: #94a3b8;
      --font-heading: 'Poppins', sans-serif;
      --font-body: 'Poppins', sans-serif;
    }
    
    /* Animations */
    @keyframes shake {
      0%, 100% { transform: translate(0, 0); }
      25% { transform: translate(var(--shake-intensity-x, 5px), var(--shake-intensity-y, 5px)); }
      50% { transform: translate(calc(-1 * var(--shake-intensity-x, 5px)), calc(-1 * var(--shake-intensity-y, 5px))); }
      75% { transform: translate(var(--shake-intensity-x, 5px), calc(-1 * var(--shake-intensity-y, 5px))); }
    }
    .shake {
      animation: shake 0.2s ease-in-out infinite;
    }
    
    /* Transition Animations */
    @keyframes dissolve-in { from { opacity: 0; } to { opacity: 1; } }
    @keyframes fade-out { from { opacity: 1; } to { opacity: 0; } }

    @keyframes iris-in {
      from { clip-path: circle(0%); }
      to { clip-path: circle(150%); }
    }

    @keyframes iris-out {
      from { clip-path: circle(150%); }
      to { clip-path: circle(0%); }
    }

    @keyframes wipe-right {
      from { clip-path: polygon(0 0, 0 0, 0 100%, 0% 100%); }
      to { clip-path: polygon(0 0, 100% 0, 100% 100%, 0 100%); }
    }

    @keyframes wipe-out-right {
      from { clip-path: polygon(0 0, 100% 0, 100% 100%, 0 100%); }
      to { clip-path: polygon(100% 0, 100% 0, 100% 100%, 100% 100%); }
    }
    
    @keyframes slide-in-left {
      from { transform: translateX(var(--slide-start, -100%)) translateY(var(--slide-start-y, 0%)); }
      to { transform: translateX(var(--slide-end, 0)) translateY(var(--slide-end-y, 0%)); }
    }

    @keyframes slide-in-right {
      from { transform: translateX(var(--slide-start, 100%)) translateY(var(--slide-start-y, 0%)); }
      to { transform: translateX(var(--slide-end, 0)) translateY(var(--slide-end-y, 0%)); }
    }

    @keyframes slide-out-left {
      from { transform: translateX(var(--slide-end, 0)) translateY(var(--slide-end-y, 0%)); }
      to { transform: translateX(var(--slide-start, -100%)) translateY(var(--slide-start-y, 0%)); }
    }

    @keyframes slide-out-right {
      from { transform: translateX(var(--slide-end, 0)) translateY(var(--slide-end-y, 0%)); }
      to { transform: translateX(var(--slide-start, 100%)) translateY(var(--slide-start-y, 0%)); }
    }

    ${SLIDE_KEYFRAMES}

    @keyframes flash-anim {
      0%, 100% { opacity: 0; }
      50% { opacity: 0.9; }
    }

    .transition-base {
      animation-duration: 1s;
      animation-fill-mode: forwards;
    }
    .transition-fast {
      animation-duration: 0.5s;
    }
    .transition-dissolve { animation-name: dissolve-in; }
    .transition-dissolve-out { animation-name: fade-out; }
    .transition-fade-out { animation-name: fade-out; }
    .transition-iris-in { animation-name: iris-in; }
    .transition-iris-out { animation-name: iris-out; }
    .transition-wipe-right { animation-name: wipe-right; }
    .transition-wipe-out-right { animation-name: wipe-out-right; }
    .transition-slide-in-right { animation-name: slide-in-right; }
    .transition-slide-in-left { animation-name: slide-in-left; }
    .transition-slide-out-left { animation-name: slide-out-left; }
    .transition-slide-out-right { animation-name: slide-out-right; }
    .transition-slide { animation-name: slide; }
    .transition-slide-out { animation-name: slide-out; }

    /* Character Visual Effects */

    /* Character glitch: bursty positional snaps. steps(1) on purpose — a glitch TELEPORTS, it
       never glides. Distance rides --char-glitch-px (set from the effect's intensity). */
    @keyframes vnCharGlitchJitter {
      0%   { transform: translate3d(0, 0, 0); }
      37%  { transform: translate3d(0, 0, 0); }
      40%  { transform: translate3d(calc(var(--char-glitch-px, 4px) * -1), 1px, 0) skewX(-1.5deg); }
      45%  { transform: translate3d(var(--char-glitch-px, 4px), -1px, 0) skewX(1deg); }
      50%  { transform: translate3d(0, 0, 0) skewX(0deg); }
      71%  { transform: translate3d(0, 0, 0); }
      74%  { transform: translate3d(calc(var(--char-glitch-px, 4px) * 0.7), 2px, 0); }
      79%  { transform: translate3d(0, 0, 0); }
      100% { transform: translate3d(0, 0, 0); }
    }
    @keyframes vnCharShake {
        0%, 100% { transform: translate(0, 0); }
        10% { transform: translate(calc(-1 * var(--char-shake-px, 2px)), calc(-1 * var(--char-shake-px, 2px))); }
        20% { transform: translate(var(--char-shake-px, 2px), 0); }
        30% { transform: translate(calc(-1 * var(--char-shake-px, 2px)), var(--char-shake-px, 2px)); }
        40% { transform: translate(var(--char-shake-px, 2px), calc(-1 * var(--char-shake-px, 2px))); }
        50% { transform: translate(calc(-1 * var(--char-shake-px, 2px)), 0); }
        60% { transform: translate(var(--char-shake-px, 2px), var(--char-shake-px, 2px)); }
        70% { transform: translate(0, calc(-1 * var(--char-shake-px, 2px))); }
        80% { transform: translate(calc(-1 * var(--char-shake-px, 2px)), var(--char-shake-px, 2px)); }
        90% { transform: translate(var(--char-shake-px, 2px), 0); }
    }
    @keyframes vnCharBounce {
        0%, 100% { transform: translateY(0); }
        30% { transform: translateY(var(--char-bounce-h, -8px)); }
        50% { transform: translateY(0); }
        70% { transform: translateY(calc(var(--char-bounce-h, -8px) / 2)); }
    }
    @keyframes vnCharFloat {
        0%, 100% { transform: translateY(0); }
        50% { transform: translateY(var(--char-float-h, -10px)); }
    }
    @keyframes vnCharPulse {
        0%, 100% { transform: scale(1); }
        50% { transform: scale(var(--char-pulse-scale, 1.05)); }
    }
    @keyframes vnCharGlow {
        0%, 100% { filter: drop-shadow(0 0 var(--char-glow-size, 8px) var(--char-glow-color, #FFFFFF)); }
        50% { filter: drop-shadow(0 0 var(--char-glow-size-max, 14px) var(--char-glow-color, #FFFFFF)); }
    }
    @keyframes vnCharBreathing {
        0%, 100% { transform: scaleY(1); }
        50% { transform: scaleY(var(--char-breathe-scale, 1.02)); }
    }
    @keyframes vnCharFlicker {
        0% { opacity: 1; }
        5% { opacity: 0.2; }
        10% { opacity: 1; }
        15% { opacity: 0.5; }
        20% { opacity: 1; }
        80% { opacity: 1; }
        85% { opacity: 0.3; }
        90% { opacity: 1; }
    }
    
    /* Range Input Styling */
    input[type=range] {
      -webkit-appearance: none;
      appearance: none;
      background: transparent;
      cursor: pointer;
      width: 100%;
    }
    input[type=range]:focus {
      outline: none;
    }
    /* Thumb - default styling */
    input[type=range]::-webkit-slider-thumb {
      -webkit-appearance: none;
      appearance: none;
      margin-top: calc((var(--slider-track-height, 8px) - var(--slider-thumb-size, 20px)) / 2);
      background-color: var(--slider-thumb-color, var(--accent-pink));
      height: var(--slider-thumb-size, 20px);
      width: var(--slider-thumb-size, 20px);
      border-radius: 99px;
    }
    input[type=range]::-moz-range-thumb {
      border: none;
      border-radius: 99px;
      background-color: var(--slider-thumb-color, var(--accent-pink));
      height: var(--slider-thumb-size, 20px);
      width: var(--slider-thumb-size, 20px);
    }
    /* Track - default styling */
    input[type=range]::-webkit-slider-runnable-track {
      background-color: var(--slider-track-color, var(--bg-tertiary));
      border-radius: 0.5rem;
      height: var(--slider-track-height, 8px);
    }
    input[type=range]::-moz-range-track {
      background-color: var(--slider-track-color, var(--bg-tertiary));
      border-radius: 0.5rem;
      height: var(--slider-track-height, 8px);
    }
    
    /* Custom slider with images */
    input[type=range].custom-slider::-webkit-slider-thumb {
      background-image: var(--slider-thumb-bg, none);
      background-size: contain;
      background-repeat: no-repeat;
      border-radius: var(--slider-thumb-radius, 99px);
      background-position: center;
      background-color: var(--slider-thumb-color, var(--accent-pink));
    }
    input[type=range].custom-slider::-moz-range-thumb {
      background-image: var(--slider-thumb-bg, none);
      background-size: contain;
      background-repeat: no-repeat;
      border-radius: var(--slider-thumb-radius, 99px);
      background-position: center;
      background-color: var(--slider-thumb-color, var(--accent-pink));
    }
    input[type=range].custom-slider::-webkit-slider-runnable-track {
      background-image: var(--slider-track-bg, none);
      background-size: cover;
      background-position: center;
      background-color: var(--slider-track-color, var(--bg-tertiary));
    }
    input[type=range].custom-slider::-moz-range-track {
      background-image: var(--slider-track-bg, none);
      background-size: cover;
      background-position: center;
      background-color: var(--slider-track-color, var(--bg-tertiary));
    }
  </style>
  
  <!-- Tailwind CSS (inlined for offline play) -->
  <script>${inlineScript(vendor.tailwind)}</script>
  <script>
    tailwind.config = {
      theme: {
        extend: {
          colors: {
            slate: {
              400: 'var(--slate-400)',
              500: 'var(--slate-500)',
              600: 'var(--slate-600)',
              700: 'var(--slate-700)',
              800: 'var(--slate-800)',
              900: 'var(--slate-900)',
            }
          }
        }
      }
    }
  </script>
  
  <!-- Built-in fonts ship with the game, with the same family/style definitions as the editor. -->
  <style>${vendor.fonts}</style>
</head>
<body>
  <div id="loading-screen">
    <div class="spinner"></div>
    <div class="loading-text">${escapeHtml(project.buildOptions?.loadingText || 'Loading Game...')}</div>
  </div>
  
  <div class="error-screen" id="error-screen">
    <h1>${escapeHtml(project.buildOptions?.startErrorTitle || '🎮 Unable to Start Game')}</h1>
    <p id="error-message" style="margin-top: 20px;"></p>
    <button onclick="location.reload()" style="margin-top: 20px; padding: 10px 20px; font-size: 16px; cursor: pointer;">
      ${escapeHtml(project.buildOptions?.retryLabel || 'Retry')}
    </button>
  </div>
  
  <div id="game-container"></div>
${options?.fullscreenButton ? buildFullscreenButtonHtml(options.fullscreenButton.corner) : ''}
  <!-- React (inlined for offline play) -->
  <script>${inlineScript(vendor.react)}</script>
  <script>${inlineScript(vendor.reactDom)}</script>
  
  <!-- JSX Runtime and React DOM Client for the game engine -->
  <script>
    function __flourishRuntimeDebugEnabled() {
      try {
        return localStorage.getItem('flourish:runtimeDebug') === '1';
      } catch (e) {
        return false;
      }
    }
    function __flourishRuntimeDebugLog() {
      if (!__flourishRuntimeDebugEnabled()) return;
      console.log.apply(console, arguments);
    }

    // Verify React loaded
    if (typeof React === 'undefined') {
      alert('The game could not start because some of its files are missing or damaged. Please download or unzip the game again.');
      throw new Error('React not loaded');
    }
    if (typeof ReactDOM === 'undefined') {
      alert('The game could not start because some of its files are missing or damaged. Please download or unzip the game again.');
      throw new Error('ReactDOM not loaded');
    }
    
    __flourishRuntimeDebugLog('✅ React version:', React.version);
    __flourishRuntimeDebugLog('✅ ReactDOM available');
    __flourishRuntimeDebugLog('✅ ReactDOM.createRoot:', typeof ReactDOM.createRoot);
    
    // Provide jsx-runtime for the game engine bundle
    // The new JSX transform expects jsx(type, props, key) where props includes children
    window.jsxRuntime = {
      jsx: (type, props, key) => {
        const { children, ...rest } = props || {};
        return React.createElement(type, { ...rest, key }, children);
      },
      jsxs: (type, props, key) => {
        const { children, ...rest } = props || {};
        return React.createElement(type, { ...rest, key }, children);
      },
      Fragment: React.Fragment
    };
    
    __flourishRuntimeDebugLog('✅ jsxRuntime configured');
  </script>

  <!-- Game Data -->
  <script>
    window.GAME_PROJECT = ${projectData};
    __flourishRuntimeDebugLog('✅ Game project data loaded:', window.GAME_PROJECT.title);
  </script>

  <!-- Game Engine -->
  <script>
    try {
      __flourishRuntimeDebugLog('Loading game engine bundle...');
      ${gameEngineCode}
      __flourishRuntimeDebugLog('Game engine script executed');
      __flourishRuntimeDebugLog('window.GameEngine:', window.GameEngine);
      __flourishRuntimeDebugLog('typeof window.GameEngine:', typeof window.GameEngine);
      if (window.GameEngine) {
        __flourishRuntimeDebugLog('GameEngine.mount:', window.GameEngine.mount);
        __flourishRuntimeDebugLog('typeof GameEngine.mount:', typeof window.GameEngine.mount);
      }
    } catch (err) {
      console.error('Error loading game engine:', err);
      document.getElementById('error-screen').classList.add('visible');
      document.getElementById('error-message').textContent = 'Engine load error: ' + err.message;
      throw err;
    }
  </script>

  <!-- Bootstrap -->
  <script>
    (function() {
      try {
        __flourishRuntimeDebugLog('Bootstrap: Starting game initialization...');
        __flourishRuntimeDebugLog('React available:', typeof React !== 'undefined');
        __flourishRuntimeDebugLog('ReactDOM available:', typeof ReactDOM !== 'undefined');
        __flourishRuntimeDebugLog('GameEngine (var):', typeof GameEngine !== 'undefined');
        __flourishRuntimeDebugLog('window.GameEngine:', typeof window.GameEngine !== 'undefined');
        __flourishRuntimeDebugLog('GAME_PROJECT available:', typeof window.GAME_PROJECT !== 'undefined');
        
        const container = document.getElementById('game-container');
        const loadingScreen = document.getElementById('loading-screen');
        
        if (typeof React === 'undefined') {
          throw new Error('The packaged React library failed to load. Rebuild the game or repair the Flourish installation.');
        }
        
        if (typeof ReactDOM === 'undefined') {
          throw new Error('ReactDOM library failed to load from CDN. Check your internet connection.');
        }
        
        // The bundle exports GameEngine as a module property
        // Check both window.GameEngine and window.GameEngine.GameEngine
        let gameEngine;
        if (window.GameEngine && window.GameEngine.GameEngine) {
          // It's the Module object, get the actual GameEngine from it
          gameEngine = window.GameEngine.GameEngine;
          __flourishRuntimeDebugLog('Found GameEngine in Module.GameEngine');
        } else if (window.GameEngine && typeof window.GameEngine.mount === 'function') {
          // It's the actual GameEngine object
          gameEngine = window.GameEngine;
          __flourishRuntimeDebugLog('Found GameEngine directly on window');
        } else {
          throw new Error('Game engine failed to load. The bundle may be corrupted.');
        }
        
        if (typeof gameEngine.mount !== 'function') {
          throw new Error('GameEngine.mount is not a function. Bundle may be incorrect.');
        }
        
        if (!window.GAME_PROJECT) {
          throw new Error('Game data is missing');
        }
        
        __flourishRuntimeDebugLog('All dependencies loaded successfully');
        __flourishRuntimeDebugLog('GameEngine:', gameEngine);
        __flourishRuntimeDebugLog('GameEngine.mount:', gameEngine.mount);
        __flourishRuntimeDebugLog('Mounting game engine...');

        // Load project-level custom fonts before mount so UI/menu text renders correctly.
        (async function() {
          try {
            const fonts = (window.GAME_PROJECT && window.GAME_PROJECT.fonts) ? window.GAME_PROJECT.fonts : {};
            const entries = Object.values(fonts);
            for (const f of entries) {
              if (!f || !f.fontUrl || !f.fontFamily) continue;
              try {
                const fontFace = new FontFace(f.fontFamily, 'url(' + f.fontUrl + ')');
                await fontFace.load();
                document.fonts.add(fontFace);
              } catch (e) {
                console.warn('Failed to load project font:', f && (f.name || f.fontFamily), e);
              }
            }
          } catch (e) {
            console.warn('Project font loading failed:', e);
          }

          // Initialize game using the resolved gameEngine
          gameEngine.mount(container, window.GAME_PROJECT);
        })();
        
        __flourishRuntimeDebugLog('Game mounted successfully');
        
        // Hide loading screen
        setTimeout(() => {
          loadingScreen.classList.add('hidden');
        }, 500);
        
      } catch (error) {
        console.error('Game initialization error:', error);
        document.getElementById('error-screen').classList.add('visible');
        document.getElementById('error-message').textContent = error.message;
        document.getElementById('loading-screen').classList.add('hidden');
      }
    })();
  </script>
</body>
</html>`;
}

function getMinimalGameEngine(): string {
  return getGameEngineCode();
}

function collectTexts(value: unknown, out: string[]): void {
  if (typeof value === 'string') { if (!value.startsWith('data:')) out.push(value); }
  else if (value && typeof value === 'object') for (const [key, inner] of Object.entries(value)) { if (!Array.isArray(value)) out.push(key); collectTexts(inner, out); }
}

export function pruneUnusedAssets(project: VNProject): { project: VNProject; pruned: number; prunedNames: string[] } {
  if(hasOpaqueAssetConsumers(project))return {project,pruned:0,prunedNames:[]};
  const collections = ['backgrounds', 'images', 'audio', 'videos'] as const;
  const fromElsewhere = (path: (string | number)[]) => !collections.includes(path[0] as any) && !(path[0] === 'localization' && path[1] === 'assetOverrides');
  const kept = new Set(inventoryProjectReferences(project).references.filter(r => r.status === 'resolved' && fromElsewhere(r.path)).map(r => r.target.id));
  const localization = project.localization;
  const texts: string[] = [];
  collectTexts({ ...project, backgrounds: null, images: null, audio: null, videos: null, localization: localization && { ...localization, assetOverrides: null } }, texts);
  const corpus = texts.join('\n'), words = new Set([...texts, ...corpus.match(/[\w-]+/g) ?? []]);
  const mentions = (id: string) => words.has(id) || !!id && !/^[\w-]+$/.test(id) && corpus.includes(id);
  const entries = new Map<string, unknown[]>();
  for (const c of collections) for (const [id, asset] of Object.entries((project as any)[c] || {})) entries.set(id, [...entries.get(id) ?? [], asset]);
  const versions = Object.values(localization?.assetOverrides ?? {});
  const waiting: string[] = [];
  const keep = (id: string) => { kept.add(id); waiting.push(id); };
  for (const id of [...entries.keys(), ...versions.flatMap(v => Object.keys(v ?? {}))]) if (kept.has(id) || mentions(id)) keep(id);
  for (let id = waiting.pop(); id !== undefined; id = waiting.pop()) {
    const named: string[] = [];
    collectTexts(entries.get(id), named);
    for (const next of [...named, ...versions.map(v => v?.[id!])]) if (next && !kept.has(next) && entries.has(next)) keep(next);
  }

  const out: any = { ...project };
  let pruned = 0;
  const prunedNames: string[] = [];
  for (const c of collections) {
    const src = (project as any)[c] || {};
    const left: Record<string, unknown> = {};
    for (const [id, asset] of Object.entries(src)) {
      if (kept.has(id)) {
        left[id] = asset;
      } else {
        pruned++;
        prunedNames.push((asset as any)?.name || id);
      }
    }
    out[c] = left;
  }
  return { project: out as VNProject, pruned, prunedNames };
}

const inOldOrderOf = new WeakMap<Record<string, string>, string[]>();

export function collectAllAssets(project: VNProject): Record<string, string> {
  const assets: Record<string, string> = {};
  const names = new Map<string, string>(), inOldOrder: string[] = [];
  inOldOrderOf.set(assets, inOldOrder);

  const addAsset = (url: string | undefined, prefix: string) => {
    if (!url || !url.startsWith('data:')) return;
    
    let filename = names.get(url);
    if (!filename) {
      const extension = getExtensionFromDataURL(url), base = `${prefix}_${contentName(url)}`;
      filename = base + extension;
      for (let n = 2; filename in assets; n++) filename = `${base}-${n}${extension}`;
      names.set(url, filename);
      assets[filename] = url;
    }
    inOldOrder.push('assets/' + filename);
  };

  Object.values(project.backgrounds || {}).forEach(bg => {
    addAsset(bg.imageUrl, 'bg');
    addAsset(bg.videoUrl, 'bg');
  });

  Object.values(project.images || {}).forEach(img => {
    addAsset(img.imageUrl, 'img');
    addAsset(img.videoUrl, 'img');
  });

  Object.values(project.characters || {}).forEach(char => {
    addAsset(char.baseImageUrl, `char_${char.id}`);
    addAsset(char.baseVideoUrl, `char_${char.id}`);
    addAsset(char.fontUrl, `char_${char.id}_font`);
    
    Object.values(char.layers || {}).forEach(layer => {
      Object.values(layer.assets || {}).forEach(asset => {
        addAsset(asset.imageUrl, `char_${char.id}_layer`);
        addAsset(asset.videoUrl, `char_${char.id}_layer`);
        Object.values((asset as any).poseArt || {}).forEach((art: any) => {
          addAsset(art.imageUrl, `char_${char.id}_pose`);
          addAsset(art.videoUrl, `char_${char.id}_pose`);
        });
      });
    });
    Object.values((char as any).poses || {}).forEach((pose: any) => {
      addAsset(pose.baseImageUrl, `char_${char.id}_pose`);
      addAsset(pose.baseVideoUrl, `char_${char.id}_pose`);
    });
  });

  Object.values((project as any).fonts || {}).forEach((font: any) => {
    addAsset(font?.fontUrl, `font_${font?.id || 'project'}`);
  });

  Object.values(project.audio || {}).forEach(audio => {
    addAsset(audio.audioUrl, 'audio');
  });

  Object.values(project.videos || {}).forEach(video => {
    addAsset(video.videoUrl, 'video');
  });

  if (project.ui.dialogueBoxImage) {
    const assetId = project.ui.dialogueBoxImage.id;
    if (project.ui.dialogueBoxImage.type === 'image') {
      const bg = project.backgrounds?.[assetId] || project.images?.[assetId];
      if (bg) addAsset(bg.imageUrl || bg.videoUrl, 'ui');
    } else if (project.ui.dialogueBoxImage.type === 'video') {
      const video = project.videos?.[assetId];
      if (video) addAsset(video.videoUrl, 'ui');
    }
  }
  
  if (project.ui.choiceButtonImage) {
    const assetId = project.ui.choiceButtonImage.id;
    if (project.ui.choiceButtonImage.type === 'image') {
      const bg = project.backgrounds?.[assetId] || project.images?.[assetId];
      if (bg) addAsset(bg.imageUrl || bg.videoUrl, 'ui');
    } else if (project.ui.choiceButtonImage.type === 'video') {
      const video = project.videos?.[assetId];
      if (video) addAsset(video.videoUrl, 'ui');
    }
  }

  if (project.ui.dialogueBoxBorderImage) {
    const assetId = project.ui.dialogueBoxBorderImage.id;
    const bg = project.backgrounds?.[assetId] || project.images?.[assetId];
    if (bg) addAsset(bg.imageUrl, 'ui');
  }

  if (project.ui.choiceButtonBorderImage) {
    const assetId = project.ui.choiceButtonBorderImage.id;
    const bg = project.backgrounds?.[assetId] || project.images?.[assetId];
    if (bg) addAsset(bg.imageUrl, 'ui');
  }

  if (project.ui.inputBoxBorderImage) {
    const assetId = project.ui.inputBoxBorderImage.id;
    const bg = project.backgrounds?.[assetId] || project.images?.[assetId];
    if (bg) addAsset(bg.imageUrl, 'ui');
  }

  if (project.ui.choiceHoverImage) {
    const assetId = project.ui.choiceHoverImage.id;
    const bg = project.backgrounds?.[assetId] || project.images?.[assetId];
    if (bg) addAsset(bg.imageUrl, 'ui');
  }

  if (project.ui.nameboxImage) {
    const assetId = project.ui.nameboxImage.id;
    const bg = project.backgrounds?.[assetId] || project.images?.[assetId];
    if (bg) addAsset(bg.imageUrl, 'ui');
  }

  const cursorSlots: any = (project.ui as any).cursors;
  for (const slot of [cursorSlots?.normal, cursorSlots?.hand, cursorSlots?.drag]) {
    const assetId = slot?.image?.id;
    if (!assetId) continue;
    const bg = project.images?.[assetId] || project.backgrounds?.[assetId];
    if (bg) addAsset((bg as any).imageUrl, 'ui');
  }

  for (const ref of [project.ui.inputBoxImage, (project.ui as any).inputBoxBorderImage,
                     (project.ui as any).inputSubmitImage, (project.ui as any).inputSubmitHoverImage,
                     (project.ui as any).inputOverlayImage, (project.ui as any).historyBgImage,
                     (project.ui as any).advanceIndicatorImage]) {
    const assetId = (ref as any)?.id;
    if (!assetId) continue;
    const bg = project.backgrounds?.[assetId] || project.images?.[assetId];
    if (bg) addAsset((bg as any).imageUrl, 'ui');
  }

  const cd = project.ui.confirmDialogs;
  if (cd) {
    const cdImageFields = [
      'backgroundImage', 'borderImage',
      'confirmButtonImage', 'cancelButtonImage',
      'confirmHoverImage', 'cancelHoverImage',
      'overlayImage',
    ];
    const cdSources = [cd, cd.variants?.quit, cd.variants?.newGame, cd.variants?.eraseSave]
      .filter(Boolean) as Record<string, any>[];
    for (const src of cdSources)
    for (const field of cdImageFields) {
      const asset = src[field] as { id: string } | null | undefined;
      if (asset?.id) {
        const bg = project.backgrounds?.[asset.id] || project.images?.[asset.id];
        if (bg) addAsset((bg as any).imageUrl, 'ui');
      }
    }
  }

  Object.values(project.uiScreens || {}).forEach(screen => {
    if (screen.background && (screen.background.type === 'image' || screen.background.type === 'video') && screen.background.assetId) {
      if (screen.background.type === 'image') {
        const bg = project.backgrounds?.[screen.background.assetId] || project.images?.[screen.background.assetId];
        if (bg) addAsset(bg.imageUrl, 'ui');
      } else {
        const vid = project.videos?.[screen.background.assetId];
        if (vid) addAsset(vid.videoUrl, 'ui');
      }
    }
    if (screen.music?.audioId) {
      const audio = project.audio?.[screen.music.audioId];
      if (audio) addAsset(audio.audioUrl, 'audio');
    }
    if (screen.ambientNoise?.audioId) {
      const audio = project.audio?.[screen.ambientNoise.audioId];
      if (audio) addAsset(audio.audioUrl, 'audio');
    }
    Object.values(screen.elements || {}).forEach(element => {
      if ('image' in element && element.image) {
        const assetId = element.image.id;
        if (element.image.type === 'image') {
          const imageAsset = project.images?.[assetId];
          if (imageAsset) {
            addAsset(imageAsset.imageUrl, 'ui');
            addAsset(imageAsset.videoUrl, 'ui');
          }
        } else if (element.image.type === 'video') {
          const videoAsset = project.videos?.[assetId];
          if (videoAsset) {
            addAsset(videoAsset.videoUrl, 'ui');
          }
        }
      }
      if ('background' in element && element.background && typeof element.background === 'object' && 'assetId' in element.background && element.background.assetId) {
        if (element.background.type === 'image') {
          const bg = project.backgrounds?.[element.background.assetId] || project.images?.[element.background.assetId];
          if (bg) addAsset(bg.imageUrl, 'ui');
        } else if (element.background.type === 'video') {
          const vid = project.videos?.[element.background.assetId];
          if (vid) addAsset(vid.videoUrl, 'ui');
        }
      }
      if ('hoverImage' in element && element.hoverImage) {
        const assetId = element.hoverImage.id;
        if (element.hoverImage.type === 'image') {
          const imageAsset = project.images?.[assetId];
          if (imageAsset) {
            addAsset(imageAsset.imageUrl, 'ui');
            addAsset(imageAsset.videoUrl, 'ui');
          }
        }
      }
      if ('thumbImage' in element && element.thumbImage) {
        const assetId = element.thumbImage.id;
        if (element.thumbImage.type === 'image') {
          const bg = project.backgrounds?.[assetId] || project.images?.[assetId];
          if (bg) addAsset(bg.imageUrl || bg.videoUrl, 'ui');
        } else if (element.thumbImage.type === 'video') {
          const video = project.videos?.[assetId];
          if (video) addAsset(video.videoUrl, 'ui');
        }
      }
      if ('trackImage' in element && element.trackImage) {
        const assetId = element.trackImage.id;
        if (element.trackImage.type === 'image') {
          const bg = project.backgrounds?.[assetId] || project.images?.[assetId];
          if (bg) addAsset(bg.imageUrl || bg.videoUrl, 'ui');
        } else if (element.trackImage.type === 'video') {
          const video = project.videos?.[assetId];
          if (video) addAsset(video.videoUrl, 'ui');
        }
      }
      if ('checkedImage' in element && element.checkedImage) {
        const assetId = element.checkedImage.id;
        if (element.checkedImage.type === 'image') {
          const bg = project.backgrounds?.[assetId] || project.images?.[assetId];
          if (bg) addAsset(bg.imageUrl || bg.videoUrl, 'ui');
        } else if (element.checkedImage.type === 'video') {
          const video = project.videos?.[assetId];
          if (video) addAsset(video.videoUrl, 'ui');
        }
      }
      if ('uncheckedImage' in element && element.uncheckedImage) {
        const assetId = element.uncheckedImage.id;
        if (element.uncheckedImage.type === 'image') {
          const bg = project.backgrounds?.[assetId] || project.images?.[assetId];
          if (bg) addAsset(bg.imageUrl || bg.videoUrl, 'ui');
        } else if (element.uncheckedImage.type === 'video') {
          const video = project.videos?.[assetId];
          if (video) addAsset(video.videoUrl, 'ui');
        }
      }
      (['fillImage', 'backgroundImage'] as const).forEach(key => {
        const asset = (element as any)[key];
        if (!asset?.id) return;
        if (asset.type === 'image') {
          const img = project.backgrounds?.[asset.id] || project.images?.[asset.id];
          if (img) addAsset(img.imageUrl || img.videoUrl, 'ui');
        } else if (asset.type === 'video') {
          const video = project.videos?.[asset.id];
          if (video) addAsset(video.videoUrl, 'ui');
        }
      });
    });

    Object.values((screen as any).hotZoneElements || {}).forEach((el: any) => {
      if (el.imageId) {
        const img = project.images?.[el.imageId];
        if (img) addAsset(img.imageUrl, 'ui');
      }
      if (el.videoId) {
        const vid = project.videos?.[el.videoId];
        if (vid) addAsset(vid.videoUrl, 'ui');
      }
      if (el.clickSoundId) {
        const audio = project.audio?.[el.clickSoundId];
        if (audio) addAsset(audio.audioUrl, 'audio');
      }
      if (el.hoverSoundId) {
        const audio = project.audio?.[el.hoverSoundId];
        if (audio) addAsset(audio.audioUrl, 'audio');
      }
    });
    Object.values((screen as any).hotSpots || {}).forEach((spot: any) => {
      if (spot.imageId) {
        const img = project.images?.[spot.imageId];
        if (img) addAsset(img.imageUrl, 'ui');
      }
    });

    Object.values(screen.elements || {}).forEach((element: any) => {
      if (element.clickSoundId) {
        const audio = project.audio?.[element.clickSoundId];
        if (audio) addAsset(audio.audioUrl, 'audio');
      }
      if (element.hoverSoundId) {
        const audio = project.audio?.[element.hoverSoundId];
        if (audio) addAsset(audio.audioUrl, 'audio');
      }
      if (element.type === 'draggableImageElement') {
        if (element.image?.id) {
          const img = project.images?.[element.image.id];
          if (img) addAsset(img.imageUrl, 'ui');
        }
        if (element.hoverImage?.id) {
          const img = project.images?.[element.hoverImage.id];
          if (img) addAsset(img.imageUrl, 'ui');
        }
      }
    });

    const collectActionAssets = (actions: any[]) => {
      for (const action of actions) {
        if (action.type === UIActionType.ChangeImage && action.newImageId) {
          const img = project.images?.[action.newImageId];
          if (img) addAsset(img.imageUrl, 'ui');
        }
      }
    };
    Object.values(screen.elements || {}).forEach((element: any) => {
      if (element.action) collectActionAssets([element.action]);
      if (Array.isArray(element.actions)) collectActionAssets(element.actions);
    });
    Object.values((screen as any).hotZoneElements || {}).forEach((el: any) => {
      if (Array.isArray(el.actions)) collectActionAssets(el.actions);
    });
    Object.values((screen as any).hotSpots || {}).forEach((spot: any) => {
      if (Array.isArray(spot.actions)) collectActionAssets(spot.actions);
    });
    Object.values(screen.elements || {}).forEach((element: any) => {
      if (element.type === 'draggableImageElement' && Array.isArray(element.draggableImageElementRegions)) {
        for (const region of element.draggableImageElementRegions) {
          if (Array.isArray(region.actions)) collectActionAssets(region.actions);
        }
      }
    });
    if (screen.winCondition?.actions) {
      collectActionAssets(screen.winCondition.actions);
    }
  });

  return assets;
}

export function buildLeanProject(project: VNProject, assetMap: Record<string, string>): VNProject {
  const urlToPath = new Map<string, string>();
  for (const [filename, dataUrl] of Object.entries(assetMap)) {
    if (dataUrl) urlToPath.set(dataUrl, `assets/${filename}`);
  }
  if (urlToPath.size === 0) return project;

  const visit = (value: any): any => {
    if (typeof value === 'string') {
      if (value.length > 32 && value.startsWith('data:')) {
        const replaced = urlToPath.get(value);
        return replaced ?? value;
      }
      return value;
    }
    if (Array.isArray(value)) {
      return value.map(visit);
    }
    if (value && typeof value === 'object') {
      const out: Record<string, any> = {};
      for (const k of Object.keys(value)) {
        out[k] = visit(value[k]);
      }
      return out;
    }
    return value;
  };

  const lean = visit(project) as VNProject, embedded = inOldOrderOf.get(assetMap);
  return embedded?.length ? { ...lean, oldArtNames: { ...lean.oldArtNames, embedded } } : lean;
}

export function dataURLToBlob(dataUrl: string): Blob {
  const { bytes, mime } = decodeDataUrl(dataUrl);
  return new Blob([bytes], { type: mime });
}

function getExtensionFromDataURL(dataUrl: string): string {
  const mimeMatch = dataUrl.match(/^data:([^;,]+)/i);
  if (!mimeMatch) return '.bin';
  
  const mime = mimeMatch[1].toLowerCase();
  const extensionMap: Record<string, string> = {
    'image/png': '.png',
    'image/jpeg': '.jpg',
    'image/jpg': '.jpg',
    'image/gif': '.gif',
    'image/webp': '.webp',
    'image/svg+xml': '.svg',
    'video/mp4': '.mp4',
    'video/webm': '.webm',
    'video/ogg': '.ogg',
    'audio/mpeg': '.mp3',
    'audio/ogg': '.ogg',
    'audio/wav': '.wav'
  };
  
  return extensionMap[mime] || '.bin';
}

function generatePlayerReadme(project: VNProject): string {
  return `${project.title || 'Visual Novel Game'}

HOW TO PLAY:
============

ONLINE:
1. Upload the entire folder to itch.io, Netlify, or any web host
2. Make sure index.html and the assets/ folder are together
3. Share the URL with players!

OFFLINE:
1. Open index.html in any modern web browser
2. Chrome, Firefox, Safari, or Edge recommended
3. No installation needed!

CONTROLS:
=========
- Click or press SPACE to advance dialogue
- Use UI buttons for choices and navigation
- Press F11 for fullscreen (recommended)

REQUIREMENTS:
=============
- Modern web browser (Chrome 90+, Firefox 88+, Safari 14+, Edge 90+)
- JavaScript enabled
- Internet connection (first load only, for React library)

TROUBLESHOOTING:
================
- If the game doesn't load, make sure all files are in the same folder
- Check that your browser allows JavaScript
- Try a different browser if issues persist

---
Created with Flourish Visual Novel Engine
Find more games made with Flourish: ${FLOURISH_ITCH_URL}
`;
}

function escapeHtml(text: string): string {
  const escaped: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '\u00a0': '&nbsp;' };
  return text.replace(/[&<>\u00a0]/g, character => escaped[character]);
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function estimateBuildSize(project: VNProject): number {
  const projectJson = JSON.stringify(project);
  const jsonSize = new Blob([projectJson]).size;
  
  let assetSize = 0;
  const assets = collectAllAssets(project);
  Object.values(assets).forEach(dataUrl => {
    const base64Length = dataUrl.split(',')[1]?.length || 0;
    assetSize += base64Length / 1.33;
  });
  
  const engineSize = 500 * 1024;
  
  const totalBytes = jsonSize + assetSize + engineSize;
  const totalMB = totalBytes / (1024 * 1024);
  
  return Math.ceil(totalMB * 10) / 10;
}
