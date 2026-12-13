// These two 2D-only hooks post-date the pinned pre-Sheung Yiu checks. Keep all other bytes protected.
const assert=require('node:assert/strict');
function previousChart(bytes){
  bytes=require('./pre-cuhk-water.cjs')('dist/outdoors.js',bytes);
  let src=require('./pre-tang-chung-ling.cjs').outdoors(bytes);
  for(const hook of ["      if(typeof HarbourSheungYiu!=='undefined')regional.push(HarbourSheungYiu.place);\n","    if(typeof HarbourSheungYiu!=='undefined')HarbourSheungYiu.draw(blocks,element);\n"]){
    assert.equal(src.split(hook).length,2);src=src.replace(hook,'');
  }
  return src;
}
module.exports=previousChart;
