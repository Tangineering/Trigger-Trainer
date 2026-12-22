// The test phone and the points a finger touches, shared by the engine tests and the page tests. Points are [x, y, touch id].
const TDT = require('../../engine.js');

const W = 844, H = 390;                                  // landscape phone, CSS px
const mid = z => [(z.x + z.w / 2) * W, (z.y + z.h / 2) * H];
const FRAME = [...mid(TDT.ZONES.rest), 1];               // middle of the frame strip, right-handed
const TRIGGER = [...mid(TDT.zoneFor('trigger', W)), 2];  // middle of the drawn trigger zone (px offset, D-72)
const pulled = (px, id = TRIGGER[2]) => [TRIGGER[0] - px, TRIGGER[1], id];
const STEP_MS = 16;                                      // one motion sample and one frame of simulated time

module.exports = { W, H, FRAME, TRIGGER, pulled, STEP_MS };
