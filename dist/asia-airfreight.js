/* Asia Airfreight Terminal exterior models. Points use [east, height above base, south]
   in metres. put(face, hexColour, worldLift, [east,south]) uses one terrain sample per site.
   Footprints are the Lands Department Building layer simplified to 2 m, with pre-triangulated
   caps to preserve concave edges. Roof divisions and façade proportions are photo estimates. */
const HarbourAsiaAirfreight=(()=>{
  'use strict';
  const sources={
    survey:'https://portal.csdi.gov.hk/csdi-webpage/dataset/landsd_rcd_1637211194312_35158',
    imagery:'https://portal.csdi.gov.hk/csdi-webpage/apidoc/ImageryMapAPI',
    t1:'https://www.aedas.com/en/project/asia-airfreight-terminal-1-hong-kong-international-airport/',
    operator:'https://www.aat.com.hk/en/press-release/re-commencement-operations-aat-terminal-1',
    t2:'https://www.aat.com.hk/sites/aircargo/files/styles/home_banner_1200_x_400/public/homepage-banner/field_image/aat_building2.jpg?itok=-lRUeeQ8'
  };
  const first={ // Lands Department Building OBJECTID 80299
    ring:[[-29210,15289],[-29208,15287],[-29229,15225],[-29231,15225],[-29230,15227],
      [-29265,15238],[-29261,15252],[-29253,15249],[-29240,15288],[-29257,15294],
      [-29282,15218],[-29161,15176],[-29153,15197],[-29013,15149],[-28986,15226],
      [-28989,15226],[-28985,15232],[-28989,15236],[-28992,15237],[-28992,15227],
      [-29051,15248],[-29048,15256],[-29057,15257],[-29059,15251],[-29130,15275],
      [-29128,15281],[-29136,15287],[-29136,15277],[-29198,15299],[-29194,15299],
      [-29192,15306],[-29195,15307],[-29201,15306],[-29200,15299],[-29206,15301]],
    cap:[[33,34,0],[33,0,1],[33,1,2],[3,4,5],[6,7,8],[6,8,9],[6,9,10],[10,11,12],
      [12,13,14],[12,14,15],[15,16,17],[15,17,18],[15,18,19],[20,21,22],[20,22,23],[20,23,24],
      [24,25,26],[24,26,27],[28,29,30],[28,30,31],[28,31,32],[28,32,33],[28,33,2],[5,6,10],
      [10,12,15],[10,15,19],[10,19,20],[20,24,27],[27,28,2],[3,5,10],[20,27,2],[2,3,10],
      [2,10,20]]
  };
  const second={ // Lands Department Building OBJECTID 262030
    ring:[[-28919,15330],[-28910,15356],[-29200,15456],[-29242,15337],[-28975,15245],
      [-28943,15338]],
    cap:[[5,0,1],[5,1,2],[5,2,3],[5,3,4]]
  };
  const office={ // Lands Department Building OBJECTID 192012
    ring:[[-29165,15417],[-29167,15410],[-29174,15412],[-29199,15341],[-29192,15338],
      [-29194,15332],[-29184,15329],[-29155,15414]],
    cap:[[6,7,0],[6,0,1],[6,1,2],[2,3,4],[4,5,6],[4,6,2]]
  };
  const hall={ // Lands Department Building OBJECTID 177917
    ring:[[-29145,15410],[-29151,15393],[-28989,15337],[-28983,15354]],
    cap:[[2,3,0],[2,0,1]]
  };

  const terminals={
    'asia-airfreight-terminal-1':{point:[-29128,15225],ring:first.ring},
    'asia-airfreight-terminal-2':{point:[-29085,15350],ring:second.ring}
  };
  function shell(shape,low,high,side,roof,emit){
    const roofPoint=i=>[shape.ring[i][0],high,shape.ring[i][1]];
    for(const [i,a] of shape.ring.entries()){
      const j=(i+1)%shape.ring.length,b=shape.ring[j];
      emit([[a[0],low,a[1]],[b[0],low,b[1]],roofPoint(j),roofPoint(i)],side);
    }
    for(const triangle of shape.cap)emit(triangle.map(roofPoint),roof);
  }

  // The two halls share a long axis parallel to Chun Ping Road. u increases ENE and v SSE.
  function drawing(site,origin,put){
    const angle=Math.atan2(-92,267),c=Math.cos(angle),s=Math.sin(angle);
    const world=(u,h,v)=>[origin[0]+u*c-v*s,h,origin[1]+u*s+v*c];
    const local=([east,south])=>{
      const dx=east-origin[0],dz=south-origin[1];
      return [dx*c+dz*s,-dx*s+dz*c];
    };
    const emit=(face,ink)=>put(face,ink,.012,site.point);
    const panel=(points,ink)=>emit(points.map(([u,h,v])=>world(u,h,v)),ink);
    const top=(u,v,U,V,h,ink)=>panel([[u,h,v],[U,h,v],[U,h,V],[u,h,V]],ink);
    function box(u,v,U,V,low,high,side,roof){
      for(const [a,b] of [[[u,v],[U,v]],[[U,v],[U,V]],[[U,V],[u,V]],[[u,V],[u,v]]])
        panel([[a[0],low,a[1]],[b[0],low,b[1]],[b[0],high,b[1]],[a[0],high,a[1]]],side);
      if(roof)top(u,v,U,V,high,roof);
    }
    return {emit,local,panel,top,box};
  }

  // A barrel roof extruded along either local axis. The end wall follows the same crown.
  function vault(d,acrossV,start,end,near,far,count,base,eaves,rise){
    const width=(end-start)/count;
    const pt=(across,h,along)=>acrossV?[along,h,across]:[across,h,along];
    const profile=t=>eaves+4*rise*t*(1-t);
    const shades=['#b8c5c8','#c8d3d4','#d3dcda','#cad5d5','#bbc8cb','#aab9be'];
    for(let i=0;i<count;i++){
      const a=start+i*width,b=a+width;
      for(const edge of [a,b])d.panel([pt(edge,base,near),pt(edge,eaves,near),pt(edge,eaves,far),pt(edge,base,far)],'#c2cdce');
      for(let j=0;j<shades.length;j++){
        const t=j/shades.length,T=(j+1)/shades.length,x=a+width*t,X=a+width*T;
        d.panel([pt(x,profile(t),near),pt(X,profile(T),near),pt(X,profile(T),far),pt(x,profile(t),far)],shades[j]);
        for(const v of [near,far])
          d.panel([pt(x,base,v),pt(X,base,v),pt(X,profile(T),v),pt(x,profile(t),v)],'#526770');
      }
      // Small grey roof lights follow the crowns visible in the architect's aerial.
      for(let v=near+8;v+4<far;v+=24){
        const u=a+width*.47,h=profile(.5)+.045;
        d.panel([pt(u,h,v),pt(u+width*.09,h,v),pt(u+width*.09,h,v+3),pt(u,h,v+3)],'#899a9b');
      }
    }
  }

  function terminalOne(d){
    // The single survey record has a 13.2 m height and no separate vault geometry.
    // The two higher banks of vaults are estimated from Aedas' exterior photograph.
    shell(first,0,10.8,'#b8c3c6','#bfc9c8',d.emit);
    vault(d,true,24,90,49,125,3,10.8,11.1,2.1);
    vault(d,true,24,41,125,274,1,10.8,11.1,2.1);
    vault(d,true,41,90,203,274,2,10.8,11.1,2.1);
    d.box(2,1.5,126,22.1,10.8,19,'#b8c1c4');
    vault(d,false,2,126,1.5,22.1,8,19,20.2,2.2);
    d.box(125,42,203,91,10.8,19.8,'#bdc6c8');
    vault(d,false,125,203,42,91,5,19.8,21.1,2.3);

    const uv=first.ring.map(d.local);
    for(const [i,[u,v]] of uv.entries()){
      const [U,V]=uv[(i+1)%uv.length];
      if(v<101||V<101||u-U<25)continue;
      // Glazed south frontage between the four projecting end and stair towers.
      const bays=Math.round((u-U)/7.5);
      const strip=(left,right,low,high,offset,ink)=>{
        const pt=(t,h)=>[u+(U-u)*t,h,v+(V-v)*t+offset];
        d.panel([pt(left,low),pt(right,low),pt(right,high),pt(left,high)],ink);
      };
      strip(.005,.995,.6,3.4,.08,'#5c7075');
      for(let j=0;j<bays;j++)for(const [bottom,top] of [[4.1,6.8],[7.1,9.8]])
        strip((j+.045)/bays,(j+.955)/bays,bottom,top,.13,'#51787e');
      // Thin continuous eave with inclined brackets, seen in the architect's view.
      d.panel([[u,3.9,v],[U,3.9,V],[U,3.5,V+2.7],[u,3.5,v+2.7]],'#d6dede');
    }
    for(const [left,right] of [[49,118],[126,199],[210,270]])
      vault(d,true,91,102,left,right,1,10.8,11.2,1.2);
    for(const [left,right,V] of [[51,55.5,109.8],[120,124.5,109],[201,208,109.6],[271,274,109.5]]){
      d.box(left,95.5,right,V,0,14.1,'#b2bfc3','#ccd2d0');
      for(const low of [3.4,6.9,10.4])
        d.panel([[left+.9,low,V+.09],[right-.6,low,V+.09],[right-.6,low+1.6,V+.09],[left+.9,low+1.6,V+.09]],'#6e858a');
    }
  }

  // Uppercase stroke lettering from the white fascia facing the public street.
  // Polyline glyphs in a four-by-six design grid, used only on the building name.
  const strokes={
    A:[[[0,0],[2,6],[4,0]],[[.7,2],[3.3,2]]],
    S:[[[4,5.7],[1,6],[0,5],[0,4],[1,3.4],[3,2.8],[4,2],[4,1],[3,0],[0,.2]]],
    I:[[[0,6],[4,6]],[[2,6],[2,0]],[[0,0],[4,0]]],
    R:[[[0,0],[0,6],[3,6],[4,5],[4,4],[3,3],[0,3]],[[2,3],[4,0]]],
    F:[[[0,0],[0,6],[4,6]],[[0,3],[3,3]]],
    E:[[[4,6],[0,6],[0,0],[4,0]],[[0,3],[3,3]]],
    G:[[[4,5.5],[3,6],[1,6],[0,5],[0,1],[1,0],[4,0],[4,3],[2.1,3]]],
    H:[[[0,0],[0,6]],[[0,3],[4,3]],[[4,0],[4,6]]],
    T:[[[0,6],[4,6]],[[2,6],[2,0]]],
    M:[[[0,0],[0,6],[2,3],[4,6],[4,0]]],
    N:[[[0,0],[0,6],[4,0],[4,6]]],
    L:[[[0,6],[0,0],[4,0]]]
  };
  function wordmark(d,u,wallV,h){
    for(const c of 'ASIA AIRFREIGHT TERMINAL'){
      for(const path of strokes[c]||[]){
        for(let i=1;i<path.length;i++){
          const [x,y]=path[i-1],[X,Y]=path[i];
          const du=.27*(X-x),dh=.35*(Y-y),length=Math.hypot(du,dh);
          const dx=.095*dh/length,dy=-.095*du/length;
          const p=(x,y,side)=>{
            const a=u+x*.27+side*dx;
            return [a,h+y*.35+side*dy,wallV(a)+.21];
          };
          d.panel([p(x,y,1),p(X,Y,1),p(X,Y,-1),p(x,y,-1)],'#374450');
        }
      }
      u+=c===' '?1:1.62;
    }
  }

  function terminalTwo(d){
    // A street-side podium steps down from the hall and the banded west office.
    shell(second,0,13.6,'#c3ced1','#aab2b3',d.emit);
    // The pale spandrels and recessed bands wrap the podium in the operator's exterior photo.
    for(const [i,[x,z]] of second.ring.entries()){
      const [X,Z]=second.ring[(i+1)%second.ring.length],len=Math.hypot(X-x,Z-z);
      const p=(t,h,off)=>[x+(X-x)*t+(Z-z)*off/len,h,z+(Z-z)*t-(X-x)*off/len];
      const bays=Math.max(1,Math.round(len/14));
      for(const [lo,hi] of [[.65,4.1],[7.3,10.8]]){
        for(let j=0;j<bays;j++){
          const a=(j+.045)/bays,b=(j+.955)/bays;
          d.emit([p(a,lo,.12),p(b,lo,.12),p(b,hi,.12),p(a,hi,.12)],'#54656c');
        }
        d.emit([p(0,hi,.14),p(1,hi,.14),p(1,hi+1.1,.14),p(0,hi+1.1,.14)],'#dce4e2');
      }
    }
    d.box(39,3,279,101.4,13.6,31.8,'#c5cbca','#969e9f');
    for(let u=40;u<272;u+=11){
      // Recessed gallery and thin projecting band below the upper street-facing cladding.
      d.panel([[u,14.2,101.54],[u+10.1,14.2,101.54],[u+10.1,17.9,101.54],[u,17.9,101.54]],'#66787e');
    }
    d.top(39,101.4,279,103,18.05,'#d4dddd');
    // Broad roof strips beside the light roof fields, visible in the LandsD aerial.
    for(const [left,right] of [[61,143],[148,211],[217,273]]){
      d.top(left,9,right,30,31.88,'#869497');
      for(let x=left+2;x<right-1;x+=6)d.top(x,11,x+1.1,28,31.94,'#a7b3b2');
    }
    for(const [left,right] of [[62,82],[209,245],[249,274]])d.top(left,40,right,71,31.86,'#879698');
    // Raised roof volumes traced in the aerial. Smaller roof seams are illustrative.
    for(const [u,U] of [[85,149],[161,207]]){
      d.box(u,41,U,65,31.8,38.2,'#b9c1c3','#d4d8d4');
      for(let x=u+6;x<U;x+=10)d.top(x,42,x+.5,64,38.26,'#a6b1b1');
    }
    shell(office,13.6,43.8,'#aebdc4','#adb7ba',d.emit);
    shell(office,43.8,47.2,'#b6c2c6','#c5ccca',d.emit);
    shell(hall,31.8,47.2,'#c7cdd0','#d6d9d5',d.emit);
    const ext=hall.ring.map(d.local);
    // Local v at the actual south wall varies slightly along the measured outline.
    const [l,r]=[ext[0],ext[3]],at=u=>l[1]+(r[1]-l[1])*(u-l[0])/(r[0]-l[0]);
    const band=(u,U,lo,hi,offset,ink)=>d.panel([[u,lo,at(u)+offset],[U,lo,at(U)+offset],
      [U,hi,at(U)+offset],[u,hi,at(u)+offset]],ink);
    band(l[0],r[0],42.3,46.75,.12,'#3c4a55');
    band(l[0],r[0],38.3,41.7,.14,'#ebeded');
    wordmark(d,92,at,38.85);
    // Blue AAT monogram reduced to its two slanted strokes at map scale.
    const v=at(229)+.27;
    d.panel([[228,38,v],[230.5,41.5,v],[232.7,41.5,v],[230.2,38,v]],'#245386');
    d.panel([[231.1,38,v],[233.6,41.5,v],[235.3,41.5,v],[232.8,38,v]],'#3975ad');

    // Long horizontal glazing runs around the surveyed west office volume.
    for(const [i,[x,z]] of office.ring.entries()){
      const [X,Z]=office.ring[(i+1)%office.ring.length],len=Math.hypot(X-x,Z-z);
      if(len<6)continue;
      const nx=(Z-z)/len,nz=(x-X)/len;
      const p=(t,h)=>[x+(X-x)*t+nx*.13,h,z+(Z-z)*t+nz*.13];
      const bays=Math.max(1,Math.round(len/4.6));
      for(const h of [27.2,31.7,36.2,40.7]){
        for(let j=0;j<bays;j++){
          const a=(j+.035)/bays,b=(j+.965)/bays;
          d.emit([p(a,h),p(b,h),p(b,h+2.35),p(a,h+2.35)],'#607e8e');
        }
      }
    }
    // Rounded white fascia and shadowed recesses of the western podium, exterior only.
    const edge=[[39,4],[17,4],[10,6],[6,11],[4,19],[4,101],[6,109],[11,116],[19,120],[37,120],[39,118]];
    for(const [i,[u,v]] of edge.slice(0,-1).entries()){
      const [U,V]=edge[i+1],len=Math.hypot(U-u,V-v);
      const pt=(t,h)=>[u+(U-u)*t,h,v+(V-v)*t];
      for(const [low,high] of [[13.6,17.8],[19.3,23.3]]){
        d.panel([pt(0,low),pt(1,low),pt(1,high),pt(0,high)],'#52616b');
        d.panel([pt(0,high),pt(1,high),pt(1,high+1.5),pt(0,high+1.5)],'#cfd9da');
        const bays=Math.ceil(len/12);
        for(let j=0;j<bays;j++){
          const a=(j+.03)/bays,b=(j+.13)/bays;
          const post=(t,h)=>{const p=pt(t,h);p[0]-=(V-v)*.09/len;p[2]+=(U-u)*.09/len;return p};
          d.panel([post(a,low),post(b,low),post(b,high),post(a,high)],'#95a4a9');
        }
      }
      if(V!==v){
        const cap=[pt(0,24.8),pt(1,24.8)];
        if(U!==39)cap.push([39,24.8,V]);
        if(u!==39)cap.push([39,24.8,v]);
        d.panel(cap,'#b9c1c2');
      }
    }
  }

  function fixtures(id,put){
    if(id==='asia-airfreight-terminal-1')terminalOne(drawing(terminals[id],[-29282,15218],put));
    if(id==='asia-airfreight-terminal-2')terminalTwo(drawing(terminals[id],[-29242,15337],put));
  }
  return {terminals,fixtures,sources};
})();
if(typeof module!=='undefined')module.exports=HarbourAsiaAirfreight;
