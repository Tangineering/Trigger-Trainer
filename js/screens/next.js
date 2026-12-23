// Next student (#nextOv): the phone changes hands. A tap on a hand clears the last student and starts the drill.
(TT => {
'use strict';
const { $, onTap, open, close, guardTaps, settled, S, save, Snd, drillMode, handPic, nextStudent } = TT;

function renderNext() {
  $('nextSound').hidden = S.volume > 0;
  $('nextRec').hidden = !(TT.rec || TT.lastRec && !TT.recSaved);
  $('nextText').textContent = `Tap a hand to start ${drillMode(TT.drillSel).name}. The last student’s shots and downrange are cleared.`;
}
/** Nothing is cleared here: Back returns to the session as it was. */
function openNext() { renderNext(); open('next'); $('nextOv').scrollTop = 0; }
/** The cards come under the finger that has tapped Next student or the amber button, so they are settled(). Two hands at the same
 *  moment count as one tap. */
const pick = hand => settled(tap => { guardTaps(); nextStudent(hand, tap); });
/** The student before has set the volume to 0: back to the default, with a tone that proves it. */
function soundOn() {
  S.volume = TDT.DEFAULTS.volume; save(); TT.buildSettings();
  Snd.init(); Snd.resume(); Snd.setVolume(S.volume); Snd.play(() => Snd.ok());
  renderNext(); guardTaps();
  $('nextOv').focus({ preventScroll: true });          // the button that had it has gone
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
