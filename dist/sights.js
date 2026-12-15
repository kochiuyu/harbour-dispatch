/* Public landmark viewpoints in the game's east/south metre grid. */
const HarbourSights=(()=>{
  const sites=typeof module==='undefined'?HarbourSightData:require('./sights-data.js');
  const info={
    'sha-tin-racecourse':[3.5,3.75,310,'The turf course and all-weather track wrap around Penfold Park. The two grandstands face the home straight. Horses run simulated laps on the turf.'],
    'happy-valley-racecourse':[6,6,252,'The turf course winds around the infield pitches. The stands and parade ring sit along Wong Nai Chung Road. Horses run simulated laps on the turf.'],
    hku:[8,9,195,'Explore the Main Building and its clock tower, then follow the campus paths to Sun Yat-sen Place, the Lily Pond and Centennial Garden.'],
    hkust:[6,6,110,'The Red Bird stands at the entrance piazza. Follow the academic buildings downhill towards the athletics track on Port Shelter.'],
    disneyland:[7,7,96,'Follow Main Street to the castle, then find the white ribs of Hyperspace Mountain and the towers of Mystic Manor.'],
    'ocean-park':[3,3.25,275,'Compare the cable car and Ocean Express stations between the Waterfront and the Summit. Park models and locations are approximate.'],
    'ngong-ping':[8,8,20,'The seated Tian Tan Buddha looks across the stairway and piazza towards Po Lin Monastery. Surveyed village roofs and mapped paths surround the piazza. The mapped Ngong Ping Cable Car runs from this plateau to Tung Chung. Cabins are not simulated on this line.'],
    'the-peak':[8,10,170,'The curved roof of the Peak Tower marks the upper tram terminus. Peak Galleria and the Lions Viewpoint stand nearby. Surveyed roofs and mapped paths cover the hillside around the terminus.'],
    'chi-lin':[8,10,15,'Look for the golden pavilion in Nan Lian Garden, then cross towards the timber halls and courtyards of Chi Lin Nunnery.']
  };
  const stopNotes={
    "sha-tin-racecourse-grandstand-one": "Grandstand I overlooks the turf straight. The covered parade ring sits immediately behind it.",
    "sha-tin-racecourse-grandstand-two": "Look along the stepped seating towards Grandstand I to see how the two stands line the home straight.",
    "sha-tin-racecourse-parade-ring": "The parade ring has a retractable roof. The model shows the roof open so you can see the grass and walking ring below.",
    "sha-tin-racecourse-penfold-park": "The race tracks enclose Penfold Park. Follow the paths between the ponds inside the course.",
    "sha-tin-racecourse-home-straight": "The horses pass both grandstands on this stretch of the turf course. The inner white rail marks the edge of the grass track.",
    "sha-tin-racecourse-all-weather": "The tan all-weather track runs inside the turf course, around Penfold Park.",
    "happy-valley-racecourse-stand": "The Happy Valley Stand curves beside Wong Nai Chung Road. The Hong Kong Racing Museum is in this stand.",
    "happy-valley-racecourse-parade-ring": "Look for the small green parade ring beside the grandstands, just outside the turf course.",
    "happy-valley-racecourse-infield": "The Hong Kong Football Club pitch sits inside the racecourse, beside the club’s hockey pitch.",
    "happy-valley-racecourse-grandstand": "The grandstand seating follows the bend. Across the rails you can see the playing fields in the infield.",
    "happy-valley-racecourse-home-straight": "The short turf straight runs past the stands on the western side of the course.",
    "hku-main-building": "Look for the clock above the north entrance. The red-brick wings enclose four open courtyards.",
    "hku-hung-hing-ying": "The red-brick building opposite the Main Building has a central dome, a roof lantern and two short wings.",
    "hku-sun-yat-sen-place": "The plaza sits beside the Main Library. Follow the Sun Yat-sen Steps uphill towards the Lily Pond.",
    "hku-lily-pond": "The Lily Pond sits near the Sun Yat-sen statue, uphill from the plaza.",
    "hku-centennial-garden": "The garden occupies the western side of the campus, among the Centennial Campus buildings.",
    "hku-fung-ping-shan": "The Fung Ping Shan Building on Bonham Road houses the historic wing of the University Museum and Art Gallery."
};
  const places={},labels=[],bounds={};
  const centres=new Set(),allMasks=[];
  const scaleFor={grandstand:[11,17],'paddock-roof':[18,10],
    'hku-main':[24,13],'hku-dome':[40,7],sundial:[70,4],castle:[40,21],mountain:[16,13],manor:[20,12],aquarium:[16,9],
    theatre:[16,6],buddha:[40,16],temple:[28,9],peak:[28,24],pavilion:[56,6]};
  const inRing=(x,z,r)=>{
    let inside=false;
    for(let i=1;i<r.length;i++){const [a,b]=r[i-1],[c,d]=r[i];if((b>z)!==(d>z)&&x<a+(z-b)*(c-a)/(d-b))inside=!inside}
    return inside;
  };
  for(const [id,site] of Object.entries(sites)){
    const [zoom,detailZoom,bearing,detail]=info[id],xs=site.stops.map(s=>s.point[0]),zs=site.stops.map(s=>s.point[1]);
    const [west,north,east,south]=site.course?.extent||[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)];
    const x=(west+east)/2,z=(north+south)/2;
    const place=(point,rest)=>({sight:id,x:50+point[0]/87,y:50+point[1]/58,point,bearing,tilt:52,lookHeight:10,detail,...rest});
    places[id]=place([x,z],{name:site.name,zoom,detailZoom});labels.push({id,name:site.name,point:[x,z]});
    for(const stop of site.stops){
      const [close,h]=scaleFor[stop.model]||[16,8];
      places[id+'-'+stop.id]=place(stop.point,{name:stop.name,sightStop:stop.id,detail:stop.note||stopNotes[id+'-'+stop.id]||detail,zoom:stop.note?(stop.model==='tower'?11:16):id==='hkust'?(stop.id==='library'?15:10):8,detailZoom:stop.field?22:close,lookHeight:stop.field?stop.eye:id==='hkust'&&stop.id==='library'?24:h,bearing:id==='hkust'&&stop.id==='library'?-65:stop.model==='castle'?8:bearing});
    }
    const ext=site.tiles.map(t=>t.bounds);
    const left=Math.min(...ext.map(b=>b[0]),west,...xs)-130,top=Math.min(...ext.map(b=>b[1]),north,...zs)-130;
    const right=Math.max(...ext.map(b=>b[2]),east,...xs)+130,bottom=Math.max(...ext.map(b=>b[3]),south,...zs)+130;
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
  const courses={};
  for(const [id,site] of Object.entries(sites))if(site.course){
    const points=site.course.loop,distances=[0];
    for(let i=1;i<points.length;i++)distances.push(distances[i-1]+Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]));
    courses[id]={points,distances,length:distances.at(-1)};
  }
  // Three small groups make the simulated laps visible from around the course.
  function horses(id,time,draw){
    const {points,distances,length}=courses[id];
    for(let n=0;n<9;n++){
      const lane=n%3,d=((time*15.5+Math.floor(n/3)*length/3-lane*4.2)%length+length)%length;
      let i=1;while(i<distances.length-1&&distances[i]<d)i++;
      const a=points[i-1],b=points[i],len=distances[i]-distances[i-1],u=(d-distances[i-1])/len;
      const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len;
      draw(n,a[0]+u*(b[0]-a[0])+dz*lane*1.5,a[1]+u*(b[1]-a[1])-dx*lane*1.5,Math.atan2(dz,dx));
    }
  }
  return {sites,places,labels,bounds,replacesBuilding,cables,cabins,courses,horses};
})();
if(typeof module!=='undefined')module.exports=HarbourSights;
