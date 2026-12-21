/* Perspective renderer for the georeferenced Tolo Harbour terrain grid. */
'use strict';
/* One camera-local survey grid. Its border and the surrounding coarse ring share vertices. */
const HarbourLionRock = (() => {
  'use strict';
  function frame(base,cells){
    const [west,north,east,south]=cells;
    const x0=base.x0+west*base.step,z0=base.z0+north*base.step;
    const x1=base.x0+east*base.step,z1=base.z0+south*base.step;
    return {west,north,east,south,x0,z0,x1,z1,
      contains:(x,z)=>x>=x0&&x<=x1&&z>=z0&&z<=z1,
      cell:(i,j)=>i>=west&&i<east&&j>=north&&j<south,
      overlaps:(left,top,right,bottom)=>left<=x1&&right>=x0&&top<=z1&&bottom>=z0};
  }
  function decode(base,area,packet,coarse){
    if(packet.cells.join(',')!==[area.west,area.north,area.east,area.south].join(',')||packet.subdivisions!==4)
      throw Error('Unexpected Lion Rock survey grid');
    const n=packet.subdivisions,step=base.step/n;
    const cols=(area.east-area.west)*n+1,rows=(area.south-area.north)*n+1;
    const bytes=atob(packet.decimetres);
    if(bytes.length!==2*cols*rows)throw Error('Incomplete Lion Rock survey');
    const heights=new Float64Array(cols*rows);
    const worldX=i=>base.x0+(area.west+i/n)*base.step;
    const worldZ=j=>base.z0+(area.north+j/n)*base.step;
    // Fade the first 100 m into the exact triangles used by the outer ring.
    function weight(i,j){
      const t=Math.max(0,Math.min(1,i/n,j/n,(cols-1-i)/n,(rows-1-j)/n));
      return t*t*(3-2*t);
    }
    for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
      const k=j*cols+i,raw=bytes.charCodeAt(2*k)+256*bytes.charCodeAt(2*k+1);
      const w=weight(i,j),survey=.12+.0029*(raw>=32768?raw-65536:raw);
      const old=coarse(worldX(i),worldZ(j));
      heights[k]=old+w*(survey-old);
    }
    function height(x,z){
      const col=Math.max(0,Math.min(cols-1,(x-area.x0)/step));
      const row=Math.max(0,Math.min(rows-1,(z-area.z0)/step));
      const i=Math.min(cols-2,Math.floor(col)),j=Math.min(rows-2,Math.floor(row)),k=j*cols+i;
      const u=col-i,v=row-j,a=heights[k],b=heights[k+1],c=heights[k+cols],d=heights[k+cols+1];
      return u+v<=1?a+(b-a)*u+(c-a)*v:d+(c-d)*(1-u)+(b-d)*(1-v);
    }
    function mesh(coarseLight){
      const vertices=[],indices=[],ring=new Map();
      function vertex(i,j){
        const x=worldX(i),z=worldZ(j),w=weight(i,j);
        const inside=i>=0&&j>=0&&i<cols&&j<rows;
        const y=inside?heights[j*cols+i]:coarse(x,z);
        let light=coarseLight(x,z);
        if(w){
          const dx=(heights[j*cols+i+1]-heights[j*cols+i-1])/(2*step);
          const dz=(heights[(j+1)*cols+i]-heights[(j-1)*cols+i])/(2*step);
          const direct=(.57*dx+.72-.40*dz)/Math.hypot(dx,1,dz);
          light+=w*(.38+.62*Math.max(0,direct)/.72-light);
        }
        vertices.push(x,y,z,light,light,light,2);
        return vertices.length/7-1;
      }
      for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
        const k=vertex(i,j);
        if(i+1<cols&&j+1<rows)indices.push(k,k+1,k+cols,k+1,k+cols+1,k+cols);
      }
      function index([i,j]){
        if(i>=0&&i<cols&&j>=0&&j<rows)return j*cols+i;
        const key=i+','+j;
        if(!ring.has(key))ring.set(key,vertex(i,j));
        return ring.get(key);
      }
      function rimTriangle(points){
        // Fan only the side facing the fine grid. Outer edges stay exactly 100 m long.
        for(let k=0;k<3;k++){
          const a=points[k],b=points[(k+1)%3],c=points[(k+2)%3];
          const onFine=p=>p[0]>=0&&p[0]<cols&&p[1]>=0&&p[1]<rows;
          if(!onFine(a)||!onFine(b))continue;
          let prev=index(a);
          for(let s=1;s<=n;s++){
            const next=index([a[0]+(b[0]-a[0])*s/n,a[1]+(b[1]-a[1])*s/n]);
            indices.push(prev,next,index(c));prev=next;
          }
          return;
        }
        indices.push(...points.map(index));
      }
      for(let j=-n;j<rows;j+=n)for(let i=-n;i<cols;i+=n){
        if(i>=0&&i<cols-1&&j>=0&&j<rows-1)continue;
        const a=[i,j],b=[i+n,j],c=[i,j+n],d=[i+n,j+n];
        rimTriangle([a,b,c]);rimTriangle([b,d,c]);
      }
      return {vertices:Float32Array.from(vertices),indices:Uint16Array.from(indices)};
    }
    return {x0:area.x0,z0:area.z0,step,cols,rows,height,mesh};
  }
  function loader(tag,read,redraw){
    let ready=null,pending=false,retry=0;
    return function request(){
      if(!ready&&!pending&&Date.now()>=retry){
        pending=true;
        Promise.resolve().then(async()=>{
          if(tag.dataset.src){
            const response=await fetch(tag.dataset.src);
            if(!response.ok)throw Error('Lion Rock elevation unavailable');
            return response.json();
          }
          return JSON.parse(tag.textContent);
        }).then(packet=>{ready=read(packet);redraw()})
          .catch(()=>{retry=Date.now()+10000}).finally(()=>{pending=false});
      }
      return ready;
    };
  }
  return {frame,decode,loader};
})();

