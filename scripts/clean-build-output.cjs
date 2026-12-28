const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const CLEANABLE = new Set(['dist', 'dist-standalone']);

for (const name of process.argv.slice(2)) {
    if (!CLEANABLE.has(name)) throw new Error(`clean-build-output only clears ${[...CLEANABLE].join(' and ')}, not "${name}".`);
    const dir = path.join(root, name);
    if (!fs.existsSync(dir)) continue;
    fs.rmSync(dir, { recursive: true, force: true });
    if (fs.existsSync(dir)) {
        throw new Error(`Could not clear ${name}/. Close anything using files in it (a running Flourish window, a preview) and build again.`);
    }
    console.log(`[clean] cleared ${name}/`);
}
