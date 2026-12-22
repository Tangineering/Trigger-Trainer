// What a student does with the hand, written once for the engine rig (rig.js) and for the page (page.js). The class that
// mixes this in supplies touch(type, points), motion(alpha, beta, n), swing(rate, test, arg, max) and st().
const { FRAME, TRIGGER, pulled } = require('./geometry.js');

module.exports = Base => class extends Base {
  still(n = 1) { return this.motion(0, 0, n); }
  async liftAll() { if (this.fingers.size) await this.touch('touchEnd', []); }
  // One finger moves to the frame, or to the trigger. Every point is lifted first: a new touch beside an old one is a
  // second finger, and the engine ignores it (D-115).
  async onFrame(n = 8) { await this.liftAll(); await this.touch('touchStart', [FRAME]); await this.still(n); }
  async onTrigger(n = 3) { await this.liftAll(); await this.touch('touchStart', [TRIGGER]); await this.still(n); }
  async offFrame(n = 25) { await this.liftAll(); await this.still(n); }           // off everything, past the grace period
  async pull(px, n = 3) { await this.touch('touchMove', [pulled(px)]); await this.still(n); }
  // One complete press with the phone still: touch the trigger, pull 70 px, lift.
  async press() {
    await this.onTrigger();
    for (const px of [20, 45, 70]) await this.pull(px, 1);
    await this.still(2); await this.liftAll(); await this.still(3);
  }
  async presses(n) { for (let i = 0; i < n; i++) await this.press(); }
  // A pull and a reset with the finger kept on the trigger.
  async pullAndReset() {
    for (const px of [20, 45, 70]) await this.pull(px, 2);
    await this.still(1); await this.pull(0, 4);
  }
  // Turn the muzzle `deg` degrees at 80 deg/s, then stand still.
  async turn(sign, deg) {
    const from = (await this.st()).aimH;
    await this.swing(sign * 80, (s, a) => Math.abs(s.aimH - a.from) >= a.deg, { from, deg });
    await this.still(3);
  }
};
