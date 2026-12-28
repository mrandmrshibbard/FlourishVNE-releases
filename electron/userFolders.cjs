'use strict';
const fs = require('fs');
const path = require('path');

function userFolders(getPath) {
  let base;
  for (const name of ['documents', 'home', 'userData']) { try { base = getPath(name); if (base) break; } catch {  } }
  const root = path.join(base || '.', 'Flourish VNE');
  const folders = {
    root,
    projects: path.join(root, 'Projects'),
    buildsWeb: path.join(root, 'Builds', 'Web'),
    buildsDesktop: path.join(root, 'Builds', 'Desktop'),
    buildsAndroid: path.join(root, 'Builds', 'Android'),
  };
  return {
    ...folders,
    create(failed = () => {}) {
      for (const dir of [folders.projects, folders.buildsWeb, folders.buildsDesktop, folders.buildsAndroid]) {
        try { fs.mkdirSync(dir, { recursive: true }); } catch (error) { failed(error, dir); }
      }
    },
  };
}

module.exports = { userFolders };
