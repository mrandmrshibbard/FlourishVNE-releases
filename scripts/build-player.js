#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const usage = 'Usage: npm run build:player -- --input project.flourish [--output new-game-folder]';

async function main() {
    const args = process.argv.slice(2);
    if (args.length === 1 && args[0] === '--help') { console.log(usage); return; }
    const parsed = {};
    for (let i = 0; i < args.length; i += 2) {
        if (!['--input', '--output'].includes(args[i]) || !args[i + 1] || args[i + 1].startsWith('--') || parsed[args[i]]) throw new Error(usage);
        parsed[args[i]] = args[i + 1];
    }
    if (!parsed['--input']) throw new Error(usage);
    const input = path.resolve(parsed['--input']);
    const output = path.resolve(parsed['--output'] || 'dist');
    const exists = value => { try { fs.lstatSync(value); return true; } catch (error) { if (error.code === 'ENOENT') return false; throw error; } };
    if (exists(output)) throw new Error('The output folder already exists. Choose a new folder to preserve its contents.');
    if (!fs.statSync(path.dirname(output)).isDirectory()) throw new Error('Choose an output folder inside an existing directory.');
    const archive = fs.readFileSync(input);
    await import('./check-offline-resources.mjs');
    const staging = fs.mkdtempSync(path.join(path.dirname(output), '.flourish-player-'));
    let server;
    try {
        server = await createServer({ root, configFile: false, cacheDir: path.join(staging, '.cache'), appType: 'custom', optimizeDeps: { noDiscovery: true, entries: [] }, server: { middlewareMode: true, watch: null, hmr: false } });
        const { buildArchivedGame } = await server.ssrLoadModule('/src/utils/archivedGameBundler.ts');
        const files = await buildArchivedGame(archive);
        await server.close(); server = undefined;
        const cache = path.resolve(staging, '.cache');
        if (path.dirname(cache) !== staging) throw new Error('Invalid cache path');
        fs.rmSync(cache, { recursive: true, force: true });
        for (const [relative, content] of files) {
            const target = path.resolve(staging, relative);
            if (!target.startsWith(staging + path.sep)) throw new Error('Invalid generated file path');
            fs.mkdirSync(path.dirname(target), { recursive: true });
            fs.writeFileSync(target, content, { flag: 'wx' });
        }
        if (exists(output)) throw new Error('The output folder was created during this build. Choose another folder.');
        fs.renameSync(staging, output);
        console.log('Game built with the shared local runtime: ' + output);
    } finally {
        if (server) await server.close();
        if (path.dirname(staging) !== path.dirname(output) || !path.basename(staging).startsWith('.flourish-player-')) throw new Error('Invalid staging cleanup path');
        fs.rmSync(staging, { recursive: true, force: true });
    }
}

main().catch(error => { console.error('Build failed: ' + error.message); process.exitCode = 1; });
