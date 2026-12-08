/* Public destinations at Chek Lap Kok and Tung Chung. Dimensions are in metres. */
const HarbourAirportPlaces=(()=>{
  'use strict';
  const blocks=typeof module==='undefined'?HarbourAirportExteriorData:require('./airport-exterior-data.js');
  const aat=typeof module==='undefined'?HarbourAsiaAirfreight:require('./asia-airfreight.js');
  const site=(id,name,point,zoom,bearing,tilt,lookHeight,detail)=>({
    id,name,point,zoom,detailZoom:zoom,bearing,tilt,lookHeight,detail,recreationSite:Object.hasOwn(blocks,id)||Object.hasOwn(aat.terminals,id)
  });
  const airport=[
    site('asia-airfreight-terminal-1','Asia Airfreight Terminal 1',aat.terminals['asia-airfreight-terminal-1'].point,12,340,48,10,
      'The first Asia Airfreight Terminal has banks of vaulted roofs above its glazed frontage on Chun Ping Road.'),
    site('asia-airfreight-terminal-2','Asia Airfreight Terminal 2',aat.terminals['asia-airfreight-terminal-2'].point,12,336,47,13,
      'Across Chun Ping Road, the second terminal has a stepped podium, a broad cargo hall and a banded office wing.'),
    site('hactl-superterminal-1','Hactl SuperTerminal 1',[-28393,15069],11,330,49,14,
      'Three long roof ridges span the main cargo hall. Hong Kong Air Cargo Terminals Limited (Hactl) operates SuperTerminal 1.'),
    site('hactl-express-centre','SuperTerminal 1 Express Centre',[-28569,15110],16,315,46,8,
      'A lower hall with a ribbed roof stands beside SuperTerminal 1. Hacis uses the Express Centre for express cargo.'),
    site('air-mail-centre','Air Mail Centre',[-28292,14665],25,328,45,7,
      'Hongkong Post handles air mail in this low building on the airport island. Its sorting halls opened in 1998.'),
    site('gate-gourmet-hong-kong','Gate Gourmet Hong Kong',[-28120,14548],30,330,41,6,
      'Gate Gourmet prepares airline meals at this catering building near the Air Mail Centre.'),
    site('government-flying-service-headquarters','Government Flying Service Headquarters',[-30500,15400],4.3,330,32,2,
      'This part of Chek Lap Kok is home to the Government Flying Service, which provides search and rescue and air ambulance services.'),
    site('airport-south-fire-station','Airport South Fire Station',[-29900,15100],4.3,330,32,2,
      'The former Main Airport Fire Station is now Airport South Fire Station. This area view places it on the south side of the airfield.'),
    site('airport-police-station','Airport Police Station',[-28100,14800],4.3,333,32,2,
      'Airport Police Station serves the airport community at Chek Lap Kok. The surrounding map shows the airport island and Tung Chung beyond.')
  ];
  const citygate=site('citygate-outlets','Citygate Outlets',[-27165,16060],12,150,44,14,
    'Citygate Outlets stands beside Tung Chung Station. Its shopping podiums curve around the town centre beneath One Citygate.');
  const data={};
  for(const [key,group] of Object.entries(blocks)){
    if(![...airport,citygate].some(s=>s.id===key))continue;
    const rings=group.flatMap(b=>b.rings),coords=rings.flat();
    const xs=coords.map(v=>v[0]),zs=coords.map(v=>v[1]);
    data[key]={bounds:[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)],
      areas:group.filter(b=>b.base<1).map(b=>['event-paving',b.rings.map(r=>[...r,r[0]])]),
      lines:[],points:[],trees:[],chartRoof:true};
  }
  // Lands Department Building rings and measured top levels, not facade triangles.
  // A small height tint distinguishes the tower from the podium in plan; it is
  // a map symbol, not a claim about the real roof finish.
  data[citygate.id].chartRoofPlan=[...blocks[citygate.id]].sort((a,b)=>a.top-b.top)
    .map(({oid,rings,top})=>({oid,rings,fill:top<30?'#d0cdc0':top<40?'#c2c2b5':top<55?'#afb8ac':'#91a69e'}));
  for(const [key,terminal] of Object.entries(aat.terminals)){
    const ring=terminal.ring,x=ring.map(p=>p[0]),z=ring.map(p=>p[1]);
    data[key]={bounds:[Math.min(...x),Math.min(...z),Math.max(...x),Math.max(...z)],
      areas:[['event-paving',[[...ring,ring[0]]]]],lines:[],points:[],trees:[],chartRoof:true};
  }
  const palettes={
    'hactl-superterminal-1':['#92a4a3','#46727a','#d0d7cf'],
    'hactl-express-centre':['#adafa8','#657f83','#dedfd5'],
    'air-mail-centre':['#d5d2c0','#6b8885','#c4ccc1'],
    'gate-gourmet-hong-kong':['#d1d1c7','#64849a','#bac5c7'],
    'citygate-outlets':['#cdcabd','#7299a1','#b9bdb4']
  };
  // The photographic roof profile is fitted inside each surveyed top outline.
  function barrel(emit,origin,u0,u1,v0,v1,base,rise,crosswise=false){
    const p=(u,h,v)=>[origin[0]+.945*u+.327*v,h,origin[1]-.327*u+.945*v];
    const point=(t,side)=>{
      const h=base+rise*Math.sin(t*Math.PI);
      return crosswise?p(side?u1:u0,h,v0+(v1-v0)*t):p(u0+(u1-u0)*t,h,side?v1:v0);
    };
    for(let i=0;i<8;i++){
      const a=point(i/8,0),b=point((i+1)/8,0),c=point((i+1)/8,1),d=point(i/8,1);
      emit([a,b,c,d],['#a7b4b2','#bdc7c3','#d2d7d0','#e3e5dc','#dce1d8','#c6cfca','#adbab7','#9dacaa'][i]);
      for(const [x,y] of [[a,b],[c,d]])emit([x,y,[y[0],base-.05,y[2]],[x[0],base-.05,x[2]]],'#91a09f');
    }
  }
  function fixtures(key,put){
    if(Object.hasOwn(aat.terminals,key))return aat.fixtures(key,put);
    const group=blocks[key],anchor=(key===citygate.id?citygate:airport.find(s=>s.id===key)).point;
    const emit=(vertices,ink)=>put(vertices,ink,.018,anchor);
    const [wall,glass,roof]=palettes[key];
    for(const part of group){
      const curved=part.oid===161719||part.oid===244747;
      const top=curved?part.top-3.2:part.top;
      const flat=part.rings.flat();
      for(const ring of part.rings)for(let i=0;i<ring.length;i++){
        const a=ring[i],b=ring[(i+1)%ring.length],len=Math.hypot(b[0]-a[0],b[1]-a[1]);
        const at=(t,h)=>[a[0]+(b[0]-a[0])*t,h,a[1]+(b[1]-a[1])*t];
        const span=(t,T,low,high,ink)=>emit([at(t,low),at(T,low),at(T,high),at(t,high)],ink);
        const courses=key===citygate.id?Math.max(2,Math.round((top-part.base)/5)):3;
        for(let j=0;j<courses;j++){
          const low=part.base+(top-part.base)*j/courses,high=part.base+(top-part.base)*(j+1)/courses;
          const sill=low+(high-low)*.32,lintel=high-(high-low)*.17;
          span(0,1,low,sill,wall);
          const bays=Math.max(1,Math.round(len/(key===citygate.id?11:20))),pier=Math.min(.12,.75/Math.max(1,len/bays));
          for(let n=0;n<bays;n++){
            span(n/bays,(n+1-pier)/bays,sill,lintel,glass);
            span((n+1-pier)/bays,(n+1)/bays,sill,lintel,wall);
          }
          span(0,1,lintel,high,key===citygate.id&&j===0?'#b88a58':wall);
        }
      }
      for(let i=0;i<part.triangles.length;i+=3){
        emit(part.triangles.slice(i,i+3).map(j=>[flat[j][0],top,flat[j][1]]),roof);
      }
      if(part.oid===161719)for(const [u,U] of [[15,35],[62,123],[154,175]])
        barrel(emit,[-28536,14963],u,U,30,256,top+.03,3.2);
      if(part.oid===244747)for(let v=22;v<218;v+=24)
        barrel(emit,[-28650,15006],13,70,v,v+23,top+.03,3.1,true);
    }
  }
  function replaces(x,z,h){
    if(!((x < -26800&&x > -28700&&z > 14400&&z < 16300)||(x > -6000&&x < -5500&&z > 20900&&z < 21500)))return false;
    return blocks.replacedBlocks.some(([X,Z,dm])=>Math.abs(X-x)<.03&&Math.abs(Z-z)<.03&&dm===Math.round(h*10));
  }
  return {airport,citygate,blocks,data,fixtures,replaces};
})();
if(typeof module!=='undefined')module.exports=HarbourAirportPlaces;
