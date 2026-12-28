const fs = require('fs');
const path = require('path');
const { safePath, hashFile, verifyPack } = require('../electron/toolchainPacks.cjs');
const { verifyPackagedDocs } = require('./verify-packaged-docs.cjs');
const { verifyPackagedApp } = require('./verify-packaged-app.cjs');
module.exports = async function verifyPackagedTools(context) {
  const root = context.packager.projectDir;
  const resources = context.packager.getResourcesDir(context.appOutDir);
  await verifyPackagedDocs(root, resources);
  await verifyPackagedApp(root, resources);
  if (fs.existsSync(path.join(resources, 'offline-toolchains', 'android'))) throw new Error('Android build tools must not be packaged; Flourish downloads them on first use.');
  for (const kind of ['desktop']) {
    const source = path.join(root, 'offline-toolchains', kind);
    const destination = path.join(resources, 'offline-toolchains', kind);
    const manifestBytes = await fs.promises.readFile(path.join(source, 'toolchain-manifest.json'));
    const deliveredBytes = await fs.promises.readFile(path.join(destination, 'toolchain-manifest.json'));
    const deliveredManifest = JSON.parse(deliveredBytes);
    const logicalManifest = { ...deliveredManifest }; delete logicalManifest.storage;
    if (JSON.stringify(JSON.parse(manifestBytes)) !== JSON.stringify(logicalManifest)) throw new Error('Packaged ' + kind + ' tool manifest differs from the supplied local pack.');
    const manifest = JSON.parse(manifestBytes);
    for (const file of manifest.files) {
      if (deliveredManifest.storage || path.posix.basename(file.path) !== '.DS_Store') continue;
      const target = safePath(destination, file.path);
      if (fs.existsSync(target)) continue;
      const original = safePath(source, file.path);
      if ((await fs.promises.stat(original)).size !== file.bytes || await hashFile(original) !== file.sha256) throw new Error('Supplied tool metadata is damaged: ' + file.path);
      await fs.promises.mkdir(path.dirname(target), { recursive: true });
      await fs.promises.copyFile(original, target, fs.constants.COPYFILE_EXCL);
    }
    const result = await verifyPack(destination, kind);
    if (!result.ready) throw new Error('Packaged ' + kind + ' tools are incomplete:\n' + result.issues.slice(0, 8).join('\n'));
    console.log('[offline distribution]', kind, result.manifest.files.length, 'delivered file hashes verified');
  }
  if (await hashFile(path.join(resources, 'offlineProcess.cjs')) !== await hashFile(path.join(root, 'electron/offlineProcess.cjs'))) throw new Error('Packaged build safety resource is missing or damaged.');
  await verifyDistributionPaths(context.appOutDir);
};

async function verifyDistributionPaths(root) {
  const seen = new Set();
  async function walk(dir, prefix = '') {
    for (const entry of await fs.promises.readdir(dir, { withFileTypes: true })) {
      const relative = prefix + entry.name, identity = relative.normalize('NFC').toLowerCase();
      if (Buffer.byteLength(relative, 'utf8') > 240) throw new Error('Distribution path is too long: ' + relative);
      if (seen.has(identity)) throw new Error('Duplicate distribution path: ' + relative);
      seen.add(identity);
      if (entry.isDirectory()) await walk(path.join(dir, entry.name), relative + '/');
    }
  }
  await walk(root);
}
module.exports.verifyDistributionPaths = verifyDistributionPaths;
