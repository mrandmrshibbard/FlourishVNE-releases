const fs = require('fs');
const os = require('os');
const path = require('path');
const { isPlainFolder } = require('./plainFolders.cjs');

const PINNED = {
  jdkVersion: 'jdk-17.0.13+11',
  cmdlineToolsBuild: '11076708',
  platform: 'android-36',
  buildTools: '36.0.0',
  gradleVersion: '8.13',
  agpVersion: '8.13.2',
};
const API_LEVEL = Number(PINNED.platform.replace(/^android-/, ''));
const MIN_API_LEVEL = 24;

const SETUP_ESTIMATE = {
  downloadBytes: 820 * 1024 ** 2,
  diskBytes: 2560 * 1024 ** 2,
};

const REUSABLE_PARTS = [
  { name: 'jdk', version: 'jdkVersion', prefix: 'jdk/', downloadBytes: 185 * 1024 ** 2 },
  { name: 'cmdline-tools', version: 'cmdlineToolsBuild', prefix: 'sdk/cmdline-tools/', downloadBytes: 150 * 1024 ** 2 },
  { name: 'gradle', version: 'gradleVersion', prefix: 'gradle-dist/', downloadBytes: 135 * 1024 ** 2 },
];

function hostOs() {
  if (process.platform === 'win32') return 'windows';
  if (process.platform === 'darwin') return 'mac';
  return 'linux';
}
function hostArch() {
  return process.arch === 'arm64' ? 'aarch64' : 'x64';
}
const isWin = process.platform === 'win32';
const setupSupported = () => process.platform === 'win32' && process.arch === 'x64';

function downloadUrls() {
  const o = hostOs();
  const a = hostArch();
  const ctOs = o === 'windows' ? 'win' : o;
  return {
    jdk: `https://api.adoptium.net/v3/binary/version/${encodeURIComponent(PINNED.jdkVersion)}/${o}/${a}/jdk/hotspot/normal/eclipse?project=jdk`,
    cmdlineTools: `https://dl.google.com/android/repository/commandlinetools-${ctOs}-${PINNED.cmdlineToolsBuild}_latest.zip`,
    gradle: `https://downloads.gradle.org/distributions/gradle-${PINNED.gradleVersion}-bin.zip`,
  };
}

function getAndroidPaths(root) {
  const bat = (n) => (isWin ? `${n}.bat` : n);
  const sdkRoot = path.join(root, 'sdk');
  const cmdlineToolsBin = path.join(sdkRoot, 'cmdline-tools', 'latest', 'bin');
  return {
    root,
    jdkDir: path.join(root, 'jdk'),
    sdkRoot,
    gradleDistDir: path.join(root, 'gradle-dist'),
    gradleBin: path.join(root, 'gradle-dist', `gradle-${PINNED.gradleVersion}`, 'bin', bat('gradle')),
    gradleHome: path.join(root, 'gradle-home'),
    keystoreDir: path.join(root, 'keystore'),
    keystorePath: path.join(root, 'keystore', 'flourish.keystore'),
    cmdlineToolsBin,
    sdkmanager: path.join(cmdlineToolsBin, bat('sdkmanager')),
  };
}

