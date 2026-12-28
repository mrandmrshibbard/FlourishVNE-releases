const fs = process.versions.electron ? require('original-fs') : require('fs');
const path = require('path');
const crypto = require('crypto');
const { promisify } = require('util');
const realpath = promisify(fs.realpath.native || fs.realpath);
const android = require('./androidToolchain.cjs');
const { removeTree } = require('./physicalFiles.cjs');

const VERSIONS = { desktop: { electron: '28.3.3', builder: '24.13.3' }, android: android.PINNED };
const targets = kind => kind === 'android' ? ['apk', 'aab'] : process.platform === 'win32' ? ['portable', 'installer'] : ['folder'];
function checkCancelled(signal) { if (signal?.aborted) throw new Error('Operation cancelled.'); }
function safePath(root, relative) {
  if (typeof relative !== 'string' || !relative || /[\\\x00-\x1f:]/.test(relative) || relative.split('/').some(p => !p || p === '.' || p === '..')) throw new Error('Invalid tool-pack file path.');
  if (process.platform === 'win32' && relative.split('/').some(p => /[<>"|?*]|[. ]$/.test(p) || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(p))) throw new Error('Invalid Windows file name.');
  const file = path.resolve(root, relative);
  if (!file.startsWith(path.resolve(root) + path.sep)) throw new Error('Tool-pack path leaves its folder.');
  return file;
}
function allowed(kind, relative) {
  return kind === 'desktop' ? /^(node(?:\.exe)?|package(?:-lock)?\.json)$|^(node_modules|cache)\//.test(relative)
    : /^(jdk|sdk|gradle-dist)\//.test(relative) || relative.startsWith('gradle-home/caches/');
}
async function hashFile(file, signal) {
  const hash = crypto.createHash('sha256');
  for await (const chunk of fs.createReadStream(file)) { checkCancelled(signal); hash.update(chunk); }
  return hash.digest('hex');
}
function packId(manifest) {
  return crypto.createHash('sha256').update(JSON.stringify({ kind: manifest.kind, platform: manifest.platform, arch: manifest.arch, versions: manifest.versions, targets: manifest.targets, files: manifest.files })).digest('hex');
}
const COMPACT_STORAGE = 'sha256-v1';
function payloadPath(root, manifest, file) {
  safePath(root, file.path);
  return safePath(root, manifest.storage === COMPACT_STORAGE ? `blobs/${file.sha256}` : file.path);
}
function requiredFiles(kind, files) {
  const names = files.map(f => f.path);
  const needed = kind === 'desktop'
    ? [process.platform === 'win32' ? 'node.exe' : 'node', 'node_modules/electron-builder/out/cli/cli.js', 'node_modules/electron/package.json', 'node_modules/electron-builder/package.json']
    : [`sdk/platforms/${android.PINNED.platform}/android.jar`, `gradle-dist/gradle-${android.PINNED.gradleVersion}/bin/gradle${process.platform === 'win32' ? '.bat' : ''}`];
  const missing = needed.filter(p => !names.includes(p));
  if (kind === 'android') {
    if (!names.some(p => /^jdk\/.+\/java(?:\.exe)?$/.test(p))) missing.push('JDK Java runtime');
    if (!names.some(p => p.startsWith(`sdk/build-tools/${android.PINNED.buildTools}/`) && /aapt2(?:\.exe)?$/.test(p))) missing.push('Android build tools');
    if (!names.some(p => p.startsWith('gradle-home/caches/modules-2/'))) missing.push('Android dependency cache');
  } else if (process.platform === 'win32') {
    if (!names.some(p => p.startsWith('cache/electron-builder/nsis/') && /makensis\.exe$/.test(p))) missing.push('Windows installer tools');
    if (!names.some(p => p.startsWith('cache/electron-builder/winCodeSign/') && /rcedit-x64\.exe$/.test(p))) missing.push('Windows executable tools');
    if (!names.includes('node_modules/electron/dist/electron.exe')) missing.push('Electron runtime');
  }
  return missing;
}
async function verifyPack(root, kind, { signal, onProgress } = {}) {
  checkCancelled(signal);
  const issues = [];
  let manifest;
  try {
    if (!['desktop', 'android'].includes(kind)) throw new Error('Unknown tool-pack target.');
    manifest = JSON.parse(await fs.promises.readFile(path.join(root, 'toolchain-manifest.json'), 'utf8'));
    if (manifest.schema !== 1 || manifest.kind !== kind || manifest.platform !== process.platform || manifest.arch !== process.arch) throw new Error('This pack does not match the selected target and this computer.');
    if (manifest.storage !== undefined && manifest.storage !== COMPACT_STORAGE) throw new Error('Unsupported tool-pack storage format.');
    if (JSON.stringify(manifest.versions) !== JSON.stringify(VERSIONS[kind])) throw new Error('The tool versions do not match this Flourish release.');
    if (!Array.isArray(manifest.files) || !manifest.files.length || manifest.id !== packId(manifest)) throw new Error('The tool-pack manifest is incomplete or damaged.');
    if (!targets(kind).every(t => manifest.targets?.includes(t))) throw new Error('The pack has not passed all required offline build checks.');
    issues.push(...requiredFiles(kind, manifest.files).map(p => `Missing component: ${p}`));
    const seen = new Set(), physicalFiles = new Set();
    const realRoot = await realpath(path.toNamespacedPath(root));
    let done = 0;
    for (let offset = 0; offset < manifest.files.length; offset += 8) {
      checkCancelled(signal);
      const batch = manifest.files.slice(offset, offset + 8);
      const entries = batch.map(file => {
        const identity = process.platform === 'win32' ? file.path.toLowerCase() : file.path;
        if (!allowed(kind, file.path) || seen.has(identity) || !/^[a-f0-9]{64}$/.test(file.sha256) || !Number.isSafeInteger(file.bytes) || file.bytes < 0) throw new Error('Invalid or duplicated tool-pack entry.');
        seen.add(identity);
        const relative = manifest.storage === COMPACT_STORAGE ? `blobs/${file.sha256}` : file.path;
        physicalFiles.add(process.platform === 'win32' ? relative.toLowerCase() : relative);
        return { file, target: payloadPath(root, manifest, file) };
      });
      const results = await Promise.all(entries.map(async ({ file, target }) => {
        try {
          const stat = await fs.promises.lstat(target);
          const real = await realpath(path.toNamespacedPath(target));
          if (!stat.isFile() || stat.isSymbolicLink() || !real.startsWith(realRoot + path.sep) || stat.size !== file.bytes || await hashFile(target, signal) !== file.sha256) return `Damaged component: ${file.path}`;
        } catch { checkCancelled(signal); return `Missing component: ${file.path}`; }
      }));
      checkCancelled(signal);
      issues.push(...results.filter(Boolean));
      const previous = done; done += batch.length;
      if (Math.floor(previous / 100) !== Math.floor(done / 100) || done === manifest.files.length) onProgress?.({ done, total: manifest.files.length });
    }
    async function inspect(dir, prefix = '') {
      for (const entry of await fs.promises.readdir(dir, { withFileTypes: true })) {
        checkCancelled(signal);
        const relative = prefix + entry.name;
        if (entry.isSymbolicLink()) issues.push(`Unexpected link: ${relative}`);
        else if (entry.isDirectory()) await inspect(path.join(dir, entry.name), relative + '/');
        else if (relative !== 'toolchain-manifest.json' && !physicalFiles.has(process.platform === 'win32' ? relative.toLowerCase() : relative)) issues.push(`Unexpected component: ${relative}`);
      }
    }
    await inspect(root);
    if (kind === 'desktop') {
      for (const [name, expected] of [['electron', VERSIONS.desktop.electron], ['electron-builder', VERSIONS.desktop.builder]]) {
        const entry = manifest.files.find(file => file.path === `node_modules/${name}/package.json`);
        if (!entry || JSON.parse(await fs.promises.readFile(payloadPath(root, manifest, entry), 'utf8')).version !== expected) issues.push(`Wrong version: ${name}`);
      }
    }
  } catch (error) {
    checkCancelled(signal);
    issues.push(error.code === 'ENOENT' ? 'A verified local build-tools pack is not installed.' : error.message);
  }
  return { ready: issues.length === 0, issues, kind, root, manifest };
}
async function createManifest(root, kind, verifiedTargets) {
  const files = [];
  async function walk(dir, prefix = '') {
    for (const item of await fs.promises.readdir(dir, { withFileTypes: true })) {
      const relative = prefix + item.name, full = path.join(dir, item.name);
      if (item.isSymbolicLink()) throw new Error('Pack payload must contain regular files: ' + relative);
      if (item.isDirectory()) await walk(full, relative + '/');
      else if (allowed(kind, relative)) {
        const stat = await fs.promises.stat(full);
        files.push({ path: relative, bytes: stat.size, mode: stat.mode & 0o777, sha256: await hashFile(full) });
      }
    }
  }
  await walk(root); files.sort((a, b) => a.path.localeCompare(b.path, 'en'));
  const manifest = { schema: 1, kind, platform: process.platform, arch: process.arch, versions: VERSIONS[kind], targets: verifiedTargets, files };
  manifest.id = packId(manifest);
  await fs.promises.writeFile(path.join(root, 'toolchain-manifest.json'), JSON.stringify(manifest, null, 2));
  return manifest;
}
const packFolder = (kind, manifest) => `${kind}-${manifest.id.slice(0, 16)}-${crypto.randomBytes(4).toString('hex')}`;
async function activate(store, kind, folder, signal) {
  const pointer = path.join(store, `active-${kind}.json`);
  const pending = path.join(store, `.active-${crypto.randomBytes(6).toString('hex')}.json`);
  await fs.promises.writeFile(pending, JSON.stringify({ folder }));
  try { checkCancelled(signal); await fs.promises.rename(pending, pointer); } finally { await fs.promises.rm(pending, { force: true }); }
}
async function adoptPack(source, store, kind, options = {}) {
  store = path.resolve(store);
  const checked = await verifyPack(source, kind, options);
  if (!checked.ready) throw new Error(checked.issues.slice(0, 5).join('\n'));
  checkCancelled(options.signal);
  const folder = packFolder(kind, checked.manifest);
  await fs.promises.rename(source, path.join(store, folder));
  await activate(store, kind, folder);
  return { ready: true, kind, root: path.join(store, folder), issues: [], manifest: checked.manifest };
}
async function importPack(source, store, kind, options = {}) {
  store = path.resolve(store);
  const checked = await verifyPack(source, kind, options);
  if (!checked.ready) throw new Error(checked.issues.slice(0, 5).join('\n'));
  await fs.promises.mkdir(store, { recursive: true });
  const staging = await fs.promises.mkdtemp(path.join(store, '.import-'));
  try {
    for (const file of checked.manifest.files) {
      checkCancelled(options.signal);
      const dest = safePath(staging, file.path);
      await fs.promises.mkdir(path.dirname(dest), { recursive: true });
      await fs.promises.copyFile(payloadPath(source, checked.manifest, file), dest);
      if (process.platform !== 'win32') await fs.promises.chmod(dest, file.mode & 0o777);
    }
    const expandedManifest = { ...checked.manifest }; delete expandedManifest.storage;
    await fs.promises.writeFile(path.join(staging, 'toolchain-manifest.json'), JSON.stringify(expandedManifest));
    const copied = await verifyPack(staging, kind, options);
    if (!copied.ready) throw new Error(copied.issues.slice(0, 5).join('\n'));
    checkCancelled(options.signal);
    const folder = packFolder(kind, checked.manifest);
    await fs.promises.rename(staging, path.join(store, folder));
    await activate(store, kind, folder, options.signal);
    return { ready: true, kind, root: path.join(store, folder), issues: [] };
  } finally {
    if (path.dirname(staging) !== path.resolve(store) || !path.basename(staging).startsWith('.import-')) throw new Error('Invalid import cleanup path.');
    await removeTree(staging);
  }
}
async function locatePack(store, suppliedRoots, kind, options = {}) {
  const candidates = [];
  try {
    const pointer = JSON.parse(await fs.promises.readFile(path.join(store, `active-${kind}.json`), 'utf8'));
    if (new RegExp(`^${kind}-[a-f0-9]{16}-[a-f0-9]{8}$`).test(pointer.folder)) candidates.push(path.join(store, pointer.folder));
  } catch {}
  candidates.push(...suppliedRoots.map(root => path.join(root, kind)));
  let first;
  for (const root of candidates) {
    const result = await verifyPack(root, kind, options);
    if (result.ready) {
      if (result.manifest.storage !== COMPACT_STORAGE) return result;
      const installed = await importPack(root, store, kind, options);
      return verifyPack(installed.root, kind, options);
    }
    first ||= result;
  }
  return first || { ready: false, kind, issues: ['Import the matching local build-tools pack from your Flourish installation media.'] };
}
async function createCompactPack(source, destination, kind, options = {}) {
  const checked = await verifyPack(source, kind, options);
  if (!checked.ready) throw new Error(checked.issues.slice(0, 5).join('\n'));
  await fs.promises.mkdir(destination);
  try {
    await fs.promises.mkdir(path.join(destination, 'blobs'));
    const manifest = { ...checked.manifest, storage: COMPACT_STORAGE }, copied = new Set();
    for (const file of manifest.files) {
      checkCancelled(options.signal);
      if (copied.has(file.sha256)) continue;
      await fs.promises.copyFile(payloadPath(source, checked.manifest, file), payloadPath(destination, manifest, file), fs.constants.COPYFILE_EXCL);
      copied.add(file.sha256);
    }
    await fs.promises.writeFile(path.join(destination, 'toolchain-manifest.json'), JSON.stringify(manifest));
    const delivered = await verifyPack(destination, kind, options);
    if (!delivered.ready) throw new Error(delivered.issues.slice(0, 5).join('\n'));
    return delivered;
  } catch (error) {
    await removeTree(destination);
    throw error;
  }
}
module.exports = { VERSIONS, targets, safePath, payloadPath, hashFile, verifyPack, createManifest, importPack, adoptPack, locatePack, checkCancelled, createCompactPack };
