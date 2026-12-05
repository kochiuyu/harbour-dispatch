/* Public landmark viewpoints in the game's east/south metre grid. */
const HarbourSights=(()=>{
  const sites=typeof module==='undefined'?HarbourSightData:require('./sights-data.js');
  const info={
    hkust:[6,6,110,'The Red Bird stands at the entrance piazza. Follow the academic buildings downhill towards the athletics track on Port Shelter.'],
    disneyland:[7,7,96,'Follow Main Street to the castle, then find the white ribs of Hyperspace Mountain and the towers of Mystic Manor.'],
    'ocean-park':[3,3.25,275,'Trace the cable cars from the Grand Aquarium at the Waterfront to the Ocean Theatre at the Summit.'],
    'ngong-ping':[8,8,20,'The seated Tian Tan Buddha looks across the stairway and piazza towards Po Lin Monastery.'],
    'the-peak':[8,10,170,'The curved roof of the Peak Tower marks the upper tram terminus. Peak Galleria and the Lions Viewpoint stand nearby.'],
    'chi-lin':[8,10,15,'Look for the golden pavilion in Nan Lian Garden, then cross towards the timber halls and courtyards of Chi Lin Nunnery.']
  };
  const places={},labels=[],bounds={};
  const centres=new Set(),allMasks=[];
  const scaleFor={sundial:[70,4],castle:[40,21],mountain:[16,13],manor:[20,12],aquarium:[16,9],
    theatre:[16,6],buddha:[40,16],temple:[28,9],peak:[28,24],pavilion:[56,6]};
  const inRing=(x,z,r)=>{
    let inside=false;
    for(let i=1;i<r.length;i++){const [a,b]=r[i-1],[c,d]=r[i];if((b>z)!==(d>z)&&x<a+(z-b)*(c-a)/(d-b))inside=!inside}
    return inside;
  };
  for(const [id,site] of Object.entries(sites)){
    const [zoom,detailZoom,bearing,detail]=info[id],xs=site.stops.map(s=>s.point[0]),zs=site.stops.map(s=>s.point[1]);
    const x=(Math.min(...xs)+Math.max(...xs))/2,z=(Math.min(...zs)+Math.max(...zs))/2;
    const place=(point,rest)=>({sight:id,x:50+point[0]/87,y:50+point[1]/58,point,bearing,tilt:52,lookHeight:10,detail,...rest});
    places[id]=place([x,z],{name:site.name,zoom,detailZoom});labels.push({id,name:site.name,point:[x,z]});
    for(const stop of site.stops){
      const [close,h]=scaleFor[stop.model]||[16,8];
      places[id+'-'+stop.id]=place(stop.point,{name:stop.name,sightStop:stop.id,zoom:8,detailZoom:close,lookHeight:h,bearing:stop.model==='castle'?8:bearing});
    }
    const ext=site.tiles.map(t=>t.bounds);
    const left=Math.min(...ext.map(b=>b[0]),...xs)-130,top=Math.min(...ext.map(b=>b[1]),...zs)-130;
    const right=Math.max(...ext.map(b=>b[2]),...xs)+130,bottom=Math.max(...ext.map(b=>b[3]),...zs)+130;
    bounds[id]={left,top,right,bottom};
    for(const [cx,cz] of site.centres)centres.add(cx+','+cz);
    for(const r of site.masks)allMasks.push({r,left:Math.min(...r.map(p=>p[0])),right:Math.max(...r.map(p=>p[0])),top:Math.min(...r.map(p=>p[1])),bottom:Math.max(...r.map(p=>p[1]))});
  }
  const areas=Object.values(bounds);
  // Survey packet centres use Python's round-to-even. Restore half-metre ties
  // after conversion back from WebGL units so adjacent surveys match exactly.
  function surveyRound(value){
    const nearHalf=Math.round(value-.5)+.5;
    return Math.abs(value-nearHalf)<1e-8?2*Math.round(nearHalf/2):Math.round(value);
  }
  function replacesBuilding(x,z){
    if(!areas.some(b=>x>=b.left&&x<=b.right&&z>=b.top&&z<=b.bottom))return false;
    if(centres.has(surveyRound(x)+','+surveyRound(z)))return true;
    return allMasks.some(m=>x>=m.left&&x<=m.right&&z>=m.top&&z<=m.bottom&&inRing(x,z,m.r));
  }
  // The surveyed cable ways are complete loops. Cabins keep their spacing through both stations.
  const cables=sites['ocean-park'].cables.map((points,line)=>{
    const distances=[0];for(let i=1;i<points.length;i++)distances.push(distances[i-1]+Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]));
    return {points,distances,length:distances.at(-1),line};
  });
  function cabins(time,draw){
    for(const cable of cables){
      const {points,distances,length,line}=cable,count=18;
      for(let n=0;n<count;n++){
        const d=((time*3.3+(n+.39*line)*length/count)%length+length)%length;
        let i=1;while(i<distances.length-1&&distances[i]<d)i++;
        const a=points[i-1],b=points[i],t=(d-distances[i-1])/(distances[i]-distances[i-1]);
        draw(line,n,i,t,a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t);
      }
    }
  }
  return {sites,places,labels,bounds,replacesBuilding,cables,cabins};
})();
if(typeof module!=='undefined')module.exports=HarbourSights;
