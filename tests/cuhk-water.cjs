const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {phrase}=require('../dist/language.js');

const ctx=vm.createContext({});
for(const name of ['flight-view','outdoor-data','north-data','airport-data','airport','territory-detail','outdoors']){
  vm.runInContext(readFileSync(path.join(__dirname,'../dist',name+'.js'),'utf8'),ctx);
}
const {shores}=vm.runInContext('HarbourOutdoorData',ctx);
const guide=vm.runInContext('HarbourOutdoors',ctx);
const ring=shores.areas.find(([kind,rings])=>kind==='water' && rings[0][0].join()==='463,2120')[1][0];

function inside(x,z){
  let hits=0;
  for(let i=1;i<ring.length;i++){
    const [a,b]=ring[i-1], [c,d]=ring[i];
    if((b>z)!==(d>z) && x<a+(c-a)*(z-b)/(d-b))hits++;
  }
  return hits%2===1;
}

test('the two translated Finder stops fall on the mapped lake, with the pond west of the Arched Bridge',()=>{
  assert.equal(ring.length,68); // OSM 33411938 v11, including closure.
  assert.deepEqual(ring[0],ring.at(-1));
  for(const [key,hk,cn] of [['lake-ad-excellentiam','未圓湖','未圆湖'],['pond-of-virtue','養德池','养德池']]){
    const p=guide.places['outdoor-'+key];
    const x=(p.x-50)*87,z=(p.y-50)*58;
    assert.ok(inside(x,z));
    assert.equal(p.recreationSite,true, 'aim the close 3D camera at water level');
    assert.equal(x<474,key==='pond-of-virtue');
    assert.equal(phrase(p.name,'zh-HK'),hk);
    assert.equal(phrase(p.name,'zh-CN'),cn);
  }
  assert.ok(!inside(487,2115),'shoreline preserves the central land projection');
  assert.ok(!inside(494,2210),'stadium stays dry');
});

test('terrain draws the mapped water below both original bridge paths',()=>{
  const lifts=[];
  ctx.HarbourRoadMesh={
    appendSurface(_v,_d,_h,_quad,_rgb,lift,material){if(material===55)lifts.push(lift)},
    appendDeck(_v,_d,_h,line,_width,lift){
      if(['474,2133','551,2168'].includes(line[0].join()))lifts.push(lift);
    }
  };
  guide.buildPublicSpaces([],{},()=>0,shores);
  assert.ok(lifts.filter(n=>n===.062).length>20);
  assert.deepEqual(lifts.slice(-2),[.078,.078]);
});
