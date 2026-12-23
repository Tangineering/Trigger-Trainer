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
  frozen: '0.20.0',
  changes: [],
};
