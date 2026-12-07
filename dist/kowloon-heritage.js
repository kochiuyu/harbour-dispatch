/* Kowloon park fixtures. Horizontal coordinates and heights are metres; put's
   third argument is a park lift in world units, its fourth a level ground anchor.
   Source geometry © HKSAR Government, Lands Department (Building layer)
   https://portal.csdi.gov.hk/csdi-webpage/dataset/landsd_rcd_1637211194312_35158
   Wall and instrument details are interpretations of the public photographs. */
const HarbourKowloonHeritage=(()=>{
  'use strict';
  const towerKey='signal-hill-garden', templeKey='yaumatei-tin-hau-temple';
  const lawnKey='observatory-meteorological-station';
  const anchors={
    [towerKey]:[-3069.70,15390.36],
    [templeKey]:[-3482.20,13874.23],
    [lawnKey]:[-3292,13666]
  };
  const lift=.122;
  const brick='#a45846', granite='#c5bca9', sandstone='#ad9c87', glass='#36454a';
  const tiles='#496b66', ridge='#74918a', ashlar='#9d9d91', wood='#71493c';
  const cream='#e5e2d3', metal='#888d87';

  // at(u,v,h) rotates a local east/south frame into the park metre grid.
  function painter(origin,angle,anchor,put){
    const co=Math.cos(angle),si=Math.sin(angle);
    const at=(u,v,h)=>[origin[0]+u*co-v*si,h,origin[1]+u*si+v*co];
    const face=(vertices,ink)=>put(vertices.map(([u,v,h])=>at(u,v,h)),ink,lift,anchor);
    const band=(ring,next,ink)=>{
      for(let i=0;i<ring.length;i++){
        const j=(i+1)%ring.length;face([ring[i],ring[j],next[j],next[i]],ink);
      }
    };
    const block=(u0,v0,u1,v1,base,top,ink)=>{
      const ring=h=>[[u0,v0,h],[u1,v0,h],[u1,v1,h],[u0,v1,h]];
      band(ring(base),ring(top),ink);face(ring(top),ink);
    };
    const circle=(u,v,h,r,n=12)=>Array.from({length:n},(_,i)=>{
      const a=i*2*Math.PI/n;return [u+r*Math.cos(a),v+r*Math.sin(a),h];
    });
    return {at,face,band,block,circle};
  }

  // Signal Tower, LandsD 3604217478T20050430. Survey shows a chamfered
  // 6 m square, rotated 12 degrees. AMO gives 12.8 m plus the 6.1 m addition.
  // The public exterior has a green domed roof; the old time-ball service ended in 1933.
  // https://www.amo.gov.hk/en/historic-buildings/monuments/kowloon/monuments_109/index.html
  // https://www.amo.gov.hk/en/heritage-trails/maritime-silk-road-trail/theme-2/signal-tower-at-blackhead-point/index.html
  function signalTower(put){
    const anchor=anchors[towerKey];
    const {face,band}=painter(anchor,.207,anchor,put);
    const ring=(r,h,cut=.78)=>[
      [-r+cut,-r,h],[r-cut,-r,h],[r,-r+cut,h],[r,r-cut,h],
      [r-cut,r,h],[-r+cut,r,h],[-r,r-cut,h],[-r,-r+cut,h]
    ];
    const courses=[[0,3.10,granite],[.47,3.10,granite],[.60,2.96,sandstone],
      [4.77,2.96,brick],[4.90,3.07,granite],[5.13,3.07,granite],[5.19,2.94,sandstone],
      [12.50,2.94,brick],[12.80,3.13,granite],[13.00,3.13,granite],
      [13.12,2.88,sandstone],[15.86,2.88,brick],[16.08,3.02,granite],[16.24,3.02,granite]];
    for(let i=1;i<courses.length;i++){
      const [h,r,ink]=courses[i],[low,below]=courses[i-1];
      band(ring(below,low),ring(r,h),ink);
    }
    // The curved metal panels rise from an eight-sided cornice with broad flat sides.
    const dome=[[3.02,16.24],[2.89,16.63],[2.55,17.43],[1.92,18.21],[1.03,18.76]];
    const green=['#6a9f93','#78a99b','#74a497','#66988f','#79aa9f','#719f96','#65968f','#77a699'];
    for(let i=0;i<dome.length;i++){
      const [r,h]=dome[i],a=ring(r,h,.27*r);
      for(let j=0;j<8;j++){
        const k=(j+1)%8;
        if(i===dome.length-1)face([a[j],a[k],[0,0,18.90]],green[j]);
        else{
          const [radius,height]=dome[i+1],b=ring(radius,height,.27*radius);
          face([a[j],a[k],b[k],b[j]],green[j]);
        }
      }
    }
    // Door on the projecting southern face; windows, stone surrounds and bull's-eyes
    // are set on the brick skin so the openings also read at oblique angles.
    for(let side=0;side<4;side++){
      const point=(s,h,d)=>{
        switch(side){
          case 0:return [s,d,h];
          case 1:return [d,-s,h];
          case 2:return [-s,-d,h];
          default:return [-d,s,h];
        }
      };
      const panel=(s,t,S,T,d,ink)=>face([point(s,t,d),point(S,t,d),point(S,T,d),point(s,T,d)],ink);
      function arch(y,r,height,d,ink){
        const curve=Array.from({length:13},(_,i)=>{
          const a=i*Math.PI/12;return point(r*Math.cos(a),y+height*Math.sin(a),d);
        });
        face(curve,ink);
      }
      if(side===0){
        panel(-1.29,.49,1.29,3.80,3.03,granite);
        panel(-.85,.50,.85,3.10,3.05,'#664839');
        panel(-.022,.50,.022,3.10,3.06,'#503d32');
        arch(3.77,1.30,.85,3.04,granite);arch(3.78,.80,.54,3.06,glass);
        arch(4.69,1.57,.77,3.10,sandstone);arch(4.71,1.36,.56,3.11,granite);
      }
      for(const [bottom,top,w] of [[5.36,9.84,1.02],[10.35,12.24,.91]]){
        panel(-w-.19,bottom-.11,w+.19,top+.18,2.965,granite);
        panel(-w,bottom+.10,w,top-.03,2.984,glass);
        panel(-w,bottom+(top-bottom)*.54,w,bottom+(top-bottom)*.54+.08,3.00,sandstone);
        panel(-.04,bottom+.10,.04,top-.03,3.00,sandstone);
        panel(-w-.24,top+.06,w+.24,top+.25,3.01,granite);
      }
      const eye=(radius,d)=>Array.from({length:20},(_,i)=>{
        const a=i*Math.PI/10;return point(radius*Math.cos(a),14.64+radius*Math.sin(a),d);
      });
      face(eye(.89,2.903),sandstone);face(eye(.68,2.925),glass);
      for(const v of [-.23,.23])panel(-.61,14.64+v-.035,.61,14.64+v+.035,2.94,granite);
      for(const s of [-1,1])panel(s*.99-.17,14.53,s*.99+.17,14.75,2.92,granite);
    }
  }

  // Five long axes run east from the public square. Four courtyard rectangles
  // come from the interior rings of the survey, transformed into each hall's frame.
  // The northernmost court has a roof. Dimensions of the eaves and ornaments are approximate.
  // AMO plan KM10414 and AAB architectural appraisal, pp. 3-5:
  // https://www.amo.gov.hk/en/historic-buildings/monuments/kowloon/monuments_126/index.html
  // https://www.aab.gov.hk/filemanager/aab/common/189meeting/aab_17_2019-20-c-en.pdf
  const halls=[
    // Front north corner, depth, frontage, total height, court [front,rear,north,south].
    {id:70666,origin:[-3497.63,13851.49],d:18.68,w:5.56,h:6.6,court:[6.1,10.2,1.2,4.3],covered:true},
    {id:236779,origin:[-3496.38,13858.75],d:22.31,w:9.50,h:7.2,court:[6.13,10.52,2.50,7.01]},
    {id:234614,origin:[-3494.44,13869.87],d:22.32,w:12.91,h:8.2,court:[7.44,12.03,4.11,8.80]},
    {id:234608,origin:[-3491.87,13884.35],d:22.29,w:5.91,h:7.2,court:[5.62,10.81,1.56,4.37]},
    {id:235016,origin:[-3490.02,13894.84],d:22.29,w:6.50,h:7.2,court:[6.31,10.60,1.90,4.40]}
  ];
  const templeYaw=-.17835;
  function temple(put){
    const anchor=anchors[templeKey];
    for(let i=0;i<halls.length;i++){
      const hall=halls[i],{origin,d,w,h,court:[front,back,n,s]}=hall;
      const {face,block}=painter(origin,templeYaw,anchor,put);
      const main=hall.id===234614, eave=main?5.08:4.35;
      const wall='#989c94',fascia='#4b514a', tileEdge='#82a29a';
      // A roof comprises sloping tile fields and two slightly kicked-up eaves.
      // Depth is measured towards the altar; the ridge runs across the frontage.
      function roof(start,end,left,right,low,peak,colour){
        const axis=(start+end)/2;
        const stations=[[start,low+.12],[start+(axis-start)*.33,low+.30],[axis,peak],
          [end-(end-axis)*.33,low+.30],[end,low+.12]];
        for(let j=1;j<stations.length;j++){
          const [a,y]=stations[j-1],[b,Y]=stations[j];
          face([[a,left,y],[b,left,Y],[b,right,Y],[a,right,y]],colour);
          for(const v of [left,right]){
            face([[a,v,low-.03],[b,v,low-.03],[b,v,Y],[a,v,y]],ashlar);
          }
        }
        for(const x of [start,end])face([[x,left,low-.15],[x,right,low-.15],
          [x,right,low+.12],[x,left,low+.12]],tileEdge);
        block(axis-.10,left,axis+.10,right,peak-.04,peak+.10,ridge);
        return axis;
      }
      function opening(x,left,right,bottom,top){
        face([[x,left,bottom],[x,right,bottom],[x,right,top],[x,left,top]],'#413e37');
      }
      // Lower side galleries bridge the front and rear halls. Their inside edges
      // stop exactly at the four surveyed skylit courts.
      block(front,0,back,n,0,eave-.85,wall);
      block(front,s,back,w,0,eave-.85,wall);
      for(const [lo,hi] of [[0,n],[s,w]])roof(front,back,lo,hi,eave-.85,eave-.16,'#607c73');
      if(hall.covered)roof(front,back,n,s,eave-.80,eave-.1,'#637d75');
      else face([[front,n,.11],[back,n,.11],[back,s,.11],[front,s,.11]],'#bcaf98');
      block(back+.16,.13,d-.16,w-.13,0,eave,wall);
      roof(back,d,0,w,eave,h-.12,tiles);
      const porch=main?2.05:1.05;
      block(porch,.13,front-.12,w-.13,0,eave,wall);
      const axis=roof(0,front,0,w,eave,h-(main?1.09:.45),tiles);
      block(.02,.08,.22,w-.08,eave-.22,eave+.06,fascia);
      const doorW=main?2.35:Math.min(1.75,w*.33);
      opening(porch-.02,(w-doorW)/2,(w+doorW)/2,.15,3.16);
      block(porch-.12,(w-doorW)/2-.24,porch+.01,(w+doorW)/2+.24,3.16,3.54,'#806340');
      for(const e of [-1,1]){
        const jamb=w/2+e*(doorW/2+.06);
        block(porch-.12,jamb-.07,porch+.01,jamb+.07,.15,3.18,wood);
      }
      const postLanes=main?[.20,w*.29,w*.71,w-.20]:[.20,w-.20];
      for(const v of postLanes){
        block(.24,v-.13,.61,v+.13,.18,eave-.18,granite);
        block(.18,v-.19,.67,v+.19,.04,.35,sandstone);
        block(.17,v-.20,.68,v+.20,eave-.55,eave-.18,sandstone);
      }
      if(main){
        // Two stone drums/platforms leave the central passage free.
        for(const [lo,hi] of [[.38,w*.29-.22],[w*.71+.22,w-.38]]){
          block(.19,lo,porch,hi,.08,.77,granite);
          block(.10,lo-.05,porch,hi+.05,.70,.83,sandstone);
        }
        // The 1914 Shiwan ridge has a relief panel and two dragons facing a pearl.
        // The jade and ochre reliefs are stylised silhouettes at this scale.
        const y=h-1.09;
        block(axis-.20,.30,axis+.20,w-.30,y+.05,y+.48,'#6a7c72');
        for(let j=0;j<22;j++){
          const v=.60+j*(w-1.2)/22;
          block(axis-.225,v,axis-.195,v+.19,y+.13,y+.33,j%2?'#b7a07a':'#7d9c8c');
        }
        for(const side of [-1,1]){
          const run=[[.08,.79],[.15,.86],[.25,.62],[.34,.73],[.40,.60],[.44,.87]];
          for(let j=1;j<run.length;j++){
            const [v0,h0]=run[j-1],[v1,h1]=run[j];
            const a=w/2+side*w*(.5-v0),b=w/2+side*w*(.5-v1);
            face([[axis-.03,a,y+h0-.1],[axis-.03,b,y+h1-.1],
              [axis-.03,b,y+h1+.11],[axis-.03,a,y+h0+.11]],'#657d70');
          }
        }
        const pearl=Array.from({length:12},(_,j)=>[axis-.04,w/2+.20*Math.cos(j*Math.PI/6),
          y+.89+.20*Math.sin(j*Math.PI/6)]);
        face(pearl,'#c7ad75');
      }
      if(i<halls.length-1){
        // Four lower tiled passage roofs join the five buildings. Use each next
        // frontage's actual north edge for the width of the intervening passage.
        const next=halls[i+1].origin;
        const gapEnd=-(next[0]-origin[0])*Math.sin(templeYaw)+(next[1]-origin[1])*Math.cos(templeYaw);
        const mid=(w+gapEnd)/2;
        for(const edge of [w,gapEnd])face([[.4,edge,3.42],[d-.20,edge,3.42],
          [d-.20,mid,3.88],[.4,mid,3.88]],'#73857b');
      }
    }
  }

  // King's Park station: exterior forms follow Lands Department aerial imagery.
  // The balloon depicts a sounding in progress, as in the Observatory's public photographs.
  function instrumentLawn(put){
    for(const [x,z,r,h] of [[-3328.7,13656.0,3.3,3.1],[-3314.7,13660.9,2.2,2.1]]){
      const anchor=[x,z],{circle,band,face}=painter(anchor,0,anchor,put);
      band(circle(0,0,0,r*.72),circle(0,0,h,r*.72),'#b8b9aa');
      band(circle(0,0,h,r*.72),circle(0,0,h+.15,r),'#d4d4c7');
      for(let i=0;i<4;i++){
        const a=i*Math.PI/9,b=(i+1)*Math.PI/9;
        band(circle(0,0,h+.15+r*Math.sin(a),r*Math.cos(a)),
          circle(0,0,h+.15+r*Math.sin(b),r*Math.cos(b)),i<2?'#d4d7d0':'#e4e5df');
      }
      face(circle(0,0,h+.15+r*Math.sin(4*Math.PI/9),r*Math.cos(4*Math.PI/9)),cream);
    }
    const booth=[-3316.2,13649.1],shed=painter(booth,.23,booth,put);
    shed.block(-2.8,-3.2,2.8,3.2,0,2.7,'#c9c6b5');
    shed.block(-3.12,-3.55,3.12,3.55,2.7,2.96,'#e0dfd1');
    const launch=[-3270,13656],{circle,band,face,block}=painter(launch,0,launch,put);
    const rings=[[7.05,.07],[7.49,.52],[8.05,.95],[8.77,1.14],[9.35,.97],[9.85,.59],[10,.13]];
    for(let i=1;i<rings.length;i++){
      const [h,r]=rings[i],[prev,low]=rings[i-1];
      band(circle(0,0,prev,low),circle(0,0,h,r),i<3?'#be665d':'#df8171');
    }
    face(circle(0,0,10,.13),'#ed9589');
    block(-.035,-.035,.035,.035,4.08,7.05,'#b8b9ac');
    block(-.13,-.12,.13,.12,3.82,4.08,cream);
  }

  // Only these four rectangles survived the original 110 m² district survey
  // filter and bake. Its render key averages ALL ring vertices, including holes.
  // The small tower, northern temple and station domes have no district block.
  const packedTemple=[
    [-3486.0,13861.75,7.2],[-3482.875,13874.5,8.2],
    [-3481.875,13885.5,7.2],[-3479.75,13896.25,7.2]
  ];
  function replaces(east,south,heightMetres){
    if(east < -3487 || east > -3479 || south < 13861 || south > 13897)return false;
    return packedTemple.some(([x,z,h])=>Math.abs(east-x)<.02&&Math.abs(south-z)<.02&&Math.abs(heightMetres-h)<.015);
  }
  function fixtures(key,site,put){
    if(key===towerKey)signalTower(put);
    if(key===templeKey)temple(put);
    if(key===lawnKey)instrumentLawn(put);
  }
  return {anchors,fixtures,replaces};
})();
if(typeof module!=='undefined')module.exports=HarbourKowloonHeritage;

