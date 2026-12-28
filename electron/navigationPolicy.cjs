const path = require('path');
const { fileURLToPath } = require('url');


function isAppPage(url, appIndexFile) {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== 'file:' || parsed.host) return false;
    const page = path.resolve(fileURLToPath(parsed)), own = path.resolve(appIndexFile);
    return process.platform === 'win32' ? page.toLowerCase() === own.toLowerCase() : page === own;
  } catch { return false; }
}

function isExternalLink(url) {
  try { return ['http:', 'https:', 'mailto:'].includes(new URL(url).protocol); } catch { return false; }
}

module.exports = { isAppPage, isExternalLink };
