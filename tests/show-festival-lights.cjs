const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const studies=require('../dist/teaching-studies.js');
const cbd=require('../dist/cbd-buildings.json');

test('seasonal lighting follows a valid frame, even with no drones, and clears for ordinary weather',()=>{
  const standby={shore:1,tone:'pad',fog:.6,lights:[]};
  for(const [festival,id] of [['christmasday',1],['newyear',2],['lunar_new_year_1st',3],
    [null,0],['unlisted',0],[undefined,0],['__proto__',0]]){
    assert.ok(studies.setPerformanceFrame({...standby,festival}));
    assert.equal(studies.festivalLighting,id);
  }
  assert.ok(studies.setPerformanceFrame({...standby,festival:'newyear'}));
  assert.equal(studies.setPerformanceFrame({...standby,fog:2}),false);
  assert.equal(studies.festivalLighting,2);
});

test('every selected festival panel is confined to the exterior walls of one mapped building',()=>{
  const code=fs.readFileSync(require.resolve('../dist/harbour-orbit.js'),'utf8');
  const start=code.indexOf('  const festivalSites='),end=code.indexOf('  function cityBlocks(',start);
  assert.ok(start>=0&&end>start);
  const {festivalSites,festivalWall}=vm.runInNewContext(code.slice(start,end)+';({festivalSites,festivalWall})');
  const matched=new Set();
  for(const tile of cbd.tiles)for(const layer of ['skyline','detail']){
    const bytes=Buffer.from(tile[layer],'base64');let i=0;
    const word=()=>{const n=bytes.readInt16LE(i);i+=2;return n};
    while(i<bytes.length){
      const height=word()*.0022;word();
      const rings=word(),count=word(),indices=word(),lengths=Array.from({length:rings},word);
      const base=Array.from({length:count},()=>[word()*.022,0,word()*.022]);i+=indices*2;
      const east=base.reduce((a,p)=>a+p[0],0)/(.022*count),south=base.reduce((a,p)=>a+p[2],0)/(.022*count);
      const verts=[];festivalWall(verts,base,lengths[0],height,height,east,south);
      if(!verts.length)continue;
      const key=festivalSites.findIndex(([x,z,h])=>Math.abs(east-x)<2&&Math.abs(south-z)<2&&Math.abs(height/.022-h)<.12);
      assert.ok(key>=0&&!matched.has(key));matched.add(key);
      let minU=Infinity,maxU=-Infinity;
      for(let n=0;n<verts.length;n+=7){
        const [x,y,z,u,v,size,material]=verts.slice(n,n+7);
        assert.ok(base.slice(0,lengths[0]).some(p=>p[0]===x&&p[2]===z));
        assert.ok(y>=0&&y<=height&&Math.abs(v)<=1.00001&&size>0);
        assert.equal(material,-3);minU=Math.min(minU,u);maxU=Math.max(maxU,u);
      }
      assert.ok(minU<-.50&&maxU>.50,'panel spans its wall, site '+key);
    }
  }
  assert.equal(matched.size,festivalSites.length);
});