function resolveJavaHome(jdkDir) {
  if (!fs.existsSync(jdkDir)) return null;
  const exe = isWin ? 'java.exe' : 'java';
  if (fs.existsSync(path.join(jdkDir, 'bin', exe))) return jdkDir;
  for (const entry of fs.readdirSync(jdkDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const candidate = path.join(jdkDir, entry.name);
    if (fs.existsSync(path.join(candidate, 'bin', exe))) return candidate;
    const macHome = path.join(candidate, 'Contents', 'Home');
    if (fs.existsSync(path.join(macHome, 'bin', exe))) return macHome;
  }
  return null;
}

function binIn(home, name) {
  const exe = isWin ? `${name}.exe` : name;
  return home ? path.join(home, 'bin', exe) : null;
}

function gradleCommand(p, javaHome, tasks, extra = []) {
  return [binIn(javaHome, 'java'), ['-classpath', path.join(path.dirname(p.gradleBin), '..', 'lib', '*'), 'org.gradle.launcher.GradleMain', ...tasks, '--no-daemon', '--console=plain', ...extra]];
}

const PATH_CHECK_OFF = 'android.overridePathCheck=true\n';

function tempEnv(work) {
  if (isPlainFolder(os.tmpdir())) return {};
  const temp = path.join(work, '.temp');
  fs.mkdirSync(temp, { recursive: true });
  return { TEMP: temp, TMP: temp };
}

function gameBuildCommand(p, javaHome, buildDir, { isAab, key }) {
  const [command, args] = gradleCommand(p, javaHome, [isAab ? 'bundleRelease' : 'assembleRelease', '--offline'],
    ['-Dorg.gradle.java.installations.auto-download=false', `--gradle-user-home=${p.gradleHome}`]);
  const env = {
    ...process.env,
    JAVA_HOME: javaHome,
    ANDROID_SDK_ROOT: p.sdkRoot,
    ANDROID_HOME: p.sdkRoot,
    GRADLE_USER_HOME: p.gradleHome,
    PATH: `${path.join(javaHome, 'bin')}${path.delimiter}${process.env.PATH || ''}`,
    ...tempEnv(buildDir),
    ORG_GRADLE_PROJECT_flourishStoreFile: key.storeFile,
    ORG_GRADLE_PROJECT_flourishStorePassword: key.storePassword,
    ORG_GRADLE_PROJECT_flourishKeyAlias: key.keyAlias,
    ORG_GRADLE_PROJECT_flourishKeyPassword: key.keyPassword,
  };
  return { command, args, options: { cwd: buildDir, env } };
}

function writeProbeProject(dir) {
  fs.mkdirSync(path.join(dir, 'app', 'src', 'main'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'settings.gradle'), "pluginManagement { repositories { google(); mavenCentral(); gradlePluginPortal() } }\ndependencyResolutionManagement { repositories { google(); mavenCentral() } }\nrootProject.name='OfflineProbe'\ninclude ':app'\n");
  fs.writeFileSync(path.join(dir, 'build.gradle'), `plugins { id 'com.android.application' version '${PINNED.agpVersion}' apply false }\n`);
  fs.writeFileSync(path.join(dir, 'gradle.properties'), `org.gradle.jvmargs=-Xmx1536m\norg.gradle.daemon=false\n${PATH_CHECK_OFF}`);
  fs.writeFileSync(path.join(dir, 'app', 'build.gradle'), `plugins { id 'com.android.application' }\nandroid { namespace 'com.flourish.offlineprobe'; compileSdk ${API_LEVEL}; buildToolsVersion '${PINNED.buildTools}'; defaultConfig { applicationId 'com.flourish.offlineprobe'; minSdk ${MIN_API_LEVEL}; targetSdk ${API_LEVEL}; versionCode 1; versionName '1.0' }; buildTypes { release { minifyEnabled false } } }\n`);
  fs.writeFileSync(path.join(dir, 'app', 'src', 'main', 'AndroidManifest.xml'), '<manifest xmlns:android="http://schemas.android.com/apk/res/android"><application android:label="OfflineProbe"><activity android:name=".Probe" android:exported="false" /></application></manifest>');
  fs.mkdirSync(path.join(dir, 'app', 'src', 'main', 'java', 'com', 'flourish', 'offlineprobe'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'app', 'src', 'main', 'java', 'com', 'flourish', 'offlineprobe', 'Probe.java'), 'package com.flourish.offlineprobe;\n\npublic class Probe extends android.app.Activity {\n    @Override protected void onCreate(android.os.Bundle state) { super.onCreate(state); setContentView(new android.webkit.WebView(this)); }\n}\n');
}
const PROBE_OUTPUTS = ['app/build/outputs/apk/release/app-release-unsigned.apk', 'app/build/outputs/bundle/release/app-release.aab'];

async function extractArchive(archive, dest, run) {
  fs.mkdirSync(dest, { recursive: true });
  if (isWin) return run(path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'tar.exe'), ['-xf', archive, '-C', dest], {});
  if (archive.endsWith('.zip') && process.platform === 'linux') return run('unzip', ['-q', '-o', archive, '-d', dest], {});
  return run('tar', ['-xf', archive, '-C', dest], {});
}

function moveDir(src, to) {
  fs.mkdirSync(path.dirname(to), { recursive: true });
  if (fs.existsSync(to)) fs.rmSync(to, { recursive: true, force: true });
  fs.renameSync(src, to);
}
function moveSingleChild(from, to) {
  const entries = fs.readdirSync(from, { withFileTypes: true });
  moveDir(entries.length === 1 && entries[0].isDirectory() ? path.join(from, entries[0].name) : from, to);
}

function stopIfCancelled(signal) { if (signal?.aborted) throw new Error('Operation cancelled.'); }

