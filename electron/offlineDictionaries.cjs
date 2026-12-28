const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const digest = bytes => crypto.createHash('sha256').update(bytes).digest('hex');

function verifyDictionaries(root) {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'), 'utf8'));
  if (manifest.electron !== '28.3.3' || !Array.isArray(manifest.files) || !manifest.files.length) throw new Error('Spelling dictionary manifest is incomplete.');
  const names = new Set();
  for (const file of manifest.files) {
    if (!/^[A-Za-z0-9_.-]+$/.test(file.name) || file.name === '..' || file.name === '.' || names.has(file.name.toLowerCase())) throw new Error('Invalid dictionary path.');
    names.add(file.name.toLowerCase());
    const full = path.join(root, file.name);
    if (fs.lstatSync(full).isSymbolicLink()) throw new Error('Unexpected dictionary link.');
    const bytes = fs.readFileSync(full);
    if (bytes.length !== file.bytes || digest(bytes) !== file.sha256) throw new Error('Missing or damaged spelling resource: ' + file.name);
  }
  if (!manifest.files.some(f => f.name === 'en-US-10-1.bdic')) throw new Error('The English spelling dictionary is missing.');
  return manifest;
}

function prepareDictionaries(root, sessionData) {
  const manifest = verifyDictionaries(root);
  const dest = path.join(sessionData, 'Dictionaries');
  fs.mkdirSync(dest, { recursive: true });
  for (const file of manifest.files.filter(f => f.name.endsWith('.bdic'))) {
    const target = path.join(dest, file.name);
    if (fs.existsSync(target) && digest(fs.readFileSync(target)) === file.sha256) continue;
    const pending = path.join(dest, '.dictionary-' + crypto.randomBytes(8).toString('hex'));
    let backup;
    try {
      fs.copyFileSync(path.join(root, file.name), pending, fs.constants.COPYFILE_EXCL);
      if (digest(fs.readFileSync(pending)) !== file.sha256) throw new Error('Could not verify copied dictionary: ' + file.name);
      if (fs.existsSync(target)) {
        backup = target + '.previous-' + crypto.randomBytes(8).toString('hex');
        fs.renameSync(target, backup);
      }
      fs.renameSync(pending, target);
    } catch (error) {
      if (backup && fs.existsSync(backup) && !fs.existsSync(target)) fs.renameSync(backup, target);
      throw error;
    } finally { fs.rmSync(pending, { force: true }); }
  }
  return manifest.files.filter(f => f.name.endsWith('.bdic')).length;
}
module.exports = { prepareDictionaries, verifyDictionaries };
