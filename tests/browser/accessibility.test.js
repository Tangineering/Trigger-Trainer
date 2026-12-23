// The shot flash and its alternatives, ARIA, contrast (D-129, D-130).
const { test, check, at } = require('../lib/page.js');
const KEY = 'tdt.shotFlash';

// One shot, and what it did to the screen: every class change on the flash and the trigger zone is logged, so nothing is missed.
async function shot(p) {
  await p.page.evaluate(([flash, zone]) => {
    const log = window.__flash = { go: 0, anim: [], hit: 0 }; if (window.__flashOn) return; window.__flashOn = true;
    const f = document.querySelector(flash), z = document.querySelector(zone); let go = false, hit = false;
    new MutationObserver(() => {
      const l = window.__flash, g = f.classList.contains('go'), h = z.classList.contains('hit');
      if (g && !go) { l.go++; l.anim.push(getComputedStyle(f).animationName); } if (h && !hit) l.hit++;
      go = g; hit = h;
    }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'] });
  }, [at.trainer.flash, at.trainer.trigger]);
  await p.onFrame(); await p.offFrame(); await p.press();
  return p.page.evaluate(() => Object.assign({ shots: window.__tdt().shots }, window.__flash));
}

test('shot flash', async p => {
  const on = async () => await p.chosen(at.settings.flash) === 'on', stored = () => p.stored(KEY);
  check('the start-screen warning box mentions the shot flash', /flash/i.test(await p.text(at.start.warning)));
  await p.start(); let f = await shot(p);
  check('defaults: a shot plays the #flash.go animation, no trigger outline', f.shots === 1 && f.go === 1 && f.anim[0] === 'flash' && f.hit === 0, f);
  check('defaults: nothing stored under tdt.shotFlash', await stored() === null);
  await p.page.emulateMedia({ reducedMotion: 'reduce' }); f = await shot(p);
  check('reduced motion: a shot adds no #flash.go and outlines the trigger', f.shots === 2 && f.go === 0 && f.hit === 1, f);
  await p.wait(250);
  check('the trigger outline clears after 150 ms', !(await p.page.$eval(at.trainer.trigger, e => e.classList.contains('hit'))));
  await p.page.emulateMedia({ reducedMotion: 'no-preference' });
  await p.openSettings();
  check('the Shot flash toggle is on by default', await on());
  await p.press1(at.settings.flash('off'));
  check('turning Shot flash off stores tdt.shotFlash = off', await stored() === 'off');
  check('the toggle does not touch tdt.settings.v2', await p.stored('tdt.settings.v2') === null);
  await p.reload();
  check('the off state survives a reload', (await p.st()).shotFlash === false && !(await on()));
  await p.start(); f = await shot(p);
  check('Shot flash off: a shot adds no #flash.go and outlines the trigger', f.shots === 1 && f.go === 0 && f.hit === 1, f);
  await p.openSettings(); await p.press1(at.settings.flash('on'));
  check('back on removes the key', await stored() === null);
  await p.press1(at.settings.flash('off')); await p.tap(at.settings.advanced); await p.restoreDefaults();
  check('Restore defaults turns Shot flash back on and removes the key', await stored() === null && await on() && (await p.st()).shotFlash === true);
});

test('ARIA', async p => {
  const attr = (sel, a) => p.page.$eval(sel, (e, a) => e.getAttribute(a), a);
  for (const name of at.OVERLAYS) check(`the ${name} screen is a labelled modal dialog`, await p.page.$eval(at[name].ov, e => {
    const l = document.getElementById(e.getAttribute('aria-labelledby')); return e.getAttribute('role') === 'dialog' && e.getAttribute('aria-modal') === 'true' && !!l && l.textContent.trim().length > 0; }));
  check('the command is a polite live region, and its icon is hidden from a screen reader', await attr(at.trainer.region, 'aria-live') === 'polite' && await attr(at.trainer.region, 'role') === 'status' && await attr(at.trainer.region + ' svg', 'aria-hidden') === 'true');
  check('REC and Set downrange carry an aria-label, Pause has its word', !!(await attr(at.trainer.rec, 'aria-label')) && (await p.text(at.trainer.pause)).trim() === 'Pause' && /^Set downrange/.test(await attr(at.trainer.downrange, 'aria-label') || ''));
  check('user-scalable=no is kept (D-130)', /user-scalable=no/.test(await attr('meta[name=viewport]', 'content')));
});

test('contrast', async p => {                              // WCAG relative luminance, from the computed colours
  const c = await p.page.evaluate(at => {
    const q = s => document.querySelector(s), probe = document.body.appendChild(document.createElement('i')), out = {};
    const lum = c => { const v = c.match(/[\d.]+/g).slice(0, 3).map(x => x / 255).map(x => (x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4)); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
    const ratio = (a, b) => { const x = lum(a), y = lum(b); return +((Math.max(x, y) + .05) / (Math.min(x, y) + .05)).toFixed(2); };
    const own = e => { const s = getComputedStyle(e); return ratio(s.color, s.backgroundColor); };
    const st = q(at.stage), keep = st.dataset.tone, slide = document.querySelector('.slide');
    for (const k of ['steel', 'safe', 'hold', 'bad', 'trig']) { st.dataset.tone = k; slide.style.transition = 'none'; out['command/' + k] = ratio(getComputedStyle(q(at.region)).color, getComputedStyle(slide).backgroundColor); }
    st.dataset.tone = keep; out.rec = own(q(at.rec));
    const tip = getComputedStyle(q(at.tip)).color; out['tip/panel'] = ratio(tip, getComputedStyle(q(at.tip).closest('.card')).backgroundColor);
    const seg = [...document.querySelectorAll(at.choices)]; out.chosen = own(seg.find(b => b.getAttribute('aria-pressed') === 'true')); out.other = ratio(getComputedStyle(seg.find(b => b.getAttribute('aria-pressed') === 'false')).color, getComputedStyle(q(at.tip).closest('.card')).backgroundColor);
    const notes = q(at.notes); out.placeholder = ratio(getComputedStyle(notes, '::placeholder').color, getComputedStyle(notes).backgroundColor);
    for (const v of ['--bg', '--panel']) { probe.style.color = `var(${v})`; out['tip/' + v] = ratio(tip, getComputedStyle(probe).color); }
    return out;
  }, { stage: at.trainer.stage, region: at.trainer.region, rec: at.trainer.rec, tip: '#tipAlarm', choices: at.settings.choices, notes: at.advanced.notes });
  check('the command in each tone, REC, the small text, the placeholder and the choices of Settings are at least 4.5:1; the other texts of the trainer are in trainer-layout.test.js', Object.values(c).length === 12 && Object.values(c).every(v => v >= 4.5), c);
});
