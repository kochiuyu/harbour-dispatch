const test=require('node:test');
const assert=require('node:assert/strict');
const rec=require('../dist/recreation-sites.js');
const art=require('../dist/urban-parks.js');
const {phrase}=require('../dist/language.js');

test('the recreation ground retains three football fields, one rugby field and two gateball courts',()=>{
  const site=rec.data['tai-hang-tung'];
  const kinds=site.areas.map(([k])=>k);
  assert.equal(kinds.filter(k=>k==='grass-football').length,3);
  assert.equal(kinds.filter(k=>k==='rugby').length,1);
  const ring=site.areas.find(([k])=>k==='gateball')[1][0];
  const strokes=[];
  rec.fieldSurface('gateball',ring,p=>strokes.push(p));
  assert.equal(strokes.length,8);
  assert.ok(site.lines.some(([k])=>k==='jog'));
  assert.ok(site.canopyTrees.length);
});

test('Shek O’s shoreline has a distinct sand strip, four towers and one continuous line of floats',()=>{
  const site=rec.data['shek-o-beach'];
  for(const kind of ['wet-sand','sand','barbecue','mini-golf'])assert.ok(site.areas.some(([k])=>k===kind));
  assert.equal(site.points.filter(([t])=>t==='lifeguard').length,4);
  const nets=site.lines.filter(([t])=>t==='floatline');
  assert.equal(nets.length,1);
  const floats=[];
  rec.floats(site,(face)=>floats.push(face));
  assert.ok(floats.length>80);
  assert.ok(floats.every(face=>face.every(([x,h,z])=>Number.isFinite(x+z)&&h>=0&&h<1)));
  assert.ok(require('../dist/shek-o-beach-buildings.json').tiles.length);
});

test('podium art and the waterfront descent use the same surface as the surveyed Tamar roof',()=>{
  const tamar=rec.data['tamar-park-deck'],ramp=rec.data['central-promenade-ramp'];
  assert.deepEqual(ramp.roof,tamar.roof);
  assert.equal(tamar.roof.height,11.2);
  assert.ok(tamar.roof.vertices.length>25);
  const ground=()=>.2;
  const y=rec.waterfrontFloor(tamar,ground)(0,0);
  assert.ok(Math.abs(y-.2-11.2*.022)<1e-9);
  const height=rec.waterfrontFloor(ramp,ground);
  assert.equal(height(-4002*.022,16943*.022),y);
  assert.ok(height(-4002*.022,16900*.022)>.2&&height(-4002*.022,16900*.022)<y);
  assert.equal(height(-4002*.022,16842*.022),.2);
  assert.ok(tamar.areas.some(([k])=>k==='amphitheatre'));
  assert.ok(tamar.areas.some(([k])=>k==='floating-deck'));
  assert.ok(tamar.areas.filter(([k])=>k==='tamar-water').length>=2);
  const upper=rec.data['central-promenade-deck'];
  assert.equal(upper.points.filter(([k])=>k==='lookout').length,4);
  assert.equal(upper.roof.height,7.7);
  const promenade=rec.data['central-promenade'];
  assert.ok(promenade.areas.some(([k])=>k==='culture-plaza'));
  assert.ok(promenade.areas.some(([k])=>k==='pet-garden'));
});

test('the Wan Chai quay follows both linked walking ways, with open pavilions and a separate plaza floor',()=>{
  const west=rec.data['wan-chai-west'],east=rec.data['wan-chai-pierside'];
  const ways=west.lines.filter(([kind])=>kind==='promenade-route').map(([,path])=>path);
  assert.equal(ways.length,2);
  assert.deepEqual(ways[0].at(-1),ways[1][0]);
  const length=ways.flatMap(path=>path.slice(1).map(([x,z],i)=>Math.hypot(x-path[i][0],z-path[i][1])))
    .reduce((s,d)=>s+d,0);
  assert.ok(length>545&&length<565);
  assert.ok(west.points.some(([k])=>k==='play-berm'));
  assert.equal(east.areas.filter(([k])=>k==='picture-frame').length,6);
  assert.ok(east.lines.some(([k])=>k==='quay-rail'));
  const gains=new Set();
  art.parkLandmarks('wan-chai-pierside',east,(p,ink)=>{if(ink==='#a2a9a5')p.forEach(([,h])=>gains.add(h))});
  assert.ok([...gains].some(h=>h>3.5));
  const central=rec.data['central-promenade'];
  const measure=kind=>{
    const ring=central.areas.find(([k])=>k===kind)[1][0];
    return Math.abs(ring.slice(1).reduce((s,[x,z],i)=>s+x*ring[i][1]-z*ring[i][0],0))/2;
  };
  assert.ok(measure('plaza-stage')>500&&measure('plaza-stage')<550);
  assert.ok(measure('culture-plaza')>6*measure('plaza-stage'));
  assert.equal(rec.sites.filter(s=>s.id==='central-culture-plaza').length,1);
  assert.ok(rec.guides.find(([id])=>id==='wan-chai-promenade')[1].includes('central-culture-plaza'));
  assert.ok(rec.guides.find(([id])=>id==='central-promenade')[1].includes('outdoor-hong-kong-observation-wheel'));
});

