
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const { createHash } = require('node:crypto');
const { storeSegment } = require('./storeIds.cjs');

const KEEP_SAVES = 10;
const KEEP_DAYS = 14;
const MAX_BYTES = 60 * 1024 * 1024;
const ID = /^\d{13}$/;

const dirFor = (root, projectId) => path.join(root, storeSegment(projectId));
const dayOf = ms => { const d = new Date(ms); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };

function list(root, projectId) {
  let names = [];
  try { names = fs.readdirSync(dirFor(root, projectId)); } catch { return []; }
  const out = [];
  for (const n of names) {
    const m = n.match(/^(\d{13})\.meta\.json$/);
    if (!m || !names.includes(`${m[1]}.json.gz`)) continue;
    try {
      const meta = JSON.parse(fs.readFileSync(path.join(dirFor(root, projectId), n), 'utf8'));
      out.push({ id: m[1], time: Number(m[1]), title: String(meta.title ?? ''), summary: meta.summary ?? null, size: Number(meta.size) || 0, hash: String(meta.hash ?? '') });
    } catch {  }
  }
  return out.sort((a, b) => b.time - a.time);
}

function keepers(versions, now = Date.now()) {
  const keep = new Set(versions.slice(0, KEEP_SAVES).map(v => v.id));
  const days = new Set();
  for (const v of versions) {
    if (now - v.time > KEEP_DAYS * 86400000) continue;
    const day = dayOf(v.time);
    if (!days.has(day)) { days.add(day); keep.add(v.id); }
  }
  return keep;
}

function prune(root, projectId, now = Date.now()) {
  const versions = list(root, projectId), keep = keepers(versions, now);
  let removed = 0;
  for (const v of versions) {
    if (keep.has(v.id)) continue;
    for (const f of [`${v.id}.json.gz`, `${v.id}.meta.json`]) { try { fs.rmSync(path.join(dirFor(root, projectId), f), { force: true }); } catch {  } }
    removed++;
  }
  return removed;
}

function record(root, projectId, { json, title, summary }, writeAtomic, now = Date.now()) {
  const text = String(json ?? '');
  if (!text) throw new Error('Nothing to keep.');
  if (Buffer.byteLength(text, 'utf8') > MAX_BYTES) return { kept: false, reason: 'too-big' };
  const hash = createHash('sha256').update(text).digest('hex');
  const latest = list(root, projectId)[0];
  if (latest && latest.hash === hash) return { kept: false, reason: 'same' };
  const dir = dirFor(root, projectId);
  fs.mkdirSync(dir, { recursive: true });
  let time = now;
  while (fs.existsSync(path.join(dir, `${time}.json.gz`))) time++;
  const write = writeAtomic || ((file, bytes) => { const tmp = file + '.part'; fs.writeFileSync(tmp, bytes); fs.renameSync(tmp, file); });
  write(path.join(dir, `${time}.json.gz`), zlib.gzipSync(Buffer.from(text, 'utf8')));
  write(path.join(dir, `${time}.meta.json`), Buffer.from(JSON.stringify({ title: String(title ?? ''), summary: summary ?? null, size: Buffer.byteLength(text, 'utf8'), hash })));
  prune(root, projectId, now);
  return { kept: true, id: String(time) };
}

function read(root, projectId, id) {
  if (!ID.test(String(id))) throw new Error('Unknown version.');
  return zlib.gunzipSync(fs.readFileSync(path.join(dirFor(root, projectId), `${id}.json.gz`))).toString('utf8');
}

module.exports = { list, record, read, prune, keepers, KEEP_SAVES, KEEP_DAYS, MAX_BYTES };
