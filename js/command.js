// What the trainer tells the student: one command with its icon and its tone, the text under the muzzle, and the button
// there. All of it is calculated from the engine's view() and status() and from what the page knows about sound and motion
// data. No DOM: tests/engine/command.test.js runs these functions in Node, one check for each command.
//
// x = { v: view(), d: status(), t: time of the frame, limit180: the 180 alarm is on (Settings → Advanced → 180 rule),
//       motion: 'ok' | 'late' (rotation data is not fresh) | 'none' (missing so long that the trainer is a demo),
//       sound: 'on' | 'starting' (stopped for less than SOUND_OFF_MS) | 'off' (a tap can start it) | 'mute' (the volume of the page is 0) |
//              'none' (no Web Audio),
//       slid: slidSince(), or missing: since when the trigger finger rests on the lowest part of the frame strip,
//       cancelled: a pause has cancelled the run of the drill, warn: a message of the page or '' }
(TT => {
'use strict';
const { DRILL_MODES } = TT;

const CUE_MS = 1200;                                   // how long BACK TO LOW READY stays after the three beeps
const RESULT_MS = 4000;                                // how long the dial stays after a Freestyle shot
const SHOW_MS = 300;                                   // a command stays at least this long; see steady()
const SLID_MS = 700;                                   // a trigger finger that lies on the edge of the strip this long is not between two presses
const PULL_ON_PX = 4;                                  // more than a resting finger trembles

/* The commands: [tone, icon, text]. A text has at most 19 characters. The color never stands alone: each command has words
   and an icon.
   Tone: safe = green, the finger is on the frame and every alarm works; hold = amber, take care; trig = blue, press or come
   back from the trigger; bad = red, alarm; steel = grey, the phone waits for the student. */
const COMMANDS = {
  place: ['steel', 'down', 'FINGER ON THE FRAME'], safe: ['safe', 'check', 'SAFE TO MOVE'], off: ['hold', 'still', 'HOLD STILL'],
  trigger: ['trig', 'press', 'PRESS STRAIGHT BACK'], shot: ['trig', 'down', 'FINGER ON THE FRAME'],
  alarm: ['bad', 'alert', 'FINGER ON THE FRAME'], turn: ['bad', 'turn', 'POINT DOWNRANGE'], turned: ['bad', 'alert', 'FINGER ON THE FRAME'],
  two: ['hold', 'two', 'LIFT EXTRA FINGER'], nosound: ['hold', 'mute', 'TAP FOR SOUND'], demo: ['hold', 'alert', 'DEMO: NO ALARMS'],
  wait: ['safe', 'sound', 'WAIT FOR THE BEEP'], go: ['trig', 'play', 'FIRE'], again: ['trig', 'press', 'PRESS AGAIN'],
  target: ['trig', 'swap', 'NEXT TARGET'], back: ['trig', 'down', 'FINGER ON THE FRAME'], keep: ['safe', 'check', 'KEEP IT THERE'],
  cue: ['safe', 'down', 'BACK TO LOW READY'], move: ['safe', 'walk', 'MOVE TO SPOT 0'],
};
const mode = d => DRILL_MODES.find(m => m.id === (d ? d.drill : 'freestyle')) || { name: d.drill };
const running = d => (d && d.step !== 'done' ? d : null);          // null in Freestyle, and after the end of a run

/** Since when has the trigger finger been resting on the lowest part of the frame strip, where it still counts on the trigger (D-193)?
 *  { t, pull: its lowest pull since then }, or null: it does not. The page asks in each frame and passes the answer of the frame before. The strip and the trigger are
 *  neighbours, so the finger of a string can touch the strip while it presses: the 500 ms after a shot do not count, and a pull that
 *  goes on starts the time again, also in a slow press. A pull that only stays, for example after a shot, does not. */
function slidSince(v, t, was) {
  if (!v.triggerOnFrame || (v.inPress && v.fired)) return null;
  return !was || v.pull > was.pull + PULL_ON_PX ? { t, pull: v.pull } : v.pull < was.pull ? { t: was.t, pull: v.pull } : was;
}
/** During a drill such a finger must slide higher, or it counts neither for the frame nor for the student. In the free window of
 *  Transitions it may stay: nothing alarms, and the next press counts. */
const slidOff = x => !!x.slid && x.t - x.slid.t >= SLID_MS && !x.v.drillFree;

/** The key of the command in COMMANDS, before the check of the alarms. The first line that applies wins. */
function stateKey(x) {
  const { v, t } = x, d = running(x.d);
  if (v.alarmActive) return v.alarmReason !== '180' ? 'alarm' : v.muzzleBack ? 'turned' : 'turn';
  if (x.sound === 'off') return 'nosound';
  if (v.extraFinger) return 'two';
  if (!v.armed) return 'place';
  if (!d) return v.onRest ? 'safe' : v.shotOnTouch ? 'shot' : v.triggerOnFrame ? 'back' : v.onTrigger ? 'trigger' : 'off';
  switch (d.step) {
    case 'place': case 'wait':                         // before the beep the finger belongs on the frame, not on the trigger
      if (!v.onRest) return v.onTrigger ? 'back' : 'off';
      return d.drill === 'lowready' && d.cueT !== null && t - d.cueT < CUE_MS ? 'cue' : 'wait';
    case 'go': return slidOff(x) ? 'back' : v.onTrigger ? 'trigger' : 'go';
    case 'again': return slidOff(x) ? 'back' : 'again';
    case 'frame': return 'back';
    default: return d.step;                            // target, keep, move
  }
}
/** The command for this moment: { key, tone, icon, text }. It is green only while every alarm can sound. */
function commandFor(x) {
  let key = stateKey(x);
  const green = COMMANDS[key][0] === 'safe', works = x.motion === 'ok' && x.sound === 'on';
  if (green && x.sound === 'starting') key = 'nosound';
  else if (key === 'safe' && !works) key = 'demo';
  let [tone, icon, text] = COMMANDS[key];
  if (tone === 'safe' && !works) tone = 'steel';
  if (key === 'go') text = mode(x.d).go || text;
  if (key === 'move') text = x.d.rep === x.d.reps ? 'BACK TO SPOT 1' : `MOVE TO SPOT ${x.d.rep}`;
  return { key, tone, icon, text };
}

/** The words of a command on the page of a drill; see `steps` in js/drills.js. */
const stepText = (m, key) => (key === 'go' ? m.go : key === 'move' ? 'MOVE TO SPOT 2' : COMMANDS[key][2]);

/** What the screen shows: `shown` = the result of the frame before (null at first), `next` = commandFor() now. A command
 *  stays for SHOW_MS, so that a quick change can be read. Three changes do not wait: to an alarm, away from green, and to
 *  the command of the start beep. Afterwards the command of that moment follows; those in between are not shown. */
function steady(shown, next, t) {
  if (shown && shown.key === next.key && shown.text === next.text && shown.tone === next.tone) return shown;
  if (shown && t - shown.since < SHOW_MS && next.tone !== 'bad' && shown.tone !== 'safe' && next.key !== 'go') return shown;
  return { ...next, since: t };
}

const plural = n => (n === 1 ? 'shot' : 'shots');
function repText(d) {
  if (d.drill === 'transitions') return `Pair ${Math.min(d.target, d.need / 2)} of ${d.need / 2}`;
  if (d.reps === 1) return '';
  return d.drill !== 'box' ? `Rep ${d.rep} of ${d.reps}` : d.rep === d.reps ? 'Spot 1, last' : `Spot ${d.rep}`;     // four marks on the floor, five stops
}
const lastShot = v => v.shots[v.shots.length - 1];
const showsResult = (key, x) => key === 'shot' || ((key === 'safe' || key === 'off') && !running(x.d) && !!lastShot(x.v) && x.t - lastShot(x.v).t < RESULT_MS);
const needsDownrange = x => mode(x.d).lowStart !== true;             // a drill that starts at low ready does not ask for it
// Also under SAFE TO MOVE, until it is set: a student who puts the finger on the frame first would lose the instruction.
const asksDownrange = (key, x) => (key === 'place' || key === 'safe') && x.limit180 && !x.v.refSet && x.motion !== 'none' && needsDownrange(x);

/** The words of the last shot: { word, dir, note }. `dir` is '' or for example 'low left'. */
function resultFor(s) {
  if (!s.motion) return { word: 'Shot', dir: '', note: 'Not graded' };
  const clean = s.grade === 'Clean';
  return { word: s.grade, dir: clean ? '' : s.dir.replace('-', ' '), note: s.unsafe ? 'Shot in an alarm' : clean ? 'Or press again' : 'Press straight back' };
}
const MUTED = ['The volume is 0.', 'Tap Pause, Settings.'];
/** The text under the muzzle. It has one of these forms:
 *    { say: [lines], small }              sentences; small = in the smaller letters
 *    { num, name, small }                 number (0 = none) and name of the drill, a line below
 *    { count, label, small, pips }        a large number of shots; pips = how many there must be, 0 = none drawn
 *    { label, small }                     two lines
 *    { shot, word, dir, note }            the dial of the last shot and its words */
function infoFor(key, x) {
  const { v } = x, d = running(x.d), m = mode(x.d), s = lastShot(v), say = (...lines) => ({ say: lines });
  const name = small => ({ num: DRILL_MODES.indexOf(m) + 1, name: m.name, small: small || '' });
  // A finger that slid from the trigger only onto the edge of the frame does what the command says, and still nothing changes (D-75, D-193).
  if (v.triggerOnFrame && !v.extraFinger && ['alarm', 'turned', 'shot', 'back'].includes(key)) return say('Slide your finger', 'higher, onto', 'the frame.');
  if (showsResult(key, x)) return { shot: s, ...resultFor(s) };
  switch (key) {
    case 'alarm': case 'turned':
      if (v.extraFinger) return say('Lift all fingers.', 'Put one on the frame.');
      if (x.sound !== 'on') return say('No sound.', x.sound === 'none' ? 'Finger on the frame.' : x.sound === 'mute' ? 'The volume is 0.' : 'Tap the screen.');
      if (key === 'turned') return say('Finger on the frame', 'stops the alarm.');
      return say(v.armed ? 'The phone moved.' : 'The frame comes first.', 'Finger on the frame', 'stops the alarm.');
    case 'turn': {
      const deg = `${Math.round(v.dev180)}°`;
      if (x.sound !== 'on') return say(`No sound. ${deg} away.`, ...(x.sound === 'none' ? [] : [x.sound === 'mute' ? 'The volume is 0.' : 'Tap the screen.']), 'Turn back.');
      return v.onRest ? say(`You are ${deg} away.`, 'Turn back.') : say(`${deg} away. Turn back,`, 'finger on the frame.');
    }
    case 'nosound': return say('Tap the screen.', 'iPhone: Silent mode off.');
    case 'two': return v.onRest || v.onTrigger ? say('Only one finger on the frame or trigger.') : say('Lift all fingers.', 'Put one on the frame.');
    case 'demo': return x.motion === 'ok' && x.sound === 'mute' ? say(...MUTED) : say(x.motion === 'late' ? 'Waiting for motion data.' : 'The alarm cannot sound.');
    case 'go': case 'again': case 'target': case 'back':
      if (!d) return name();
      if (d.phase === 'standby') return say('Finger on the frame.', 'Then wait for the beep.');
      return { count: d.shots, label: d.drill === 'box' ? (d.shots >= d.need ? plural(d.shots) : `of ${d.need} or more`) : d.shots > d.need ? 'shots' : `of ${d.need} shots`,
        small: repText(d), pips: d.reps === 1 && d.need <= 6 ? d.need : 0 };
    case 'trigger': return d && d.phase === 'live' ? say(`Shot ${d.shots + 1} of ${d.need}. Hold still.`) : say('Hold the phone still.');
    case 'off': return say('Finger on the frame before you move.');
    case 'keep': case 'cue': case 'move': return d ? { label: repText(d), small: key === 'move' ? 'Then fire two' : '' } : name();     // no beep at the spots 2 to 4 and 1
  }
  // place, safe, wait
  if (x.warn) return { say: [x.warn], small: true };
  if (x.sound === 'mute' && x.motion !== 'none') return say(...MUTED);      // in a drill the beep is missing too
  if (d && x.cancelled) return name(key === 'place' ? 'Cancelled. Start again.' : 'Cancelled. New run.');
  if (asksDownrange(key, x)) return { say: ['Point at the targets,', 'then tap:'], small: true };
  if (d && m.lowStart && d.phase === 'standby' && d.rep === 1) return name('Muzzle low');      // the tile starts the drill without its page
  if (d) return name(repText(d) && d.reps > 1 ? repText(d) : `${d.need} shots`);
  if (key === 'safe' && s) return { label: `${v.tally.shots} ${plural(v.tally.shots)}`, small: 'Last one: ' + (s.unsafe ? 'in an alarm' : !s.motion ? 'not graded' : s.grade.toLowerCase()) };
  return name();
}

/** The button under the muzzle: 'motion' (no motion data, the way to the help), 'set' (Set downrange), 'quiet' (the same,
 *  not so bright: a drill runs), 'again' (it is set; hold to set it again) or '' (none). */
function buttonFor(key, x) {
  if (x.motion === 'none') return 'motion';
  if (!x.limit180 || key === 'alarm' || showsResult(key, x)) return '';     // the alarm has one action; the dial needs the room
  if (x.v.refSet) return 'again';
  if (!needsDownrange(x)) return '';
  const live = running(x.d) && x.d.phase !== 'standby';
  return !live && ['place', 'safe', 'wait', 'off', 'trigger'].includes(key) ? 'set' : 'quiet';
}

/** Every text that a command can have; the page chooses one letter size at which all of them fit. */
const commandTexts = () => [...Object.values(COMMANDS).map(c => c[2]), ...DRILL_MODES.map(m => m.go || ''), 'BACK TO SPOT 1'];

Object.assign(TT, { COMMANDS, slidSince, commandFor, stepText, steady, infoFor, buttonFor, commandTexts });
})(globalThis.TT = globalThis.TT || {});
(globalThis.TDT_LOADED = globalThis.TDT_LOADED || {})['js/command.js'] = '1.1.0';   // written by scripts/stamp.js
