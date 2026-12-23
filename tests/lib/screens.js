// Where each control of the page is. A test names a screen and a control, never a selector: when the page changes, change it here.
const slider = k => `#settingsOv input[type=range][data-k="${k}"]`;
module.exports = {
  slider,
  start: { ov: '#startOv', go: '#startBtn', settings: '#startSettingsBtn', drill: '#drillBtn', how: '#howBtn', testSound: '#testSoundStart',
    volume: '#startOv input[data-k="volume"]', warning: '.loud', note: '#startNote', version: '#versionLine', update: '#updateNote', updateNow: '#updateBtn',
    title: '#startTitle', safety: '#safetyLine', left: '#handLeft', right: '#handRight', about: '#aboutBtn', links: '#startLinks a' },
  about: { ov: '#aboutOv', back: '#aboutBack', release: '#aboutVersion', disclaimer: '#disclaimer', privacy: '#privacy', links: '#about a' },
  trainer: { stage: '#stage', dial: '#dial', pause: '#pauseBtn', downrange: '#downrangeBtn', motionFix: '#motionFixBtn', rec: '#recPill', command: '#commandText', region: '#command', info: '#infoText', panel: '#panel',
    debug: '#debug', frame: '#restZone', trigger: '#trigZone', blade: '#blade', breakMark: '#breakMark', guard: '#guardBar', flash: '#flash' },
  pause: { ov: '#pauseOv', info: '#pauseInfo', change: '#pauseChange', restart: '#pauseRestart', finish: '#pauseFinish', next: '#pauseNext', resume: '#pauseResume', how: '#pauseHow',
    settings: '#pauseSettings', fix: '#pauseFix' },
  settings: { ov: '#settingsOv', done: '#doneBtn', restore: '#resetDefaults', hand: '#hand', sensitivity: '#sensitivity', axisMode: '#axisMode',
    axisNotice: '#axisNotice', shotFlash: '#shotFlashChk', debug: '#debugChk', firstSliders: '#sliders1', otherSliders: '#sliders4', recorder: '#recSection', live180: '#live180',
    label: '#recLabel', notes: '#recNotes', record: '#recStart', save: '#recSave', recInfo: '#recInfo' },
  picker: { ov: '#drillOv', option: '#drillList .drillOpt', selected: '#drillList .sel .drillOpt', back: '#drillBack', run: id => `#drillList .drillOpt[data-id="${id}"]`, how: id => `#drillList .drillHow[data-id="${id}"]` },
  drill: { ov: '#drillPageOv', title: '#drillPageTitle', steps: '#drillSteps li', note: '#drillNote', go: '#drillGo', back: '#drillPageBack' },
  results: { ov: '#drillResOv', title: '#drillResTitle', rows: '#drillResRows tr', cells: '#drillResRows td', again: '#drillAgain', change: '#drillChange' },
  summary: { ov: '#summaryOv', rows: '#sumRows', plotNote: '#sumPlotNote', back: '#sumBack', newSession: '#sumNew' },
  tutorial: { ov: '#tutorialOv', of: '#tutOf', skip: '#tutSkip', back: '#tutBack', next: '#tutNext', dots: '#tutDots', picture: '#tutPic', title: '#tutStepTitle', hear: '#tutHear' },
  load: { ov: '#loadOv', title: '#loadOv h1', reload: '#loadOv button' },
  rotate: { ov: '#rotateOv', back: '#rotateBack', art: '#rotateArt', lock: '#rotateLock' },
  motion: { ov: '#motionOv', title: '#motionTitle', sub: '#motionSub', steps: '#motionSteps', step: '#motionSteps li', message: '#motionAsk', back: '#motionBack', demo: '#motionDemo', reload: '#motionReload', train: '#motionTrain' },
};
// Every modal screen, for checks that go over all of them.
module.exports.OVERLAYS = ['start', 'about', 'pause', 'settings', 'summary', 'picker', 'drill', 'results', 'tutorial', 'rotate', 'motion'];
