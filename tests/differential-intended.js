// What the working copy of the engine may do differently from the frozen engine (tests/fixtures/engine-frozen.js).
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
  frozen: '0.21.0',
  changes: [
    {
      why: 'WQ-087, D-192, D-193: a trigger finger that slides 20% deep into the frame strip counts on the frame; the logs that differ go on differently from there',
      paths: ['exports.K.SLIDE_IN_FRACTION', 'events.sequence', 'frames.onRest', 'frames.restContact', 'frames.pull', 'frames.fired', 'frames.traceLength',
        'frames.devOff', 'frames.alarm', 'frames.drillFree', 'frames.drillPhase', 'packed.length', 'packed.trigOn*', 'packed.trigOff*', 'packed.shot*',
        'packed.reset*', 'packed.alarmStart*', 'packed.alarmStop*', 'packed.ok*', 'packed.armed[]', 'packed.downrange*', 'packed.drillBeep*',
        'packed.drillCue*', 'packed.drillEnd*', 'packed.drillCancel[]', 'state.drill.alarms', 'state.drill.reps[].alarms', 'state.drill.reps[].withAlarm',
        'state.drillRuns[].beepT', 'state.drillRuns[].total', 'state.drillRuns[].reps[].startT', 'state.drillRuns[].reps[].beepT', 'state.drillRuns[].reps[].time'],
      shots: {},      // no recording changes
    },
  ],
};
