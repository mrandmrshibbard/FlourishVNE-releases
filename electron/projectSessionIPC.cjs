const { createProjectSession, projectDelta } = require('./projectSession.cjs');

function installProjectSessions(ipcMain, getWindows, lifecycle = {}) {
  if (!lifecycle.canClose && process.versions.electron) {
    const {app}=require('electron');
    const drafts=require('./studioDraftIPC.cjs').installStudioDrafts(ipcMain,()=>{
      const {main,children}=getWindows();return [main,...children].filter(Boolean);
    },require('node:path').join(app.getPath('userData'),'studio-recovery'));
    lifecycle={...lifecycle,drafts,canClose:()=>drafts.canClose()};
  }
  const coordinator = createProjectSession();
  const recovery=lifecycle.drafts?require('./projectConflictRecovery.cjs').createConflictRecovery(lifecycle.drafts.store,lifecycle.drafts.changed):null;
  if(recovery)lifecycle.drafts.setProjectRecovery(recovery);
  const watched = new WeakSet();
  ipcMain.on('prepare-project-close', (event, options = {}) => {
    try {
      const { main, children } = getWindows();
      if (main?.webContents !== event.sender) throw Error('Close the project from the main editor.');
      if(coordinator.frame()?.conflicts.length){event.returnValue={allowed:false,error:'Choose which version to keep in the edit review before leaving. Recovery copies remain available separately.'};return;}
      if (lifecycle.canClose && !lifecycle.canClose()) { event.returnValue = {allowed:false,error:'Review unapplied studio work before leaving. Apply it, keep a recovery copy, or explicitly discard it.'};return; }
      if (coordinator.frame()?.isDirty && options.discard !== true) { event.returnValue = { allowed: false }; return; }
      for (const child of children) if (child && !child.isDestroyed()) child.destroy();
      event.returnValue = { allowed: true };
    } catch (error) { event.returnValue = { allowed: false, error: error.message }; }
  });
  ipcMain.on('project-session', (event, message) => {
    try {
      const { main, children } = getWindows();
      const windows = [main, ...children].filter(win => win && !win.isDestroyed());
      if (!windows.some(win => win.webContents === event.sender)) throw Error('Unknown editor window');
      if (!watched.has(event.sender)) {
        watched.add(event.sender);
        const senderId = event.sender.id;
        event.sender.once('destroyed', () => coordinator.disconnect(senderId));
      }
      const previous = coordinator.frame();
      if(message.op==='join'&&main?.webContents===event.sender&&previous&&previous.ownerClientId!==message.clientId) {
        if(previous.conflicts.length||recovery&&!recovery.canReplace()||lifecycle.canClose&&!lifecycle.canClose())throw Error('Review pending edits and recovery storage before replacing the project.');
      }
      const senderWindow = windows.find(win => win.webContents === event.sender);
      const author = senderWindow === main ? 'Main editor'
        : typeof senderWindow.projectEditorLabel === 'string' ? senderWindow.projectEditorLabel : 'Detached editor';
      const frame = coordinator.request(event.sender.id, message, main?.webContents === event.sender, author);
      recovery?.observe(frame);
      const { project, ...metadata } = frame;
      const update = previous && previous.sessionId === frame.sessionId
        ? { ...metadata, baseRevision: previous.revision, delta: projectDelta(previous.project, project) } : frame;
      event.returnValue = { frame: message.op !== 'join' && previous && message.revision === previous.revision ? update : frame };
      if (message.op !== 'read') for (const win of windows) {
        if (win.webContents !== event.sender && coordinator.hasMember(win.webContents.id)) win.webContents.send('project-session-update', update);
      }
    } catch (error) { event.returnValue = { error: error.message }; }
  });
  return coordinator;
}
module.exports = { installProjectSessions };
