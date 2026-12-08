const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const site=require('../dist/lai-chi-wo.js');
const data=require('../dist/lai-chi-wo-data.js');
const parks=require('../dist/urban-parks.js');
const {phrase}=require('../dist/language.js');

test('Lai Chi Wo retains only the surveyed gate and the nearby measured roof blocks',()=>{
  assert.equal(data.length,27);
  assert.equal(new Set(data.map(r=>r[0])).size,27);
  const gate=data.find(r=>r[0]===334424);
  assert.deepEqual(gate.slice(1,3),[7.2,11.8]);
  assert.deepEqual(gate[3][0],[5697.37,-10137.97]);
  const p=parks.scenery[site.village],faces=[];
  parks.parkLandmarks(site.village,p,(f,c,lift,anchor)=>faces.push({f,anchor}));
  assert.ok(faces.length>300&&faces.every(({f,anchor})=>f.flat().every(Number.isFinite)&&anchor.length===2));
  assert.equal(p.areas.length,27);
  assert.ok(p.lines.every(([kind])=>kind==='lai-chi-wo-wall'));
  const [a,b]=[p.lines[0][1].at(-1),p.lines[1][1][0]];
  assert.ok(Math.hypot(a[0]-b[0],a[1]-b[1])>4);
});

test('DTM correction changes only the intended grid locations in the Lai Chi Wo valley',()=>{
  const g={x0:-979.89783,z0:-406.56583,step:2.2,cols:805,rows:544};
  const n=g.cols*g.rows,a=new Float64Array(n),c=new Int16Array(n).fill(35);
  site.applyGrade({...g,z0:g.z0+1},a,c);
  assert.equal(a.findIndex(v=>v!==0),-1,'other grid should be unchanged');
  site.applyGrade(g,a,c);
  assert.equal(a.filter(x=>x!==0).length,16);
  assert.equal(a[83*g.cols+502],.12+.029*12);
  assert.equal(a[83*g.cols+503],.12+.029*6);
  assert.equal(a[84*g.cols+503],.12+.029*5);
  assert.equal(a[86*g.cols+501],0);
});

test('both bookmarks are translated and the build registers the same source modules online and offline',()=>{
  for(const [i,location] of site.sites.entries()){
    assert.equal(phrase(location.name,'zh-HK'),i?'荔枝窩東門':'荔枝窩');
    assert.equal(phrase(location.name,'zh-CN'),i?'荔枝窝东门':'荔枝窝');
    assert.match(phrase(location.detail,'zh-HK'),/地政總署/);
    assert.match(phrase(location.detail,'zh-CN'),/地政总署/);
  }
  const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf-8');
  const assets=['lai-chi-wo-data.js','lai-chi-wo.js'];
  for(const file of ['dist/index.html','build_offline.py'])for(const asset of assets)
    assert.ok(read(file).includes(asset),file);
});

test('the Lai Chi Wo chart paints surveyed house outlines, higher overlaps last, without mesh seams',()=>{
  const roof={},plans=[],shapes=[];
  parks.chart({},(tag,attrs,parent)=>{
    if(attrs['data-roof-plan']===site.village)plans.push({attrs,parent});
    if(parent===roof&&attrs['data-park-detail']==='landmark')shapes.push(attrs);
    return {};
  },roof);
  const ordered=data.filter(([id])=>id!==334424).sort((a,b)=>a[2]-b[2]||a[0]-b[0]);
  assert.equal(plans.length,26);
  assert.deepEqual(plans.map(({attrs})=>attrs['data-roof-id']),ordered.map(row=>row[0]));
  for(const [i,{attrs,parent}] of plans.entries()){
    const ring=ordered[i][3];
    assert.equal(parent,roof);
    assert.equal(attrs['fill-rule'],'evenodd');
    assert.equal(attrs.d,'M'+ring.map(([x,z])=>[x.toFixed(1),z.toFixed(1)].join(',')).join('L')+'Z');
  }
  // This point is inside both surveyed 67950 (16.4 mPD) and 67948 (16.5 mPD).
  const inside=(ring,x,z)=>ring.reduce((hit,[a,b],i)=>{
    const [c,d]=ring[(i+1)%ring.length];
    return (b>z)!==(d>z)&&x<a+(z-b)*(c-a)/(d-b)?!hit:hit;
  },false);
  const ids=plans.map(({attrs})=>attrs['data-roof-id']);
  for(const id of [67950,67948])
    assert.ok(inside(data.find(r=>r[0]===id)[3],5651.8068,-10122.1770),String(id));
  assert.ok(ids.indexOf(67950)<ids.indexOf(67948),'higher surveyed roof covers lower roof at overlap');
  assert.ok(!shapes.some(a=>a.d.includes('5651.')&&['#696d64','#565d57','#778078','#5c6961','#646a68','#555d5a'].includes(a.fill)),
    'house meshes must not also paint over the clean SVG plans');
  assert.ok(shapes.some(a=>a.fill==='#53635c'&&a.d.includes('569')),'retain the traditional gate roof');
});
