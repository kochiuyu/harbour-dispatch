const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const region=require('../dist/estuary-map.js');
const terrain=require('../dist/estuary-terrain.json');
const {airports}=require('../dist/estuary-airfields.json');
const base=require('../dist/terrain-data.json');
const camera=require('../dist/flight-view.js');
const language=require('../dist/language.js');

test('both airport markers are centred in the existing metre projection at different aspect ratios',()=>{
  for(const [code,airport] of Object.entries(airports)){
    assert.deepEqual(region.sites[code].point,airport.point);
    const [east,south]=airport.point,pose={x:50+east/87,y:50+south/58,zoom:1,lift:0};
    for(const [w,h,angle] of [[1100,450,0],[360,560,32]]){
      const c=camera.mapCamera(pose,0,{...pose,zoom:1.55,angle,regionalLimits:region.limits},w,h);
      assert.ok(Math.hypot(...c.project(east,south).map((v,i)=>v-[w/2,h/2][i]))<1e-8);
    }
    for(const lang of ['zh-HK','zh-CN']){
      for(const label of [region.sites[code].name,region.sites[code].detail,'Pearl River airports'])
        assert.notEqual(language.phrase(label,lang),label);
    }
  }
});

test('adding regional navigation keeps the Hong Kong overview centred at its existing scale',()=>{
  const {bounds,overviewZoom}=camera;
  const centre={x:(bounds.west+bounds.east)/2,y:(bounds.north+bounds.south)/2,angle:0,zoom:overviewZoom};
  const pose={...centre,lift:0,zoom:1};
  for(const [w,h] of [[1200,410],[375,550]]){
    const expected=camera.mapCamera(pose,0,centre,w,h);
    const actual=camera.mapCamera(pose,0,{...centre,regionalLimits:region.limits},w,h);
    assert.deepEqual([actual.x,actual.y,actual.scale],[expected.x,expected.y,expected.scale]);
  }
});

test('the two local airfields carry mapped runway polygons and traceable surfaces',()=>{
  for(const [code,expected] of [['SZX',['15/33','16L/34R','16R/34L']],['MFM',['16/34']]]){
    const field=airports[code];
    assert.deepEqual([...new Set(field.features.filter(f=>f.kind==='runway').map(f=>f.ref))].sort(),expected);
    assert.deepEqual(new Set(field.features.map(f=>f.kind)),new Set(['runway','taxiway','apron','terminal']));
    assert.ok(field.land.length&&field.features.every(f=>Number.isInteger(f.osm)&&f.tri.length>=3));
    for(const feature of field.features){
      const points=feature.rings.flat();
      assert.ok(feature.tri.every(i=>i>=0&&i<points.length));
    }
    assert.deepEqual([...new Set(field.features.filter(f=>f.axis?.length>=2).map(f=>f.ref))].sort(),expected);
    const mesh=region.airfieldMesh(field,()=>.12+field.elevation*.029);
    assert.ok(mesh.length>1000&&mesh.length%21===0&&mesh.every(Number.isFinite));
  }
});

test('the extension meets the Hong Kong mesh and gives each airport a land surface',()=>{
  assert.deepEqual(terrain.frame,region.frame);
  assert.ok(terrain.tiles.some(tile=>tile.shoreCells?.length));
  for(const tile of terrain.tiles.filter(tile=>tile.shoreCells)){
    assert.equal(tile.shoreVertices.length%18,0);
    assert.ok(tile.shoreCells.every(i=>Number.isInteger(i)&&i>=0&&i<(tile.rows-1)*(tile.cols-1)));
  }
  const grid=Buffer.from(base.cells,'base64'),samples=new Map();
  for(const tile of terrain.tiles){
    assert.ok(tile.cols*tile.rows<65536);
    const h=Buffer.from(tile.decimetres,'base64');
    assert.equal(h.length,tile.cols*tile.rows*2);
    const [l,t,r,b]=tile.frame;
    for(let j=0;j<tile.rows;j++)for(let i=0;i<tile.cols;i++){
      if(i!==0&&j!==0&&i!==tile.cols-1&&j!==tile.rows-1)continue;
      const x=l+i*100,z=t+j*100,key=Math.round(x)+','+Math.round(z);
      const value=h.readInt16LE(2*(j*tile.cols+i));
      if(samples.has(key))assert.equal(value,samples.get(key));else samples.set(key,value);
      const col=Math.round((x*.022-base.x0)/base.step),row=Math.round((z*.022-base.z0)/base.step);
      if(col<0||row<0||col>=base.cols||row>=base.rows)continue;
      const k=(row*base.cols+col)*4,shore=(grid[k+2]-128)*2;
      const metres=shore<=0?-10:grid.readUInt16LE(k)*Math.min(1,shore/32);
      assert.ok(Math.abs(value/10-metres)<=.051);
    }
    for(const field of Object.values(airports)){
      const [x,z]=field.point;
      if(x<l||z<t||x>r||z>b)continue;
      const k=Math.round((z-t)/100)*tile.cols+Math.round((x-l)/100);
      assert.ok(h.readInt16LE(2*k)>=0);
    }
  }
});

test('the hosted and standalone desk package both regional data files',()=>{
  const read=file=>fs.readFileSync(path.join(__dirname,'../dist',file),'utf8');
  const hosted=read('explore.html'),offline=read('Harbour-Dispatch-Split-Shift.html');
  for(const file of ['estuary-airfields','estuary-terrain']){
    assert.ok(hosted.includes('data-src="'+file+'.json?v='));
    const inline=offline.match(new RegExp('id="offline-'+file+'">([^<]+)</script>'));
    assert.ok(inline);
    assert.deepEqual(JSON.parse(inline[1]),require('../dist/'+file+'.json'));
  }
});


test('Explorer night lighting covers both the estuary backdrop and airport features',()=>{
  const css=fs.readFileSync(path.join(__dirname,'../dist/ui.css'),'utf8');
  for(const name of ['#estuary-chart','.estuary-airfield']){
    assert.ok(css.split('}').some(rule=>rule.includes('.explorer-night[data-orbit=false]')&&rule.includes(name)&&rule.includes('brightness(')));
  }
});
