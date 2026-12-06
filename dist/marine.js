/* Harbour scenery uses the shared scenery clock. Distances are local map metres. */
const HarbourMarine=(()=>{
  'use strict';
  const data=typeof module==='undefined'?HarbourMarineData:require('./marine-data.js');
  const types={ferry:'Ferry',cargo:'Container ship',cruise:'Cruise ship',yacht:'Yacht'};
  const ports={
    central:'Central Star Ferry Pier',tst:'Tsim Sha Tsui Star Ferry Pier','wan-chai':'Wan Chai Ferry Pier',
    'north-point':'North Point West Ferry Pier','hung-hom':'Hung Hom North Ferry Pier',
    'ma-liu-shui':'Ma Liu Shui Ferry Pier','tung-ping-chau':'Tung Ping Chau Public Pier',
    'kwai-tsing':'Kwai Tsing Container Terminals','river-trade':'River Trade Terminal',
    'kai-tak':'Kai Tak Cruise Terminal',ocean:'Ocean Terminal',
    'gold-coast':'Gold Coast Yacht and Country Club','hebe-haven':'Hebe Haven Yacht Club',
    'sheung-wan':'Hong Kong-Macau Ferry Terminal'
  };
  const defaults={ferry:'central',cargo:'kwai-tsing',cruise:'kai-tak',yacht:'gold-coast'};
  const ferryPorts={'central-star':['central','tst'],'wan-chai-star':['wan-chai','tst'],
    'north-point-ferry':['north-point','hung-hom'],'tolo-kaito':['ma-liu-shui','tung-ping-chau']};
  const titles={'central-star':'Central ↔ Tsim Sha Tsui','wan-chai-star':'Wan Chai ↔ Tsim Sha Tsui',
    'north-point-ferry':'North Point ↔ Hung Hom','tolo-kaito':'Ma Liu Shui ↔ Tung Ping Chau',
    'sheung-wan':'Sheung Wan ↔ Macau'};
  const specs={ferry:[30,9,22,8],cargo:[194,31,31,15],cruise:[216,30,35,18],yacht:[16,4.8,14,9]};
  const dist=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
  const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
  function track(input,radius){
    const pts=[input[0]];
    for(let i=1;i<input.length-1;i++){
      const a=input[i-1],b=input[i],c=input[i+1],ab=dist(a,b),bc=dist(b,c);
      if(!ab||!bc)continue;
      const cut=Math.min(radius,.25*ab,.25*bc),left=mix(b,a,cut/ab),right=mix(b,c,cut/bc);
      pts.push(left);
      for(let step=1;step<=4;step++){
        const t=step/4;pts.push(mix(mix(left,b,t),mix(b,right,t),t));
      }
    }
    pts.push(input.at(-1));
    const points=[pts[0]],distances=[0];
    for(const p of pts.slice(1)){
      const d=dist(points.at(-1),p);if(d<.01)continue;
      points.push(p);distances.push(distances.at(-1)+d);
    }
    return {points,distances,length:distances.at(-1)};
  }
  function at(t,d){
    d=Math.max(0,Math.min(t.length,d));
    let lo=0,hi=t.distances.length-1;
    while(hi-lo>1){const mid=(hi+lo)>>1;if(t.distances[mid]<=d)lo=mid;else hi=mid}
    return mix(t.points[lo],t.points[hi],(d-t.distances[lo])/(t.distances[hi]-t.distances[lo]));
  }
  function build(key,type,stops,legs){
    const [nominal,beam,speed,dwell]=specs[type];
    const length=key==='river-trade'?81:key==='tolo-kaito'?23:nominal;
    const width=key==='river-trade'?15:key==='tolo-kaito'?7:beam;
    const [outbound,inbound]=legs;
    const out=outbound.length/speed,back=inbound.length/speed,away=type==='ferry'?dwell:7;
    return {key,type,stops,outbound,inbound,length,width,dwell,out,back,away,period:dwell+out+away+back,
      title:titles[key]||ports[key],offset:0};
  }
  const services={};
  for(const [k,line] of Object.entries(data.ferries)){
    const outward=track(line,12),inward=track([...line].reverse(),12);
    services[k]=build(k,'ferry',ferryPorts[k],[outward,inward]);
  }
  for(const [k,[arrival,departure]] of Object.entries(data.calls)){
    const type=k==='sheung-wan'?'ferry':['kwai-tsing','river-trade'].includes(k)?'cargo':['kai-tak','ocean'].includes(k)?'cruise':'yacht';
    const radius=k==='sheung-wan'?12:type==='yacht'?8:65;
    services[k]=build(k,type,[k],[track(departure,radius),track(arrival,radius)]);
  }
  Object.values(services).forEach((r,i)=>{r.offset=i%3===0?r.dwell-2:i%3===1?r.period-7:r.dwell+4});
  const byPort=id=>Object.values(services).filter(s=>s.stops.includes(id));
  const berth=(r,port)=>port===r.stops[0]?r.outbound.points[0]:r.inbound.points[0];
  function cue(r,port,action){
    const arrival=port===r.stops[0]?r.period:r.dwell+r.out;
    return action==='arrival'?arrival-7:arrival+r.dwell-1.5;
  }
  function state(r,seconds){
    const t=((seconds+r.offset)%r.period+r.period)%r.period;
    const second=t>=r.dwell+r.out,leg=second?r.inbound:r.outbound;
    const start=second?r.dwell+r.out+r.away:r.dwell,span=second?r.back:r.out,local=t-start;
    const u=Math.min(1,Math.max(0,local/span)),fraction=u*u*(3-2*u),d=leg.length*fraction;
    const from=second?r.stops[1]:r.stops[0],to=second?r.stops[0]:r.stops[1];
    const [x,z]=at(leg,d),a=at(leg,d-5),b=at(leg,d+5);
    const motion=Math.atan2(b[1]-a[1],b[0]-a[0]);
    let status='Under way',port=null;
    if(local<0){status=from?'Alongside':'Offshore';port=from}
    else if(from&&local<Math.min(span*.25,12)){status='Departing';port=from}
    else if(to&&span-local<Math.min(span*.25,14)){status='Arriving';port=to}
    const offshore=r.stops.length<2;
    const opacity=!offshore?1:second?Math.min(1,Math.max(0,local/3)):Math.min(1,(span-local)/3);
    return {x,z,motion,heading:motion+(second&&r.type==='ferry'?Math.PI:0),status,port,opacity,
      speed:6*u*(1-u)*leg.length/span,type:r.type,length:r.length,width:r.width,key:r.key};
  }
  const places={};
  for(const port of Object.keys(ports)){
    for(const r of byPort(port)){
      const [x,z]=berth(r,port),zoom={ferry:7,cargo:4,cruise:4,yacht:8}[r.type];
      const p={marine:true,port,service:r.key,name:ports[port],detail:'',x:50+x/87,y:50+z/58,
        bearing:port==='kai-tak'?325:port==='ocean'?200:port==='kwai-tsing'?65:port==='sheung-wan'?190:12,tilt:50,zoom,detailZoom:zoom};
      places['marine-'+port]??=p;places['marine-'+port+'-'+r.key]=p;
    }
  }
  for(const [type,id] of Object.entries(defaults))places['marine-'+type]=places['marine-'+id];
  const waterfront=data.waterfront;
  const waterfrontViews={
    'causeway-yachts':['Causeway Bay Typhoon Shelter','Look east of the Royal Hong Kong Yacht Club for moored sailboats and motor yachts. The mooring layout follows the Marine Department passage plan. Boat numbers and positions are illustrative.',8,195],
    'middle-island-yachts':['Middle Island yacht moorings','South of Victoria Harbour, yachts lie between Deep Water Bay and Repulse Bay. These boats occupy a selection of mapped mooring buoys. Occupancy is illustrative.',7,155],
    'hkcec-heliport':['Hong Kong Convention and Exhibition Centre Heliport','Look for the white H at the harbour end of the government heliport beside Golden Bauhinia Square. A smaller circle marked T sits closer to shore.',15,182]
  };
  const expoPlaces={
    'exhibition-centre':['Hong Kong Convention and Exhibition Centre','The harbour-facing hall has a sweeping silver roof and a curved glass facade. The glazed Atrium Link connects it to the older halls.',10,180,[-3241,16820],30],
    'golden-bauhinia-square':['Golden Bauhinia Square','Find the golden bauhinia on its red granite base, then follow Expo Promenade west past the flagpoles to the Reunification Monument.',40,190,[-3166,16711.5],3]
  };
  Object.assign(waterfrontViews,expoPlaces);
  for(const [id,site] of Object.entries(data.shelters)){
    waterfrontViews[id]=[site.name,'Moored vessels occupy the blue berthing areas on the Marine Department passage plan. The mix of boats and their positions are illustrative.',8,172];
  }
  function waterfrontPoints(id){
    return data.shelters[id]?.boats||waterfront.fleets[id]||expoPlaces[id]?.slice(4,5)||waterfront.heliport.deck;
  }
  function centre(points){
    const xs=points.map(p=>p[0]),zs=points.map(p=>p[1]);
    return [(Math.min(...xs)+Math.max(...xs))/2,(Math.min(...zs)+Math.max(...zs))/2];
  }
  for(const [id,[name,detail,zoom,bearing]] of Object.entries(waterfrontViews)){
    const points=waterfrontPoints(id);
    const [x,z]=centre(points);
    places[id]={name,detail,x:50+x/87,y:50+z/58,zoom:Math.min(8,zoom),detailZoom:zoom,bearing,tilt:42,waterfront:true,lookHeight:expoPlaces[id]?.[5]||0};
  }
  return {data,types,ports,defaults,services,places,waterfrontViews,waterfrontPoints,state,cue,berth,byPort};
})();
if(typeof module!=='undefined')module.exports=HarbourMarine;