window.createHarbourOrbit = function createHarbourOrbit(canvas,gl,data,{surface,streetInk,photos,canopy,shade,sky,northern,estuary},onLost,scenery,campuses,mtr,highways,transit,airportView,marineView,sightGuide,showMarkerHeight,airTaxi) {
  const el=id=>document.getElementById(id), scene=el('scene');
  const walls=window.ExplorerCollision?.();
  const indexedLayers=new WeakMap();
  let captureWalls=false;
  if(walls)ExplorerMarket.registerWalls(walls);
  const scaleX=1.914,scaleZ=1.276;
  const TAU=2*Math.PI,rad=Math.PI/180,clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const ground=(x,y)=>[(x-50)*scaleX,0,(y-50)*scaleZ];
  const ports={base:ground(...FlightView.base),ma:ground(...Harbour.routes.ma.point),tai:ground(...Harbour.routes.tai.point)};
  const palette=new Map();
  function pigment(hex){
    if(!palette.has(hex))palette.set(hex,[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255));
    return palette.get(hex);
  }
  let vertices=[];
  // Same eight triangles and the same face lighting as drawLamp. Written without
  // a fresh array per triangle so a thousand Peak lamps can rebuild each frame.
  const lampFaceLight=[0.919165,0.902537,0.802771,1.018931,0.902537,0.919165,1.018931,0.802771];
  const lampInk=new Map();
  function lampFaces(hex){
    let faces=lampInk.get(hex);
    if(!faces){
      const base=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);
      faces=lampFaceLight.map(scale=>base.map(channel=>Math.min(1,channel*scale)));
      lampInk.set(hex,faces);
    }
    return faces;
  }
  function putLampTri(ax,ay,az,bx,by,bz,cx,cy,cz,c){
    vertices.push(ax,ay,az,c[0],c[1],c[2],-.25,bx,by,bz,c[0],c[1],c[2],-.25,cx,cy,cz,c[0],c[1],c[2],-.25);
  }
  function writeHarbourLamp(x,y,z,r,hex){
    const rgb=lampFaces(hex),w=x-r,e=x+r,n=z-r,s=z+r,t=y+r,b=y-r;
    putLampTri(w,y,z,x,y,n,x,t,z,rgb[0]);putLampTri(w,y,z,x,y,n,x,b,z,rgb[1]);
    putLampTri(x,y,n,e,y,z,x,t,z,rgb[2]);putLampTri(x,y,n,e,y,z,x,b,z,rgb[3]);
    putLampTri(e,y,z,x,y,s,x,t,z,rgb[4]);putLampTri(e,y,z,x,y,s,x,b,z,rgb[5]);
    putLampTri(x,y,s,w,y,z,x,t,z,rgb[6]);putLampTri(x,y,s,w,y,z,x,b,z,rgb[7]);
  }
  function face(points,hex,tint=1,water=0,facade=false){
    if(captureWalls)walls?.face(points);
    const [a,b,c]=points;
    const u=b.map((v,i)=>v-a[i]),v=c.map((n,i)=>n-a[i]);
    let nx=u[1]*v[2]-u[2]*v[1],ny=u[2]*v[0]-u[0]*v[2],nz=u[0]*v[1]-u[1]*v[0];
    if(ny<0){nx=-nx;ny=-ny;nz=-nz}
    const len=Math.hypot(nx,ny,nz)||1;
    const light=tint*(.8+.24*(-nx*.42+ny*.8+nz*.36)/len);
    const rgb=pigment(hex).map(channel=>Math.min(1,channel*light));
    // The high bit marks the two top corners of a building wall. Interpolation
    // gives the night shader a roof-relative height without another vertex stream.
    for(let i=1;i<points.length-1;i++)
      for(const j of [0,i,i+1])vertices.push(...points[j],...rgb,water+(facade&&j>=2?64:0));
  }
  function local(x,z,angle,y=0){
    const c=Math.cos(angle),s=Math.sin(angle);
    return (u,v,h)=>[x+u*c-v*s,y+h,z+u*s+v*c];
  }
  function block(P,x,z,y,w,d,h,wall,roof){
    const q=[[-w/2,-d/2],[-w/2,d/2],[w/2,d/2],[w/2,-d/2]];
    const low=q.map(([u,v])=>P(x+u,z+v,y)),high=q.map(([u,v])=>P(x+u,z+v,y+h));
    for(let i=0;i<4;i++){const j=(i+1)%4;face([low[i],low[j],high[j],high[i]],wall)}
    face(high,roof||wall);
  }
  function oval(P,x,z,y,rx,rz,h,color,n=12){
    let prev=null;
    for(let row=0;row<=6;row++){
      const lat=-Math.PI/2+row*Math.PI/6;
      const ring=Array.from({length:n},(_,i)=>P(x+rx*Math.cos(lat)*Math.cos(TAU*i/n),z+rz*Math.cos(lat)*Math.sin(TAU*i/n),y+h*Math.sin(lat)));
      if(prev)for(let i=0;i<n;i++){const j=(i+1)%n;face([prev[i],prev[j],ring[j],ring[i]],color)}
      prev=ring;
    }
  }
  function ribbon(a,b,width,color,material=0){
    const dx=b[0]-a[0],dz=b[2]-a[2],l=Math.hypot(dx,dz)||1;
    const edge=(p,k)=>[p[0]-k*dz/l,p[1],p[2]+k*dx/l];
    face([edge(a,-width/2),edge(b,-width/2),edge(b,width/2),edge(a,width/2)],color,1,material);
  }
  // Heights and shoreline distances in the packet are metres. Horizontal
  // scale is 22 units per kilometre; modest vertical relief aids recognition.
  const heights=new Float32Array(data.rows*data.cols),coast=new Int16Array(heights.length);
  {
    const cells=atob(data.cells);
    for(let k=0;k<heights.length;k++){
      const i=4*k,metres=cells.charCodeAt(i)+256*cells.charCodeAt(i+1);
      coast[k]=(cells.charCodeAt(i+2)-128)*2;
      heights[k]=.12+.029*metres*clamp(coast[k]/32,0,1);
    }
  }
  HarbourCivic.applyGrade(data,heights,coast);
  HarbourWanChaiSportsArt.applyGrade(data,heights,coast);
  HarbourKowloonGardens.applyGrade(data,heights,coast);
  if(typeof HarbourSouthernParks!=='undefined')HarbourSouthernParks.applyGrade(data,heights,coast);
  HarbourLaiChiWo.applyGrade(data,heights,coast);
  function gridPoint(col,row){
    const k=row*data.cols+col;
    return {x:data.x0+col*data.step,z:data.z0+row*data.step,y:heights[k],distance:coast[k],k};
  }
  function gridAt(x,z){
    const col=clamp(Math.round((x-data.x0)/data.step),0,data.cols-1);
    const row=clamp(Math.round((z-data.z0)/data.step),0,data.rows-1);
    return gridPoint(col,row);
  }
  const xyz=p=>[p.x,p.y,p.z];
  // Light the sampled slopes from the same side as the buildings. Level ground
  // keeps the colour of the source imagery, while opposing slopes differ in value.
  const landLight=new Float32Array(heights.length);
  for(let k=0;k<landLight.length;k++){
    const col=k%data.cols,row=Math.floor(k/data.cols);
    const left=Math.max(0,col-1),right=Math.min(data.cols-1,col+1);
    const top=Math.max(0,row-1),bottom=Math.min(data.rows-1,row+1);
    const dx=(heights[k-col+right]-heights[k-col+left])/((right-left)*data.step);
    const dz=(heights[bottom*data.cols+col]-heights[top*data.cols+col])/((bottom-top)*data.step);
    const direct=(.57*dx+.72-.40*dz)/Math.hypot(dx,1,dz);
    landLight[k]=.38+.62*Math.max(0,direct)/.72;
  }
  function landPolygon(points,material){
    for(let i=1;i<points.length-1;i++){
      for(const [x,y,z] of [points[0],points[i],points[i+1]]){
        const light=gridValue(landLight,x,z);
        vertices.push(x,y,z,light,light,light,material);
      }
    }
  }
  function coastFace(points,hex,tint,material){
    if(material===2.25)landPolygon(points,material);
    else face(points,hex,tint,material);
  }
  function landFace(tri){
    if(tri.every(p=>p.distance>=32)){
      for(const p of tri){
        const light=landLight[p.k];
        vertices.push(p.x,p.y,p.z,light,light,light,2);
      }
      return;
    }
    const inside=tri.filter(p=>p.distance>0);
    if(!inside.length)return;
    let points=[];
    if(inside.length===3)points=tri.map(xyz);
    else for(let i=0;i<3;i++){
      const a=tri[i],b=tri[(i+1)%3];
      if(a.distance>0)points.push(xyz(a));
      if((a.distance>0)!==(b.distance>0)){
        const f=a.distance/(a.distance-b.distance);
        points.push([a.x+(b.x-a.x)*f,.09,a.z+(b.z-a.z)*f]);
      }
    }
    landPolygon(points,2);
  }
  const seaReach=estuary?2100:1500;
  face([[-seaReach,0,-seaReach],[-seaReach,0,seaReach],[seaReach,0,seaReach],[seaReach,0,-seaReach]],'#378e93',1,1);
  const mappedCoast=HarbourCoast.terrain(data.coastMesh);
  function waterline(a,b){
    const dx=b[0]-a[0],dz=b[2]-a[2],length=Math.hypot(dx,dz);
    if(length<.006)return;
    // OSM coastline ways run with water to their left in these map coordinates.
    const width=.085,ox=-dz*width/length,oz=dx*width/length;
    const v=(p,n)=>[p[0]+ox*n,.015,p[2]+oz*n,1-n,0,0,.8];
    const innerA=v(a,0),innerB=v(b,0),outerA=v(a,1),outerB=v(b,1);
    vertices.push(...innerA,...innerB,...outerB,...innerA,...outerB,...outerA);
  }
  function landPatch(left,top,right,bottom,stride=1){
    const row=z=>{
      const points=[];
      for(let x=left;x<right;x+=stride)points.push(gridPoint(x,z));
      points.push(gridPoint(right,z));return points;
    };
    let upper=row(top);
    for(let z=top;z<bottom;z+=stride){
      const lower=row(Math.min(z+stride,bottom));
      for(let i=0;i<upper.length-1;i++){
        if(stride===1&&mappedCoast.draw(left+i,z,coastFace,terrainHeight,waterline))continue;
        const a=upper[i],b=upper[i+1],c=lower[i],d=lower[i+1];
        if(Math.max(a.distance,b.distance,c.distance,d.distance)<=0)continue;
        landFace([a,b,c]);landFace([b,d,c]);
      }
      upper=lower;
    }
  }
  const core=data.harbourGrid||data;
  const west=Math.round((core.x0-data.x0)/data.step),north=Math.round((core.z0-data.z0)/data.step);
  const east=west+core.cols-1,south=north+core.rows-1;
  const ridgeTag=el('lion-rock-elevation');
  const area=HarbourLionRock.frame(data,ridgeTag.dataset.cells.split(',').map(Number));
  const ridge={area,grid:null,capture:[],coarseDecks:[]};
  const loadRidge=HarbourLionRock.loader(ridgeTag,packet=>HarbourLionRock.decode(data,area,packet,coarseHeight),sync);
  // Keep the replaceable land and its one-cell stitching ring out of the static buffer.
  const l=area.west-1,r=area.east+1,t=area.north-1,b=area.south+1;
  landPatch(west,north,east,t);landPatch(west,b,east,south);
  landPatch(west,t,l,b);landPatch(r,t,east,b);
  const surrounding=vertices;vertices=[];
  landPatch(l,t,r,b);
  const coarseLand=vertices;vertices=surrounding;
  // The surrounding survey shares the core's grid edges. Upload its tiles on first sight.
  const regionalTiles=[];
  function tileStrip(left,top,right,bottom){
    for(let j=top;j<bottom;j+=32)for(let i=left;i<right;i+=32){
      const endX=Math.min(right,i+32),endZ=Math.min(bottom,j+32);
      let height=0;
      for(let row=j;row<=endZ;row++)for(let col=i;col<=endX;col++)
        height=Math.max(height,heights[row*data.cols+col]);
      const dx=(endX-i)*data.step/2,dz=(endZ-j)*data.step/2;
      regionalTiles.push({i,j,endX,endZ,coastal:mappedCoast.detailed(i,j,endX,endZ),x:data.x0+i*data.step+dx,y:height/2,z:data.z0+j*data.step+dz,
        radius:Math.hypot(dx,dz,height/2),meshes:{}});
    }
  }
  tileStrip(0,0,data.cols-1,north);tileStrip(0,south,data.cols-1,data.rows-1);
  tileStrip(0,north,west,south);tileStrip(east,north,data.cols-1,south);
  function shore(key,inland){
    const [x,,z]=ports[key],a=inland*rad;
    // The Science Park plaza has room for a 30-metre pad between buildings.
    const scale=key==='base'?.26:1;
    const place=local(x,z,a);
    const groundUnderPad=[[-1.25,-1.1],[1.25,-1.1],[1.25,1.1],[-1.25,1.1],[0,0]]
      .map(([u,v])=>{const [px,,pz]=place(u*scale,v*scale,0);return terrainHeight(px,pz)});
    const high=Math.max(...groundUnderPad),low=Math.min(...groundUnderPad)-.02;
    const P=(u,v,h)=>place(u*scale,v*scale,high+h*scale);
    block(P,0,0,(low-high)/scale,2.5,2.2,(high-low)/scale+.22,'#7c8e82','#d9c9a6');
    block(P,0,0,.22,1.9,1.6,.04,'#46786a');
    for(const offset of [-.32,.32])block(P,offset,0,.27,.12,.92,.03,'#fff1cd');
    block(P,0,0,.27,.68,.14,.03,'#fff1cd');
    ports[key][1]=high+.30*scale;
  }
  if(document.documentElement.dataset.page!=='explorer'){
    shore('base',0);shore('ma',0);shore('tai',0);
  }
  function terrainHeight(x,z){
    if(ridge.grid&&area.contains(x,z))return ridge.grid.height(x,z);
    if(z<data.z0){
      const grid=HarbourOutdoors.extensionGrid;
      if(grid&&x>=grid.x0&&x<=grid.frame[2]*.022&&z>=grid.z0)return grid.height(x,z);
    }
    if(estuary&&(x<data.x0||z<data.z0||z>data.z0+data.depth)){
      const regionalHeight=estuary.height(x,z);
      if(regionalHeight!==undefined)return regionalHeight;
    }
    return coarseHeight(x,z);
  }
  function coarseHeight(x,z){
    return gridValue(heights,x,z);
  }
  function gridValue(values,x,z){
    const col=clamp((x-data.x0)/data.step,0,data.cols-1.001);
    const row=clamp((z-data.z0)/data.step,0,data.rows-1.001);
    const k=Math.floor(row)*data.cols+Math.floor(col),u=col%1,v=row%1;
    const a=values[k],b=values[k+1],c=values[k+data.cols],d=values[k+data.cols+1];
    return u+v<=1?a+(b-a)*u+(c-a)*v:d+(c-d)*(1-u)+(b-d)*(1-v);
  }
  // The small waterfront pier projects beyond the seawall between grid cells.
  const pier=data.sciencePier.map(([x,z])=>[x*.022,z*.022]);
  const pierTop=Math.max(...pier.map(([x,z])=>terrainHeight(x,z)))+.015;
  const deck=pier.map(([x,z])=>[x,pierTop,z]);
  for(let i=0;i<deck.length;i++){
    const a=deck[i],b=deck[(i+1)%deck.length];
    face([[a[0],-.02,a[2]],[b[0],-.02,b[2]],b,a],'#9a998b');
  }
  face(deck,'#c1bba7');
  // Seven receding eaves follow the surveyed plan and roof height of the Aviary Pagoda.
  function aviaryPagoda(base,roofHeight){
    const cx=base.reduce((sum,p)=>sum+p[0],0)/base.length;
    const cz=base.reduce((sum,p)=>sum+p[2],0)/base.length;
    const floor=Math.min(...base.map(p=>p[1])),height=roofHeight-floor;
    const ring=(scale,level)=>base.map(([x,,z])=>[cx+(x-cx)*scale,floor+height*level,cz+(z-cz)*scale]);
    function band(low,high,ink){
      for(let i=0;i<low.length;i++){
        const j=(i+1)%low.length;
        face([low[i],low[j],high[j],high[i]],ink);
      }
    }
    for(let i=0;i<7;i++){
      const level=i/7,width=1-i*.052;
      const wall=ring(width*.77,level+.09),eave=ring(width,level+.096);
      band(ring(width*.77,level),wall,'#a74937');
      band(wall,eave,'#e2c8a4');
      const peak=ring(i===6?0:(width-.052)*.77,(i+1)/7);
      band(eave,peak,'#794536');
    }
  }
  // Three set-back bands suggest the museum's stacked volumes. The surveyed roof stays.
  function museumStacks(base,lengths,roofY,wall,roofInk,material){
    const cx=base.reduce((sum,p)=>sum+p[0],0)/base.length;
    const cz=base.reduce((sum,p)=>sum+p[2],0)/base.length;
    const at=(p,scale,level)=>[cx+(p[0]-cx)*scale,p[1]+(roofY-p[1])*level,cz+(p[2]-cz)*scale];
    const bands=[[0,.34,1],[.34,.68,.9],[.68,1,.82]];
    let start=0;
    for(const length of lengths){
      for(let i=0;i<length;i++){
        const j=start+i,k=start+(i+1)%length;
        let prev=1;
        for(const [lo,hi,scale] of bands){
          const a0=at(base[j],scale,lo),b0=at(base[k],scale,lo);
          const a1=at(base[j],scale,hi),b1=at(base[k],scale,hi);
          face([a0,b0,b1,a1],wall,1,material);
          if(scale!==prev){
            face([at(base[j],prev,lo),at(base[k],prev,lo),b0,a0],roofInk,1,4);
            prev=scale;
          }
        }
        face([at(base[j],.82,1),at(base[k],.82,1),at(base[k],1,1),at(base[j],1,1)],roofInk,1,4);
      }
      start+=length;
    }
  }
  // Named blocks in the LandsD packet, in local survey metres. Match roof
  // position and height so a sign stays off neighbouring or overlapping roofs.
  const litFrontages=[
    [-3285,15423,109.7], // 26 Nathan Road
    [-3257,15501,41],    // Sheraton harbour-facing screen
    [-3052,15593,43],    // K11 MUSEA terraces
    [-3142,15698,32.4]   // Regent waterfront
  ];
  function frontageAt(east,south,height){
    if(east<=-3330||east>=-2950||south<=15390||south>=15730)return 0;
    return 1+litFrontages.findIndex(([x,z,h])=>
      Math.abs(east-x)<4&&Math.abs(south-z)<4&&Math.abs(height-h)<.2);
  }
  // Actual survey roofs. Decorations are illustrative. Only the outer faces
  // looking toward the specified stretch of harbour can carry a motif.
  const festivalSites=[
    // east, south, wall height (m), direction from the building to the water
    [-2743,15224,40.4,.67,.74], // Tsim Sha Tsui Centre
    [-2677,15153,39.2,.67,.74], // Empire Centre
    [-3371,15483,116.8,.08,1],  // The Peninsula office tower
    [-3157,15241,230.5,-.72,.70], // The Masterpiece
    [-3052,15593,43,-.07,1],    // K11 MUSEA
    [-3570,15409,124.1,.13,.99],// One Peking
    [-5127,16676,291.7,.83,-.55], // The Center
    [-4898,16619,178.9,.64,-.77], // One IFC
    [-3192,17181,376.8,-.75,-.66], // Central Plaza
    [-2278,17040,127.5,-.37,-.93]  // Sino Plaza
  ];
  function festivalWall(vertices,base,count,roof,height,east,south,registeredHeight=height){
    if(east<-5200||east>-2150||south<15000||south>17300)return;
    const site=festivalSites.find(([x,z,h])=>Math.abs(east-x)<2&&Math.abs(south-z)<2&&Math.abs(registeredHeight/.022-h)<.12);
    if(!site)return;
    const nx=site[3],nz=site[4],ring=base.slice(0,count);
    const along=ring.map(p=>(p[0]-east*.022)*nz-(p[2]-south*.022)*nx);
    const left=Math.min(...along),right=Math.max(...along),middle=(left+right)*.5;
    const size=Math.min((right-left)*.53,height*.40),cy=roof-height*.29-size*.26;
    const signedArea=ring.reduce((sum,a,i)=>{
      const b=ring[(i+1)%count];return sum+(a[0]-east*.022)*(b[2]-south*.022)-(b[0]-east*.022)*(a[2]-south*.022);
    },0);
    for(let i=0;i<count;i++){
      const j=(i+1)%count,a=ring[i],b=ring[j],dx=b[0]-a[0],dz=b[2]-a[2];
      if((dz*nx-dx*nz)*Math.sign(signedArea)<.30*Math.hypot(dx,dz))continue;
      const lo=Math.max(a[1],b[1],cy-size),hi=Math.min(roof,cy+size);
      if(lo>=hi)continue;
      for(const [k,y] of [[i,lo],[j,lo],[j,hi],[i,lo],[j,hi],[i,hi]])
        vertices.push(ring[k][0],y,ring[k][2],(along[k]-middle)/size,(y-cy)/size,size,-3);
    }
  }
  function cityBlocks(encoded,sight=false,festivalVertices=null,libraryFacade=false,oldTaiPoStation=false){
    // Static walls and triangulated roofs share the terrain's metre grid.
    const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));
    const words=new DataView(bytes.buffer);let pos=0;
    const next=()=>{const value=words.getInt16(pos,true);pos+=2;return value};
    const walls=['#c9bea9','#9baaad','#c3cbbe','#d3c4b3','#91b5c1','#658c9e','#adb1a8','#91adb5','#94a6bd','#d5c4b3','#91bcb9'];
    const roofs=['#d6c6b2','#c2c9c9','#d3dbcf','#e0d4c5','#bacbd0','#abbaC3','#c1b79d','#e0e4e0','#c3cbd7','#dbcabc','#cad9d3'];
    while(pos<words.byteLength){
      const height=next()*.0022,style=next(),ringCount=next(),pointCount=next(),indexCount=next();
      const lengths=Array.from({length:ringCount},next),base=[];
      let sum=0,highest=-Infinity;
      for(let i=0;i<pointCount;i++){
        const x=next()*.022,z=next()*.022,y=terrainHeight(x,z);
        base.push([x,y-.07,z]);sum+=y;highest=Math.max(highest,y);
      }
      const y=Math.max(sum/pointCount+height,highest+Math.min(height,.04));
      const centre=base.reduce((c,p)=>[c[0]+p[0],c[1]+p[2]],[0,0]);
      if(!sight&&HarbourSights.replacesBuilding(centre[0]/(.022*pointCount),centre[1]/(.022*pointCount))){
        pos+=indexCount*2;continue;
      }
      const east=centre[0]/(.022*pointCount),south=centre[1]/(.022*pointCount);
      if(east < -2950 && south>10300 && south<11400 && CityTour.replaces(base,height/.022)){pos+=indexCount*2;continue;}
      if((south>-18000) && MuseumTour.replaces(base,height/.022)){pos+=indexCount*2;continue;}
      if((south>-18000) && BaytechTour.replaces(base,height/.022)){pos+=indexCount*2;continue;}
      if((south>-18000) && TechTour.replaces(base,height/.022)){pos+=indexCount*2;continue;}
      if((south>-18000) && HKSYUTour.replaces(base,height/.022)){pos+=indexCount*2;continue;}
      if((south>-18000) && HSUHKTour.replaces(base,height/.022)){pos+=indexCount*2;continue;}
      if((south>-18000) && EdUHKTour.replaces(base,height/.022)){pos+=indexCount*2;continue;}
      if((south>-18000) && HKMUTour.replaces(base,height/.022)){pos+=indexCount*2;continue;}
      if((east< -22000&&south>2000&&south<3650) && LUTour.replaces(base,height/.022)){pos+=indexCount*2;continue;}
      if(((east< -3000&&east> -9900)||(east>5400&&south>24900)) && HKUTour.replaces(base,height/.022)){pos+=indexCount*2;continue;}
      if(east>5400&&east<6750&&((south>10375&&south<11500)||(south>13800&&south<14000)) && USTTour.replaces(base,height/.022)){pos+=indexCount*2;continue;}
      if(((east>-1600&&east<-1400&&south>4600&&south<4800)||(east>-2650 && east<-2100 && south>10340 && south<11230)||(east>485&&east<700&&south>5100&&south<11560)) && BUTour.replaces(base,height/.022)){pos+=indexCount*2;continue;}
      if(east>-550&&east<1100&&south>760&&south<2480&&CUHKArchitecture.replaces(base,height/.022)){
        pos+=indexCount*2;continue;
      }
      if(east>600&&east<780&&south>2340&&south<2695&&CUHKEast.replaces(base,height/.022)){
        pos+=indexCount*2;continue;
      }
      // Keep the original roof plane and local ground reference. Only the surveyed
      // perimeter changes. No generic window texture or assumed floor spacing.
      const shell=!sight&&(style===0||style===2)&&ringCount===1&&HarbourOutdoors.rentalShell(east,south,height,base);
      if(shell){
        const feet=shell.ring.map(([x,z])=>[x*.022,terrainHeight(x*.022,z*.022)-.07,z*.022]);
        const cap=feet.map(([x,,z])=>[x,y,z]);
        for(let j=0;j<feet.length;j++){
          const k=(j+1)%feet.length;
          face([feet[j],feet[k],cap[k],cap[j]],'#d8d6ca');
        }
        for(const indices of shell.faces)face(indices.map(i=>cap[i]),'#afc4c2');
        pos+=indexCount*2;continue;
      }
      if(oldTaiPoStation&&HarbourOldTaiPoRailwayStation.matches(style,height/.022,lengths,base)){
        // Use the ground mesh's vertical datum and scale, not its horizontal .022 scale.
        HarbourOldTaiPoRailwayStation.draw((points,ink)=>face(points.map(([x,h,z])=>[x*.022,.12+h*.029,z*.022]),ink),
          (x,z)=>(terrainHeight(x*.022,z*.022)-.12)/.029,HarbourOutdoors.strips);
        pos+=indexCount*2;continue;
      }
      if(HarbourTstClock.matches(east,south,height/.022)){
        const [x,z]=HarbourTstClock.centre,floor=terrainHeight(x*.022,z*.022);
        HarbourTstClock.draw((points,ink)=>face(points.map(([e,h,s])=>[e*.022,floor+h*.022,s*.022]),ink));
        pos+=indexCount*2;continue;
      }
      if(HarbourLuiSengChun.replaces(east,south,height/.022,base)){
        pos+=indexCount*2;continue;
      }
      const libraryPart=HarbourCentralLibrary.match(east,south,height/.022);
      if(libraryPart){
        const floor=terrainHeight(-1526*.022,17198*.022);
        const rings=HarbourRecreation.data['hong-kong-central-library'].building[libraryPart];
        HarbourCentralLibrary.draw(libraryPart,rings,(points,ink,material=0)=>
          face(points.map(([x,h,z])=>[x*.022,floor+h*.022,z*.022]),ink,1,material,material!==0),HarbourOutdoors.strips);
        pos+=indexCount*2;continue;
      }
      const civic=HarbourCivic.match(east,south,height/.022);
      if(civic){
        const floor=terrainHeight(east*.022,south*.022);
        HarbourCivic.draw(civic,(points,ink,material=0)=>
          face(points.map(([x,h,z])=>[x*.022,floor+h*.022,z*.022]),ink,1,material,material!==0),HarbourOutdoors.strips);
        pos+=indexCount*2;continue;
      }
      const harbourPart=HarbourRecreation.mappedBuilding(east,south,height/.022);
      if(harbourPart){
        if(harbourPart!=='fireboat'){
          const floor=terrainHeight(-3370*.022,15496*.022);
          HarbourRecreation.peninsulaBuilding(harbourPart,(points,ink,material=0)=>
            face(points.map(([x,h,z])=>[x*.022,floor+h*.022,z*.022]),ink,1,material,material!==0),HarbourOutdoors.strips);
        }
        pos+=indexCount*2;continue;
      }
      if(HarbourStadiums.replaces(east,south,height/.022,style)){
        pos+=indexCount*2;continue;
      }
      if(height>100*.022&&HarbourRankedTowers.replaces(east,south,height/.022)){
        pos+=indexCount*2;continue;
      }
      if((typeof HarbourAirportPlaces!=='undefined'&&HarbourAirportPlaces.replaces(east,south,height/.022))||
        HarbourKowloonHeritage.replaces(east,south,height/.022)||
        HarbourWanChaiSportsArt.replaces(east,south,height/.022)||HarbourUrbanParks.isYamenSurveyBlock(east,south,height/.022)){
        pos+=indexCount*2;continue;
      }
      // The surveyed two-ring stand sits over the Victoria Park Centre Court.
      if(ringCount===2&&Math.abs(east+1527)<12&&Math.abs(south-16869)<12&&Math.abs(height/.022-13)<.1){
        const ring=base.map(([x,,z])=>[x/.022,z/.022]),floor=y-height;
        HarbourUrbanParks.standModel([ring.slice(0,lengths[0]),ring.slice(lengths[0])],height/.022,(ps,ink)=>
          face(ps.map(([x,h,z])=>[x*.022,floor+h*.022,z*.022]),ink));
        pos+=indexCount*2;continue;
      }
      const terminal=HarbourHkgTerminals.identify(east,south,height/.022);
      if(terminal&&ringCount===1){
        const ring=base.map(([x,,z])=>[x/.022,z/.022]),floor=y-height;
        HarbourHkgTerminals.draw(terminal,ring,height/.022,(points,ink,material)=>
          face(points.map(([x,h,z])=>[x*.022,floor+h*.022,z*.022]),ink,1,material),HarbourOutdoors.strips);
        pos+=indexCount*2;continue;
      }
      if(height>160*.022){
        const tower=HarbourRankedTowers.match(east,south,height/.022);
        if(tower){
          const [cx,cz]=tower.centre,floor=terrainHeight(cx*.022,cz*.022);
          HarbourRankedTowers.draw(tower,(points,ink,material,glass)=>{
            face(points.map(([x,h,z])=>[x*.022,floor+h*.022,z*.022]),ink,1,material,glass);
          });
          if(festivalVertices&&tower.panel){
            const [outline,h]=tower.panel;
            const wall=outline.map(([dx,dz])=>[(cx+dx)*.022,floor,(cz+dz)*.022]);
            festivalWall(festivalVertices,wall,wall.length,floor+h*.022,h*.022,cx,cz,height);
          }
          pos+=indexCount*2;continue;
        }
      }
      if(style===5||style===15){
        const key=style===5?'boc':'hsbc',site=HarbourCentralTowers.sites[key];
        const cx=centre[0]/(.022*pointCount),cz=centre[1]/(.022*pointCount);
        if(Math.hypot(cx-site.centre[0],cz-site.centre[1])<10){
          const floor=terrainHeight(site.centre[0]*.022,site.centre[1]*.022);
          HarbourCentralTowers.draw(key,(points,ink,material)=>
            face(points.map(([x,h,z])=>[x*.022,floor+h*.022,z*.022]),ink,1,material));
          pos+=indexCount*2;continue;
        }
      }
      if(style===17){
        const floor=y-height;
        HarbourExhibition.hallFaces((points,ink)=>face(points.map(([x,h,z])=>[x*.022,floor+h*.022,z*.022]),ink));
        pos+=indexCount*2;
        continue;
      }
      if(style===11){
        aviaryPagoda(base.slice(0,lengths[0]),y);
        pos+=indexCount*2;
        continue;
      }
      const top=base.map(([x,,z])=>[x,y,z]);
      // The Coliseum's roof overhangs its narrower lower walls.
      if(style===9)for(const p of base){
        p[0]=.68*p[0]+.32*centre[0]/pointCount;
        p[2]=.68*p[2]+.32*centre[1]/pointCount;
      }
      const campus=HarbourCampuses.buildingCampus(centre[0]/(.022*pointCount),centre[1]/(.022*pointCount));
      // Styles 12â€“17 are illustrative harbour exteriors. They are not measured copies.
      const varied={12:['#9aafbc','#c5d0d6'],13:['#c4b5a4','#ddd2c4'],14:['#9aa39c','#cfd4cf'],
        15:['#8d98a1','#d5dde2'],16:['#c4a27a','#d8c3a2'],17:['#e7eef2','#f7f8f6']};
      // Keep the original roof triangulation. Replace just the south wall
      // on the matching Tolo block, including its five curved glass storeys.
      const shawScience=pointCount===26&&east>364&&east<365&&south>1810&&south<1811&&
        CUHKUpper.scienceMatch(base,height/.022);
      if(shawScience){
        const P=local(0,0,0,y);
        CUHKUpper.science((ps,ink,material)=>face(ps.map(([x,h,z])=>P(x*.022,z*.022,h*.022)),ink,1,material),
          (x,z,h,w,d,r,ink,cap)=>block(P,x*.022,z*.022,h*.022,w*.022,d*.022,r*.022,ink,cap));
      }
      const libraryWing=campus==='cuhk'&&east>=7&&east<61&&south>=1714&&south<1741&&
        ((pointCount===15&&Math.abs(east-59.93)<.1&&Math.abs(south-1740.13)<.1&&Math.abs(height/.022-17.6)<.01)
        ||(pointCount===4&&Math.abs(east-7.5)<.01&&Math.abs(height/.022-43)<.01)
        ||(pointCount===5&&Math.abs(east-26.6)<.1&&Math.abs(height/.022-16.5)<.01));
      const wall=libraryWing?'#e8e5da':varied[style]?varied[style][0]:campus==='cuhk'?'#bba9a8':campus==='science'?'#aac5bc':campus==='cityu'?'#c2a79c':campus==='hkbu'?'#6f8caf':campus==='polyu'?'#b85c68':campus==='lingnan'?'#5f8f62':campus==='eduhk'?'#c19645':walls[style];
      if(Math.abs(east+1962.75)<.10&&Math.abs(south-13404.57)<.10&&Math.abs(height/.022-16.8)<.05){
        HarbourKowloonGardens.theatreGarden((ps,ink)=>face(ps.map(([x,h,z])=>[x*.022,y+h*.022,z*.022]),ink));
      }
      const roof=shawScience?'#b5b8b4':libraryWing?'#ded8c5':varied[style]?varied[style][1]:campus==='cuhk'?'#cdc0d0':campus==='science'?'#b0cfc9':campus==='cityu'?'#d8c4b8':campus==='hkbu'?'#c5d3e4':campus==='polyu'?'#e7b7be':campus==='lingnan'?'#c3dcb4':campus==='eduhk'?'#f0d7a2':roofs[style];
      // The integer selects the wall's horizontal axis. Its fraction aligns the
      // repeated 3.6-metre floor bands with this roof, including on hillsides.
      const floorPhase=.45*((y/(.022*3.6))%1);
      const frontage=frontageAt(centre[0]/(pointCount*.022),centre[1]/(pointCount*.022),height/.022);
      if(festivalVertices)festivalWall(festivalVertices,base,lengths[0],y,height,centre[0]/(pointCount*.022),centre[1]/(pointCount*.022));
      const pingShan=libraryFacade&&HarbourPingShanLibrary.matches(style,height/.022,lengths,base);
      let start=0;
      for(const length of lengths){
        for(let i=0;i<length;i++){
          const j=start+i,k=start+(i+1)%length;
          if(shawScience){
            if(j>=15&&j<20)continue;
            const end=j>=11&&j<=14||j>=20&&j<=22;
            face([base[j],base[k],top[k],top[j]],end?'#464f54':'#c6c8c2',1,end?0:5,true);
            continue;
          }
          const runsNorth=Math.abs(base[j][2]-base[k][2])>Math.abs(base[j][0]-base[k][0]);
          const wallType=style>=4&&style<=6?12+2*(style-4):5;
          let material=wallType+Number(runsNorth)+floorPhase;
          if(style>=12&&style<=17)material=41+2*(style-12)+Number(!runsNorth)+floorPhase;
          // Harbour podiums stay under material 5 so they do not use the tower grid.
          if(style===3)material=4.55+(runsNorth?.22:0)+floorPhase*.35;
          if(style===1||style===9)material=0;
          if(style===8)material=21;
          if(pingShan)HarbourPingShanLibrary.wall(base[j],base[k],y,i,(points,ink)=>{
            // Render the panel material in the wall's existing plane, not on top of another face.
            face(points,ink||wall,1,ink?57:material+128*frontage,!ink);
          });
          else if(style!==16)face([base[j],base[k],top[k],top[j]],wall,1,material+128*frontage,true);
        }
        start+=length;
      }
      // The eastern wing is one specific block in the original Tolo packet.
      if(libraryWing&&pointCount===15){
        const P=local(0,0,0,y);
        CUHKGuide.library((x,z,h,w,d,r,ink,cap)=>block(P,x*.022,z*.022,h*.022,w*.022,d*.022,r*.022,ink,cap));
      }
      if(pointCount===4&&Math.abs(east-70.5)<.01&&Math.abs(south-1740.5)<.01&&Math.abs(height/.022-6)<.01){
        const P=local(0,0,0,y);
        CUHKGuide.entrance((x,z,h,w,d,r,ink,cap)=>block(P,x*.022,z*.022,h*.022,w*.022,d*.022,r*.022,ink,cap));
      }
      if(style===16)museumStacks(base,lengths,y,wall,roof,49+floorPhase);
      for(let i=0;i<indexCount;i+=3)face([top[next()],top[next()],top[next()]],roof,1,style===7?19:4);
    }
  }
  const roadLift=.055;
  terrainHeight.ridge=ridge;
  HarbourOutdoors.terrain(vertices,data,terrainHeight);
  for(const [width,points] of data.roads.major)
    HarbourRoadMesh.appendDeck(vertices,data,terrainHeight,points,width,roadLift);
  for(const lane of HarbourTraffic.lanes)
    HarbourRoadMesh.appendDeck(vertices,data,terrainHeight,lane.points,18,roadLift+.012);
  // Sample the viaduct and trains on one elevation profile.
  function railHeight(p){
    return terrainHeight(p.x*.022,p.z*.022)+.09+p.lift*.029;
  }
  // Shared ways are drawn once, even where several passenger routes overlap.
  // A flat chord between vertices is only a few grey pixels wide and drops
  // through the ground between samples, so the alignment breaks up when you
  // look along it. Drape each way on the terrain grid instead. The deck is
  // wider than the painted stroke so the shader can hold the line at about
  // two pixels; it discards the surplus. A small lift bias keeps parallel
  // ways from fighting where their decks overlap.
  const railDeck={east:33,tuen:34,light:35,tram:36,tung:37,express:38};
  const railWidth={east:42,tuen:42,light:34,tram:28,tung:42,express:42};
  for(const {mode,kind,points} of HarbourRail.surfacePaths){
    if(kind===2||!railDeck[mode])continue;
    // Repeated tram samples give the deck a zero-length normal. Keep the route intact.
    const deckPoints=mode==='tram'?points.filter(([x,z,lift],i)=>
      !i||x!==points[i-1][0]||z!==points[i-1][1]||lift!==points[i-1][2]):points;
    if(deckPoints.length<2)continue;
    const shaped=deckPoints.map(([x,z,lift])=>[x,z,lift*(.029/.022)]);
    const bias=(Math.abs(points[0][0]|0)%5)*.0012;
    HarbourRoadMesh.appendDeck(vertices,data,terrainHeight,shaped,railWidth[mode],.10+bias,railDeck[mode],undefined,true);
    if(kind!==1)continue;
    let pierAt=-100,distance=0,last=null;
    for(const [px,pz,lift] of points){
      const x=px*.022,z=pz*.022,y=railHeight({x:px,z:pz,lift});
      if(last){
        distance+=Math.hypot(x-last[0],z-last[2])/.022;
        if(lift>5&&distance-pierAt>60){
          const floor=terrainHeight(x,z),P=local(x,z,Math.atan2(z-last[2],x-last[0]),floor);
          block(P,0,0,0,.09,.12,Math.max(.01,y-floor-.02),'#a39e8c');pierAt=distance;
        }
      }
      last=[x,y,z];
    }
  }
  const localDecks=ridge.capture;
  ridge.capture=null;terrainHeight.ridge=null;
  captureWalls=true;
  cityBlocks(data.buildings);
  CityTour.draw((x,z)=>terrainHeight(x*.022,z*.022)/.022,(ps,ink)=>face(ps.map(([x,h,z])=>[x*.022,h*.022,z*.022]),ink));
  GreensTour.draw((x,z)=>terrainHeight(x*.022,z*.022)/.022,(ps,ink)=>face(ps.map(([x,h,z])=>[x*.022,h*.022,z*.022]),ink));
  MuseumTour.draw((x,z)=>terrainHeight(x*.022,z*.022)/.022,(ps,ink)=>face(ps.map(([x,h,z])=>[x*.022,h*.022,z*.022]),ink));
  BaytechTour.draw((x,z)=>terrainHeight(x*.022,z*.022)/.022,(ps,ink)=>face(ps.map(([x,h,z])=>[x*.022,h*.022,z*.022]),ink));
  TechTour.draw((x,z)=>terrainHeight(x*.022,z*.022)/.022,(ps,ink)=>face(ps.map(([x,h,z])=>[x*.022,h*.022,z*.022]),ink));
  HKSYUTour.draw((x,z)=>terrainHeight(x*.022,z*.022)/.022,(ps,ink)=>face(ps.map(([x,h,z])=>[x*.022,h*.022,z*.022]),ink));
  HSUHKTour.draw((x,z)=>terrainHeight(x*.022,z*.022)/.022,(ps,ink)=>face(ps.map(([x,h,z])=>[x*.022,h*.022,z*.022]),ink));
  EdUHKTour.draw((x,z)=>terrainHeight(x*.022,z*.022)/.022,(ps,ink)=>face(ps.map(([x,h,z])=>[x*.022,h*.022,z*.022]),ink));
  HKMUTour.draw((x,z)=>terrainHeight(x*.022,z*.022)/.022,(ps,ink)=>face(ps.map(([x,h,z])=>[x*.022,h*.022,z*.022]),ink));
  LUTour.draw((x,z)=>terrainHeight(x*.022,z*.022)/.022,(ps,ink)=>face(ps.map(([x,h,z])=>[x*.022,h*.022,z*.022]),ink));
  HKUTour.draw((x,z)=>terrainHeight(x*.022,z*.022)/.022,(ps,ink)=>face(ps.map(([x,h,z])=>[x*.022,h*.022,z*.022]),ink));
  USTTour.draw((x,z)=>terrainHeight(x*.022,z*.022)/.022,(ps,ink)=>face(ps.map(([x,h,z])=>[x*.022,h*.022,z*.022]),ink));
  BUTour.draw((x,z)=>terrainHeight(x*.022,z*.022)/.022,(ps,ink)=>face(ps.map(([x,h,z])=>[x*.022,h*.022,z*.022]),ink));
  CUHKArchitecture.hall((points,ink)=>face(points.map(([a,h,b])=>
    [a*.022,terrainHeight(582*.022,1549*.022)+h*.022,b*.022]),ink));
  // The pool deck uses its own ground sample, downhill from the centre.
  {
    const y=Math.max(...[[69,1894],[125,1894],[69,1918],[125,1918]].map(([x,z])=>terrainHeight(x*.022,z*.022)));
    function poolRect(x,z,w,d,height,ink){
      face([[x,z],[x+w,z],[x+w,z+d],[x,z+d]].map(([a,b])=>[a*.022,y+height*.022,b*.022]),ink);
    }
    poolRect(69,1894,56,24,1.1,'#e2ded1');
    poolRect(72,1896,50,20,1.2,'#55b2c4');
    for(let i=1;i<8;i++)poolRect(72,1896+2.5*i,50,.14,1.31,'#d5f2ed');
    for(const [x,z,w,d] of [[69,1894,56,0],[69,1918,56,0],[69,1894,0,24],[125,1894,0,24]])
      face([[x,-18,z],[x+w,-18,z+d],[x+w,1.1,z+d],[x,1.1,z]].map(([a,h,b])=>[a*.022,y+h*.022,b*.022]),'#c0bbac');
  }
  for(const site of CUHKArchitecture.sites){
    const [x,z]=site.datum||site.anchor,floor=terrainHeight(x*.022,z*.022);
    CUHKArchitecture.draw(site,(points,ink)=>
      face(points.map(([a,h,b])=>[a*.022,floor+h*.022,b*.022]),ink));
  }
  for(const {id,anchor:[x,z]} of CUHKEast.sites){
    const floor=terrainHeight(x*.022,z*.022);
    CUHKEast.draw(id,(points,ink,mat=0)=>
      face(points.map(([a,h,b])=>[a*.022,floor+h*.022,b*.022]),ink,1,mat),HarbourOutdoors.strips);
  }
  // The tower footprints are present on the chart but have no 3D packet.
  for(const t of CUHKUpper.towers){
    const floor=terrainHeight(t.x*.022,t.z*.022);
    CUHKUpper.waterTower(t,(points,ink)=>face(points.map(([x,h,z])=>[x*.022,floor+h*.022,z*.022]),ink));
  }
  function campusFace(points,ink,east,south){
    const floor=east==null?null:terrainHeight(east*.022,south*.022);
    face(points.map(([x,h,z])=>[x*.022,(floor??terrainHeight(x*.022,z*.022))+h*.022,z*.022]),ink);
  }
  CUHKGuide.landscape(campusFace);
  CUHKGuide.hillside(campusFace);
  function landmark(x,z){return local(x,z,0,gridAt(x,z).y)}
  // The surveyed auditorium shell and legs are drawn by TechTour.
  const lookout=ground(21.02,21.35),tower=landmark(lookout[0],lookout[2]);
  block(tower,0,0,0,.17,.17,.72,'#e7dfd2');
  for(let i=0;i<48;i++){
    const a=i*Math.PI/8,b=(i+1)*Math.PI/8;
    const ramp=(angle,radius,y)=>tower(Math.cos(angle)*radius,Math.sin(angle)*radius,y);
    face([ramp(a,.26,i*.014),ramp(a,.12,i*.014),ramp(b,.12,(i+1)*.014),ramp(b,.26,(i+1)*.014)],'#e0c4a4');
  }
  disk(tower,0,0,.72,.36,'#ac6553');
  // Surveyed tower positions anchor the two different cable profiles on Route 8.
  for(const [name,pylons] of Object.entries(HarbourHighwayData.towers)){
    if(pylons.length!==2)continue;
    const [a,b]=pylons,dx=b[0]-a[0],dz=b[1]-a[1],span=Math.hypot(dx,dz);
    const sx=-dz/span,sz=dx/span,suspension=name==='Tsing Ma Bridge';
    const point=(t,offset,level)=>{
      const x=a[0]+dx*t+sx*offset,z=a[1]+dz*t+sz*offset;
      return [x*.022,level,z*.022];
    };
    const floor=t=>terrainHeight((a[0]+dx*t)*.022,(a[1]+dz*t)*.022);
    const deck=t=>floor(t)+.082+.022*HarbourHighways.deckRise(name,a[0]+dx*t,a[1]+dz*t);
    const top=[a,b].map((p,i)=>floor(i)+p[2]*.022);
    function member(p,q,r,colour){
      // Two crossed faces keep a narrow cable visible at any camera bearing.
      for(const n of [[sx,0,sz],[dx/span,1,dz/span]]){
        const edge=(v,k)=>v.map((c,i)=>c+k*n[i]*r*.022);
        face([edge(p,-1),edge(q,-1),edge(q,1),edge(p,1)],colour);
      }
    }
    for(const t of [0,1]){
      for(const side of (suspension?[-16,16]:[0]))
        member(point(t,side,floor(t)),point(t,side,top[t]),suspension?4:6,'#aeb5af');
      if(suspension)member(point(t,-16,top[t]),point(t,16,top[t]),4,'#bdc2bb');
    }
    for(const side of [-16,16]){
      if(suspension){
        const sag=(top[0]+top[1])/2-deck(.5)-.22;
        let last=point(0,side,top[0]);
        for(let i=1;i<=32;i++){
          const t=i/32,y=top[0]+(top[1]-top[0])*t-4*sag*t*(1-t),p=point(t,side,y);
          member(last,p,1.8,'#edf0db');
          if(i<32)member(point(t,side,deck(t)),p,.9,'#b8c6ba');
          last=p;
        }
        for(const t of [0,1]){
          const anchor=t===0?-.25:1.25;
          member(point(t,side,top[t]),point(anchor,side,deck(anchor)),1.8,'#e5e8d5');
        }
      }else{
        for(const t of [0,1])for(const sign of [-1,1])for(let i=1;i<=12;i++){
          const inside=(t===0&&sign===1)||(t===1&&sign===-1);
          const foot=t+sign*(inside?.47:.25)*i/12;
          const head=top[t]-(12-i)*.065;
          member(point(t,0,head),point(foot,side,deck(foot)),1.1,'#d4dfd3');
        }
      }
    }
  }
  captureWalls=false;
  const peakTram=typeof ExplorerPeak==='undefined'?null:ExplorerPeak?.renderer(terrainHeight,face,project,sync);
  peakTram?.fixed();
  const fixed=Float32Array.from(vertices);
  // Build each vehicle mesh once. Only position and orientation change per frame.
  const vehicleMeshes=new Map();
  function vehicleMesh(vehicle){
    const key=vehicle.kind+vehicle.colour;
    if(vehicleMeshes.has(key))return vehicleMeshes.get(key);
    const mobile=vertices;vertices=[];
    const P=local(0,0,0),m=HarbourTraffic.models[vehicle.kind];
    const l=m.length*.022,w=m.width*.022,h=m.height*.022;
    block(P,0,0,0,l,w,h*.45,vehicle.colour);
    const cabin=vehicle.kind==='car'?.56:.88;
    block(P,-l*.035,0,h*.45,l*cabin,w*.89,h*.55,'#455e66',vehicle.colour);
    if(vehicle.kind==='bus'){
      block(P,-l*.035,0,h*.68,l*cabin+.01,w*.91,h*.09,vehicle.colour);
      block(P,-l*.21,0,h,l*.2,w*.45,h*.065,'#bdc7bc');
    }else if(vehicle.kind==='van'){
      block(P,-l*.22,0,h*.47,l*.48,w*.91,h*.51,vehicle.colour);
    }
    const mesh=Float32Array.from(vertices);
    vertices=mobile;vehicleMeshes.set(key,mesh);return mesh;
  }
  function roadTraffic(){
    const pixelsPerUnit=view.f*cssWidth/W;
    function drawVehicle(v,p,lift,regional){
      const x=p.x*.022,z=p.z*.022;
      const y=terrainHeight(x,z)+roadLift+.045+lift, [sx,sy,depth]=project([x,y,z]);
      if(depth<.1||sx< -15||sy< -15||sx>W+15||sy>H+15||p.size<=.02)return;
      const c=Math.cos(p.angle),s=Math.sin(p.angle);
      const scale=regional?HarbourTraffic.regionalScale:HarbourTraffic.symbolScale;
      const displaySize=p.size*scale(pixelsPerUnit*.022/depth,map.zoom);
      const slope=(terrainHeight(x+c*.35,z+s*.35)-terrainHeight(x-c*.35,z-s*.35))/.7+(p.slope||0);
      // Lung Cheung Road beneath Waterloo Road. Fit the traffic symbol into
      // the drawn gap and let the deck depth-test each fragment, even side-on.
      // Coordinates are chart metres. The small offsets are display units.
      let fit=0;
      if(regional&&p.z>10075&&p.z<10098&&Math.abs(p.x+2348)<45&&
          !p.rise&&Math.abs(c)>.95&&HarbourHighwayData.names[v.road]?.[0]==='Lung Cheung Road'){
        const half=HarbourTraffic.models[v.kind].length*displaySize/2;
        fit=clamp((20+half-Math.abs(p.x+2348))/10,0,1);
      }
      // The remaining low spans use the same depth-tested symbol. Only the
      // affected carriageway approaches are eligible, never elevated traffic.
      let masks;
      if(regional&&!p.rise&&p.x>=-4900&&p.x<=115&&p.z>=10145&&p.z<=10830){
        const road=HarbourHighwayData.names[v.road]?.[0];
        const reach=HarbourTraffic.models[v.kind].length*displaySize/2;
        // Measure proximity to the mapped span, rather than the whole junction.
        function nearSpan(ax,az,bx,bz,width){
          const dx=bx-ax,dz=bz-az;
          const t=clamp(((p.x-ax)*dx+(p.z-az)*dz)/(dx*dx+dz*dz),0,1);
          const edge=Math.hypot(p.x-ax-t*dx,p.z-az-t*dz)-width/2;
          fit=Math.max(fit,clamp((reach+4-edge)/4,0,1));
        }
        // At zero-rise spans the two surfaces share depth. Subtract the
        // actual straight deck rectangles from the lower symbol only.
        // Each tuple is [start x,z, end x,z, full width] in chart metres.
        if(road==='Lung Cheung Road'){
          if(p.x<-4800&&Math.abs(c)>.9){ // Tai Po Road
            nearSpan(-4857,10232,-4878,10219,5.6);
            nearSpan(-4851,10216,-4852,10228,4.95);
            nearSpan(-4852,10228,-4861,10239,4.95);
          }
          if(Math.abs(p.x+2062)<50){ // Chuk Yuen Road
            nearSpan(-2074,10216,-2064,10200,14.9);
            nearSpan(-2064,10200,-2039,10168,14.9);
          }
          if(Math.abs(p.x-55)<55){ // Hammer Hill Road
            nearSpan(1,10797,60,10772,8.7);
            nearSpan(60,10772,102,10742,8.7);
            nearSpan(109,10750,67,10780,8.7);
            nearSpan(67,10780,5,10807,8.7);
          }
          if(Math.abs(p.x+4070)<35&&Math.abs(p.z-10327)<40)
            masks=[[-4072,10303,-4069,10352,8.7]]; // Nam Cheong Street
          if(Math.abs(p.x+1535)<40&&Math.abs(p.z-10291)<45)
            masks=[[-1542,10334,-1532,10265,5.6],[-1529,10265,-1539,10334,5.6]]; // Fung Mo Street
          if(Math.abs(p.x+622)<45&&Math.abs(p.z-10368)<42)
            masks=[[-631,10386,-624,10347,11.8],[-612,10351,-619,10390,11.8]]; // Po Kong Village Road
        }else if(road==='Tai Po Road'&&Math.abs(s)>.8){
          nearSpan(-4557,10379,-4587,10350,9.4);
          if(Math.abs(p.x+4580)<35&&Math.abs(p.z-10334)<40)
            masks=[[-4598,10318,-4557,10360,9.4]];
        }else if(road==='Nam Cheong Street'&&Math.abs(p.x+4252)<30&&Math.abs(p.z-10375)<40){
          masks=[[-4248,10379,-4259,10385,9.4],[-4259,10373,-4248,10367,12.85]];
        }
      }
      const start=vertices.length;
      const mesh=vehicleMesh(v);
      for(let j=0;j<mesh.length;j+=7){
        // Omit vertical walls on the compact overhead symbol. Subpixel
        // slivers can otherwise poke through the deck with multisampling.
        if(fit===1&&view.sp>.5){
          const k=j-j%21;
          if(mesh[k+1]!==mesh[k+8]||mesh[k+1]!==mesh[k+15])continue;
        }
        const u=mesh[j]*displaySize,h=mesh[j+1]*displaySize,w=mesh[j+2]*displaySize;
        const vx=x+u*c-w*s,vz=z+u*s+w*c;
        let vy=y+h+slope*u;
        if(fit){
          const fraction=h/(HarbourTraffic.models[v.kind].height*.022*displaySize);
          const compact=terrainHeight(vx,vz)+.082+.0005+.002*fraction;
          vy+=(compact-vy)*fit;
        }
        vertices.push(vx,vy,vz,mesh[j+3],mesh[j+4],mesh[j+5],0);
      }
      if(masks)for(const rect of masks)clipLowerTraffic(start,rect);
    }
    // Keep each triangle's outside pieces, passing only its inside portion
    // on to the next edge. Interpolate all seven vertex components together.
    function clipLowerTraffic(start,[x,z,endX,endZ,width]){
      const length=Math.hypot(endX-x,endZ-z),c=(endX-x)/length,s=(endZ-z)/length;
      const src=vertices.splice(start);
      for(let k=0;k<src.length;k+=21){
        let poly=[0,7,14].map(i=>src.slice(k+i,k+i+7));
        for(const [u,v,margin] of [[c,s,0],[-c,-s,length],[s,-c,width/2],[-s,c,width/2]]){
          if(poly.length<3)break;
          const inside=[],outside=[];
          const distance=p=>u*(p[0]/.022-x)+v*(p[2]/.022-z)+margin;
          let a=poly.at(-1),da=distance(a);
          for(const b of poly){
            const db=distance(b);
            if((da<0)!==(db<0)){
              const t=da/(da-db),cut=a.map((n,i)=>n+t*(b[i]-n));
              inside.push(cut);outside.push(cut);
            }
            (db<0?outside:inside).push(b);
            a=b;da=db;
          }
          for(let j=2;j<outside.length;j++)vertices.push(...outside[0],...outside[j-1],...outside[j]);
          poly=inside;
        }
      }
    }
    for(const v of HarbourTraffic.fleet){
      const p=HarbourTraffic.position(v,watch);
      drawVehicle(v,p,HarbourHighways.trafficLift(p.x,p.z),false);
    }
    if(map.onboard||map.zoom>=1.2){
      const radius=map.onboard?2400:Math.min(3600,Math.max(1000,view.distance/.022*1.5));
      const vehicles=HarbourTraffic.nearby(view.target[0]/.022,view.target[2]/.022,radius,watch,selected?.road);
      for(const v of vehicles)drawVehicle(v,v.p,v.p.rise*.022,true);
    }
  }
  const trainMeshes=new Map();
  function coachMesh(line,cab,baggage){
    const key=line.name+cab+(baggage?'baggage':'');
    if(trainMeshes.has(key))return trainMeshes.get(key);
    const mobile=vertices;vertices=[];
    if(line.stock){
      HarbourRail.cafCoach(line.stock,cab,baggage,face);
      const mesh=Float32Array.from(vertices);vertices=mobile;trainMeshes.set(key,mesh);return mesh;
    }
    const P=local(0,0,0);
    if(line===HarbourRail.lines.tram){
      // A single, schematic Hong Kong Island double-decker: two rows of windows
      // and one trailing trolley pole. This is a simulated car, not a live vehicle.
      block(P,0,0,.01,.78,.81,.09,'#343f40');
      block(P,0,0,.10,.98,.96,.25,'#23634d');
      block(P,0,0,.35,.95,.91,.20,'#294a55');
      block(P,0,0,.55,.98,.96,.105,'#297151','#fae9bd');
      block(P,0,0,.655,.95,.91,.245,'#304c55');
      block(P,0,0,.9,.99,.99,.065,'#e8d8ac','#fff0c8');
      for(const u of [-.44,-.26,-.08,.10,.28,.44]){
        for(const side of [-1,1]){
          // Mullions, not solid full-width boxes, preserve clear deck separation.
          const v=side*.459,post=(lo,hi)=>face([P(u-.011,v,lo),P(u+.011,v,lo),P(u+.011,v,hi),P(u-.011,v,hi)],'#e8d9b4');
          post(.35,.55);post(.655,.90);
        }
      }
      // Neutral destination board; displays no invented route number.
      block(P,.479,0,.695,.012,.47,.115,'#ede2bf');
      block(P,.12,0,.962,.07,.17,.035,'#546458');
      const pole=(v)=>face([P(.14,v,.984),P(.15,v,1.008),P(-.35,v,1.255),P(-.36,v,1.227)],'#4a5047');
      pole(-.022);pole(.022);
      face([P(.15,-.022,1.008),P(.15,.022,1.008),P(-.35,.022,1.255),P(-.35,-.022,1.255)],'#60655b');
      const mesh=Float32Array.from(vertices);vertices=mobile;trainMeshes.set(key,mesh);return mesh;
    }
    // Normalized length and width allow each coach to clip at the tunnel portal.
    block(P,0,0,0,1,.98,.28,'#53636b',line.stripe);
    block(P,0,0,.28,.98,1,.20,line.stripe);
    block(P,0,0,.48,.94,.92,.32,'#314b57','#f0f0de');
    block(P,-.07,0,.80,.38,.54,.09,'#9dacab','#c9d0c5');
    if(line===HarbourRail.lines.light)block(P,0,0,.72,.91,.94,.08,'#e3ba59');
    if(cab)block(P,cab*.42,0,.80,.10,.69,.018,'#324e58');
    const mesh=Float32Array.from(vertices);vertices=mobile;
    trainMeshes.set(key,mesh);return mesh;
  }
  const jetMeshes=new Map();
  function jetMesh(colour,gear){
    const key=colour+gear;
    if(jetMeshes.has(key))return jetMeshes.get(key);
    const saved=vertices;vertices=[];
    const P=(x,z,y)=>[x,y,z];
    // Tapered passenger fuselage, swept wings, rear stabilizers and two nacelles.
    const sections=[[-23,0.3,5.5],[-17,1.65,5],[-11,2.6,4.5],[10,2.6,4.5],[17,2.35,4.4],[22,1.35,4],[24,.2,3.7]];
    let last=null;
    for(const [x,r,h] of sections){
      const ring=Array.from({length:10},(_,i)=>P(x,r*Math.cos(i*TAU/10),h+r*Math.sin(i*TAU/10)));
      if(last)for(let i=0;i<10;i++){const j=(i+1)%10;face([last[i],last[j],ring[j],ring[i]],i>=5?'#b6c4c6':'#f1f3eb')}
      last=ring;
    }
    for(const side of [-1,1]){
      const wing=(x,z,h)=>P(x,side*z,h);
      face([wing(4,2,3.6),wing(-8,21,4.6),wing(-11,21,4.6),wing(-5,2,3.5)],'#e6e6dc');
      face([wing(-8,21,4.6),wing(-11,21,4.6),wing(-11,21.7,6.3)],colour);
      face([wing(-14,1.5,5),wing(-19,8.5,6),wing(-22,8.5,6),wing(-19,1.5,5)],'#cfd8d8');
      oval(P,-.6,side*8.3,2.5,2.6,1.1,1.1,colour,8);
      face([wing(14.5,2.23,5.9),wing(17.5,1.95,5.8),wing(19.2,1.54,5),wing(15.1,2.37,5.1)],'#253f4b');
      for(let x=-10;x<=11;x+=2.15)block(P,x,side*2.52,4.7,.9,.13,.65,'#435d68');
      if(gear)block(P,-3,side*2,0,1.5,.85,2.1,'#35424a');
    }
    if(gear)block(P,14,0,0,1.1,.7,2.3,'#35424a');
    face([P(-11,0,6.4),P(-18.5,0,14),P(-21.5,0,14),P(-20,0,6)],colour);
    const mesh=Float32Array.from(vertices);vertices=saved;jetMeshes.set(key,mesh);return mesh;
  }
  function jetHeight(p){
    return terrainHeight(p.x*.022,p.z*.022)+.075+p.altitude*.022;
  }
  function airliner(p,scale){
    const x=p.x*.022,z=p.z*.022,y=jetHeight(p);
    const c=Math.cos(p.heading),s=Math.sin(p.heading),cp=Math.cos(p.pitch),sp=Math.sin(p.pitch);
    const mesh=jetMesh(p.colour,p.altitude<38),size=.022*scale;
    for(let i=0;i<mesh.length;i+=7){
      const u=(mesh[i]*cp-mesh[i+1]*sp)*size,w=mesh[i+2]*size;
      vertices.push(x+u*c-w*s,y+(mesh[i]*sp+mesh[i+1]*cp)*size,z+u*s+w*c,mesh[i+3],mesh[i+4],mesh[i+5],0);
    }
  }
  function taxiPoint(east,south,lift){
    const x=east*.022,z=south*.022;
    return [x,terrainHeight(x,z)+lift*.022+.06,z];
  }
  function taxiAircraft(p,offsetPx){
    const [x,y,z]=taxiPoint(p.east,p.south,p.lift);
    const [sx,sy,depth]=project([x,y,z]);
    if(depth<=1||sx< -40||sx>W+40||sy< -40||sy>H+40)return;
    // Enlarge the model to remain legible in a classroom map frame.
    const unitsPerPixel=depth/(view.f*cssWidth/W);
    const size=clamp(23*unitsPerPixel,.32,4.4);
    // Two enlarged symbols at one pier share an anchor; spread the meshes as well as their labels.
    const offset=offsetPx*unitsPerPixel;
    const L=local(x+view.c*offset,z+view.s*offset,p.heading,y),P=(u,v,h)=>L(size*u,size*v,size*h);
    oval(P,0,0,.15,.62,.22,.18,p.colour,8);
    oval(P,.21,0,.25,.31,.19,.13,'#c9f0ef',8);
    for(const side of [-1,1]){
      face([P(.16,0,.19),P(-.09,side*.58,.24),P(-.28,side*.58,.24),P(-.17,0,.19)],p.colour);
      face([P(-.32,0,.18),P(-.58,side*.32,.26),P(-.65,side*.32,.26),P(-.55,0,.18)],'#fff4da');
      for(const u of [-.32,.23]){
        block(P,u,side*.47,.21,.13,.11,.13,p.colour);
        disk(P,u,side*.47,.36,.20,'#233740');
      }
    }
  }
  function projectTaxi(east,south,lift,offsetX=0,offsetZ=0){
    const p=taxiPoint(east,south,lift);
    const [x,y,depth]=project([p[0]+offsetX*.022,p[1],p[2]+offsetZ*.022]);
    return depth>1?[x*cssWidth/W,y*scene.clientHeight/H]:null;
  }
  function airTraffic(){
    const flights=airportView.states(watch);
    airportView.terrain(flights,p=>{
      const [x,y,depth]=project([p.x*.022,jetHeight(p)+.25,p.z*.022]);
      return depth>1?[100*x/W,100*y/H]:[-100,-100];
    });
    for(const p of flights){
      const [sx,sy,depth]=project([p.x*.022,jetHeight(p),p.z*.022]);
      const onScreen=depth>=1&&sx>=-24&&sx<=W+24&&sy>=-24&&sy<=H+24;
      if(!HarbourAirport.showJet(p,onScreen))continue;
      const tracked=selected?.airportEvent&&HarbourAirport.events[selected.airportEvent].route.index===p.index;
      const scale=clamp((tracked?40:19)*depth/(view.f*cssWidth/W),1,6)*p.opacity;
      // Ground shadows stay near the airfield. The long level legs are frustum-culled only.
      if(p.altitude<250&&Math.hypot(p.x*.022+660,p.z*.022-295)<160){
        const x=(p.x+p.altitude*.30)*.022,z=(p.z+p.altitude*.42)*.022;
        const L=local(x,z,p.heading),shadow=(u,v)=>{
          const [px,,pz]=L(u*.022*scale,v*.022*scale,0);
          return [px,terrainHeight(px,pz)+.079,pz];
        };
        face([[22,0],[14,2],[-18,2],[-21,0],[-18,-2],[14,-2]].map(([u,v])=>shadow(u,v)),'#626e6d');
        for(const side of [-1,1])face([[4,1],[-9,20],[-11,20],[-6,1]].map(([u,v])=>shadow(u,side*v)),'#626e6d');
      }
      airliner(p,scale);
    }
  }
  const cableStops=HarbourSights.sites['ocean-park'].stops.filter(s=>s.id==='summit'||s.id==='waterfront');
  function cableTop(x,z){
    const distance=Math.min(...cableStops.map(s=>Math.hypot(x-s.point[0],z-s.point[1])));
    return terrainHeight(x*.022,z*.022)+.022*(6+12*clamp(distance/75,0,1));
  }
  const cableHeights=HarbourSights.cables.map(c=>c.points.map(([x,z])=>cableTop(x,z)));
  function cablePoint(line,i,t){
    const c=HarbourSights.cables[line],a=c.points[i-1],b=c.points[i],h=cableHeights[line];
    const x=(a[0]+(b[0]-a[0])*t)*.022,z=(a[1]+(b[1]-a[1])*t)*.022;
    const sag=Math.sin(Math.PI*t)*Math.min(.045,(c.distances[i]-c.distances[i-1])*.00055);
    return [x,Math.max(terrainHeight(x,z)+.095,h[i-1]+(h[i]-h[i-1])*t-sag),z];
  }
  function cableInfrastructure(site){
    for(const [x,z] of site.pylons){
      const floor=terrainHeight(x*.022,z*.022),p=local(x*.022,z*.022,0,floor),h=cableTop(x,z)-floor;
      block(p,0,0,0,.032,.032,h,'#77827a');block(p,0,0,h-.03,.13,.045,.03,'#586c68');
    }
    for(const c of HarbourSights.cables)for(let i=1;i<c.points.length;i++){
      let a=cablePoint(c.line,i,0);
      for(let n=1;n<=5;n++){const b=cablePoint(c.line,i,n/5);ribbon(a,b,.018,'#475959');a=b}
    }
  }
  // Static Ngong Ping 360 line. Pylon heights that the extract records are used;
  // station ends use the same illustrative clearance as Ocean Park. No cabins.
  function drawNgongPingCable(){
    const cable=typeof HarbourNgongPingCable==='undefined'?null:HarbourNgongPingCable;
    if(!cable||cable.cabins||!cable.cables.length)return;
    if(!map.onboard&&map.zoom<.65)return;
    const points=cable.cables[0];
    const {left,right,top,bottom}=cable.bounds;
    const [cx,,cz]=view.target;
    const dx=Math.max(left*.022-cx,0,cx-right*.022),dz=Math.max(top*.022-cz,0,cz-bottom*.022);
    if(Math.hypot(dx,dz)>Math.max(95,view.distance*1.8))return false;
    const clearanceAt=point=>{
      const index=points.findIndex(item=>item[0]===point[0]&&item[1]===point[1]);
      return index<0?cable.stationClearance:cable.clearance[index];
    };
    for(const pylon of cable.pylons){
      const [x,z]=pylon.point,metresHigh=pylon.height||clearanceAt(pylon.point);
      const floor=terrainHeight(x*.022,z*.022),p=local(x*.022,z*.022,0,floor),h=Math.max(.08,metresHigh*.022);
      block(p,0,0,0,.032,.032,h,'#77827a');block(p,0,0,h-.03,.13,.045,.03,'#586c68');
    }
    for(const stop of cable.angles){
      if(stop.ring&&stop.ring.length>=4)
        HarbourRoadMesh.appendSurface(vertices,data,terrainHeight,stop.ring,[.47,.52,.49],.08);
    }
    const width=Math.min(.35,Math.max(.018,1.8*view.distance/Math.max(view.f,1)));
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i],span=Math.hypot(b[0]-a[0],b[1]-a[1]);
      const steps=Math.max(4,Math.min(10,Math.round(span/140)));
      const y0=terrainHeight(a[0]*.022,a[1]*.022)+cable.clearance[i-1]*.022;
      const y1=terrainHeight(b[0]*.022,b[1]*.022)+cable.clearance[i]*.022;
      let prev=null;
      for(let n=0;n<=steps;n++){
        const t=n/steps,x=(a[0]+(b[0]-a[0])*t)*.022,z=(a[1]+(b[1]-a[1])*t)*.022;
        const sag=Math.sin(Math.PI*t)*Math.min(.045,span*.00055);
        const y=Math.max(terrainHeight(x,z)+.095,y0+(y1-y0)*t-sag),cur=[x,y,z];
        if(prev)ribbon(prev,cur,width,'#475959');
        prev=cur;
      }
    }
    return true;
  }
  function cableCars(){
    const [sx,sz]=cableStops[0].point;
    if((!map.onboard&&map.zoom<1.4)||Math.hypot(view.target[0]-sx*.022,view.target[2]-sz*.022)>110)return;
    const colours=['#cb583e','#d3a334','#418794','#ba6357'];
    HarbourSights.cabins(watch,(line,n,i,t)=>{
      const [x,y,z]=cablePoint(line,i,t),points=HarbourSights.cables[line].points,a=points[i-1],b=points[i];
      const p=local(x,z,Math.atan2(b[1]-a[1],b[0]-a[0]),y);
      block(p,0,0,-.045,.012,.012,.045,'#444f4d');
      block(p,0,0,-.104,.069,.059,.06,colours[n%4]);
      block(p,0,0,-.079,.071,.061,.025,'#547a87',colours[n%4]);
    });
  }
  function racingHorses(){
    if(!map.onboard&&map.zoom<1.2)return;
    for(const id of Object.keys(HarbourSights.courses)){
      const centre=HarbourSights.places[id].point;
      if(Math.hypot(view.target[0]-centre[0]*.022,view.target[2]-centre[1]*.022)>85)continue;
      HarbourSights.horses(id,watch,(n,east,south,heading)=>{
        const x=east*.022,z=south*.022,y=terrainHeight(x,z)+.115;
        const [sx,sy,d]=project([x,y,z]);
        if(d<.15||sx< -12||sx>W+12||sy< -12||sy>H+12)return;
        const unit=.022*clamp(4.5*d/(view.f*cssWidth/W*.022*2.8),1,3.5);
        const P=local(x,z,heading,y),q=(u,v,h)=>P(u*unit,v*unit,h*unit);
        const coat=['#824a31','#684233','#a5613c'][n%3],silk=HarbourSightArt.silks[n%3];
        const gait=Math.sin(watch*9+n*2),bob=(1+gait)*.07;
        function profile(points,width,ink){
          const sides=[-1,1].map(sign=>points.map(([u,h])=>q(u,sign*width,h+bob)));
          face(sides[0],ink);face(sides[1],ink);
          for(let i=0;i<points.length;i++){
            const j=(i+1)%points.length;face([sides[0][i],sides[0][j],sides[1][j],sides[1][i]],ink);
          }
        }
        profile([[-1.1,1.08],[-1.13,1.58],[-.7,1.83],[.5,1.78],[.78,1.5],[.54,1.04]],.28,coat);
        profile([[.36,1.55],[.82,2.35],[1.12,2.37],[1.54,2.02],[1.41,1.87],[.94,2.01],[.69,1.43]],.17,coat);
        for(const end of [-1,1])for(const side of [-1,1]){
          const hip=end*.74,hoof=hip+end*.2+gait*side*.44;
          const leg=[[hip-.11,1.22],[hip+.1,1.22],[hoof+.09,.09],[hoof-.08,.04]];
          face(leg.map(([u,h])=>q(u,side*.2,h)),coat);
        }
        profile([[-1.04,1.65],[-1.7,1.46],[-1.77,1.13],[-1.1,1.41]],.075,'#41342e');
        profile([[-.34,1.87],[.13,2.34],[.54,2.29],[.27,1.82]],.19,silk);
        block(q,.49,0,2.28+bob,.32,.31,.31,'#d5ab85',silk);
        block(q,.5,0,2.51+bob,.39,.35,.13,silk);
      });
    }
  }
  function showYacht(){
    // The yacht stays in world space. Its spectator stands forward of the
    // cabin and looks across the bow towards the common formation.
    const seat=HarbourStudies.showStations.yacht,[cx,cz]=HarbourStudyData.show.centre;
    const heading=Math.atan2(cz-seat.south,cx-seat.east),c=Math.cos(heading),s=Math.sin(heading);
    const x=seat.east-2.8*c,z=seat.south-2.8*s;
    HarbourMarineArt.ship({type:'yacht',rig:'motor',colour:'#e6e0ce',x,z,heading,
      length:20,width:4.2,speed:0},1,{face,block,local});
    const P=(u,v,h)=>[(x+1.25*u*c-v*s)*.022,h*.022,(z+1.25*u*s+v*c)*.022];
    const bow=[[3.8,-1.78],[5.0,-1.55],[6.5,-.98],[7.7,0],[6.5,.98],[5.0,1.55],[3.8,1.78]];
    face(bow.map(([u,v])=>P(u,v,3.62)),'#bd9973');
    for(const [u,width] of [[4,1.64],[4.6,1.55],[5.2,1.40],[5.8,1.20],[6.4,1.0],[7,.53]])
      face([P(u,-width,3.63),P(u+.035,-width,3.63),P(u+.035,width,3.63),P(u,width,3.63)],'#786a5e');
    for(let i=0;i<bow.length;i++){
      const [u,v]=bow[i];
      block(P,u,v,3.62,.062,.062,.84,'#c3cccb');
      if(i)for(const h of [4.02,4.43]){
        const [a,b]=bow[i-1];
        face([P(a,b,h),P(u,v,h),P(u,v,h+.033),P(a,b,h+.033)],'#d1ccc0');
      }
    }
  }
  function marineTraffic(){
    if(HarbourStudies.performanceFrame)showYacht();
    const focal=view.f*cssWidth/W;
    marineView.visit(watch,p=>{
      const [x,y,depth]=project([p.x*.022,.18,p.z*.022]);
      if(depth<1||x< -60||x>W+60||y< -60||y>H+60)return;
      const pixels=marineView.active?.service===p.key?26:14;
      const scale=clamp(pixels*depth/(focal*p.length*.022),1,p.type==='yacht'?3:2)*p.opacity;
      HarbourMarineArt.ship(p,scale,{face,block,local});
    });
  }
  function buildAirfield(){
    const airport=HarbourAirport.data;
    HarbourOutdoors.airportGround(vertices,data,terrainHeight);
    const art={
      frame:(x,z,heading)=>{
        const P=local(x*.022,z*.022,heading,terrainHeight(x*.022,z*.022));
        return (u,v,h)=>P(u*.022,v*.022,h*.022);
      },
      box:block,strips:HarbourOutdoors.strips,emit:(points,ink,material)=>face(points,ink,1,material)
    };
    HarbourHkgTerminals.boardingBridges(airport,art);
    HarbourHkgTerminals.apronEquipment(airport,HarbourAirport.parked,art);
    for(const p of HarbourAirport.parked)airliner(p,1);
  }
  function railway(){
    const pixelRatio=view.f*cssWidth/W;
    for(const train of HarbourRail.trains){
      if(!HarbourRail.operating(train))continue;
      const run=HarbourRail.state(train,watch),line=HarbourRail.lines[train.plan.key];
      const centre=HarbourRail.point(run.phase.track,run.d);
      if(Math.hypot(centre.x*.022-view.target[0],centre.z*.022-view.target[2])>Math.max(95,view.distance*1.8))continue;
      for(let i=0;i<line.cars;i++){
        const p=HarbourRail.car(train,run,i);if(!p)continue;
        const isTram=line===HarbourRail.lines.tram;
        // The draped tram rail sits .10 above terrain, plus its small seam bias.
        const x=p.x*.022,z=p.z*.022,y=railHeight(p)+(isTram?.015:.022);
        const [sx,sy,depth]=project([x,y,z]);
        if(depth<1||sx< -12||sx>W+12||sy< -12||sy>H+12)continue;
        const c=Math.cos(p.angle),s=Math.sin(p.angle),bodyLength=p.length*.022;
        const width=line.stock?clamp(2.1*depth/pixelRatio,3.1*.022,.16):isTram?2.3*.022:
          clamp((1.5+map.zoom*.35)*depth/pixelRatio,.1,.48);
        const slope=(terrainHeight(x+.23*c,z+.23*s)-terrainHeight(x-.23*c,z-.23*s))/.46;
        const length=bodyLength;
        const mesh=coachMesh(line,p.cab,p.baggage),height=isTram?4.3*.022:width*(line.stock?3.7/3.1:.7);
        for(let j=0;j<mesh.length;j+=7){
          const u=mesh[j]*length,w=mesh[j+2]*width;
          vertices.push(x+u*c-w*s,y+mesh[j+1]*height+u*slope,z+u*s+w*c,mesh[j+3],mesh[j+4],mesh[j+5],0);
        }
      }
    }
    scenery.updateStation();
  }
  function boat(x,z,heading,scale){
    const L=local(x,z,heading),P=(u,v,h)=>L(u*scale,v*scale,h*scale);
    const hull=[[-2.25,-.61],[-2.25,.61],[1.35,.66],[2.65,0],[1.35,-.66]];
    face(hull.map(q=>P(...q,.35)),'#e3c586');
    for(let i=0;i<5;i++){const j=(i+1)%5;face([P(...hull[i],.04),P(...hull[j],.04),P(...hull[j],.35),P(...hull[i],.35)],'#295b60')}
    block(P,-.2,0,.37,2.6,1,.56,'#7faaaa','#fff0c8');
    block(P,-.2,0,.93,2.8,1.15,.13,'#f2e5c5');
    for(const side of [-1,1])for(let i=0;i<5;i++){
      ribbon(P(-2-i*1.5,side*(.5+i*.38),.13),P(-3.15-i*1.5,side*(.8+i*.38),.13),.25-i*.031,'#9bcfc3');
    }
  }
  function disk(P,x,z,y,r,color){
    for(let i=0;i<12;i++)face([P(x,z,y),P(x+r*Math.cos(i*TAU/12),z+r*Math.sin(i*TAU/12),y),P(x+r*Math.cos((i+1)*TAU/12),z+r*Math.sin((i+1)*TAU/12),y)],color);
  }
  function airframe(pose){
    const [x,,z]=ground(pose.x,pose.y),[bx,deck,bz]=ports.base;
    const away=clamp(Math.hypot(x-bx,z-bz)/5+pose.lift/3,0,1);
    const size=.075+.925*away;
    const heading=pose.heading??FlightView.routeHeading(keys[0],Harbour.routes[keys[0]].point,0);
    const floor=terrainHeight(x,z),L=local(x,z,heading*rad-Math.PI/2,floor+(1-away)*(deck-floor));
    const P=(u,v,h)=>L(u*1.65*size,v*1.65*size,h*size);
    const y=.46+.59*away+pose.lift*1.3/size;
    return {P,y,size,away,heading};
  }
  function drone(pose,t){
    const {P,y,size,away}=airframe(pose);
    if(away>.01)disk(P,0,0,.025,1.28,'#467c73');
    block(P,0,0,y,1.8,1.25,.65,'#486368','#e6e7d2');
    block(P,.25,0,y+.65,.78,.92,.2,'#b87d33','#edb15a');
    for(const side of [-1,1])block(P,0,side*.55,y-.46,1.65,.14,.16,'#374b4e');
    if(pose.carrying)block(P,0,0,y-.57,1.14,1.05,.61,'#c18c48','#ebbc70');
    for(const a of [-1,1])for(const b of [-1,1]){
      const u=a*1.55,v=b*1.17;
      ribbon(P(0,0,y+.28),P(u,v,y+.46),.25*size,'#34494b');
      const angle=pose.motors?t*24+a:Math.PI*.08+a;
      ribbon(P(u-Math.cos(angle)*.95,v-Math.sin(angle)*.95,y+.52),
        P(u+Math.cos(angle)*.95,v+Math.sin(angle)*.95,y+.52),.24*size,'#40545a');
      block(P,u,v,y+.43,.27,.27,.20,'#d9ddc9');
    }
  }
  function routes(keys,active){
    for(const key of keys){
      const end=Harbour.routes[key].point;
      for(let i=0;i<28;i++){
        const a=ground(...FlightView.groundPoint(key,end,i/28)),b=ground(...FlightView.groundPoint(key,end,(i+.67)/28));
        a[1]=gridAt(a[0],a[2]).y+.36;b[1]=gridAt(b[0],b[2]).y+.36;
        ribbon(a,b,.60,active&&active!==key?'#84b9ae':key==='tai'?'#f8ca79':'#d6ecd1');
      }
    }
  }
  // set() supplies the current camera and flight pose before activate() draws.
  let map,pose,track=0,keys=['ma'];
  let selected=null;
  let yaw=0,watch=0,prev=0,lastDraw=0,frame=0,visible=true,dirty=true,active=false;
  const viewport=gl&&gl.getParameter(gl.MAX_VIEWPORT_DIMS);
  const maxBuffer=gl&&gl.getParameter(gl.MAX_RENDERBUFFER_SIZE);
  let W=450,H=300,cssWidth=450,view;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const moving=scenery.playing;
  const survey=[data.x0+data.step,data.z0+data.step,
    data.x0+(data.cols-2)*data.step,data.z0+(data.rows-2)*data.step];
  function atPeakTerrace(){
    return selected?.terrace&&Math.hypot((map.x-selected.x)*87,(map.y-selected.y)*58)<2;
  }
  // Last Look up pose, so a drag orbits that shot instead of jumping back to the fixed shore aim.
  let peakFollowHold=null;
  function peakFleetBox(originX,originZ,headingC,headingS){
    const lights=HarbourStudies.performanceFrame&&HarbourStudies.performanceFrame.lights;
    if(!lights||!lights.length)return null;
    const unit=.022;
    // The long programme has a tilted picture and separate layers in depth.
    // A box alone includes empty corners far in front of the actual lights.
    const samples=HarbourStudies.performanceFrame.depths ? new Float32Array(3*lights.length) : null;
    let minA=Infinity,maxA=-Infinity,minY=Infinity,maxY=-Infinity,minF=Infinity,maxF=-Infinity;
    for(let i=0;i<lights.length;i++){
      const placed=HarbourStudies.lampPosition(lights[i],i);
      const lx=placed[0]*unit,lz=placed[1]*unit,ly=terrainHeight(lx,lz)+placed[2]*unit;
      const dx=lx-originX,dz=lz-originZ,across=dx*headingC+dz*headingS,forward=dx*headingS-dz*headingC;
      if(samples){samples[3*i]=across;samples[3*i+1]=ly;samples[3*i+2]=forward;}
      if(across<minA)minA=across;if(across>maxA)maxA=across;
      if(ly<minY)minY=ly;if(ly>maxY)maxY=ly;
      if(forward<minF)minF=forward;if(forward>maxF)maxF=forward;
    }
    if(!Number.isFinite(minY))return null;
    return {minA,maxA,minY,maxY,minF,maxF,samples};
  }
  // Frame the lamps. A low disk and the climb use a longer lens so the fleet stays
  // readable. An open picture steps back until the whole shape, including its top, fits.
  function peakLookPose(box,originX,originZ,headingC,headingS){
    const midA=(box.minA+box.maxA)/2,midF=(box.minF+box.maxF)/2,midY=(box.minY+box.maxY)/2;
    const spanA=Math.max(box.maxA-box.minA,.4),spanY=Math.max(box.maxY-box.minY,.08);
    const target=[originX+midA*headingC+midF*headingS,midY,originZ+midA*headingS-midF*headingC];
    const water=terrainHeight(originX,originZ);
    const rise=clamp((midY-water)/5.6,0,1);
    const open=clamp((Math.max(spanA,spanY)-1.15)/3.3,0,1);
    const aspect=W/Math.max(1,H);
    const tall=clamp((spanY*aspect/Math.max(.4,spanA)-1.1)*2,0,1);
    const fill=(.46+.36*open)*(1-tall)+.74*tall;
    const centreY=.58-.18*rise*(1-.45*open);
    const wide=clamp((open-.15)/.4,0,1);
    let k=(1.05+1.15*rise)*(1-wide)+(.95+.32*open)*wide;
    // Ease away from the launch disk as the first rows climb.
    const minBack=1.65+3.15*clamp(rise/.3,0,1);
    let eyeY=water+.48+rise*(1-open)*Math.max(0,midY-water)*.62;
    let dist=k*Math.max(spanA,spanY*aspect)/fill;
    // Stay above the shore. A low eye on the hillside looks into the slope and loses the picture.
    const clearEye=distance=>{
      const dy=target[1]-eyeY;
      const back=clamp(Math.sqrt(Math.max(minBack*minBack,distance*distance-dy*dy)),minBack,14);
      const ex=target[0]-headingS*back,ez=target[2]+headingC*back;
      const floor=terrainHeight(ex,ez);
      let y=Math.max(eyeY,floor+(floor>water+.55?1.15:.42));
      for(let step=1;step<=6;step++){
        const t=step/7,gx=ex+(target[0]-ex)*t,gz=ez+(target[2]-ez)*t;
        const ridge=terrainHeight(gx,gz)+.45;
        const line=y+(target[1]-y)*t;
        if(ridge>line)y=Math.max(y,(ridge-target[1]*t)/Math.max(.08,1-t));
      }
      eyeY=y;
      return back;
    };
    for(let n=0;n<4;n++){
      const dy=target[1]-eyeY;
      dist=Math.max(dist,Math.abs(dy)+.45);
      clearEye(dist);
    }
    const onShore=back=>terrainHeight(target[0]-headingS*back,target[2]+headingC*back)>water+.8;
    function build(distance){
      const dy=target[1]-eyeY;
      let back=clamp(Math.sqrt(Math.max(minBack*minBack,distance*distance-dy*dy)),minBack,14);
      // Stepping inland to fit a tall cloud puts the eye among the beach blocks.
      while(back>minBack+.2&&onShore(back))back-=.25;
      const pitch=-Math.atan2(dy,back),slant=Math.hypot(back,dy);
      return {target,distance:slant,c:headingC,s:headingS,sp:Math.sin(pitch),cp:Math.cos(pitch),f:W*k,centreY,back};
    }
    let pose=build(dist);
    for(let n=0;n<5;n++){
      let used=0;
      for(const across of [box.minA,box.maxA])for(const forward of [box.minF,box.maxF])for(const y of [box.minY,box.maxY]){
        const relA=across-midA,relF=forward-midF,dy=y-pose.target[1],near=-relF;
        const depth=pose.distance-near*pose.cp-dy*pose.sp;
        if(!(depth>.15)){used=Math.max(used,1.6);continue}
        const sx=.5+relA*pose.f/depth/W;
        const sy=pose.centreY+(near*pose.sp-dy*pose.cp)*pose.f/depth/H;
        used=Math.max(used,Math.abs(sx-.5)/.42);
        // Leave room for the lamp diamonds, which extend past the fitted centre.
        if(sy<.11&&pose.centreY-.11>.02)used=Math.max(used,(pose.centreY-sy)/(pose.centreY-.11));
        if(sy>.9&&.9-pose.centreY>.02)used=Math.max(used,(sy-pose.centreY)/(.9-pose.centreY));
      }
      // used > 1 is clipped. used < 1 still has room, so step closer until the shape fills the frame.
      if(used>1&&(onShore(pose.back+.4)||pose.back>=13.99||n===4)){
        k/=used;
        pose=build(dist);
        continue;
      }
      const factor=used>1?used:used>0&&used<.78?Math.max(used/.84,.9):1;
      if(Math.abs(factor-1)<.03||(factor<1&&pose.back<=minBack+.05))break;
      dist*=factor;
      clearEye(dist);
      pose=build(dist);
    }
    clearEye(dist);
    pose=build(dist);
    if(box.samples) {
      // Fit the projected lights themselves. The four fixed stars prevent a
      // moving prop or the changing length of the comet from pumping the lens.
      let used=0;
      for(let i=0;i<box.samples.length;i+=3){
        const x=box.samples[i]-midA,y=box.samples[i+1]-midY,near=midF-box.samples[i+2];
        const depth=pose.distance-near*pose.cp-y*pose.sp;
        if(depth<=.15){used=1;break;}
        const sx=x*pose.f/depth/W, sy=(near*pose.sp-y*pose.cp)*pose.f/depth/H;
        used=Math.max(used,Math.abs(sx)/.427,sy/(.90-centreY),-sy/(centreY-.11));
      }
      pose.f*=1+open*(clamp(1/Math.max(.01,used),1,1.65)-1);
    }
    return pose;
  }
  function camera(forPan=false){
    if(map.onboard){
      let target,heading;
      if(map.explorer){
        target=ground(map.x,map.y);
        const floor=terrainHeight(target[0],target[2]);
        target[1]=walls ? floor+HarbourOutdoors.pathLift+1.7*.022 :
          floor+.022*(Math.max(0,selected?.lookHeight||selected?.railBuilding?.height||0)+12);
        if(selected?.stadium&&Math.hypot((map.x-selected.x)*87,(map.y-selected.y)*58)<2){
          const site=HarbourStadiums.sites.find(s=>s.id===selected.stadium);
          if(site)target[1]=.022*(HarbourStadiums.floor(site,(x,z)=>terrainHeight(x*.022,z*.022)/.022)+1.7);
        }
        if(atPeakTerrace()){
          // The terrace is 428 m above sea level. Match the relief scale, then add eye height.
          target[1]=.12+428*.029+1.65*.022;
        }
        heading=map.angle;
      }else{
        const frame=airframe(pose);
        target=frame.P(.92,0,frame.y+.48);
        heading=frame.heading;
      }
      const bearing=(heading+map.onboard.yaw)*rad,pitch=map.onboard.pitch*rad;
      return {target,distance:0,c:Math.cos(bearing),s:Math.sin(bearing),
        sp:Math.sin(pitch),cp:Math.cos(pitch),f:W*.78*map.onboard.zoom,centreY:.5};
    }
    const show=HarbourStudies.performanceFrame;
    if(show?.place==='peak'&&Array.isArray(show.origin)){
      // The fleet waits on the mapped water off Repulse Bay. Look up follows it.
      // The other shores hold their aim, and a free orbit keeps the wider horizon distance.
      const unit=.022;
      if(map.peakCamera==null){
        map.angle=Number.isFinite(show.bearing)?show.bearing:175;
        map.tilt=80;
        map.zoom=153/20;
        map.peakCamera='lookup';
        map.peakLookUp=true;
      }
      const x=(map.x-50)*87*unit,z=(map.y-50)*58*unit;
      const a=map.angle*rad,c=Math.cos(a),s=Math.sin(a);
      // Look up follows the fleet. Show view, Repulse Bay and The bay stay fixed shores.
      if(map.peakCamera==='lookup'){
        const padX=show.origin[0]*unit,padZ=show.origin[1]*unit;
        const box=peakFleetBox(padX,padZ,c,s);
        if(box&&map.peakFramed!==false){
          const pose=peakLookPose(box,padX,padZ,c,s);
          peakFollowHold={target:pose.target.slice(),anchorX:x,anchorZ:z,tilt:map.tilt,zoom:map.zoom,k:pose.f/W,centreY:pose.centreY,pitch:Math.atan2(pose.sp,pose.cp),distance:pose.distance};
          if(forPan)return {...pose,target:[x,pose.target[1],z]};
          return pose;
        }
        if(box&&peakFollowHold){
          const hold=peakFollowHold;
          const target=[hold.target[0]+x-hold.anchorX,hold.target[1],hold.target[2]+z-hold.anchorZ];
          const pitch=hold.pitch+(hold.tilt-map.tilt)*Math.PI/160;
          const distance=hold.distance/clamp(map.zoom/hold.zoom,.25,8);
          const pose={target,distance,c,s,sp:Math.sin(pitch),cp:Math.cos(pitch),f:W*hold.k,centreY:hold.centreY};
          if(forPan)return {...pose,target:[x,target[1],z]};
          return pose;
        }
      }
      // Aim above the water so the sea fills the foreground. The eye is lifted off
      // the shore, still short of the hillside, and the lens is wide enough for
      // the whole picture, including the arm that a closer lens cut off.
      const target=[x,.12+100*unit,z];
      const frame=FlightView.horizonFrame(target,153/map.zoom,c,s,survey,terrainHeight,(80-map.tilt)*Math.PI/160);
      const across=map.peakLookUp?4.2:map.peakCamera==='bay'?6.2:map.peakCamera==='beach'?3.2:5;
      // Keep the selected shore on the first manual movement. Zoom the lens
      // about its preset, and tilt without lowering the eye into the ground.
      if(map.peakFramed===false&&map.peakShore){
        const shore=map.peakShore;
        const floor=Math.max(terrainHeight(x-s*across,z+c*across)+.45,.12+16*unit);
        const pitch=clamp(Math.atan2(floor-target[1],across)+(shore.tilt-map.tilt)*Math.PI/160,-1.45,1.45);
        const rise=across*Math.tan(pitch);
        target[1]=Math.max(target[1],floor-rise);
        const lens=.25+.75*map.zoom/shore.zoom;
        return {target,distance:Math.hypot(across,rise),c,s,sp:Math.sin(pitch),cp:Math.cos(pitch),
          f:W*.85*lens,centreY:.55};
      }
      const back=map.peakFramed!==false?across:Math.min(12,Math.max(across,frame.distance));
      const eyeY=Math.max(terrainHeight(x-s*back,z+c*back)+(map.peakLookUp?1.2:.45),.12+16*unit);
      const dy=target[1]-eyeY,pitch=-Math.atan2(dy,back),distance=Math.hypot(back,dy);
      return {target,distance,c,s,sp:Math.sin(pitch),cp:Math.cos(pitch),
        f:W*(map.peakLookUp?0.28:0.85),centreY:map.peakLookUp?0.58:0.55};
    }
    if(show){
      if(map.showViewpoint)return HarbourStudies.showCameraFrame(map,W,H,terrainHeight);
      const target=ground(map.x,map.y),a=map.angle*rad,c=Math.cos(a),s=Math.sin(a);
      const distance=153/map.zoom,pitch=(80-map.tilt)*Math.PI/160;
      const reach=distance*Math.cos(pitch);
      const eyeGround=terrainHeight(target[0]-s*reach,target[2]+c*reach);
      target[1]=Math.max(terrainHeight(target[0],target[2]),eyeGround-distance*Math.sin(pitch))+.4;
      return {...FlightView.horizonFrame(target,distance,c,s,survey,terrainHeight,pitch),f:W*1.85,centreY:.76};
    }
    const eye=!forPan&&HarbourStudies.spectator(map,selected,W);
    if(eye)return {...eye,target:[eye.x,terrainHeight(eye.x,eye.z)+HarbourOutdoors.pathLift+.022*2,eye.z]};
    const a=yaw*rad,c=Math.cos(a),s=Math.sin(a),aim=ground(map.x,map.y),craft=ground(pose.x,pose.y);
    const follow=track*clamp(Math.max(0,map.zoom-1)*1.8+(pose.zoom-1)*1.9,0,.99);
    const subject=selected?.airportEvent&&Math.abs(map.x-selected.x)<.001&&Math.abs(map.y-selected.y)<.001&&airportView.subject(watch);
    const train=selected?.trainSubject?.(watch);
    if(train){aim[0]=train.x*.022;aim[2]=train.z*.022}
    if(subject){aim[0]=subject.x*.022;aim[2]=subject.z*.022}
    const target=aim.map((n,i)=>n+(craft[i]-n)*follow);
    const defaultLift=selected?.photoHeight!=null ? selected.photoHeight*.022 : train ? .14+train.lift*.029 : selected?.stadium ? .88 : (selected?.urbanPark||selected?.recreationSite||selected?.museumExterior) ? .09+(selected.lookHeight||0)*.022 : selected?.waterfront ? Math.max(.12,(selected.lookHeight||0)*.022) : 2;
    target[1]=terrainHeight(target[0],target[2])+(subject?subject.altitude*.022+.15:selected?.sight?selected.lookHeight*.022:defaultLift)+pose.lift*.55*follow;
    // Shift the close-up toward the chosen entrance without changing the 2D marker or ground sample.
    if(selected?.campusAim&&map.tilt>0&&!follow){
      target[0]+=selected.campusAim[0]*.022;
      target[2]+=selected.campusAim[1]*.022;
    }
    if(!selected?.photoHeight&&!subject&&!train&&!selected?.sight&&!selected?.waterfront&&!selected?.urbanPark&&!selected?.recreationSite&&!selected?.museumExterior&&!selected?.stadium&&selected?.bearing!==undefined&&map.tilt>0)target[1]+=Math.max(1.4,(selected.railBuilding?.height||0)*.012);
    if(map.tilt===0&&map.zoom<=FlightView.overviewZoom&&map.angle===0&&(!estuary||FlightView.hongKongOverview(map))){
      const b=FlightView.bounds;
      const across=(b.east-b.west)*scaleX,deep=(b.south-b.north)*scaleZ;
      return {target:ground((b.west+b.east)/2,(b.north+b.south)/2),
        distance:.78*Math.max(across,deep*W/H),sp:1,cp:0,c:1,s:0,f:W*.78,centreY:.5};
    }
    const distance=153/(map.zoom*(1+(pose.zoom-1)*track*.65));
    const extra=HarbourOutdoors.extensionFrame;
    const extent=estuary?estuary.extent:extra&&target[0]>=extra[0]*.022&&target[0]<=extra[2]*.022&&target[2]<survey[1]+65
      ?[extra[0]*.022,extra[1]*.022,extra[2]*.022,survey[3]]:survey;
    const clearanceOffset=(selected?.streetPhoto||selected?.photoHeight<8) && !follow
      ? (.4-2*.022)*clamp((2.2-distance)/1.1,0,1) : 0;
    const sightLine=clearanceOffset ? (x,z)=>terrainHeight(x,z)-clearanceOffset : terrainHeight;
    const frame=map.tilt===0?FlightView.terrainFrame(target,distance,Math.PI/2,c,s,W/H,extent)
      :FlightView.horizonFrame(target,distance,c,s,extent,sightLine,(90-map.tilt)*rad);
    return {...frame,f:W*.78,centreY:selected?.stadium ? .43 : .52+.05*map.tilt/80};
  }
  function project(p){
    const dx=p[0]-view.target[0],dy=p[1]-view.target[1],dz=p[2]-view.target[2];
    const across=dx*view.c+dz*view.s,near=-dx*view.s+dz*view.c;
    const depth=view.distance-near*view.cp-dy*view.sp;
    return [W*.5+across*view.f/depth,H*view.centreY+(near*view.sp-dy*view.cp)*view.f/depth,depth];
  }
  let paint,studyTrail,paintBayLights,bayKey='';
  function useWebGL(){
    const vertex=`attribute vec3 point; attribute vec3 tint; attribute float sea;
      attribute vec2 wheelArm; uniform vec2 wheelTurn; uniform vec2 wheelAxis;
      uniform vec3 focus; uniform vec4 axes; uniform vec3 lens; uniform float centreOffset; uniform vec2 clipDepth;
      uniform bool mirrorCity; uniform float pointScale; uniform float pixelFocal;
      varying vec3 col; varying vec3 loc; varying float dist; varying float wet; varying float wallLevel; varying float frontage;
      void main(){
        frontage=floor(max(sea,0.)/128.);
        float material=sea-128.*frontage;
        wallLevel=step(64.,material);
        if(sea<-.5&&sea>-1.5){
          float across=point.x/lens.y,up=(point.y-centreOffset)/lens.z;
          float forward=axes.w+up*axes.z;
          loc=vec3(across*axes.x+forward*axes.y,up*axes.w-axes.z,across*axes.y-forward*axes.x);
          gl_Position=vec4(point.xy,.999999,1.);
          col=tint;dist=0.;wet=sea;return;
        }
        // A disabled wheelArm attribute is (0,0) for ordinary scenery. Pivot
        // offsets animate the rim rigidly and translate each upright cabin.
        vec3 world=point;
        world.xz+=wheelAxis*(wheelArm.x*wheelTurn.x-wheelArm.y*wheelTurn.y);
        world.y+=dot(wheelArm,wheelTurn.yx);
        vec3 p=vec3(world.x,mirrorCity?-world.y:world.y,world.z)-focus;float across=p.x*axes.x+p.z*axes.y;
        float near=-p.x*axes.y+p.z*axes.x;
        dist=lens.x-near*axes.w-p.y*axes.z;
        gl_Position=vec4(across*lens.y,(p.y*axes.w-near*axes.z)*lens.z+centreOffset*dist,clipDepth.x*dist-clipDepth.y,dist);
        if(sea<-1.5)gl_PointSize=pointScale*clamp(.022*3.8*pixelFocal/max(dist,.025),2.8,24.);
        col=tint;loc=world;wet=material-64.*wallLevel;}`;
    const fragment=`precision highp float; varying vec3 col; varying vec3 loc; varying float dist; varying float wet;uniform float clock;
      uniform sampler2D surfaceMap; uniform vec4 extent;
      uniform sampler2D northernMap; uniform vec4 harbourFrame;
      uniform sampler2D detailMap; uniform vec4 detailFrame;
      uniform vec4 regionalPhotoFrame; uniform float measuredPhoto;
      uniform sampler2D streetMap; uniform vec4 streetExtent; uniform float pixelFocal; uniform float hazeOffset;
      uniform sampler2D campusAtlas; uniform sampler2D woodland;
      uniform vec4 cuhkFrame; uniform vec4 scienceFrame; uniform float photoAmount;
      uniform sampler2D cityShade; uniform vec4 shadeFrame;
      uniform sampler2D cloudDome; uniform float cloudPhase; uniform float cloudAmount;
      uniform vec2 eyeXZ; uniform float skyline; uniform bool nightShow; uniform bool explorerNight; uniform float performanceFog;
      varying float wallLevel; varying float frontage;
      uniform int festival;
      uniform bool mirrorCity; uniform vec2 viewport;
      uniform vec3 northExtension; uniform vec4 estuaryFrame;
      float mapInset(vec2 p){
        vec2 edge=min(p-extent.xy,extent.xy+extent.zw-p);
        float core=min(edge.x,edge.y);
        // Join the two frames through their common edge for haze and sea clipping.
        float side=min(p.x-northExtension.x,northExtension.z-p.x);
        float deep=min(p.y-northExtension.y,extent.y+extent.w-p.y);
        vec2 regionalEdge=min(p-estuaryFrame.xy,estuaryFrame.zw-p);
        return max(min(regionalEdge.x,regionalEdge.y),max(core,min(side,deep)));
      }
      vec3 horizonColour(vec2 bearing){
        if(explorerNight)return vec3(.225,.207,.32);
        if(nightShow)return vec3(.36,.34,.405);
        float sunward=max(0.,dot(bearing,vec2(-.76,.65))/max(.001,length(bearing)));
        return mix(vec3(.78,.855,.88),vec3(.98,.884,.744),sunward*sunward*.74);
      }
      vec3 skyColour(vec3 ray){
        float elevation=asin(clamp(ray.y,-1.,1.));
        vec3 horizon=horizonColour(ray.xz);
        if(elevation<=0.)return horizon;
        if(explorerNight)return mix(horizon,vec3(.019,.039,.105),1.-exp(-9.*elevation));
        if(nightShow)return mix(horizon,vec3(.052,.086,.17),1.-exp(-5.8*elevation));
        vec3 blue=mix(horizon,vec3(.23,.52,.77),1.-exp(-4.1*elevation));
        float azimuth=atan(ray.x,-ray.z)/6.2831853+.5;
        float v=clamp(elevation/.7,.002,.998);
        vec3 low=texture2D(cloudDome,vec2(azimuth+cloudPhase,v)).rgb;
        float wisps=texture2D(cloudDome,vec2(azimuth+cloudPhase*.48,v)).b;
        float clarity=smoothstep(.006,.115,elevation)*cloudAmount;
        blue=mix(blue,vec3(.91,.945,.97),wisps*clarity*.37);
        vec3 shade=vec3(.59,.68,.76);
        vec3 cloud=low.r*shade+min(low.r,low.g)*(vec3(1.,.985,.94)-shade);
        return blue+(cloud-low.r*blue)*clarity*.96;
      }
      vec3 streetShadow(vec3 base){
        vec2 p=(loc.xz-shadeFrame.xy)/shadeFrame.zw;
        if(any(lessThan(p,vec2(0.)))||any(greaterThan(p,vec2(1.))))return base;
        float shadow=texture2D(cityShade,p).r;
        return base*mix(vec3(1.),vec3(.67,.73,.78),shadow);
      }
      vec3 campusPhoto(vec3 base,vec4 frame,float side,float strength){
        vec2 p=(loc.xz-frame.xy)/frame.zw;
        float edge=min(min(p.x,p.y),min(1.-p.x,1.-p.y));
        if(edge<=0.)return base;
        vec3 photo=texture2D(campusAtlas,vec2((side+p.x)*.5,p.y)).rgb;
        // Keep the mapped shoreline where the photograph includes harbour water.
        float land=smoothstep(.035,.11,distance(photo,vec3(.09,.20,.245)));
        vec3 daylight=photo*.88+vec3(.15,.15,.13);
        return mix(base,daylight,photoAmount*strength*smoothstep(0.,.12,edge)*land);
      }
      vec3 campusDetail(vec3 base,float strength){
        if(photoAmount<=0.||regionalPhotoFrame.z>0.)return base;
        return campusPhoto(campusPhoto(base,cuhkFrame,0.,strength),scienceFrame,1.,strength);
      }
      vec3 groundSurface(vec3 base,float strength){
        if(detailFrame.w==0.)return base;
        vec2 uv=(loc.xz-detailFrame.xy)/detailFrame.z;
        float edge=min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y));
        if(edge<=0.)return base;
        vec4 measured=texture2D(detailMap,uv);
        float weight=measured.a*smoothstep(0.,.08,edge)*(1.-smoothstep(95.,210.,dist));
        return mix(base,measured.rgb,strength*weight);
      }
      float windowHash(vec2 p){
        vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      // Area of the lit part of a repeating band under one pixel. Unresolved
      // floors converge to their mean coverage instead of sparkling during pans.
      float litBand(float position,float duty,float width){
        width=max(width,.002);
        vec2 ends=vec2(position-.5*width,position+.5*width);
        vec2 area=floor(ends)*duty+min(fract(ends),vec2(duty));
        return clamp((area.y-area.x)/width,0.,1.);
      }
      // Jardine House has round windows punched into the light metal skin.
      // Use its survey bearing to keep bays evenly spaced on the two wall axes.
      bool jardineWall(){return wet>61.1&&wet<62.4&&abs(fract(wet)-.25)<.02;}
      vec2 jardineBays(){
        vec2 axis=wet<62.?vec2(.862,.507):vec2(-.507,.862);
        return vec2(dot(loc.xz/.022,axis)/3.55,loc.y/(.022*3.45));
      }
      float portholeMask(vec2 bays){
        float px=.022*3.5*pixelFocal/max(dist,.025);
        float radius=length(fract(bays)-.5);
        float edge=min(.24,.65/max(px,.02));
        return mix(.23,1.-smoothstep(.27-edge,.27+edge,radius),smoothstep(1.,3.4,px));
      }
      vec3 atNight(vec3 surface){
        if(wet>62.5&&wet<63.5)return min(vec3(1.),surface*1.3);
        if(wet>56.5&&wet<58.5)
          return wet<57.5?vec3(.89,.93,.98):surface*vec3(.73,.65,.52)+vec3(.10,.07,.04);
        vec3 ambient=surface*vec3(.32,.37,.46)+vec3(.016,.022,.041);
        // Red rim and spoke LEDs, with a softer interior light in the glazed cabins.
        if(wet>.235&&wet<.245)return vec3(.97,.12,.17)*(.72+.28*surface.r);
        if(wet>.245&&wet<.255)return vec3(.56,.62,.61)+ambient*.2;
        if(jardineWall()){
          vec2 bays=jardineBays();
          float on=smoothstep(.38,.60,windowHash(floor(bays)));
          return mix(ambient*.67,mix(vec3(.05,.08,.12),vec3(.88,.73,.52),on),portholeMask(bays));
        }
        // Terminal curtain walls and rooflights transmit light after dark.
        if(wet>.205&&wet<.215){
          // Long glazed halls have occupied floors, framing and unlit service
          // bays. Integrate the horizontal bands as their screen size falls.
          vec3 m=loc/.022;
          float px=.022*pixelFocal/max(.025,dist);
          float along=dot(m.xz,vec2(.79,.61));
          float level=litBand(m.y/5.6,.74,1./max(.02,px*5.6));
          float bay=windowHash(vec2(floor(along/17.),floor(m.y/5.6)));
          float zone=.58+.42*cos(along*.033)*cos(along*.022+.8);
          vec3 lamps=mix(vec3(.78,.54,.31),vec3(.69,.77,.74),.5+.36*sin(along*.048));
          return ambient*.65+lamps*level*(.22+.43*zone+.28*bay);
        }
        if(wet>.215&&wet<.225)return ambient+vec3(.17,.20,.20);
        // The waterfront halls sit on their own pier meshes. Leave the
        // seawalls dark and pick out glazed galleries under a warm canopy.
        if(wet>.255&&wet<.295){
          bool ocean=wet<.275;
          float span=(wet<.265||(wet>.275&&wet<.285)?loc.x:loc.z)/.022;
          float pitch=ocean?4.25:3.8;
          float px=.022*pixelFocal/max(.025,dist);
          float count=ocean?3.:2.;
          float row=wallLevel*count;
          float width=1./max(.01,px*pitch);
          float panes=litBand(span/pitch,.78,width+.065);
          float floorStrip=litBand(row-.22,.54,width+.06);
          float room=windowHash(vec2(floor(span/(pitch*4.)),floor(row)));
          float blind=windowHash(vec2(floor(span/pitch),floor(row)+4.));
          float level=smoothstep(.15,.28,wallLevel);
          float interior=(.17+.70*smoothstep(.12,.83,room))*level*(.58+.51*blind);
          vec3 lamps=mix(vec3(.68,.84,.98),vec3(1.,.70,.39),.23+.55*windowHash(vec2(floor(span/(pitch*5.)),8.))+.18*blind);
          float canopy=smoothstep(.86,.92,wallLevel)*(1.-smoothstep(.94,1.,wallLevel));
          return ambient*.58+lamps*interior*(.15+.98*floorStrip*panes)
               +vec3(.79,.56,.31)*canopy*(.28+.30*room);
        }
        // Pools of light follow the edges and chainage of the mapped road deck.
        if((wet>2.5&&wet<3.5)||(wet>21.5&&wet<32.5)){
          float along=abs(fract(col.y/37.)-.5)*2.;
          float edge=1.-abs(col.x);
          float pool=exp(-4.*along*along-2.8*edge*edge);
          return ambient+vec3(.50,.33,.16)*(.19+.81*pool);
        }
        bool tower=wet>4.5&&wet<6.5;
        bool rankedGlass=wet>60.5&&wet<62.5;
        bool glass=(wet>11.5&&wet<17.5)||rankedGlass;
        if(!tower&&!glass&&(wet<40.5||wet>53.5))return ambient;
        float axis=floor(wet+.0001),phase=fract(wet);
        float along=rankedGlass?(axis<61.5?loc.x:loc.z):(mod(axis,2.)<.5?loc.x:loc.z);
        bool podium=tower&&wet<4.995;
        if(tower)along=podium?(wet>4.74?loc.z:loc.x):(axis>5.5?loc.z:loc.x);
        vec2 metres=loc.xz/.022;
        float floorHeight=podium?4.8:3.6;
        float height=loc.y/.022, floorPx=floorHeight*.022*pixelFocal/max(dist,.025);
        bool dockside=axis>=45.&&axis<=46.&&distance(metres,vec2(-2964.,15535.))<60.;
        bool centerOffice=rankedGlass&&distance(metres,vec2(-5127.,16676.))<75.;
        bool office=centerOffice||(!rankedGlass&&(glass||(!tower&&axis<=48.)||podium));
        // Tie occupancy to the facade, never to the clock or camera. Several
        // landmark meshes share a zero floor phase, so include the wall tint.
        float seed=floor(phase*503.);
        float facade=seed+floor(48.*col.b/max(col.g,.01)+.5);
        float buildingLight=windowHash(vec2(facade,37.));
        float occupancy=windowHash(vec2(facade,51.));
        float windowWidth=office?2.7+.8*buildingLight:3.1+1.05*buildingLight;
        vec2 grid=vec2(along/(.022*windowWidth),height/floorHeight-phase/.45);
        vec2 cell=floor(grid);
        float storey=windowHash(vec2(cell.y,facade));
        float suiteWidth=office?3.+floor(3.*buildingLight):2.;
        vec2 suiteId=vec2(floor((cell.x+floor(storey*5.))/suiteWidth),cell.y+facade);
        float suite=windowHash(suiteId);
        float bay=windowHash(cell+vec2(facade,11.));
        float blind=windowHash(cell+vec2(23.,facade));
        float cluster=windowHash(floor(grid/vec2(9.,4.))+vec2(facade,17.));
        // Lit offices share a floor schedule. Smaller flats, curtains and
        // blinds break up the regular bands without randomly blinking windows.
        float occupied=office?smoothstep(.12,.50,storey+.15*occupancy)*
                                smoothstep(.21,.65,suite+.13*cluster)
                             :smoothstep(.45,.80,.53*suite+.47*bay+.12*occupancy);
        float power=occupied*(.48+.38*bay+.42*blind)*(.78+.34*occupancy);
        float detail=smoothstep(.66,2.28,floorPx);
        float blockLight=(office?.23:.16)+.20*occupancy+.19*(cluster-.5);
        power=mix(blockLight,power,detail);
        float warmth=(office?.02:.21)+.57*buildingLight+.28*suite+.16*(blind-.5);
        if(dockside)warmth=.61+.28*suite;
        warmth=mix(dockside?.77:.25+.52*buildingLight,warmth,detail);
        vec3 lamp=mix(vec3(.60,.82,1.),vec3(1.,.66,.34),smoothstep(.15,.97,warmth));

        // Integrate each pane over the pixel footprint. A wider, softer
        // contribution catches light on the window reveals and spandrels.
        vec2 footprint=vec2(floorHeight/windowWidth,1.)/max(floorPx,.01);
        float opening=office?.79:.63;
        float clearHeight=(office?.66:.60)-detail*.20*blind;
        float mullions=litBand(grid.x-.5*(1.-opening),opening,footprint.x+.06);
        float floorStrip=litBand(grid.y-.18,clearHeight,footprint.y+.07);
        float soft=litBand(grid.y-.07,clearHeight+.22,footprint.y+.38);
        float light=power*(.072+.18*soft+1.05*floorStrip*mullions);
        // A cool wash on unlit glass and a warmer, patchy spill from the
        // shopping and hotel levels keep the shoreline bright at 20:00.
        float sky=smoothstep(12.,220.,height);
        float shop=(1.-smoothstep(10.,podium?46.:31.,height))*(.24+.76*cluster);
        vec3 city=ambient*(office?.34:.39)+vec3(.015,.039,.073)*sky*(.50+.50*buildingLight);
        city+=lamp*light+mix(vec3(.5,.78,.97),vec3(1.,.64,.30),.18+.82*cluster)*shop*(.19+.60*floorStrip*mullions);

        // Harbour signatures use the same facade and mirror pass in both night views.
        if(frontage>.5){
          // The two sign sites are listed by the HK Tourism Commission. The
          // light patterns are static interpretations, without adverts or logos.
          if(frontage<1.5){
            float edge=litBand(along/(.022*14.),.12,3.6/(14.*max(floorPx,.01)));
            city+=vec3(.10,.60,.94)*edge*smoothstep(.12,.27,wallLevel);
            city+=vec3(.18,.83,.96)*smoothstep(.93,.965,wallLevel);
          }else if(frontage<2.5){
            float panel=smoothstep(-3286.,-3284.,metres.x)*(1.-smoothstep(-3242.,-3240.,metres.x))
                       *smoothstep(15515.,15519.,metres.y)*smoothstep(.80,.84,wallLevel);
            city=mix(city,vec3(.19,.52,.90)+vec3(.38,.40,.28)*litBand(metres.x/11.,.33,.32),panel);
          }else if(frontage<3.5){
            float terraces=litBand(height/10.5,.20,3.6/(10.5*max(floorPx,.01)));
            city+=vec3(.97,.62,.28)*(.13+.72*terraces);
          }else{
            float lobby=smoothstep(.15,.21,wallLevel)*(1.-smoothstep(.44,.50,wallLevel));
            city+=vec3(.96,.77,.51)*(.21+.69*mullions)*lobby;
          }
        }else if(centerOffice){
          float strip=litBand(height/7.2,.12,3.6/(7.2*max(floorPx,.01)));
          vec3 neon=.54+.39*cos(height*.021+vec3(0.,2.09,4.19));
          city+=neon*strip*smoothstep(.25,.62,wallLevel);
        }else if(axis==14.||axis==15.){
          vec2 frame=vec2(along/.022,height)/61.;
          float pixel=3.6/(61.*max(floorPx,.01));
          float crossBrace=max(litBand(frame.x+frame.y,.036,pixel),litBand(frame.x-frame.y,.036,pixel));
          city+=vec3(.86,.92,1.)*crossBrace;
        }else if(glass&&distance(metres,vec2(-4661.,16595.))<62.){
          float fins=litBand(along/(.022*8.2),.29,3.6/(8.2*max(floorPx,.01)));
          city+=vec3(.88,.92,1.)*(.15+.84*fins)*smoothstep(.86,.985,wallLevel);
        }else if(axis==16.||axis==17.){
          float fins=litBand(along/(.022*22.),.13,3.6/(22.*max(floorPx,.01)));
          city+=vec3(1.,.68,.25)*(.10+.90*fins)*smoothstep(.64,.88,wallLevel);
          city+=vec3(1.,.82,.48)*smoothstep(.972,.989,wallLevel);
        }else if(axis==47.||axis==48.){
          float truss=litBand(height/28.,.075,3.6/(28.*max(floorPx,.01)));
          city+=vec3(.87,.80,.71)*truss*.76;
        }else if(axis==49.||axis==50.){
          // Palace Museum has stacked bronze walls rather than apartment windows.
          city=ambient*.64+vec3(.47,.28,.13)*litBand(height/14.,.13,3.6/(14.*max(floorPx,.01)));
        }else if(dockside){
          float rib=litBand(along/(.022*9.),.13,3.6/(9.*max(floorPx,.01)));
          city+=vec3(.81,.58,.36)*rib*(.15+.55*smoothstep(.72,.98,wallLevel));
        }else if(axis==51.||axis==52.){
          float atrium=litBand(along/(.022*23.),.58,4.8/(23.*max(floorPx,.01)));
          city+=vec3(.91,.69,.41)*atrium*(1.-smoothstep(.37,.65,wallLevel))*.64;
        }else if(axis>=41.&&axis<=46.){
          // A few commercial rooflines carry colour. Colours are illustrative.
          float building=windowHash(vec2(seed,27.));
          if(building>.73&&distance(metres,vec2(-3750.,16050.))<2050.){
            vec3 cornice=mix(vec3(.95,.26,.40),vec3(.24,.78,.90),step(.87,building));
            city+=cornice*smoothstep(.971,.986,wallLevel)*.85;
          }
          if(axis<=42.&&distance(metres,vec2(-4560.,14598.))<67.)
            city+=vec3(.52,.70,.94)*(.20+.8*floorStrip)*smoothstep(.90,.98,wallLevel);
        }
        // A little harbour haze separates successive ridges of buildings.
        float depth=smoothstep(16.,91.,dist);
        return mix(city,vec3(.25,.27,.345),.29*depth);
      }
      vec3 showAtmosphere(vec3 color,float depth){
        if(performanceFog<=0.)return color;
        return mix(color,vec3(.36,.42,.50),performanceFog*(1.-exp(-.10*max(0.,depth))));
      }
      float segmentDistance(vec2 p,vec2 a,vec2 b){
        vec2 leg=b-a;
        return length(p-a-leg*clamp(dot(p-a,leg)/dot(leg,leg),0.,1.));
      }
      vec3 festivalLights(vec2 p,float aa){
        const vec3 gold=vec3(1.,.76,.25);
        float a,b;
        if(festival==1){
          // Three tiers of green rope light, with a warm star at the treetop.
          float x=abs(p.x);
          vec2 q=vec2(x,p.y);
          float top=segmentDistance(q,vec2(0.,.54),vec2(.34,.10));
          float mid=segmentDistance(q,vec2(.13,.13),vec2(.51,-.25));
          float low=segmentDistance(q,vec2(.22,-.22),vec2(.70,-.64));
          float edges=min(min(top,mid),low);
          edges=min(edges,segmentDistance(q,vec2(.12,.10),vec2(.34,.10)));
          edges=min(edges,segmentDistance(q,vec2(.22,-.25),vec2(.51,-.25)));
          edges=min(edges,segmentDistance(q,vec2(.04,-.64),vec2(.70,-.64)));
          a=1.-smoothstep(.035,.035+aa,edges);
          q=p-vec2(0.,.72);
          float star=abs(q.x)+abs(q.y)+2.8*min(abs(q.x),abs(q.y));
          b=1.-smoothstep(.14,.14+aa,star);
          return vec3(.15,.88,.54)*a+gold*b;
        }
        if(festival==2){
          // Alternating long and short spokes around a warm firework core.
          float radius=length(p),angle=atan(p.y,p.x+.00001);
          float index=floor(angle/.523599+.5);
          float side=abs(sin(angle-index*.523599))*radius;
          float tip=mix(.78,.53,mod(index,2.));
          a=(1.-smoothstep(.032,.032+aa,side))*smoothstep(.13,.25,radius)
            *(1.-smoothstep(tip-.06,tip,radius));
          b=1.-smoothstep(.065,.065+aa,min(radius,length(vec2(radius-tip-.105,side))));
          return mix(vec3(.43,.77,1.),gold,mod(index,2.))*a+gold*b;
        }
        // A red elliptical lantern with gold ribs, caps, hanging cord and tassel.
        float oval=length(vec2(p.x/.55,p.y/.45));
        float rim=abs(oval-1.)*.46;
        float rib=abs(length(vec2(p.x/.29,p.y/.45))-1.)*.29;
        a=1.-smoothstep(.04,.04+aa,rim);
        b=(1.-smoothstep(.022,.022+aa,rib))*.85;
        float caps=max(abs(p.x)-.23,abs(abs(p.y)-.46)-.04);
        float cord=segmentDistance(p,vec2(0.,.49),vec2(0.,.79));
        float tassel=segmentDistance(p,vec2(0.,-.49),vec2(0.,-.77));
        b=max(b,1.-smoothstep(0.,aa,min(caps,min(cord-.018,tassel-.032))));
        return vec3(.98,.14,.12)*(a+.26*(1.-smoothstep(.92,1.,oval)))+gold*b;
      }
      void main(){vec3 color=col;float streetLight=0.;
        if(wet<-2.5){
          float aa=clamp(dist/(pixelFocal*col.z),.009,.16);
          vec3 lights=festivalLights(col.xy,aa);
          float coverage=max(max(lights.r,lights.g),lights.b);
          if(coverage<.02)discard;
          vec3 lit=mix(vec3(.035,.026,.043),min(lights,vec3(1.)),.92);
          gl_FragColor=vec4(mirrorCity?lit:showAtmosphere(lit,dist),smoothstep(.02,.26,coverage));
          return;
        }
        if(wet<-1.5){
          float r=length(gl_PointCoord*2.-1.);
          float glow=exp(-4.8*r*r)*(1.-smoothstep(.76,1.,r));
          float transmittance=mirrorCity?1.:1.-performanceFog*(1.-exp(-.10*max(0.,dist)));
          gl_FragColor=vec4(col,glow*transmittance);return;
        }
        if(wet<-.5){gl_FragColor=vec4(showAtmosphere(skyColour(normalize(loc)),100.),1.);return;}
        // Show lights and guides occupy the material band between sky and ordinary surfaces.
        if(wet<-.125){gl_FragColor=vec4(showAtmosphere(min(vec3(1.),1.3*col),dist),1.);return;}
        if(wet>58.5&&wet<60.5){
          // Local metres along the terminal concourse, independent of camera bearing.
          vec2 metres=loc.xz/.022-vec2(-28082.,13336.);
          vec2 p=mat2(.946,.325,-.325,.946)*metres;
          float pxPerM=.022*pixelFocal/max(dist,.15);
          if(wet<59.5){
            vec2 slab=p/vec2(7.5,6.);
            float seamX=litBand(slab.x+.012,.024,1./max(7.5*pxPerM,.001));
            float seamY=litBand(slab.y+.015,.030,1./max(6.*pxPerM,.001));
            float panel=(windowHash(floor(slab))-.5)*.08*smoothstep(.5,2.,pxPerM);
            color=col*(1.+panel-.27*max(seamX,seamY));
          }else{
            float mowing=litBand(p.y/28.,.5,1./max(28.*pxPerM,.001));
            color=col*(.97+.06*mowing);
          }
        }else if(wet>56.5&&wet<58.5){color=col;}
        else if(jardineWall()){color=mix(col,vec3(.20,.32,.39),portholeMask(jardineBays()));}
        else if(wet>60.5&&wet<62.5){
          float along=mod(floor(wet),2.)<.5?loc.z:loc.x;
          float floorPx=.022*3.6*pixelFocal/max(dist,.025);
          float floorlit=litBand(loc.y/(.022*3.6),.73,1./max(.01,floorPx));
          float mullion=litBand(along/(.022*2.9),.87,1.24/max(.01,floorPx));
          color=col*(.67+.33*floorlit*mullion);
        }else if(wet>62.5&&wet<63.5){color=col;}
        else if(wet>53.5){
          color=groundSurface(col,wet>54.5?.55:.84);
        }else if(wet>40.5){
          // Illustrative harbour variations. Spacing and metal are not measured facade drawings.
          float kind=floor((wet-41.)/2.+.0001);
          float along=mod(floor(wet+.0001),2.)<.5?loc.x:loc.z;
          float pixels=.022*pixelFocal/dist;
          float row=fract(fract(wet)/.45-loc.y/(.022*3.6));
          if(kind<.5){
            float fin=abs(fract(along/(.022*8.4))-.5);
            float band=smoothstep(.18,.36,row)*(1.-smoothstep(.62,.84,row));
            color=col*(.86+.12*smoothstep(0.,.48,fin));
            color=mix(color,col*.45+vec3(.04,.08,.12),band*smoothstep(.9,2.2,pixels*3.6));
            color=mix(color,vec3(.78,.84,.88),.28*(1.-smoothstep(.03,.16,fin))*smoothstep(1.,3.,pixels*8.));
          }else if(kind<1.5){
            float band=smoothstep(.08,.22,row)*(1.-smoothstep(.55,.78,row));
            float bay=fract(along/(.022*5.5));
            float pane=smoothstep(.12,.28,bay)*(1.-smoothstep(.72,.88,bay));
            color=mix(col*vec3(1.04,.98,.92),col*.55+vec3(.05,.05,.06),band*pane*smoothstep(.8,2.2,pixels*4.));
          }else if(kind<2.5){
            float fin=abs(fract(along/(.022*2.8))-.5);
            float spandrel=smoothstep(0.,.12,row)*(1.-smoothstep(.28,.42,row));
            color=col*(.9+.08*smoothstep(.05,.4,fin));
            color=mix(color,vec3(.55,.42,.30),spandrel*.5*smoothstep(.8,2.4,pixels*3.));
            color=mix(color,col*.42+vec3(.03,.06,.08),(1.-spandrel)*smoothstep(.1,.38,fin)*smoothstep(1.,3.,pixels*3.));
          }else if(kind<3.5){
            // Illustrative HSBC hanger: steel masts and truss bands. Not a measured elevation.
            float mast=abs(fract(along/(.022*14.))-.5);
            float level=fract(loc.y/(.022*28.));
            float hanger=smoothstep(.05,.14,level)*(1.-smoothstep(.30,.46,level));
            float brace=abs(fract(along/(.022*14.)+level)-.5);
            color=col*(.9+.08*smoothstep(.1,.45,mast));
            color=mix(color,vec3(.78,.84,.88),(1.-smoothstep(.02,.09,mast))*smoothstep(1.,3.2,pixels*10.));
            color=mix(color,vec3(.45,.52,.58),hanger*(.35+.65*smoothstep(.06,.22,brace))*smoothstep(.7,2.2,pixels*8.));
          }else if(kind<4.5){
            // Illustrative Palace Museum: ochre and bronze stacked bands. Not a measured elevation.
            float seam=fract(loc.y/(.022*14.));
            float bronze=step(.55,seam);
            color=mix(col*vec3(1.08,.94,.78),vec3(.62,.42,.24),bronze*.72);
            color=mix(color,vec3(.35,.24,.16),smoothstep(.48,.55,seam)*(1.-smoothstep(.55,.62,seam)));
          }else if(kind<5.5){
            // Illustrative HKCEC: white glass and two atrium bays. Not a measured elevation.
            float bay=fract(along/(.022*36.));
            float atrium=max(smoothstep(.06,.16,bay)*(1.-smoothstep(.30,.40,bay)),
              smoothstep(.56,.66,bay)*(1.-smoothstep(.80,.90,bay)));
            float pane=smoothstep(.14,.30,row)*(1.-smoothstep(.62,.82,row));
            color=mix(vec3(.93,.95,.96),vec3(.62,.78,.84),pane*atrium*smoothstep(.6,2.2,pixels*8.));
            color=mix(color,vec3(.98,.99,1.),.22);
          }
        }else if(wet>35.5&&wet<36.5){
          // Embedded grooved rail: do not paint a tramway strip across the street.
          // The pair remains tied to the mapped centre; 1.067 m inside gauge.
          float pxPerM=.022*pixelFocal/max(dist,.15);
          float xPx=abs(col.x)*col.z*.5*pxPerM;
          if(pxPerM<2.0){
            // The two heads are below screen resolution; keep a quiet neutral trace.
            if(xPx>.48)discard;
            color=vec3(.46,.48,.47);
          }else{
            float distRail=abs(xPx-.567*pxPerM);
            float groove=max(.42,.15*pxPerM);
            if(distRail>groove+.18)discard;
            float head=1.-smoothstep(max(.07,.0335*pxPerM),max(.34,.09*pxPerM),distRail);
            color=mix(vec3(.31,.34,.33),vec3(.72,.75,.74),head);
          }
        }else if(wet>32.5&&wet<40.5){
          // Passenger track on the draped deck. Col.x runs across the deck,
          // col.z is its width in metres. Keep a solid stroke of at least
          // about two pixels, with a fixed antialiased rim so the edge does
          // not sparkle as the camera moves. Rails appear only once the
          // stroke is wide enough to separate them.
          float pxPerM=.022*pixelFocal/max(dist,.15);
          float halfDeck=max(col.z*.5*pxPerM,.001);
          float xPx=abs(col.x)*halfDeck;
          float body=min(max(1.2*pxPerM,1.05),max(halfDeck-.04,.2));
          float aa=.72;
          if(xPx>body+aa)discard;
          float rim=smoothstep(body-aa,body+aa,xPx);
          vec3 ink=wet>37.5?vec3(.086,.549,.549):wet>36.5?vec3(.933,.588,.114):wet>34.5?vec3(.725,.325,.196):wet>33.5?vec3(.671,.353,.282):vec3(.196,.545,.745);
          color=mix(ink,ink*vec3(.42,.5,.56),rim);
          if(body>3.2){
            float gap=min(.75*pxPerM,body*.42);
            float rw=max(.55,.11*pxPerM);
            float rails=max(1.-smoothstep(0.,aa,abs(xPx-gap)-rw),1.-smoothstep(0.,aa,abs(xPx+gap)-rw));
            color=mix(color,vec3(.86,.88,.84),rails*.85);
          }
        }else if(wet>21.5){
          float lanes=floor(wet-22.+.01),pixels=col.z*.022*pixelFocal/dist;
          float edge=smoothstep(.88,.98,abs(col.x));
          float across=(col.x*.5+.5)*lanes;
          float separator=1.-smoothstep(.016,.064,abs(fract(across+.5)-.5));
          float dash=smoothstep(.36,.45,fract(col.y/12.));
          float visible=smoothstep(2.,7.,pixels);
          color=mix(vec3(.31,.34,.345),vec3(.91,.89,.78),
            visible*max(edge,lanes>1.&&abs(col.x)<.85?separator*dash:0.));
        }else if(wet>20.5){
          // The stadium's triangular cladding shifts between blue and violet.
          float panel=.5+.5*cos((loc.x+loc.z)*1.7+loc.y*3.);
          color=mix(col*vec3(.78,.93,1.10),col*vec3(1.04,.83,1.08),panel);
        }else if(wet>18.5){
          float pixels=.022*pixelFocal/dist;
          float rib=.5+.5*cos(dot(loc.xz,vec2(.946,-.325))*(6.283/(.022*32.)));
          color=col*(1.-.11*rib*smoothstep(.5,2.5,pixels*32.));
        }else if(wet>17.5){
          float pixels=.022*pixelFocal/dist;
          float dash=1.-smoothstep(.18,.30,abs(fract(col.y/100.)-.5));
          float stripe=(1.-smoothstep(.025,.085,abs(col.x)))*dash;
          color=mix(vec3(.43,.46,.47),vec3(.85,.86,.80),stripe*smoothstep(.5,2.,pixels*6.));
        }else if(wet>11.5){
          float side=floor(wet+.0001)-12.;
          float along=mod(side,2.)>.5?loc.z:loc.x;
          float pixels=.022*pixelFocal/dist;
          float floorBand=fract(fract(wet)/.45-loc.y/(.022*3.6));
          float fin=abs(fract(along/(.022*6.))-.5);
          color=col*(.89+.09*smoothstep(0.,.46,fin));
          color*=1.-.16*smoothstep(.23,.44,floorBand)*(1.-smoothstep(.63,.83,floorBand))*smoothstep(.9,2.4,pixels*3.6);
          vec3 metal=side>=4.?vec3(.85,.73,.49):vec3(.86,.90,.91);
          color=mix(color,metal,.38*(1.-smoothstep(.04,.18,fin))*smoothstep(1.,3.,pixels*6.));
          if(side>=2.&&side<4.){
            vec2 bay=vec2(along,loc.y)/(.022*55.);
            float diagonal=min(abs(fract(bay.x+bay.y)-.5),abs(fract(bay.x-bay.y)-.5));
            float edge=clamp(1./max(1.,pixels*55.),.008,.09);
            color=mix(color,metal,(1.-smoothstep(.016,.016+edge,diagonal))*smoothstep(3.,8.,pixels*55.));
          }
        }else if(wet>9.5){
          float px=max(.01,col.z*.022*pixelFocal/dist);
          float side=abs(col.x)*px;
          if(side>2.3)discard;
          float dash=smoothstep(.12,.22,fract(col.y/260.));
          vec3 ink=wet>10.5?vec3(.25,.42,.49):vec3(.50,.22,.30);
          color=mix(vec3(.93,.94,.85),ink,dash*(1.-smoothstep(1.,1.8,side)));
        }else if(wet>8.5){
          color=vec3(.92,.92,.80);
        }else if(wet>6.5){
          float pixels=col.z*.022*pixelFocal/dist;
          vec3 ink=wet>7.5?vec3(.34,.29,.61):vec3(.65,.29,.13);
          float period=wet>7.5?26.:43.;
          float dash=smoothstep(.12,.24,fract(col.y/period));
          float edge=smoothstep(.53,.85,abs(col.x));
          color=mix(ink,vec3(.92,.86,.70),max(edge,(1.-dash)*smoothstep(.7,2.,pixels)));
        }else if(wet>4.5){
          float axis=floor(wet+.0001);
          // Materials just under 5 are harbour podiums: wider bands, not a curtain wall.
          float podium=1.-step(4.995,wet);
          float along=podium>.5?(wet>4.74?loc.z:loc.x):(axis>5.5?loc.z:loc.x);
          float storey=mix(3.6,4.8,podium);
          float bayW=mix(3.2,6.4,podium);
          float row=fract((wet-axis)/.45-loc.y/(.022*storey));
          float bay=fract(along/(.022*bayW));
          float pixels=.022*pixelFocal/dist;
          float band=smoothstep(.16,.34,row)*(1.-smoothstep(.68,.86,row));
          float pane=smoothstep(.09,.21,bay)*(1.-smoothstep(.78,.90,bay));
          float glass=band*mix(.82,pane,smoothstep(1.6,3.2,pixels*3.2));
          vec3 glassTint=mix(vec3(.025,.067,.10),vec3(.06,.045,.03),podium);
          color=mix(col,col*mix(.43,.62,podium)+glassTint,glass*smoothstep(.95,2.45,pixels*3.6));
        }else if(wet>3.5){
          color=campusDetail(col,.87);
        }else if(wet>2.5){
          float widthPx=col.z*.022*pixelFocal/dist;
          float detail=smoothstep(2.,5.,widthPx);
          float edge=smoothstep(.71,.83,abs(col.x));
          color=mix(vec3(.29,.33,.34),vec3(.77,.75,.65),edge*(.48+.52*detail));
          float dash=1.-smoothstep(.28,.47,abs(fract(col.y/22.)-.5));
          float centre=1.-smoothstep(.04,.16,abs(col.x));
          color=mix(color,vec3(.95,.90,.71),dash*centre*detail);
          color=streetShadow(color);
        }else if(wet>1.5){
          vec2 coastUV=(loc.xz-harbourFrame.xy)/harbourFrame.zw;
          vec2 coastEdge=min(coastUV,1.-coastUV)*harbourFrame.zw;
          vec3 regional=texture2D(northernMap,(loc.xz-extent.xy)/extent.zw).rgb;
          color=mix(regional,texture2D(surfaceMap,coastUV).rgb,
                    smoothstep(0.,32.,min(coastEdge.x,coastEdge.y)));
          if(wet>2.42){
            color=col;
          }else if(wet>2.32){
            // Continue the regional chart colour through the edge shared with Meisha.
            color=mix(regional,col,smoothstep(0.,5.,extent.y-loc.z));
          }else if(wet>2.12){
            // Old imagery can contain open water on a newly resolved spit or quay.
            float blue=smoothstep(.04,.12,color.b-color.r)*(1.-smoothstep(.07,.14,color.g-color.b));
            color=mix(color,vec3(.67,.69,.58),blue);
          }
          // Carry the existing canopy texture across green land-cover tones.
          // Blend continuously across the chart and keep roads above the texture.
          color=groundSurface(color,wet>2.12?.62:.86);
          float measuredCover=0.;
          if(regionalPhotoFrame.z>0.){
            vec2 uv=(loc.xz-regionalPhotoFrame.xy)/regionalPhotoFrame.zw;
            vec2 border=min(uv,1.-uv)*regionalPhotoFrame.zw;
            float edge=min(border.x,border.y);
            if(edge>0.){
              vec4 observed=texture2D(campusAtlas,uv);
              float weight=observed.a*.96*smoothstep(0.,1.32,edge);
              // Other photographs keep the small grey lift. This hillside matches the chart colour directly.
              vec3 graded=mix(observed.rgb,observed.rgb*.90+vec3(.07),1.-measuredPhoto);
              color=mix(color,graded,weight);
              // A measured aerial already contains canopy. The illustrative woodland
              // texture stays on the chart and on the other regional photographs.
              measuredCover=measuredPhoto*weight;
            }
          }
          float vegetation=smoothstep(.012,.095,color.g-color.r)*smoothstep(.012,.075,color.g-color.b);
          vec3 ink=vec3(0.);
          vec2 uv=(loc.xz-streetExtent.xy)/streetExtent.zw;
          if(all(greaterThanEqual(uv,vec2(0.)))&&all(lessThanEqual(uv,vec2(1.)))){
            ink=texture2D(streetMap,uv).rgb;
          }
          float cover=max(.7*vegetation,ink.b);
          if(cover>.01){
            vec2 p=loc.xz/(.022*256.);
            float crowns=texture2D(woodland,p).r;
            float groves=texture2D(woodland,mat2(.48,.36,-.36,.48)*p).r;
            color*=1.+cover*(1.-measuredCover)*((mix(crowns,groves,.30)-.5)*.80-.05);
          }
          if(wet<2.32)color*=col;
          float centre=min(ink.r,ink.g);
          streetLight=ink.r;
          color=color*(1.-ink.r)+vec3(.40,.41,.38)*(ink.r-centre)+vec3(.90,.86,.73)*centre;
          color=campusDetail(streetShadow(color),.86);
        }else if(wet>.5){float t=clock;vec2 p=loc.xz;
          float r=sin(p.y*1.95+.95*sin(p.x*.34+t*.53)-t*1.35);
          float rip=sin(p.y*3.1+p.x*.32+t*1.65);
          float shimmer=smoothstep(.76,1.,r*rip)*(.4+.6*max(0.,sin(p.x*.23+p.y*.16+t*.31)));
          float nearWater=1.-smoothstep(95.,450.,dist);
          color=mix(vec3(.16,.44,.49),vec3(.30,.59,.59),.5+.5*nearWater*sin(.028*p.x+.052*p.y));
          if(wet<.9)color+=col.r*nearWater*vec3(.065,.065,.035);
          color+=nearWater*(vec3(.07,.08,.055)*shimmer+.006*r);
          if(skyline<.5&&mapInset(loc.xz)<0.)discard;
        }

        if(nightShow){
          color=atNight(color)+vec3(.32,.23,.14)*streetLight;
          if(mirrorCity){gl_FragColor=vec4(color,1.);return;}
          if(wet>.5&&wet<1.5){
            // Reflected windows and promenade lamps stay under their own buildings as the camera moves.
            vec2 metres=loc.xz/.022,uv=gl_FragCoord.xy/viewport;
            float swell=sin(dot(metres,vec2(.072,.115))+1.6*sin(.043*metres.x-clock*.45)+clock*.86);
            float ripple=sin(dot(metres,vec2(.36,-.61))+1.9*swell-clock*1.5);
            float crossWave=sin(dot(metres,vec2(.51,.29))+.9*sin(.093*metres.y)+clock*1.14);
            float detail=smoothstep(.1,1.4,.022*pixelFocal/max(dist,.025));
            // Break up the long wave crests at different scales so nearby
            // reflections fragment instead of moving in parallel ribbons.
            float chop=sin(dot(metres,vec2(.89,.57))+2.3*crossWave+1.6*ripple-.86*clock);
            float slope=.31*swell+.39*ripple+.30*crossWave;
            float roughness=mix(slope,chop,.39*detail);
            uv+=vec2(.005*(crossWave-ripple+.41*chop)*detail,(.02+.028*detail)*roughness);
            vec2 spread=vec2(.0017,.009+.016*detail);
            vec3 reflection=.50*texture2D(cloudDome,uv).rgb
                +.27*texture2D(cloudDome,uv+spread).rgb
                +.23*texture2D(cloudDome,uv-spread*1.52).rgb;
            float glint=(.21+.78*smoothstep(-.19,.56,roughness))*mix(1.,.20,performanceFog);
            color=vec3(.06,.13,.19)+vec3(.009,.013,.015)*roughness
                +max(reflection-.067,0.)*glint;
          }
        }
        float haze=smoothstep(150.,420.,dist-hazeOffset)*.87;
        if(skyline>.5){
          haze=max(haze,1.-smoothstep(2.,37.,mapInset(loc.xz)));
          color=mix(color,horizonColour(loc.xz-eyeXZ),haze);
        }else color=mix(color,nightShow?horizonColour(loc.xz-eyeXZ):vec3(.78,.86,.82),haze);
        gl_FragColor=vec4(showAtmosphere(color,dist),1.);}`;
    function shader(type,source){
      const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
      return s;
    }
    const program=gl.createProgram();
    gl.attachShader(program,shader(gl.VERTEX_SHADER,vertex));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fragment));
    gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const anisotropy=gl.getExtension('EXT_texture_filter_anisotropic');
    const groundSamples=anisotropy&&Math.min(8,gl.getParameter(anisotropy.MAX_TEXTURE_MAX_ANISOTROPY_EXT));
    function filterGround(){
      if(anisotropy)gl.texParameterf(gl.TEXTURE_2D,anisotropy.TEXTURE_MAX_ANISOTROPY_EXT,groundSamples);
    }
    const texture=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,surface);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
    filterGround();
    gl.uniform1i(gl.getUniformLocation(program,'surfaceMap'),0);
    gl.uniform4f(gl.getUniformLocation(program,'extent'),data.x0,data.z0,data.width,data.depth);
    const extra=HarbourOutdoors.extensionFrame;
    gl.uniform4fv(gl.getUniformLocation(program,'estuaryFrame'),estuary?estuary.extent:[0.,0.,0.,0.]);
    gl.uniform3fv(gl.getUniformLocation(program,'northExtension'),
      extra?[extra[0]*.022,extra[1]*.022,extra[2]*.022]:[data.x0,data.z0,data.x0]);
    gl.uniform4f(gl.getUniformLocation(program,'harbourFrame'),core.x0,core.z0,core.width,core.depth);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    const maxTexture=gl.getParameter(gl.MAX_TEXTURE_SIZE);
    function fitTexture(image){
      if(Math.max(image.width,image.height)<=maxTexture)return image;
      const smaller=document.createElement('canvas');
      const ratio=maxTexture/Math.max(image.width,image.height);
      smaller.width=image.width*ratio;smaller.height=image.height*ratio;
      smaller.getContext('2d').drawImage(image,0,0,smaller.width,smaller.height);
      return smaller;
    }
    streetInk=fitTexture(streetInk);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,streetInk);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
    filterGround();
    gl.uniform1i(gl.getUniformLocation(program,'streetMap'),1);
    gl.uniform4fv(gl.getUniformLocation(program,'streetExtent'),data.roads.extent);
    function detailTexture(unit,name,image,wrap,format=gl.RGB){
      gl.activeTexture(gl.TEXTURE0+unit);
      const texture=gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D,texture);
      if(image)gl.texImage2D(gl.TEXTURE_2D,0,format,format,gl.UNSIGNED_BYTE,image);
      else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,1,1,0,gl.RGB,gl.UNSIGNED_BYTE,new Uint8Array([128,128,128]));
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,wrap);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,wrap);
      const powerOfTwo=n=>n>0&&(n&(n-1))===0;
      const mipmaps=!image||(powerOfTwo(image.width)&&powerOfTwo(image.height));
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,mipmaps?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);
      if(mipmaps)gl.generateMipmap(gl.TEXTURE_2D);
      gl.uniform1i(gl.getUniformLocation(program,name),unit);
      return texture;
    }
    const campusTexture=detailTexture(2,'campusAtlas',photos,gl.CLAMP_TO_EDGE);
    filterGround();
    const updateRegionalPhoto=HarbourGroundDetail.regionalPhoto(gl,program,campusTexture,image=>{
      const texture=detailTexture(2,'campusAtlas',fitTexture(image),gl.CLAMP_TO_EDGE,gl.RGBA);
      filterGround();
      return texture;
    },sync);
    detailTexture(3,'woodland',canopy,gl.REPEAT,gl.LUMINANCE);
    detailTexture(4,'cityShade',shade,gl.CLAMP_TO_EDGE,gl.LUMINANCE);
    const daySky=detailTexture(5,'cloudDome',sky,gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    detailTexture(6,'northernMap',fitTexture(northern),gl.CLAMP_TO_EDGE);
    filterGround();
    const updateGroundDetail=HarbourGroundDetail.create(gl,program,sync);
    gl.uniform1f(gl.getUniformLocation(program,'cloudAmount'),sky?1:0);
    gl.uniform1f(gl.getUniformLocation(program,'measuredPhoto'),0);
    gl.uniform4fv(gl.getUniformLocation(program,'shadeFrame'),shade?data.cityShade.extent:[1e6,1e6,1,1]);
    if(photos){
      gl.uniform4fv(gl.getUniformLocation(program,'scienceFrame'),data.campusPhotos.science);
      gl.uniform4fv(gl.getUniformLocation(program,'cuhkFrame'),data.campusPhotos.cuhk);
    }
    const uniforms=Object.fromEntries(['focus','axes','lens','clock','pixelFocal','hazeOffset','photoAmount','skyline','nightShow','explorerNight','performanceFog','eyeXZ','cloudPhase','centreOffset','clipDepth','mirrorCity','pointScale','viewport'].map(k=>[k,gl.getUniformLocation(program,k)]));
    const attrs=['point','tint','sea'].map(k=>gl.getAttribLocation(program,k));
    const festivalUniform=gl.getUniformLocation(program,'festival');
    let festival=0;
    attrs.forEach(a=>gl.enableVertexAttribArray(a));
    const staticBuffer=gl.createBuffer(),mobileBuffer=gl.createBuffer(),skyBuffer=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,skyBuffer);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,0,0,0,0,-1, 3,-1,0,0,0,0,-1, -1,3,0,0,0,0,-1]),gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER,staticBuffer);gl.bufferData(gl.ARRAY_BUFFER,fixed,gl.STATIC_DRAW);
    gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.clearColor(0,0,0,0);
    function bindVertices(buffer){
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
      attrs.forEach((a,i)=>gl.vertexAttribPointer(a,i===2?1:3,gl.FLOAT,false,28,i*12));
    }
    function drawBuffer(buffer,count,mode=gl.TRIANGLES){
      bindVertices(buffer);
      gl.drawArrays(mode,0,count/7);
    }
    const wheel=HarbourMarineArt.observationWheel;
    const wheelArm=gl.getAttribLocation(program,'wheelArm'),wheelTurn=gl.getUniformLocation(program,'wheelTurn');
    gl.uniform2fv(gl.getUniformLocation(program,'wheelAxis'),wheel.axis);
    const wheelX=wheel.centre[0]*.022,wheelZ=wheel.centre[1]*.022;
    const wheelGrade=terrainHeight(wheelX,wheelZ)+.045; // height of the mapped park surface
    const wheelBounds={x:wheelX,y:wheelGrade+wheel.hubHeight*.022,z:wheelZ,radius:33*.022};
    let wheelMesh;
    function drawObservationWheel(){
      if(!visibleTile(wheelBounds))return;
      // No allocation for a sub-pixel skyline feature in a territory-wide view.
      const depth=project([wheelX,wheelBounds.y,wheelZ])[2];
      if(depth>0&&60*.022*view.f/depth<3)return;
      if(!wheelMesh){
        const mobile=vertices,arms=[];
        vertices=[];
        wheel.geometry((points,ink,material,arm)=>{
          face(points.map(([u,h,v])=>{
            const [x,,z]=wheel.point(u,h,v);
            return [x*.022,wheelGrade+h*.022,z*.022];
          }),ink,1,material);
          for(let i=1;i<points.length-1;i++)for(const k of [0,i,i+1]){
            const offset=arm===true?[points[k][0],points[k][1]-wheel.hubHeight]:arm;
            arms.push(offset?offset[0]*.022:0,offset?offset[1]*.022:0);
          }
        });
        wheelMesh={buffer:upload(Float32Array.from(vertices)),arms:upload(Float32Array.from(arms)),count:vertices.length};
        vertices=mobile;
      }
      gl.uniform2fv(wheelTurn,wheel.turn(watch));
      gl.bindBuffer(gl.ARRAY_BUFFER,wheelMesh.arms);
      gl.enableVertexAttribArray(wheelArm);gl.vertexAttribPointer(wheelArm,2,gl.FLOAT,false,0,0);
      drawBuffer(wheelMesh.buffer,wheelMesh.count);
      gl.disableVertexAttribArray(wheelArm);gl.vertexAttrib2f(wheelArm,0,0);
    }
    let mirroring=false,shoreLamps;
    function drawShoreLamps(){
      if(!shoreLamps){
        const points=[],occupied=new Set();
        // Illustrative lamp spacing along the mapped Victoria Harbour footpaths.
        for(const [kind,path] of HarbourMarine.data.shores?.paths||[]){
          if(kind!=='path')continue;
          let nextLamp=12;
          for(let i=1;i<path.length;i++){
            const [a,b]=path[i-1],dx=path[i][0]-a,dz=path[i][1]-b,length=Math.hypot(dx,dz);
            for(;nextLamp<length;nextLamp+=30){
              const east=a+dx*nextLamp/length,south=b+dz*nextLamp/length;
              const cell=Math.floor(east/9)+','+Math.floor(south/9);
              if(occupied.has(cell))continue;
              occupied.add(cell);
              const x=east*.022,z=south*.022;
              points.push(x,terrainHeight(x,z)+4*.022,z,1.,.82,.54,-2);
            }
            nextLamp-=length;
          }
        }
        shoreLamps={buffer:gl.createBuffer(),count:points.length};
        gl.bindBuffer(gl.ARRAY_BUFFER,shoreLamps.buffer);
        gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(points),gl.STATIC_DRAW);
      }
      gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE,gl.ZERO,gl.ONE);
      gl.depthMask(false);drawBuffer(shoreLamps.buffer,shoreLamps.count,gl.POINTS);
      const frame = HarbourStudies.performanceFrame;
      if (!bayKey && !mirroring && frame?.colours?.length && (frame.place !== 'peak' || frame.colours.every(colour => colour.startsWith('#')))) drawShowGlow(frame);
      gl.depthMask(true);gl.disable(gl.BLEND);
    }
    let glowBuffer, lastShowFrame;
    function drawShowGlow(frame) {
      if (frame !== lastShowFrame) {
        const points = new Float32Array(frame.lights.length*7);
        frame.lights.forEach((point,i) => {
          const [east,south,height] = HarbourStudies.lampPosition(point,i);
          const x = east*.022, z = south*.022;
          const [r,g,b] = pigment(frame.colours[i]);
          points.set([x,terrainHeight(x,z)+height*.022,z,r*.52,g*.52,b*.52,-2],i*7);
        });
        glowBuffer ??= gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER,glowBuffer);
        gl.bufferData(gl.ARRAY_BUFFER,points,gl.DYNAMIC_DRAW);
        lastShowFrame = frame;
      }
      // Reuse the promenade lamp falloff and fog. Keep the halo behind the solid core.
      gl.uniform1f(uniforms.pointScale,(frame.place === 'peak' ? 2.15 : 2.8)*W/cssWidth);
      drawBuffer(glowBuffer,frame.lights.length*7,gl.POINTS);
      gl.uniform1f(uniforms.pointScale,W/cssWidth);
    }
    function upload(array,target=gl.ARRAY_BUFFER){
      const buffer=gl.createBuffer();
      gl.bindBuffer(target,buffer);gl.bufferData(target,array,gl.STATIC_DRAW);
      return buffer;
    }
    const coarsePatch=Float32Array.from(coarseLand.concat(ridge.coarseDecks));
    const coarseBuffer=upload(coarsePatch);
    let fineBuffer,indices,indexCount,deckBuffer,deckCount;
    const studyDecks=[new WeakMap(),new WeakMap()];
    function drawStudyTrail(){
      if(!studyTrail)return;
      const cache=studyDecks[ridge.grid?1:0];
      let mesh=cache.get(studyTrail);
      if(!mesh){
        const path=[];
        HarbourRoadMesh.appendDeck(path,data,terrainHeight,studyTrail,6.4,.095,0,pigment('#93601d'));
        mesh={buffer:upload(Float32Array.from(path)),count:path.length};cache.set(studyTrail,mesh);
      }
      drawBuffer(mesh.buffer,mesh.count);
    }
    function drawRidge(){
      if(!ridge.grid){drawBuffer(coarseBuffer,coarsePatch.length);return}
      if(!fineBuffer){
        const mesh=ridge.grid.mesh((x,z)=>gridValue(landLight,x,z));
        fineBuffer=upload(mesh.vertices);indices=upload(mesh.indices,gl.ELEMENT_ARRAY_BUFFER);
        indexCount=mesh.indices.length;
        const decks=[];
        for(const args of localDecks)HarbourRoadMesh.roadPatch(decks,ridge.grid,terrainHeight,...args);
        deckBuffer=upload(Float32Array.from(decks));deckCount=decks.length;
      }
      bindVertices(fineBuffer);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indices);
      gl.drawElements(gl.TRIANGLES,indexCount,gl.UNSIGNED_SHORT,0);
      if(deckCount)drawBuffer(deckBuffer,deckCount);
    }
    const neighbourhoodBuffers=new Map();
    const highwayTiles=HarbourHighways.terrainTiles(800);
    const seaBridges=new Set(HarbourCoast.bridgePaths().map(b=>b.path));
    for(const tile of highwayTiles)tile.seaSpans=tile.runs.filter(run=>seaBridges.has(run.path));
    function drawHighways(){
      for(const tile of highwayTiles){
        const close=(map.onboard||map.zoom>=.75)&&Math.hypot(tile.x*.022-view.target[0],tile.z*.022-view.target[2])<115;
        if(ridge.grid&&close&&tile.touchesRidge===undefined){
          tile.touchesRidge=tile.runs.some(({points,s})=>{
            const pad=HarbourHighways.width(s)*.022;
            return points.some(([x,z],i)=>{
              if(!i)return false;
              const [px,pz]=points[i-1];
              return area.overlaps(Math.min(x,px)*.022-pad,Math.min(z,pz)*.022-pad,
                Math.max(x,px)*.022+pad,Math.max(z,pz)*.022+pad);
            });
          });
        }
        const fine=!!(ridge.grid&&close&&tile.touchesRidge);
        if(tile.mesh&&(tile.close!==close||tile.fine!==fine)){gl.deleteBuffer(tile.mesh.buffer);tile.mesh=null}
        tile.fine=fine;
        tile.close=close;
        if(!close&&!tile.seaSpans.length)continue;
        if(!tile.bounds){
          const x=tile.x*.022,z=tile.z*.022;
          let low=Infinity,high=-Infinity,radius=0;
          for(const run of tile.runs)for(const p of run.points){
            const px=p[0]*.022,pz=p[1]*.022,h=coarseHeight(px,pz)+(p[2]||0)*.022;
            low=Math.min(low,h);high=Math.max(high,h);radius=Math.max(radius,Math.hypot(px-x,pz-z));
          }
          tile.bounds={x,z,y:(low+high)/2,radius:Math.hypot(radius,(high-low)/2)+2};
        }
        if(!visibleTile(tile.bounds))continue;
        if(!tile.mesh){
          const vertices=[];
          for(const {s,points} of close?tile.runs:tile.seaSpans){
            HarbourRoadMesh.appendDeck(vertices,data,terrainHeight,points,HarbourHighways.width(s),.082,
              22+s.lanes,undefined,s.kind==='bridge');
          }
          tile.mesh={buffer:gl.createBuffer(),count:vertices.length};
          gl.bindBuffer(gl.ARRAY_BUFFER,tile.mesh.buffer);
          gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STATIC_DRAW);
        }
        if(tile.mesh.count)drawBuffer(tile.mesh.buffer,tile.mesh.count);
      }
    }
    function drawBuildings(tile,layer,district){
      if(!tile[layer])return;
      window.ExplorerPick?.include(tile,layer);
      let layers=neighbourhoodBuffers.get(tile);
      if(!layers){layers={};neighbourhoodBuffers.set(tile,layers)}
      const box=tile.bounds;
      const local=!!ridge.grid&&(!box||area.overlaps(box[0]*.022,box[1]*.022,box[2]*.022,box[3]*.022));
      const key=local?layer+'-ridge':layer;
      let mesh=layers[key];
      if(!mesh){
        const mobile=vertices;vertices=[];
        const panels=HarbourStudies.performanceFrame?[]:null;
        // Station meshes can be evicted and uploaded again.
        let indexed=indexedLayers.get(tile);
        if(!indexed)indexedLayers.set(tile,indexed=new Set());
        const capture=captureWalls;
        captureWalls=capture&&!indexed.has(key);
        cityBlocks(tile[layer],false,panels,typeof HarbourPingShanLibrary!=='undefined'&&
          HarbourPingShanLibrary.applies(district,layer,tile),typeof HarbourOldTaiPoRailwayStation!=='undefined'&&
          taiPoStationTiles.has(tile)&&HarbourOldTaiPoRailwayStation.applies(tile,layer));
        if(captureWalls)indexed.add(key);
        captureWalls=capture;
        mesh={buffer:gl.createBuffer(),count:vertices.length};
        gl.bindBuffer(gl.ARRAY_BUFFER,mesh.buffer);
        gl.bufferData(gl.ARRAY_BUFFER,Float32Array.from(vertices),gl.STATIC_DRAW);
        if(panels?.length){
          mesh.panels=upload(Float32Array.from(panels));
          mesh.panelCount=panels.length;
        }
        vertices=mobile;layers[key]=mesh;
      }
      drawBuffer(mesh.buffer,mesh.count);
      if(festival&&mesh.panels){
        gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(-1,-1);
        gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
        gl.depthMask(false);drawBuffer(mesh.panels,mesh.panelCount);
        gl.depthMask(true);gl.disable(gl.BLEND);gl.disable(gl.POLYGON_OFFSET_FILL);
      }
    }
    // Cache city blocks only when their tile enters either camera's view.
    function tileBounds(tile){
      const [left,top,right,bottom,height]=tile.bounds;
      return {tile,x:(left+right)*.011,y:height/2,z:(top+bottom)*.011,
        radius:Math.hypot((right-left)*.011,height/2,(bottom-top)*.011)};
    }
    const taiPoTiles=(data.taiPo||[]).map(tile=>typeof HarbourGreenHub==='undefined'?tile:HarbourGreenHub.withoutLegacyTile(tile));
    const taiPoStationTiles=new WeakSet(taiPoTiles);
    const surveyedTiles=[...(data.shaTin||[]),...(data.northernBuildings||[]),...taiPoTiles,...(data.taiMeiTuk||[]),...(data.pakShekKok||[]),...(data.maOnShan||[])].map(tileBounds);
    const districtBounds=new WeakMap();
    const activeStationPackets=new Set();
    const spaceCaches=[new WeakMap(),new WeakMap()];
    function drawPublicSpaces(spaces,extraGround){
      const publicSpaceBuffers=spaceCaches[ridge.grid?1:0];
      let mesh=publicSpaceBuffers.get(spaces);
      if(!mesh){
        const groundVertices=[];
        HarbourOutdoors.buildPublicSpaces(groundVertices,data,terrainHeight,spaces);
        if(extraGround)HarbourOutdoors.buildPublicSpaces(groundVertices,extraGround,terrainHeight,spaces);
        mesh={buffer:gl.createBuffer(),count:groundVertices.length};
        gl.bindBuffer(gl.ARRAY_BUFFER,mesh.buffer);
        gl.bufferData(gl.ARRAY_BUFFER,Float32Array.from(groundVertices),gl.STATIC_DRAW);
        publicSpaceBuffers.set(spaces,mesh);
      }
      drawBuffer(mesh.buffer,mesh.count);
    }
    function visibleTile({x,y,z,radius}){
      const dx=x-view.target[0],dy=(mirroring?-y:y)-view.target[1],dz=z-view.target[2];
      const across=dx*view.c+dz*view.s,near=-dx*view.s+dz*view.c;
      const depth=view.distance-near*view.cp-dy*view.sp;
      const down=near*view.sp-dy*view.cp;
      const side=W/(2*view.f),upper=H*view.centreY/view.f,lower=H*(1-view.centreY)/view.f;
      return depth+radius>0 && Math.abs(across)<=depth*side+radius*Math.hypot(1,side)
        && down<=depth*lower+radius*Math.hypot(1,lower) && -down<=depth*upper+radius*Math.hypot(1,upper);
    }
    function drawSurvey(tiles,skylineOnly=false,district){
      const reach=map.onboard?75:Math.min(80,view.distance*1.6)+12;
      const close=!skylineOnly&&(!!map.onboard||map.zoom>=2);
      for(const bounds of tiles){
        if(!visibleTile(bounds)){
          // Keep the tile touching the camera even when backing into it.
          const reach=view.cp*view.distance;
          const x=view.target[0]-view.s*reach,z=view.target[2]+view.c*reach;
          if(!walls||Math.hypot(x-bounds.x,z-bounds.z)>bounds.radius+.88)continue;
        }
        drawBuildings(bounds.tile,'skyline',district);
        if(close&&Math.hypot(bounds.x-view.target[0],bounds.z-view.target[2])<reach+bounds.radius)
          drawBuildings(bounds.tile,'detail');
      }
    }
    const marineMeshes=new Map();
    const marineBounds=Object.keys(HarbourMarine.ports).map(id=>{
      const [x,z]=HarbourMarine.berth(HarbourMarine.byPort(id)[0],id);
      if(HarbourMarineArt.yards[id]){
        const points=HarbourMarine.data.facilities[id].flatMap(feature=>feature[2]);
        const xs=points.map(p=>p[0]),zs=points.map(p=>p[1]);
        const l=Math.min(...xs),r=Math.max(...xs),t=Math.min(...zs),b=Math.max(...zs);
        return {id,x:(l+r)*.011,y:.5,z:(t+b)*.011,radius:Math.hypot(r-l,b-t)*.011+3};
      }
      return {id,x:x*.022,y:.5,z:z*.022,radius:28};
    });
    for(const id of Object.keys(HarbourMarine.waterfrontViews)){
      if(id==='exhibition-centre')continue; // The surveyed district tile owns the roof.
      if(id==='golden-bauhinia-square'){
        marineBounds.push({id,x:-3236*.022,y:.3,z:16715*.022,radius:3.4});
        continue;
      }
      const points=HarbourMarine.waterfrontPoints(id);
      const place=HarbourMarine.places[id],x=(place.x-50)*87,z=(place.y-50)*58;
      const radius=Math.max(...points.map(p=>Math.hypot(p[0]-x,p[1]-z)))*.022+1;
      marineBounds.push({id,x:x*.022,y:.2,z:z*.022,radius});
    }
    function drawHarbourShore(){
      const shores=HarbourMarine.data.shores;
      if(!shores||map.zoom<.28)return;
      // Victoria Harbour, both shores, in the same world units as the terrain mesh.
      if(!visibleTile({x:-2500*.022,y:.35,z:15200*.022,radius:9500*.022}))return;
      drawPublicSpaces(shores);
    }
    function drawPorts(){
      if(map.zoom<.4)return;
      for(const port of marineBounds){
        if(!visibleTile(port))continue;
        let mesh=marineMeshes.get(port.id);
        if(!mesh){
          const mobile=vertices;vertices=[];
          if(port.id==='golden-bauhinia-square'){
            HarbourExhibition.plazaFaces((points,ink)=>face(points.map(([x,h,z])=>
              [x*.022,terrainHeight(x*.022,z*.022)+.10+h*.022,z*.022]),ink),HarbourOutdoors.strips);
          }else HarbourMarineArt.terminal(port.id,{face,block,local,terrainHeight,strips:HarbourOutdoors.strips});
          mesh={buffer:gl.createBuffer(),count:vertices.length};
          gl.bindBuffer(gl.ARRAY_BUFFER,mesh.buffer);
          gl.bufferData(gl.ARRAY_BUFFER,Float32Array.from(vertices),gl.STATIC_DRAW);
          vertices=mobile;marineMeshes.set(port.id,mesh);
        }
        drawBuffer(mesh.buffer,mesh.count);
      }
    }
    const parkMeshes=new Map();
    const parkBounds=Object.entries(HarbourUrbanParks.scenery).map(([key,{bounds:[l,t,r,b]}])=>{
      const x=(l+r)*.011,z=(t+b)*.011;
      return {key,x,z,y:terrainHeight(x,z),radius:Math.hypot(r-l,b-t)*.011+.7};
    });
    function drawCityParks(){
      if(!map.onboard&&map.zoom<2)return;
      for(const bounds of parkBounds){
        if(!visibleTile(bounds))continue;
        let mesh=parkMeshes.get(bounds.key);
        if(!mesh){
          const mobile=vertices;vertices=[];
          const art=HarbourUrbanParks,park=art.scenery[bounds.key];
          const floorAt=HarbourRecreation.waterfrontFloor(park,terrainHeight);
          const deck=(points,width,lift,ink)=>HarbourRoadMesh.appendDeck(vertices,data,floorAt,points,width,lift,0,pigment(ink));
          const emit=(points,ink,lift)=>face(points.map(([x,h,z])=>[x*.022,floorAt(x*.022,z*.022)+lift+h*.022,z*.022]),ink);
          for(const [kind,rings] of art.areas(park)){
            const [ink,lift,material]=art.styles[kind];
            HarbourOutdoors.strips(rings,quad=>HarbourRoadMesh.appendSurface(vertices,data,floorAt,quad,pigment(ink),lift,material));
            for(const line of art.courtLines(kind,rings[0]))deck(line,.34,.120,'#f4edd8');
            const groundDetail=kind.endsWith('-ball-courts')||kind==='community-garden'||HarbourRecreation.fields.has(kind);
            art.parkStructure(kind,rings[0],(p,c)=>{
              if(groundDetail){
                const footprint=p.map(([x,,z])=>[x,z]);
                HarbourRoadMesh.appendSurface(vertices,data,floorAt,footprint,pigment(c),lift+p[0][1]*.022);
              }else emit(p,c,lift);
            });
            if(kind==='bird-lake')art.birds(rings,(p,c)=>emit(p,c,lift));
            if(kind==='bandstand')art.pavilion(rings[0],(p,c)=>emit(p,c,lift));
          }
          for(const [kind,points] of park.lines){
            const [ink,width,lift]=art.lineStyles[kind];
            if(kind==='floatline')HarbourRoadMesh.appendDeck(vertices,data,()=>0,points,width,lift,0,pigment(ink));
            else deck(points,width,lift,ink);
          }
          if(bounds.key==='shek-o-beach')HarbourRecreation.floats(park,(p,ink)=>
            face(p.map(([x,h,z])=>[x*.022,.012+h*.022,z*.022]),ink));
          art.parkLandmarks(bounds.key,park,(points,ink,lift=.142,anchor)=>{
            if(!anchor)return emit(points,ink,lift);
            const base=floorAt(anchor[0]*.022,anchor[1]*.022)+lift;
            face(points.map(([x,h,z])=>[x*.022,base+h*.022,z*.022]),ink);
          });
          for(const tree of park.canopyTrees??park.trees){
            const floor=floorAt(tree[0]*.022,tree[1]*.022);
            art.treeModel(tree,(p,c)=>face(p.map(([x,h,z])=>[x*.022,floor+.082+h*.022,z*.022]),c));
          }
          mesh={buffer:gl.createBuffer(),count:vertices.length};
          gl.bindBuffer(gl.ARRAY_BUFFER,mesh.buffer);
          gl.bufferData(gl.ARRAY_BUFFER,Float32Array.from(vertices),gl.STATIC_DRAW);
          vertices=mobile;parkMeshes.set(bounds.key,mesh);
        }
        drawBuffer(mesh.buffer,mesh.count);
      }
    }
    // These survey-registered towers span multiple district and station packets.
    // Batch by location so selecting an outlying estate also works on a cold start.
    const rankedTiles=new Map();
    for(const tower of HarbourRankedTowers.extended){
      const [x,z]=tower.centre,key=Math.floor(x/500)+','+Math.floor(z/500);
      if(!rankedTiles.has(key))rankedTiles.set(key,{members:[],left:Infinity,right:-Infinity,
        north:Infinity,south:-Infinity,bottom:Infinity,top:-Infinity});
      const tile=rankedTiles.get(key),floor=terrainHeight(x*.022,z*.022);
      tile.members.push([tower,floor]);
      for(const line of tower.chart)for(const [dx,dz] of line){
        tile.left=Math.min(tile.left,(x+dx)*.022);tile.right=Math.max(tile.right,(x+dx)*.022);
        tile.north=Math.min(tile.north,(z+dz)*.022);tile.south=Math.max(tile.south,(z+dz)*.022);
      }
      tile.bottom=Math.min(tile.bottom,floor);tile.top=Math.max(tile.top,floor+tower.height*.022);
    }
    for(const tile of rankedTiles.values()){
      tile.x=(tile.left+tile.right)/2;tile.y=(tile.bottom+tile.top)/2;tile.z=(tile.north+tile.south)/2;
      tile.radius=Math.hypot(tile.right-tile.x,tile.top-tile.y,tile.south-tile.z)+.08;
    }
    function drawRankedTowers(){
      for(const tile of rankedTiles.values()){
        if(!visibleTile(tile))continue;
        if(!tile.buffer){
          const saved=vertices,panels=[];vertices=[];
          for(const [tower,floor] of tile.members){
            HarbourRankedTowers.draw(tower,(points,ink,material,glass)=>{
              face(points.map(([x,h,z])=>[x*.022,floor+h*.022,z*.022]),ink,1,material,glass);
            });
            if(tower.panel&&HarbourStudies.performanceFrame){
              const [ring,h]=tower.panel,[cx,cz]=tower.centre;
              const outline=ring.map(([dx,dz])=>[(cx+dx)*.022,floor,(cz+dz)*.022]);
              const [east,south,height]=tower.registration[0];
              festivalWall(panels,outline,outline.length,floor+h*.022,h*.022,east,south,height*.022);
            }
          }
          tile.count=vertices.length;tile.buffer=upload(Float32Array.from(vertices));vertices=saved;
          if(panels.length){tile.panels=upload(Float32Array.from(panels));tile.panelCount=panels.length}
        }
        drawBuffer(tile.buffer,tile.count);
        if(festival&&tile.panels){
          gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(-1,-1);
          gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
          gl.depthMask(false);drawBuffer(tile.panels,tile.panelCount);
          gl.depthMask(true);gl.disable(gl.BLEND);gl.disable(gl.POLYGON_OFFSET_FILL);
        }
      }
    }
    const stadiumTiles=HarbourStadiums.sites.map(site=>{
      const [cx,cz]=site.point,x=cx*.022,z=cz*.022;
      const floor=HarbourStadiums.floor(site,(east,south)=>terrainHeight(east*.022,south*.022)/.022)*.022;
      return {site,x,z,floor,y:floor+.4,radius:4.3};
    });
    function drawStadiums(){
      for(const tile of stadiumTiles){
        if(!visibleTile(tile))continue;
        if(!tile.buffer){
          const saved=vertices;vertices=[];
          HarbourStadiums.draw(tile.site,(points,ink,material)=>{
            face(points.map(([x,h,z])=>[tile.x+x*.022,tile.floor+h*.022,tile.z+z*.022]),ink,1,material);
          });
          tile.count=vertices.length;tile.buffer=upload(Float32Array.from(vertices));vertices=saved;
        }
        drawBuffer(tile.buffer,tile.count);
      }
    }
    const sightMeshes=new Map();
    const sightBounds=Object.entries(HarbourSights.bounds).map(([id,b])=>{
      const x=(b.left+b.right)*.011,z=(b.top+b.bottom)*.011;
      return {id,x,z,y:terrainHeight(x,z),radius:Math.hypot(b.right-b.left,b.bottom-b.top)*.011+5};
    });
    function drawSights(){
      if(!map.onboard&&map.zoom<.65)return;
      for(const bounds of sightBounds){
        if(!visibleTile(bounds))continue;
        let mesh=sightMeshes.get(bounds.id);
        if(!mesh){
          const site=HarbourSights.sites[bounds.id],mobile=vertices;vertices=[];
          for(const [kind,rings] of site.spaces){
            const [colour,lift]=HarbourSightArt.styles[kind],rgb=pigment(colour);
            HarbourOutdoors.strips(rings,quad=>HarbourRoadMesh.appendSurface(vertices,data,terrainHeight,quad,rgb,lift));
            if(kind==='turf'||kind==='paddock'){
              for(const ring of rings)HarbourRoadMesh.appendDeck(vertices,data,terrainHeight,ring,
                kind==='turf'?1.45:3.2,lift+.018,0,pigment(kind==='turf'?'#ecebda':'#b48e76'));
            }
          }
          for(const [kind,points] of site.routes){
            if(peakTram&&bounds.id==='the-peak'&&kind==='rail')continue;
            const [colour,lift,width]=HarbourSightArt.styles[kind];
            HarbourRoadMesh.appendDeck(vertices,data,terrainHeight,points,width,lift,0,pigment(colour));
          }
          for(const tile of site.tiles)for(const packet of [tile.skyline,tile.detail])if(packet)cityBlocks(packet,true);
          for(const stop of site.stops){
            const floor=terrainHeight(stop.point[0]*.022,stop.point[1]*.022);
            HarbourSightArt.model(stop,(pts,colour)=>face(pts.map(([east,h,south])=>{
              const x=east*.022,z=south*.022;
              return [x,h===0?Math.min(floor,terrainHeight(x,z)-.02):floor+h*.022,z];
            }),colour));
          }
          if(site.cables.length)cableInfrastructure(site);
          mesh={buffer:gl.createBuffer(),count:vertices.length};
          gl.bindBuffer(gl.ARRAY_BUFFER,mesh.buffer);
          gl.bufferData(gl.ARRAY_BUFFER,Float32Array.from(vertices),gl.STATIC_DRAW);
          vertices=mobile;sightMeshes.set(bounds.id,mesh);
        }
        drawBuffer(mesh.buffer,mesh.count);
      }
    }
    let airfieldMesh;
    function drawAirfield(){
      if(map.zoom<.42||!visibleTile({x:-660,y:1,z:295,radius:102}))return;
      if(!airfieldMesh){
        const mobile=vertices;vertices=[];buildAirfield();
        airfieldMesh={buffer:gl.createBuffer(),count:vertices.length};
        gl.bindBuffer(gl.ARRAY_BUFFER,airfieldMesh.buffer);
        gl.bufferData(gl.ARRAY_BUFFER,Float32Array.from(vertices),gl.STATIC_DRAW);vertices=mobile;
      }
      drawBuffer(airfieldMesh.buffer,airfieldMesh.count);
    }
    let museumMesh;
    function drawSamTungUk(){
      const m=HarbourSamTungUk,[l,t,r,b]=m.bounds,[e,n]=m.point;
      const x=e*.022,z=n*.022,y=terrainHeight(x,z);
      if(!visibleTile({x,z,y:y+.08,radius:Math.hypot(r-l,b-t)*.011+.15}))return;
      if(!museumMesh){
        const saved=vertices;
        vertices=[];
        m.draw((points,ink)=>face(points.map(([px,h,pz])=>[px*.022,y+h*.022,pz*.022]),ink));
        museumMesh={buffer:gl.createBuffer(),count:vertices.length};
        gl.bindBuffer(gl.ARRAY_BUFFER,museumMesh.buffer);
        gl.bufferData(gl.ARRAY_BUFFER,Float32Array.from(vertices),gl.STATIC_DRAW);
        vertices=saved;
      }
      drawBuffer(museumMesh.buffer,museumMesh.count);
    }
    function drawNeighbourhoods(){
      if((map.onboard||map.zoom>=1)&&view.cp>.45)
        HarbourOutdoors.loadSkylineAhead(view.target[0]/.022,view.target[2]/.022,
          view.s,view.c,4000*view.cp,sync);
      drawSurvey(surveyedTiles);
      for(const survey of activeStationPackets){
        if(survey.near&&map.zoom>=.5)continue;
        for(const tile of survey.data.tiles){
          const meshes=neighbourhoodBuffers.get(tile);
          if(meshes)for(const mesh of Object.values(meshes))gl.deleteBuffer(mesh.buffer);
          neighbourhoodBuffers.delete(tile);
        }
        activeStationPackets.delete(survey);
      }
      if(map.zoom>=.5)for(const survey of HarbourOutdoors.surveys){
        if(!survey.data||(survey.stationArea&&!survey.near))continue;
        if(survey.stationArea)activeStationPackets.add(survey);
        if(survey.near&&survey.data.spaces)drawPublicSpaces(survey.data.spaces,survey.data.ground&&HarbourOutdoors.extensionGrid);
        if(!districtBounds.has(survey.data))districtBounds.set(survey.data,survey.data.tiles.map(tileBounds));
        drawSurvey(districtBounds.get(survey.data),survey.skylineOnly,survey.name);
        if(survey.data.samTungUk&&!survey.skylineOnly&&(map.onboard||map.zoom>=2))drawSamTungUk();
      }
      if(!map.onboard&&map.zoom<2)return;
      const reach=map.onboard?75:Math.min(80,view.distance*1.6)+12;
      for(const tile of data.neighbourhoods||[]){
        const x=tile.x*.022,z=tile.z*.022;
        if(Math.hypot(x-view.target[0],z-view.target[2])>reach)continue;
        drawBuildings(tile,'buildings');
      }
    }
    let extensionBuffer,extensionIndices,extensionCount;
    const estuaryMeshes=new WeakMap(),fieldMeshes=new WeakMap();
    function inView(frame){
      const [l,t,r,b]=frame;
      return visibleTile({x:(l+r)*.011,z:(t+b)*.011,y:8,radius:Math.hypot((r-l)*.011,(b-t)*.011,12)});
    }
    function drawEstuary(){
      if(!estuary)return;
      for(const tile of estuary.tiles){
        if((tile.meisha&&HarbourOutdoors.extensionGrid)||!inView(tile.frame))continue;
        let buffers=estuaryMeshes.get(tile);
        if(!buffers){
          const mesh=estuary.grid(tile).mesh();
          for(let i=6;i<mesh.vertices.length;i+=7)mesh.vertices[i]=2.45;
          let indices=mesh.indices;
          buffers={vertices:upload(mesh.vertices)};
          if(tile.packet.shoreCells){
            const cut=new Set(tile.packet.shoreCells);
            indices=indices.filter((_,i)=>!cut.has(Math.floor(i/6)));
            const source=tile.packet.shoreVertices,shore=[];
            for(let i=0;i<source.length;i+=6){
              shore.push(source[i]*.022,.12+source[i+1]*.0029,source[i+2]*.022,
                source[i+3]/255,source[i+4]/255,source[i+5]/255,2.45);
            }
            buffers.shore=upload(Float32Array.from(shore));buffers.shoreCount=shore.length;
          }
          buffers.indices=upload(indices,gl.ELEMENT_ARRAY_BUFFER);buffers.count=indices.length;
          estuaryMeshes.set(tile,buffers);
        }
        bindVertices(buffers.vertices);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,buffers.indices);
        gl.drawElements(gl.TRIANGLES,buffers.count,gl.UNSIGNED_SHORT,0);
        if(buffers.shoreCount)drawBuffer(buffers.shore,buffers.shoreCount);
      }
      for(const field of Object.values(estuary.airports)){
        if(!inView(field.frame))continue;
        let buffer=fieldMeshes.get(field);
        if(!buffer){
          const geometry=estuary.airfieldMesh(field,terrainHeight);
          buffer={vertices:upload(geometry),count:geometry.length};
          fieldMeshes.set(field,buffer);
        }
        drawBuffer(buffer.vertices,buffer.count);
      }
    }
    function drawRegion(){
      drawEstuary();
      const grid=HarbourOutdoors.extensionGrid;
      if(grid){
        const [l,t,r,b]=grid.frame;
        if(visibleTile({x:(l+r)*.011,z:(t+b)*.011,y:5,radius:Math.hypot(r-l,b-t)*.011+20})){
          if(!extensionBuffer){
            const mesh=grid.mesh();
            extensionBuffer=upload(mesh.vertices);
            extensionIndices=upload(mesh.indices,gl.ELEMENT_ARRAY_BUFFER);
            extensionCount=mesh.indices.length;
          }
          bindVertices(extensionBuffer);
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,extensionIndices);
          gl.drawElements(gl.TRIANGLES,extensionCount,gl.UNSIGNED_SHORT,0);
        }
      }
      for(const tile of regionalTiles){
        if(!visibleTile(tile))continue;
        const stride=!tile.coastal&&!map.onboard&&map.zoom<.35?2:1;
        let mesh=tile.meshes[stride];
        if(!mesh){
          const mobile=vertices;vertices=[];
          landPatch(tile.i,tile.j,tile.endX,tile.endZ,stride);
          mesh={buffer:gl.createBuffer(),count:vertices.length};
          tile.meshes[stride]=mesh;
          gl.bindBuffer(gl.ARRAY_BUFFER,mesh.buffer);
          gl.bufferData(gl.ARRAY_BUFFER,Float32Array.from(vertices),gl.STATIC_DRAW);
          vertices=mobile;
        }
        if(mesh.count)drawBuffer(mesh.buffer,mesh.count);
      }
    }
    // One low-resolution mirror of the static waterfront. Only the ripple sampling
    // moves during playback, so a stationary camera does not redraw the city twice.
    // Unit 5 holds clouds by day and water reflections by night. Unit 7 stays with the survey tiles.
    let black;
    let mirror,mirrorKey='';
    function updateReflection(){
      const scale=Math.min(.6,512/Math.max(W,H));
      const width=Math.max(1,Math.round(W*scale)),height=Math.max(1,Math.round(H*scale));
      const key=[W,H,...view.target,view.distance,view.c,view.s,view.sp,view.cp,view.f,view.centreY,map.zoom,festival,
        ...HarbourOutdoors.surveys.map(s=>s.data?(s.near?2:1):0)].join(',');
      gl.activeTexture(gl.TEXTURE5);
      if(mirrorKey===key){
        gl.bindTexture(gl.TEXTURE_2D,mirror.ready?mirror.texture:black);
        return;
      }
      mirrorKey=key;
      if(!mirror){
        black=gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D,black);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
        mirror={texture:gl.createTexture(),depth:gl.createRenderbuffer(),frame:gl.createFramebuffer()};
        gl.bindTexture(gl.TEXTURE_2D,mirror.texture);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER,mirror.frame);
      if(mirror.width!==width||mirror.height!==height){
        gl.bindTexture(gl.TEXTURE_2D,mirror.texture);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,width,height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
        gl.bindRenderbuffer(gl.RENDERBUFFER,mirror.depth);
        gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,width,height);
        gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,mirror.texture,0);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,mirror.depth);
        mirror.width=width;mirror.height=height;
        mirror.ready=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;
      }
      // The target cannot also be sampled by the current program.
      gl.bindTexture(gl.TEXTURE_2D,black);
      if(mirror.ready){
        gl.viewport(0,0,width,height);gl.clear(gl.DEPTH_BUFFER_BIT|gl.COLOR_BUFFER_BIT);
        mirroring=true;gl.uniform1i(uniforms.mirrorCity,1);
        gl.uniform1f(uniforms.pointScale,width/cssWidth);
        drawPorts();drawHighways();drawNeighbourhoods();drawRankedTowers();drawObservationWheel();drawShoreLamps();
        mirroring=false;gl.uniform1i(uniforms.mirrorCity,0);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      gl.bindTexture(gl.TEXTURE_2D,mirror.ready?mirror.texture:black);
      gl.viewport(0,0,W,H);
    }
    // Once aloft, all seven scenes use the same four guide stars and camera.
    // Keep the mapped coastline in one GPU texture. As seen from the beach,
    // the airborne lights are entirely in front of that background. Project
    // each 3D position once and draw its core and halo in a single point.
    let backdrop,bayProgram,bayPoints;
    paintBayLights=(capture,frame)=>{
      gl.activeTexture(gl.TEXTURE5);
      if(!backdrop){
        bayProgram=gl.createProgram();
        gl.attachShader(bayProgram,shader(gl.VERTEX_SHADER,`
          attribute vec3 point, tint; attribute float size;
          varying vec3 colour; varying vec2 uv; varying float diameter;
          void main(){
            gl_Position=vec4(point.xy, size<0. ? .999999 : point.z, 1.);
            gl_PointSize=max(size,1.); diameter=size;
            colour=tint; uv=point.xy*.5+.5;
          }`));
        gl.attachShader(bayProgram,shader(gl.FRAGMENT_SHADER,`
          precision mediump float; uniform sampler2D coastline;
          varying vec3 colour; varying vec2 uv; varying float diameter;
          void main(){
            if(diameter<0.){gl_FragColor=texture2D(coastline,uv);return;}
            vec2 d=abs(2.*gl_PointCoord-1.);
            float core=1.-smoothstep(.30,.48,d.x+d.y);
            float halo=exp(-5.4*dot(d,d));
            gl_FragColor=vec4(min(vec3(1.),colour*(1.03+.26*core)),core+(1.-core)*halo*.55);
          }`));
        ['point','tint','size'].forEach((name,i)=>gl.bindAttribLocation(bayProgram,attrs[i],name));
        gl.linkProgram(bayProgram);
        if(!gl.getProgramParameter(bayProgram,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(bayProgram));
        gl.useProgram(bayProgram);
        gl.uniform1i(gl.getUniformLocation(bayProgram,'coastline'),5);
        bayPoints=new Float32Array(1200*7);
        backdrop=gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D,backdrop);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
      }
      gl.useProgram(bayProgram);
      gl.bindTexture(gl.TEXTURE_2D,backdrop);
      if(capture){
        gl.copyTexImage2D(gl.TEXTURE_2D,0,gl.RGBA,0,0,W,H,0);
      }else{
        gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
        drawBuffer(skyBuffer,21);
      }
      const scale=W/cssWidth;
      for(let i=0;i<frame.lights.length;i++){
        const [east,south,h]=HarbourStudies.lampPosition(frame.lights[i],i);
        const x=east*.022,z=south*.022;
        const [sx,sy,depth]=project([x,terrainHeight(x,z)+h*.022,z]);
        const offset=i*7;
        bayPoints[offset]=2*sx/W-1;bayPoints[offset+1]=1-2*sy/H;
        bayPoints[offset+2]=depth/(depth+1);
        bayPoints.set(pigment(frame.colours[i]),offset+3);
        bayPoints[offset+6]=clamp(.19*view.f/depth,6.5*scale,24*scale);
      }
      gl.bindBuffer(gl.ARRAY_BUFFER,mobileBuffer);
      gl.bufferData(gl.ARRAY_BUFFER,bayPoints.subarray(0,frame.lights.length*7),gl.DYNAMIC_DRAW);
      gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);
      gl.depthMask(false);drawBuffer(mobileBuffer,frame.lights.length*7,gl.POINTS);
      gl.depthMask(true);gl.disable(gl.BLEND);
      gl.useProgram(program);
    };
    paint=()=>{
      gl.viewport(0,0,W,H);gl.clear(gl.DEPTH_BUFFER_BIT|gl.COLOR_BUFFER_BIT);
      gl.uniform3fv(uniforms.focus,view.target);gl.uniform4f(uniforms.axes,view.c,view.s,view.sp,view.cp);
      gl.uniform1f(uniforms.centreOffset,1.-2*view.centreY);
      gl.uniform1f(uniforms.skyline,map.onboard||map.tilt>0?1:0);
      const night=map.explorer?!!map.night:HarbourStudies.isNightShow();
      festival=night&&!map.explorer?HarbourStudies.festivalLighting:0;
      gl.uniform1i(festivalUniform,festival);
      gl.uniform1i(uniforms.nightShow,night?1:0);
      gl.uniform1i(uniforms.explorerNight,map.explorer&&night?1:0);
      gl.uniform1f(uniforms.performanceFog,HarbourStudies.performanceFrame?.fog||0);
      // The campus clock and bamboo canopy are closer than the regional
      // near plane. Keep the foreground hillside in the portrait frame.
      const near=walls?.closeToWall(view)||view.lowCamera||map.onboard||view.spectator||HarbourStudies.performanceFrame ? .025 :
        selected?.campusExterior && view.distance<2.3 ? .12 : Math.max(.8,view.distance*.001);
      const far=Math.max(1400,view.distance+Math.hypot(data.width,data.depth));
      window.ExplorerPick?.begin(view,W,H,near,terrainHeight,project,data);
      gl.uniform2f(uniforms.clipDepth,(far+near)/(far-near),2*far*near/(far-near));
      gl.uniform2f(uniforms.eyeXZ,view.target[0]-view.distance*view.cp*view.s,view.target[2]+view.distance*view.cp*view.c);
      gl.uniform1f(uniforms.cloudPhase,(watch/2400)%100);
      gl.uniform1f(uniforms.hazeOffset,Math.max(0,view.distance-153/.8));
      gl.uniform1f(uniforms.photoAmount,photos&&HarbourGroundDetail.aerial?.enabled?(map.onboard?1:clamp((map.zoom-1)/3,0,1)):0);
      gl.uniform3f(uniforms.lens,view.distance,2*view.f/W,2*view.f/H);gl.uniform1f(uniforms.clock,watch%4096);
      gl.uniform1f(uniforms.pixelFocal,view.f*cssWidth/W);
      updateGroundDetail(view.target,HarbourGroundDetail.aerial?.enabled&&(!!map.onboard||map.zoom>=1));
      updateRegionalPhoto(view.target,!!map.onboard||map.zoom>=1);
      gl.uniform2f(uniforms.viewport,W,H);
      if(night)updateReflection();
      else if(mirror){
        gl.activeTexture(gl.TEXTURE5);
        gl.bindTexture(gl.TEXTURE_2D,daySky);
      }
      gl.uniform1f(uniforms.pointScale,W/cssWidth);
      drawBuffer(staticBuffer,fixed.length);
      drawRidge();
      drawRegion();
      drawHighways();
      drawAirfield();drawHarbourShore();drawPorts();drawNeighbourhoods();drawCityParks();drawStadiums();drawRankedTowers();drawSights();drawStudyTrail();
      drawObservationWheel();
      gl.bindBuffer(gl.ARRAY_BUFFER,mobileBuffer);gl.bufferData(gl.ARRAY_BUFFER,Float32Array.from(vertices),gl.DYNAMIC_DRAW);
      drawBuffer(mobileBuffer,vertices.length);
      drawBuffer(skyBuffer,21);
      if(night)drawShoreLamps();
    };
  }
  useWebGL();
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();onLost()},{once:true});
  const pins={base:scene.querySelector('.pin.base'),ma:el('pin-ma'),tai:el('pin-tai')};
  const mapLabels=[...HarbourOutdoors.labels,...HarbourOutdoorData.peaks].map((place)=>{
    const {name,point}=place,town=!HarbourOutdoorData.peaks.includes(place);
    const node=document.createElement('span');
    node.className='terrain-peak';node.textContent=name;node.hidden=true;
    node.setAttribute('aria-hidden','true');scene.appendChild(node);
    const x=point[0]*.022,z=point[1]*.022;
    return {name,node,town,pos:[x,terrainHeight(x,z)+.11,z]};
  });
  // Keep labels registered to the active model in local east/south metres.
  const skylineNames=[
    ['Two International Finance Centre',-4661,16595,400],
    ['International Commerce Centre',-4560,14598,468.4],
    ['Bank of China Tower',...HarbourCentralTowers.sites.boc.centre,HarbourCentralTowers.sites.boc.tip],
    ['Central Plaza',-3192,17181,376.8],
    ['HSBC Main Building',...HarbourCentralTowers.sites.hsbc.centre,HarbourCentralTowers.sites.hsbc.roof]
  ];
  let skylineTags=[],skylineLayout='';
  function labelHarbourSkyline(){
    const show=map.onboard&&map.labels&&atPeakTerrace();
    if(!show){
      if(skylineLayout){for(const tag of skylineTags)tag.hidden=true;skylineLayout=''}
      return;
    }
    const key=[W,H,cssWidth,scene.clientHeight,...view.target,view.s,view.c,view.sp,view.f,document.documentElement.lang].join();
    if(key===skylineLayout)return;
    skylineLayout=key;
    if(!skylineTags.length)skylineTags=skylineNames.map(([name])=>{
      const tag=document.createElement('span');
      tag.className='skyline-name';tag.textContent=name;tag.setAttribute('aria-hidden','true');
      scene.appendChild(tag);return tag;
    });
    const used=[];
    skylineNames.forEach(([,east,south,roof],i)=>{
      const x=east*.022,z=south*.022;
      const [px,py,depth]=project([x,terrainHeight(x,z)+roof*.022,z]);
      const tag=skylineTags[i];
      tag.hidden=true;
      if(depth<=0||px<0||px>W||py<0||py>H)return;
      const name=skylineNames[i][0];
      const short=cssWidth<520?['Two IFC','ICC'][i]:null;
      tag.textContent=HarbourLanguage.phrase(short||name,document.documentElement.lang);
      tag.title=HarbourLanguage.phrase(name,document.documentElement.lang);
      tag.hidden=false;
      const cx=px*cssWidth/W,top=py*scene.clientHeight/H-6,half=tag.offsetWidth/2+3;
      if(cx<half||cx+half>cssWidth||top<tag.offsetHeight||
          used.some(([a,b,y])=>cx+half>a&&cx-half<b&&Math.abs(top-y)<tag.offsetHeight+3)){tag.hidden=true;return}
      used.push([cx-half,cx+half,top]);
      tag.style.left=cx+'px';tag.style.top=top+'px';
    });
  }
  function labelPeaks(){
    const {target,distance,c,s,cp,sp}=view;
    const eye=[target[0]-s*cp*distance,target[1]+sp*distance,target[2]+c*cp*distance];
    const occupied=[];
    if(selected&&!selected.overview){
      const p=selectedAnchor();
      const [x,y]=project(p);
      occupied.push([x/W*cssWidth,y/W*cssWidth-16,selected.name.length*3.5+12]);
    }
    const groupName=selected?.sight?HarbourSights.sites[selected.sight].name:null;
    for(const {name,node,pos,town} of mapLabels){
      node.hidden=true;
      if((!town&&map.zoom<1.25)||selected?.name===name||groupName===name)continue;
      pos[1]=terrainHeight(pos[0],pos[2])+.11;
      const [x,y,d]=project(pos),px=x/W*cssWidth,py=y/W*cssWidth-7;
      const half=name.length*3.4+7;
      if(d<1||d>(town?view.distance+115:108)||px<half+4||px>cssWidth-half-4||py<12||y/H>.96)continue;
      if(py<40&&(px-half<145||px+half>cssWidth-52))continue;
      if(occupied.some(([cx,cy,w])=>Math.abs(cx-px)<w+half&&Math.abs(cy-py)<20))continue;
      const steps=Math.ceil(Math.hypot(eye[0]-pos[0],eye[2]-pos[2])/1.8);
      let clear=true;
      for(let i=1;i<steps&&clear;i++){
        const t=i/steps;
        clear=terrainHeight(pos[0]+t*(eye[0]-pos[0]),pos[2]+t*(eye[2]-pos[2]))<=pos[1]+t*(eye[1]-pos[1])+.04;
      }
      if(!clear)continue;
      node.style.left=100*x/W+'%';node.style.top=100*y/H+'%';node.hidden=false;
      occupied.push([px,py,half]);
    }
  }
  function anchor(node,p,offset=0){
    const [x,y,d]=project(p);
    node.style.left=(100*x/W)+'%';node.style.top='calc('+(100*y/H)+'% + '+offset+'px)';
    node.style.visibility=d>1&&d<=view.distance+115&&x>=0&&x<=W&&y>=0&&y<=H?'':'hidden';
  }
  let sightLayoutKey='';
  function surveyMetres(x,z){return (terrainHeight(x*.022,z*.022)-.12)/.029}
  function setRidge(grid){
    if(grid===ridge.grid)return;
    ridge.grid=grid;terrainHeight.ridge=grid?ridge:null;
    canvas.dataset.terrainStep=grid?'25':'100';
    HarbourStudies.setTrailSurface(grid?surveyMetres:null);
    if(selected&&Number.isFinite(selected.groundMetres))showMarkerHeight?.();
  }
  canvas.dataset.terrainStep='100';
  function draw(){
    const show=HarbourStudies.performanceFrame;
    const locked=show?.place==='peak'&&show.depths&&show.colours&&show.lift===1&&
      map.peakCamera==='lookup'&&map.peakFramed!==false&&!map.onboard&&!map.explorer;
    const shot=locked?[W,H,cssWidth,map.x,map.y,map.angle,map.tilt,map.zoom,show.bearing,...show.origin].join():'';
    if(shot&&bayKey===shot){
      paintBayLights(false,show);
      dirty=false;
      return;
    }
    bayKey=shot;
    watch=scenery.time();view=camera();
    const [cx,,cz]=view.target,pad=500*.022;
    const nearRidge=(map.onboard||map.zoom>=2)&&area.overlaps(cx-pad,cz-pad,cx+pad,cz+pad);
    const next=nearRidge?loadRidge():null;
    if(next!==ridge.grid){setRidge(next);view=camera()}
    const passenger=peakTram?.passenger(watch,W,H);
    if(passenger)view=passenger;
    else if(window.ExplorerAltitude)window.ExplorerAltitude.apply(view,map,selected,terrainHeight);
    scene.style.setProperty('--compass-turn',(-yaw)+'deg');
    vertices=[];
    if(!map.onboard)routes(keys,scene.dataset.flying);
    if(!HarbourStudies.performanceFrame&&typeof HarbourWhatIf!=='undefined')HarbourWhatIf.drawRelief(ribbon,terrainHeight,disk);
    studyTrail=null;
    if(!bayKey)HarbourStudies.drawRelief(ribbon,face,terrainHeight,disk,points=>{studyTrail=points},writeHarbourLamp);
    if(airTaxi)airTaxi.terrain(projectTaxi,taxiAircraft);
    peakTram?.moving(watch,view,W,H);
    roadTraffic();railway();airTraffic();marineTraffic();cableCars();racingHorses();
    const cableVisible=drawNgongPingCable();
    const a=watch*.035;
    const vessels=[[14,4,13,7,1,0,.55],[2,-15,11,5,.7,2,.42]];
    for(const [cx,cz,rx,rz,speed,phase,size] of vessels){
      const t=a*speed+phase,x=cx+rx*Math.cos(t),z=cz+rz*Math.sin(t);
      if(gridAt(x,z).distance < -75)boat(x,z,Math.atan2(rz*Math.cos(t),-rx*Math.sin(t)),size);
    }
    for(let i=0;i<3;i++){
      const u=a*.9+i*.08,L=local(-19+22*Math.cos(u),-26+12*Math.sin(u)+i,Math.atan2(12*Math.cos(u),-22*Math.sin(u)),9+i*.5);
      for(const side of [-1,1])face([L(.4,0,0),L(-.23,0,0),L(-.38,side*1.32,.25+.3*Math.sin(watch*3+i))],'#f8efd6');
    }
    if(!map.onboard&&!map.explorer)drone(pose,watch);
    if(pose.groundParcel>.1&&ports[scene.dataset.flying]){
      const [x,,z]=ports[scene.dataset.flying];block(local(x,z,0),2,0,.84,1,.85,.9,'#b78b52','#f1c583');
    }
    captureWalls=true;
    try { paint(); } finally { captureWalls=false; }
    if(bayKey)paintBayLights(true,show);
    if(typeof HarbourWhatIf!=='undefined')HarbourWhatIf.layoutLabels((east,south)=>{
      const x=east*.022,z=south*.022;
      const [sx,sy,depth]=project([x,terrainHeight(x,z)+.9,z]);
      return {x:sx/W*cssWidth,y:sy/H*scene.clientHeight,depth,limit:map.onboard?70:view.distance+90,width:cssWidth,height:scene.clientHeight};
    });
    if(map.explorer)labelHarbourSkyline();
    if(map.onboard){
      highways.drawCrossing?.(false);
      if(map.explorer&&map.labels&&!atPeakTerrace())labelPeaks();
      const heading=(Math.round(Math.atan2(view.s,view.c)/rad)+360)%360;
      el('pilot-bearing').textContent=['N','NE','E','SE','S','SW','W','NW'][Math.round(heading/45)%8]+' '+String(heading).padStart(3,'0')+'\u00b0';
      dirty=false;return;
    }
    if(selected?.sight){
      const key=[selected.sight,selected.sightStop,document.documentElement.lang,...view.target,view.c,view.s,view.sp,
        view.distance,W,H,cssWidth,scene.clientHeight].join();
      if(sightLayoutKey!==key||sightGuide.needsLayout()){
        sightGuide.layout(cssWidth,scene.clientHeight,(east,south,lift)=>{
          const x=east*.022,z=south*.022,[px,py,d]=project([x,terrainHeight(x,z)+lift*.022,z]);
          return d>.5?[px*cssWidth/W,py*scene.clientHeight/H]:null;
        });
        sightLayoutKey=key;
      }
    }else sightLayoutKey='';
    if(sightGuide.layoutCable)sightGuide.layoutCable(cssWidth,scene.clientHeight,(east,south,lift=12)=>{
      const x=east*.022,z=south*.022,[px,py,d]=project([x,terrainHeight(x,z)+lift*.022,z]);
      return d>.5&&d<=view.distance+115?[px*cssWidth/W,py*scene.clientHeight/H]:null;
    },Boolean(cableVisible));
    if(!map.explorer||map.labels)labelPeaks();
    if(selected?.crossingOverview&&!map.onboard){
      const h=scene.clientHeight;
      const signature=['terrain',...view.target,view.c,view.s,view.sp,view.distance,view.centreY,W,H,cssWidth,h].join();
      highways.drawCrossing(selected.crossingOverview,signature,cssWidth,h,([east,south])=>{
        const x=east*.022,z=south*.022;
        const [sx,sy,depth]=project([x,terrainHeight(x,z)+.14,z]);
        return depth>1?[sx*cssWidth/W,sy*h/H]:null;
      });
    }else highways.drawCrossing?.(false);
    if(selected?.transit||selected?.rail||selected?.highway){
      const cssHeight=scene.clientHeight;
      const signature=['terrain',...view.target,view.c,view.s,view.sp,view.distance,view.centreY,W,H,cssWidth,cssHeight,document.documentElement.lang].join();
      const guide=selected.transit?transit:selected.rail?mtr:highways;
      guide.draw(signature,cssWidth,cssHeight,([east,south,lift=0])=>{
        const x=east*.022,z=south*.022;
        const [sx,sy,depth]=project([x,terrainHeight(x,z)+.15+lift*.022,z]);
        return depth>1?[sx*cssWidth/W,sy*cssHeight/H]:null;
      });
      if(selected.transit)transit.tick(watch);
    }
    for(const [key,node] of Object.entries(pins))anchor(node,ports[key],8);
    campuses.layout((x,y)=>{
      const p=ground(x,y);p[1]=terrainHeight(p[0],p[2])+.5;
      const [sx,sy,depth]=project(p);
      return depth>1&&depth<=view.distance+115?[100*sx/W,100*sy/H]:[-1000,-1000];
    },keys);
    if(selected){
      anchor(el('place-marker'),selectedAnchor());
    }
    anchor(el('pad-queue'),ports.base,31);
    dirty=false;
  }
  function selectedAnchor(){
    const p=ground(selected.x,selected.y);
    p[1]=terrainHeight(p[0],p[2])+.9+(selected.railBuilding?.height||0)*.022;
    return p;
  }
  function tick(ts){
    frame=0;if(!active||!visible||document.hidden){prev=0;return}
    const dt=prev?Math.min(.10,(ts-prev)/1000):0;
    prev=ts;
    const delta=((map.angle-yaw+540)%360)-180;
    if(Math.abs(delta)>.04){yaw+=reduce.matches?delta:delta*(1-Math.exp(-dt*16));dirty=true}
    else yaw=map.angle;
    const animateScenery=!bayKey&&moving();
    if((dirty||animateScenery)&&ts-lastDraw>=(gl?((map.onboard&&dirty)||(peakTram&&ExplorerPeak.riding)?1000/60-1:1000/30):1000/18)){draw();lastDraw=ts}
    if(animateScenery||dirty||Math.abs(delta)>.04)schedule();
    else prev=0;
  }
  function schedule(){if(active&&!frame&&visible&&!document.hidden)frame=requestAnimationFrame(tick)}
  function sync(){prev=0;dirty=true;schedule()}
  let lastCssHeight=0;
  function resize(entries){
    if(!active)return;
    const previousWidth=cssWidth;
    cssWidth=Math.max(1,scene.clientWidth);
    const cssHeight=Math.max(1,scene.clientHeight);
    if(gl){
      [W,H]=FlightView.drawingBufferSize(cssWidth,cssHeight,window.devicePixelRatio||1,
        Math.min(viewport[0],maxBuffer),Math.min(viewport[1],maxBuffer));
    }else{
      W=Math.max(2,Math.round(Math.min(680,cssWidth*1.25)));
      H=Math.max(2,Math.round(cssHeight*W/cssWidth));
    }
    // Activation already paints synchronously. ResizeObserver also reports the
    // initial size before presentation. Keep forced activation and real resizes.
    if(Array.isArray(entries)&&cssWidth===previousWidth&&cssHeight===lastCssHeight&&
        canvas.width===W&&canvas.height===H)return;
    lastCssHeight=cssHeight;
    bayKey='';
    sightLayoutKey='';
    if(canvas.width!==W)canvas.width=W;
    if(canvas.height!==H)canvas.height=H;
    dirty=true;draw();schedule();
  }

  scene.addEventListener('scenerychange',sync);
  document.addEventListener('visibilitychange',sync);
  if('IntersectionObserver' in window)new IntersectionObserver(entries=>{visible=entries.at(-1).isIntersecting;sync()}).observe(scene);
  if('ResizeObserver' in window)new ResizeObserver(resize).observe(scene);else window.addEventListener('resize',resize);
  return {
    invalidate:sync,
    joystick(position,next){
      if(!walls||!map)return next;
      // Use the eye behind the orbit pivot, or the actual street/onboard eye.
      // Evaluate both poses against the current terrain without committing either.
      const saved=map;
      function eye(point){
        map={...saved,x:point.x,y:point.y};
        const v=camera(),reach=v.cp*v.distance;
        return {x:(v.target[0]-v.s*reach)/.022,z:(v.target[2]+v.c*reach)/.022,
          y:(v.target[1]+v.sp*v.distance)/.022+window.ExplorerAltitude.metres};
      }
      try { return walls.constrain(position,next,eye); }
      finally { map=saved; }
    },
    drawNow(){
      if(active&&dirty)draw();
    },
    activate(value){
      active=value;canvas.hidden=!value;
      if(value){resize();sync()}
      else {cancelAnimationFrame(frame);frame=0;prev=0;setRidge(null)}
    },
    set(nextMap,nextPose,follow,activeKeys,place){
      bayKey='';
      map={...nextMap};pose=nextPose;track=follow;keys=activeKeys;selected=place;dirty=true;schedule();
    },
    focus(){
      // Keep a Look up zoom centred on the followed fleet. Moving the anchor to the
      // lamp centroid would step the bay out from under the picture.
      if(map.peakCamera==='lookup'&&map.peakFramed!==false)
        return {x:map.x,y:map.y,zoom:map.zoom*(1+(pose.zoom-1)*track*.65)};
      const {target}=camera();
      return {x:50+target[0]/scaleX,y:50+target[2]/scaleZ,zoom:map.zoom*(1+(pose.zoom-1)*track*.65)};
    },
    markerMetres(place){
      const [x,,z]=ground(place.x,place.y);
      return ridge.grid&&area.contains(x,z)?10*Math.round(surveyMetres(x/.022,z/.022)/10):place.groundMetres;
    },
    pan(dx,dy){
      // Input may arrive several times before WebGL paints the next frame.
      const current=camera(true);
      // In a level spectator view, vertical dragging moves across the water.
      const slope=HarbourStudies.performanceFrame?Math.max(.28,current.sp):current.sp;
      const k=current.distance/current.f,across=-dx*W/100*k,near=-dy*H/100*k/slope;
      const dz=across*current.s+near*current.c,wx=across*current.c-near*current.s;
      const y=dz/scaleZ;
      const margin=14/map.zoom;
      const {west,east,north,south}=map.regionalLimits||FlightView.navigationBounds(map.x,map.zoom,HarbourOutdoors.extensionFrame);
      return {x:clamp(50+(current.target[0]+wx)/scaleX,west+margin,east-margin),
        y:clamp(50+current.target[2]/scaleZ+y,north+margin,south-margin)};
    }
  };
};
