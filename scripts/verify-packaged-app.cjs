const fs = require('fs');
const path = require('path');

const BUILD_OUTPUTS = ['index.html', 'assets'];
const PUBLIC_AT_RUNTIME = ['Flourish.png'];

function packagedEntries(resourcesDir) {
    const archive = path.join(resourcesDir, 'app.asar');
    if (fs.existsSync(archive)) {
        const { listPackage } = require('@electron/asar');
        return listPackage(archive).map(name => name.replace(/\\/g, '/').replace(/^\/+/, ''));
    }
    const folder = path.join(resourcesDir, 'app');
    if (!fs.existsSync(folder)) throw new Error('Packaged app not found: no app.asar or app folder in ' + resourcesDir);
    return fs.readdirSync(folder, { recursive: true }).map(name => String(name).replace(/\\/g, '/'));
}

function unexpectedPackagedFiles(entries, publicNames) {
    const allowedDist = new Set([...BUILD_OUTPUTS, ...publicNames]);
    const allowedPublic = new Set(PUBLIC_AT_RUNTIME);
    const found = new Set();
    for (const entry of entries) {
        const [top, name] = entry.split('/');
        if (!name) continue;
        if (top === 'dist' && !allowedDist.has(name)) found.add('dist/' + name);
        if (top === 'public' && !allowedPublic.has(name)) found.add('public/' + name);
    }
    return [...found].sort();
}

async function verifyPackagedApp(projectDir, resourcesDir) {
    const publicNames = fs.readdirSync(path.join(projectDir, 'public'));
    const unexpected = unexpectedPackagedFiles(packagedEntries(resourcesDir), publicNames);
    if (unexpected.length) {
        throw new Error('Unexpected files in the packaged app: ' + unexpected.join(', ')
            + '. dist/ may only hold the build output and copies of public/, and only the icon ships from public/.'
            + ' Delete the leftovers, run the build again (it clears dist/ first) and package again.');
    }
    console.log('[app distribution] packaged app contents verified');
}

module.exports = { BUILD_OUTPUTS, PUBLIC_AT_RUNTIME, unexpectedPackagedFiles, verifyPackagedApp };
