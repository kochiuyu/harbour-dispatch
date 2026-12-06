/* Continuous road surfaces on the two triangles of each terrain grid cell. */
const HarbourRoadMesh = (() => {
  'use strict';
  function clipRoad(poly,side){
    const out=[];
    for(let i=0;i<poly.length;i++){
      const a=poly[(i+poly.length-1)%poly.length],b=poly[i],da=side(a),db=side(b);
      if((da<0)!==(db<0)){
        const t=da/(da-db);
        out.push(a.map((v,k)=>v+(b[k]-v)*t));
      }
      if(db>=0)out.push(b);
    }
    return out;
  }
  function roadPatch(vertices,data,terrainHeight,quad,width,lift,material,color){
    const cell=data.step;
    const xs=quad.map(p=>(p[0]-data.x0)/cell),zs=quad.map(p=>(p[1]-data.z0)/cell);
    for(let j=Math.max(0,Math.floor(Math.min(...zs)));j<=Math.min(data.rows-2,Math.floor(Math.max(...zs)));j++){
      const z=data.z0+j*cell;
      const row=clipRoad(clipRoad(quad,p=>p[1]-z),p=>z+cell-p[1]);
      if(row.length<3)continue;
      for(let i=Math.max(0,Math.floor(Math.min(...xs)));i<=Math.min(data.cols-2,Math.floor(Math.max(...xs)));i++){
        const x=data.x0+i*cell;
        const box=clipRoad(clipRoad(row,p=>p[0]-x),p=>x+cell-p[0]);
        if(box.length<3)continue;
        const ridge=terrainHeight.ridge;
        let out=vertices;
        if(ridge&&data!==ridge.grid&&ridge.area.cell(i,j)){
          if(ridge.capture){
            ridge.capture.push([box,width,lift,material,color]);
            out=ridge.coarseDecks;
          }else if(ridge.grid){
            roadPatch(vertices,ridge.grid,terrainHeight,box,width,lift,material,color);
            continue;
          }
        }
        const diagonal=p=>x+z+cell-p[0]-p[1];
        for(const sign of [-1,1]){
          const poly=clipRoad(box,p=>sign*diagonal(p));
          for(let k=1;k<poly.length-1;k++)for(const [wx,wz,side,along,rise=0] of [poly[0],poly[k],poly[k+1]]){
            out.push(wx,terrainHeight(wx,wz)+lift+rise,wz,
              color?color[0]:side,color?color[1]:along,color?color[2]:width,material);
          }
        }
      }
    }
  }
  function appendDeck(vertices,data,terrainHeight,points,width,lift,material=3,color,profile=false){
    const normals=[];
    for(let i=1;i<points.length;i++){
      const dx=points[i][0]-points[i-1][0],dz=points[i][1]-points[i-1][1],length=Math.hypot(dx,dz);
      normals.push([-dz/length,dx/length,length]);
    }
    let previous,along=0;
    for(let i=0;i<points.length;i++){
      const before=normals[Math.max(0,i-1)],after=normals[Math.min(i,normals.length-1)];
      // Adjacent segments share a cross section, including through bends.
      const divisor=Math.max(.5,1+before[0]*after[0]+before[1]*after[1]);
      const dx=(before[0]+after[0])/divisor*width/2,dz=(before[1]+after[1])/divisor*width/2;
      if(i)along+=before[2];
      const section=[-1,1].map(side=>[(points[i][0]+side*dx)*.022,(points[i][1]+side*dz)*.022,side,along]);
      if(profile)for(const vertex of section)vertex.push((points[i][2]||0)*.022);
      if(previous)roadPatch(vertices,data,terrainHeight,[previous[0],section[0],section[1],previous[1]],width,lift,material,color);
      previous=section;
    }
  }
  function appendSurface(vertices,data,terrainHeight,points,color,lift,material=0){
    const patch=points.map(([x,z])=>[x*.022,z*.022,0,0]);
    roadPatch(vertices,data,terrainHeight,patch,0,lift,material,color);
  }
  return {appendDeck,appendSurface,roadPatch};
})();
if(typeof module!=='undefined')module.exports=HarbourRoadMesh;
