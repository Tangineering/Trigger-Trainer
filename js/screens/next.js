// Next student (#nextOv): the phone changes hands. A tap on a hand clears the last student and starts the drill.
(TT => {
'use strict';
const { $, onTap, now, open, close, S, save, Snd, drillMode, handPic, nextStudent } = TT;

// The cards come under the finger that has tapped Next student or the amber button. The second tap of a double tap must not
// clear the shots. Two hands at the same moment count as one tap.
const TAP_GUARD_MS = 500;
let guardT = -Infinity;
function renderNext() {
  $('nextSound').hidden = S.volume > 0;
  $('nextRec').hidden = !(TT.rec || TT.lastRec && !TT.recSaved);
  $('nextText').textContent = `Tap a hand to start ${drillMode(TT.drillSel).name}. The last student’s shots and downrange are cleared.`;
}
/** Nothing is cleared here: Back returns to the session as it was. */
function openNext() { guardT = now(); renderNext(); open('next'); $('nextOv').scrollTop = 0; }
const pick = hand => tap => { if (now() - guardT < TAP_GUARD_MS) return; guardT = now(); nextStudent(hand, tap); };
/** The student before has set the volume to 0: back to the default, with a tone that proves it. */
function soundOn() {
  S.volume = TDT.DEFAULTS.volume; save(); TT.buildSettings();
  Snd.init(); Snd.resume(); Snd.setVolume(S.volume); Snd.play(() => Snd.ok());
  guardT = now(); renderNext();
}

function bindNext() {
  $('nextLeft').insertAdjacentHTML('afterbegin', handPic(true)); $('nextRight').insertAdjacentHTML('afterbegin', handPic(false));
  onTap($('nextLeft'), pick('left')); onTap($('nextRight'), pick('right'));
  onTap($('nextSound'), soundOn);
  onTap($('nextBack'), close);
}

Object.assign(TT, { openNext, bindNext });
})(globalThis.TT = globalThis.TT || {});
(globalThis.TDT_LOADED = globalThis.TDT_LOADED || {})['js/screens/next.js'] = '1.0.0';   // written by scripts/stamp.js
