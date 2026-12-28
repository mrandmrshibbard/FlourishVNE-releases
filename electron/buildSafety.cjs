const fs = process.versions.electron ? require('original-fs') : require('fs');
const path = require('path');
const crypto = require('crypto');
const { safePath, checkCancelled } = require('./toolchainPacks.cjs');
const { copyTree, removeTree } = require('./physicalFiles.cjs');

class BuildJobs {
  begin(owner) {
    if (this.current) throw new Error('Another build or tool-pack operation is still running.');
    const controller = new AbortController();
    this.current = { owner, controller, signal: controller.signal };
    return this.current;
  }
  cancel(owner) { if (this.current?.owner === owner) { this.current.controller.abort(); return true; } return false; }
  end(job) { if (this.current === job) this.current = null; }
}
function safeTitle(name, fallback) {
  const title = String(name || '').replace(/[\\/:*?"<>|\x00-\x1f]/g, '').replace(/\s+/g, ' ').trim().slice(0, 80).replace(/[. ]+$/, '');
  return !title || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(title) ? fallback : title;
}

async function publishBuild(root, name, entries, signal) {
  checkCancelled(signal);
  root = path.resolve(root);
  await fs.promises.mkdir(root, { recursive: true });
  const staging = await fs.promises.mkdtemp(path.join(root, '.build-'));
  try {
    for (const entry of entries) {
      checkCancelled(signal);
      const dest = safePath(staging, entry.name);
      await fs.promises.mkdir(path.dirname(dest), { recursive: true });
      if (entry.source) await copyTree(entry.source, dest, signal);
      else await fs.promises.writeFile(dest, entry.content, { flag: 'wx' });
    }
    checkCancelled(signal);
    const safeName = safeTitle(name, 'Game');
    const folder = path.join(root, `${safeName}-${new Date().toISOString().replace(/[:.]/g, '-')}-${crypto.randomBytes(3).toString('hex')}`);
    await fs.promises.rename(staging, folder);
    return folder;
  } finally {
    if (path.dirname(staging) !== root || !path.basename(staging).startsWith('.build-')) throw new Error('Invalid build cleanup path.');
    await removeTree(staging);
  }
}
function earlierSigningKeys(paths) {
  const parent = path.dirname(path.resolve(paths.keystoreDir)), name = path.basename(paths.keystorePath);
  try {
    return fs.readdirSync(parent).filter(id => /^earlier-key-[0-9TZ-]+$/.test(id)).sort().reverse()
      .map(id => ({ id, folder: path.join(parent, id), file: path.join(parent, id, name) }));
  } catch { return []; }
}
function existingSigningKey(paths) {
  const metaPath = path.join(paths.keystoreDir, 'keystore.json');
  const keyExists = fs.existsSync(paths.keystorePath), metaExists = fs.existsSync(metaPath);
  if (!keyExists && !metaExists) {
    if (earlierSigningKeys(paths).some(key => fs.existsSync(key.file))) throw new Error('Flourish was stopped while it changed your Android signing key. In Build Game, under Signing key, choose the key to use, then build again. Your keys have been preserved.');
    return null;
  }
  if (!keyExists || !metaExists) throw new Error('Your Android signing key on this computer is incomplete. In Build Game, under Signing key, choose your copy of the key, then build again. The files that are there have been preserved.');
  try {
    const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
    if (!['storeFile', 'storePassword', 'keyAlias', 'keyPassword'].every(key => typeof meta[key] === 'string' && meta[key])) throw new Error();
    return fs.existsSync(meta.storeFile) ? meta : { ...meta, storeFile: paths.keystorePath };
  } catch { throw new Error('Your Android signing key on this computer can’t be read. In Build Game, under Signing key, choose your copy of the key, then build again. The key that is there has been preserved.'); }
}
async function ensureSigningKey(paths, generate, signal) {
  const existing = existingSigningKey(paths);
  if (existing) return existing;
  const parent = path.dirname(path.resolve(paths.keystoreDir));
  await fs.promises.mkdir(parent, { recursive: true });
  if (fs.existsSync(paths.keystoreDir) && fs.readdirSync(paths.keystoreDir).length) throw new Error('The signing-key folder contains files. Restore its matching backup before building; all files have been preserved.');
  const staging = await fs.promises.mkdtemp(path.join(parent, '.new-signing-'));
  try {
    checkCancelled(signal);
    const stagedKey = path.join(staging, path.basename(paths.keystorePath));
    const credentials = await generate(stagedKey);
    const metadata = { ...credentials, storeFile: paths.keystorePath };
    if (!fs.existsSync(stagedKey)) throw new Error('Signing-key generation produced no key.');
    await fs.promises.writeFile(path.join(staging, 'keystore.json'), JSON.stringify(metadata), { flag: 'wx', mode: 0o600 });
    checkCancelled(signal);
    if (fs.existsSync(paths.keystoreDir)) await fs.promises.rmdir(paths.keystoreDir);
    await fs.promises.rename(staging, paths.keystoreDir);
    return metadata;
  } finally {
    if (path.dirname(staging) !== parent || !path.basename(staging).startsWith('.new-signing-')) throw new Error('Invalid signing cleanup path.');
    await fs.promises.rm(staging, { recursive: true, force: true });
  }
}
module.exports = { BuildJobs, publishBuild, safeTitle, existingSigningKey, earlierSigningKeys, ensureSigningKey };
