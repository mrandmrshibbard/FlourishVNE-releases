const path = require('path');

function isProjectFilePath(filePath) {
  if (typeof filePath !== 'string' || !path.isAbsolute(filePath) || !/\.(flourish|zip)$/i.test(filePath)) return false;
  return !filePath.slice(path.parse(filePath).root.length).includes(':');
}

module.exports = { isProjectFilePath };
