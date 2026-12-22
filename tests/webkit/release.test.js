// The way from one release to the next in WebKit, the browser engine of Safari: the same tests as in Chromium.
process.env.TDT_ENGINE = 'webkit';
require('../browser/release.test.js');
