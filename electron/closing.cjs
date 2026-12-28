
function createCloseWatch({ alive, saving, close, idle = 10_000, pause = 2_000, answerWithin = 3_000, stalledSave = 30_000 }) {
  let watch = null;
  const stop = () => { if (watch) clearTimeout(watch.timer); watch = null; };
  const start = () => {
    stop();
    const mine = watch = { timer: null };
    let missed = 0;
    const later = ms => { mine.timer = setTimeout(check, ms); };
    const end = why => { stop(); close(why); };
    const check = async () => {
      if (watch !== mine) return;
      const quiet = saving();
      if (quiet !== null) return quiet < stalledSave ? later(pause) : end('Save appears stalled');
      let timer;
      const answered = await Promise.race([
        Promise.resolve().then(alive).then(() => true, () => false),
        new Promise(resolve => { timer = setTimeout(() => resolve(false), answerWithin); }),
      ]);
      clearTimeout(timer);
      if (watch !== mine) return;
      if (answered) return stop();
      if (++missed < 2) return later(pause);
      end('Renderer unresponsive during close (2 failed pings)');
    };
    later(idle);
  };
  return { start, stop };
}

function createUpdateInstall({ projectOpen, askToLeave, install }) {
  let waiting = null;
  const settle = status => { const resolve = waiting; waiting = null; resolve?.({ status }); };
  return {
    request() {
      if (!projectOpen()) { install(); return Promise.resolve({ status: 'installing' }); }
      settle('postponed');
      const answer = new Promise(resolve => { waiting = resolve; });
      askToLeave();
      return answer;
    },
    downloaded() {
      if (projectOpen()) return { status: 'postponed' };
      install();
      return { status: 'installing' };
    },
    leave() {
      if (!waiting) return false;
      settle('installing');
      install();
      return true;
    },
    stay() { settle('postponed'); },
  };
}

module.exports = { createCloseWatch, createUpdateInstall };
