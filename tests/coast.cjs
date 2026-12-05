const test=require('node:test');
const assert=require('node:assert/strict');
const coast=require('../dist/coast.js');
const grid=require('../dist/terrain-data.json');
const marine=require('../dist/marine.js');
const flight=require('../dist/flight-view.js');
const fs=require('node:fs'),path=require('node:path');
const rings=coast.rings().map(points=>{
  let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
  for(const [x,z] of points){left=Math.min(left,x);top=Math.min(top,z);right=Math.max(right,x);bottom=Math.max(bottom,z)}
  return {points,left,top,right,bottom};
});
const mesh=coast.terrain(grid.coastMesh),raw=Buffer.from(grid.cells,'base64');
function chartLand(x,z){
  let land=false;
  for(const r of rings){
    if(x<r.left||x>r.right||z<r.top||z>r.bottom)continue;
    for(let i=1;i<r.points.length;i++){
      const [a,b]=r.points[i-1],[c,d]=r.points[i];
      if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)land=!land;
    }
  }
  return land;
}
function nearEdge(x,z,radius){
  return rings.some(r=>{
    if(x<r.left-radius||x>r.right+radius||z<r.top-radius||z>r.bottom+radius)return false;
    return r.points.slice(1).some(([c,d],i)=>{
      const [a,b]=r.points[i],dx=c-a,dz=d-b,len=dx*dx+dz*dz;
      const u=len?Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/len)):0;
      return Math.hypot(x-a-u*dx,z-b-u*dz)<=radius;
    });
  });
}
function terrainLand(x,z){
  const col=(x*.022-grid.x0)/grid.step,row=(z*.022-grid.z0)/grid.step;
  const i=Math.floor(col),j=Math.floor(row);let land=false;
  const surface=(points,colour,tint,material)=>{
    if(material!==2.25)return;
    const side=points.map(([a,,b],k)=>{
      const [c,,d]=points[(k+1)%3];return (c-a)*(z*.022-b)-(d-b)*(x*.022-a);
    });
    if(side.some(v=>Math.abs(v)>1e-10)&&(side.every(v=>v>=-1e-10)||side.every(v=>v<=1e-10)))land=true;
  };
  if(mesh.draw(i,j,surface,()=>.12))return land;
  const at=(a,b)=>raw[4*((j+b)*grid.cols+i+a)+2]-128,u=col-i,v=row-j;
  return (u+v<=1?at(0,0)*(1-u-v)+at(1,0)*u+at(0,1)*v:at(1,1)*(u+v-1)+at(1,0)*(1-v)+at(0,1)*(1-u))>0;
}

test('small islands appear between elevation samples and the Science Park pad remains on land',()=>{
  for(const p of [[16618,9648],[12381,7278],[694,962],[(flight.base[0]-50)*87,(flight.base[1]-50)*58]]){
    assert.equal(chartLand(...p),true,String(p));assert.equal(terrainLand(...p),true,String(p));
  }
  for(const p of [[900,800],[1150,1180],[1100,950]]){
    assert.equal(chartLand(...p),false);assert.equal(terrainLand(...p),false);
  }
  assert.ok(rings.length>800);
});

test('rocky coves, islands and built waterfronts have matching chart and terrain edges',()=>{
  let checks=0;
  for(const r of rings.filter(r=>r.points.length>50)){
    for(let i=6;i<r.points.length;i+=73){
      const [a,b]=r.points[i-1],[c,d]=r.points[i],len=Math.hypot(c-a,d-b);
      if(len<7)continue;
      const x=(a+c)/2,z=(b+d)/2;
      if(z< -13500||z>34400)continue;
      const col=Math.floor((x*.022-grid.x0)/grid.step),row=Math.floor((z*.022-grid.z0)/grid.step);
      // Only measured coastlines get detailed cells; the mainland containment closure is inland.
      if(!mesh.draw(col,row,()=>{},()=>.12))continue;
      const probes=[-3,3].map(w=>[x-(d-b)*w/len,z+(c-a)*w/len]);
      if(chartLand(...probes[0])===chartLand(...probes[1]))continue;
      for(const p of probes){
        // In a narrow inlet a probe can also touch the opposite bank. The encoded
        // terrain rounds to half a metre, while SVG uses whole map metres.
        assert.ok(terrainLand(...p)===chartLand(...p)||nearEdge(...p,.65),String(p));checks++;
      }
    }
  }
  assert.ok(checks>600,'shoreline probes: '+checks);
});

test('all operating berths stay in water in both views and mapped bridge spans are retained',()=>{
  for(const r of Object.values(marine.services))for(const port of r.stops){
    const p=marine.berth(r,port);
    assert.equal(chartLand(...p),false,port);assert.equal(terrainLand(...p),false,port);
  }
  const spans=coast.bridgePaths();
  assert.ok(spans.length>3&&spans.every(b=>b.road.kind==='bridge'&&b.path.length>=2));
});

test('terrain detail is deferred on the hosted chart and embedded in the offline game',()=>{
  const dist=path.join(__dirname,'../dist'),hosted=fs.readFileSync(path.join(dist,'index.html'),'utf8');
  const offline=fs.readFileSync(path.join(dist,'Harbour-Dispatch-Split-Shift.html'),'utf8');
  assert.ok(!coast.data.cells&&grid.coastMesh.length>10000);
  assert.match(hosted,/data-src="terrain-data\.json\?v=[a-f0-9]+"/);
  assert.match(offline,/data-water="data:image\/webp;base64,/);
  assert.match(offline,/data-land="data:image\/webp;base64,/);
  assert.ok(offline.includes(grid.coastMesh.slice(0,200)));
});
