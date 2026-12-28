const { createCloseWatch } = require('./closing.cjs');

function createMenuCommands({ main, saving = () => null, idle = 1_500 }) {
  let otherwise = null;
  const watch = createCloseWatch({
    alive: () => main().webContents.executeJavaScript('1', true),
    saving,
    idle,
    close: () => { const win = main(); if (win && !win.isDestroyed() && otherwise) otherwise(win); },
  });
  const ask = (command, fallback) => {
    const win = main();
    if (!win || win.isDestroyed()) return;
    otherwise = fallback;
    try { win.webContents.send('menu-command', command); } catch { fallback(win); return; }
    watch.start();
  };
  const reloadOf = ignoreCache => win => (ignoreCache ? win.webContents.reloadIgnoringCache() : win.reload());
  return {
    newProject: () => ask('new-project', reloadOf(false)),
    reload: (win, ignoreCache = false) => {
      const mainWin = main();
      const target = win && !win.isDestroyed() ? win : mainWin;
      if (!target || target.isDestroyed()) return;
      if (target !== mainWin) { reloadOf(ignoreCache)(target); return; }
      ask(ignoreCache ? 'force-reload' : 'reload', reloadOf(ignoreCache));
    },
  };
}

module.exports = { createMenuCommands };
