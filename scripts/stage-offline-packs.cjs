#!/usr/bin/env node
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const packs = require('../electron/toolchainPacks.cjs');
const root = path.resolve(__dirname, '..');
const args = process.argv.slice(2);
const option = (name, fallback) => { const i = args.indexOf(name); return i < 0 ? fallback : args[i + 1]; };
const output = path.resolve(option('--output', path.join(root, 'offline-toolchains')));
const sources = {
  desktop: path.resolve(option('--desktop-source', path.join(root, 'build-tools'))),
};
async function run(command, args, cwd, env) {
  console.log('[offline-pack]', path.basename(command), args.filter(a => !a.startsWith('--require')).join(' '));
  await new Promise((resolve, reject) => {
    const childEnv = { ...process.env, ...env }; delete childEnv.ELECTRON_RUN_AS_NODE;
    const child = spawn(command, args, { cwd, env: childEnv, windowsHide: true, stdio: 'inherit' });
    child.on('error', reject); child.on('close', code => code === 0 ? resolve() : reject(new Error(`Verification exited with code ${code}`)));
  });
}
async function copy(source, dest) {
  const resolved = fs.realpathSync(source);
  function validate(dir) {
    for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, item.name);
      if (item.isSymbolicLink() && !fs.realpathSync(full).startsWith(resolved + path.sep)) throw new Error('Tool source contains an external link: ' + full);
      if (item.isDirectory()) validate(full);
    }
  }
  if (fs.statSync(source).isDirectory()) validate(source);
  await fs.promises.cp(source, dest, { recursive: true, dereference: true, filter: file => !/\.(lock|lck)$/.test(file) });
}
async function verifyDesktop(payload, work) {
  const sample = path.join(work, 'desktop-probe'); await fs.promises.mkdir(sample);
  const runtime = path.join(payload, 'node_modules', 'electron', 'dist');
  if (!fs.existsSync(path.join(runtime, process.platform === 'win32' ? 'electron.exe' : 'version'))) {
    const archive = path.join(payload, 'cache', 'electron', `electron-v${packs.VERSIONS.desktop.electron}-${process.platform}-${process.arch}.zip`);
    const zip = await require('jszip').loadAsync(fs.readFileSync(archive));
    for (const entry of Object.values(zip.files)) {
      if (entry.dir) continue;
      const dest = packs.safePath(runtime, entry.name);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, await entry.async('nodebuffer'));
      if (process.platform !== 'win32' && entry.unixPermissions) fs.chmodSync(dest, Number(entry.unixPermissions) & 0o777);
    }
  }
  if (fs.readFileSync(path.join(runtime, 'version'), 'utf8').trim() !== packs.VERSIONS.desktop.electron) throw new Error('Electron runtime version does not match.');
  fs.writeFileSync(path.join(sample, 'package.json'), JSON.stringify({ name: 'flourish-offline-probe', version: '1.0.0', description: 'Disposable offline verification', author: 'Flourish', main: 'main.cjs', build: {
    appId: 'com.flourish.offlineprobe', npmRebuild: false, electronVersion: packs.VERSIONS.desktop.electron, electronDist: runtime,
    files: ['main.cjs', 'index.html'], directories: { output: 'dist' },
    win: { target: ['portable', 'nsis'], signAndEditExecutable: false }, mac: { target: 'dir' }, linux: { target: 'dir' },
  } }));
  fs.writeFileSync(path.join(sample, 'main.cjs'), "const {app,BrowserWindow}=require('electron'); const fs=require('fs'); app.setPath('userData',process.env.FLOURISH_SMOKE_PROFILE); app.whenReady().then(async()=>{const w=new BrowserWindow({show:false}); await w.loadFile('index.html'); fs.writeFileSync(process.env.FLOURISH_SMOKE_RESULT,'ok'); app.quit();});");
  fs.writeFileSync(path.join(sample, 'index.html'), '<!doctype html><title>Offline build probe</title>Local build verified');
  const guard = path.join(work, 'deny-network.cjs');
  fs.writeFileSync(guard, "const deny=()=>{throw Error('Offline verification blocked a network request')};for(const m of ['http','https']){const h=require(m);h.get=h.request=deny;}global.fetch=deny;");
  const env = { ELECTRON_BUILDER_CACHE: path.join(payload, 'cache', 'electron-builder'), ELECTRON_CACHE: path.join(payload, 'cache', 'electron'), CI: 'true', CSC_IDENTITY_AUTO_DISCOVERY: 'false', HTTP_PROXY: 'http://127.0.0.1:9', HTTPS_PROXY: 'http://127.0.0.1:9' };
  await run(path.join(payload, process.platform === 'win32' ? 'node.exe' : 'node'), ['--require', guard, path.join(payload, 'node_modules/electron-builder/out/cli/cli.js'), '--publish', 'never', process.platform === 'win32' ? '--win' : process.platform === 'darwin' ? '--mac' : '--linux'], sample, env);
  if (process.platform === 'win32') {
    const artifacts = fs.readdirSync(path.join(sample, 'dist'));
    const portable = artifacts.find(n => n.endsWith('.exe') && !/setup/i.test(n)), installer = artifacts.find(n => /setup.*\.exe$/i.test(n));
    if (!portable || !installer) throw new Error('Both portable and installer artifacts are required.');
    const marker = path.join(work, 'desktop-ran.txt');
    await run(path.join(sample, 'dist', portable), [], work, { FLOURISH_SMOKE_PROFILE: path.join(work, 'profile'), FLOURISH_SMOKE_RESULT: marker });
    const deadline = Date.now() + 45000;
    while (!fs.existsSync(marker) && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 500));
    if (!fs.existsSync(marker)) throw new Error('The offline portable game did not launch.');
  }
}
async function main() {
  fs.mkdirSync(output, { recursive: true });
  for (const kind of ['desktop']) {
    const dest = path.join(output, kind);
    if (fs.existsSync(dest)) {
      if (!(await packs.verifyPack(dest, kind)).ready) throw new Error('Existing pack is damaged; choose a new --output directory: ' + dest);
      console.log('[offline-pack] Keeping verified pack:', dest); continue;
    }
    const work = fs.mkdtempSync(path.join(output, '.stage-')), payload = path.join(work, 'payload'); fs.mkdirSync(payload);
    try {
      console.log('[offline-pack] Copying', kind, 'local resources; signing keys are excluded.');
      const entries = [process.platform === 'win32' ? 'node.exe' : 'node', 'package.json', 'package-lock.json', 'node_modules', 'cache'];
      for (const rel of entries) await copy(path.join(sources[kind], rel), path.join(payload, rel));
      await verifyDesktop(payload, work);
      console.log('[offline-pack] Hashing verified', kind, 'payload');
      await packs.createManifest(payload, kind, packs.targets(kind));
      const checked = await packs.verifyPack(payload, kind);
      if (!checked.ready) throw new Error(checked.issues.join('\n'));
      fs.renameSync(payload, dest); console.log('[offline-pack] Ready:', dest);
    } finally {
      if (path.dirname(work) !== output || !path.basename(work).startsWith('.stage-')) throw new Error('Invalid stage cleanup path');
      fs.rmSync(work, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });
    }
  }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
