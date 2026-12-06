const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {createRequire}=require('node:module');
const source=require.resolve('../dist/teaching-studies.js');
const {pier}=require('../dist/study-data.js').routes;
const {aircraftProfile}=require('../dist/teaching-studies.js');
const FlightView=require('../dist/flight-view.js');

function node(){
  return {
    children:[],attrs:{},dataset:{},style:{},
    setAttribute(k,v){this.attrs[k]=String(v)},
    appendChild(child){child.parent=this;this.children.push(child)},
    remove(){this.parent.children=this.parent.children.filter(c=>c!==this)}
  };
}
function fixture(protocol='https:',reduced=false,embedded=true){
  const location=new URL(protocol==='file:'?'file:///lesson/map.html':'https://school.test:8123/map');
  const listeners={},sent=[],frames=new Map();
  const parent={postMessage:(message,target)=>sent.push([message.type,target])};
  const window={addEventListener:(type,fn)=>{listeners[type]=fn}};
  window.parent=embedded?parent:window;
  let now=0,next=0;
  const ctx={module:{exports:{}},require:createRequire(source),window,location,
    document:{createElementNS:()=>node()},performance:{now:()=>now},
    requestAnimationFrame:callback=>{frames.set(++next,callback);return next},
    cancelAnimationFrame:id=>frames.delete(id)};
  vm.runInNewContext(fs.readFileSync(source,'utf8'),ctx);
  const scene=node(),view={x:50,y:50,zoom:1,angle:0};
  function chart(){map.chart(FlightView.mapCamera({...view,lift:0},0,view,870,580))}
  const map=ctx.module.exports.createAirTaxiMap(scene,chart,{matches:reduced});
  map.connect();
  const overlay=scene.children[0];
  return {overlay,sent,frames,view,
    message(data,origin=protocol==='file:'?'null':location.origin,source=parent){
      listeners.message?.({data,origin,source});
    },
    advance(ms){
      now+=ms;const callbacks=[...frames.values()];frames.clear();
      for(const fn of callbacks)fn(now);
    },
    models(){
      const result=[];
      map.terrain((x,z,h,dx=0,dz=0)=>[x+dx,z+dz-h],(p,offset)=>result.push({...p,offset}));
      return result;
    },
    chart
  };
}
const plane=(position=0,to='tst',id=1)=>({id,position,to,status:'flying',load:1});
const state=(fleet=[plane()],minute=1,animate=false)=>({type:'harbour-air-taxi-state',minute,animate,fleet});
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' vs '+b);

test('only the embedding parent and matching hosted or local-file origin can supply fleet state',()=>{
  for(const protocol of ['https:','file:']){
    const f=fixture(protocol),origin=protocol==='file:'?'null':'https://school.test:8123';
    assert.deepEqual(f.sent,[['harbour-air-taxi-ready',protocol==='file:'?'*':origin]]);
    f.message(state(),origin,{});
    for(const wrong of ['https://school.test','https://other.test','http://school.test:8123',...(protocol==='file:'?[]:['null','file://'])])f.message(state(),wrong);
    assert.equal(f.models().length,0);
    f.message(state());
    assert.equal(f.models().length,1);
    if(protocol==='file:'){
      f.message(state([plane(.5)],4),'file://');
      assert.equal(f.models()[0].position,.5);
    }
  }
  const top=fixture('https:',false,false);
  assert.deepEqual(top.sent,[]);top.message(state());assert.equal(top.models().length,0);
});

test('invalid time, positions, duplicate aircraft and malformed snapshots leave the last state intact',()=>{
  const f=fixture();
  f.message(state([plane(.75)],9));
  for(const s of [null,{...state(),type:'other'},state([],6),state([plane(),plane()],6),
    state([plane(-.1)]),state([plane(NaN)]),state([plane(1.01)]),state([plane(0,'roof')]),
    state([plane(0,'tst',3)]),state([{...plane(),load:3}]),state([{...plane(),status:'moving'}]),
    state(new Array(1)),state([plane()],0),state([plane()],31),state([plane()],2,'yes')])f.message(s);
  assert.equal(f.overlay.dataset.minute,'9');assert.equal(f.models()[0].position,.75);
});

test('chart and 3D aircraft follow every pier profile segment and reverse their heading on return',()=>{
  const f=fixture(),alt=aircraftProfile(pier,0);
  for(let i=1;i<pier.rows.length;i++){
    const a=pier.rows[i-1],b=pier.rows[i],at=(a[2]+b[2])/(2*pier.length);
    f.message(state([plane(at),plane(at,'central',2)]));
    const [out,back]=f.models();
    near(out.east,(a[0]+b[0])/2);near(out.south,(a[1]+b[1])/2);
    near(out.lift,(alt[i-1]+alt[i]-a[3]-b[3])/2);
    near(out.heading,Math.atan2(b[1]-a[1],b[0]-a[0]));near(back.heading-out.heading,Math.PI);
    assert.notEqual(back.colour,out.colour);
    assert.deepEqual([out.offset,back.offset],[-23,23]);
    f.chart();
    const g=f.overlay.children[0],coords=g.attrs.transform.match(/[-\d.]+/g).map(Number);
    near(coords[0],435+out.east/10);near(coords[1],290+out.south/10);
  }
  const nodes=f.overlay.children;
  assert.deepEqual(nodes.map(g=>g.children[0].attrs.x2),['-23','23']);
  assert.deepEqual(nodes.map(g=>g.children[1].children[1].children[1].textContent),[1,2]);
  const before=nodes[0].attrs.transform.match(/[-\d.]+/g).map(Number);
  f.view.x+=10;f.chart();
  const after=nodes[0].attrs.transform.match(/[-\d.]+/g).map(Number);
  near(after[0]-before[0],-87);near(after[1],before[1]);
  assert.equal(f.overlay.dataset.view,'2d');
  f.models();assert.equal(f.overlay.dataset.view,'3d');
  for(const [position,row] of [[0,pier.rows[0]],[1,pier.rows.at(-1)]]){
    f.message(state([plane(position)]));const [p]=f.models();
    near(p.east,row[0]);near(p.south,row[1]);near(p.lift,3);
  }
});

test('forward time animates on the route; undo, replay, snapshots and reduced motion snap',()=>{
  const f=fixture();
  f.message(state([plane()],1,true));
  f.message(state([plane(1),plane(0,'central',2)],6,true));
  assert.equal(f.frames.size,1);f.advance(350);
  assert.equal(f.models()[0].position,.5);assert.equal(f.models()[1].position,0);
  f.message(state([plane()],1,false));assert.equal(f.frames.size,0);
  assert.equal(f.models()[0].position,0);assert.equal(f.overlay.children.length,1);
  f.advance(5000);assert.equal(f.models()[0].position,0);
  f.message(state([plane(1)],6,false));assert.equal(f.models()[0].position,1);
  f.message(state([plane(0,'central')],11,true));f.advance(700);
  assert.equal(f.models()[0].position,0);assert.equal(f.frames.size,0);
  f.message(state([plane(.25)],5,true));assert.equal(f.models()[0].position,.25);
  const still=fixture('https:',true);
  still.message(state());still.message(state([plane(1)],6,true));
  assert.equal(still.frames.size,0);assert.equal(still.models()[0].position,1);
});
