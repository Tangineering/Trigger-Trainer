// What the working copy of engine.js may do differently from the frozen engine (tests/fixtures/engine-frozen.js).
// tests/differential.js fails on every difference that is not stated here, and on every statement that no longer applies.
//
// One entry in `changes` for each decided change:
//   why     item and decision, for the reader
//   paths   the outputs that may differ, spelled as differential.js prints them; a final '*' matches the rest
//   shots   { recording: ['shot number: old > new', ..., 'summary: old > new'] }: every shot of a recording whose grade,
//           deviation (h, v) or direction changes, and the session summary when it changes. Exact, so it is also the list for the changelog and the review.
//           `node tests/differential.js --shots` prints it.
// When the change is accepted, `node tests/differential.js --renew` makes the working copy the frozen engine and
// empties this list. It refuses while the comparison fails.
module.exports = {
  frozen: '0.19.0',
  changes: [
    {
      why: 'WQ-085 Grading Origin (D-152, D-158): every shot is graded from the start of its pull, and the trace starts there',
      paths: [
        // the graded movement of a shot, wherever it is kept
        ...['h', 'v', 'dev', 'grade', 'dir', 'motion'].flatMap(k => [`events.shot.shot.${k}`, `state.shots[].${k}`]),
        ...['events.drillEnd.result', 'state.drill', 'state.drill.result', 'state.drillRuns[]'].flatMap(k => [
          `${k}.shots[].dev`, `${k}.shots[].grade`, `${k}.reps[].shots[].dev`, `${k}.reps[].shots[].grade`]),
        'state.drill.cur.shots[].dev', 'state.drill.cur.shots[].grade',
        'packed.shot[]',
        // the session figures made from it
        ...['Clean', 'Moved', 'Jerked', 'unmeasured', 'devSum', 'devN', 'best', 'dirs.*'].map(k => `state.tally.${k}`),
        ...['clean', 'moved', 'jerked', 'graded', 'unmeasured', 'cleanPct', 'avgDev', 'bestDev', 'commonMiss*'].map(k => `summary.${k}`),
        // the trace; the last one shown is now the last pull and not the rest after it
        'frames.traceLength', 'frames.tracePoint*', 'state.trig.trace*', 'state.trig.past', 'exports.K.PULL_LAG_MS', 'state.lastTrace*',
      ],
      shots: {
        'iphone-15/tdt-clean-press-2026-10-21-03-36-22.json': [
          '1: Clean 0.141 (0.109, -0.090) > Clean 0.092 (0.079, -0.048)',
          '2: Clean 0.112 (-0.102, -0.047) > Clean 0.020 (0.020, -0.002)',
          '3: Clean 0.262 (-0.250, -0.079) > Clean 0.355 (-0.354, -0.025)',
          '4: Clean 0.064 (-0.016, -0.062) > Clean 0.051 (0.037, -0.035)',
          'summary: 4/0/0 of 4, average 0.145, best 0.064, miss - > 4/0/0 of 4, average 0.129, best 0.020, miss -',
        ],
        'iphone-15/tdt-jerked-press-2026-10-21-03-36-36.json': [
          '2: Jerked 4.130 (-3.370, -2.387) low-left > Jerked 2.838 (-2.396, -1.520) low-left',
          '3: Jerked 2.741 (1.354, 2.383) high-right (alarm) > Moved 1.853 (0.842, 1.650) high-right (alarm)',
          '4: Jerked 2.234 (-0.945, -2.024) low-left (alarm) > Clean 0.103 (-0.103, -0.005) (alarm)',
          '5: Jerked 2.343 (-2.267, -0.593) left (alarm) > Moved 1.494 (-1.413, -0.486) left (alarm)',
          '6: Moved 1.514 (1.241, 0.867) high-right (alarm) > Clean 0.386 (0.385, 0.032) (alarm)',
          'summary: 0/1/1 of 2, average 2.606, best 1.083, miss high-right 2 > 0/1/1 of 2, average 1.960, best 1.083, miss left 2',
        ],
        'iphone-15/tdt-press-wobble-2026-10-21-03-36-52.json': [
          '1: Jerked 17.200 (-15.364, -7.733) low-left (alarm) > Jerked 16.368 (-14.446, -7.695) low-left (alarm)',
          '2: Jerked 13.087 (10.310, 8.061) high-right (alarm) > Moved 1.063 (1.013, -0.322) right (alarm)',
          'summary: 0/0/0 of 0, average -, best -, miss high-right 1 > 0/0/0 of 0, average -, best -, miss low 1',
        ],
        'pixel-11/tdt-clean-press-2026-10-20-21-48-19.json': [
          '1: Clean 0.401 (-0.360, -0.177) > Clean 0.520 (-0.500, -0.140)',
          '2: Clean 0.202 (0.013, 0.201) > Clean 0.310 (-0.262, 0.167)',
          '3: Clean 0.697 (0.028, -0.697) > Clean 0.393 (-0.259, -0.295)',
          '4: Clean 0.289 (-0.049, -0.285) > Clean 0.250 (-0.215, -0.127)',
          '5: Clean 0.324 (-0.321, -0.046) > Clean 0.172 (-0.172, -0.017)',
          'summary: 5/0/0 of 5, average 0.383, best 0.202, miss - > 5/0/0 of 5, average 0.329, best 0.172, miss -',
        ],
        'pixel-11/tdt-free-2026-10-20-22-40-27.json': [
          '1: Clean 0.199 (0.192, -0.055) > Clean 0.058 (0.048, -0.032)',
          '2: Clean 0.072 (0.068, -0.023) > Clean 0.074 (0.073, -0.010)',
          '4: Clean 0.110 (0.105, -0.033) > Clean 0.098 (0.095, -0.025)',
          '5: Clean 0.114 (0.103, -0.048) > Clean 0.096 (0.093, -0.023)',
          '6: Moved 1.922 (1.904, 0.262) right > Clean 0.472 (0.468, -0.060)',
          '7: Jerked 4.780 (-4.777, 0.184) left > Clean 1.358 (-1.355, -0.090)',
          '8: Moved 2.968 (2.951, 0.316) right > Clean 1.243 (1.167, 0.428)',
          '9: Clean 0.774 (-0.525, -0.569) (alarm) > Clean 0.558 (-0.375, -0.413) (alarm)',
          '10: Clean 0.002 (-0.002, -0.000) (alarm) > Clean 0.053 (0.050, -0.017) (alarm)',
          '11: Clean 0.201 (0.012, -0.201) > Clean 0.203 (0.199, -0.039)',
          '12: Clean 0.549 (-0.485, -0.258) > Clean 0.099 (-0.040, -0.090)',
          '13: Clean 0.435 (-0.309, -0.306) > Clean 0.259 (-0.205, -0.158)',
          '14: Clean 0.842 (-0.251, -0.804) > Clean 0.899 (-0.326, -0.837)',
          '15: Clean 0.475 (-0.046, -0.472) > Clean 0.069 (-0.006, -0.069)',
          '16: Clean 1.266 (0.328, -1.223) > Clean 0.498 (-0.039, -0.496)',
          '17: Clean 0.472 (-0.424, -0.208) > Clean 0.489 (-0.442, -0.211)',
          '18: Clean 0.389 (-0.363, -0.140) > Clean 0.647 (-0.647, -0.015)',
          '19: Clean 0.649 (-0.647, -0.054) > Clean 0.601 (-0.599, -0.038)',
          'summary: 14/2/1 of 17, average 0.911, best 0.049, miss right 2 > 17/0/0 of 17, average 0.424, best 0.049, miss -',
        ],
        'pixel-11/tdt-press-wobble-2026-10-20-21-49-46.json': [
          '1: Jerked 30.431 (27.465, -13.103) low-right (alarm) > Jerked 30.393 (27.646, -12.626) low-right (alarm)',
          '2: Jerked 7.988 (5.653, -5.643) low-right (alarm) > Jerked 6.386 (3.680, -5.219) low-right (alarm)',
        ],
        'pixel-11/tdt-press-wobble-2026-10-20-21-50-38.json': [
          '1: Jerked 9.299 (-8.829, 2.919) left (alarm) > Jerked 8.514 (-8.220, 2.216) left (alarm)',
          '2: Jerked 49.721 (15.646, -47.195) low (alarm) > Jerked 50.477 (16.467, -47.715) low (alarm)',
          '3: Jerked 35.686 (-27.906, 22.242) high-left (alarm) > Jerked 35.465 (-27.669, 22.186) high-left (alarm)',
        ],
        'synthetic/clean-press.json': [
          '1: Clean 0.025 (-0.018, 0.017) > Clean 0.052 (-0.045, 0.027)',
          'summary: 1/0/0 of 1, average 0.025, best 0.025, miss - > 1/0/0 of 1, average 0.052, best 0.052, miss -',
        ],
        'synthetic/drill-transitions.json': [
          '1: Clean 0.054 (0.050, -0.022) > Clean 0.070 (0.060, -0.036)',
          '2: Clean 0.042 (0.004, -0.042) > Clean 0.041 (-0.037, -0.017)',
          '3: Clean 0.064 (-0.052, 0.038) > Clean 0.082 (-0.048, 0.067)',
          '4: Clean 0.031 (0.016, 0.027) > Clean 0.056 (0.055, -0.009)',
          '5: Clean 0.067 (0.046, -0.049) > Clean 0.069 (0.027, -0.064)',
          '6: Clean 0.034 (-0.034, -0.008) > Clean 0.073 (-0.065, 0.033)',
          '7: Clean 0.062 (-0.033, 0.052) > Clean 0.051 (-0.001, 0.051)',
          '8: Clean 0.048 (0.046, -0.012) > Clean 0.084 (0.065, -0.053)',
          '9: Clean 0.050 (0.016, -0.048) > Clean 0.039 (-0.024, -0.031)',
          '10: Clean 0.060 (-0.052, 0.031) > Clean 0.085 (-0.056, 0.064)',
          'summary: 10/0/0 of 10, average 0.051, best 0.031, miss - > 10/0/0 of 10, average 0.065, best 0.039, miss -',
        ],
        'synthetic/jerked-press.json': [
          '1: Jerked 18.931 (-6.000, -17.955) low (alarm) > Jerked 18.984 (-6.000, -18.011) low (alarm)',
        ],
        'synthetic/press-wobble.json': [
          '1: Jerked 5.000 (-5.000, -0.040) left (alarm) > Jerked 5.000 (-5.000, -0.021) left (alarm)',
        ],
        'synthetic/trigger-first.json': [
          '1: Clean 0.073 (0.046, -0.056) > Clean 0.084 (0.064, -0.055)',
          'summary: 1/0/0 of 1, average 0.073, best 0.073, miss - > 1/0/0 of 1, average 0.084, best 0.084, miss -',
        ],
      },
    },
  ],
};
