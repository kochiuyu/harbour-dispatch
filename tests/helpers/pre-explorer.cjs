'use strict';
// Verify the new Explorer references before replaying historical snapshots.
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const assert = require('node:assert/strict');
module.exports = html => {
  if (!html.includes('src="explorer.js?')) return html;
  function url(file) {
    const data = fs.readFileSync(path.join(__dirname, '../../dist', file));
    return file + '?v=' + createHash('sha256').update(data).digest('hex').slice(0,12);
  }
  for (const tag of ['<link rel="stylesheet" href="'+url('explorer.css')+'">',
                     '<script src="'+url('explorer-facades.js')+'"></script>',
                     '<script src="'+url('explorer-market.js')+'"></script>',
                     '<script src="'+url('explorer-peak.js')+'"></script>',
                     '<script src="'+url('explorer-detail.js')+'"></script>',
                     '<script src="'+url('explorer.js')+'"></script>']) {
    assert.equal(html.split(tag).length,2,tag);
    html = html.replace(tag,'');
  }
  assert.ok(html.includes(url('explorer-orbit.js')));
  return html.replace(url('explorer-orbit.js'),url('harbour-orbit.js'));
};
