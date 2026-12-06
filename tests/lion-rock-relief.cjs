const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const dist = path.join(__dirname,'../dist');
const read = name => fs.readFileSync(path.join(dist,name),'utf8');
const roads = require('../dist/road-mesh.js');
const study = require('../dist/study-data.js');

function edition(standalone) {
  const html=read(standalone?'Harbour-Dispatch-Split-Shift.html':'index.html');
  const tag=html.match(/<script id="lion-rock-elevation"([^>]*)>([^<]*)<\/script>/);
  const cells=tag[1].match(/data-cells="([^"]+)"/)[1].split(',').map(Number);
  let code,base,packet;
  if(standalone){
    code=html.match(/<script>\s*(\/\* Perspective renderer[\s\S]*?)<\/script>/)[1];
    base=JSON.parse(html.match(/id="offline-terrain">([^<]+)<\/script>/)[1]);
    packet=JSON.parse(tag[2]);
    assert.doesNotMatch(tag[1],/data-src=/);
  }else{
    code=read('harbour-orbit.js');base=JSON.parse(read('terrain-data.json'));
    packet=JSON.parse(read(tag[1].match(/data-src="([^"?]+)/)[1]));
    assert.equal(tag[2],'');
  }
  const api=vm.runInNewContext(code+'\nHarbourLionRock',{atob,window:{}});
  const bytes=Buffer.from(base.cells,'base64');
  const sample=(i,j)=>{
    const k=4*(j*base.cols+i);
    return Math.fround(.12+.029*bytes.readUInt16LE(k)*Math.max(0,Math.min(1,(bytes[k+2]-128)/16)));
  };
  function coarse(x,z){
    const col=(x-base.x0)/base.step,row=(z-base.z0)/base.step;
    const i=Math.floor(col),j=Math.floor(row),u=col-i,v=row-j;
    const a=sample(i,j),b=sample(i+1,j),c=sample(i,j+1),d=sample(i+1,j+1);
    return u+v<=1?a+(b-a)*u+(c-a)*v:d+(c-d)*(1-u)+(b-d)*(1-v);
  }
  const area=api.frame(base,cells),grid=api.decode(base,area,packet,coarse);
  const height=(x,z)=>area.contains(x,z)?grid.height(x,z):coarse(x,z);
  height.ridge={area,grid};
  return {area,base,grid,coarse,height};
}

function profileSamples(){
  const editions=[edition(false),edition(true)];
  const toMetres=y=>(y-.12)/.029;
  function sample([x,z]){
    return [x,z,toMetres(editions[0].coarse(x*.022,z*.022)),
      ...editions.map(e=>toMetres(e.height(x*.022,z*.022)))];
  }
  function line(points){
    const rows=[sample(points[0])];
    for(let i=1;i<points.length;i++){
      const [x,z]=points[i-1],dx=points[i][0]-x,dz=points[i][1]-z;
      const count=Math.ceil(Math.hypot(dx,dz)/5);
      for(let j=1;j<=count;j++)rows.push(sample([x+dx*j/count,z+dz*j/count]));
    }
    return rows;
  }
  const paths=study.trails.map(t=>line(t.line));
  const sightlines=study.trails.map(t=>line([t.line[0],t.line.at(-1)]));
  const transect=line([[-4300,9100],[-500,9100]]);
  const {area}=editions[0];
  const edges=line([[area.x0,area.z0],[area.x1,area.z0],[area.x1,area.z1],
    [area.x0,area.z1],[area.x0,area.z0]].map(p=>p.map(x=>x/.022)));
  return {transect,trailA:paths[0],trailB:paths[1],sightA:sightlines[0],sightB:sightlines[1],
    marker:[sample([-1958,8543])],edges};
}

