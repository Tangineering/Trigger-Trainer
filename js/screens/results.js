// Drill results (#drillResOv).
(TT => {
'use strict';
const { $, onTap, now, DRILL_MODES, boxRows, lowReadyRows, transitionsRows, secs2, beginDrillRun, leaveToStart } = TT;

function showDrillResult(r) {
  const m = DRILL_MODES.find(x => x.id === r.drill);
  $('drillResTitle').textContent = m ? m.name : r.drill;
  const clean = TT.engine.state.drillRuns.filter(x => x.drill === r.drill && !x.withAlarm).map(x => x.total);
  const rows = r.drill === 'box' ? boxRows(r)
             : r.drill === 'lowready' ? lowReadyRows(r)
             : r.drill === 'transitions' ? transitionsRows(r) : [
    ['First shot', secs2(r.first) + ' s'],
    ['Splits', r.splits.map(x => secs2(x).replace(/^0(?=\.)/, '')).join(' · ') + ' s'],
    ['Total', secs2(r.total) + ' s'],
    ['Shots', r.shots.map(x => x.unsafe ? 'alarm' : x.grade).join(' · ')],   // D-45: shots in an alarm are not graded
  ];
  if (r.early > 0) rows.push([r.drill === 'lowready' ? 'Early shots (before a beep)' : 'Early shots (before the beep)', r.early]);
  if (r.withAlarm) rows.push(['With alarm', `${r.alarms} alarm${r.alarms === 1 ? '' : 's'} during the run`]);
  if (r.drill === 'lowready') {                   // Low Ready: totals depend on the seeded delays, so compare reactions
    const avgs = TT.engine.state.drillRuns.filter(x => x.drill === r.drill && !x.withAlarm && x.avgReaction != null).map(x => x.avgReaction);
    rows.push(['Best average reaction this session (runs with no alarm)', avgs.length ? secs2(Math.min(...avgs)) + ' s' : '—']);
  } else rows.push(['Best clean total this session', clean.length ? secs2(Math.min(...clean)) + ' s' : '—']);
  $('drillResRows').replaceChildren(...rows.map(([k, v]) => {
    const tr = document.createElement('tr');
    [k, v].forEach(x => { const td = document.createElement('td'); td.textContent = x; tr.appendChild(td); });
    return tr;
  }));
  $('drillResOv').classList.add('show'); $('drillResOv').scrollTop = 0;
}

function bindResults() {
  onTap($('drillAgain'), () => { $('drillResOv').classList.remove('show'); beginDrillRun(now()); });
  onTap($('drillChange'), () => { $('drillResOv').classList.remove('show'); leaveToStart(); });
}

Object.assign(TT, { showDrillResult, bindResults });
})(globalThis.TT = globalThis.TT || {});
(globalThis.TDT_LOADED = globalThis.TDT_LOADED || {})['js/screens/results.js'] = '1.0.0';   // written by scripts/stamp.js
