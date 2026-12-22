// What the grade of a shot measures (docs/spec/behavior.md section 8), and the figures made from it.
const fs = require('fs'), path = require('path');
const { test, check } = require('../lib/test.js');
const { Rig, TDT } = require('../lib/rig.js');

const ready = async () => { const r = new Rig(); await r.onFrame(); await r.offFrame(); return r; };
const last = r => r.engine.state.shots[r.engine.state.shots.length - 1];
const near = (a, b, tol = 0.05) => Math.abs(a - b) < tol;
// A pull with a turn of the muzzle by h degrees right and v degrees up after its start. In this position of the phone
// alpha turns the muzzle to the left and gamma turns it up.
async function jump(r, h, v, ms = 96) {
  const k = 1000 / ms;
  await r.onTrigger(20); await r.pull(20, 1);
  for (let i = 0; i < ms / 16; i++) r.step(-h * k, 0, v * k);
  await r.pull(45, 1); await r.pull(70, 1); await r.still(2);
}

test('a slap', async () => {                               // D-163: the touch reports the travel late
  for (const samples of [false, true]) {
    const r = await ready(); await r.onTrigger(0);
    for (let i = 0; i < 6; i++) { r.step(-15); if (samples && i === 3) await r.pull(3, 0); }      // 1.4 deg within 96 ms
    for (const px of [11, 25, 70]) await r.pull(px, 1);
    const s = last(r);
    check(`contact, a jump of 1.4 deg within 100 ms, then the pull${samples ? ', with a first small travel in between' : ''}: Moved`, s.grade === 'Moved' && s.dev > 1.2, s);
  }
});

test('settling', async () => {                             // D-152
  let r = await ready(); await r.onTrigger(3); r.motion(-6, 0, 12); r.still(10); await r.pull(20); await r.pull(70); let s = last(r);
  check('the muzzle settles by 1.2 deg while the finger is still, waits, then the pull: Clean', s.grade === 'Clean' && s.dev < 0.02, s);
  r = await ready(); await r.onTrigger(3); await r.pull(4, 3); r.motion(-6, 0, 12); r.still(10); await r.pull(20); await r.pull(70); s = last(r);
  check('the same with the finger resting a little further back: Clean', s.grade === 'Clean' && s.dev < 0.02, s);
  r = await ready(); await r.onTrigger(3); await r.pull(20); r.motion(-6, 0, 12); r.still(10); await r.pull(70); s = last(r);
  check('the same movement during the pull: Moved', s.grade === 'Moved' && near(s.dev, 1.2, 0.15), s);
});

test('recorded presses', async () => {                    // iPhone 15: deliberate jerks and clean presses
  const shots = f => { const dir = path.join(__dirname, '..', 'recordings', f.split('/')[0]), n = fs.readdirSync(dir).find(x => x.startsWith(f.split('/')[1]));
    return TDT.replay(JSON.parse(fs.readFileSync(path.join(dir, n), 'utf8'))).events.filter(e => e.type === 'shot').map(e => e.shot); };
  const s = shots('iphone-15/tdt-jerked-press')[0];
  check('a slapped trigger, 146 ms from contact to break: Moved 1.08', s.grade === 'Moved' && near(s.dev, 1.08, 0.01), s);
  const clean = ['iphone-15/tdt-clean-press', 'pixel-11/tdt-clean-press'].flatMap(shots);
  check('all nine clean presses: Clean', clean.length === 9 && clean.every(x => x.grade === 'Clean'), clean);
});

test('direction and session figures', async () => {
  const r = await ready(), devs = [], want = [['right', 1.2, 0], ['left', -1.2, 0], ['high', 0, 1.2], ['low', 0, -1.2], ['low-left', -1, -1], ['high-right', 1, 1], ['low-left', -1, -1], ['', 0.1, 0]];
  for (const [dir, h, v] of want) {
    await r.offFrame(); await r.onFrame(); await r.offFrame();
    await jump(r, h, v); const s = last(r), packed = TDT.packEvent(r.types(/^shot$/).pop());
    devs.push(Math.hypot(h, v));
    check(`${h} deg right and ${v} deg up: "${dir}", also in the packed event`, s.dir === dir && near(s.h, h) && near(s.v, v) && near(s.dev, Math.hypot(h, v)) && packed[2] === s.grade && near(packed[3], s.dev, 1e-3), [s, packed]);
  }
  const f = r.st().summary;
  check('average, best and most common miss', f.graded === 8 && f.clean === 1 && f.moved === 7 && near(f.avgDev, devs.reduce((a, b) => a + b) / 8, 0.03) && near(f.bestDev, 0.1, 0.03) && f.commonMiss.dir === 'low-left' && f.commonMiss.n === 2, f);
});
