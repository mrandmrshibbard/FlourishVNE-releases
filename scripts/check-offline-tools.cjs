const path = require('path');
const { verifyPack } = require('../electron/toolchainPacks.cjs');
(async () => {
  const result = await verifyPack(path.resolve(__dirname, '..', 'offline-toolchains', 'desktop'), 'desktop');
  if (!result.ready) throw new Error(`desktop offline distribution is incomplete:\n${result.issues.slice(0, 8).join('\n')}\nStage verified local packs with npm run stage:offline-tools before packaging Flourish.`);
  console.log(`desktop: pinned versions and ${result.manifest.files.length} file hashes verified.`);
})().catch(error => { console.error(error.message); process.exitCode = 1; });
