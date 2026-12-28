'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFile } = require('child_process');
const { existingSigningKey, earlierSigningKeys } = require('./buildSafety.cjs');

const KEY_FILE = 'flourish.keystore';
const same = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();
const hashOf = file => { try { return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'); } catch { return null; } };
const noteOf = folder => { try { return JSON.parse(fs.readFileSync(path.join(folder, 'keystore.json'), 'utf8')) || {}; } catch { return {}; } };
const savedAt = (folder, file) => { const at = noteOf(folder).savedAt; if (typeof at === 'string') return at; try { return fs.statSync(file).mtime.toISOString(); } catch { return null; } };

function signingNote(template, { keyFile, keyAlias, storePassword, keyPassword }, ownPasswordLabel) {
  const lines = String(template).split('\n');
  const at = lines.findIndex(line => line.includes('{{password}}'));
  if (at >= 0 && keyPassword && keyPassword !== storePassword) lines[at + 1] = `  ${ownPasswordLabel || 'Key password'} : {{keyPassword}}`;
  const values = { keyFile, alias: keyAlias, password: storePassword, keyPassword };
  return lines.join('\n').replace(/\{\{(keyFile|alias|password|keyPassword)\}\}/g, (_, name) => values[name]);
}
function readSigningNote(text) {
  const lines = String(text).split(/\r?\n/).map(line => /^\s+[^:：]+[:：]\s?(.*\S)\s*$/.exec(line)?.[1]);
  for (let i = 0; i + 2 < lines.length; i++) if (lines[i] && lines[i + 1] && lines[i + 2]) {
    return { keyFile: lines[i], keyAlias: lines[i + 1], storePassword: lines[i + 2], keyPassword: lines[i + 3] || lines[i + 2] };
  }
  return null;
}
function noteBeside(file) {
  const folder = path.dirname(file), own = noteOf(folder);
  if (path.basename(file) === KEY_FILE && typeof own.storePassword === 'string') return own;
  const notes = [];
  try {
    for (const name of fs.readdirSync(folder).filter(name => /\.txt$/i.test(name)).slice(0, 50)) {
      const full = path.join(folder, name);
      if (fs.statSync(full).size > 65536) continue;
      const note = readSigningNote(fs.readFileSync(full, 'utf8'));
      if (note && /\.(keystore|jks|p12|pfx)$/i.test(note.keyFile)) notes.push(note);
    }
  } catch {  }
  return notes.find(note => same(note.keyFile, path.basename(file))) || (notes.length === 1 ? notes[0] : null);
}

function runKeytool(keytool, args, { cwd, env, signal }) {
  return new Promise(resolve => {
    execFile(keytool, ['-J-Duser.language=en', '-J-Dfile.encoding=UTF-8', ...args], { cwd, env: { ...process.env, ...env }, signal, encoding: 'utf8', windowsHide: true, timeout: 60000, maxBuffer: 32 * 1024 * 1024 },
      (error, stdout, stderr) => resolve({ failed: !!error, text: `${stdout || ''}\n${stderr || ''}` }));
  });
}
async function checkKey({ file, storePassword, keyAlias, keyPassword }, { keytool, work, run = runKeytool, signal }) {
  const folder = await fs.promises.mkdtemp(path.join(work, 'flourish-key-check-'));
  try {
    try { await fs.promises.copyFile(file, path.join(folder, 'chosen.key')); } catch { return { problem: 'notKey' }; }
    const store = ['-keystore', 'chosen.key', '-storepass:env', 'FLOURISH_STORE_PASSWORD'];
    const env = { FLOURISH_STORE_PASSWORD: String(storePassword || ''), FLOURISH_KEY_PASSWORD: String(keyPassword || storePassword || '') };
    if (!env.FLOURISH_STORE_PASSWORD) return { problem: 'password' };
    const list = await run(keytool, ['-list', '-v', ...store], { cwd: folder, env, signal });
    if (signal?.aborted) throw new Error('Operation cancelled.');
    if (list.failed) return { problem: /password/i.test(list.text) ? 'password' : 'notKey' };
    const names = [];
    let name = null;
    for (const line of list.text.split(/\r?\n/)) {
      const alias = /^Alias name: (.*)$/.exec(line);
      if (alias) name = alias[1];
      else if (name !== null && /^Entry type: PrivateKeyEntry/.test(line)) { names.push(name); name = null; }
    }
    if (!names.length) return { problem: 'notKey' };
    const alias = names.length === 1 ? names[0] : names.find(n => n === keyAlias) ?? names.find(n => same(n, String(keyAlias || '').trim()));
    if (alias === undefined) return { problem: 'alias', names };
    const escaped = alias.replace(/["\\]/g, '\\$&').replace(/[^\x20-\x7e]|["\\$]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
    await fs.promises.writeFile(path.join(folder, 'name.txt'), `keytool.all=-alias "${escaped}"\n`);
    const own = await run(keytool, ['-conf', 'name.txt', '-certreq', ...store, '-keypass:env', 'FLOURISH_KEY_PASSWORD'], { cwd: folder, env, signal });
    if (signal?.aborted) throw new Error('Operation cancelled.');
    if (own.failed) return { problem: 'keyPassword' };
    const ownPassword = !/Ignoring user-specified -keypass/i.test(own.text);
    return { keyAlias: alias, storePassword: env.FLOURISH_STORE_PASSWORD, keyPassword: ownPassword ? env.FLOURISH_KEY_PASSWORD : env.FLOURISH_STORE_PASSWORD };
  } finally { await fs.promises.rm(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {}); }
}

const whichKey = (folder, file) => ({ hash: hashOf(file), name: noteOf(folder).keyAlias });
const sameKey = (kept, other) => kept.hash === other.hash && (kept.name === undefined || kept.name === other.name);
function keyStatus(paths) {
  let state = 'none', key = null;
  try { key = existingSigningKey(paths); if (key) state = 'saved'; } catch { state = 'broken'; }
  const seen = key ? [whichKey(paths.keystoreDir, key.storeFile)] : [];
  const earlier = earlierSigningKeys(paths).flatMap(({ id, folder, file }) => {
    const kept = whichKey(folder, file);
    if (!kept.hash || seen.some(other => sameKey(kept, other))) return [];
    seen.push(kept);
    return [{ id, since: savedAt(folder, file) }];
  });
  return { state, since: key ? savedAt(paths.keystoreDir, key.storeFile) : null, earlier };
}
const keyNews = paths => {
  const mark = path.join(paths.keystoreDir, 'new-key');
  return { made: () => fs.promises.writeFile(mark, '').catch(() => {}), due: () => fs.existsSync(mark), told: () => fs.promises.rm(mark, { force: true }).catch(() => {}) };
};
const earlierKeyFile = (paths, id) => earlierSigningKeys(paths).find(entry => entry.id === id)?.file ?? null;

function isCurrentKey(paths, file, key) {
  let now = null;
  try { now = existingSigningKey(paths); } catch { return false; }
  return !!now && hashOf(now.storeFile) === hashOf(file) && ['keyAlias', 'storePassword', 'keyPassword'].every(part => now[part] === key[part]);
}
async function useKey(paths, file, key) {
  if (isCurrentKey(paths, file, key)) return { same: true, kept: false };
  const folder = path.resolve(paths.keystoreDir), parent = path.dirname(folder);
  await fs.promises.mkdir(parent, { recursive: true });
  const staging = await fs.promises.mkdtemp(path.join(parent, '.new-signing-'));
  try {
    await fs.promises.copyFile(file, path.join(staging, path.basename(paths.keystorePath)));
    await fs.promises.writeFile(path.join(staging, 'keystore.json'), JSON.stringify({ storePassword: key.storePassword, keyAlias: key.keyAlias, keyPassword: key.keyPassword, storeFile: paths.keystorePath, savedAt: new Date().toISOString() }), { flag: 'wx', mode: 0o600 });
    const earlier = path.join(parent, 'earlier-key-' + new Date().toISOString().replace(/[:.]/g, '-'));
    const there = fs.existsSync(folder), kept = there && fs.readdirSync(folder).length > 0;
    if (kept) await fs.promises.rename(folder, earlier);
    else if (there) await fs.promises.rmdir(folder);
    try { await fs.promises.rename(staging, folder); }
    catch (error) { if (kept) await fs.promises.rename(earlier, folder); throw error; }
    return { same: false, kept };
  } finally {
    if (path.dirname(staging) !== parent || !path.basename(staging).startsWith('.new-signing-')) throw new Error('Invalid signing cleanup path.');
    await fs.promises.rm(staging, { recursive: true, force: true });
  }
}

async function saveKeyCopy(paths, folder, template, ownPasswordLabel) {
  const key = existingSigningKey(paths);
  if (!key) throw new Error('There is no signing key yet.');
  for (let n = 1; ; n++) {
    const stem = 'Flourish' + (n > 1 ? ` (${n})` : ''), keyFile = stem + '_upload-key.keystore', copy = path.join(folder, keyFile), note = path.join(folder, stem + '_SIGNING_KEY_BACKUP.txt');
    if (fs.existsSync(copy) || fs.existsSync(note)) continue;
    await fs.promises.copyFile(key.storeFile, copy, fs.constants.COPYFILE_EXCL);
    await fs.promises.writeFile(note, signingNote(template, { ...key, keyFile }, ownPasswordLabel), { flag: 'wx' });
    return copy;
  }
}

function withoutKey(text, key) {
  let out = String(text);
  for (const secret of [key?.storeFile, key?.storeFile?.replace(/\\/g, '/'), key?.storePassword, key?.keyPassword]) if (secret) out = out.split(secret).join('•••');
  return out;
}

module.exports = { signingNote, readSigningNote, noteBeside, checkKey, runKeytool, keyStatus, keyNews, earlierKeyFile, isCurrentKey, useKey, saveKeyCopy, withoutKey };
