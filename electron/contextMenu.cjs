const { Menu, BrowserWindow } = require('electron');

const DEFAULT_LABELS = { cut: 'Cut', copy: 'Copy', paste: 'Paste', selectAll: 'Select all', addToDictionary: 'Add to dictionary', noSuggestions: 'No spelling suggestions' };
let labels = { ...DEFAULT_LABELS };

function setContextMenuLabels(next) {
  if (!next || typeof next !== 'object') return;
  for (const key of Object.keys(DEFAULT_LABELS)) {
    const v = next[key];
    if (typeof v === 'string' && v.trim() && v.length <= 80) labels[key] = v;
  }
}

function buildContextMenuTemplate(params, webContents) {
  const items = [];
  const flags = params.editFlags || {};
  if (params.isEditable && params.misspelledWord) {
    const suggestions = (params.dictionarySuggestions || []).slice(0, 6);
    if (suggestions.length) for (const word of suggestions) items.push({ label: word, click: () => webContents.replaceMisspelling(word) });
    else items.push({ label: labels.noSuggestions, enabled: false });
    items.push({ type: 'separator' });
    items.push({ label: labels.addToDictionary, click: () => webContents.session.addWordToSpellCheckerDictionary(params.misspelledWord) });
    items.push({ type: 'separator' });
  }
  if (params.isEditable) {
    items.push({ label: labels.cut, role: 'cut', enabled: flags.canCut !== false });
    items.push({ label: labels.copy, role: 'copy', enabled: flags.canCopy !== false });
    items.push({ label: labels.paste, role: 'paste', enabled: flags.canPaste !== false });
    items.push({ type: 'separator' });
    items.push({ label: labels.selectAll, role: 'selectAll', enabled: flags.canSelectAll !== false });
  } else if (params.selectionText && params.selectionText.trim()) {
    items.push({ label: labels.copy, role: 'copy', enabled: flags.canCopy !== false });
  }
  return items;
}

function attachContextMenu(webContents) {
  webContents.on('context-menu', (_event, params) => {
    const template = buildContextMenuTemplate(params, webContents);
    if (!template.length) return;
    Menu.buildFromTemplate(template).popup({ window: BrowserWindow.fromWebContents(webContents) || undefined });
  });
}

module.exports = { attachContextMenu, buildContextMenuTemplate, setContextMenuLabels, DEFAULT_LABELS };
