// What the page may read of an engine between two calls.
(E => {
  'use strict';

  /** One read-only object for the life of the engine: each field reads the present state, so a frame allocates nothing. The
   *  lists (shots, trace, drillRuns), tally, touches and axisEst are those of the engine: read them, never change or keep them.
   *  The names are those of the state where the value is the same. docs/ARCHITECTURE.md lists the fields. */
  function createView(st, { muzzleBack, muzzleDeg, extraFinger, triggerOnFrame, shotOnTouch }) {
    const traced = () => (st.trig && st.trig.trace.length ? st.trig : st.lastTrace);
    return Object.freeze({
      // finger
      get armed() { return st.armed; },
      get onRest() { return st.onRest; },
      get restContact() { return st.restContact; },
      get onTrigger() { return !!st.trig; },
      get pull() { return st.trig ? st.trig.pull : 0; },
      get fired() { return !!st.trig && st.trig.fired; },
      get shotOnTouch() { return shotOnTouch(); },
      get triggerOnFrame() { return triggerOnFrame(); },
      get inPress() { return st.inPress; },
      get ignored() { return st.ignored.size; },
      get extraFinger() { return extraFinger(); },
      get touches() { return st.touches; },
      // alarms
      get alarmActive() { return st.alarmActive; },
      get alarmReason() { return st.alarmReason; },
      get muzzleBack() { return muzzleBack(); },
      get violations() { return st.violations; },
      get breaks180() { return st.breaks180; },
      get drillFree() { return st.drillFree; },
      // motion
      get refSet() { return st.refSet; },
      get dev180() { return st.dev180; },
      get muzzleDeg() { return muzzleDeg(); },
      get devOff() { return st.devOff; },
      get aimH() { return st.aimH; },
      get aimV() { return st.aimV; },
      get rotEMA() { return st.rotEMA; },
      get linEMA() { return st.linEMA; },
      get motionEvents() { return st.motionEvents; },
      get axisEst() { return st.axisEst; },
      // shots
      get shots() { return st.shots; },
      get tally() { return st.tally; },
      get trace() { const tr = traced(); return tr ? tr.trace : null; },
      get traceBreak() { const tr = traced(); return tr ? tr.breakIdx : -1; },
      get drillRuns() { return st.drillRuns; },
      get tickT() { return st.lastTickT; },
    });
  }

  Object.assign(E, { createView });
})(globalThis.TDT_PARTS = globalThis.TDT_PARTS || {});
(globalThis.TDT_LOADED = globalThis.TDT_LOADED || {})['engine/view.js'] = '1.0.0';   // written by scripts/stamp.js
