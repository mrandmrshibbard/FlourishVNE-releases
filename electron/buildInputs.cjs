
const fs = require('fs');
const path = require('path');
const { PINNED, API_LEVEL, MIN_API_LEVEL, PATH_CHECK_OFF } = require('./androidToolchain.cjs');

const refused = what => new Error(`This build asked for something Flourish's game builder doesn't make (${what}), so it was stopped for safety.`);
const plainObject = value => !!value && typeof value === 'object' && !Array.isArray(value);
const onlyKeys = (value, keys, where) => {
  if (!plainObject(value)) throw refused(where);
  for (const key of Object.keys(value)) if (!keys.includes(key)) throw refused(`${where}.${key}`);
};
const asText = content => typeof content === 'string' ? content : Buffer.from(content?.type === 'Buffer' ? content.data : content).toString('utf8');
const plainText = value => typeof value === 'string' && !/[\x00-\x1f\x7f]/.test(value);

const DESKTOP_FILE = /^(index\.html|main\.js|preload\.js|package\.json|icon\.png|THIRD_PARTY_NOTICES\.txt)$|^assets\//;
const PACKAGE_KEYS = ['name', 'productName', 'version', 'description', 'main', 'scripts', 'author', 'license', 'devDependencies', 'build'];
const BUILD_KEYS = ['appId', 'productName', 'electronVersion', 'npmRebuild', 'directories', 'files', 'extraFiles', 'win', 'mac', 'linux', 'nsis', 'asarUnpack', 'electronLanguages'];
const ELECTRON_LANGUAGE = /^[a-z]{2,3}(-[A-Za-z0-9]{2,4})?$/;
const ASAR_UNPACK = JSON.stringify(['steam/**']);
const EXTRA_FILES = JSON.stringify([{ from: 'THIRD_PARTY_NOTICES.txt', to: 'THIRD_PARTY_NOTICES.txt' }]);
const BUILD_FILES = ['main.js', 'preload.js', 'index.html', 'assets/**/*', 'icon.png', 'steam/**/*'];
const NSIS_FLAGS = ['oneClick', 'allowToChangeInstallationDirectory', 'createDesktopShortcut', 'createStartMenuShortcut'];

function checkDesktopGameFiles(gameFiles) {
  if (!plainObject(gameFiles) || gameFiles['package.json'] == null) throw refused('no package.json');
  for (const name of Object.keys(gameFiles)) if (!DESKTOP_FILE.test(name)) throw refused(name);
  let pkg;
  try { pkg = JSON.parse(asText(gameFiles['package.json'])); } catch { throw refused('unreadable package.json'); }
  onlyKeys(pkg, PACKAGE_KEYS, 'package');
  if (pkg.main !== 'main.js') throw refused('main');
  for (const key of ['name', 'productName', 'version', 'description', 'author', 'license']) if (pkg[key] !== undefined && !plainText(pkg[key])) throw refused(key);
  for (const key of ['scripts', 'devDependencies']) {
    if (pkg[key] === undefined) continue;
    if (!plainObject(pkg[key]) || Object.values(pkg[key]).some(value => !plainText(value))) throw refused(key);
  }
  const build = pkg.build;
  onlyKeys(build, BUILD_KEYS, 'build');
  if (build.npmRebuild !== false) throw refused('build.npmRebuild');
  for (const key of ['appId', 'productName', 'electronVersion']) if (build[key] !== undefined && !plainText(build[key])) throw refused(`build.${key}`);
  onlyKeys(build.directories, ['output'], 'build.directories');
  if (build.directories.output !== 'dist') throw refused('build.directories.output');
  if (!Array.isArray(build.files) || build.files.some(file => !BUILD_FILES.includes(file))) throw refused('build.files');
  if (build.extraFiles !== undefined && JSON.stringify(build.extraFiles) !== EXTRA_FILES) throw refused('build.extraFiles');
  if (build.asarUnpack !== undefined && JSON.stringify(build.asarUnpack) !== ASAR_UNPACK) throw refused('build.asarUnpack');
  if (build.electronLanguages !== undefined && (!Array.isArray(build.electronLanguages) || !build.electronLanguages.includes('en-US') || build.electronLanguages.length > 80
      || build.electronLanguages.some(code => typeof code !== 'string' || !ELECTRON_LANGUAGE.test(code)))) throw refused('build.electronLanguages');
  for (const platform of ['win', 'mac', 'linux']) {
    if (build[platform] === undefined) continue;
    onlyKeys(build[platform], ['target', 'icon'], `build.${platform}`);
    if (build[platform].icon !== undefined && build[platform].icon !== 'icon.png') throw refused(`build.${platform}.icon`);
    const targets = platform === 'win' ? ['nsis', 'portable', 'dir'] : ['dir'];
    if (!targets.includes(build[platform].target)) throw refused(`build.${platform}.target`);
  }
  if (build.nsis !== undefined) {
    onlyKeys(build.nsis, [...NSIS_FLAGS, 'shortcutName'], 'build.nsis');
    for (const flag of NSIS_FLAGS) if (build.nsis[flag] !== undefined && typeof build.nsis[flag] !== 'boolean') throw refused(`build.nsis.${flag}`);
    if (build.nsis.shortcutName !== undefined && !plainText(build.nsis.shortcutName)) throw refused('build.nsis.shortcutName');
  }
  return pkg;
}