if(process.argv.includes('--profiles')){
  process.stdout.write(JSON.stringify(profileSamples()));
}else{
  const {test}=require('node:test');
  test('a failed lookup leaves the coarse grid usable and a retry decodes only once',async()=>{
    let calls=0,decodes=0,draws=0,now=0;
    const fetch=async()=>({ok:++calls>1,json:async()=>({grid:25})});
    const api=vm.runInNewContext(read('harbour-orbit.js')+'\nHarbourLionRock',{window:{},fetch,Date:{now:()=>now}});
    const ready=api.loader({dataset:{src:'ridge.json'}},p=>{decodes++;return p.grid},()=>draws++);
    const settle=()=>new Promise(resolve=>setImmediate(resolve));
    assert.equal(calls,0);assert.equal(ready(),null);assert.equal(ready(),null);
    await settle();assert.equal(calls,1);assert.equal(decodes,0);
    assert.equal(ready(),null);await settle();assert.equal(calls,1);
    now=10001;assert.equal(ready(),null);await settle();
    assert.equal(ready(),25);assert.equal(ready(),25);
    assert.deepEqual([calls,decodes,draws],[2,1,1]);
  });
  for(const [name,standalone] of [['hosted',false],['standalone',true]]){
    test(name+' terrain joins every edge and draws the same surface used for ground contact',()=>{
      const {base,area,grid,coarse,height}=edition(standalone);
      const {vertices,indices}=grid.mesh(()=>1);
      const edges=new Map(),bounds=[area.x0-base.step,area.z0-base.step,area.x1+base.step,area.z1+base.step];
      const position=k=>[vertices[k*7],vertices[k*7+1],vertices[k*7+2]];
      let total=0;
      for(let i=0;i<indices.length;i+=3){
        const tri=Array.from(indices.slice(i,i+3)),[a,b,c]=tri.map(position);
        const signed=(b[0]-a[0])*(c[2]-a[2])-(c[0]-a[0])*(b[2]-a[2]);
        assert.ok(signed>0,'folded triangle');total+=signed/2;
        const x=(a[0]+b[0]+c[0])/3,z=(a[2]+b[2]+c[2])/3;
        assert.ok(Math.abs((a[1]+b[1]+c[1])/3-height(x,z))<.00005,'wrong rendered facet');
        for(let j=0;j<3;j++){
          const a=tri[j],b=tri[(j+1)%3],key=Math.min(a,b)+','+Math.max(a,b);
          edges.set(key,(edges.get(key)||0)+1);
        }
      }
      assert.ok(Math.abs(total-(bounds[2]-bounds[0])*(bounds[3]-bounds[1]))<.002);
      let outer=0;
      for(const [key,count] of edges){
        if(count===2)continue;
        assert.equal(count,1);
        const [a,b]=key.split(',').map(Number).map(position);
        assert.ok(bounds.some((v,i)=>[a,b].every(p=>Math.abs(p[i%2?2:0]-v)<.00002)),'internal crack');
        assert.ok(Math.abs(Math.hypot(a[0]-b[0],a[2]-b[2])-base.step)<.00003,'outer edge T-junction');
        for(const [x,y,z] of [a,b])assert.ok(Math.abs(y-coarse(x,z))<.00005);
        outer++;
      }
      assert.equal(outer,2*(area.east-area.west+area.south-area.north+4));
    });
    test(name+' park boundary, paths and both study trails stay on the rendered facets across the seam',()=>{
      const {base,height}=edition(standalone);
      const spaces=JSON.parse(read('lion-rock-buildings.json')).spaces;
      const paths=[...spaces.paths.map(([,p])=>p),...spaces.areas.flatMap(([,rings])=>rings),
        ...study.trails.map(t=>t.line)];
      let checked=0;
      for(const points of paths){
        const deck=[],lift=.078;
        const clean=points.filter((p,i)=>!i||p[0]!==points[i-1][0]||p[1]!==points[i-1][1]);
        roads.appendDeck(deck,base,height,clean,3.5,lift);
        for(let k=0;k<deck.length;k+=21){
          const [x,y,z]=[0,1,2].map(c=>(deck[k+c]+deck[k+c+7]+deck[k+c+14])/3);
          assert.ok(Math.abs(y-height(x,z)-lift)<1e-7,'lift above ground');
          checked++;
        }
      }
      assert.ok(checked>10000);
    });
  }
}
