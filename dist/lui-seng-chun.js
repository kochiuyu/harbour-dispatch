/* Lui Seng Chun: surveyed perimeter, illustrated conserved street elevations.
   Building © Hong Kong SAR Government, Lands Department, via CSDI Portal.
   https://portal.csdi.gov.hk/csdi-webpage/doc/TNC */
const HarbourLuiSengChun=(()=>{
  'use strict';
  const id='lui-seng-chun',anchor=[-4061.79,12222.41];
  const survey={oid:159755,base:4.3,top:20.3,ring:[
    [-4063.21,12233.02],[-4057.30,12225.81],[-4055.05,12223.15],[-4061,12218.22],
    [-4061.75,12217.59],[-4065.84,12214.18],[-4067.54,12216.18],[-4067.13,12218.24],
    [-4066.35,12222.21],[-4064.35,12221.77],[-4060.28,12225.28],[-4063.93,12229.57]]};
  const site={id,name:'Lui Seng Chun',point:anchor,zoom:40,detailZoom:122,bearing:145,tilt:66,lookHeight:5,
    detail:'This four-storey tong lau curves around the corner of Lai Chi Kok Road and Tong Mi Road. Look for the granite arcade, stacked verandahs and rounded cornices. Façade details are illustrative. Footprint and height © Hong Kong SAR Government, Lands Department, via the CSDI Portal.'};
  const source='https://www.amo.gov.hk/en/historic-buildings/monuments/kowloon/monuments_131/index.html';
  const close=ring=>[...ring,ring[0]];
  const legacy=new Set(['-4055,12223','-4066,12214','-4068,12216','-4066,12222','-4060,12225','-4064,12230','-4063,12233']);
  const legacyPath='M-4055,12223l-11,-9 -2,2 2,6 6,3 -4,5 1,3z';
  function replaces(east,south,height,base){
    if(Math.abs(height-16)>.005||Math.abs(east+4063.142857)>.005||
       Math.abs(south-12223.285714)>.005||base.length!==legacy.size)return false;
    // Vertex identity is exact in the packet's integer grid; neither a box
    // cutout nor a tolerance that could remove an adjoining building.
    const got=new Set(base.map(([x,,z])=>Math.round(x/.022)+','+Math.round(z/.022)));
    return got.size===legacy.size&&[...got].every(p=>legacy.has(p));
  }
  function chart(surveyName,style,paths){
    if(surveyName!=='station-9-12'||style!=='shatin-low')return paths;
    return paths.replace(legacyPath,'');
  }
  const between=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
  const mix=(p,t)=>between(p,anchor,t);
  const rounded=[];
  for(const [i,p] of survey.ring.entries()){
    // Short curved corner articulation inside the measured upper outline.
    if(i===5||i===6){
      const a=between(p,survey.ring[i-1],.31),b=between(p,survey.ring[i+1],.31);
      for(let j=0;j<=6;j++){
        const t=j/6;rounded.push({p:between(between(a,p,t),between(p,b,t),t),street:true});
      }
    }else rounded.push({p,street:i>=2&&i<=8});
  }
  const profile=rounded.map(x=>x.p),street=rounded.filter(x=>x.street).map(x=>x.p);
  const styles={'lui-seng-chun-footprint':['#969589',.003,0]};
  const data={[id]:{bounds:[-4069,12213,-4054,12234],
    areas:[['lui-seng-chun-footprint',[close(survey.ring)]]],lines:[],points:[],trees:[],
    chartRoofPlan:[{oid:survey.oid,rings:[close(survey.ring)],fill:'#555f59'},
      {oid:'flat-roof',rings:[close(profile.map(p=>mix(p,.073)))],fill:'#b9b9aa'}]}};
  function fixtures(put){
    const add=(face,ink)=>put(face,ink,.013,anchor);
    const at=(p,y)=>[p[0],y,p[1]];
    const cream='#e0d5ba',shadow='#beb39a',granite='#97948a',glass='#516563',rear='#a7a89d';
    const wall=(a,b,lo,hi,c)=>add([at(a,lo),at(b,lo),at(b,hi),at(a,hi)],c);
    const shell=(ring,lo,hi,ink)=>ring.forEach((p,i)=>wall(p,ring[(i+1)%ring.length],lo,hi,ink));
    function cap(ring,height,ink){
      // Horizontal scan strips fill the surveyed plan's concave notch safely.
      const levels=[...new Set(ring.map(p=>p[1]))].sort((a,b)=>a-b);
      for(let k=1;k<levels.length;k++){
        const lo=levels[k-1],hi=levels[k],mid=(lo+hi)/2;
        const edges=ring.flatMap(([x,z],i)=>{
          const [xx,zz]=ring[(i+1)%ring.length];
          return ((z<=mid&&mid<zz)||(zz<=mid&&mid<z))?
            [v=>x+(xx-x)*(v-z)/(zz-z)]:[];
        }).sort((a,b)=>a(mid)-b(mid));
        for(let i=1;i<edges.length;i+=2){
          const a=edges[i-1],b=edges[i];
          add([[a(lo),height,lo],[b(lo),height,lo],[b(hi),height,hi],[a(hi),height,hi]],ink);
        }
      }
    }
    const levels=[4.20,8.02,11.81,15.51];
    // Street glazing sits behind the stacked verandahs; the other elevations
    // stay quiet instead of extrapolating proposals about the rear adaptation.
    for(let i=0;i<profile.length;i++){
      const a=rounded[i],b=rounded[(i+1)%profile.length];
      const streetSide=a.street&&b.street;
      wall(streetSide?mix(a.p,.19):a.p,streetSide?mix(b.p,.19):b.p,-.85,15.54,streetSide?glass:rear);
    }
    for(const [i,level] of levels.entries()){
      const main=i===3?cream:'#d6cbb4';
      shell(profile,level-.31,level,main);
      shell(profile.map(p=>mix(p,.019)),level-.47,level-.31,shadow);
      cap(profile,level,main);
    }
    shell(profile.map(p=>mix(p,.025)),15.51,16,cream);

    const dist=[0];
    for(let i=1;i<street.length;i++)dist.push(dist[i-1]+Math.hypot(street[i][0]-street[i-1][0],street[i][1]-street[i-1][1]));
    const length=dist.at(-1);
    const front=s=>{
      const x=Math.min(length,Math.max(0,s));
      let i=1;while(dist[i]<x)i++;
      return between(street[i-1],street[i],(x-dist[i-1])/(dist[i]-dist[i-1]));
    };
    const columns=Array.from({length:8},(_,i)=>.52+(length-1.04)*i/7);
    function pier(centre,width,depth,lo,hi,ink){
      const a=front(centre-width/2),b=front(centre+width/2),c=mix(b,depth),d=mix(a,depth);
      for(const [p,q] of [[a,b],[b,c],[c,d],[d,a]])wall(p,q,lo,hi,ink);
    }
    for(const s of columns){
      pier(s,.43,.10,-.88,3.75,granite);
      pier(s,.50,.105,.05,.30,'#b2ac9f');
      pier(s,.50,.10,3.54,3.78,cream);
      for(let i=0;i<3;i++){
        const y=levels[i],top=levels[i+1];
        pier(s,.36,.082,y,top-.40,cream);
        pier(s,.48,.085,top-.69,top-.40,'#e5dbc5');
        pier(s,.43,.09,y,y+.34,shadow);
      }
    }
    // Urn-like balusters on the first two levels; the top enclosed verandah has
    // a solid low parapet. Their spacing here is intentionally schematic.
    for(let j=1;j<street.length;j++){
      const a=street[j-1],b=street[j];
      for(const y of levels.slice(0,2)){
        wall(a,b,y+.01,y+.15,shadow);
        wall(a,b,y+.85,y+1.01,cream);
      }
      wall(a,b,11.82,12.71,cream);
    }
    for(let i=1;i<columns.length;i++)for(let j=1;j<6;j++){
      const u=columns[i-1]+(columns[i]-columns[i-1])*j/6;
      for(const y of levels.slice(0,2)){
        pier(u,.088,.035,y+.15,y+.84,cream);
        pier(u,.13,.046,y+.34,y+.59,cream);
      }
    }
    // Conserved exterior plaque suggested by a plain raised panel, not copied lettering.
    pier(length*.49,1.78,.038,15.80,16,'#e6d6b7');
  }
  return {site,source,survey,data,styles,fixtures,replaces,chart};
})();
if(typeof module!=='undefined')module.exports=HarbourLuiSengChun;
