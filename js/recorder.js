// Records test data: the labels, the rows, start and stop, share or download.
(TT => {
'use strict';
const { $, isIOS, now, S } = TT;

TT.rec = null; TT.lastRec = null; TT.recSaved = false;    // recSaved: the last recording was shared or downloaded
const REC_MAX_MS = 180000;
const DRILLS = [
  { id: 'free',            name: 'Free (no expectation)',  hint: 'Anything you like. Used to check the replay matches what happened live.' },
  { id: 'safe-move',       name: 'Safe move',              hint: 'Finger flat on the frame the whole time. Move the phone around a lot. Expect: no alarm.' },
  { id: 'off-frame-move',  name: 'Off-frame move',         hint: 'Finger on the frame, then lift it and move the phone. Return to the frame. Expect: alarm.' },
  { id: 'off-frame-still', name: 'Off-frame still',        hint: 'Finger on the frame, lift it, hold the phone still 2–3 s, return to the frame. Expect: no alarm.' },
  { id: 'clean-press',     name: 'Clean presses',          hint: 'From the frame, go to the trigger and press slowly while holding still. A few shots. Expect: clean shots, no alarm.' },
  { id: 'jerked-press',    name: 'Jerked presses',         hint: 'Same, but deliberately slap or jerk the trigger. Expect: at least one non-clean shot, no alarm.' },
  { id: 'press-wobble',    name: 'Moving during a press', hint: 'From the frame, start a slow press and, before it breaks, keep wobbling or swinging the phone for a second or more. Return to the frame. Expect: alarm.' },
  { id: 'trigger-sweep',   name: 'Finger on trigger, moving', hint: 'From the frame, rest the fingertip on the trigger WITHOUT pulling, then move the phone. Return to the frame. Expect: alarm.' },
  { id: '180-break',       name: '180: break it',          hint: 'Point downrange and tap Set downrange, then finger flat on the frame. Keeping the finger there, swing the muzzle well past 90° to one side, then back downrange. Expect: 180 alarm, clears when back.' },
  { id: '180-safe',        name: '180: stay inside',       hint: 'Point downrange and tap Set downrange, then finger on the frame. Swing to about 70° left, right, up and down, returning each time. Expect: no alarm.' },
  { id: 'axis-up',         name: 'Axis check: muzzle up',  hint: 'Finger on the frame. Hold still 1 s, tilt the muzzle UP about 20°, hold 1 s, stop. Answers the gyro-axis question.' },
  { id: 'axis-right',      name: 'Axis check: muzzle right', hint: 'Finger on the frame. Hold still 1 s, swing the muzzle to YOUR RIGHT about 20°, hold 1 s, stop.' },
  { id: 'drill-bill',      name: 'Drill: Bill',            hint: 'Select Bill Drill first. Finger on the frame, wait for the beep, fire six, finger back on the frame. Expect: one beep and one drill end.' },
  { id: 'drill-low-ready', name: 'Drill: Low Ready',      hint: 'Select Low Ready first. Finger on the frame; on each beep raise and fire two, finger back on the frame, three beeps, back to low ready. Five reps. Expect: five beeps, four cues, one drill end.' },
  { id: 'drill-box',       name: 'Drill: Box',            hint: 'Select Box Drill first. Finger on the frame; on the beep fire two or more, finger back on the frame, three beeps, move to the next spot; five positions ending back at spot 1. Expect: one beep, four cues, one drill end.' },
  { id: 'drill-transitions', name: 'Drill: Transitions',    hint: 'Select Transitions first. Finger on the frame, wait for the beep, fire two at each target with the finger on the trigger between pairs, ten shots, finger back on the frame. Expect: one beep, no alarm during the transitions, one drill end.' },
];
const logRow = row => { if (TT.rec) TT.rec.log.push(row); };

function startRecording() {
  TT.newEngine();                                   // fresh state: replays start from the same place
  TT.rec = {
    format: 'tdt-recording', version: 1, app: TDT.VERSION, release: PageLoad.release,
    label: $('recLabel').value, notes: $('recNotes').value.trim(), recordedAt: new Date().toISOString(),
    device: { ua: navigator.userAgent, ios: isIOS, dpr: window.devicePixelRatio || 1, w: innerWidth, h: innerHeight },
    settings: Object.assign({}, S), t0: now(), log: [], observed: [],
  };
  TT.beginDrillRun(now());                          // the fresh engine has no run: start it, 'r' row first in the log
  logRow(TDT.packTouches(now(), TT.fed.list, TT.fed.vw, TT.fed.vh));   // the fingers already down, given to it by newEngine()
  TT.lastRec = null;
  $('recPill').hidden = false; $('pauseBtn').hidden = true;   // Stop takes the place of Pause; Back opens Pause, and the recording goes on
  updateRecUi();
}
/** End the recording and keep it for Save last recording. */
function endRecording(note = '') {
  if (!TT.rec) return;
  TT.rec.t1 = now();
  TT.lastRec = TT.rec; TT.recSaved = false; TT.rec = null; saveMsg = note;
  $('recPill').hidden = true; $('pauseBtn').hidden = false;
  updateRecUi();
}
function stopRecording(share) {
  if (!TT.rec) return;
  endRecording();
  if (share) saveRecording(TT.lastRec);                // first: sharing needs the tap's user activation
  TT.openRecorder();                                   // not back to the trainer
}
function recFileName(r) {
  return `tdt-${r.label}-${r.recordedAt.slice(0, 19).replace(/[:T]/g, '-')}.json`;
}
// Android Chrome only shares a fixed list of file types and .json isn't on it, so try the share sheet with
// JSON, then as a .txt (same contents; the replay tests read both), then fall back to a download.
// Every outcome is shown to the user: a silent failure looks exactly like success.
function saveRecording(r) {
  if (!r) return;
  const saved = () => { if (r === TT.lastRec) TT.recSaved = true; };
  const name = recFileName(r), json = JSON.stringify(r);
  const asFile = (n, type) => { try { return new File([json], n, { type }); } catch (e) { return null; } };
  const shareable = f => f && navigator.canShare && navigator.canShare({ files: [f] });
  const file = [asFile(name, 'application/json'), asFile(name.replace(/\.json$/, '.txt'), 'text/plain')].find(shareable);
  if (file) {
    navigator.share({ files: [file], title: file.name }).then(
      () => { saved(); saveNote(`Shared ${file.name}.`); },
      e => e && e.name === 'AbortError'
        ? saveNote('Not saved. Tap Save last recording in Settings, Advanced.')
        : download(name, json, saved));
    return;
  }
  download(name, json, saved);
}
function download(name, json, saved) {
  try {
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 60000);   // Android may read the blob late
    saved(); saveNote(`Downloaded ${name}. Look in Files › Downloads.`);
  } catch (e) {
    saveNote(`Couldn't save the recording (${e.name || e}).`);
  }
}
let saveMsg = ''; TT.warnMsg = '';                     // warnMsg: shown under the muzzle for 10 s (js/command.js)
function saveNote(msg) {
  saveMsg = TT.warnMsg = msg;
  setTimeout(() => { if (TT.warnMsg === msg) TT.warnMsg = ''; }, 10000);
  updateRecUi();
}
function updateRecUi() {
  $('recSave').hidden = $('recInfo').hidden = !TT.lastRec; $('recHint').hidden = !!TT.lastRec;
  $('recInfo').textContent = TT.lastRec
    ? `Last recording: ${TT.lastRec.label}, ${((TT.lastRec.t1 - TT.lastRec.t0) / 1000).toFixed(1)} s, ${TT.lastRec.log.length} samples, ` +
      `${TT.lastRec.observed.filter(o => o[1] === 'shot').length} shots, ${TT.lastRec.observed.filter(o => o[1] === 'alarmStart').length} alarms.` +
      (saveMsg ? ' ' + saveMsg : '')
    : '';
}

Object.assign(TT, { logRow, endRecording, stopRecording, REC_MAX_MS, saveNote, updateRecUi, DRILLS, startRecording,
  saveRecording });
})(globalThis.TT = globalThis.TT || {});
(globalThis.TDT_LOADED = globalThis.TDT_LOADED || {})['js/recorder.js'] = '1.0.0';   // written by scripts/stamp.js
