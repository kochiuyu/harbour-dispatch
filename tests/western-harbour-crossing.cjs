const test=require('node:test');
const assert=require('node:assert/strict');
const crossing=require('../dist/western-harbour-crossing.js');
const roads=require('../dist/highway-data.js');
const {bores,route,scenery,fixtures,chart,overlay}=crossing;
const island=scenery['western-crossing-island-portal'];
const kowloon=scenery['western-crossing-kowloon-portal'];
const length=p=>p.slice(1).reduce((sum,b,i)=>sum+Math.hypot(b[0]-p[i][0],b[1]-p[i][1]),0);

test('Route 3 overlay keeps every named tunnel segment in driving order, without the open approaches',()=>{
  const segments=roads.segments.filter(s=>s.kind==='tunnel'&&s.routes.includes(3)&&
    roads.names[s.road]?.[0]==='Western Harbour Crossing');
  const edges=paths=>paths.flatMap(p=>p.slice(1).map((b,i)=>JSON.stringify([p[i],b]))).sort();
  assert.deepEqual(edges(bores),edges(segments.flatMap(s=>s.paths)));
  assert.equal(bores.length,2);
  assert.ok(bores.every(p=>length(p)>1940&&length(p)<2010));
  assert.ok(bores[0][0][0]<bores[0].at(-1)[0]&&bores[1][0][0]>bores[1].at(-1)[0]);
  assert.deepEqual(route[0],island.centre);assert.deepEqual(route.at(-1),kowloon.centre);
  assert.ok(length(route)>1950&&length(route)<2000);
  // A straight chord across the harbour misses the marked bend at Sai Ying Pun.
  assert.ok(route.some(([x,z])=>x>-6240&&x<-6150&&z>16159));
  assert.ok(route.slice(1).every((p,i)=>Math.hypot(p[0]-route[i][0],p[1]-route[i][1])<=51));
});

test('both exterior models face the mapped open roads, fit their local bounds and leave the water free',()=>{
  assert.deepEqual(island.centre,[-6303,16149]);assert.deepEqual(kowloon.centre,[-4927,14840.5]);
  for(const [key,site] of Object.entries(scenery)){
    const [l,t,r,b]=site.bounds;
    for(const line of site.approaches){
      const a=line.path[0],other=line.path[1];
      assert.ok((a[0]-other[0])*site.inward[0]+(a[1]-other[1])*site.inward[1]>0);
      assert.ok(line.length>=site.extent);
    }
    const faces=[];
    fixtures(key,site,(face,ink,lift,anchor)=>{
      assert.ok(face.every(v=>v.every(Number.isFinite)));
      assert.ok(face.every(([x,h,z])=>x>=l&&x<=r&&z>=t&&z<=b&&h>=0&&h<10));
      assert.ok(lift>=.08&&lift<.1);
      if(anchor)assert.deepEqual(anchor,site.centre);
      faces.push([face,ink]);
    });
    assert.equal(faces.filter(([,ink])=>ink==='#242c2e').length,2);
    assert.ok(faces.some(([,ink])=>ink==='#ddba65'));
    assert.equal(faces.some(([,ink])=>ink==='#d6dbd5'),site===island);
  }
  assert.doesNotThrow(()=>fixtures('other',null,()=>assert.fail('foreign site')));
});

function svgNode(tag){
  return {tag,attrs:{},children:[],ownerDocument:{createElementNS:(_,t)=>svgNode(t)},
    append(child){this.children.push(child)},setAttribute(k,v){this.attrs[k]=String(v)},
    querySelector(){return this.children.find(n=>Object.hasOwn(n.attrs,'data-western-crossing-plan'))}};
}
test('street-level chart adds one visible plan at each portal and leaves existing road paths in place',()=>{
  const svg=svgNode('svg'),road=svgNode('path');svg.append(road);
  chart(svg);chart(svg);
  assert.equal(svg.children.length,3);assert.equal(svg.children[0],road);
  for(const group of svg.children.slice(1)){
    assert.ok(Object.hasOwn(scenery,group.attrs['data-western-crossing-plan']));
    const colours=group.children.map(el=>el.attrs.fill);
    assert.ok(colours.indexOf('#ddba65')>colours.indexOf('#737371'));
    assert.ok(group.children.every(el=>el.tag==='path'&&/^M.+Z$/.test(el.attrs.d)&&!el.attrs.d.includes('NaN')));
  }
});

test('route annotations appear in both projections, reset on leaving and handle points behind the camera',()=>{
  const svg=svgNode('svg'),draw=overlay(svg),group=svg.children[0];
  const project=([x,z])=>[(x+6500)*.44,(z-14700)*.28];
  draw(true,'chart',800,460,project);
  const [rim,ink,...markers]=group.children;
  assert.equal(group.attrs.display,'inline');assert.equal(ink.attrs.d,rim.attrs.d);
  assert.ok(ink.attrs['stroke-dasharray']);assert.ok(markers.every(m=>m.attrs.display==='inline'));
  draw(true,'clipped',800,460,pt=>pt[0]<-5550?project(pt):null);
  assert.ok(ink.attrs.d.startsWith('M'));assert.equal(markers[1].attrs.display,'none');
  draw(false,'clipped',800,460,()=>assert.fail('hidden route projected'));
  assert.equal(group.attrs.display,'none');
  draw(true,'clipped',800,460,project);assert.ok(markers.every(m=>m.attrs.display==='inline'));
  draw(true,'behind',800,460,()=>null);assert.equal(ink.attrs.d,'');
});
