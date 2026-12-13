/* Urban park facilities use the same metre-grid shapes in the chart and terrain. */
const HarbourUrbanParks=(()=>{
  'use strict';
  const data=typeof module==='undefined'?HarbourUrbanParkData:require('./urban-park-data.js');
  const recreation=typeof module==='undefined'?HarbourRecreation:require('./recreation-sites.js');
  const crossing=typeof module==='undefined'?HarbourWesternCrossing:require('./western-harbour-crossing.js');
  const tunnels=typeof module==='undefined'?HarbourTunnelGuide:require('./tunnel-guide.js');
  const scenery={...data,...recreation.data,...crossing.scenery,...tunnels.scenery};
  const parks={
    victoria:{name:'Victoria Park',overview:'outdoor-victoria-park',point:[-1617,16921],bearing:332,
      note:'Six hard-surface football pitches run diagonally past the Central Lawn. The tennis courts and model boat pool lie to the north and west.',
      stops:[
        ['lawn','Central Lawn and bandstand',[-1692,16975]],
        ['tennis','Victoria Park Centre Court',[-1527,16869]],
        ['football','Victoria Park football pitches',[-1594,17053]],
        ['statue','Queen Victoria Statue',[-1556,17064]],
        ['boat-pool','Model Boat Pool',[-1784,16931]]
      ]},
    kowloon:{name:'Kowloon Park',overview:'outdoor-kowloon-park',point:[-3517,14956],bearing:340,
      note:'Follow Bird Lake past its islands, walk beside the Chinese Garden ponds, or visit the outdoor swimming pools.',
      stops:[
        ['bird-lake','Bird Lake',[-3598,14980]],
        ['aviary','Kowloon Park Aviary',[-3566,14918]],
        ['garden','Kowloon Park Chinese Garden',[-3469,14899]],
        ['pools','Kowloon Park outdoor pools',[-3471,14849]],
        ['sculpture','Sculpture Walk',[-3423,15061]]
      ]},
    'jordan-valley':{name:'Jordan Valley Park',overview:'outdoor-jordan-valley-park',point:[1680,11708],bearing:335,
      visitor:'jvp/layout_map.html',note:'The outdoor model-car circuit lies east of the upper Central Lawn. Jogging paths loop around the lawns on two levels.',
      stops:[['circuit','Model-car racing circuit A',[1769,11686],27],['lawns','Jordan Valley central lawns',[1653,11725],10]]},
    'walled-city':{name:'Kowloon Walled City Park',overview:'outdoor-kowloon-walled-city-park',point:[-1460,11414],bearing:344,
      visitor:'kwcp/layout.html',note:'Three halls and four wings surround the Yamen courtyards. The old South Gate foundations lie southeast of the Yamen. The Chess Garden is to the north.',
      stops:[['yamen','Former Yamen',[-1444,11400],28],['south-gate','Old South Gate foundations',[-1407,11448],28],
        ['chess','Chess Garden',[-1436,11348],32]]},
    'kowloon-tsai':{name:'Kowloon Tsai Park',overview:'outdoor-kowloon-tsai-park',point:[-2098,11412],bearing:335,
      visitor:'ktsp/map.html',note:'An eight-lane running track wraps around the stadium pitch. Farther north are the Bauhinia Garden, swimming complex and hard-surface football pitches.',
      stops:[['stadium','Kowloon Tsai Sports Ground',[-2097,11584],12],['pitches','Kowloon Tsai football pitches',[-2177,11340],15],
        ['pools','Kowloon Tsai swimming complex',[-2061,11299],18]]},
    'lai-chi-kok':{name:'Lai Chi Kok Park',overview:'outdoor-lai-chi-kok-park',point:[-6797,11033],bearing:334,
      overviewZoom:5,overviewDetailZoom:4,visitor:'lckp/layout.html',
      note:'Cross the zigzag bridge at Moon Pond in Lingnan Garden. The Stone Boat sits on the south bank. The skatepark and tennis courts lie to the northwest.',
      stops:[['pond','Lingnan Garden and Moon Pond',[-6698,11163],25],['skate','Lai Chi Kok skatepark',[-6979,11064],25],
        ['tennis','Lai Chi Kok tennis courts',[-7027,10948],17]]},
    'fa-hui':{name:'Fa Hui Park',overview:'outdoor-fa-hui-park',point:[-3098,11885],bearing:337,
      visitor:'https://fpf.ccidahk.gov.hk/en/location/detail.php?id=87',
      note:'Look for three netball courts in the northern playing area and four in the southern one. The community garden runs alongside the railway.',
      stops:[['netball','Fa Hui netball and football courts',[-3077,11851],17],['garden','Fa Hui Park Community Garden',[-3057,11896],23],
        ['ball-courts','Fa Hui basketball and volleyball courts',[-3124,11946],23]]},
    'hong-kong':{name:'Hong Kong Park',overview:'outdoor-hong-kong-park',point:[-4428,17472],bearing:15,
      note:'The lakes wind between the conservatory and Flagstaff House. Paths climb west through the gardens.',
      stops:[['lake','Hong Kong Park lakes',[-4398,17436]],['tai-chi','Tai Chi Garden',[-4478,17556]]]},
    'tuen-mun':{name:'Tuen Mun Park',overview:'outdoor-tuen-mun-park',point:[-23771,4817],bearing:18,
      note:'Follow the tree-lined paths between the ponds and the Reptile House in the southern part of the park.',
      stops:[['pond','Tuen Mun Park ponds',[-23740,4735]],['reptile','Reptile House',[-23772,4931]]]}
  };
  const landmarkNotes={
    'park-victoria-statue':'Queen Victoria sits on a stone plinth on the avenue between the two banks of football pitches.',
    'park-kowloon-aviary':'Seven planted enclosures surround the central viewing area. Bird Lake lies to the south.',
    'park-kowloon-garden':'A tiled pergola overlooks the upper pond. A short cascade links it to the lower pond.'
  };
  function stopId(key,id){return 'park-'+key+'-'+id}
  const places=[];
  for(const [key,park] of Object.entries(parks)){
    for(const [id,name,point,detailZoom] of park.stops){
      // The excavation and four chessboards occupy only a few metres on the chart.
      const placeId=stopId(key,id);
      const chartZoom=landmarkNotes[placeId]?40:detailZoom>=27?Math.min(40,detailZoom+6):16;
      places.push({id:placeId,name,point,park:key,zoom:chartZoom,
        detailZoom:detailZoom??({statue:70,aviary:40,garden:56,'bird-lake':26,'boat-pool':22,tennis:22}[id]||16),
        bearing:id==='statue'?316:park.bearing,tilt:id==='statue'?62:31,detail:landmarkNotes[placeId]||park.note});
    }
  }
  // Paint broad areas first. Holes in islands and courtyards are transparent.
  const styles={...recreation.styles,
    boundary:['#a6b68e',.083,54],wood:['#70916d',.086,54],garden:['#a1b588',.088,0],
    lawn:['#98b772',.091,60],flowers:['#b3ab80',.092,0],plaza:['#cdbfa7',.093,0],aviary:['#96aa85',.095,0],
    water:['#639e9e',.098,0],'bird-lake':['#559295',.098,0],'boat-pond':['#77b6b9',.098,0],
    'upper-pond':['#649e99',.122,0],'lower-pond':['#568e91',.098,0],
    pool:['#70c7cc',.099,0],playground:['#d19b76',.100,0],fitness_station:['#c1a37f',.100,0],
    track:['#b97b61',.101,0],court:['#a5ae8d',.102,0],bowls:['#7ba573',.102,0],
    roller_skating:['#ab9e87',.102,0],soccer:['#6d9191',.102,0],basketball:['#b98469',.102,0],
    tennis:['#609288',.103,0],handball:['#b0957b',.103,0],volleyball:['#b0957b',.103,0],
    swimming:['#69bfc6',.103,0],stands:['#afaa9e',.104,0],bandstand:['#c7b69e',.105,0],
    'aviary-pavilion':['#aba991',.108,0],
    'rc-apron':['#829b73',.104,0],athletics:['#af6350',.104,0],tartan:['#b46e58',.104,0],
    'turf-soccer':['#62915c',.105,0],'hard-soccer':['#829ea0',.105,0],
    'north-ball-courts':['#ae7c6c',.104,0],'south-ball-courts':['#688f78',.104,0],
    'community-garden':['#bba88a',.105,0],skatepark:['#b9ab96',.105,0],
    'lingnan-pavilion':['#5a6660',.108,0],'stone-boat':['#baae97',.108,0],
    'south-gate':['#ac9a81',.105,0],'chess-garden':['#c2ad92',.106,0],
    'yamen-wing':['#657373',.108,0],'yamen-hall':['#4e5d60',.108,0],
    'rc-hall':['#b9c4bf',.108,0],'rc-stand':['#b6c2c0',.108,0]
  };
  const lineStyles={...recreation.lineStyles,path:['#dfcfad',2.5,.125],jogging:['#b67966',3.2,.136],steps:['#c2b49c',2,.13],hedge:['#5e8054',1.35,.13],
    footbridge:['#e6d9ba',2.4,.144],
    jog:['#d1ac84',2.1,.137],'rc-lane':['#626569',4.1,.143],'rc-kerb':['#eee9d7',.52,.152],
    'rc-stripe':['#bf5b47',.56,.159],'lane-paint':['#f2decc',.16,.146],paint:['#f4edd8',.34,.12]};
  const canopy={fig:['#547a59','#638065','#71885c'],palm:['#71854f','#82945a','#788e5b'],
    conifer:['#456c59','#567966','#58755a'],broadleaf:['#62805b','#809158','#6d8d64']};
  function crowns([x,z,species]){
    const k=Math.abs(Math.imul(x,73)^Math.imul(z,193));
    const scale=.8+(k%33)*.012;
    return {x,z,species,k,r:({fig:4.8,palm:2.1,conifer:2.8,broadleaf:3.5}[species])*scale,
      h:({fig:10.4,palm:8.8,conifer:11.1,broadleaf:8.6}[species])*scale,colour:canopy[species][k%3]};
  }
  // Interpolate across a mapped quadrilateral, with u along its longer side.
  function quadPoint(ring){
    let [a,b,c,d]=ring;
    if(Math.hypot(c[0]-b[0],c[1]-b[1])>Math.hypot(b[0]-a[0],b[1]-a[1]))[a,b,c,d]=[b,c,d,a];
    return (u,v,h=0)=>[(1-v)*((1-u)*a[0]+u*b[0])+v*((1-u)*d[0]+u*c[0]),h,
      (1-v)*((1-u)*a[1]+u*b[1])+v*((1-u)*d[1]+u*c[1])];
  }
  function gardenPavilion(kind,ring,emit){
    const pts=ring.slice(0,-1),n=pts.length;
    const cx=pts.reduce((s,p)=>s+p[0],0)/n,cz=pts.reduce((s,p)=>s+p[1],0)/n;
    const boat=kind==='stone-boat',base=boat ? .85 : 0;
    const at=(i,s,h)=>[cx+(pts[i][0]-cx)*s,h,cz+(pts[i][1]-cz)*s];
    for(let i=0;i<n;i++){
      const j=(i+1)%n;
      if(boat){
        emit([at(i,.83,0),at(j,.83,0),at(j,1,base),at(i,1,base)],'#b0ac9b');
        emit([at(i,1,base),at(j,1,base),[cx,base,cz]],'#ded3b8');
      }
      const [x,,z]=at(i,.68,0),eave=base+2.6;
      for(const [dx,dz] of [[.16,0],[0,.16]])
        emit([[x-dx,base,z-dz],[x+dx,base,z+dz],[x+dx,eave,z+dz],[x-dx,eave,z-dz]],'#82715f');
      const edge=boat ? .79 : 1;
      emit([at(i,edge,eave+.23),at(j,edge,eave+.23),at(j,edge*.58,eave+.49),at(i,edge*.58,eave+.49)],i%2?'#61695e':'#748071');
      emit([at(i,edge*.58,eave+.49),at(j,edge*.58,eave+.49),[cx,eave+1.45,cz]],i%2?'#4c5d56':'#657466');
    }
  }
  function skateObstacles(emit){
    // Ramps follow the long axis of the mapped concrete enclosure. Heights are illustrative.
    const p=(u,v,h)=>[-6979+.40*u+.9165*v,h,11064+.9165*u-.40*v];
    function bank(from,to,left,right,profile){
      for(let i=1;i<profile.length;i++){
        const [s,h]=profile[i-1],[t,H]=profile[i];
        const a=from+(to-from)*s,b=from+(to-from)*t;
        emit([p(a,left,h),p(b,left,H),p(b,right,H),p(a,right,h)],i%2?'#cdbba1':'#ac9984');
        for(const v of [left,right])emit([p(a,v,0),p(b,v,0),p(b,v,H),p(a,v,h)],'#948c7e');
      }
    }
    bank(-20,-6,-7,-1,[[0,1.6],[.15,1.6],[.55,.05],[1,.05]]);
    bank(-17,-7,2,8,[[0,.1],[.45,1.1],[.65,1.1],[1,.1]]);
    bank(2,11,-5,1,[[0,.08],[.28,.85],[.7,.85],[1,.08]]);
    bank(15,22,-5,6,[[0,.06],[.3,.12],[.65,.65],[.88,1.6],[1,1.6]]);
    bank(-1,10,5,5.7,[[0,.38],[1,.38]]);
  }
  function faHuiCourts(kind,ring,emit){
    // Orient the metre grid using the north and south end lines. North is up
    // in Netball Hong Kong's Fa Hui Park court plan (handbook, page 18).
    const corners=ring.slice(0,-1).sort((a,b)=>a[1]-b[1]);
    if(corners.length!==4)return;
    const [nw,ne]=corners.slice(0,2).sort((a,b)=>a[0]-b[0]);
    const [sw,se]=corners.slice(2).sort((a,b)=>a[0]-b[0]);
    const width=Math.hypot(ne[0]-nw[0],ne[1]-nw[1]),length=Math.hypot(sw[0]-nw[0],sw[1]-nw[1]);
    const point=(x,z,h)=>{
      const u=x/width,v=z/length;
      return [(1-v)*((1-u)*nw[0]+u*ne[0])+v*((1-u)*sw[0]+u*se[0]),h,
        (1-v)*((1-u)*nw[1]+u*ne[1])+v*((1-u)*sw[1]+u*se[1])];
    };
    function court(cx,cz,transverse,blue){
      const l=15.25,w=7.625;
      const P=(a,b,h)=>transverse?point(cx+a,cz+b,h):point(cx+b,cz+a,h);
      if(blue)emit([P(-l-.6,-w-.5,.12),P(l+.6,-w-.5,.12),P(l+.6,w+.5,.12),P(-l-.6,w+.5,.12)],'#668c9e');
      function stripe(a,b,c,d){
        const len=Math.hypot(c-a,d-b),x=-(d-b)*.115/len,y=(c-a)*.115/len;
        emit([P(a+x,b+y,.3),P(c+x,d+y,.3),P(c-x,d-y,.3),P(a-x,b-y,.3)],blue?'#e5ddc7':'#e2c88b');
      }
      for(const a of [-l,-l/3,l/3,l])stripe(a,-w,a,w);
      for(const b of [-w,w])stripe(-l,b,l,b);
      function arc(origin,r,start,sweep){
        for(let i=0;i<20;i++){
          const s=start+sweep*i/20,t=start+sweep*(i+1)/20;
          stripe(origin+r*Math.cos(s),r*Math.sin(s),origin+r*Math.cos(t),r*Math.sin(t));
        }
      }
      arc(-l,4.9,-Math.PI/2,Math.PI);arc(l,4.9,Math.PI/2,Math.PI);arc(0,.45,0,Math.PI*2);
    }
    if(kind==='north-ball-courts'){
      for(const x of [.27,.73])court(width*x,length*.30,false,true);
      court(width*.5,length*.78,true,true);
    }else{
      for(const x of [.27,.73])for(const z of [.25,.75])court(width*x,length*z,false,false);
    }
  }
  function communityBeds(ring,emit){
    const at=quadPoint(ring);
    // LCSD lists 50 planting plots. Individual beds and crops are illustrative.
    for(let i=0;i<25;i++)for(let j=0;j<2;j++){
      const u=.035+i*.0375,v=.12+j*.45,U=u+.027,V=v+.29;
      emit([at(u,v,.13),at(U,v,.13),at(U,V,.13),at(u,V,.13)],'#806c4f');
      for(let k=0;k<2;k++){
        const z=v+.04+k*.12;
        emit([at(u+.003,z,.27),at(U-.003,z,.27),at(U-.003,z+.068,.27),at(u+.003,z+.068,.27)],
          (i+j+k)%3?'#728657':'#9a9f64');
      }
    }
  }
  function parkStructure(kind,ring,emit){
    if(recreation.fields.has(kind))return recreation.fieldSurface(kind,ring,emit);
    if(kind==='lingnan-pavilion'||kind==='stone-boat')return gardenPavilion(kind,ring,emit);
    if(kind==='skatepark')return skateObstacles(emit);
    if(kind==='community-garden')return communityBeds(ring,emit);
    if(kind==='north-ball-courts'||kind==='south-ball-courts')return faHuiCourts(kind,ring,emit);
    if(!['yamen-hall','yamen-wing','rc-stand','rc-hall','chess-garden','south-gate'].includes(kind))return;
    // The indoor model-car hall has an extra surveyed point along its long eave.
    let corners=ring.slice(0,-1);
    if(corners.length>4)corners=corners.filter((p,i)=>{
      const a=ring[(i+ring.length-2)%(ring.length-1)],b=ring[(i+1)%(ring.length-1)];
      const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
      return len && Math.abs((p[0]-a[0])*dz-(p[1]-a[1])*dx)/len>.8;
    });
    if(corners.length!==4)return;
    const at=quadPoint(corners);
    const tile=(u,v,U,V,h,ink)=>emit([at(u,v,h),at(U,v,h),at(U,V,h),at(u,V,h)],ink);
    const wall=(u,v,U,V,h,H,ink)=>emit([at(u,v,h),at(U,V,h),at(U,V,H),at(u,v,H)],ink);
    if(kind==='chess-garden'){
      for(const u of [.09,.53])for(const v of [.06,.53]){
        const U=u+.36,V=v+.40;
        tile(u,v,U,V,.08,'#dbcfb7');
        // Nine files and ten ranks. The inner files stop on either side of the river.
        for(let i=0;i<10;i++)tile(u+i*.0394,v,u+i*.0394+.004,V,.10,'#6b6354');
        for(let i=0;i<9;i++){
          const row=v+i*.0494;
          if(i===0||i===8)tile(u,row,U,row+.005,.10,'#6b6354');
          else{tile(u,row,u+.158,row+.005,.10,'#6b6354');tile(u+.197,row,U,row+.005,.10,'#6b6354')}
        }
      }
      return;
    }
    if(kind==='south-gate'){
      // Low stone courses and a flagstone walk inside the mapped excavation.
      tile(.31,.12,.67,.92,.15,'#bcb2a3');
      for(let i=0;i<7;i++){
        tile(.05,.08+i*.12,.28,.186+i*.12,.40,'#918b80');
        tile(.71,.10+i*.12,.93,.20+i*.12,.33,'#a19b8b');
        tile(.33,.12+i*.11,.65,.218+i*.11,.18,i%2?'#c4bdac':'#afa99b');
      }
      return;
    }
    const stand=kind==='rc-stand',modern=stand||kind==='rc-hall';
    const eave=kind==='yamen-hall'?4.2:kind==='yamen-wing'?3.4:stand?5.3:4;
    const top=eave+(modern?1.15:1.8),base=stand?1.7:eave;
    const colour=modern?'#cbb797':'#c7c2af';
    wall(.035,.04,.965,.04,0,base,colour);wall(.965,.04,.965,.96,0,base,colour);
    wall(.965,.96,.035,.96,0,base,colour);wall(.035,.96,.035,.04,0,base,colour);
    if(stand){
      tile(.035,.04,.965,.96,base,'#ab9d8c');
      for(const u of [.05,.28,.50,.72,.95])for(const v of [.07,.93])
        wall(u-.008,v,u+.008,v,base,eave,'#637779');
    }
    const sections=modern?8:4;
    const height=v=>eave+(top-eave)*(modern?Math.sin(Math.PI*v):Math.pow(1-Math.abs(2*v-1),1.35));
    for(let i=0;i<sections;i++){
      const v=i/sections,V=(i+1)/sections;
      const ink=modern?(i<4?'#b6c4c3':'#9daeb0'):(i<2?'#6b7a7b':'#536466');
      emit([at(0,v,height(v)),at(1,v,height(v)),at(1,V,height(V)),at(0,V,height(V))],ink);
      if(!stand)for(const u of [0,1])emit([at(u,v,eave),at(u,V,eave),at(u,V,height(V)),at(u,v,height(v))],colour);
    }
    if(!modern)tile(0,.48,1,.52,top+.06,'#8f9c96');
  }
  function isYamenSurveyBlock(x,z,height){
    // The district packet combines the front hall and part of an adjoining wing.
    return Math.abs(x+1439.625)<.6&&Math.abs(z-11416.75)<.6&&Math.abs(height-7.2)<.12;
  }
  function courtLines(kind,ring){
    if(kind==='north-ball-courts'){
      // Two five-a-side football courts laid over netball courts 6 and 7.
      const corners=ring.slice(0,-1).sort((a,b)=>a[1]-b[1]);
      const [nw,ne]=corners.slice(0,2).sort((a,b)=>a[0]-b[0]);
      const [sw,se]=corners.slice(2).sort((a,b)=>a[0]-b[0]);
      const at=(u,v)=>[(1-v)*((1-u)*nw[0]+u*ne[0])+v*((1-u)*sw[0]+u*se[0]),
        (1-v)*((1-u)*nw[1]+u*ne[1])+v*((1-u)*sw[1]+u*se[1])];
      return [.27,.73].flatMap(u=>{
        const pitch=[at(u-.182,.035),at(u+.182,.035),at(u+.182,.567),at(u-.182,.567)];
        return courtLines('soccer',[...pitch,pitch[0]]);
      });
    }
    if(kind==='grass-tennis')kind='tennis';
    if(['turf-soccer','hard-soccer','south-ball-courts'].includes(kind))kind='soccer';
    if(!['tennis','soccer','basketball','handball','volleyball','bowls'].includes(kind))return [];
    let dx=0,dz=0,longest=0;
    for(let i=1;i<ring.length;i++){
      const a=ring[i-1],b=ring[i],d=Math.hypot(b[0]-a[0],b[1]-a[1]);
      if(d>longest){longest=d;dx=(b[0]-a[0])/d;dz=(b[1]-a[1])/d}
    }
    if(!longest)return [];
    const us=ring.map(([x,z])=>x*dx+z*dz),vs=ring.map(([x,z])=>-x*dz+z*dx);
    const u=(Math.min(...us)+Math.max(...us))/2,v=(Math.min(...vs)+Math.max(...vs))/2;
    const L=(Math.max(...us)-Math.min(...us))/2,W=(Math.max(...vs)-Math.min(...vs))/2;
    const area=Math.abs(ring.slice(1).reduce((s,p,i)=>s+ring[i][0]*p[1]-p[0]*ring[i][1],0))/2;
    if(L<6||W<3||area<3.48*L*W)return [];
    const point=(a,b)=>[(u+a)*dx-(v+b)*dz,(u+a)*dz+(v+b)*dx];
    const along=Math.min(L-.25,kind==='tennis'?11.885:L-.7),across=Math.min(W-.25,kind==='tennis'?5.485:W-.7);
    if(along<across)return [];
    const rect=(a,b,c,d)=>[[a,b],[c,b],[c,d],[a,d],[a,b]];
    const paths=[rect(-along,-across,along,across)];
    if(kind==='tennis'){
      const singles=across*.75,serve=along*.538;
      for(const side of [-singles,singles])paths.push([[-along,side],[along,side]]);
      paths.push([[-serve,-singles],[-serve,singles]],[[serve,-singles],[serve,singles]],[[-serve,0],[serve,0]],[[0,-across],[0,across]]);
    }else if(kind!=='bowls'){
      paths.push([[0,-across],[0,across]]);
      if(kind==='soccer'||kind==='basketball'){
        const radius=Math.min(across*.23,kind==='soccer'?6:1.8);
        paths.push(Array.from({length:21},(_,i)=>[Math.cos(i*Math.PI/10)*radius,Math.sin(i*Math.PI/10)*radius]));
        for(const side of [-1,1])paths.push(rect(side*along,-across*.42,side*(along-along*.23),across*.42));
      }
    }
    return paths.map(line=>line.map(([a,b])=>point(a,b)));
  }
  const strokePath=points=>'M'+points.map(([x,z])=>x.toFixed(1)+','+z.toFixed(1)).join('L');
  const order=Object.keys(styles);
  function areas(park){return park.areas.slice().sort(([a],[b])=>order.indexOf(a)-order.indexOf(b))}
  function chart(parent,element,rooftops){
    const centre=recreation.heritageSites.find(site=>site.id==='hoi-ha-visitor-centre');
    element('path',{d:centre.chartOutline,fill:'#c3b79f',stroke:'#685e50','stroke-width':.25,
      'pointer-events':'none','data-building-id':'307416'},rooftops||parent);
    // Keep the locator and the surveyed outline in the same SVG coordinate space.
    element('circle',{cx:centre.point[0],cy:centre.point[1],r:1.15,fill:'#ffdd78',stroke:'#533c26',
      'stroke-width':.55,'pointer-events':'none',display:'none','data-locator':centre.id},rooftops||parent);
    for(const [key,park] of Object.entries(scenery)){
      if(Object.hasOwn(tunnels.scenery,key))continue; // Painted in the road layer.
      const g=element('g',{'data-urban-park':key,stroke:'none','fill-rule':'evenodd'},park.roof&&rooftops?rooftops:parent);
      if(park.chartBoundary)element('path',{d:strokePath(park.chartBoundary),fill:'none',
        stroke:'#50745b','stroke-opacity':.75,'stroke-width':1.8,'stroke-dasharray':'8 5',
        'clip-path':'url(#coast-land-clip)','data-park-boundary':key},g);
      const paints=[];
      for(const [kind,rings] of areas(park)){
        element('path',{d:rings.map(r=>strokePath(r)+'Z').join(''),fill:styles[kind][0],'data-facility':kind,
          ...(park.chartAreaStroke?{stroke:park.chartAreaStroke,'stroke-width':.8,'stroke-linejoin':'round'}:{})},g);
        const roofs=kind.startsWith('yamen-')||['rc-stand','rc-hall','lingnan-pavilion','stone-boat'].includes(kind);
        const facesByInk=new Map();
        parkStructure(kind,rings[0],(face,ink)=>{
          const outline=face.map(([x,,z])=>[x,z]);
          if(Math.abs(outline.reduce((s,p,i)=>{const q=outline[(i+1)%outline.length];return s+p[0]*q[1]-q[0]*p[1]},0))<.01)return;
          if(!facesByInk.has(ink))facesByInk.set(ink,[]);
          facesByInk.get(ink).push(strokePath(outline)+'Z');
        });
        for(const [fill,paths] of facesByInk)
          element('path',{d:paths.join(''),fill,stroke:'none','fill-rule':'nonzero'},roofs&&rooftops?rooftops:g);
        paints.push(...courtLines(kind,rings[0]));
      }
      for(const kind of Object.keys(lineStyles)){
        const lines=kind==='paint'?paints:park.lines.filter(([k])=>k===kind).map(([,p])=>p);
        if(lines.length)element('path',{'data-facility':kind,d:lines.map(strokePath).join(''),fill:'none',stroke:lineStyles[kind][0],'stroke-width':lineStyles[kind][1],'stroke-linejoin':'round'},g);
      }
      const colours=new Map();
      for(const tree of park.canopyTrees??park.trees){
        const {x,z,r,colour}=crowns(tree),d=r.toFixed(1);
        if(!colours.has(colour))colours.set(colour,[]);
        colours.get(colour).push('M'+(x-r).toFixed(1)+','+z+'a'+d+','+d+' 0 1 0 '+(2*r).toFixed(1)+',0a'+d+','+d+' 0 1 0 '+(-2*r).toFixed(1)+',0Z');
      }
      for(const [fill,discs] of colours)element('path',{fill,d:discs.join(''),'fill-rule':'nonzero','fill-opacity':.80},g);
      const overlays=new Map();
      const skipVertical=park.chartRoof||key==='south-horizons-phase-3-garden';
      const collect=(points,colour)=>{
        if(skipVertical&&Math.abs(points.reduce((area,p,i)=>{
          const q=points[(i+1)%points.length];return area+p[0]*q[2]-q[0]*p[2];
        },0))<.001)return;
        if(!overlays.has(colour))overlays.set(colour,[]);
        overlays.get(colour).push(strokePath(points.map(([x,,z])=>[x,z]))+'Z');
      };
      if(key==='ko-shan-road-park'){
        const gardens=typeof module==='undefined'?HarbourKowloonGardens:require('./kowloon-gardens.js');
        gardens.theatreGarden((ps,ink)=>element('path',{d:strokePath(ps.map(([x,,z])=>[x,z]))+'Z',fill:ink},rooftops||g));
      }
      if(key==='tsim-sha-tsui-waterfront'){
        const clock=typeof module==='undefined'?HarbourTstClock:require('./tst-clock-tower.js');
        clock.plan((ring,fill)=>element('path',{d:strokePath(ring)+'Z',fill,'data-landmark':'tst-clock-tower'},rooftops||g));
      }
      if(key==='peninsula-hong-kong')recreation.hotelPlan((ring,ink)=>
        element('path',{d:strokePath(ring)+'Z',fill:ink,'data-hotel-roof':key},rooftops||g));
      if(key==='hong-kong-central-library'){
        const library=typeof module==='undefined'?HarbourCentralLibrary:require('./central-library.js');
        library.chart(park.building,(rings,fill,part)=>element('path',{
          d:rings.map(ring=>strokePath(ring)+'Z').join(''),fill,'fill-rule':'evenodd','data-library-roof':part},rooftops||g));
      }
      // Tunnel portal plans are painted over their carriageways by the highway chart.
      if(park.chartRoofPlan){
        // A chart needs one outline per surveyed roof, not one per GL triangle.
        for(const {oid,rings,fill} of park.chartRoofPlan)element('path',{
          d:rings.map(r=>strokePath(r)+'Z').join(''),fill,'fill-rule':'evenodd',
          'data-roof-plan':key,'data-roof-id':oid},rooftops||g);
        // Preserve any chart fixture that is not part of a roof outline (e.g. the village gate).
        park.chartRoofFixtures?.(collect);
      }else if(!recreation.chartLandmark(key,(ring,fill)=>element('path',{
        d:strokePath(ring)+'Z',fill,'data-park-detail':'landmark'},rooftops||g))&&!park.approaches){
        parkLandmarks(key,park,collect);
      }
      if(key==='shek-o-beach')recreation.floats(park,collect);
      const heritageRoof=key==='signal-hill-garden'||key==='yaumatei-tin-hau-temple';
      for(const [fill,paths] of overlays)element('path',{d:paths.join(''),fill,'fill-rule':'nonzero','data-park-detail':'landmark'},(park.stands||park.chartRoof||heritageRoof)&&rooftops?rooftops:g);
    }
  }
  function treeModel(tree,emit){
    const {x,z,species,k,r,h,colour}=crowns(tree);
    const n=species==='palm'?7:6,phase=(k%21)*.3;
    const ring=(radius,y,twist=0)=>Array.from({length:n},(_,i)=>{
      const a=phase+twist+i*2*Math.PI/n;
      return [x+Math.cos(a)*radius,y,z+Math.sin(a)*radius*.93];
    });
    const trunk=.28,under=h*(species==='palm'?.88:.46);
    emit([[x-trunk,0,z],[x+trunk,0,z],[x+trunk,under,z],[x-trunk,under,z]],'#7e7059');
    emit([[x,0,z-trunk],[x,0,z+trunk],[x,under,z+trunk],[x,under,z-trunk]],'#7e7059');
    if(species==='palm'){
      const tips=ring(r*1.55,h*.77);
      tips.forEach((tip,i)=>{
        const a=phase+i*2*Math.PI/n,px=-Math.sin(a)*.42,pz=Math.cos(a)*.42;
        const mid=[(x+tip[0])/2,h,(z+tip[2])/2];
        emit([[x,under,z],[mid[0]+px,h,mid[2]+pz],tip,[mid[0]-px,h,mid[2]-pz]],colour);
      });
      return;
    }
    const lower=ring(r*.58,under),wide=ring(r,h*.68,.12),upper=ring(r*.72,h*.90,.22);
    const top=[x+r*.11,h,z-r*.08];
    for(let i=0;i<n;i++){
      const j=(i+1)%n;
      emit([lower[i],lower[j],wide[j],wide[i]],colour);
      if(species==='conifer')emit([wide[i],wide[j],top],colour);
      else{
        emit([wide[i],wide[j],upper[j],upper[i]],colour);
        emit([upper[i],upper[j],top],colour);
      }
    }
  }
  // Follow both survey rings of Centre Court. Intersect the same ray with
  // inner and outer edges so the court stays open through every stepped tier.
  function standModel(rings,height,emit){
    const [outer,inner]=rings;
    if(!inner)return;
    const cx=-1527,cz=16869;
    const directions=[...new Set(rings.flatMap(r=>r.map(([x,z])=>Math.atan2(z-cz,x-cx))))].sort((a,b)=>a-b);
    function edge(ring,dx,dz){
      let best=Infinity;
      for(let i=0;i<ring.length;i++){
        const [x,z]=ring[i],[xx,zz]=ring[(i+1)%ring.length],ex=xx-x,ez=zz-z,den=dx*ez-dz*ex;
        if(Math.abs(den)<1e-7)continue;
        const u=((x-cx)*dz-(z-cz)*dx)/den,t=((x-cx)*ez-(z-cz)*ex)/den;
        if(t>0&&u>=-.000001&&u<=1.000001)best=Math.min(best,t);
      }
      return best;
    }
    const rays=directions.map(angle=>{
      const dx=Math.cos(angle),dz=Math.sin(angle),a=edge(inner,dx,dz),b=edge(outer,dx,dz);
      return (u,h)=>[cx+dx*(a+(b-a)*u),h,cz+dz*(a+(b-a)*u)];
    });
    for(let i=0;i<rays.length;i++){
      const a=rays[i],b=rays[(i+1)%rays.length];
      const band=(u,h,v,H,ink)=>emit([a(u,h),b(u,h),b(v,H),a(v,H)],ink);
      const tiers=7;
      for(let t=0;t<tiers;t++){
        const low=1+t*(height-1)/tiers,high=1+(t+1)*(height-1)/tiers;
        band(t/tiers,t?low:0,t/tiers,high,'#b5b6a7');
        band(t/tiers,high,(t+1)/tiers,high,t%2?'#829ca2':'#9aafb1');
      }
      band(1,height,1,0,'#bbbaaa');
    }
  }
  function pavilion(ring,emit){
    const pts=ring.slice(0,-1),x=pts.reduce((s,p)=>s+p[0],0)/pts.length,z=pts.reduce((s,p)=>s+p[1],0)/pts.length;
    for(let i=0;i<pts.length;i++){
      const a=pts[i],b=pts[(i+1)%pts.length],at=(p,h)=>[p[0],h,p[1]];
      emit([at(a,3.4),at(b,3.4),[x,5.5,z]],'#9b9685');
      if(i%2===0){
        const X=x+(a[0]-x)*.82,Z=z+(a[1]-z)*.82;
        emit([[X-.18,0,Z],[X+.18,0,Z],[X+.18,3.8,Z],[X-.18,3.8,Z]],'#c2bb9f');
      }
    }
  }
  function birds(rings,emit){
    function inside([x,z],ring){
      let yes=false;
      for(let i=1;i<ring.length;i++){
        const [a,b]=ring[i-1],[c,d]=ring[i];
        if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)yes=!yes;
      }
      return yes;
    }
    const shell=rings[0],xs=shell.map(p=>p[0]),zs=shell.map(p=>p[1]);
    const west=Math.min(...xs),east=Math.max(...xs),north=Math.min(...zs),south=Math.max(...zs);
    let placed=0;
    for(let i=0;i<180&&placed<14;i++){
      const x=west+(east-west)*(.55+.34*Math.sin(i*12.37)),z=north+(south-north)*(.56+.26*Math.cos(i*7.51));
      if(!inside([x,z],shell)||rings.slice(1).some(r=>inside([x,z],r)))continue;
      const angle=i*3.81,c=Math.cos(angle),s=Math.sin(angle);
      const P=(u,v,h)=>[x+c*u-s*v,h,z+s*u+c*v];
      emit([P(-.56,0,.98),P(.18,-.24,1.06),P(.52,0,1.11),P(.13,.23,1.07)],'#edb4ad');
      emit([P(-.56,0,.98),P(.13,.23,1.07),P(0,0,1.34)],'#da9b98');
      emit([P(.25,0,1.05),P(.4,0,1.73),P(.54,0,1.77),P(.38,0,1.06)],'#e9a9a3');
      emit([P(.4,0,1.73),P(.54,0,1.8),P(.68,0,1.61)],'#554f48');
      emit([P(-.05,0,.2),P(.025,0,.2),P(.1,0,1.05)],'#a67974');
      placed++;
    }
    return placed;
  }
  // All models use ground metres. Project the same faces into the 2D chart.
  function prism(x,z,w,d,bottom,top,colour,emit){
    const corners=[[-w,-d],[w,-d],[w,d],[-w,d]].map(([u,v])=>[x+u/2,z+v/2]);
    const at=(p,h)=>[p[0],h,p[1]];
    for(let i=0;i<4;i++){
      const a=corners[i],b=corners[(i+1)%4];
      emit([at(a,bottom),at(b,bottom),at(b,top),at(a,top)],colour);
    }
    emit(corners.map(p=>at(p,top)),colour);
  }
  function bar(a,b,r,colour,emit){
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],length=Math.hypot(dx,dz);
    const nx=length?-dz*r/length:r,nz=length?dx*r/length:0;
    const line=(p,s)=>[p[0]+s*nx,p[1],p[2]+s*nz];
    emit([line(a,-1),line(a,1),line(b,1),line(b,-1)],colour);
    if(Math.abs(dy)>.001)emit([[a[0]-nz,a[1],a[2]+nx],[a[0]+nz,a[1],a[2]-nx],[b[0]+nz,b[1],b[2]-nx],[b[0]-nz,b[1],b[2]+nx]],colour);
  }
  function queenStatue(x,z,emit){
    // The bronze seated figure faces the Causeway Road entrance.
    const local=(face,colour)=>emit(face.map(([u,h,v])=>[x+.82*u+.57*v,h,z-.57*u+.82*v]),colour);
    for(const [w,d,lo,hi,c] of [[4.0,4.7,0,.22,'#c6b7a4'],[3.4,4.0,.22,.50,'#ad9f91'],[2.7,3.2,.50,.8,'#c3b4a4'],[2.25,2.7,.8,2.35,'#a99a8b'],[2.65,3.1,2.35,2.64,'#c5b7aa']])
      prism(0,0,w,d,lo,hi,c,local);
    const bronze='#4e5c55',shadow='#3f4e49';
    prism(0,-.44,1.45,.40,2.64,4.44,shadow,local);
    const rings=[[2.65,1.02,.84,.19],[3.04,.81,.76,.16],[3.55,.61,.61,.16],[3.83,.40,.38,0],[4.22,.56,.36,-.05],[4.42,.28,.23,-.06],[4.53,.20,.19,-.02],[4.76,.26,.22,-.02],[4.91,.21,.18,-.04],[5.08,.14,.12,-.04]];
    let prev;
    for(const [h,w,d,v] of rings){
      const ring=Array.from({length:10},(_,i)=>[w*Math.cos(i*Math.PI/5),h,v+d*Math.sin(i*Math.PI/5)]);
      if(prev)for(let i=0;i<10;i++)local([prev[i],prev[(i+1)%10],ring[(i+1)%10],ring[i]],i%3?bronze:'#59675e');
      prev=ring;
    }
    local(prev,bronze);
    for(const side of [-1,1]){
      bar([side*.44,4.20,-.05],[side*.63,3.85,.22],.13,bronze,local);
      bar([side*.63,3.85,.22],[side*.44,3.89,.53],.12,bronze,local);
    }
    bar([.44,3.79,.52],[.63,4.62,.48],.045,'#766e53',local);
  }
  function gardenPergola(x,z,emit){
    const jade='#47756d',dark='#385e5a',pillar='#a34f43',stone='#c9bcab';
    prism(x,z,6.3,6.3,.15,.70,stone,emit);
    prism(x+6.65,z,7.2,1.65,.42,.68,stone,emit);
    for(const u of [-2.04,2.04])for(const v of [-2.04,2.04])
      prism(x+u,z+v,.31,.31,.7,3.62,pillar,emit);
    const ends=[[-1,-1],[1,-1],[1,1],[-1,1]];
    const point=(u,v,h)=>[x+u,h,z+v];
    for(let i=0;i<4;i++){
      const [a,b]=ends[i],[c,d]=ends[(i+1)%4];
      const corner=point(3.7*a,3.7*b,3.94),next=point(3.7*c,3.7*d,3.94);
      const mid=point((a+c)*1.75,(b+d)*1.75,3.52),ridge=point(.85*(a+c),.85*(b+d),4.65);
      const peak=point(0,0,5.86);
      emit([corner,mid,ridge],jade);emit([mid,next,ridge],dark);
      emit([corner,ridge,peak],dark);emit([ridge,next,peak],jade);
      bar(corner,peak,.11,'#67877a',emit);
    }
  }
  function aviaryFrame(ring,emit){
    // Seven planted enclosures around an open central viewing area. The outer
    // footprint is mapped; the seven internal divisions are illustrative.
    const edges=ring.slice(1).map((p,i)=>Math.hypot(p[0]-ring[i][0],p[1]-ring[i][1]));
    const perimeter=edges.reduce((a,b)=>a+b,0),[cx,cz]=[-3564,14917];
    const skin='#777f70',post='#596956';
    let distance=0,nextDivision=0;
    for(let i=0;i<edges.length;i++){
      const a=ring[i],b=ring[i+1],length=edges[i];
      if(!length)continue;
      const subdivisions=Math.ceil(length/3);
      for(let j=0;j<subdivisions;j++){
        const t=j/subdivisions,u=(j+1)/subdivisions;
        const sample=(t,h)=>[a[0]+t*(b[0]-a[0]),h,a[1]+t*(b[1]-a[1])];
        const low=sample(t,0),rail=sample(t,3.4),top=sample(t,5.8);
        bar(low,top,.105,post,emit);
        bar(rail,sample(u,3.4),.075,skin,emit);bar(top,sample(u,5.8),.12,post,emit);
        bar(rail,sample(u,5.8),.045,skin,emit);
        // Fine cables span the planted bays, leaving the central pavilion open.
        const roof=(t,f)=>{const [x,,z]=sample(t,0);return [cx+(x-cx)*f,5.8+2*(1-f)/.64,cz+(z-cz)*f]};
        bar(top,roof(t,.36),.045,skin,emit);
        for(const f of [.36,.57,.79])bar(roof(t,f),roof(u,f),f===.36?.13:.045,skin,emit);
      }
      while(nextDivision<perimeter-.001 && nextDivision<=distance+length){
        const f=(nextDivision-distance)/length,x=a[0]+f*(b[0]-a[0]),z=a[1]+f*(b[1]-a[1]);
        const inner=[cx+(x-cx)*.36,7.8,cz+(z-cz)*.36];
        bar([x,5.8,z],inner,.15,post,emit);bar([inner[0],0,inner[2]],inner,.12,post,emit);
        nextDivision+=perimeter/7;
      }
      distance+=length;
    }
  }
  function parkLandmarks(key,park,emit){
    if(Object.hasOwn(tunnels.scenery,key))return tunnels.fixtures(key,park,emit);
    if(Object.hasOwn(crossing.scenery,key))return crossing.fixtures(key,park,emit);
    if(recreation.data[key])return recreation.fixtures(key,park,emit,prism,bar);
    for(const [kind,[x,z]] of park.points)if(kind==='statue')queenStatue(x,z,emit);
    if(key==='kowloon'){
      for(const [kind,[ring]] of park.areas){
        if(kind==='aviary')aviaryFrame(ring,emit);
        if(kind==='aviary-pavilion')pavilion(ring,emit);
      }
      // Approximate centre of the upper (northern) lobe of OSM pond 205702221.
      gardenPergola(-3469,14899,emit);
      for(let i=0;i<3;i++){
        const h=1.0-i*.32,z=14911.3+i*.72;
        prism(-3485,z,6.0,.82,0,h,'#8d9486',emit);
        prism(-3485,z+.25,3.75,.48,h,h+.045,'#a6c6bd',emit);
      }
    }
  }
  function makeGuide(box,parkSelect,stopSelect,source,focus){
    const choices=Object.entries(parks).map(([key,p])=>({key,name:p.name,overview:p.overview,
      stops:p.stops.map(([stop,label])=>[stopId(key,stop),label]),
      page:p.visitor||({victoria:'vp',kowloon:'kp','hong-kong':'hkp','tuen-mun':'tmp'}[key]+'/index.html')}));
    for(const [key,stops,page] of recreation.guides){
      const name=id=>HarbourOutdoors.places[id].name;
      choices.push({key,name:name(key),overview:key,stops:stops.map(id=>[id,name(id)]),page});
    }
    for(const p of choices)parkSelect.append(new Option(p.name,p.key));
    parkSelect.onchange=()=>focus(choices.find(p=>p.key===parkSelect.value).overview);
    stopSelect.onchange=()=>focus(stopSelect.value);
    let last='';
    return id=>{
      const park=choices.find(p=>p.overview===id)||choices.find(p=>p.stops.some(([stop])=>stop===id));
      box.hidden=!park;
      if(!park)return;
      const key=park.key;
      if(last!==key){
        const cityGroup=['hong-kong-central-library','statue-square-gardens','western-harbour-crossing',
          'club-de-recreio','observatory-meteorological-station','yaumatei-tin-hau-temple'].includes(key);
        parkSelect.parentElement.firstChild.textContent=cityGroup?'Area ':'Park ';
        stopSelect.replaceChildren(new Option(cityGroup?'Area overview':'Park overview',park.overview));
        for(const [stop,label] of park.stops)stopSelect.append(new Option(label,stop));
        last=key;
      }
      parkSelect.value=key;stopSelect.value=id;
      source.href=new URL(park.page,'https://www.lcsd.gov.hk/en/parks/').href;
    };
  }
  return {data,scenery,parks,places,styles,lineStyles,areas,courtLines,treeModel,standModel,pavilion,birds,parkLandmarks,chart,makeGuide,
    parkStructure,isYamenSurveyBlock};
})();
if(typeof module!=='undefined')module.exports=HarbourUrbanParks;
