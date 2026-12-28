import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const base = path.join(root, 'src/vendor/offline');
let count = 0;
for (const directory of [base, path.join(base, 'fonts')]) {
    const manifest = JSON.parse(fs.readFileSync(path.join(directory, 'manifest.json'), 'utf8'));
    for (const resource of manifest.resources) {
        const bytes = fs.readFileSync(path.join(directory, resource.file));
        const hash = crypto.createHash('sha256').update(bytes).digest('hex');
        if (bytes.length !== resource.bytes || hash !== resource.sha256) {
            throw new Error(`Offline resource is corrupt: ${resource.file}. Restore it from the pinned source in its manifest.`);
        }
        count++;
    }
}
const fontsDir = path.join(base, 'fonts');
const fonts = JSON.parse(fs.readFileSync(path.join(fontsDir, 'manifest.json'), 'utf8'));
const css = fs.readFileSync(path.join(fontsDir, 'fonts.css'), 'utf8');
let expectedInline = css;
for (const font of fonts.resources) {
    const localUrl = './' + font.file;
    if (!css.includes(localUrl)) throw new Error(`Editor font CSS is missing ${font.file}`);
    const bytes = fs.readFileSync(path.join(fontsDir, font.file));
    const mime = font.file.endsWith('.ttf') ? 'font/ttf' : 'font/woff2';
    expectedInline = expectedInline.replace(localUrl, `data:${mime};base64,${bytes.toString('base64')}`);
}
if (expectedInline !== fs.readFileSync(path.join(fontsDir, 'fonts.inline.txt'), 'utf8')) {
    throw new Error('Editor and built-game font resources differ. Regenerate fonts.inline.txt from fonts.css and the local font files.');
}
if (/https?:\/\//.test(css) || /url\((?!data:)/.test(expectedInline)) {
    throw new Error('Required font CSS contains a non-local resource.');
}
if (fs.readFileSync(path.join(base, 'THIRD_PARTY_NOTICES.txt'), 'utf8') !==
    fs.readFileSync(path.join(root, 'public/THIRD_PARTY_NOTICES.txt'), 'utf8')) {
    throw new Error('Editor and game dependency notices differ.');
}
console.log(`Verified ${count} pinned offline resources and identical editor/game font data.`);
