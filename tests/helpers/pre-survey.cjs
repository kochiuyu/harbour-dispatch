'use strict';
const assert = require('node:assert/strict');
const hash = text => require('node:crypto').createHash('sha256').update(text).digest('hex');

// Remove only the exact opt-in entry, then run all previous snapshot checks.
module.exports = html => {
  const entry = html.match(/<div id="surveyed-terrain"[\s\S]*?<\/script>\n/)[0];
  assert.equal(hash(entry),'bc39ae5d1ee3f4640daa9c547b4ad138fe098b89d0281a0fdfdbb3e44bfda23f');
  const parent = html.replace(entry,'');
  assert.equal(hash(parent),'1c1ac38941e11da61e67ef6c269da23919b3fb1c56a6af3a83a4aa1b790b1a7c');
  return parent;
};
