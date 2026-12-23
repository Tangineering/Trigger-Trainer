// Where each control of the page is. A test names a screen and a control, never a selector: when the page changes, change it here.
const slider = k => `#settingsOv input[type=range][data-k="${k}"]`;
module.exports = {
  slider,
  start: { ov: '#startOv', go: '#startBtn', settings: '#startSettingsBtn', drill: '#drillBtn', how: '#howBtn', testSound: '#testSoundStart',
    volume: '#startOv input[data-k="volume"]', warning: '.loud', note: '#startNote', version: '#versionLine', release: '#startVersion', update: '#updateNote', updateNow: '#updateBtn', tip: '#startOv p.tip' },
  trainer: { stage: '#stage', target: '#target', settings: '#gear', downrange: '#downrangeBtn', rec: '#recPill', status: '#status', drillLine: '#drillLine', dirLine: '#dirLine',
    lastShot: '#lastShot', stats: '#stats', warning: '#warnLine', sound: '#soundNotice', banner: '#motionBanner', bannerHead: '#motionHead', bannerFix: '#motionFix',
    debug: '#debug', frame: '#restZone', trigger: '#trigZone', blade: '#blade', triggerLabel: '#trigZone .label', guard: '.z.guard', flash: '#flash' },
  settings: { ov: '#settingsOv', resume: '#doneBtn', finish: '#finishBtn', restore: '#resetDefaults', hand: '#hand', sensitivity: '#sensitivity', axisMode: '#axisMode',
    axisNotice: '#axisNotice', motion: '#motionSection', shotFlash: '#shotFlashChk', firstSliders: '#sliders1', otherSliders: '#sliders4', recorder: '#recSection',
    label: '#recLabel', notes: '#recNotes', record: '#recStart', save: '#recSave', recInfo: '#recInfo' },
  picker: { ov: '#drillOv', list: '#drillList', option: '#drillList .drillOpt', selected: '#drillList .drillOpt.sel', diagram: '#drillDiagram', how: '#drillHow',
    choose: '#drillChoose', cancel: '#drillCancelBtn' },
  results: { ov: '#drillResOv', title: '#drillResTitle', rows: '#drillResRows tr', cells: '#drillResRows td', again: '#drillAgain', change: '#drillChange' },
  summary: { ov: '#summaryOv', rows: '#sumRows', plotNote: '#sumPlotNote', back: '#sumBack', newSession: '#sumNew' },
  tutorial: { ov: '#tutorialOv', of: '#tutOf', skip: '#tutSkip', back: '#tutBack', next: '#tutNext', dots: '#tutDots', picture: '#tutPic', title: '#tutStepTitle', hear: '#tutHear' },
  load: { ov: '#loadOv', title: '#loadOv h1', reload: '#loadOv button' },
  rotate: { ov: '#rotateOv', back: '#rotateBack' },
};
// Every modal screen, for checks that go over all of them.
module.exports.OVERLAYS = ['start', 'settings', 'summary', 'picker', 'results', 'tutorial', 'rotate'];
