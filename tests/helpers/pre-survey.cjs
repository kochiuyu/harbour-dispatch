'use strict';
const assert = require('node:assert/strict');
const hash = text => require('node:crypto').createHash('sha256').update(text).digest('hex');

// Remove only the exact opt-in entry, then run all previous snapshot checks.
module.exports = html => {
  html = require('./pre-museums.cjs').beforeTemple('host', require('./pre-lantau-hills.cjs').strip('host', html));
  const entry = html.match(/<div id="surveyed-terrain"[\s\S]*?<\/script>\n/)[0];
  assert.equal(hash(entry),'bc39ae5d1ee3f4640daa9c547b4ad138fe098b89d0281a0fdfdbb3e44bfda23f');
  const parent = html.replace(entry,'');
  assert.equal(hash(parent),'ebb5d18e0fb25d2baba9f88ca1dbc5c1e1427a45eec6fd041316ccb6dfa319a5');
  return parent;
};
