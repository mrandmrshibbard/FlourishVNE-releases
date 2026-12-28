
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { storeSegment } = require('./storeIds.cjs');

const KEEP_DAYS = 60;
const VARIANT = /^[a-z0-9-]{1,40}$/;
const EXT = /^[a-z0-9]{1,8}$/;
const CACHE_REL = /^assets\/[a-f0-9]{40}\.[a-z0-9]{1,8}$/;
const CACHE_STORE = 'build-cache:';

const entryName = (rel, variant) => createHash('sha256').update(String(rel) + '\n' + variant).digest('hex').slice(0, 40);
const isEmbedded = rel => /^embedded\/[a-f0-9]{64}$/.test(String(rel));

function checkRel(rel) {
  const text = String(rel || '');
  if (isEmbedded(text)) return text;
  if (!text.startsWith('assets/') || /[\\\x00-\x1f]/.test(text) || text.split('/').some(part => !part || part === '.' || part === '..')) throw new Error('Invalid build cache source.');
  return text;
}
function checkVariant(variant) {
  if (!VARIANT.test(String(variant || ''))) throw new Error('Invalid build cache variant.');
  return String(variant);
}

function storeCacheDir(root, store) { return path.join(root, storeSegment(store)); }

function storedSourceDir(root, store, projectAssetDir) {
  const text = String(store || '');
  return text.startsWith(CACHE_STORE) ? storeCacheDir(root, text.slice(CACHE_STORE.length)) : projectAssetDir(text);
}

function readNote(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; }
}
function sourceStamp(sourceDir, rel) {
  if (isEmbedded(rel)) return null;
  const st = fs.statSync(path.join(sourceDir, rel));
  return { size: st.size, mtimeMs: Math.round(st.mtimeMs) };
}
const sameStamp = (a, b) => (!a && !b) || (!!a && !!b && a.size === b.size && a.mtimeMs === b.mtimeMs);
function touch(file) { const now = new Date(); try { fs.utimesSync(file, now, now); } catch {  } }

function lookup(root, sourceDir, { store, rel, variant }) {
  const source = checkRel(rel), kind = checkVariant(variant);
  const dir = path.join(storeCacheDir(root, store), 'assets'), name = entryName(source, kind);
  const notePath = path.join(dir, name + '.json'), note = readNote(notePath);
  if (!note) return { hit: false };
  let stamp;
  try { stamp = sourceStamp(sourceDir, source); } catch { return { hit: false }; }
  if (!sameStamp(note.source, stamp)) return { hit: false };
  const sourceSize = stamp ? stamp.size : undefined;
  if (note.kept) { touch(notePath); return { hit: true, kept: true, sourceSize }; }
  if (!EXT.test(String(note.ext || ''))) return { hit: false };
  const file = path.join(dir, name + '.' + note.ext);
  let size = 0;
  try { size = fs.statSync(file).size; } catch { return { hit: false }; }
  if (!size) return { hit: false };
  touch(notePath);
  return { hit: true, cacheRel: 'assets/' + name + '.' + note.ext, ext: note.ext, size, sourceSize };
}

function put(root, sourceDir, { store, rel, variant, ext, data, kept }, writeAtomic) {
  const source = checkRel(rel), kind = checkVariant(variant);
  const dir = path.join(storeCacheDir(root, store), 'assets'), name = entryName(source, kind);
  fs.mkdirSync(dir, { recursive: true });
  const stamp = sourceStamp(sourceDir, source);
  const write = writeAtomic || ((file, bytes) => { const tmp = file + '.part'; fs.writeFileSync(tmp, bytes); fs.renameSync(tmp, file); });
  if (kept) {
    write(path.join(dir, name + '.json'), Buffer.from(JSON.stringify({ source: stamp, kept: true })));
    return { kept: true };
  }
  if (!EXT.test(String(ext || ''))) throw new Error('Invalid build cache file type.');
  const bytes = Buffer.from(data);
  if (!bytes.length) throw new Error('Nothing to keep in the build cache.');
  write(path.join(dir, name + '.' + ext), bytes);
  write(path.join(dir, name + '.json'), Buffer.from(JSON.stringify({ source: stamp, ext })));
  return { cacheRel: 'assets/' + name + '.' + ext };
}

function read(root, { store, cacheRel }) {
  if (!CACHE_REL.test(String(cacheRel || ''))) throw new Error('Invalid build cache file.');
  return fs.readFileSync(path.join(storeCacheDir(root, store), cacheRel));
}

function prune(root, store, now = Date.now()) {
  const dir = path.join(storeCacheDir(root, store), 'assets');
  let names = [];
  try { names = fs.readdirSync(dir); } catch { return 0; }
  let removed = 0;
  for (const file of names.filter(n => n.endsWith('.json'))) {
    const notePath = path.join(dir, file);
    let age = 0;
    try { age = now - fs.statSync(notePath).mtimeMs; } catch { continue; }
    if (age < KEEP_DAYS * 86400000) continue;
    const base = file.slice(0, -5);
    for (const other of names.filter(n => n.startsWith(base + '.'))) { try { fs.rmSync(path.join(dir, other), { force: true }); } catch {  } }
    removed++;
  }
  return removed;
}

function removeStore(root, store) {
  try { fs.rmSync(storeCacheDir(root, store), { recursive: true, force: true }); } catch {  }
}

module.exports = { lookup, put, read, prune, removeStore, storeCacheDir, storedSourceDir, CACHE_STORE, KEEP_DAYS };
