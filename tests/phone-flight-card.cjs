const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const css = fs.readFileSync(path.join(root, 'dist/ui.css'), 'utf8');
const play = fs.readFileSync(path.join(root, 'dist/play.js'), 'utf8');

test('phone Simple keeps Pause and Skip off the route only while the drone is flying', () => {
  const start = css.indexOf('@media (max-width: 700px) {\n  /* The brand yields space');
  const end = css.indexOf('\n}\n', start);
  const phone = css.slice(start, end);
  assert.match(phone, /#flight-controls \{\s*position: absolute/);
  assert.match(phone, /\.console\[data-airborne=true\] #flight-controls \{\s*position: static/);
  assert.match(phone, /\.console\[data-airborne=true\] #flight-controls button \{[^}]*background: #183f37/);
  assert.match(phone, /\.console\[data-airborne=true\] \.flight-head \{\s*min-height: 0/);
  assert.doesNotMatch(css.slice(0, start), /data-airborne=true\] #flight-controls/);
  assert.match(play, /phoneSimpleDesk\(\)&&flying\?\$\('flight-tracker'\):flightControlHome/);
  assert.match(play, /function framePhoneCoast\(\)\{\s*\/\* peak-show-orbit \*\/if\(peakShow\)return;\s*\/\* \/peak-show-orbit \*\/if\(!phoneCoastLock\|\|!phoneSimpleDesk\(\)\|\|flying\|\|map\.onboard\)return/);
  assert.match(play, /const wantFollow=phoneSimpleDesk\(\)\?0:Number\(book\.camera==='follow'\)/);
});
