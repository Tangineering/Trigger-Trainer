// What the working copy of engine.js may do differently from the frozen engine (tests/fixtures/engine-frozen.js).
// tests/differential.js fails on every difference that is not stated here, and on every statement that no longer applies.
//
// One entry in `changes` for each decided change:
//   why     item and decision, for the reader
//   paths   the outputs that may differ, spelled as differential.js prints them; a final '*' matches the rest
//   shots   { recording: ['shot number: old grade deviation > new grade deviation', ...] }: every shot of a recording
//           whose grade or deviation changes. Exact, so it is also the list for the changelog and the review.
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
        'packed[][]',
        // the session figures made from it
        ...['Clean', 'Moved', 'Jerked', 'unmeasured', 'devSum', 'devN', 'best', 'dirs.*'].map(k => `state.tally.${k}`),
        ...['clean', 'moved', 'jerked', 'graded', 'unmeasured', 'cleanPct', 'avgDev', 'bestDev', 'commonMiss*'].map(k => `summary.${k}`),
        // the trace; the last one shown is now the last pull and not the rest after it
        'frames.traceLength', 'frames.tracePoint*', 'state.trig.trace*', 'state.lastTrace*',
      ],
      shots: {
        'iphone-15/tdt-clean-press-2026-10-21-03-36-22.json': [
          '1: Clean 0.141 > Clean 0.106',
          '2: Clean 0.112 > Clean 0.020',
          '3: Clean 0.262 > Clean 0.266',
          '4: Clean 0.064 > Clean 0.025',
        ],
        'iphone-15/tdt-jerked-press-2026-10-21-03-36-36.json': [
          '1: Moved 1.083 > Clean 0.132',
          '2: Jerked 4.130 > Jerked 1.913',
          '3: Jerked 2.741 (alarm) > Moved 1.532 (alarm)',
          '4: Jerked 2.234 (alarm) > Clean 0.598 (alarm)',
          '5: Jerked 2.343 (alarm) > Moved 1.419 (alarm)',
          '6: Moved 1.514 (alarm) > Clean 0.287 (alarm)',
        ],
        'iphone-15/tdt-press-wobble-2026-10-21-03-36-52.json': [
          '1: Jerked 17.200 (alarm) > Jerked 15.890 (alarm)',
          '2: Jerked 13.087 (alarm) > Moved 0.994 (alarm)',
          '3: Jerked 7.182 (alarm) > Jerked 6.977 (alarm)',
        ],
        'pixel-11/tdt-clean-press-2026-10-20-21-48-19.json': [
          '1: Clean 0.401 > Clean 0.066',
          '2: Clean 0.202 > Clean 0.282',
          '3: Clean 0.697 > Clean 0.223',
          '4: Clean 0.289 > Clean 0.209',
          '5: Clean 0.324 > Clean 0.060',
        ],
        'pixel-11/tdt-free-2026-10-20-22-40-27.json': [
          '1: Clean 0.199 > Clean 0.049',
          '2: Clean 0.072 > Clean 0.040',
          '3: Clean 0.049 > Clean 0.025',
          '4: Clean 0.110 > Clean 0.076',
          '5: Clean 0.114 > Clean 0.053',
          '6: Moved 1.922 > Clean 0.261',
          '7: Jerked 4.780 > Clean 0.529',
          '8: Moved 2.968 > Clean 0.723',
          '9: Clean 0.774 (alarm) > Clean 0.282 (alarm)',
          '10: Clean 0.002 (alarm) > Clean 0.037 (alarm)',
          '11: Clean 0.201 > Clean 0.272',
          '12: Clean 0.549 > Clean 0.067',
          '13: Clean 0.435 > Clean 0.099',
          '14: Clean 0.842 > Clean 0.899',
          '15: Clean 0.475 > Clean 0.034',
          '16: Clean 1.266 > Clean 0.280',
          '17: Clean 0.472 > Clean 0.486',
          '18: Clean 0.389 > Clean 0.054',
          '19: Clean 0.649 > Clean 0.601',
        ],
        'pixel-11/tdt-press-wobble-2026-10-20-21-49-46.json': [
          '1: Jerked 30.431 (alarm) > Jerked 30.388 (alarm)',
          '2: Jerked 7.988 (alarm) > Jerked 3.959 (alarm)',
        ],
        'pixel-11/tdt-press-wobble-2026-10-20-21-50-38.json': [
          '1: Jerked 9.299 (alarm) > Jerked 7.708 (alarm)',
          '2: Jerked 49.721 (alarm) > Jerked 50.439 (alarm)',
          '3: Jerked 35.686 (alarm) > Jerked 34.735 (alarm)',
        ],
        'synthetic/clean-press.json': [
          '1: Clean 0.025 > Clean 0.048',
        ],
        'synthetic/drill-bill.json': [
          '1: Clean 0.051 > Clean 0.054',
          '2: Clean 0.077 > Clean 0.058',
          '3: Clean 0.037 > Clean 0.038',
          '4: Clean 0.080 > Clean 0.066',
          '5: Clean 0.043 > Clean 0.030',
          '6: Clean 0.071 > Clean 0.066',
        ],
        'synthetic/drill-box.json': [
          '1: Clean 0.077 > Clean 0.063',
          '2: Clean 0.035 > Clean 0.032',
          '3: Clean 0.057 > Clean 0.058',
          '4: Clean 0.074 > Clean 0.053',
          '5: Clean 0.040 > Clean 0.043',
          '6: Clean 0.066 > Clean 0.063',
          '7: Clean 0.067 > Clean 0.064',
          '8: Clean 0.080 > Clean 0.065',
          '9: Clean 0.040 > Clean 0.031',
          '10: Clean 0.052 > Clean 0.055',
          '11: Clean 0.077 > Clean 0.057',
        ],
        'synthetic/drill-low-ready-class.json': [
          '1: Clean 0.056 > Clean 0.056',
          '2: Clean 0.071 > Clean 0.055',
          '3: Clean 0.037 > Clean 0.033',
          '4: Clean 0.077 > Clean 0.067',
          '5: Clean 0.077 > Clean 0.067',
          '6: Clean 0.050 > Clean 0.033',
          '7: Clean 0.079 > Clean 0.067',
          '8: Clean 0.047 > Clean 0.032',
          '9: Clean 0.068 > Clean 0.064',
          '10: Clean 0.036 > Clean 0.037',
          '11: Clean 0.079 > Clean 0.067',
        ],
        'synthetic/drill-low-ready.json': [
          '1: Clean 0.069 > Clean 0.048',
          '2: Clean 0.045 > Clean 0.049',
          '3: Clean 0.039 > Clean 0.041',
          '4: Clean 0.078 > Clean 0.065',
          '5: Clean 0.077 > Clean 0.065',
          '6: Clean 0.037 > Clean 0.031',
          '7: Clean 0.036 > Clean 0.036',
          '8: Clean 0.079 > Clean 0.067',
          '9: Clean 0.045 > Clean 0.031',
          '10: Clean 0.036 > Clean 0.036',
          '11: Clean 0.079 > Clean 0.067',
        ],
        'synthetic/jerked-press.json': [
          '1: Jerked 18.931 (alarm) > Jerked 14.757 (alarm)',
        ],
        'synthetic/no-rotation.json': [
          '2: Clean 0.051 > Clean 0.016',
        ],
        'synthetic/press-wobble.json': [
          '1: Jerked 5.000 (alarm) > Jerked 5.000 (alarm)',
        ],
        'synthetic/trigger-first.json': [
          '1: Clean 0.073 > Clean 0.056',
        ],
        'synthetic/two-finger.json': [
          '1: Clean 0.039 > Clean 0.052',
        ],
      },
    },
  ],
};
