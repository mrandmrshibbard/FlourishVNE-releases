const fs = require('fs');
const path = require('path');
const packs = require('./toolchainPacks.cjs');
const android = require('./androidToolchain.cjs');
const { removeTree } = require('./physicalFiles.cjs');

const STALL_MS = 60000;

function openOutput(file, flags) {
  const stream = fs.createWriteStream(file, { flags });
  let failure = null;
  const failed = new Promise((_, reject) => stream.on('error', error => { failure = error; reject(error); }));
  failed.catch(() => {});
  return {
    async write(chunk) { if (failure) throw failure; if (!stream.write(chunk)) await Promise.race([new Promise(resolve => stream.once('drain', resolve)), failed]); },
    async close() { if (failure) throw failure; await Promise.race([new Promise(resolve => stream.end(resolve)), failed]); },
  };
}

function networkError(url, error) {
  let host = url; try { host = new URL(url).host; } catch {}
  return new Error(`Couldn’t download the build tools from ${host}. Check your internet connection, then click Download again — it continues where it stopped. (${error.message || error})`);
}
async function sizeOf(file) { try { return (await fs.promises.stat(file)).size; } catch { return 0; } }

async function downloadOnce(url, file, fetchImpl, signal, onBytes) {
  if (fs.existsSync(file)) return;
  const part = file + '.part';
  let have = await sizeOf(part);
  const controller = new AbortController(), abort = () => controller.abort();
  signal?.addEventListener('abort', abort);
  let timer; const arm = () => { clearTimeout(timer); timer = setTimeout(() => controller.abort(new Error('The connection stopped responding.')), STALL_MS); };
  try {
    arm();
    const response = await fetchImpl(url, { headers: have ? { Range: `bytes=${have}-` } : {}, signal: controller.signal, redirect: 'follow' });
    if (response.status === 416) { await fs.promises.rm(part, { force: true }); throw new Error('The partial download no longer matches; starting it again.'); }
    const range = /^bytes (\d+)-\d+\/(\d+|\*)/.exec(response.headers.get('content-range') || '');
    if (response.status === 200) have = 0;
    else if (response.status !== 206 || !range || Number(range[1]) !== have) throw new Error(`HTTP ${response.status}`);
    const length = Number(response.headers.get('content-length')) || 0;
    const total = range && range[2] !== '*' ? Number(range[2]) : length ? have + length : 0;
    const out = openOutput(part, have ? 'a' : 'w');
    try {
      const reader = response.body.getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        arm();
        have += value.length;
        if (total && have > total) throw new Error('The server sent more data than expected.');
        await out.write(value);
        onBytes(have, total);
      }
    } finally { await out.close(); }
    if (total && have !== total) throw new Error('The download ended early.');
    await fs.promises.rename(part, file);
  } catch (error) {
    packs.checkCancelled(signal);
    throw controller.signal.aborted && controller.signal.reason instanceof Error ? controller.signal.reason : error;
  } finally { clearTimeout(timer); signal?.removeEventListener('abort', abort); }
}
async function download(url, file, { fetchImpl = globalThis.fetch, signal, onBytes = () => {}, attempts = 4, wait = ms => new Promise(r => setTimeout(r, ms)) } = {}) {
  for (let attempt = 1; ; attempt++) {
    try { return await downloadOnce(url, file, fetchImpl, signal, onBytes); }
    catch (error) {
      packs.checkCancelled(signal);
      if (/^HTTP 4\d\d$/.test(error.message)) throw new Error(`The build tools download is not available right now (${error.message}). Please try again later, or use Import / repair build tools.`);
      if (attempt >= attempts) throw networkError(url, error);
      await wait(2000 * attempt);
      packs.checkCancelled(signal);
    }
  }
}

async function freeBytes(dir) {
  try { const s = await fs.promises.statfs(dir); return s.bavail * s.bsize; } catch { return Infinity; }
}
async function treeBytes(dir) {
  let total = 0;
  try {
    for (const entry of await fs.promises.readdir(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      total += entry.isDirectory() ? await treeBytes(full) : await sizeOf(full);
    }
  } catch {}
  return total;
}
const gb = bytes => (bytes / 1024 ** 3).toFixed(1) + ' GB';

async function tidyAndroidPayload(root) {
  const keep = new Set(['jdk', 'sdk', 'gradle-dist', 'gradle-home']);
  for (const name of await fs.promises.readdir(root)) if (!keep.has(name)) await removeTree(path.join(root, name), { maxRetries: 3 });
  const gradleHome = path.join(root, 'gradle-home');
  for (const name of await fs.promises.readdir(gradleHome).catch(() => [])) if (name !== 'caches') await removeTree(path.join(gradleHome, name), { maxRetries: 3 });
  async function dropLocks(dir) {
    for (const entry of await fs.promises.readdir(dir, { withFileTypes: true }).catch(() => [])) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) await dropLocks(full);
      else if (/\.(lock|lck)$/.test(entry.name)) await fs.promises.rm(full, { force: true });
    }
  }
  await dropLocks(path.join(gradleHome, 'caches'));
}


