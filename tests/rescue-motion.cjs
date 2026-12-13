const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs');
const mapFile=require.resolve('../dist/teaching-studies.js');
const {rescueLeg,rescueSample,rescueUnit,rescuePoint}=require(mapFile);
const data=require('../dist/study-data.js');
const regions=require('../dist/simulations/mountain-rescue/year-model.js')
  .geography(require('../dist/simulations/mountain-rescue/regions.js'),data);
const packet=r=>({type:'rescue-year',line:r.line,label:'1A',vertex:r.line.findIndex(([x,y])=>x===r.point[0]&&y===r.point[1]),
  phase:'searching',progress:.3,playing:true,kind:'scout',stepMs:500,stepProgress:.1});
const near=(p,q)=>assert.ok(Math.hypot(p[0]-q[0],p[1]-q[1])<1e-5);
test('Eight regions: the drone reaches the incident, recovery leaves from it and ground stays on trail',()=>{
  for(const r of regions)for(const kind of ['scout','ground','heli','evtol']){
    const leg=rescueLeg(packet(r),kind);
    assert.ok(leg.length>0);
    near(rescueSample(leg,1),r.point);
    assert.ok([r.line[0],r.line.at(-1)].includes(leg.line[0]));
    if(kind==='ground'||kind==='scout'){
      for(let i=1;i<leg.line.length;i++)assert.equal(Math.abs(r.line.indexOf(leg.line[i])-r.line.indexOf(leg.line[i-1])),1);
    }else assert.equal(leg.line.length,2);
    for(let i=0;i<leg.line.length;i++)near(rescueSample(leg,leg.at[i]/leg.length),leg.line[i]);
    for(let n=0;n<101;n++)assert.ok(rescueSample(leg,n/100).every(Number.isFinite));
  }
});
test('Both Lion Rock profiles keep previous map positions in every active phase',()=>{
  for(const trail of [0,1])for(const [kind,phase] of [['scout','searching'],['ground','recovering'],['heli','recovering']]){
    const leg=rescueLeg({trail},kind);
    for(let i=0;i<=100;i++){
      const p=i/100;
      near(rescueSample(leg,phase==='recovering'?1-p:p),rescuePoint(trail,phase,p,kind==='heli'));
    }
  }
});
test('A queued, planned, unsearched or closed call never dispatches a visual unit',()=>{
  for(const phase of ['unsearched','queued','planning','searchWait','complete',null])assert.equal(rescueUnit({phase,kind:'heli'}),'');
  for(const [kind,id] of [['helicopter','heli'],['heli','heli'],['evtol','evtol'],['ground','ground']]){
    assert.equal(rescueUnit({phase:'recovering',kind}),id);
  }
});
function fakeDesk(){
  const strokes=[],node=()=>({children:[],dataset:{},attrs:{},classList:{add(){},toggle(){}},appendChild(x){this.children.push(x)},
    setAttribute(k,v){this.attrs[k]=v},removeAttribute(k){delete this.attrs[k]},clientWidth:550,clientHeight:310,
    getContext(){return new Proxy({},{get(o,k){return (...args)=>{if(['arc','lineTo','moveTo','ellipse'].includes(k)){
      assert.ok(args.every(Number.isFinite));strokes.push(args);
    }}}})}});
  const parent={postMessage(){}},mq={matches:false,addEventListener(k,cb){this.emit=cb}};
  let receive,paint,hidden,now=0,focus=0;
  const ctx={window:{parent,addEventListener(k,cb){receive=cb},matchMedia:()=>mq,
    requestAnimationFrame(cb){assert.equal(paint,undefined);paint=cb;return 1},cancelAnimationFrame(){paint=undefined}},
    document:{createElementNS:node,createElement:node,documentElement:node(),addEventListener(k,f){hidden=f}},
    location:new URL('file:///class/Mountain-Rescue-Map.html'),performance:{now:()=>now},module:{},require:require('node:module').createRequire(mapFile)};
  vm.runInNewContext(fs.readFileSync(mapFile,'utf8'),ctx);
  const host=node(),map=ctx.module.exports.createRescueMap(host,()=>{},()=>focus++);
  map.connect();
  const send=data=>receive({source:parent,origin:'null',data});
  return {map,send,mq,strokes,meta:host.children[0].dataset,active:()=>!!paint,focus:()=>focus,
    hide(){ctx.document.hidden=true;hidden()},step(n){const f=paint;paint=undefined;now+=n;f(now)}};
}
test('Animation interpolates between ticks, keeps the camera, pauses, seeks and honours reduced motion',()=>{
  const a=fakeDesk(),msg=packet(regions[1]),project=(x,y)=>[x+8400,y-2670];
  a.send(msg);a.map.chart({project});
  assert.equal(+a.meta.progress,.3);
  a.step(250);assert.equal(+a.meta.progress,.35);
  a.map.terrain(project);assert.equal(+a.meta.progress,.35);
  a.step(250);assert.equal(+a.meta.progress,.4);
  a.send({...msg,playing:false,progress:.4});assert.equal(a.active(),false);
  a.send({...msg,playing:false,progress:.12});assert.equal(+a.meta.progress,.12);
  for(const kind of ['ground','helicopter','evtol']){
    a.send({...msg,phase:'recovering',kind});a.step(175);
    assert.equal(+a.meta.progress,.335);
  }
  assert.equal(a.focus(),1);assert.ok(a.strokes.length>100);
  a.mq.matches=true;a.mq.emit();assert.equal(a.active(),false);assert.equal(+a.meta.progress,.3);
  a.send({...msg,progress:.8});assert.equal(a.active(),false);assert.equal(+a.meta.progress,.8);
  a.mq.matches=false;a.mq.emit();assert.equal(a.active(),true);
  a.send({...msg,phase:'complete',progress:1});assert.equal(a.active(),false);
  a.send({...msg,phase:'queued'});assert.equal(a.active(),true);a.hide();assert.equal(a.active(),false);
});
