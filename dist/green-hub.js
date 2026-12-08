/* Exterior-only model of Old Tai Po Police Station (Green Hub). */
const HarbourGreenHub=(()=>{
  'use strict';
  const buildings=typeof module==='undefined'?HarbourGreenHubData:require('./green-hub-data.js');
  const id='old-tai-po-police-station';
  const place={id,name:'Old Tai Po Police Station (Green Hub)',point:[-3579,-1259],zoom:36,detailZoom:45,
    bearing:322,tilt:59,lookHeight:2.5,
    detail:'Three single-storey blocks and a lawn make up the former police station, now the Green Hub. Look for the pitched roofs and covered verandahs of the main block. Roof profiles and exterior details are illustrative. Footprints and heights © Hong Kong SAR Government, Lands Department, via the Common Spatial Data Infrastructure (CSDI) Portal.'};
  const source='https://www.amo.gov.hk/en/historic-buildings/monuments/new-territories/monuments_128/index.html';
  const bounds=[-3612,-1282,-3547,-1238];
  const fills={47501:'#abb1a9',47570:'#bcbdb0',48229:'#b7b7ab'};
  const chartRoofPlan=[...buildings].sort((a,b)=>a.top-b.top).map(({oid,outline})=>({oid,rings:[outline],fill:fills[oid]}));
  const styles={'green-hub-footprint':['#a4a491',.003,0]};
  const areas=buildings.map(({outline})=>['green-hub-footprint',[[...outline,outline[0]]]]);
  const data={[id]:{bounds,areas,lines:[],points:[],trees:[],chartRoof:true,chartRoofPlan}};
  function draw(put){
    for(const {oid,wall,roof,outline,anchor} of buildings){
      const main=oid===47501;
      const emit=(face,ink)=>put(face,ink,.012,anchor);
      const at=([x, ,z],y)=>[x,y,z];
      wall.forEach((a,i)=>{
        const b=wall[(i+1)%wall.length];
        emit([at(a,-.55),at(b,-.55),at(b,.40),at(a,.40)],'#b2a88e');
        emit([at(a,.40),at(b,.40),at(b,b[1]-.10),at(a,a[1]-.10)],main?'#e6d4a7':'#ded1af');
        emit([at(a,a[1]-.10),at(b,b[1]-.10),b,a],'#77766a');
      });
      for(const tri of roof)emit(tri,main?'#687672':'#727c75');
      if(!main)continue;
      // The appraisal shows verandahs on the east and south. Posts are
      // indicative, drawn on the exterior face; no internal rooms are modelled.
      for(const [ai,bi] of [[27,28],[30,31]]){
        const a=outline[ai],b=outline[bi],dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);
        const point=(t,y,o)=>[a[0]+t*dx-dz*o/length,y,a[1]+t*dz+dx*o/length];
        const band=(a,b,l,h,offset,ink)=>emit([point(a,l,offset),point(b,l,offset),point(b,h,offset),point(a,h,offset)],ink);
        const bays=Math.round(length/2.7);
        for(let i=0;i<bays;i++){
          const t=i/bays, end=(i+1)/bays;
          band(t+.007,end-.008,.85,2.90,.04,'#696b55');
          band(t+.007,end-.008,.86,1.45,.06,'#a8a98d');
          band(t-.005,t+.006,.41,3.20,.08,'#e8d7ac');
        }
        band(.992,1,.41,3.20,.08,'#e8d7ac');
        band(0,1,3.16,3.38,.06,'#e6d8b4');
      }
    }
  }
  // Existing station-9-9 encodes these exact two generalized roofs. Full
  // integer rings and heights, rather than a radius, identify replacements.
  const generic=new Map([
    ['M-3586,-1273l1,2 3,-1 1,4 8,-3 2,7 6,-2 0,-2 3,0 2,5 -3,0 1,3 2,-1 1,2 -2,1 1,3 -3,0 1,6 -5,2 -2,-4 -9,3 2,8 28,-9 -2,-5 -2,0 -6,-21 2,-1 -2,-6z',162],
    ['M-3591,-1272l1,3 -2,1 1,4 2,-1 8,26 4,-1 -10,-33z',151]
  ]);
  // OID 47570 has a second legacy source: the baked Tai Po chart and terrain
  // tile use the same four rounded corners (one collinear point was dropped).
  const legacyPath='M-3594,-1268l-18,6 3,9 18,-5z';
  const legacy=new Map([[legacyPath,171]]);
  function strip(encoded, fingerprints, matched){
    if(!encoded)return encoded;
    const raw=atob(encoded),v=new DataView(Uint8Array.from(raw,c=>c.charCodeAt(0)).buffer);
    const keep=[];
    for(let start=0;start<raw.length;){
      const h=v.getUint16(start,true),rings=v.getUint16(start+4,true),n=v.getUint16(start+6,true),k=v.getUint16(start+8,true);
      const end=start+10+2*rings+4*n+2*k;
      let discard=false;
      if(rings===1&&((h===162&&n===28)||(h===151&&n===8)||(h===171&&n===4))){
        const p=start+12,pts=Array.from({length:n},(_,i)=>[v.getInt16(p+4*i,true),v.getInt16(p+4*i+2,true)]);
        const d='M'+pts[0].join(',')+'l'+pts.slice(1).map(([x,z],i)=>[x-pts[i][0],z-pts[i][1]].join(',')).join(' ')+'z';
        if(fingerprints.get(d)===h){matched?.add(d); discard=true;}
      }
      if(!discard)keep.push(raw.slice(start,end));
      start=end;
    }
    return btoa(keep.join(''));
  }
  function withoutGeneric(packet){
    const matched=new Set();
    const tiles=packet.tiles.map(tile=>{
      const fields=Object.keys(tile).filter(key=>key==='skyline'||key==='detail');
      return fields.length?{...tile,...Object.fromEntries(fields.map(key=>[key,strip(tile[key],generic,matched)]))}:tile;
    });
    const chart=packet.chart.map(([type,d])=>[type,(d.match(/M[^M]+/g)||[]).filter(path=>type!=='shatin-low'||!matched.has(path)).join('')]);
    return {...packet,tiles,chart};
  }
  function withoutLegacyTile(tile){
    if(tile.bounds.slice(0,4).join(',')!=='-3771,-1577,-2998,-745')return tile;
    return {...tile,detail:strip(tile.detail,legacy)};
  }
  function withoutLegacyChart(style,d){
    return style==='shatin-low'?d.replace(legacyPath,''):d;
  }
  return {id,place,source,buildings,data,styles,draw,withoutGeneric,withoutLegacyTile,withoutLegacyChart};
})();
if(typeof module!=='undefined')module.exports=HarbourGreenHub;