function earlierPackRoots(store, suppliedRoots = []) {
  const roots = [];
  try {
    const pointer = JSON.parse(fs.readFileSync(path.join(store, 'active-android.json'), 'utf8'));
    if (/^android-[a-f0-9]{16}-[a-f0-9]{8}$/.test(pointer.folder)) roots.push(path.join(store, pointer.folder));
  } catch {}
  return [...roots, ...suppliedRoots.map(root => path.join(root, 'android'))];
}
function readEarlierManifest(root) {
  try {
    const manifest = JSON.parse(fs.readFileSync(path.join(root, 'toolchain-manifest.json'), 'utf8'));
    if (manifest.schema !== 1 || manifest.kind !== 'android' || manifest.platform !== process.platform || manifest.arch !== process.arch) return null;
    if (!Array.isArray(manifest.files) || !manifest.versions || (manifest.storage !== undefined && manifest.storage !== 'sha256-v1')) return null;
    return manifest;
  } catch { return null; }
}
function reusableParts(earlierRoots) {
  const manifests = earlierRoots.map(root => ({ root, manifest: readEarlierManifest(root) })).filter(entry => entry.manifest);
  const found = [];
  for (const part of android.REUSABLE_PARTS) {
    for (const { root, manifest } of manifests) {
      if (manifest.versions[part.version] !== android.PINNED[part.version]) continue;
      const files = manifest.files.filter(file => file && typeof file.path === 'string' && file.path.startsWith(part.prefix));
      if (files.length) { found.push({ part, root, manifest, files }); break; }
    }
  }
  return { found, manifests };
}
function androidDownloadPlan(store, suppliedRoots = []) {
  const { found, manifests } = reusableParts(earlierPackRoots(path.resolve(store), suppliedRoots));
  const kept = found.reduce((sum, entry) => sum + entry.part.downloadBytes, 0);
  const pinned = JSON.stringify(android.PINNED);
  return {
    bytes: Math.max(0, android.SETUP_ESTIMATE.downloadBytes - kept),
    diskBytes: android.SETUP_ESTIMATE.diskBytes,
    update: manifests.some(entry => JSON.stringify(entry.manifest.versions) !== pinned),
  };
}
async function reuseEarlierParts(payload, scratch, earlierRoots, { signal, onProgress = () => {} } = {}) {
  const kept = [];
  for (const { part, root, manifest, files } of reusableParts(earlierRoots).found) {
    packs.checkCancelled(signal);
    const folders = part.prefix.split('/').filter(Boolean);
    const target = path.join(payload, ...folders);
    if (fs.existsSync(target)) continue;
    const staging = path.join(scratch, 'keep-' + part.name);
    await removeTree(staging, { maxRetries: 3 });
    const total = files.reduce((sum, file) => sum + (file.bytes || 0), 0);
    let done = 0;
    try {
      for (const file of files) {
        packs.checkCancelled(signal);
        const source = packs.payloadPath(root, manifest, file), dest = packs.safePath(staging, file.path);
        const stat = await fs.promises.lstat(source);
        if (!stat.isFile() || stat.isSymbolicLink() || stat.size !== file.bytes) throw new Error('changed');
        await fs.promises.mkdir(path.dirname(dest), { recursive: true });
        await fs.promises.copyFile(source, dest);
        if (await packs.hashFile(dest, signal) !== file.sha256) throw new Error('changed');
        if (process.platform !== 'win32' && Number.isInteger(file.mode)) await fs.promises.chmod(dest, file.mode & 0o777);
        done += file.bytes;
        onProgress({ phase: 'reuse', done, total });
      }
      await fs.promises.mkdir(path.dirname(target), { recursive: true });
      await fs.promises.rename(path.join(staging, ...folders), target);
      kept.push(part.name);
    } catch {
      packs.checkCancelled(signal);
    } finally { await removeTree(staging, { maxRetries: 3 }); }
  }
  return kept;
}

async function installAndroidTools(store, { signal, onProgress = () => {}, fetchImpl, run, wait, setup = android.setupToolchain, suppliedRoots = [] } = {}) {
  store = path.resolve(store);
  const work = path.join(store, '.android-setup');
  const payload = path.join(work, 'payload'), scratch = path.join(work, 'scratch');
  await fs.promises.mkdir(scratch, { recursive: true });
  const needed = Math.max(0, android.SETUP_ESTIMATE.diskBytes - await treeBytes(work));
  const free = await freeBytes(store);
  if (free < needed) throw new Error(`Not enough free disk space. The Android build tools need about ${gb(needed)} free; this drive has ${gb(free)}.`);

  await reuseEarlierParts(payload, scratch, earlierPackRoots(store, suppliedRoots), { signal, onProgress });
  packs.checkCancelled(signal);
  await setup(payload, scratch, {
    signal, run, onProgress,
    download: (url, file, onBytes) => download(url, file, { fetchImpl, signal, wait, onBytes }),
  });
  packs.checkCancelled(signal);
  onProgress({ phase: 'check', done: 0, total: 0 });
  await tidyAndroidPayload(payload);
  await packs.createManifest(payload, 'android', packs.targets('android'));
  const installed = await packs.adoptPack(payload, store, 'android', { signal, onProgress: p => onProgress({ phase: 'check', ...p }) });
  await removeTree(work, { maxRetries: 3 });
  await pruneInactivePacks(store, 'android');
  return installed;
}

async function pruneInactivePacks(store, kind) {
  let active;
  try { active = JSON.parse(await fs.promises.readFile(path.join(store, `active-${kind}.json`), 'utf8')).folder; } catch { return; }
  const installed = new RegExp(`^${kind}-[a-f0-9]{16}-[a-f0-9]{8}$`);
  for (const name of await fs.promises.readdir(store)) if (installed.test(name) && name !== active) await removeTree(path.join(store, name), { maxRetries: 3 });
}

module.exports = { download, installAndroidTools, tidyAndroidPayload, pruneInactivePacks, earlierPackRoots, androidDownloadPlan, reuseEarlierParts };