test('each recreation destination is translated and all baked facilities reach the chart and 3D renderer',()=>{
  const ground={},roofs={},nodes=[];
  art.chart(ground,(tag,attrs,parent)=>{const n={tag,attrs,parent};nodes.push(n);return n},roofs);
  // The two decks and pavilion must paint over the Tolo shore paths.
  const shoreNodes=[];
  require('../dist/cuhk-lakeside').chart((tag,attrs,parent)=>{
    const n={tag,attrs,parent};shoreNodes.push(n);return n;
  },ground);
  for(const [key,site] of Object.entries(rec.data)){
    const g=nodes.find(n=>n.attrs['data-urban-park']===key);
    assert.equal(g.parent,site.roof?roofs:ground);
    // A roof-only footprint needs one surveyed chart outline, not a duplicate facility slab.
    if(site.chartLayer==='tolo-shores'){
      const shore=shoreNodes.find(n=>n.attrs['data-cuhk-lakeside']===key);
      assert.equal(shore.parent,ground);
      assert.ok(shoreNodes.some(n=>n.parent===shore&&n.tag==='path'&&n.attrs.d));
    }else if(!site.areas.length&&site.chartRoofPlan?.length){
      assert.equal(nodes.filter(n=>n.parent===roofs&&n.attrs['data-roof-plan']===key).length,site.chartRoofPlan.length);
    }else assert.ok(nodes.some(n=>n.parent===g&&n.attrs['data-facility']));
    for(const [kind,rings] of site.areas){
      assert.ok(art.styles[kind],kind);
      art.parkStructure(kind,rings[0],p=>assert.ok(p.flat().every(Number.isFinite)));
    }
    for(const [kind,coords] of site.lines){
      assert.ok(art.lineStyles[kind],kind);
      for(let i=1;i<coords.length;i++)assert.notDeepEqual(coords[i],coords[i-1]);
    }
    art.parkLandmarks(key,site,p=>assert.ok(p.flat().every(Number.isFinite)));
  }
  assert.equal(new Set(rec.sites.map(s=>s.id)).size,rec.sites.length);
  for(const site of rec.sites)for(const lang of ['zh-HK','zh-CN']){
    assert.notEqual(phrase(site.name,lang),site.name);
    assert.notEqual(phrase(site.detail,lang),site.detail);
  }
});

test('Tai Tam Tuk memorial adds one attributed chart point, with no terrain or monument geometry',()=>{
  const id='tai-tam-tuk-memorial-stone',sites=rec.heritageSites.filter(x=>x.id===id);
  assert.equal(sites.length,1);
  const p=sites[0];assert.deepEqual(p.point,[1812.58,21279.94]);
  assert.deepEqual(p.point,[+(840924.4777254467-839111.8957254).toFixed(2),+(832867.418826-811587.4748125352).toFixed(2)]);
  assert.deepEqual(Object.keys(p).sort(),['chartOnly','detail','detailZoom','id','name','point','zoom']);
  assert.equal(p.chartOnly,true);assert.equal(rec.chartLandmark(id,()=>assert.fail('Do not create a monument polygon')),false);
  assert.equal(phrase(p.name,'zh-HK'),'大潭篤水塘紀念碑');
  assert.equal(phrase(p.name,'zh-CN'),'大潭笃水塘纪念碑');
  assert.match(p.detail,/1918.*not the nearby valve house.*Antiquities and Monuments Office/);
  assert.match(phrase(p.detail,'zh-HK'),/1918年落成.*並非附近的水掣房.*古物古蹟辦事處/);
  assert.match(phrase(p.detail,'zh-CN'),/1918年竣工.*并非附近的阀门房.*古物古迹办事处/);
});
