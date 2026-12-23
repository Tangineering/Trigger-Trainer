// Session summary (#summaryOv).
(TT => {
'use strict';
const { now, $, sizeCanvas, onTap, S, drawTarget, leaveToStart, newEngine, closeSettings } = TT;

function showSummary() {
  const m = TDT.summarize(TT.engine.state);
  const secs = TT.sessionT0 ? Math.max(0, Math.round((now() - TT.sessionT0) / 1000)) : 0;
  // D-45: grades and movement use only the shots fired with no alarm (m.graded).
  const pct = n => m.graded ? ` (${Math.round(100 * n / m.graded)}%)` : ' (—)';
  const deg = x => x === null ? '—' : x.toFixed(2) + '°';
  const of = `of ${m.graded} shot${m.graded === 1 ? '' : 's'} with no alarm`;
  const rows = [
    ['Time', `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`],
    ['Shots', m.shots],
    ['Shots fired during an alarm (not graded below)', m.unsafeShots],
    ...(m.unmeasured ? [['Shots not measured, no motion data (not graded below)', m.unmeasured]] : []),
    [`Clean, ${of}`, m.clean + pct(m.clean)],
    [`Moved, ${of}`, m.moved + pct(m.moved)],
    [`Jerked, ${of}`, m.jerked + pct(m.jerked)],
    ['Average movement during the press (no alarm)', deg(m.avgDev)],
    ['Steadiest shot (no alarm)', deg(m.bestDev)],
    ['Most common miss (all shots)', m.commonMiss ? `${m.commonMiss.dir} (${m.commonMiss.n})` : '—'],
    ['Movement alarms (finger off the frame)', m.moveAlarms],
  ];
  if (S.rule180) rows.push(['180 violations', m.breaks180]);
  $('sumRows').replaceChildren(...rows.map(([k, v]) => {
    const tr = document.createElement('tr');
    [k, v].forEach(x => { const td = document.createElement('td'); td.textContent = x; tr.appendChild(td); });
    return tr;
  }));
  $('summaryOv').classList.add('show');
  const n = TT.engine.state.shots.length;
  sizeCanvas($('sumTarget'), Math.max(120, Math.min(220, innerHeight - 140)));
  drawTarget(TT.engine.state, $('sumTarget'), Infinity, false);
  const plotted = TT.engine.state.shots.filter(x => x.motion).length;
  $('sumPlotNote').textContent = !n ? 'No shots yet' : plotted < n ? `${plotted} of the last ${n} shots; the others were not measured` : m.shots > n ? `Last ${n} of ${m.shots} shots` : 'All shots';
}

function bindSummary() {
  onTap($('finishBtn'), () => {
    closeSettings();                                  // opening settings already stopped any recording
    showSummary();
  });
  onTap($('sumBack'), () => {
    $('summaryOv').classList.remove('show');
    if (!TT.running) $('startOv').classList.add('show');
  });
  onTap($('sumNew'), () => {
    $('summaryOv').classList.remove('show');
    leaveToStart();                                 // first: it ends a recording, which belongs to the old engine
    newEngine(); TT.sessionT0 = 0;                     // no stats, no downrange, no collected gyro drift for the next student (WQ-065)
    drawTarget(TT.engine.state);
  });
}

Object.assign(TT, { bindSummary });
})(globalThis.TT = globalThis.TT || {});
(globalThis.TDT_LOADED = globalThis.TDT_LOADED || {})['js/screens/summary.js'] = '1.0.0';   // written by scripts/stamp.js
