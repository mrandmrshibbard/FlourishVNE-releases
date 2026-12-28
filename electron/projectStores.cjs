const fs = require('fs');
const path = require('path');
const { removeTree } = require('./physicalFiles.cjs');

const validStoreId = id => typeof id === 'string' && /^[A-Za-z0-9_-]{1,160}$/.test(id);

async function measure(dir) {
  let bytes = 0, files = 0, lastModified = 0;
  const walk = async folder => {
    for (const entry of await fs.promises.readdir(folder, { withFileTypes: true })) {
      if (entry.isSymbolicLink()) continue;
      const full = path.join(folder, entry.name);
      if (entry.isDirectory()) { await walk(full); continue; }
      const stat = await fs.promises.stat(full);
      bytes += stat.size; files++; lastModified = Math.max(lastModified, stat.mtimeMs);
    }
  };
  await walk(dir);
  return { bytes, files, lastModified };
}

function storeDir(root, id) {
  if (!validStoreId(id)) throw new Error('Unknown project storage.');
  const base = path.resolve(root), dir = path.join(base, id);
  if (path.dirname(dir) !== base) throw new Error('Unknown project storage.');
  return dir;
}

async function listProjectStores(root) {
  let entries;
  try { entries = await fs.promises.readdir(root, { withFileTypes: true }); }
  catch (error) { if (error.code === 'ENOENT') return []; throw error; }
  const stores = [];
  for (const entry of entries) {
    if (!entry.isDirectory() || !validStoreId(entry.name)) continue;
    stores.push({ id: entry.name, ...await measure(path.join(root, entry.name)) });
  }
  return stores;
}

async function removeProjectStore(root, id) {
  const dir = storeDir(root, id);
  const stat = await fs.promises.lstat(dir);
  if (!stat.isDirectory() || stat.isSymbolicLink()) throw new Error('Unknown project storage.');
  const { bytes } = await measure(dir);
  await removeTree(dir, { maxRetries: 3 });
  return { bytes };
}

module.exports = { listProjectStores, removeProjectStore, validStoreId };
