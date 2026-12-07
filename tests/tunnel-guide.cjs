const {test}=require('node:test');
const assert=require('node:assert/strict');
const source=require('../dist/tunnel-guide-data.js');
const {guides,places,scenery,fixtures,chart,overlay}=require('../dist/tunnel-guide.js');
const {phrase}=require('../dist/language.js');
const urban=require('../dist/urban-parks.js');
const highway=require('../dist/highway-data.js');
const mtr=require('../dist/mtr-data.js');
const distance=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1]);
const where=p=>[0,1].map(i=>p[i]).join(',');

test('the Transport Department roster includes the existing Western guide and every remaining road tunnel',()=>{
  const ids=`cross-harbour eastern-harbour aberdeen central-wan-chai kai-tak tseung-kwan-o lion-rock shing-mun
    tates-cairn eagles-nest sha-tin-heights tai-wai nam-wan lung-shan cheung-shan cheung-tsing airport scenic-hill
    tuen-mun-chek-lap-kok tseung-kwan-o-lam-tin tai-lam central-kowloon-yau-ma-tei central-kowloon-kowloon-bay discovery-bay`.split(/\s+/);
  assert.deepEqual(new Set(source.roads.map(r=>r.id)),new Set(ids));
  assert.ok(require('../dist/recreation-sites.js').crossingSites.some(s=>s.id==='western-harbour-crossing'));
  assert.equal(Object.keys(places).length,83);
  for(const guide of Object.values(guides)){
    assert.equal(places[guide.id].crossingOverview,guide.id);
    assert.equal(guide.stops.length,guide.rail?0:guide.pins.length);
    for(const [id] of guide.stops)assert.equal(places[id].tunnelGuide,guide.id);
  }
});

test('road guides follow actual covered paths and keep open valley and underground joins distinct',()=>{
  const roadPaths=new Set(),outsideNodes=new Set();
  for(const road of highway.segments)for(const line of road.paths){
    if(road.kind==='tunnel')roadPaths.add(line.map(where).join(';'));
    else for(const p of [line[0],line.at(-1)])outsideNodes.add(where(p));
  }
  for(const road of source.roads){
    for(const path of road.paths)assert.ok(roadPaths.has(path.map(where).join(';')),road.id);
    const ends=new Map();
    for(const path of road.paths)for(const p of [path[0],path.at(-1)]){
      const key=where(p);ends.set(key,(ends.get(key)||0)+1);
    }
    for(const m of road.mouths){
      assert.equal(ends.get(where(m.at)),1,road.id);
      assert.ok(outsideNodes.has(where(m.at))||(road.id==='central-wan-chai'&&['-1428,16149','-1416,16161'].includes(where(m.at))));
      assert.ok(distance(m.at,m.inside)>0&&distance(m.at,m.outside)>0);
    }
  }
  const shing=guides['tunnel-shing-mun'];
  assert.equal(shing.stops.length,4);
  const gap=distance(shing.pins[1],shing.pins[2]);
  assert.ok(gap>80&&gap<130);
  const mid=shing.pins[1].map((n,i)=>(n+shing.pins[2][i])/2);
  assert.ok(shing.paths.flat().every(p=>distance(p,mid)>gap*.35));
  assert.equal(source.roads.find(r=>r.id==='discovery-bay').mouths.length,2);
});

test('four harbour railway corridors reach their respective station tracks',()=>{
  assert.deepEqual(source.rails.map(r=>r.stations),[['TST','ADM'],['YAT','QUB'],['KOW','HOK'],['HUH','EXC']]);
  for(const route of source.rails){
    const path=route.paths[0],guide=guides['rail-crossing-'+route.id];
    assert.deepEqual(guide.pins,[path[0],path.at(-1)]);
    [0,1].forEach(i=>assert.ok(distance(guide.pins[i],mtr.stations[route.stations[i]].point)<60,route.id));
    const length=path.slice(1).reduce((sum,p,i)=>sum+distance(p,path[i]),0);
    assert.ok(length>2000&&length<3800);
    assert.ok(guide.rail);
  }
});

test('every portal registers a visible exterior in the main terrain renderer',()=>{
  assert.equal(Object.keys(scenery).length,55);
  for(const [key,site] of Object.entries(scenery)){
    assert.equal(urban.scenery[key],site);
    const [l,t,r,b]=site.bounds,colours=new Set();
    let count=0;
    urban.parkLandmarks(key,site,(face,ink,lift,anchor)=>{
      assert.ok(face.every(([x,h,z])=>x>=l&&x<=r&&z>=t&&z<=b&&h>=0&&h<15),key);
      assert.ok(anchor.every(Number.isFinite)&&lift>0);
      assert.match(ink,/^#[\da-f]{6}$/);colours.add(ink);count++;
    });
    assert.ok(colours.has('#303636')&&count>20,key);
    assert.ok(Number.isFinite(places[key].bearing)&&places[key].detailZoom>=15);
  }
  fixtures('other',null,()=>assert.fail('unexpected geometry'));
});

function svgNode(tag){
  return {tag,attrs:{},children:[],ownerDocument:{createElementNS:(_,t)=>svgNode(t)},
    append(child){this.children.push(child)},replaceChildren(){this.children=[]},
    setAttribute(k,v){this.attrs[k]=String(v)},querySelector(){return this.children.find(n=>'data-road-portals' in n.attrs)}};
}
test('selecting a route paints only its alignment and removes it after leaving',()=>{
  const svg=svgNode('svg'),draw=overlay(svg),g=svg.children[0],[rim,ink,pins]=g.children;
  for(const guide of Object.values(guides)){
    draw(guide.id,'chart',900,600,p=>p);
    assert.equal(g.attrs.display,'inline');assert.equal(rim.attrs.d,ink.attrs.d);
    assert.equal(rim.attrs.d.match(/M/g).length,guide.paths.length);
    assert.equal(pins.children.length,guide.pins.length);
    assert.ok(pins.children.every(p=>p.tag===(guide.rail?'circle':'rect')));
  }
  draw(null);assert.equal(g.attrs.display,'none');
  draw('tunnel-cross-harbour','clipped',360,430,()=>null);assert.equal(ink.attrs.d,'');
  const layer=svgNode('g');
  chart(layer);chart(layer);assert.equal(layer.children.length,1);
  assert.ok(layer.children[0].children.length>=55);
  assert.ok(layer.children[0].children.every(el=>el.attrs.d.startsWith('M')&&!el.attrs.d.includes('NaN')));
});

test('both Chinese editions translate tunnel names, portal stops, descriptions and controls',()=>{
  for(const lang of ['zh-HK','zh-CN']){
    for(const place of Object.values(places))for(const text of [place.name,place.detail]){
      assert.ok(/[\u3400-\u9fff]/.test(phrase(text,lang)),text);
    }
    for(const text of ['Official map','Tunnel view','Road tunnels','Cross-harbour rail crossings','Whole tunnel']){
      assert.notEqual(phrase(text,lang),text);
    }
  }
});