async function setupToolchain(root, work, { download, run, signal, onProgress = () => {} }) {
  const p = getAndroidPaths(root);
  const urls = downloadUrls();
  fs.mkdirSync(root, { recursive: true });
  fs.mkdirSync(work, { recursive: true });
  const fetchAndUnpack = async (url, name, place) => {
    const archive = path.join(work, name), unpacked = path.join(work, name + '-unpacked');
    await download(url, archive, (done, total) => onProgress({ phase: 'download', done, total: total || 0 }));
    stopIfCancelled(signal);
    onProgress({ phase: 'unpack', done: 0, total: 0 });
    fs.rmSync(unpacked, { recursive: true, force: true });
    await extractArchive(archive, unpacked, run);
    place(unpacked);
    fs.rmSync(unpacked, { recursive: true, force: true });
    fs.rmSync(archive, { force: true });
  };

  if (!resolveJavaHome(p.jdkDir)) {
    await fetchAndUnpack(urls.jdk, isWin ? 'jdk.zip' : 'jdk.tar.gz', from => moveSingleChild(from, p.jdkDir));
    if (!resolveJavaHome(p.jdkDir)) throw new Error('The Java runtime download did not contain Java.');
  }
  const javaHome = resolveJavaHome(p.jdkDir);
  stopIfCancelled(signal);

  if (!fs.existsSync(p.sdkmanager)) {
    await fetchAndUnpack(urls.cmdlineTools, 'cmdline-tools.zip', from => {
      const inner = path.join(from, 'cmdline-tools');
      moveDir(fs.existsSync(inner) ? inner : from, path.join(p.sdkRoot, 'cmdline-tools', 'latest'));
    });
    if (!fs.existsSync(p.sdkmanager)) throw new Error('The Android command-line tools download did not contain sdkmanager.');
  }
  stopIfCancelled(signal);

  if (!fs.existsSync(p.gradleBin)) {
    await fetchAndUnpack(urls.gradle, 'gradle.zip', from => moveSingleChild(from, path.join(p.gradleDistDir, `gradle-${PINNED.gradleVersion}`)));
    if (!fs.existsSync(p.gradleBin)) throw new Error('The Gradle download did not contain the Gradle launcher.');
  }
  stopIfCancelled(signal);

  const env = {
    ...process.env,
    JAVA_HOME: javaHome,
    ANDROID_SDK_ROOT: p.sdkRoot,
    ANDROID_HOME: p.sdkRoot,
    GRADLE_USER_HOME: p.gradleHome,
    PATH: `${path.join(javaHome, 'bin')}${path.delimiter}${process.env.PATH || ''}`,
    ...tempEnv(work),
  };

  if (!fs.existsSync(path.join(p.sdkRoot, 'platforms', PINNED.platform, 'android.jar')) || !fs.existsSync(path.join(p.sdkRoot, 'build-tools', PINNED.buildTools))) {
    onProgress({ phase: 'install', done: 0, total: 100 });
    await run(p.sdkmanager, [`--sdk_root=${p.sdkRoot}`, '--licenses'], { env }, () => {}, 'y\n'.repeat(50));
    stopIfCancelled(signal);
    await run(p.sdkmanager, [`--sdk_root=${p.sdkRoot}`, 'platform-tools', `platforms;${PINNED.platform}`, `build-tools;${PINNED.buildTools}`], { env }, line => {
      const m = /(\d+)%/.exec(line);
      if (m) onProgress({ phase: 'install', done: Math.min(100, Number(m[1])), total: 100 });
    }, 'y\n'.repeat(50));
  }
  stopIfCancelled(signal);

  onProgress({ phase: 'prepare', done: 0, total: 0 });
  const probe = path.join(work, 'probe');
  for (const extra of [[], ['--offline']]) {
    fs.rmSync(probe, { recursive: true, force: true });
    writeProbeProject(probe);
    const [command, args] = gradleCommand(p, javaHome, ['assembleRelease', 'bundleRelease'], [`--gradle-user-home=${p.gradleHome}`, ...extra]);
    await run(command, args, { cwd: probe, env }, () => {});
    stopIfCancelled(signal);
    for (const rel of PROBE_OUTPUTS) if (!fs.existsSync(path.join(probe, rel))) throw new Error('The Android tools could not build a test game: missing ' + rel);
  }
  fs.rmSync(probe, { recursive: true, force: true });
}

module.exports = {
  PINNED,
  API_LEVEL,
  MIN_API_LEVEL,
  SETUP_ESTIMATE,
  REUSABLE_PARTS,
  setupSupported,
  getAndroidPaths,
  resolveJavaHome,
  binIn,
  gradleCommand,
  gameBuildCommand,
  PATH_CHECK_OFF,
  writeProbeProject,
  PROBE_OUTPUTS,
  extractArchive,
  setupToolchain,
  downloadUrls,
};
