const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

function createEditorSpeech({ launch = spawn, platform = process.platform } = {}) {
  let active;
  const pending = new Set();
  const script = fs.readFileSync(path.join(__dirname, 'editorSpeech.ps1'), 'utf8');
  function run(request) {
    if (platform !== 'win32') return Promise.resolve({ ok: false, error: 'unavailable' });
    return new Promise(resolve => {
      let child, timer, done = false, output = '';
      const finish = result => {
        if (done) return;
        done = true; clearTimeout(timer); pending.delete(child);
        if (active === child) active = undefined;
        resolve(result);
      };
      try {
        child = launch(path.join(process.env.SystemRoot || 'C:\\Windows', 'System32/WindowsPowerShell/v1.0/powershell.exe'),
          ['-NoLogo', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', Buffer.from(script, 'utf16le').toString('base64')],
          { windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
        pending.add(child);
        if (request.action === 'speak') active = child;
        child.stdout.setEncoding('utf8');
        child.stdout.on('data', data => { output += data; if (output.length > 131072) { finish({ ok: false }); child.kill(); } });
        child.stderr.resume();
        child.on('error', () => finish({ ok: false }));
        child.stdin.on('error', () => finish({ ok: false }));
        child.on('close', () => { try { finish(JSON.parse(output.replace(/^\uFEFF/, '').trim())); } catch { finish({ ok: false }); } });
        timer = setTimeout(() => { finish({ ok: false }); child.kill(); }, 20000);
        child.stdin.end(JSON.stringify(request));
      } catch { finish({ ok: false }); }
    });
  }
  function stop() { if (active) { active.kill(); active = undefined; } }
  return {
    voices: () => run({ action: 'voices' }),
    speak: request => {
      if (!request || typeof request.text !== 'string' || !request.text.trim() || request.text.length > 300 || typeof request.voice !== 'string' || request.voice.length > 200) return Promise.resolve({ ok: false });
      stop();
      return run({ action: 'speak', text: request.text, voice: request.voice });
    },
    stop,
    dispose: () => { for (const child of pending) child.kill(); pending.clear(); active = undefined; },
  };
}
function registerEditorSpeech(ipcMain, service, resolveWindow) {
  let owner;
  ipcMain.handle('editor-speech-voices', event => resolveWindow(event) ? service.voices() : { ok: false });
  ipcMain.handle('editor-speech-speak', (event, request) => {
    if (!resolveWindow(event)?.isFocused()) return { ok: false };
    owner = event.sender.id;
    return service.speak(request);
  });
  ipcMain.handle('editor-speech-stop', event => {
    if (resolveWindow(event) && owner === event.sender.id) { service.stop(); owner = undefined; }
  });
}
module.exports = { createEditorSpeech, registerEditorSpeech };
