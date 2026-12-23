// Drill results (#drillResOv): one verdict, one tip, a mark for each shot or rep. js/verdict.js decides what they say.
(TT => {
'use strict';
const { $, onTap, now, go, icon, dirIcon, escHtml, runResult, beginDrillRun, train, openDetails, openPicker } = TT;

/** The verdict, the value beside it and the tip. An alarm stands on red. */
function drawVerdict(el, { verdict, second, tip, alarm = '', soft = '' }) {
  const big = (text, cls, red) => (text ? `<b class="${cls}${red ? ' al' : ''}">${red ? icon('alert', cls === 'v' ? 34 : 22) : ''}${escHtml(text)}</b> ` : '');
  el.innerHTML = big(verdict, 'v', alarm === 'verdict') + big(second, 'v2', alarm === 'second') + `<p>${escHtml(tip)}</p>` + (soft ? `<p class="soft">${escHtml(soft)}</p>` : '');
}
const MARK = { alarm: () => icon('alert', 24), miss: m => (m.dir ? dirIcon(m.dir, 24) : icon('cross', 22)), ok: () => icon('check', 22), none: () => '' };
let res = null;
function showDrillResult(r) {
  const v = TT.engine.view();
  res = runResult(r, { shots: v.shots, runs: v.drillRuns, alarms: TT.alarms });
  $('drillResTitle').textContent = res.title;
  drawVerdict($('drillResVerdict'), { ...res, alarm: res.alarm ? 'verdict' : '' });
  $('drillResMarks').className = r.reps || r.pairSplits ? 'parts' : 'shots';
  $('drillResMarks').innerHTML = res.marks.map(m => `<div class="mark ${m.state}" role="img" aria-label="${escHtml(m.says)}"><b>${escHtml(m.label)}${MARK[m.state](m)}</b>${m.lines.map(l => `<span>${escHtml(l)}</span>`).join('')}</div>`).join('');
  go('results'); $('drillResOv').scrollTop = 0;
}

function drillAgain() { train(); beginDrillRun(now()); }

function bindResults() {
  onTap($('drillResDetails'), () => openDetails(res.title, res.rows));
  onTap($('drillResFinish'), () => TT.finish());
  onTap($('drillResChange'), openPicker);
  onTap($('drillResRestart'), drillAgain);
}

Object.assign(TT, { drawVerdict, showDrillResult, drillAgain, bindResults });
})(globalThis.TT = globalThis.TT || {});
(globalThis.TDT_LOADED = globalThis.TDT_LOADED || {})['js/screens/results.js'] = '1.0.0';   // written by scripts/stamp.js
