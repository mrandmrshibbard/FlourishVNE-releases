const fs = process.versions.electron ? require('original-fs') : require('fs');
const path = require('path');
function cancelled(signal) { if (signal?.aborted) throw new Error('Operation cancelled.'); }
async function copyTree(source, destination, signal) {
  cancelled(signal);
  const stat = await fs.promises.lstat(source);
  if (stat.isSymbolicLink()) {
    const link = await fs.promises.readlink(source);
    await fs.promises.symlink(link, destination);
  } else if (stat.isDirectory()) {
    await fs.promises.mkdir(destination, { mode: (stat.mode & 0o777) | 0o700 });
    for (const entry of await fs.promises.readdir(source)) await copyTree(path.join(source, entry), path.join(destination, entry), signal);
    if (process.platform !== 'win32') await fs.promises.chmod(destination, stat.mode & 0o777);
  } else if (stat.isFile()) {
    await fs.promises.copyFile(source, destination, fs.constants.COPYFILE_EXCL);
  } else throw new Error('The build contains an unsupported filesystem entry.');
  cancelled(signal);
}
async function removeOnce(target) {
  let stat;
  try { stat = await fs.promises.lstat(target); } catch (error) { if (error.code === 'ENOENT') return; throw error; }
  if (stat.isDirectory() && !stat.isSymbolicLink()) {
    if (process.platform !== 'win32' && (stat.mode & 0o700) !== 0o700) await fs.promises.chmod(target, stat.mode | 0o700);
    for (const entry of await fs.promises.readdir(target)) await removeOnce(path.join(target, entry));
    await fs.promises.rmdir(target);
  } else {
    try { await fs.promises.unlink(target); }
    catch (error) {
      if (process.platform !== 'win32' || error.code !== 'EPERM' || stat.isSymbolicLink()) throw error;
      await fs.promises.chmod(target, 0o666); await fs.promises.unlink(target);
    }
  }
}
async function removeTree(target, { maxRetries = 0, retryDelay = 100 } = {}) {
  for (let attempt = 0; ; attempt++) {
    try { await removeOnce(target); return; }
    catch (error) {
      if (attempt >= maxRetries || !['EBUSY', 'EPERM', 'EACCES', 'ENOTEMPTY', 'EMFILE', 'ENFILE'].includes(error.code)) throw error;
      await new Promise(resolve => setTimeout(resolve, retryDelay * (attempt + 1)));
    }
  }
}
module.exports = { copyTree, removeTree };
