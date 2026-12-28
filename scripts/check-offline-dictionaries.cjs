const path = require('path');
try {
  const result = require('../electron/offlineDictionaries.cjs').verifyDictionaries(path.join(__dirname, '../electron/resources/dictionaries'));
  console.log(`Verified ${result.files.length} pinned dictionary/license resources.`);
} catch (error) { console.error(error.message); process.exitCode = 1; }
