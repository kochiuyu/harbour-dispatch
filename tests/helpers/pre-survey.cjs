'use strict';
const assert = require('node:assert/strict');
const hash = text => require('node:crypto').createHash('sha256').update(text).digest('hex');

// Remove only the exact opt-in entry, then run all previous snapshot checks.
module.exports = html => {
  const entry = html.match(/<div id="surveyed-terrain"[\s\S]*?<\/script>\n/)[0];
  assert.equal(hash(entry),'8c536e222aed49ac7a45a6098eaa5996c9c87485add312058a622a82c270050d');
  const parent = html.replace(entry,'');
  assert.equal(hash(parent),'f653c66fbbb8ec7f62e5ea3aff354b06f2af325a33b0016da2ca332b49c19689');
  return parent;
};
