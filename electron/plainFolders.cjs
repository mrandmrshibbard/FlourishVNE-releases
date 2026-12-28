'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');
const { copyTree, removeTree } = require('./physicalFiles.cjs');

const plainText = text => /^[\x20-\x7e]*$/.test(text);
function realName(folder) {
  for (let at = path.resolve(folder), rest = ''; ; rest = path.join(path.basename(at), rest), at = path.dirname(at)) {
    try { return path.join(fs.realpathSync.native(at), rest); } catch { if (path.dirname(at) === at) return path.resolve(folder); }
  }
}
const isPlainFolder = folder => plainText(folder) && plainText(realName(folder));

function forOwnerOnly(folder) {
  if (process.platform !== 'win32') return;
  spawnSync(path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'icacls.exe'),
    [folder, '/inheritance:r', '/grant:r', '*S-1-3-4:(OI)(CI)F', '*S-1-5-18:(OI)(CI)F', '*S-1-5-32-544:(OI)(CI)F'], { windowsHide: true, timeout: 15000 });
}
function usable(folder) {
  try {
    if (!fs.existsSync(folder)) { fs.mkdirSync(folder, { recursive: true }); forOwnerOnly(folder); }
    const trial = path.join(folder, '.trial-' + crypto.randomBytes(4).toString('hex'));
    fs.writeFileSync(trial, ''); fs.rmSync(trial);
    return true;
  } catch { return false; }
}

function androidFolders({ store, temp, owner, programData = process.env.ProgramData }) {
  const storeIsPlain = isPlainFolder(store), tempIsPlain = isPlainFolder(temp);
  if (storeIsPlain && tempIsPlain) return { store, temp };
  if (!programData || !path.isAbsolute(programData)) return { store, temp };
  const own = path.join(programData, 'Flourish', crypto.createHash('sha256').update(String(owner).toLowerCase()).digest('hex').slice(0, 8));
  if (!isPlainFolder(own) || !usable(own)) return { store, temp };
  const places = { store: storeIsPlain ? store : path.join(own, 'tools'), temp: tempIsPlain ? temp : path.join(own, 'builds') };
  return usable(places.store) && usable(places.temp) ? places : { store, temp };
}

let moving = null;
function bringAndroidTools(from, to) {
  if (path.resolve(from) === path.resolve(to)) return Promise.resolve();
  return moving ??= moveAndroidTools(from, to).catch(() => {}).finally(() => { moving = null; });
}
async function moveAndroidTools(from, to) {
  const pointer = 'active-android.json';
  const names = (await fs.promises.readdir(from).catch(() => [])).filter(name => name === '.android-setup' || /^android-[a-f0-9]{16}-[a-f0-9]{8}$/.test(name));
  for (const name of names) {
    const source = path.join(from, name), dest = path.join(to, name);
    if (fs.existsSync(dest)) continue;
    try { await fs.promises.rename(source, dest); }
    catch (error) {
      if (error.code !== 'EXDEV') throw error;
      const part = dest + '.part';
      await removeTree(part);
      await copyTree(source, part);
      await fs.promises.rename(part, dest);
      await removeTree(source, { maxRetries: 3 });
    }
  }
  if (!fs.existsSync(path.join(from, pointer))) return;
  if (!fs.existsSync(path.join(to, pointer))) await fs.promises.copyFile(path.join(from, pointer), path.join(to, pointer));
  await fs.promises.rm(path.join(from, pointer), { force: true });
}

module.exports = { androidFolders, isPlainFolder, bringAndroidTools };
