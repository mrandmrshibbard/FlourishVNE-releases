const fs = require('fs/promises');
const path = require('path');
const RELEASE_DOCUMENTATION_FILES = Object.freeze([
  'index.html',
  'getting-started.html',
  'getting-started.md',
  'feature-workflows.html',
  'feature-workflows.md',
  'scripting-and-plugins.html',
  'scripting-and-plugins.md',
  'point-and-click-puzzles.html',
  'point-and-click-puzzles.md',
  'character-poses-and-expressions.html',
  'character-poses-and-expressions.md',
  'examples/sample.plugin.js',
  'examples/story-bible.plugin.js',
  'examples/project-stats-panel.plugin.js',
  'examples/custom-elements.plugin.js',
  'examples/pointer-feedback.png',
  'examples/particle-library.png',
  'dialogue-and-encounters.html',
  'dialogue-and-encounters.md',
  'examples/dialogue-encounter-play.png',
  'examples/dialogue-effects-editor.png',
  'examples/character-encounter-editor.png',
  'license.html',
  'how-do-i.html',
  'how-do-i.md',
  'guide-index.html',
  'guide-index.md',
  'guide-fast-writing.html',
  'guide-fast-writing.md',
  'guide-script-import.html',
  'guide-script-import.md',
  'guide-script-export.html',
  'guide-script-export.md',
  'guide-find-and-replace.html',
  'guide-find-and-replace.md',
  'guide-word-count.html',
  'guide-word-count.md',
  'guide-notes.html',
  'guide-notes.md',
  'guide-test-play-tools.html',
  'guide-test-play-tools.md',
  'guide-version-history.html',
  'guide-version-history.md',
  'guide-movement-per-pose.html',
  'guide-movement-per-pose.md',
  'guide-smaller-builds.html',
  'guide-smaller-builds.md',
]);

async function verifyPackagedDocs(projectDir, resourcesDir) {
  const docs = path.join(resourcesDir, 'docs');
  const allowed = new Set(RELEASE_DOCUMENTATION_FILES);
  const seen = new Set();
  async function visit(relative = '') {
    for (const entry of await fs.readdir(path.join(docs, relative), { withFileTypes: true })) {
      const name = relative ? relative + '/' + entry.name : entry.name;
      if (entry.isDirectory() && name === 'examples') {
        await visit(name);
      } else if (entry.isFile() && allowed.has(name)) {
        const delivered = await fs.readFile(path.join(docs, name));
        const source = await fs.readFile(path.join(projectDir, 'docs', name));
        if (!delivered.equals(source)) throw new Error('Packaged documentation differs from source: ' + name);
        seen.add(name);
      } else {
        throw new Error('Unexpected packaged documentation: ' + name + '. Only approved public guides and examples may ship.');
      }
    }
  }
  await visit();
  const missing = RELEASE_DOCUMENTATION_FILES.filter(name => !seen.has(name));
  if (missing.length) throw new Error('Packaged documentation is missing: ' + missing.join(', '));
  console.log('[documentation distribution]', seen.size, 'public documentation files verified');
}

module.exports = { RELEASE_DOCUMENTATION_FILES, verifyPackagedDocs };
