'use strict';
const assert = require('node:assert/strict');
const hash = text => require('node:crypto').createHash('sha256').update(text).digest('hex');

// Remove only the exact opt-in entry, then run all previous snapshot checks.
module.exports = html => {
  const entry = html.match(/<div id="surveyed-terrain"[\s\S]*?<\/script>\n/)[0];
  assert.equal(hash(entry),'79ab1352c4a5bb899c45e02dc35fcb8ca952c8c5034b6bee227a2117cadb21ff');
  const parent = html.replace(entry,'');
  assert.equal(hash(parent),'1c1ac38941e11da61e67ef6c269da23919b3fb1c56a6af3a83a4aa1b790b1a7c');
  return parent;
};
