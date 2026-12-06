/* Urban park facilities use the same metre-grid shapes in the chart and terrain. */
const HarbourUrbanParks=(()=>{
  'use strict';
  const data=typeof module==='undefined'?HarbourUrbanParkData:require('./urban-park-data.js');
  const parks={
    victoria:{name:'Victoria Park',overview:'outdoor-victoria-park',point:[-1617,16921],bearing:332,
      note:'Six hard-surface football pitches run diagonally past the Central Lawn. The tennis courts and model boat pool lie to the north and west.',
      stops:[
        ['lawn','Central Lawn and bandstand',[-1692,16975]],
        ['tennis','Victoria Park Centre Court',[-1527,16869]],
        ['football','Victoria Park football pitches',[-1594,17053]],
        ['boat-pool','Model Boat Pool',[-1784,16931]]
      ]},
    kowloon:{name:'Kowloon Park',overview:'outdoor-kowloon-park',point:[-3517,14956],bearing:340,
      note:'Follow Bird Lake past its islands, walk beside the Chinese Garden ponds, or visit the outdoor swimming pools.',
      stops:[
        ['bird-lake','Bird Lake',[-3598,14980]],
        ['garden','Kowloon Park Chinese Garden',[-3466,14932]],
        ['pools','Kowloon Park outdoor pools',[-3471,14849]],
        ['sculpture','Sculpture Walk',[-3423,15061]]
      ]},
    'hong-kong':{name:'Hong Kong Park',overview:'outdoor-hong-kong-park',point:[-4428,17472],bearing:15,
      note:'The lakes wind between the conservatory and Flagstaff House. Paths climb west through the gardens.',
      stops:[['lake','Hong Kong Park lakes',[-4398,17436]],['tai-chi','Tai Chi Garden',[-4478,17556]]]},
    'tuen-mun':{name:'Tuen Mun Park',overview:'outdoor-tuen-mun-park',point:[-23771,4817],bearing:18,
      note:'Follow the tree-lined paths between the ponds and the Reptile House in the southern part of the park.',
      stops:[['pond','Tuen Mun Park ponds',[-23740,4735]],['reptile','Reptile House',[-23772,4931]]]}
  };
  function stopId(key,id){return 'park-'+key+'-'+id}
  const places=[];
  for(const [key,park] of Object.entries(parks)){
    for(const [id,name,point] of park.stops)
      places.push({id:stopId(key,id),name,point,park:key,zoom:16,detailZoom:id==='bird-lake'?26:id==='boat-pool'||id==='tennis'?22:16,bearing:park.bearing,tilt:31,detail:park.note});
  }
  // Paint broad areas first. Holes in islands and courtyards are transparent.
  const styles={
    boundary:['#a6b68e',.083,54],wood:['#70916d',.086,54],garden:['#a1b588',.088,0],
    lawn:['#96b075',.091,60],flowers:['#b3ab80',.092,0],plaza:['#cdbfa7',.093,0],
    water:['#639e9e',.098,0],'bird-lake':['#559295',.098,0],'boat-pond':['#77b6b9',.098,0],
    pool:['#70c7cc',.099,0],playground:['#d19b76',.100,0],fitness_station:['#c1a37f',.100,0],
    track:['#b97b61',.101,0],court:['#a5ae8d',.102,0],bowls:['#7ba573',.102,0],
    roller_skating:['#ab9e87',.102,0],soccer:['#81a38f',.102,0],basketball:['#b98469',.102,0],
    tennis:['#609288',.103,0],handball:['#b0957b',.103,0],volleyball:['#b0957b',.103,0],
    swimming:['#69bfc6',.103,0],stands:['#afaa9e',.104,0],bandstand:['#c7b69e',.105,0]
  };
  const lineStyles={path:['#dfcfad',2.5,.125],steps:['#c2b49c',2,.13],hedge:['#5e8054',1.35,.13],paint:['#f4edd8',.34,.12]};
  const canopy={fig:['#547a59','#638065','#71885c'],palm:['#71854f','#82945a','#788e5b'],
    conifer:['#456c59','#567966','#58755a'],broadleaf:['#62805b','#809158','#6d8d64']};
  function crowns([x,z,species]){
    const k=Math.abs(Math.imul(x,73)^Math.imul(z,193));
    const scale=.8+(k%33)*.012;
    return {x,z,species,k,r:({fig:4.8,palm:2.1,conifer:2.8,broadleaf:3.5}[species])*scale,
      h:({fig:10.4,palm:8.8,conifer:11.1,broadleaf:8.6}[species])*scale,colour:canopy[species][k%3]};
  }
  function courtLines(kind,ring){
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
  function chart(parent,element){
    for(const [key,park] of Object.entries(data)){
      const g=element('g',{'data-urban-park':key,stroke:'none','fill-rule':'evenodd'},parent);
      const paints=[];
      for(const [kind,rings] of areas(park)){
        element('path',{d:rings.map(r=>strokePath(r)+'Z').join(''),fill:styles[kind][0],'data-facility':kind},g);
        paints.push(...courtLines(kind,rings[0]));
      }
      for(const kind of Object.keys(lineStyles)){
        const lines=kind==='paint'?paints:park.lines.filter(([k])=>k===kind).map(([,p])=>p);
        if(lines.length)element('path',{d:lines.map(strokePath).join(''),fill:'none',stroke:lineStyles[kind][0],'stroke-width':lineStyles[kind][1],'stroke-linejoin':'round'},g);
      }
      const colours=new Map();
      for(const tree of park.trees){
        const {x,z,r,colour}=crowns(tree),d=r.toFixed(1);
        if(!colours.has(colour))colours.set(colour,[]);
        colours.get(colour).push('M'+(x-r).toFixed(1)+','+z+'a'+d+','+d+' 0 1 0 '+(2*r).toFixed(1)+',0a'+d+','+d+' 0 1 0 '+(-2*r).toFixed(1)+',0Z');
      }
      for(const [fill,discs] of colours)element('path',{fill,d:discs.join(''),'fill-rule':'nonzero','fill-opacity':.80},g);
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
  function makeGuide(box,parkSelect,stopSelect,source,focus){
    for(const [key,park] of Object.entries(parks))parkSelect.append(new Option(park.name,key));
    parkSelect.onchange=()=>focus(parks[parkSelect.value].overview);
    stopSelect.onchange=()=>focus(stopSelect.value);
    let last='';
    return id=>{
      const key=Object.keys(parks).find(k=>parks[k].overview===id||parks[k].stops.some(([stop])=>stopId(k,stop)===id));
      box.hidden=!key;
      if(!key)return;
      const park=parks[key];
      if(last!==key){
        stopSelect.replaceChildren(new Option('Park overview',park.overview));
        for(const [stop,label] of park.stops)stopSelect.append(new Option(label,stopId(key,stop)));
        last=key;
      }
      parkSelect.value=key;stopSelect.value=id;
      source.href='https://www.lcsd.gov.hk/en/parks/'+({victoria:'vp',kowloon:'kp','hong-kong':'hkp','tuen-mun':'tmp'}[key])+'/';
    };
  }
  return {data,parks,places,styles,lineStyles,areas,courtLines,treeModel,standModel,pavilion,birds,chart,makeGuide};
})();
if(typeof module!=='undefined')module.exports=HarbourUrbanParks;
