const {test}=require('node:test');
const assert=require('node:assert/strict');
const data=require('../dist/highway-data.js');
const {places,routeId,terrainTiles,deckRise,diagramUrl}=require('../dist/highways.js');
const {phrase}=require('../dist/language.js');
const {appendDeck}=require('../dist/road-mesh.js');

test('all numbered routes, unnumbered highways and mapped junctions have reachable guide entries',()=>{
  for(let route=1;route<=10;route++){
    const key=routeId(route);
    assert.equal(places[key].route,route);
    assert.ok(data.segments.some(s=>s.routes.includes(route)&&!s.ramp&&!s.pending));
    assert.ok(data.exits.some(e=>e.routes.includes(route)));
    for(const lang of ['zh-HK','zh-CN'])assert.notEqual(phrase(places[key].name,lang),places[key].name);
  }
  for(const id of ['other-heung-yuen-wai-highway','other-hiram-s-highway','other-ma-wan-road',
                    '8-tsing-ma-bridge','8-stonecutters-bridge','9-tolo-highway','10-shenzhen-bay-bridge']){
    const p=places['highway-'+id];
    assert.ok(Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.zoom>=4,id);
    for(const lang of ['zh-HK','zh-CN'])assert.notEqual(phrase(p.name,lang),p.name,id);
  }
  for(const e of data.exits)for(const r of e.routes)
    assert.equal(places[routeId(r)+'-exit-'+e.ref.toLowerCase()].exit,e.ref);
  assert.match(diagramUrl(10,'zh-HK'),/\/tc\/.*\/r10\/index\.html$/);
});

test('terrain tiles include every surface and bridge edge once and omit tunnels and scheduled sections',()=>{
  const countEdges=paths=>paths.reduce((sum,p)=>sum+p.length-1,0);
  const visible=data.segments.filter(s=>!s.pending&&s.kind!=='tunnel');
  let actual=0;
  for(const tile of terrainTiles())for(const {s,points} of tile.runs){
    assert.ok(!s.pending&&s.kind!=='tunnel');
    actual+=points.length-1;
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i];
      assert.ok(a[0]!==b[0]||a[1]!==b[1]);
      assert.ok(Math.abs((a[0]+b[0])/2-tile.x)<=1000&&Math.abs((a[1]+b[1])/2-tile.z)<=1000);
    }
  }
  assert.equal(actual,visible.reduce((sum,s)=>sum+countEdges(s.paths),0));
  const scheduled=data.segments.filter(s=>s.pending);
  assert.ok(scheduled.length&&scheduled.every(s=>s.routes.includes(6)));
  for(const name of ['Tsing Ma Bridge','Stonecutters Bridge']){
    const [a,b]=data.towers[name];
    assert.equal(data.towers[name].length,2);
    assert.ok(a[2]>0&&b[2]>0);
    assert.ok(deckRise(name,(a[0]+b[0])/2,(a[1]+b[1])/2)>0,name);
  }
});

test('a bridge deck keeps its interpolated rise through clipped terrain cells',()=>{
  const mesh=[],grid={x0:0,z0:0,step:1,rows:6,cols:6};
  appendDeck(mesh,grid,()=>0,[[10,40,0],[180,40,25]],10,.08,25,undefined,true);
  assert.ok(mesh.length>21);
  for(let i=0;i<mesh.length;i+=7){
    const [x,y]=mesh.slice(i,i+2);
    assert.ok(Math.abs(y-(.08+(x/.022-10)/170*25*.022))<1e-7);
  }
});
