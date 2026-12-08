/* Exterior-only, roof-height-bounded depiction of the Hong Kong Film Archive. */
const HarbourFilmArchive=(()=>{
  'use strict';
  const survey=typeof module==='undefined'?HarbourFilmArchiveData:require('./film-archive-data.js');
  const id='hong-kong-film-archive', anchor=[1816.5,16622], ring=survey.ring;
  const site={id,name:'Hong Kong Film Archive',point:anchor,zoom:30,detailZoom:47,bearing:265,tilt:68,lookHeight:13.5,
    detail:'The five-storey Film Archive stands on the Sai Wan Ho waterfront. The pale cladding and angular blue-grey corner glazing are stylised. Footprint and height © Hong Kong SAR Government, Lands Department, via CSDI.'};
  const source='https://www.filmarchive.gov.hk/en/web/hkfa/about-us.html';
  const styles={'film-archive-footprint':['#c9c1b8',.003,0]};
  const bounds=[1799,16596,1834,16647];
  const data={[id]:{bounds,areas:[['film-archive-footprint',[[...ring,ring[0]]]]],lines:[],points:[],trees:[],
    chartRoof:true,chartRoofPlan:[{oid:survey.oid,rings:[ring],fill:'#aebbbe'}]}};

  function draw(put){
    const emit=(p,ink)=>put(p,ink,.012,anchor);
    const at=([x,z],h)=>[x,h,z];
    const main=29.6, cap=survey.relativeHeight;
    const inset=ring.map(([x,z])=>[anchor[0]+(x-anchor[0])*.72,anchor[1]+(z-anchor[1])*.72]);
    for(const [i,a] of ring.entries()){
      const j=(i+1)%ring.length,b=ring[j],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
      const point=(t,h,offset)=>[a[0]+t*dx-dz*offset/len,h,a[1]+t*dz+dx*offset/len];
      const panel=(l,r,bot,top,ink,offset=.024)=>emit([point(l,bot,offset),point(r,bot,offset),point(r,top,offset),point(l,top,offset)],ink);
      panel(0,1,-.40,2.3,'#b5ada5',0);
      panel(0,1,2.3,28.8,(i===0||i===10)?'#d7c2bb':'#d3c3b9',0);
      panel(0,1,28.8,main,'#e4dad0',0);
      // Only the publicly photographed sharp corner and its street-side edges
      // get stylised glazing. Unseen side walls do not infer a window grid.
      if(i>=3&&i<=8){
        panel(0,1,2.7,27.9,i<=5?'#648697':'#4c7184');
        for(const h of [5.75,9.9,14.5,19.1,23.7,27.6])
          panel(0,1,h,h+.16,'#c4ccca',.048);
      }
      if(i===0||i===10){
        for(const [x,X] of [[.16,.27],[.44,.67],[.79,.90]])
          for(const [h,H] of [[6,8.4],[14.8,17.1],[23,25.3]])panel(x,X,h,H,i===0?'#5c7176':'#536970');
        panel(0,1,26.7,27.55,'#62777a');
      }
      const c=inset[i],d=inset[j];
      emit([at(c,main),at(d,main),at(d,cap),at(c,cap)],'#d4cbc0');
    }
    for(const face of survey.triangles){
      emit(face.map(i=>at(ring[i],main)),'#c5c4bc');
      emit(face.map(i=>at(inset[i],cap)),'#e0dbd1');
    }
  }

  // The shipped Sai Wan Ho station packet has exactly one independently
  // checked generalized copy of the named building. Match the complete ring,
  // encoded height, and source tile; never remove roofs by proximity.
  const fingerprint='M1830,16626l2,0 0,-4 2,-1 -2,-5 -2,0 -18,-19 -13,13 2,26 10,11 17,-16z';
  function withoutGeneric(packet){
    const tileIndex=packet.tiles.findIndex(t=>t.bounds.slice(0,4).join(',')==='1415,16459,2251,17264');
    if(tileIndex===-1)return packet;
    const tile=packet.tiles[tileIndex];
    if(!tile.detail)return packet;
    const raw=atob(tile.detail),view=new DataView(Uint8Array.from(raw,c=>c.charCodeAt(0)).buffer),keep=[];
    let removed=0;
    for(let at=0;at<raw.length;){
      const h=view.getUint16(at,true),rings=view.getUint16(at+4,true),n=view.getUint16(at+6,true),k=view.getUint16(at+8,true);
      const end=at+10+2*rings+4*n+2*k;
      let exact=false;
      if(h===333&&rings===1&&n===11){
        const p=at+12,coords=Array.from({length:n},(_,i)=>[view.getInt16(p+4*i,true),view.getInt16(p+4*i+2,true)]);
        const d='M'+coords[0].join(',')+'l'+coords.slice(1).map(([x,z],i)=>[x-coords[i][0],z-coords[i][1]].join(',')).join(' ')+'z';
        exact=d===fingerprint;
      }
      if(exact)removed++;else keep.push(raw.slice(at,end));
      at=end;
    }
    const count=packet.chart.reduce((sum,[style,d])=>sum+(style==='shatin-low'?d.split(fingerprint).length-1:0),0);
    if(removed!==1||count!==1)return packet;
    const tiles=packet.tiles.map((t,i)=>i===tileIndex?{...t,detail:btoa(keep.join(''))}:t);
    const chart=packet.chart.map(([style,d])=>[style,style==='shatin-low'?d.replace(fingerprint,''):d]);
    return {...packet,tiles,chart};
  }
  return {id,survey,site,source,styles,data,draw,withoutGeneric};
})();
if(typeof module!=='undefined')module.exports=HarbourFilmArchive;
