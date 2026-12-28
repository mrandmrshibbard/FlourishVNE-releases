const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const zlib = require('zlib');
const { download } = require('./toolchainDownload.cjs');
const { removeTree } = require('./physicalFiles.cjs');

const STEAMWORKS = {
  version: '0.4.0',
  url: 'https://registry.npmjs.org/steamworks.js/-/steamworks.js-0.4.0.tgz',
  integrity: 'sha512-O5TTRs7ucCRql4IA/kYUIQYeghTsXqf3rAm81sC22RDId264LQYqQjuaMEUSqL60I5LdULiGu0W2/A+ZDcKBKA==',
  bytes: 3149968,
};
const KEEP = /^package\/(index\.js|LICENSE|package\.json|dist\/(win64\/(steam_api64\.dll|steamworksjs\.win32-x64-msvc\.node)|linux64\/(libsteam_api\.so|steamworksjs\.linux-x64-gnu\.node)|osx\/(libsteam_api\.dylib|steamworksjs\.darwin-(x64|arm64)\.node)))$/;
const MARKER = 'flourish-steam.json';

const folderOf = store => path.join(path.resolve(store), `steam-${STEAMWORKS.version}`);
const sha256 = data => crypto.createHash('sha256').update(data).digest('hex');

function untar(buffer) {
  const out = [];
  for (let at = 0; at + 512 <= buffer.length;) {
    const header = buffer.subarray(at, at + 512);
    if (header.every(b => b === 0)) break;
    const text = (from, len) => header.subarray(from, from + len).toString('utf8').replace(/\0.*$/s, '');
    const size = parseInt(text(124, 12).trim() || '0', 8);
    const type = text(156, 1);
    const prefix = text(345, 155);
    const name = (prefix ? prefix + '/' : '') + text(0, 100);
    const start = at + 512;
    if (type === '0' || type === '') out.push({ name, data: buffer.subarray(start, start + size) });
    at = start + Math.ceil(size / 512) * 512;
  }
  return out;
}

async function steamSupportStatus(store) {
  const dir = folderOf(store);
  try {
    const marker = JSON.parse(await fs.promises.readFile(path.join(dir, MARKER), 'utf8'));
    if (marker.version !== STEAMWORKS.version || !marker.files || !Object.keys(marker.files).length) throw new Error('old');
    for (const [rel, hash] of Object.entries(marker.files)) {
      const data = await fs.promises.readFile(path.join(dir, rel));
      if (sha256(data) !== hash) throw new Error('changed');
    }
    return { ready: true, dir, version: STEAMWORKS.version };
  } catch { return { ready: false, bytes: STEAMWORKS.bytes, version: STEAMWORKS.version }; }
}

async function installSteamSupport(store, { fetchImpl, signal, onProgress = () => {} } = {}) {
  const dir = folderOf(store), work = dir + '.download', staging = dir + '.staging';
  await fs.promises.mkdir(work, { recursive: true });
  const file = path.join(work, `steamworks.js-${STEAMWORKS.version}.tgz`);
  try {
    await download(STEAMWORKS.url, file, { fetchImpl, signal, onBytes: (done, total) => onProgress({ phase: 'download', done, total: total || STEAMWORKS.bytes }) });
  } catch (error) {
    if (signal?.aborted) throw error;
    const reason = /\((HTTP \d+)\)|\(([^()]*)\)\s*$/.exec(error.message || '');
    throw new Error(`Couldn’t download Steam support. Check your internet connection, then click Download again: it continues where it stopped.${reason ? ` (${reason[1] || reason[2]})` : ''}`);
  }
  const data = await fs.promises.readFile(file);
  if ('sha512-' + crypto.createHash('sha512').update(data).digest('base64') !== STEAMWORKS.integrity) {
    await fs.promises.rm(file, { force: true });
    throw new Error('The Steam support download wasn’t the file Flourish expected, so it wasn’t used. Please try again.');
  }
  onProgress({ phase: 'unpack', done: 0, total: 0 });
  const entries = untar(zlib.gunzipSync(data)).filter(e => KEEP.test(e.name));
  if (!entries.some(e => e.name === 'package/index.js') || !entries.some(e => /win64\/steamworksjs/.test(e.name))) throw new Error('The Steam support download is missing parts. Please try again.');
  await removeTree(staging, { maxRetries: 3 });
  const files = {};
  for (const entry of entries) {
    const rel = entry.name.slice('package/'.length);
    const dest = path.join(staging, ...rel.split('/'));
    await fs.promises.mkdir(path.dirname(dest), { recursive: true });
    await fs.promises.writeFile(dest, entry.data);
    files[rel] = sha256(entry.data);
  }
  await fs.promises.writeFile(path.join(staging, MARKER), JSON.stringify({ version: STEAMWORKS.version, files }, null, 2));
  await removeTree(dir, { maxRetries: 3 });
  await fs.promises.rename(staging, dir);
  await removeTree(work, { maxRetries: 3 });
  return { ready: true, dir, version: STEAMWORKS.version };
}

const PLATFORM_DIRS = { win32: 'dist/win64/', linux: 'dist/linux64/', darwin: 'dist/osx/' };
async function steamGameFiles(dir, platform) {
  const marker = JSON.parse(await fs.promises.readFile(path.join(dir, MARKER), 'utf8'));
  const own = PLATFORM_DIRS[platform];
  return Object.keys(marker.files)
    .filter(rel => !own || !rel.startsWith('dist/') || rel.startsWith(own))
    .map(rel => ({ rel, source: path.join(dir, ...rel.split('/')) }));
}

module.exports = { STEAMWORKS, KEEP, untar, folderOf, steamSupportStatus, installSteamSupport, steamGameFiles };
