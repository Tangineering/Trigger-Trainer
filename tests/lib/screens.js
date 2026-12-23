// Where each control of the page is. A test names a screen and a control, never a selector: when the page changes, change it here.
const slider = k => (k === 'volume' ? '#settingsOv' : '#advancedOv') + ` input[type=range][data-k="${k}"]`;
module.exports = {
  slider,
  start: { ov: '#startOv', go: '#startBtn', settings: '#startSettingsBtn', drill: '#drillBtn', how: '#howBtn', testSound: '#testSoundStart',
    volume: '#startOv input[data-k="volume"]', warning: '.loud', note: '#startNote', version: '#versionLine', update: '#updateNote', updateNow: '#updateBtn',
    title: '#startTitle', safety: '#safetyLine', left: '#handLeft', right: '#handRight', about: '#aboutBtn', links: '#startLinks a' },
  about: { ov: '#aboutOv', back: '#aboutBack', release: '#aboutVersion', disclaimer: '#disclaimer', privacy: '#privacy', links: '#about a[target]', instructor: '#instructorLink' },
  instructor: { app: '#app', title: '#title', qr: '#qr', address: '#address', problem: '#problem', rows: '#sign li', tiles: '#tiles a[href^="#"]', overview: '#toOverview', previous: '#toPrevious', next: '#toNext', trainer: '#toTrainer', card: '#toCard' },      // instructor.html
  card: { card: '#card', qr: '#qr', address: '#address', problem: '#problem', print: '#print', signs: '#toSigns', chips: '.chip', bar: '#bar', load: '#load' },      // card.html
  trainer: { stage: '#stage', dial: '#dial', pause: '#pauseBtn', downrange: '#downrangeBtn', motionFix: '#motionFixBtn', rec: '#recPill', command: '#commandText', region: '#command', info: '#infoText', panel: '#panel',
    debug: '#debug', frame: '#restZone', trigger: '#trigZone', blade: '#blade', breakMark: '#breakMark', guard: '#guardBar', flash: '#flash' },
  pause: { ov: '#pauseOv', info: '#pauseInfo', change: '#pauseChange', restart: '#pauseRestart', finish: '#pauseFinish', next: '#pauseNext', resume: '#pauseResume', how: '#pauseHow',
    settings: '#pauseSettings', fix: '#pauseFix' },
  next: { ov: '#nextOv', left: '#nextLeft', right: '#nextRight', back: '#nextBack', sound: '#nextSound', rec: '#nextRec', text: '#nextText' },
  settings: { ov: '#settingsOv', done: '#doneBtn', advanced: '#advancedBtn', changed: '#advChanged', testSound: '#testSoundSettings', volumeText: '#setVolumeOut',
    hand: v => `#setHand [data-v=${v}]`, sensitivity: v => `#setSens [data-v=${v}]`, flash: v => `#setFlash [data-v=${v}]`, choices: '#settings .seg button' },
  advanced: { ov: '#advancedOv', done: '#advDone', sub: '#advSub', tab: t => `#advTabs [data-tab=${t}]`, tabs: '#advTabs [data-tab]', panel: t => `#advanced [data-panel=${t}]`,
    rule180: v => `#setRule180 [data-v=${v}]`, axisMode: v => `#setAxisMode [data-v=${v}]`, debug: v => `#setDebug [data-v=${v}]`, flipV: '#flipV', flipH: '#flipH', center: '#axisZero',
    live180: '#live180', liveSensors: '#liveSensors', axisNotice: '#axisNotice', resetStats: '#resetStats', question: '#restoreAsk', restore: '#resetDefaults',
    label: '#recLabel', notes: '#recNotes', hint: '#recHint', record: '#recStart', save: '#recSave', recInfo: '#recInfo' },
  picker: { ov: '#drillOv', option: '#drillList .drillOpt', selected: '#drillList .sel .drillOpt', back: '#drillBack', run: id => `#drillList .drillOpt[data-id="${id}"]`, how: id => `#drillList .drillHow[data-id="${id}"]` },
  drill: { ov: '#drillPageOv', title: '#drillPageTitle', steps: '#drillSteps li', note: '#drillNote', go: '#drillGo', back: '#drillPageBack' },
  results: { ov: '#drillResOv', title: '#drillResTitle', verdict: '#drillResVerdict .v', second: '#drillResVerdict .v2', tip: '#drillResVerdict p', mark: '#drillResMarks .mark', details: '#drillResDetails',
    finish: '#drillResFinish', change: '#drillResChange', restart: '#drillResRestart' },
  details: { ov: '#detailsOv', of: '#detailsOf', rows: '#detailsRows > div', note: '#detailsNote', back: '#detailsBack' },
  summary: { ov: '#summaryOv', verdict: '#sumVerdict .v', alarms: '#sumVerdict .v2', tip: '#sumVerdict p', length: '#sumVerdict .soft', target: '#sumTarget', details: '#sumDetails', change: '#sumChange', next: '#sumNext',
    restart: '#sumRestart', resume: '#sumResume' },
  tutorial: { ov: '#tutorialOv', of: '#tutOf', done: '#tutDone', previous: '#tutPrev', next: '#tutNext', picture: '#tutPic', card: '#tutCard', title: '#tutStepTitle', text: '#tutBody', hear: '#tutHear' },
  load: { ov: '#loadOv', title: '#loadOv h1', reload: '#loadOv button' },
  rotate: { ov: '#rotateOv', back: '#rotateBack', art: '#rotateArt', lock: '#rotateLock' },
  motion: { ov: '#motionOv', title: '#motionTitle', sub: '#motionSub', steps: '#motionSteps', step: '#motionSteps li', message: '#motionAsk', back: '#motionBack', demo: '#motionDemo', reload: '#motionReload', train: '#motionTrain' },
};
// Every modal screen, for checks that go over all of them.
module.exports.OVERLAYS = ['start', 'about', 'pause', 'next', 'settings', 'advanced', 'summary', 'picker', 'drill', 'results', 'details', 'tutorial', 'rotate', 'motion'];
