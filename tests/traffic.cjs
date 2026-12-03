const test=require('node:test');
const assert=require('node:assert/strict');
const {lanes,fleet,position}=require('../dist/traffic.js');

test('Tolo Highway has two continuous, oppositely directed carriageways',()=>{
  assert.equal(lanes.length,2);
  const separation=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  for(let i=0;i<2;i++){
    const lane=lanes[i], opposite=lanes[1-i];
    assert.ok(lane.length>11000 && lane.length<11300);
    assert.ok(separation(lane.points[0],opposite.points.at(-1))<45);
    assert.ok(lane.distances.slice(1).every((d,j)=>d>lane.distances[j]));
  }
});
test('vehicles follow bends at lane speed and wrap at the end of their carriageway',()=>{
  for(const v of fleet){
    const lane=v.lane, i=Math.floor(lane.points.length/2);
    const t=(lane.distances[i]-v.offset+lane.length)/v.speed;
    const bend=position(v,t), after=position(v,t+.05), end=position(v,(lane.length-v.offset)/v.speed);
    assert.ok(Math.hypot(bend.x-lane.points[i][0],bend.z-lane.points[i][1])<1e-7);
    assert.ok(Math.abs(Math.hypot(after.x-bend.x,after.z-bend.z)-v.speed*.05)<1e-7);
    assert.ok(end.size<1e-7);
  }
});
