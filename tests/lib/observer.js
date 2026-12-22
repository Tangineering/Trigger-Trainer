// Runs inside the page: notes, from the page's own frames, when each thing was first shown. The times are taken from
// performance.now() in that frame and not from the engine, so they check the engine's figures independently.
// Events: beep {rep}, shot {rep, i}, cue {rep} (a finished repetition), rest (finger comes onto the frame), alarm {reason},
// res (results open). `lines` holds every text of the drill line; the counters are numbers of frames.
module.exports = function observe() {
  const o = window.__seen = { ev: [], lines: [], freeFrames: 0, freeAlarmFrames: 0, alarmFrames: 0 };
  if (window.__observing) return;
  window.__observing = true;
  let phase = null, rep = 0, done = 0, shots = 0, rest = false, res = false, alarm = false, line = null;
  const frame = () => {
    const s = window.__tdt(), n = performance.now(), o = window.__seen, d = s.drill;
    if (d) {
      const reps = !!TDT.DRILL_DEFS[d.id].reps, count = reps ? d.curShots : d.shots;
      if (d.phase === 'live' && (phase === 'standby' || phase === null)) o.ev.push({ k: 'beep', rep: d.rep, n });
      if (d.repsDone > done) o.ev.push({ k: 'cue', rep: d.repsDone, n });
      if (count < shots || d.rep !== rep) shots = 0;
      for (; shots < count; shots++) o.ev.push({ k: 'shot', rep: reps ? d.rep : 1, i: shots + 1, n });
      rep = d.rep; done = d.repsDone; phase = d.phase;
      if (d.freeOnTrigger) { o.freeFrames++; if (s.alarmActive) o.freeAlarmFrames++; }
    } else { phase = null; rep = done = shots = 0; }
    if (s.alarmActive) o.alarmFrames++;
    if (s.alarmActive && !alarm) o.ev.push({ k: 'alarm', reason: s.alarmReason, n });
    if (s.onRest && !rest) o.ev.push({ k: 'rest', n });
    if (s.drillResOpen && !res) o.ev.push({ k: 'res', n });
    alarm = s.alarmActive; rest = s.onRest; res = s.drillResOpen;
    const l = document.getElementById('drillLine').textContent;
    if (l !== line) { o.lines.push(l); line = l; }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
};
// The notes with small questions: at('cue', { rep: 2 }) is the time of the first such event, last(...) of the last one.
module.exports.query = o => {
  const all = (k, m = {}) => o.ev.filter(e => e.k === k && Object.keys(m).every(x => e[x] === m[x]));
  return Object.assign(o, { all, at: (k, m) => (all(k, m)[0] || { n: NaN }).n, last: (k, m, before = Infinity) => (all(k, m).filter(e => e.n <= before).pop() || { n: NaN }).n });
};
