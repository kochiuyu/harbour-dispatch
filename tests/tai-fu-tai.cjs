const {test}=require('node:test');
const assert=require('node:assert/strict');
const park=require('../dist/urban-parks.js');
const model=require('../dist/tai-fu-tai.js');
const {phrase}=require('../dist/language.js');
const key=model.site.id;
const envelope=model.survey.ring;
const paths=model.data[key].chartRoofPlan;
const byKey=key=>paths.find(p=>p.oid===key);
const inPolygon=(x,z,ring)=>{
  let inside=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [a,b]=ring[j],[c,d]=ring[i];
    if((b>z)!==(d>z)&&x<a+(z-b)*(c-a)/(d-b))inside=!inside;
  }
  return inside;
};
test('the eight survey corners remain unchanged and the crisp chart shows separate halls and open courts',()=>{
  assert.equal(new Set(envelope.map(p=>p.join(','))).size,8);
  assert.equal(model.survey.top-model.survey.base,6);
  assert.deepEqual(byKey('survey-envelope').rings[0].slice(0,-1),envelope);
  for(const id of ['entrance-hall','main-hall','central-courtyard','east-courtyard']){
    const polygon=byKey(id).rings[0];
    assert.equal(new Set(polygon.map(p=>p.join(','))).size,4);
    assert.ok(polygon.every(p=>inPolygon(...p,envelope)));
  }
  const marks=[];
  park.chart({},(tag,attrs,parent)=>{const el={tag,attrs,parent};marks.push(el);return el},{});
  for(const id of ['entrance-hall','main-hall','central-courtyard'])
    assert.equal(marks.filter(m=>m.attrs['data-roof-plan']===key&&m.attrs['data-roof-id']===id).length,1);
});

test('3D leaves the central courtyard open above its floor and keeps the surveyed height range',()=>{
  const faces=[];
  park.parkLandmarks(key,park.scenery[key],(p,c,lift,anchor)=>faces.push({p,c,lift,anchor}));
  assert.ok(faces.length>150&&faces.every(({p})=>p.flat().every(Number.isFinite)));
  const peak=Math.max(...faces.flatMap(({p})=>p.map(v=>v[1])));
  assert.ok(peak>5.5&&peak<=model.survey.top-model.survey.base);
  const ring=byKey('central-courtyard').rings[0];
  const centre=ring.slice(0,-1).reduce(([x,z],[a,b])=>[x+a/4,z+b/4],[0,0]);
  const above=faces.filter(({p})=>p.every(([,h])=>h>1))
    .some(({p})=>inPolygon(...centre,p.map(([x,,z])=>[x,z])));
  assert.equal(above,false);
  assert.deepEqual(model.data[key].lines,[]);
});

test('the mansion name and accurate courtyard note are available in both Chinese editions',()=>{
  for(const lang of ['zh-HK','zh-CN']){
    assert.equal(phrase(model.site.name,lang),'大夫第');
    assert.match(phrase(model.site.detail,lang),/露天天井/);
  }
});