const installerText = value => String(value).replace(/"([^"]*)"/g, '“$1”').replace(/"/g, '”').replace(/`/g, "'");
const shortcutText = value => installerText(value).replace(/[\\/:*?<>|]/g, '').replace(/\s+/g, ' ').replace(/[. ]+$/, '').trim() || 'Game';

function windowsInstallerNames(pkg) {
  if (typeof pkg.productName === 'string') pkg.productName = installerText(pkg.productName);
  if (typeof pkg.build?.productName === 'string') pkg.build.productName = installerText(pkg.build.productName);
  if (typeof pkg.build?.nsis?.shortcutName === 'string') pkg.build.nsis.shortcutName = shortcutText(pkg.build.nsis.shortcutName);
  return pkg;
}

const WWW = 'app/src/main/assets/www/';
const ANDROID_FILE = /^app\/src\/main\/(AndroidManifest\.xml|res\/values\/strings\.xml|res\/mipmap-[a-z]+\/ic_launcher\.png|java\/com\/flourish\/player\/MainActivity\.java)$/;

function checkAndroidGameFiles(androidFiles) {
  if (!plainObject(androidFiles)) throw refused('no game files');
  for (const name of Object.keys(androidFiles)) if (!name.startsWith(WWW) && !ANDROID_FILE.test(name)) throw refused(name);
}

const AGP_VERSION = PINNED.agpVersion;
const WRAPPER_NAMESPACE = 'com.flourish.player';
const groovyText = value => String(value).replace(/[\x00-\x1f\x7f]/g, '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");

function androidGradleFiles(options = {}) {
  const packageName = String(options.packageName || '');
  if (!/^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z][a-zA-Z0-9_]*)+$/.test(packageName)) throw new Error('The Android package name isn’t valid. Use letters, numbers and dots, like com.studio.mygame.');
  const versionCode = Math.min(2100000000, Math.max(1, Math.floor(Number(options.versionCode) || 1)));
  const versionName = groovyText(options.versionName || '1.0.0') || '1.0.0';
  const orientation = options.orientation === 'portrait' ? 'portrait' : options.orientation === 'auto' ? 'fullSensor' : 'landscape';
  return {
    'settings.gradle': `pluginManagement {
  repositories { google(); mavenCentral(); gradlePluginPortal() }
}
dependencyResolutionManagement {
  repositories { google(); mavenCentral() }
}
rootProject.name = "app"
include ":app"
`,
    'build.gradle': `plugins {
  id 'com.android.application' version '${AGP_VERSION}' apply false
}
`,
    'gradle.properties': `org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8
org.gradle.caching=true
org.gradle.parallel=true
org.gradle.internal.repository.max.retries=4
org.gradle.internal.repository.initial.backoff=1000
systemProp.org.gradle.internal.http.connectionTimeout=60000
systemProp.org.gradle.internal.http.socketTimeout=60000
${PATH_CHECK_OFF}`,
    'app/build.gradle': `plugins { id 'com.android.application' }

android {
  namespace '${WRAPPER_NAMESPACE}'
  compileSdk ${API_LEVEL}
  buildToolsVersion '${PINNED.buildTools}'

  defaultConfig {
    applicationId '${packageName}'
    minSdk ${MIN_API_LEVEL}
    targetSdk ${API_LEVEL}
    versionCode ${versionCode}
    versionName '${versionName}'
  }

  signingConfigs {
    release {
      if (project.hasProperty('flourishStoreFile')) {
        storeFile file(project.property('flourishStoreFile'))
        storePassword project.property('flourishStorePassword')
        keyAlias project.property('flourishKeyAlias')
        keyPassword project.property('flourishKeyPassword')
      }
    }
  }

  buildTypes {
    release {
      minifyEnabled false
      signingConfig signingConfigs.release
    }
  }

  // The game runs entirely from assets/www; AAPT must not compress media.
  androidResources {
    noCompress 'mp3', 'mp4', 'ogg', 'webm', 'png', 'jpg', 'jpeg', 'webp', 'wav', 'm4a'
  }
}

// keep the per-orientation value available to the manifest placeholder
android.defaultConfig.manifestPlaceholders = [ screenOrientation: '${orientation}' ]
`,
  };
}

function resolveStoredFiles(storedFiles, { allowedName, storeDir, sentNames = [] }) {
  if (storedFiles == null) return [];
  if (!Array.isArray(storedFiles)) throw refused('stored media list');
  const seen = new Set(sentNames);
  return storedFiles.map(entry => {
    const { name, store, rel, label } = entry || {};
    if (typeof name !== 'string' || !allowedName(name) || seen.has(name)) throw refused(String(name));
    seen.add(name);
    const base = storeDir(store);
    const source = path.normalize(path.join(base, String(rel || '')));
    if (!String(rel || '').startsWith('assets/') || !source.startsWith(base + path.sep)) throw refused(String(rel));
    let size = 0;
    try { size = fs.statSync(source).size; } catch {  }
    if (!size) throw new Error(`Couldn’t package “${plainText(label) ? label : name}”: its file is missing from this project’s media. Re-import it in the editor, then build again.`);
    return { name, source };
  });
}

module.exports = { checkDesktopGameFiles, windowsInstallerNames, checkAndroidGameFiles, androidGradleFiles, resolveStoredFiles, DESKTOP_FILE, ANDROID_FILE, WWW };
