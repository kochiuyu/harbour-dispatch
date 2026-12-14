/* Campus positions use the same east/south metre grid as the roads and trains. */
const HarbourCampuses=(()=>{
  const places={
    cuhk:{name:'The Chinese University of Hong Kong',short:'CUHK',bearing:0,tilt:38,detailZoom:4.65,local:'香港中文大學',detail:'University Mall runs east from the University Library on the hillside above University station.'},
    science:{name:'Hong Kong Science Park',short:'Science Park',local:'香港科學園',detail:'The Golden Egg marks the Science Park waterfront at Pak Shek Kok. Your drone uses the nearby harbour pad.'},
    cityu:{name:'City University of Hong Kong',short:'CityU',local:'香港城市大學',zoom:5,detailZoom:4.6,bearing:25,tilt:52,
      detail:'The Kowloon Tong campus of City University of Hong Kong, with Cornwall Street Park beside it. Surveyed building names include Alice Cheng Hall, the Mong Man-wai Building and the Fong Yun-wah Building.'},
    hkbu:{name:'Hong Kong Baptist University',local:'香港浸會大學',zoom:3.4,detailZoom:4,bearing:20,tilt:52,
      detail:'Surveyed roofs, mapped paths and pitches cross the grounds of Hong Kong Baptist University.'},
    polyu:{name:'The Hong Kong Polytechnic University',local:'香港理工大學',recreationSite:true,zoom:14,detailZoom:10,bearing:30,tilt:52,
      detail:'On the Hung Hom campus, compare the library and towers, trace the lettered wings, or explore the open squares. Each dot marks a location on the university’s own campus map.'},
    lingnan:{name:'Lingnan University',local:'嶺南大學',zoom:4.6,detailZoom:4.4,bearing:40,tilt:50,
      detail:'Surveyed roofs, mapped paths and pitches cross the grounds of Lingnan University in Fu Tei.'},
    eduhk:{name:'The Education University of Hong Kong',local:'香港教育大學',zoom:4.2,detailZoom:4.2,bearing:15,tilt:50,
      detail:'Surveyed roofs, mapped paths and pitches cross the grounds of The Education University of Hong Kong.'}
  };
  const regions=[],holes=[];
  function ringBox(key,ring,list){
    const xs=ring.map(p=>p[0]),zs=ring.map(p=>p[1]);
    list.push({key,ring,minX:Math.min(...xs),maxX:Math.max(...xs),minZ:Math.min(...zs),maxZ:Math.max(...zs)});
  }
  for(const [key,place] of Object.entries(places)){
    const geo=CampusGeometry[key];
    Object.assign(place,{x:50+geo.point[0]/87,y:50+geo.point[1]/58,zoom:place.zoom||3.5,campus:key});
    for(const ring of [...geo.buildings,...(geo.mask||[])])ringBox(key,ring,regions);
    for(const ring of geo.holes||[])ringBox(key,ring,holes);
  }
  function insideRing(ring,x,z){
    let inside=false;
    for(let i=0,j=ring.length-1;i<ring.length;j=i++){
      const [ax,az]=ring[i],[bx,bz]=ring[j];
      if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)inside=!inside;
    }
    return inside;
  }
  function buildingCampus(x,z){
    let found=null;
    for(const r of regions){
      if(x<r.minX||x>r.maxX||z<r.minZ||z>r.maxZ)continue;
      if(insideRing(r.ring,x,z)){found=r.key;break}
    }
    if(!found)return null;
    for(const r of holes){
      if(r.key!==found||x<r.minX||x>r.maxX||z<r.minZ||z>r.maxZ)continue;
      if(insideRing(r.ring,x,z))return null;
    }
    return found;
  }
  function footprint(x,z){
    const detail=CUHKArchitecture.sites.find(t=>Math.abs(t.anchor[0]-x)<.05&&Math.abs(t.anchor[1]-z)<.05)||CUHKArchitecture.sites.find(t=>insideRing(t.roof,x,z));
    if(detail)return detail.roof;
    const east=CUHKEast.sites.find(t=>insideRing(t.roof,x,z));
    if(east)return east.roof;
    return regions.find(r=>r.key==='cuhk'&&x>=r.minX&&x<=r.maxX&&z>=r.minZ&&z<=r.maxZ&&insideRing(r.ring,x,z))?.ring;
  }
  return {places,buildingCampus,footprint};
})();

// Tower shafts use the two existing survey footprints. Project the longer tank
// axis along local u, north/south at New Asia and east/west at United College.
const CUHKUpper=(()=>{
  const towers=[
    {id:'cuhk-new-asia-water-tower',x:427,z:1604.5,h:34.7,stem:3.45,span:6.65,depth:4.02,curve:false},
    {id:'cuhk-united-water-tower',x:77.5,z:1591.5,h:32.8,stem:3.48,span:6.08,depth:4.24,curve:true}
  ];
  function local(t,u,v){
    return t.curve?[t.x+u,t.z+v]:[t.x-v,t.z+u];
  }
  function waterTower(t,emit){
    const {x,z,h,stem,span,depth,curve}=t;
    const p=(u,v,y)=>{const [a,b]=local(t,u,v);return [a,y,b]};
    const face=(points,ink)=>emit(points,ink,x,z);
    const level=h-6.5;
    const cast=curve?'#c4c1b5':'#c9bcaa',edge='#e3dbca',joint='#817d73';
    function ring(a,d,y){
      return [p(-a,-d,y),p(-a,d,y),p(a,d,y),p(a,-d,y)];
    }
    function course(a,b,color,flank=color){
      for(let i=0;i<4;i++){
        const j=(i+1)%4;
        face([a[i],a[j],b[j],b[i]],i%2?flank:color);
      }
    }
    function box(u,v,y,w,d,r,color){
      const square=k=>[p(u-w/2,v-d/2,k),p(u-w/2,v+d/2,k),p(u+w/2,v+d/2,k),p(u+w/2,v-d/2,k)];
      const cap=square(y+r);
      course(square(y),cap,color);face(cap,color);
    }
    // The rounded haunch is a quarter ellipse, with a vertical tangent
    // where the shaft meets it and a horizontal tangent at the outer end.
    const begin=curve?level-3.9:level-.12;
    course(ring(stem,depth,-4),ring(stem,depth,begin),cast);
    for(let i=1;i<=(curve?10:1);i++){
      function shoulder(j){
        const a=j/10*Math.PI/2;
        return curve?ring(stem+(span-stem)*(1-Math.cos(a)),depth,begin+3.9*Math.sin(a)):
          ring(j?span:stem,depth,j?level:begin);
      }
      course(shoulder(i-1),shoulder(i),curve?'#a69f90':'#8a8275',cast);
    }
    course(ring(span,depth,level),ring(span,depth,h-.24),cast);
    course(ring(span,depth,h-.24),ring(span,depth,h),edge);
    face(ring(span,depth,h),'#938d80');
    // Shallow formwork seams and two narrow, recessed-looking service strips.
    for(const side of [-1,1]){
      for(let i=2;i<begin-.3;i+=2.45){
        const d=side*(depth+.013);
        face([p(-stem,d,i),p(stem,d,i),p(stem,d,i+.046),p(-stem,d,i+.046)],'#a89e8f');
      }
      for(let i=level+2;i<h-1;i+=2){
        const d=side*(depth+.014);
        face([p(-span,d,i),p(span,d,i),p(span,d,i+.05),p(-span,d,i+.05)],'#a89e8f');
      }
      for(const sign of [-1,1]){
        const a=sign*(curve?1.48:1.18),b=side*(depth+.03);
        box(a,b,.1,.32,.09,level-.1,joint);
        box(a+side*.21,b,.12,.11,.18,level-.12,edge);
      }
      if(!curve)box(0,side*(depth+.09),-.7,1.13,.2,h+.83,'#726b61');
      // Thin guardrails, interrupted by regular uprights.
      for(const dh of [.42,.88]){
        box(0,side*(depth-.16),h+dh,2*span-.3,.08,.08,'#dedfd6');
        box(side*(span-.16),0,h+dh,.08,2*depth-.3,.08,'#dedfd6');
      }
      for(let k=0;k<=5;k++)box((k/5*2-1)*(span-.16),side*(depth-.16),h,.095,.095,.95,'#d5d7ce');
      for(let k=1;k<=3;k++)box(side*(span-.16),(k/2-1)*(depth-.16),h,.095,.095,.95,'#d5d7ce');
      box(side*(span-1.8),-.4,h,1.32,1.42,.2,'#c9c8ba');
    }
    box(0,-1.4,h,1.38,2.1,.52,'#b3ac9e');
  }
  // Sampled south wall of Lands Department object 110401. The first
  // wing turns to the north-east, the second undulates eastwards.
  const glassLine=[[333,1839],[335.72,1836.73],[338.71,1834.74],[341.63,1832.62],
    [344.45,1830.39],[347.18,1828.04],[349.78,1825.56],[352.31,1823],[355.04,1820.64],
    [358.03,1818.65],[361.2,1816.95],[363.64,1814.34],[365.34,1811.17],[368.18,1809.05],
    [371.73,1808.86],[375.28,1809.38],[378.89,1809.42],[382.47,1809.08],[386.02,1808.52],
    [389.61,1808.55],[393.19,1808.95],[396.77,1809.28],[400.37,1809.45],[403.97,1809.41],[409,1809]];
  const baseShape=[[409,1789],[409,1786],[370,1786],[370,1795],[362,1797],[356,1789],[349,1795],
    [350,1797],[319,1821],[321,1822],[314,1828],[320,1836],[318,1837],[323,1844],[332,1837],
    [333,1839],[342,1833],[355,1820],[362,1817],[367,1809],[409,1809],[409,1807],[420,1807],
    [420,1798],[417,1798],[418,1789]];
  function scienceMatch(base,height){
    return base.length===baseShape.length&&Math.abs(height-40.4)<.01&&
      baseShape.every(([x,z],i)=>Math.abs(base[i][0]-.022*x)<.0001&&Math.abs(base[i][2]-.022*z)<.0001);
  }
  const blue=['#154e73','#3685a2','#5eabcd','#346287','#92c5d4','#183e59','#3b8799','#1d628b','#456375'];
  const ember=['#d46333','#ec8a3a','#c5522a','#ac482a'];
  const moss=['#71a94c','#86be49','#386f41','#549258','#b3d667'];
  function panel(c,r){
    const code=(c*23+13*r+7*c*r+Math.floor(c/6))%29;
    if((c>=32&&c<=41&&code%4!==1)||(c===27&&r===4))return moss[(c+3*r)%moss.length];
    if(((c<17&&r>=3||c>=43&&c<54&&r===0)&&code%3!==1)||code===13||c===57&&r<4)return ember[(c+3*r)%4];
    return blue[(code+c+3*r)%blue.length];
  }
  // Local heights are relative to the existing triangulated roof.
  function science(face,box){
    const foot=-28.4,pitch=4.9;
    let col=0;
    for(let k=1;k<glassLine.length;k++){
      const [x,z]=glassLine[k-1],[x1,z1]=glassLine[k],dx=x1-x,dz=z1-z;
      const pt=(q,h)=>[x+dx*q,h,z+dz*q];
      function band(a,b,lo,hi,ink,material=0){
        face([pt(a,lo),pt(b,lo),pt(b,hi),pt(a,hi)],ink,material);
      }
      // Close the small gap between the fine survey curve and the reduced roof.
      const oldZ=u=>{
        const j=baseShape.findIndex(([v],i)=>i>15&&v>=u);
        const [ax,az]=baseShape[j-1],[bx,bz]=baseShape[j];
        return az+(u-ax)*(bz-az)/(bx-ax);
      };
      const cap=h=>[[x,h,oldZ(x)],[x,h,z],[x1,h,z1],[x1,h,oldZ(x1)]];
      face(cap(-.026),'#b6b9b4');
      band(0,1,-58,foot-3.6,'#cbc9bd');
      band(0,1,foot-3.6,foot-.9,'#495355');
      band(0,1,foot-.9,foot,'#e5e2d6');
      for(let i=0;i<5;i++){
        const lo=foot+pitch*i;
        band(0,1,lo,lo+.27,'#c2cbd0');
        band(0,1,lo+.27,lo+.39,'#314453');
      }
      const n=Math.max(1,Math.round(Math.hypot(dx,dz)/.97));
      for(let i=0;i<n;i++,col++){
        const a=i/n,b=(i+.92)/n;
        for(let row=0;row<5;row++){
          const lo=foot+pitch*row;
          band(a,b,lo+.39,lo+pitch,panel(col,row),58);
          band(b,(i+1)/n,lo+.39,lo+pitch,'#233943');
        }
        band(a,b,foot+5*pitch,-2.52,col%4===0?'#7b939d':'#90b1bc',58);
        band(b,(i+1)/n,foot+5*pitch,-2.52,'#465759');
      }
      band(0,1,-2.52,-2.25,'#d7e1de');
      band(0,1,-2.25,0,'#454e53');
    }
    // Plant screens, vent banks and white service cores on the roof.
    for(const x of [375,387,399]){
      box(x,1796,0,7.8,8,.76,'#747e82','#b3bab9');
      for(let j=-2;j<=2;j++)box(x+j*1.4,1796,.76,.72,7,.22,'#667375');
    }
    for(const x of [337,346,355])box(x,1817-(x-337)*.76,0,5.4,5.3,.89,'#80888a','#c7c9c5');
    box(413,1801,0,7,9,.5,'#6d7979','#c4cbc6');
    box(414,1796,.5,1.5,2.3,1.08,'#bab98c');
  }
  function chart(shape){
    for(const t of towers){
      const rect=(u,v,a,b,ink)=>{
        const pts=[[u-a,v-b],[u-a,v+b],[u+a,v+b],[u+a,v-b]].map(([x,z])=>local(t,x,z));
        shape('path',ink,{d:'M'+pts.map(q=>q.join(' ')).join('L')+'Z','data-cuhk-roof':t.id});
      };
      rect(0,0,t.span,t.depth,'#6e6659');
      rect(0,0,t.span-.33,t.depth-.3,'#ddd5bc');
      rect(0,0,t.stem-.6,t.depth-.4,'#ada58e');
      for(const side of [-1,1])rect(side*(t.span-1.7),-.4,.74,.71,'#8b8574');
    }
    for(let i=1;i<glassLine.length;i++){
      const a=glassLine[i-1],b=glassLine[i];
      const southBand=p=>[p[0]-(p[0]<366?1.2:0),p[1]-2.1];
      const ink=i===2||i===3||i===13?'#df642d':i===10||i===11?'#78b148':blue[(i*4)%blue.length];
      shape('path','none',{d:'M'+southBand(a).join(' ')+'L'+southBand(b).join(' '),stroke:ink,
        'stroke-width':2.45,'data-cuhk-front':'south'});
    }
  }
  return {towers,waterTower,scienceMatch,science,chart};
})();


// Eastern Campus. Survey outlines are east/south metres. The podiums and
// towers have separate levels. Draw each site once in both projections.
const CUHKEast=(()=>{
  const school='cuhk-cheng-yu-tung',hotel='cuhk-hyatt-sha-tin',medical='cuhk-medical-centre';
  // Lands Department building objects. Rings omit their closing point.
  const rings={
    275653:[[645.7,2551.7],[649.7,2563.4],[659.4,2560.1],[653.6,2543.4],[652.3,2540.0],[650.6,2536.7],
      [648.5,2533.6],[646.1,2530.7],[643.5,2528.1],[640.6,2525.8],[637.5,2523.9],[635.6,2522.9],
      [632.8,2521.6],[629.9,2520.4],[626.9,2519.5],[623.9,2518.7],[607.6,2516.1],[612.1,2529.4],
      [613.1,2529.1],[623.8,2531.2],[624.2,2531.3],[624.8,2529.4],[627.1,2530.3],[632.5,2532.7],
      [638.1,2537.0],[640.6,2540.0],[642.0,2542.3],[644.0,2546.7]],
    104442:[[623.8,2531.2],[620.5,2530.4],[613.1,2529.1],[612.1,2529.4],[611.9,2528.7],[611.4,2528.8],
      [608.9,2529.7],[620.9,2564.5],[622.9,2563.8],[623.3,2563.7],[614.3,2537.4],[614.5,2537.3],
      [622.7,2534.5]],
    131747:[[627.1,2530.3],[625.2,2535.3],[632.4,2556.3],[638.1,2554.4],[645.7,2551.7],[644.0,2546.7],
      [642.9,2543.8],[642.0,2542.3],[640.6,2540.0],[639.1,2538.1],[638.1,2537.0],[637.2,2536.2],
      [634.6,2534.1],[632.5,2532.7],[630.0,2531.4]],
    274917:[[627.1,2530.3],[624.8,2529.4],[624.2,2531.3],[623.8,2531.2],[622.7,2534.5],[614.5,2537.3],
      [614.3,2537.4],[623.3,2563.7],[627.1,2574.9],[638.1,2571.1],[642.9,2569.5],[653.0,2566.0],
      [651.9,2562.7],[649.7,2563.4],[648.1,2558.5],[646.6,2554.3],[645.7,2551.7],[638.1,2554.4],
      [632.4,2556.3],[625.2,2535.3]],
    88909:[[678.9,2641.6],[685.5,2640.2],[687.1,2649.9],[722.7,2645.2],[720.9,2633.7],[717.9,2622.1],
      [715.0,2613.5],[711.5,2604.9],[713.6,2603.9],[706.1,2589.5],[697.3,2576.8],[687.4,2565.6],
      [677.3,2556.6],[664.9,2572.6],[667.9,2575.0],[660.8,2583.5],[663.3,2585.6],[657.9,2592.1],
      [660.6,2596.1],[665.8,2601.4],[668.4,2606.9],[671.2,2611.2],[669.4,2612.2]],
    227866:[[693.2,2550.3],[684.0,2550.4],[680.7,2554.6],[677.3,2556.6],[672.7,2557.4],[666.5,2555.6],
      [661.8,2556.2],[662.7,2558.9],[659.4,2560.1],[651.9,2562.7],[653.0,2566.0],[627.1,2574.9],
      [623.3,2563.7],[620.9,2564.5],[608.9,2529.7],[607.7,2530.1],[623.4,2576.2],[624.2,2578.5],
      [625.3,2581.9],[626.3,2587.3],[626.7,2593.3],[626.4,2600.1],[627.3,2612.6],[638.1,2641.8],
      [658.0,2691.3],[731.3,2693.7],[747.6,2585.5],[748.1,2580.2],[747.3,2571.3],[742.6,2559.2],
      [736.2,2551.1],[726.1,2543.9],[713.0,2540.1],[697.7,2537.3]],
    263123:[[646.7,2357.7],[644.5,2359.4],[643.2,2361.5],[628.2,2420.7],[627.3,2424.2],[627.5,2427.0],
      [628.4,2429.2],[629.6,2431.2],[632.0,2433.2],[682.8,2446.0],[749.3,2462.6],[752.0,2462.9],
      [754.5,2462.1],[756.9,2460.1],[758.5,2458.2],[760.5,2452.0],[774.6,2394.7],[773.9,2389.7],
      [772.0,2387.9],[770.5,2387.1],[766.5,2386.2],[767.8,2381.5],[766.0,2381.1],[751.4,2377.2],
      [752.2,2374.3],[745.0,2368.5],[721.6,2361.0],[683.3,2351.6],[676.1,2351.5],[674.3,2358.6],
      [668.4,2357.1],[655.0,2357.0],[649.1,2357.1]],
    328307:[[655.0,2357.0],[639.5,2421.4],[750.7,2449.5],[766.9,2384.8]]
  };
  const sites=[
    {id:school,anchor:[636,2529],roof:rings[275653]},
    {id:hotel,anchor:[692,2597],roof:rings[88909]},
    {id:medical,anchor:[703,2404],roof:rings[328307]}
  ];
  // Match the base map and the Pak Shek Kok and University Station layers.
  // Reject a block if even one of its vertices has moved since the survey bake.
  const blocks=[
    [910,[[660,2594],[668,2587],[663,2583],[671,2577],[668,2575],[679,2556],[681,2558],[688,2563],[695,2569],[701,2577],[709,2588],[717,2602],[713,2604],[717,2614],[720,2623],[722,2632],[723,2643],[690,2651],[687,2640],[681,2641],[670,2611],[674,2608],[667,2600]]],
    [718,[[629,2428],[631,2421],[633,2412],[644,2357],[650,2350],[663,2342],[770,2367],[779,2377],[782,2383],[782,2390],[764,2454],[762,2459],[757,2463],[751,2462],[698,2449],[693,2448],[688,2447],[640,2436],[634,2433],[633,2432]]],
    [510,[[625,2529],[623,2534],[614,2537],[627,2575],[653,2566],[652,2563],[650,2563],[646,2552],[632,2556],[625,2535],[627,2530]]],
    [705,[[650,2563],[659,2560],[654,2543],[650,2535],[643,2527],[627,2519],[608,2516],[612,2529],[624,2531],[625,2529],[635,2534],[641,2540]]],
    [107,[[684,2550],[681,2555],[677,2557],[669,2557],[666,2555],[662,2556],[663,2559],[652,2563],[653,2566],[627,2575],[623,2564],[621,2565],[608,2530],[626,2583],[626,2604],[628,2617],[658,2691],[731,2694],[748,2586],[747,2569],[741,2556],[729,2545],[722,2542],[697,2537],[693,2550]]],
    [653,[[640,2421],[751,2450],[767,2385],[655,2357]]],
    [279,[[613,2529],[609,2530],[621,2565],[623,2564],[614,2537],[623,2534],[624,2531]]],
    [279,[[625,2535],[632,2556],[646,2552],[641,2540],[635,2534],[627,2530]]]
  ];
  function replaces(base,height){
    return blocks.some(([h,r])=>r.length===base.length&&Math.abs(h-height*10)<.01&&
      r.every(([x,z],i)=>Math.abs(x*.022-base[i][0])<1e-5&&Math.abs(z*.022-base[i][2])<1e-5));
  }
  function lerp(a,b,t){return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]}
  function rect(x,z,w,d,angle=0){
    const c=Math.cos(angle),s=Math.sin(angle);
    return [[-1,-1],[-1,1],[1,1],[1,-1]].map(([u,v])=>[x+(u*w*c-v*d*s)/2,z+(u*w*s+v*d*c)/2]);
  }
  function oval(x,z,w,d,n=24){
    return Array.from({length:n},(_,i)=>[x+w*Math.cos(-i*2*Math.PI/n),z+d*Math.sin(-i*2*Math.PI/n)]);
  }
  const pool=[[640,2602],[643,2601],[648,2605],[654,2609],[658,2614],[658.5,2618],
    [657,2620],[655.5,2622],[655,2627],[652,2630],[648,2630],[646,2627]];
  const court=oval(707,2564,11,10);
  const garden=[[631,2615],[642,2641],[656,2678],[675,2669],[683,2655],[675,2638],[667,2628],[661,2632],[651,2636],[644,2632],[637,2607]];
  const drive=[[708,2574],[721,2572],[731,2585],[738,2602],[735,2615],[728,2615],[727,2599],[722,2587]];
  const terrace=[[632,2590],[634,2597],[649,2639],[660,2643],[669,2634],[674,2645],[680,2654],
    [731,2562],[738,2574],[737,2589],[729,2620],[728,2631],[723,2660],[713,2665],[703,2665],[692,2665],[667,2671]];
  const green=oval(707,2564,5.4,4.8);
  const fountain=oval(707,2564,3.8,3.5);
  const shade=[[648.8,2532],[639,2522],[627,2517],[608,2514],[607.4,2510.7],[628,2514],[641,2519.5],[651,2530]];
  const porte=[[679,2558],[686,2564],[694,2571],[700,2579],[706,2588],[711,2585],[705,2576],[697,2567],[690,2561],[682,2555]];
  // Bilinear coordinates keep the clinical tower square to its own surveyed edges.
  const [nw,sw,se,ne]=rings[328307];
  function ward(u,v){return lerp(lerp(nw,ne,u),lerp(sw,se,u),v)}
  const wing=(a,b,c,d)=>[ward(a,c),ward(a,d),ward(b,d),ward(b,c)];
  const wards=[wing(0,.54,0,.43),wing(0,.54,.54,1),wing(.64,1,0,1)];
  const plant=[wing(.075,.18,.1,.34),wing(.25,.45,.1,.29),wing(.32,.53,.59,.77),
    wing(.67,.77,.56,.86),wing(.82,.936,.17,.76)];
  const rooms=[rect(681,2576,11,14,-.7),rect(698,2602,13,28,-.46),rect(705,2630,14,18,-.24)];
  const skylights=[rect(619.5,2523.4,15,5,.16),rect(635,2528.7,11,5,.43),rect(649.7,2545.5,6,13,-.41)];
  function chart(shape){
    function draw(id){
      return (r,ink,edge='#736e68',w=.7)=>shape('path',ink,{d:'M'+r.map(p=>p.join(' ')).join('L')+'Z',
        stroke:edge,'stroke-width':w,'stroke-linejoin':'round','data-cuhk-east':id});
    }
    const h=draw(hotel),s=draw(school),m=draw(medical);
    h(rings[227866],'#dfc7a5');
    h(garden,'#93a876','#7d9565');h(drive,'#afa99b');
    for(const [x,z] of terrace)h(oval(x,z,2.4,2.25,9),'#668960','#517351',.34);
    h(court,'#acaaa0');h(green,'#6e9662');h(fountain,'#68babd','#f5e6c7');
    h(pool,'#44adbf','#fcf8de',2);h(oval(661,2624,2.6,2.6),'#5cbbc7','#f7fcf4');
    h(porte,'#c9ded7');h(rings[88909],'#92c5c0','#335b63',1.4);
    for(const r of rooms)h(r,'#598592','#c7dfd8');
    for(const r of [rings[104442],rings[131747],rings[274917]])s(r,'#d1d5d3');
    s(shade,'#b0c9cf');s(rings[275653],'#ecebe6','#40576b',1.2);
    for(const r of skylights)s(r,'#7393a7','#314f6a',.55);
    m(rings[263123],'#cdd2c6');m(rings[328307],'#728884');
    for(const r of wards)m(r,'#466a7b','#dfe9ee',1.25);
    for(const r of plant)m(r,'#aabfc6','#344861');
    for(let i=0;i<15;i++)m(oval(...ward(.023+i*.067,1.07),1.58,1.52,8),'#638657','#829977',.26);
    m(wing(.54,.64,.23,.77),'#627382');
    m(wing(.555,.625,.78,.97),'#a6bc78');
    for(const [id,r] of [[hotel,rooms],[school,skylights],[medical,plant]]){
      for(const p of r){
        for(const k of [.25,.5,.75]){
          const a=lerp(p[0],p[1],k),b=lerp(p[3],p[2],k);
          shape('path','none',{d:'M'+a.join(' ')+'L'+b.join(' '),stroke:'#dce7e6','stroke-width':.52,'data-cuhk-east':id});
        }
      }
    }
  }
  function draw(id,emit,strips){
    const point=([x,z],h)=>[x,h,z];
    const cap=(ring,h,color)=>strips([[...ring,ring[0]]],ps=>emit(ps.map(p=>point(p,h)),color));
    function shell(ring,low,high,ink,roof){
      for(let i=0;i<ring.length;i++){
        const a=ring[i],b=ring[(i+1)%ring.length];
        emit([point(a,low),point(b,low),point(b,high),point(a,high)],ink);
      }
      if(roof)cap(ring,high,roof);
    }
    // Distances along each side make the mullions vertical even around curves.
    function side(a,b){
      const dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);
      const p=(u,d)=>[a[0]+(u*dx-d*dz)/length,a[1]+(u*dz+d*dx)/length];
      function panel(l,r,lo,hi,ink,d=.05,mat=0){
        const x=p(l,d),z=p(r,d);
        emit([point(x,lo),point(z,lo),point(z,hi),point(x,hi)],ink,mat);
      }
      function fin(u,w,lo,hi,d,ink){
        const left=p(u-w/2,.035),right=p(u+w/2,.035),front=p(u-w/2,d),back=p(u+w/2,d);
        panel(u-w/2,u+w/2,lo,hi,ink,d);
        for(const [a,b] of [[left,front],[back,right]])emit([point(a,lo),point(b,lo),point(b,hi),point(a,hi)],'#929da0');
        emit([point(left,hi),point(front,hi),point(back,hi),point(right,hi)],ink);
      }
      return {length,p,panel,fin};
    }
    function sides(r,fn){r.forEach((a,i)=>fn(side(a,r[(i+1)%r.length]),i))}
    function vents(r,low,n){
      shell(r,low,low+1.65,'#798587','#c4caca');
      for(let i=0;i<n;i++){
        const line=t=>[lerp(r[0],r[1],t),lerp(r[3],r[2],t)];
        const [a,b]=line((i+.12)/n),[c,d]=line((i+.74)/n);
        emit([a,b,d,c].map(p=>point(p,low+1.69)),'#55656d');
      }
    }
    if(id===school){
      const white='#f7f6f2',glass=['#618099','#8cabbc','#536d83','#7291a7','#93abbb'];
      for(const key of [104442,131747,274917]){
        const r=rings[key],top=key===274917?51:27.9;
        shell(r,-4,top,'#d3d4d1','#b6bbb8');
        sides(r,({length:L,panel,fin})=>{
          if(L<8)return;
          for(let h=4;h<top-2;h+=4.2)panel(.5,L-.5,h,h+1.72,'#526b7b',.07,58);
          for(let u=1;u<L;u+=5.7)fin(u,.36,1,top,.29,white);
        });
      }
      const arc=rings[275653];
      shell(arc,-4,70.5,'#e2e1d9','#ced4d6');
      sides(arc,({length:L,panel,fin},i)=>{
        if(i<2||i>=16){
          if(L>5)for(let k=0;k<14;k++)panel(.12,L-.12,4.3*k+5,4.3*k+6.27,'#72818a');
          return;
        }
        const bays=Math.max(1,Math.round(L/3.04));
        // Staggered pairs of white fins rise through alternating double floors.
        for(let j=0;j<bays;j++){
          const a=L*j/bays,b=L*(j+1)/bays;
          const lobby=i>=9&&i<15, end=i>=15||i===2;
          panel(a,b,-3,4.3,'#425e6b',.08,58);
          panel(a,b,4.3,68.7,'#293e4a',.06);
          for(let k=0;k<15;k++){
            const y=4.3+k*4.27;
            if((end&&k<5)||(i===15&&j>=bays-1)){
              panel(a,b,y,y+4.27,white,.1);continue;
            }
            const clear=lobby&&k<5;
            panel(a+.035,b-.035,y+.12,y+(clear?4.27:3.68),clear?'#94b1bc':glass[(i+2*j+3*k)%5],.09,58);
            panel((a+b)/2-.05,(a+b)/2+.05,y,y+4.27,'#414e56',.12);
            panel(a,b,y,y+.12,clear?'#d2dedc':'#84929c',.13);
          }
          for(let k=0;k<8;k++){
            const lo=4.3+k*8.54,hi=Math.min(70.5,lo+8.5);
            if((lobby||end)&&k<3)continue;
            const u=a+(b-a)*(k%2?.18:.57);
            fin(u,.51,lo,hi,.76,white);
            fin(u+.46,.16,lo,hi,.54,'#edece9');
          }
          if(lobby||end)panel(a,b,25.6,29.83,white,.82);
        }
        panel(0,L,3.87,4.33,white,.19);
      });
      for(const [x,z] of [[611,2515],[615,2515.75],[619,2516.3],[623,2516.95],[627,2518.2],[631,2519.6],[635,2521.1],[639,2523.1]]){
        shell(rect(x,z,.38,.45),-1,4,'#909899');
      }
      shell(shade,3.86,4.25,'#637e8c','#c3d6d8');
      for(const [x,z] of [[611,2512],[621,2513.5],[632,2516.7],[641,2521],[647,2527]])
        shell(rect(x,z,.35,.35),-2,3.87,'#677576');
      for(const r of skylights)vents(r,70.5,5);
      return;
    }
    if(id===hotel){
      const stone='#b6a38c',jade='#7fafab',silver='#b4cfcd';
      shell(rings[227866],-5,10.7,stone,'#b9b8af');
      cap(garden,10.75,'#839766');
      cap(drive,10.75,'#919389');
      cap(court,10.76,'#747e80');
      shell(green,10.76,11.38,'#586c41','#618452');
      shell(fountain,11.38,11.58,'#b5b7ae','#4d939e');
      shell(oval(707,2564,.85,.85),11.58,12.73,'#c2dfdf','#f8f8ef');
      shell(pool,10.7,10.99,'#eae6d1','#4eb6c1');
      shell(oval(661,2624,2.6,2.6),10.7,11.2,'#f2e4cf','#64c7d8');
      for(let k=0;k<9;k++){
        shell(rect(637+k*.93,2604+k*3.2,2.2,.83,-.29),10.71,11.03,'#a59580','#f8f9ed');
      }
      for(const [x,z] of terrace){
        shell(oval(x,z,2.8,2.45,8),10.71,11.4,'#93886c','#638652');
        shell(oval(x,z,1.87,1.82,8),11.4,12.68,'#5e794d','#8da560');
      }
      sides(rings[227866],({length:L,panel})=>{
        if(L>9)panel(0,L,10.4,11.2,'#d4c8b1');
        if(L<19)return;
        for(let u=3;u<L-4;u+=9)panel(u,u+5,2.25,4.7,'#59656b',.14,58);
      });
      const tower=rings[88909];
      shell(tower,10.68,101.1,jade,'#abbab9');
      sides(tower,({length:L,panel},i)=>{
        if(L<2)return;
        const glassSide=i>=3&&i<12||i>=14;
        panel(0,L,10.71,16,'#557678',.08,58);
        for(let x=1.8;x<L;x+=2.3)panel(x-.075,x+.075,10.76,16,silver,.17);
        panel(0,L,17,21,'#304753',.09,58);
        panel(0,L,21,22,silver,.15);
        const bays=Math.ceil(L/3.9);
        for(let k=0;k<22;k++){
          const y=22+3.4*k;
          if(!glassSide){
            panel(0,L,y,y+.84,'#659399',.075);
            continue;
          }
          const slit=k>=19;
          panel(0,L,y,y+3.4,'#365960',.07);
          for(let j=0;j<bays;j++){
            const x=j*L/bays,x1=(j+1)*L/bays;
            const tone=(k*7+j*17+i*3+k*j)%23;
            const color=tone===6?'#d7c19d':tone<7?'#71949f':tone<13?'#97b9bf':tone<16?'#3e6877':'#638a99';
            panel(x+.05,x1-.05,y+.11,y+(slit?3.28:2.19),color,.112,58);
            panel(x+.28*(x1-x),x+.28*(x1-x)+.07,y,y+2.16,'#33555f',.15);
          }
          if(!slit){
            panel(0,L,y+2.32,y+3.21,jade,.14);
            panel(0,L,y+3.21,y+3.4,silver,.18);
          }
        }
        panel(0,L,96.8,100.85,'#8fb7b0',.08);
        panel(0,L,100.85,101.1,silver,.09);
      });
      for(const r of rooms)vents(r,101.1,7);
      shell(porte,15.75,16.2,'#4f7779','#d7e5e2');
      for(const [x,z] of [[687,2560],[697,2569],[706,2581]])shell(rect(x,z,.5,.5),10.7,15.78,'#5a6766');
      return;
    }
    if(id!==medical)return;
    const podium=rings[263123],tower=rings[328307];
    const slate='#344360',rim='#d4dee0',pane='#396272';
    shell(podium,-4,10.7,'#c0c4c7','#dcdedb');
    sides(podium,({length:L,panel,fin})=>{
      if(L<20)return;
      for(let h=1;h<10;h+=1.5)panel(.04,L-.04,h,h+.12,'#899599');
      panel(0,L,9.68,10.6,'#759251',.12);
      panel(3,L*.38,-1,6.2,'#4f6269',.14,58);
      for(let x=4;x<L*.38;x+=4.9)fin(x,.51,-1,6.2,.4,rim);
    });
    // Clinical podium, recessed transfer floor and planted setback.
    for(let j=0;j<15;j++){
      const [x,z]=ward(.023+j*.067,1.07);
      shell(rect(x,z,5.5,1.6,.248),10.66,11,'#6b815a','#84a467');
      shell(oval(x,z,.19,.19,5),11,13.2,'#89735e');
      shell(oval(x,z,1.25,1.18,7),12.86,14.08,'#618157','#96af6b');
    }
    shell(tower,10.64,33.5,pane,'#7c9858');
    sides(tower,({length:L,panel,fin},i)=>{
      panel(0,L,18.1,18.68,rim);
      panel(0,L,24.7,25.05,rim);
      panel(0,L,32.98,33.5,rim);
      for(let u=.7;u<L;u+=1.85)fin(u,.15,18.68,32.99,.48,'#bccbcb');
      if(i===1){
        panel(L*.56,L*.73,25.17,32.97,'#665276',.53);
        for(let u=.43*L;u<L*.83;u+=7)fin(u,1.7,10.7,19.14,1.41,'#eff0ea');
      }
      if(i===0){
        panel(0,L*.51,12,24.5,slate,.5);
        for(let h=12;h<24;h+=.6)panel(0,L*.51,h,h+.18,'#b4c0c5',.55);
      }
    });
    const core=wing(.025,.975,.04,.96);
    shell(core,33.5,69.9,'#233744','#646d73');
    sides(core,({length:L,panel})=>{
      for(let h=38;h<68;h+=4.75)panel(0,L,h,h+1.55,'#3f4f61');
    });
    for(const [index,r] of wards.entries()){
      shell(r,36,71.8,pane,'#92a1a8');
      sides(r,({length:L,panel,fin},i)=>{
        const narrow=i%2===0&&index<2;
        const crown=i===1&&index===1||i===0||i===2;
        const n=Math.round(L/1.95);
        for(let k=0;k<n;k++){
          const x=L*k/n,x1=L*(k+1)/n;
          const tint=['#355c6d','#356471','#45737b','#427081','#315064'][(k*3+index)%5];
          panel(x,x1,36.53,crown?64:71.4,tint,.08,58);
          fin(x+.13,.18,36.49,crown?64:71.7,.53,rim);
        }
        panel(0,L,36,36.52,rim,.14);
        panel(0,L,49.67,50.02,'#243c56',.16);
        if(crown){
          panel(0,L,64,71.65,slate,.12);
          for(let u=1;u<L;u+=narrow?8:10)panel(u,u+.12,64,71.65,'#8997a6',.22);
          panel(0,L,63.86,64.15,rim,.27);
        }
        if(index===2&&i===1){
          panel(L*.49,L,48.68,52.7,'#1a3340',.56);
          for(const h of [48.68,52.7])panel(L*.49,L,h,h+.34,rim,.61);
        }
        panel(0,L,71.5,71.8,rim,.32);
      });
    }
    for(const r of plant)vents(r,71.8,9);
    shell(wing(.44,.57,.39,.56),69.9,75.4,'#777e8a','#caddda');
    for(let i=0;i<9;i++)shell(wing(.04+i*.054,.066+i*.054,.77,.82),71.8,72.55,'#677e89','#bcc9ca');
  }
  return {sites,replaces,draw,chart};
})();


// Detail inserts use the same metre grid and ground as the campus guide.
// Each legacy extrusion is identified by height and all its packed vertices.
const CUHKArchitecture=(()=>{
  const sites=[{"id":"cuhk-chung-chi-tang","model":"tang","anchor":[542.5,2053.5],"angle":5.75,"roof":[[564.8,2069.6],[565.2,2065.3],[570.4,2065.7],[572.4,2047.4],[566.9,2046.9],[567.5,2042.0],[520.3,2037.2],[519.8,2042.3],[515.2,2041.7],[513.3,2059.7],[518.1,2060.2],[517.6,2064.8]]},{"id":"cuhk-lo-kwee-seong","model":"pavilion","anchor":[189.3,1805],"angle":0,"roof":[[202.4,1824.0],[202.4,1786.4],[195.6,1786.3],[195.5,1788.7],[183.5,1788.7],[183.5,1790.7],[176.5,1790.7],[176.5,1802.3],[176.5,1810.1],[176.5,1824.0]]},{"id":"cuhk-chinese-studies","model":"courtyard","anchor":[139,1771],"angle":0,"roof":[[162.4,1762.6],[162.4,1762.2],[162.4,1756.8],[149.2,1756.8],[149.2,1755.4],[128.5,1755.3],[128.4,1756.6],[124.8,1756.6],[124.8,1755.3],[116.7,1755.4],[116.8,1775.5],[114.7,1775.4],[114.6,1781.6],[117.2,1781.7],[117.2,1786.9],[162.5,1787.0],[162.5,1783.4]]},{"id":"cuhk-chapel","model":"chapel","anchor":[259,2128.5],"angle":6.5,"roof":[[278.8,2126.2],[277.1,2126.0],[277.8,2120.0],[241.3,2115.6],[238.7,2136.5],[242.8,2137.0],[248.5,2137.7],[275.3,2140.7],[276.1,2134.5],[277.9,2134.5]]},{"id":"cuhk-wu-chung","model":"wu","anchor":[32,1585],"angle":0,"roof":[[37.9,1602.5],[37.9,1595.7],[45.8,1595.8],[45.9,1567.2],[24.3,1567.2],[24.3,1568.4],[18.1,1568.5],[18.0,1602.5]]},{"id":"cuhk-architecture","model":"architecture","anchor":[751.5,2099.7],"angle":-44,"roof":[[765.6,2082.9],[769.6,2079.2],[764.4,2073.8],[765.2,2073.0],[759.9,2067.8],[725.1,2102.2],[730.6,2108.0],[725.3,2113.3],[730.3,2118.5],[724.8,2123.9],[732.7,2132.3],[778.5,2089.1],[770.8,2080.9],[767.1,2084.4]]},{"id":"cuhk-science-centre","model":"science","anchor":[353,1743],"angle":0,"roof":[[342,1736],[342,1730],[345,1724],[359,1730],[359,1721],[364,1721],[364,1729],[369,1722],[371,1723],[375,1726],[377,1732],[377,1737],[377,1742],[374,1746],[370,1750],[363,1743],[364,1753],[361,1752],[359,1752],[359,1743],[345,1748],[343,1743]],"origin":[366,1765]},{"id":"cuhk-morningside","model":"morning","anchor":[603.5,1809.5],"angle":-7.4,"roof":[[598.3,1799.2],[598.9,1803.9],[592.8,1805.8],[594.7,1821.3],[606.8,1817.6],[606.6,1816.1],[607.5,1815.9],[607.6,1817.0],[613.8,1816.3],[611.9,1801.1],[606.4,1801.8],[605.9,1797.9]],"wing":[[605,1794],[614,1792],[627,1786],[643,1773],[639,1769],[638,1770],[633,1764],[626,1771],[611,1779],[599,1782],[583,1782],[581,1795],[598,1795],[598,1799],[606,1798]]},{"id":"cuhk-harmony","model":"harmony","anchor":[564,1518],"angle":4,"roof":[[556,1510],[572,1510],[572,1526],[556,1526]]},{"id":"cuhk-innoport","model":"inno","anchor":[521.5,2446.5],"angle":-15,"roof":[[524.7,2440.2],[521.6,2429.5],[512.1,2432.2],[516.1,2446.5],[514.7,2447.0],[515.7,2450.1],[517.1,2449.7],[521.2,2463.7],[530.6,2460.9],[525.7,2444.0]]},{"id":"cuhk-wu-yee-sun","model":"sun","anchor":[-190.5,1445],"angle":14.5,"roof":[[-230,1463],[-218,1414],[-209,1416],[-211,1424],[-205,1426],[-212,1452],[-179,1461],[-169,1422],[-166,1423],[-163,1415],[-155,1417],[-171,1476],[-180,1474],[-179,1473],[-216,1463],[-217,1466]]},{"id":"cuhk-new-asia-clock","model":"clock","anchor":[518,1557],"angle":0,"roof":[[515.9,1554.9],[520.1,1554.9],[520.1,1559.1],[515.9,1559.1]]},{"id":"cuhk-lee-woo-sing","model":"sing","anchor":[-17.5,1411.5],"angle":0,"roof":[[-63,1446],[-63,1444],[-63,1432],[-49,1433],[-49,1416],[-14,1409],[-13,1380],[-22,1380],[-22,1368],[-1,1368],[-1,1375],[-2,1402],[-2,1417],[22,1419],[22,1429],[20,1430],[19,1432],[19,1438],[18,1441],[16,1445],[12,1448],[-1,1451],[-14,1452],[-35,1452],[-35,1447],[-1,1437],[0,1440],[1,1442],[3,1443],[6,1443],[8,1442],[11,1441],[13,1438],[13,1437],[13,1431],[12,1429],[11,1426],[8,1425],[5,1424],[3,1425],[1,1426],[-1,1429],[-1,1431]]},{"id":"cuhk-amphitheatre","model":"amphi","anchor":[382,1574],"angle":0,"roof":[[370,1562],[394,1562],[394,1586],[370,1586]]},{"id":"cuhk-moore","model":"moore","anchor":[438.5,2065],"angle":-25.5,"roof":[[426.3,2082.6],[462.5,2064.9],[465.3,2070.3],[466.0,2069.8],[466.5,2070.6],[468.0,2069.9],[469.0,2069.2],[470.1,2068.3],[471.0,2067.4],[471.9,2066.4],[472.6,2065.3],[473.2,2064.2],[473.8,2062.9],[474.2,2061.7],[474.5,2060.6],[474.6,2059.1],[474.6,2057.9],[474.5,2056.7],[474.3,2055.4],[474.0,2054.1],[473.0,2052.1],[472.3,2052.4],[471.9,2051.6],[462.5,2055.7],[459.0,2048.2],[462.8,2046.3],[460.3,2040.8],[402.1,2069.0],[411.9,2089.5],[419.1,2086.1]]}];
  const packets=[[15.2,[[18,1602],[18,1567],[20,1567],[46,1567],[46,1596],[38,1596],[38,1602],[20,1602]]],[4.4,[[159,1812],[159,1803],[181,1803],[195,1803],[195,1819],[181,1819],[181,1812]]],[22.8,[[114,1772],[117,1772],[117,1753],[161,1752],[161,1785],[117,1785],[117,1778],[114,1778],[127,1765],[127,1776],[145,1776],[145,1765]]],[50.9,[[599,1804],[593,1806],[595,1821],[607,1818],[607,1816],[614,1816],[612,1801],[606,1802],[606,1798],[598,1799]]],[18.2,[[277,2126],[278,2120],[241,2116],[239,2137],[275,2141],[276,2134],[278,2135],[279,2126]]],[18.9,[[404,1755],[403,1757],[397,1757],[395,1755],[394,1757],[375,1757],[373,1755],[372,1757],[345,1757],[343,1755],[342,1757],[323,1757],[323,1755],[321,1755],[320,1757],[314,1757],[312,1755],[310,1757],[311,1774],[422,1774],[422,1757],[420,1755],[418,1757]]],[6.3,[[565,2065],[570,2066],[572,2047],[567,2047],[568,2042],[520,2037],[520,2042],[515,2042],[513,2060],[518,2060],[518,2065],[565,2070]]],[25.1,[[605,1794],[614,1792],[627,1786],[643,1773],[639,1769],[638,1770],[633,1764],[626,1771],[611,1779],[599,1782],[583,1782],[581,1795],[598,1795],[598,1799],[606,1798]]],[26.2,[[770,2079],[760,2068],[725,2102],[731,2108],[725,2113],[730,2119],[725,2124],[733,2132],[778,2089],[771,2081],[767,2084],[766,2083]]],[18.0,[[342,1736],[342,1730],[345,1724],[359,1730],[359,1721],[364,1721],[364,1729],[369,1722],[371,1723],[375,1726],[377,1732],[377,1737],[377,1742],[374,1746],[370,1750],[363,1743],[364,1753],[361,1752],[359,1752],[359,1743],[345,1748],[343,1743]]],[21.2,[[522,2429],[512,2432],[516,2446],[515,2447],[521,2464],[531,2461]]],[22.9,[[561,1518],[598,1518],[598,1558],[561,1558],[561,1547]]],[25.2,[[-14,1417],[-14,1413],[-14,1409],[-13,1380],[-13,1368],[-1,1368],[-1,1375],[-2,1402],[-2,1417],[-13,1417]]],[36.0,[[-230,1463],[-218,1414],[-209,1416],[-211,1424],[-205,1426],[-212,1452],[-179,1461],[-169,1422],[-166,1423],[-163,1415],[-155,1417],[-171,1476],[-180,1474],[-179,1473],[-216,1463],[-217,1466]]],[16.7,[[-63,1444],[-63,1432],[-49,1433],[-23,1433],[-14,1433],[-14,1445],[-38,1444]]],[29.0,[[-63,1446],[-63,1444],[-63,1432],[-49,1433],[-49,1416],[-14,1409],[-13,1380],[-22,1380],[-22,1368],[-1,1368],[-1,1375],[-2,1402],[-2,1417],[22,1419],[22,1429],[20,1430],[19,1432],[19,1438],[18,1441],[16,1445],[12,1448],[-1,1451],[-14,1452],[-35,1452],[-35,1447],[-1,1437],[0,1440],[1,1442],[3,1443],[6,1443],[8,1442],[11,1441],[13,1438],[13,1437],[13,1431],[12,1429],[11,1426],[8,1425],[5,1424],[3,1425],[1,1426],[-1,1429],[-1,1431]]],[14.5,[[-23,1433],[-22,1415],[-14,1413],[-14,1417],[-13,1417],[-13,1421],[-13,1433],[-11,1433],[-11,1441],[-8,1441],[-8,1445],[-14,1445],[-14,1433]]],[16.1,[[463,2065],[465,2070],[467,2071],[474,2063],[475,2058],[473,2052],[463,2056],[459,2048],[463,2046],[460,2041],[402,2069],[412,2089]]]];
  // The engineering wings share one elevation reference. Their two entrances
  // are four floors apart, even though the terrain grid smooths the hillside.
  const engineeringDatum=[290,1906],deck=26,storey=4.25;
  const shb=[[280,1895],[273,1895],[272,1916],[269,1916],[271,1937],[302,1938],[302,1922],[310,1921],[310,1918],[308,1918],[307,1899],[315,1899],[315,1895],[312,1895],[311,1879],[284,1882],[284,1879],[280,1879]];
  const erb=[[368,1877],[361,1877],[360,1874],[345,1874],[345,1877],[337,1877],[337,1886],[334,1887],[334,1904],[337,1905],[337,1917],[368,1917]];
  sites.push(
    {id:'cuhk-ho-sin-hang',model:'ho',anchor:engineeringDatum,origin:[0,0],datum:engineeringDatum,angle:0,roof:shb},
    {id:'cuhk-mong-engineering',model:'mong',anchor:[352,1896],origin:[0,0],datum:engineeringDatum,angle:0,roof:erb}
  );
  packets.push([55.7,shb],[54.5,erb]);
  // Fingerprint whole source rings. Both levels of detail contain the museum.
  // The shared station podium stays in place below the Yasumoto tower.
  const shawRoof=[[247,1686],[247,1675],[254,1675],[254,1671],[257,1671],[258,1650],
    [268,1650],[268,1647],[294,1647],[294,1659],[301,1659],[301,1677],[297,1677],[297,1688]];
  const chengRoof=[[335,1547],[335,1534],[387,1534],[387,1547]];
  const muRoof=[[401,1506],[433,1506],[433,1537],[401,1538]];
  const artRoof=[[165,1783],[165,1789],[184,1789],[184,1754],[165,1754],[165,1763],[162,1763],[162,1783]];
  const yiaRoof=[[663,2075],[669,2072],[668,2070],[679,2061],[687,2083],
    [690,2090],[696,2105],[690,2112],[691,2114],[681,2124]];
  packets.push([16.2,shawRoof],[11.6,chengRoof],[15.2,muRoof],[67,yiaRoof],[15.5,artRoof],
    [16.8,[[161,1752],[199,1752],[201,1753],[202,1755],[202,1785],[161,1785]]]);
  sites.push(
    {id:'cuhk-shaw-hall',model:'shaw',anchor:[273,1667],angle:0,roof:shawRoof},
    {id:'cuhk-cheng-ming',model:'cheng',anchor:[361.5,1540],angle:0,roof:chengRoof},
    {id:'cuhk-chien-mu',model:'mu',anchor:[417,1522],angle:0,roof:muRoof},
    {id:'cuhk-art-museum',model:'museum',anchor:[173,1772],angle:0,roof:artRoof},
    {id:'cuhk-yasumoto',model:'yasumoto',anchor:[679.5,2092],angle:-21,roof:yiaRoof}
  );
  // The coarse path includes indoor corridors and a second, ground-level
  // crossing. Retain outdoor approaches to the facades in both views.
  const engineeringPaths=new Map([
    ['361,1880,359,1861',[[360.7,1877],[359,1861]]],
    ['318,1889,339,1889',null],
    ['291,1836,291,1886',[[291,1836],[291,1881.2]]],
    ['339,1889,356,1889,357,1904,377,1904',[[368,1904],[377,1904]]],
    ['361,1880,357,1904',null],
    ['318,1889,291,1886',null]
  ]);
  function outdoorPaths(paths){
    const result=[];
    for(const path of paths){
      const [kind,p]=path;
      if(kind!=='path'||p[0][0]<290||p[0][0]>362||!engineeringPaths.has(String(p))){
        result.push(path);continue;
      }
      const approach=engineeringPaths.get(String(p));
      if(approach)result.push([kind,approach]);
    }
    return result;
  }
  // Lands Department outlines in Explorer metres. Caps index the surveyed corners.
  const additions=[
    {"id":"cuhk-ying-lin","model":"ying","anchor":[642.02,2057.71],"angle":0,"roof":[[638,2055],[617,2050],[616,2061],[638,2065],[644,2067],[646,2060],[666,2065],[668,2054],[644,2049],[643,2056]],"h":12.6,"cap":[[0,1,2],[3,4,5],[5,6,7],[5,8,9],[3,0,2],[9,3,5],[8,5,7],[3,9,0]],"floors":4,"front":5,"side":2,"wall":"#e39780","trim":"#fff0dd","survey":30913,"aim":[6.29,2.16]},
    {"id":"cuhk-sports-centre","model":"sports","anchor":[681.03,1841.13],"angle":0,"roof":[[669,1866],[694,1865],[693,1816],[669,1816],[669,1857],[667,1858],[667,1855],[665,1855],[665,1860],[669,1860]],"h":9.4,"cap":[[4,1,2],[2,3,4],[5,6,7],[1,9,0],[5,7,8],[1,4,9],[9,5,8],[5,9,4]],"floors":2,"front":0,"side":2,"wall":"#b9b9b1","trim":"#e7e3d4","survey":246035,"sign":[[90,[[7,1,17,3,21,1,23,5,31,5,39,1,41,1,51,2,67,1,81,1],[7,1,17,1,21,3,27,1,31,2,35,1,37,7,46,13,67,1,81,2],[7,1,17,5,23,1,25,3,31,5,37,1,39,1,41,3,49,2,55,1,62,12,82,2],[7,1,17,1,27,1,31,3,35,1,37,7,47,3,55,2,62,1,67,1,72,2,83,2],[1,13,17,3,21,1,23,5,31,7,39,1,41,3,47,11,62,1,67,1,72,2,80,1,83,2],[6,3,17,2,21,3,27,1,31,1,35,9,57,2,62,1,67,1,72,2,77,2,80,1,86,1],[6,3,16,13,31,6,48,10,62,1,67,1,72,2,77,2,80,1,86,2],[5,2,8,2,16,2,27,2,32,1,35,1,37,7,48,1,56,2,62,12,77,2,80,1,86,2],[5,1,9,1,16,13,32,4,37,2,42,2,48,7,56,2,67,1,77,1,80,1,87,1],[4,2,9,2,23,2,32,4,37,2,42,2,47,2,56,2,67,1,76,2,80,1,85,1,87,2],[3,2,10,2,16,13,32,1,35,1,37,7,47,2,52,6,67,1,76,2,80,1,85,1,87,2],[2,2,11,2,22,1,31,2,35,1,38,2,41,2,47,7,56,2,67,1,76,1,80,1,84,2,88,1],[1,2,12,2,20,3,31,1,33,11,46,2,54,3,67,1,80,6]]],[129,[[1,2,5,2,16,1,41,1,44,1,57,5,82,1,96,4,116,1],[1,2,5,2,44,2,57,2,61,2,82,2,95,2,99,2,116,2],[1,2,5,2,9,4,16,1,18,2,22,2,25,4,31,3,35,4,41,1,43,6,51,2,57,2,64,4,72,3,78,7,86,4,95,1,103,4,109,4,115,4,120,3,124,4],[1,2,5,2,9,2,12,2,16,1,19,1,22,2,25,1,28,2,31,2,34,2,38,1,41,1,44,2,47,2,51,2,57,4,64,2,67,2,71,2,74,2,78,2,82,2,85,2,89,1,94,2,103,1,106,2,109,2,112,2,116,2,120,2,124,1,127,2],[1,2,5,2,9,1,12,2,16,1,19,4,24,6,31,1,35,4,41,1,44,2,48,4,59,3,64,1,68,1,70,2,75,1,78,1,82,2,86,4,94,2,102,6,109,1,112,2,116,2,120,1,123,6],[1,2,5,2,9,1,12,2,16,1,19,4,24,2,31,1,36,4,41,1,44,2,48,4,61,2,64,1,68,1,70,2,75,1,78,1,82,2,87,4,95,1,102,2,109,1,112,2,116,2,120,1,123,2],[1,2,5,2,9,1,12,2,16,1,20,2,25,1,28,1,31,1,34,2,38,2,41,1,44,2,49,2,56,2,61,2,64,2,67,2,71,2,74,2,78,1,82,2,85,2,89,2,95,2,99,2,103,1,106,1,109,1,112,2,116,2,120,1,124,1,127,1],[2,4,9,1,12,2,16,1,20,2,25,4,31,1,35,4,41,1,44,3,49,2,57,5,64,4,72,3,78,1,82,3,86,4,96,4,103,4,109,1,112,2,116,3,120,1,124,4],[49,2,64,1],[47,3,64,1]]]],"aim":[0.44,22.91]},
    {"id":"cuhk-hua-lien","model":"stone","anchor":[526.88,1995.65],"angle":0,"roof":[[529,1993],[528,1993],[527,1994],[526,1994],[525,1994],[524,1994],[524,1993],[504,1991],[504,1990],[501,1990],[500,1995],[502,1995],[502,2001],[522,2004],[524,2004],[525,2004],[526,2004],[528,2004],[529,2004],[531,2003],[532,2003],[534,2002],[554,1993],[550,1984],[530,1992]],"h":9.7,"cap":[[0,1,2],[5,6,7],[7,8,9],[9,10,11],[11,12,13],[17,18,19],[19,20,21],[24,22,23],[21,24,0],[7,9,11],[5,14,4],[2,17,19],[22,24,21],[19,0,2],[13,7,11],[3,16,2],[17,2,16],[0,19,21],[7,13,5],[16,3,15],[4,15,3],[14,5,13],[15,4,14]],"floors":3,"front":12,"side":21,"wall":"#8d9086","trim":"#dbd7c8","survey":29169,"aim":[-8.04,3.7]},
    {"id":"cuhk-staff-quarters-a","model":"screen","anchor":[296.43,2031.79],"angle":0,"roof":[[303,2024],[296,2022],[295,2028],[280,2025],[279,2031],[282,2032],[282,2035],[311,2040],[313,2031],[302,2029]],"h":8.2,"cap":[[0,1,2],[5,3,4],[2,7,9],[7,8,9],[9,0,2],[3,5,2],[7,2,6],[6,2,5]],"floors":2,"front":6,"side":2,"wall":"#dfcfca","trim":"#f5e9cd","survey":273212,"aim":[0.04,3.43]},
    {"id":"cuhk-leung-hung-kee","model":"leung","anchor":[488.29,1584.62],"angle":0,"roof":[[510,1564],[503,1564],[503,1558],[503,1557],[502,1557],[502,1556],[501,1556],[501,1555],[500,1555],[499,1555],[498,1555],[497,1556],[497,1557],[496,1558],[496,1564],[479,1564],[479,1567],[471,1567],[471,1575],[465,1575],[465,1592],[466,1592],[465,1609],[492,1609],[492,1603],[501,1603],[501,1598],[504,1598],[504,1595],[501,1595],[501,1592],[510,1592],[510,1590],[515,1590],[515,1573],[510,1573]],"h":19.1,"cap":[[2,3,4],[4,5,6],[6,7,8],[9,10,11],[1,13,14],[14,15,16],[16,17,18],[21,19,20],[24,22,23],[24,25,26],[26,27,28],[30,31,32],[32,33,34],[35,0,1],[13,2,4],[6,8,9],[9,11,12],[30,16,18],[19,21,18],[22,24,21],[29,26,28],[35,32,34],[12,4,6],[6,9,12],[24,18,21],[26,29,24],[32,35,30],[13,4,12],[30,18,24],[24,29,30],[14,35,1],[2,13,1],[16,30,14],[35,14,30]],"floors":4,"front":22,"side":21,"wall":"#c6c7c0","trim":"#eaebe6","survey":164535,"aim":[-7.54,18.77]},
    {"id":"cuhk-esther-lee","model":"esther","anchor":[409.46,2357.61],"angle":0,"roof":[[433,2386],[421,2363],[423,2362],[419,2356],[420,2356],[411,2338],[410,2339],[406,2332],[404,2334],[398,2322],[385,2329],[388,2335],[387,2335],[400,2359],[401,2359],[410,2375],[409,2376],[419,2393],[425,2390],[428,2395],[428,2396],[429,2396],[430,2396],[430,2395],[430,2394],[429,2391],[429,2390],[430,2390],[430,2389],[430,2388],[430,2387]],"h":36.2,"cap":[[1,2,3],[3,4,5],[6,7,8],[11,9,10],[11,12,13],[15,16,17],[19,20,21],[21,22,23],[19,24,25],[26,27,28],[30,0,1],[6,3,5],[9,11,8],[6,13,14],[15,17,18],[23,19,21],[19,23,24],[26,28,29],[15,30,1],[13,6,8],[13,8,11],[29,18,26],[19,25,18],[18,29,30],[6,14,3],[18,30,15],[18,25,26],[3,14,1],[15,1,14]],"floors":9,"front":16,"side":12,"wall":"#d9a79e","trim":"#f1ddd1","survey":128868,"aim":[3.77,22.32]},
    {"id":"cuhk-kwok-sports","model":"kwok","anchor":[643.98,1842.87],"angle":0,"roof":[[660,1831],[638,1831],[632,1831],[632,1838],[629,1838],[629,1840],[628,1840],[628,1847],[629,1847],[630,1847],[631,1847],[631,1846],[631,1844],[632,1844],[632,1856],[638,1857],[653,1856],[653,1845],[655,1845],[656,1847],[657,1847],[658,1847],[659,1847],[659,1846],[659,1845],[659,1844],[658,1844],[658,1842],[660,1842]],"h":8.9,"cap":[[1,2,3],[3,4,5],[12,6,7],[9,10,11],[13,14,15],[15,16,17],[18,19,20],[21,22,23],[24,25,26],[27,28,0],[13,1,3],[12,7,8],[8,9,11],[13,15,17],[24,20,21],[21,23,24],[17,0,1],[6,12,5],[8,11,12],[27,17,18],[26,20,24],[0,17,27],[13,5,12],[20,26,18],[27,18,26],[5,13,3],[1,13,17]],"floors":3,"front":15,"side":16,"wall":"#acaaa1","trim":"#e5e1d8","survey":246034,"aim":[1.09,9.81]},
    {"id":"cuhk-chiang","model":"chiang","anchor":[633.85,1668.73],"angle":0,"roof":[[635,1661],[635,1662],[634,1662],[634,1661],[630,1662],[628,1661],[627,1662],[624,1662],[624,1663],[624,1667],[625,1669],[627,1669],[627,1670],[625,1671],[626,1677],[627,1678],[631,1676],[632,1677],[634,1675],[636,1678],[638,1677],[641,1675],[641,1674],[644,1673],[643,1667],[641,1660],[638,1660]],"h":29.0,"cap":[[2,3,4],[4,5,6],[6,7,8],[11,9,10],[12,13,14],[14,15,16],[16,17,18],[18,19,20],[20,21,22],[22,23,24],[24,25,26],[26,0,1],[9,6,8],[6,9,11],[12,14,16],[18,20,22],[1,24,26],[6,11,4],[18,12,16],[24,18,22],[4,11,2],[12,18,11],[24,1,18],[11,18,2],[2,18,1]],"floors":9,"front":24,"side":23,"wall":"#f1eee6","trim":"#a0b2be","survey":245645,"aim":[3.99,-2.56]},
    {"id":"cuhk-john-fulton","model":"fulton","anchor":[14.55,1878.64],"angle":0,"roof":[[36,1869],[33,1869],[33,1865],[2,1865],[2,1883],[0,1883],[0,1887],[2,1887],[2,1899],[15,1899],[15,1896],[17,1896],[17,1884],[15,1884],[15,1878],[17,1878],[36,1878]],"h":17.4,"cap":[[15,2,3],[4,5,6],[10,8,9],[10,11,12],[1,16,0],[14,3,4],[4,6,7],[8,10,7],[10,12,13],[16,1,15],[15,3,14],[13,7,10],[2,15,1],[7,13,4],[13,14,4]],"floors":4,"front":2,"side":15,"wall":"#d8d6c4","trim":"#f4f1e9","survey":29170,"aim":[39,17]},
    {"id":"cuhk-staff-club","model":"club","anchor":[327.33,2129.46],"angle":0,"roof":[[328,2143],[329,2141],[335,2141],[338,2120],[331,2119],[332,2117],[324,2116],[323,2119],[319,2119],[317,2138],[321,2138],[321,2142]],"h":10.6,"cap":[[4,2,3],[4,5,6],[10,8,9],[1,11,0],[2,4,1],[4,6,7],[8,10,7],[11,1,10],[10,4,7],[1,4,10]],"floors":2,"front":2,"side":11,"wall":"#dbc6a0","trim":"#9e654d","survey":246412,"aim":[4.22,0.48]},
    {"id":"cuhk-sui-loong-pao","model":"pao","anchor":[133.35,1712.68],"angle":0,"roof":[[121,1723],[145,1724],[146,1702],[121,1702]],"h":15.3,"cap":[[3,1,2],[1,3,0]],"floors":4,"front":0,"side":2,"wall":"#bab1a1","trim":"#ded4be","survey":130602,"aim":[-0.29,8.98]},
    {"id":"cuhk-pi-chiu","model":"pi-chiu","anchor":[198.67,1713.95],"angle":0,"roof":[[226,1724],[226,1723],[238,1723],[238,1722],[246,1722],[246,1706],[180,1705],[180,1704],[174,1704],[174,1705],[152,1705],[152,1714],[151,1714],[151,1718],[152,1718],[152,1722],[221,1723],[221,1724]],"h":14.7,"cap":[[1,2,3],[3,4,5],[6,7,8],[9,10,11],[11,12,13],[6,15,16],[16,17,0],[1,3,5],[6,8,9],[14,11,13],[16,0,1],[16,5,6],[11,14,9],[5,16,1],[15,9,14],[9,15,6]],"floors":4,"front":5,"side":9,"wall":"#d3c7af","trim":"#f1e8cf","survey":80611,"aim":[6.45,-3.8]},
    {"id":"cuhk-yc-liang","model":"liang","anchor":[210.99,1675.27],"angle":0,"roof":[[225,1667],[224,1662],[215,1659],[211,1664],[207,1659],[197,1662],[196,1667],[204,1681],[204,1683],[198,1683],[196,1691],[206,1691],[206,1689],[216,1689],[216,1691],[225,1691],[224,1683],[222,1683],[223,1677],[220,1677]],"h":9.2,"cap":[[3,1,2],[3,4,5],[3,6,7],[12,9,10],[10,11,12],[13,14,15],[15,16,17],[17,18,19],[1,3,0],[6,3,5],[9,12,8],[13,15,17],[0,3,19],[13,7,8],[8,12,13],[13,17,19],[7,19,3],[7,13,19]],"floors":2,"front":12,"side":10,"wall":"#e2ded1","trim":"#fff7e8","survey":23992,"aim":[0.01,7.96]},
    {"id":"cuhk-xuesi","model":"xuesi","anchor":[526.39,1511.71],"angle":0,"roof":[[549,1522],[550,1510],[544,1509],[544,1508],[521,1505],[521,1504],[504,1502],[503,1508],[501,1508],[500,1511],[503,1511],[503,1514],[517,1515],[517,1517],[534,1518],[533,1520]],"h":17.0,"cap":[[0,1,2],[14,3,4],[4,5,6],[10,8,9],[10,11,12],[12,13,14],[14,15,0],[3,14,2],[4,6,7],[8,10,7],[4,12,14],[2,14,0],[12,7,10],[7,12,4]],"floors":5,"front":15,"side":13,"wall":"#d7caba","trim":"#f4eddf","survey":22540,"aim":[7.6,4.83]},
    {"id":"cuhk-hang-seng","model":"hang-seng","anchor":[54.07,1370.09],"angle":0,"roof":[[49,1373],[52,1372],[54,1377],[52,1378],[59,1398],[68,1395],[61,1375],[58,1376],[56,1370],[59,1369],[74,1357],[67,1348],[53,1359],[46,1362],[30,1362],[30,1373]],"h":22.3,"cap":[[2,3,4],[7,5,6],[12,9,10],[10,11,12],[13,14,15],[13,1,8],[5,7,4],[9,12,8],[0,13,15],[2,4,7],[13,8,12],[1,2,7],[1,13,0],[1,7,8]],"floors":6,"front":9,"side":15,"wall":"#d9dddb","trim":"#f7f5e9","survey":258458,"aim":[5.22,-2.98]},
    {"id":"cuhk-tsang-shiu-tim","model":"tsang","anchor":[6.86,1630.07],"angle":0,"roof":[[-4,1636],[-3,1635],[38,1635],[38,1625],[-24,1625],[-24,1635],[-7,1635],[-7,1636],[-7,1637],[-6,1637],[-5,1638],[-5,1637],[-4,1637]],"h":15.0,"cap":[[1,2,3],[6,4,5],[7,8,9],[9,10,11],[11,12,0],[1,4,6],[6,7,9],[9,11,0],[4,1,3],[6,9,0],[0,1,6]],"floors":4,"front":3,"side":1,"wall":"#d6ceb9","trim":"#eee7d3","survey":23815,"aim":[0.04,-1.37]},
    {"id":"cuhk-madam-ho","model":"madam","anchor":[696.78,1958.83],"angle":0,"roof":[[718,1972],[721,1960],[715,1959],[715,1957],[693,1952],[693,1950],[676,1946],[674,1953],[672,1953],[672,1956],[674,1956],[673,1958],[687,1962],[687,1963],[704,1967],[703,1968]],"h":17.5,"cap":[[0,1,2],[14,3,4],[4,5,6],[7,8,9],[10,11,12],[12,13,14],[14,15,0],[3,14,2],[4,6,7],[7,9,10],[4,12,14],[2,14,0],[12,7,10],[7,12,4]],"floors":5,"front":13,"side":11,"wall":"#eee8df","trim":"#8dc7d1","survey":11683,"aim":[-0.83,4.01]},
    {"id":"cuhk-shaw-lecture","model":"theatre","anchor":[-297.63,1424.38],"angle":0,"roof":[[-306,1428],[-306,1429],[-307,1429],[-307,1430],[-307,1431],[-306,1432],[-305,1432],[-301,1433],[-300,1440],[-297,1440],[-296,1443],[-294,1443],[-292,1443],[-286,1441],[-285,1440],[-284,1440],[-283,1440],[-283,1439],[-283,1437],[-280,1436],[-283,1423],[-281,1422],[-284,1418],[-286,1410],[-302,1414],[-303,1409],[-310,1410],[-315,1409],[-319,1424],[-318,1425]],"h":13.0,"cap":[[1,2,3],[3,4,5],[7,8,9],[9,10,11],[9,13,14],[15,16,17],[18,19,20],[20,21,22],[22,23,24],[24,25,26],[26,27,28],[26,0,24],[1,3,5],[12,9,11],[13,9,12],[14,15,17],[24,20,22],[29,26,28],[1,5,6],[18,9,14],[14,17,18],[7,24,0],[0,26,29],[7,1,6],[9,18,7],[24,7,20],[1,7,0],[20,7,18]],"floors":2,"front":27,"side":23,"wall":"#eeeae1","trim":"#7eacbe","survey":108426,"sign":[[105,[[37,1],[2,1,8,1,22,1,32,11,46,5,54,1,67,1,77,2,82,2,86,1,93,2,97,1,100,2],[2,2,7,5,22,1,37,1,41,2,46,2,49,1,51,8,67,1,77,2,81,8,94,1,97,1,100,2],[3,1,5,3,10,2,16,13,31,13,46,2,49,1,51,1,57,2,67,1,76,5,82,2,86,1,91,13],[1,13,22,1,37,1,41,2,46,4,51,1,57,2,67,1,81,8,91,2,102,2],[3,1,6,1,9,1,12,2,22,1,32,11,46,4,53,4,61,13,76,4,82,2,86,1,91,13],[2,2,6,1,9,1,12,2,21,2,37,1,46,4,66,3,80,9,93,2,100,2],[1,2,6,8,16,13,31,13,46,2,49,2,66,3,76,4,81,2,84,2,87,1,93,2,100,2],[1,4,8,4,21,3,46,2,49,10,65,2,68,2,81,7,93,9],[3,2,7,4,12,2,20,2,23,2,32,11,46,2,49,2,53,1,55,2,65,1,69,1,76,4,81,2,84,2,87,1,97,1],[2,2,5,2,10,4,20,2,24,1,32,2,41,2,46,4,52,2,55,2,64,2,69,2,76,2,79,1,81,2,84,2,87,1,92,11],[2,4,19,2,24,3,32,11,46,2,52,2,55,2,58,1,63,2,70,2,76,2,79,10,97,1],[1,2,4,10,17,2,26,2,32,2,41,2,46,2,51,2,55,2,58,1,62,2,71,2,76,4,81,2,87,1,97,1],[16,2,27,2,32,11,46,2,50,2,55,4,61,2,72,2,76,2,79,1,81,2,85,3,91,13],[]]],[158,[[1,5,8,1,34,4,48,1,51,1,76,2,95,1,118,7,126,1,145,1],[1,2,5,2,8,1,33,2,37,2,48,1,51,1,76,2,95,2,120,2,126,1,145,2],[1,2,8,4,15,4,20,2,23,2,27,2,33,1,42,3,48,1,51,1,54,4,60,5,67,4,76,2,83,4,89,4,94,4,99,1,102,2,106,3,110,4,120,2,126,4,133,4,139,4,144,4,149,3,153,4],[1,4,8,2,11,2,15,1,18,1,20,2,23,3,27,1,32,2,41,2,44,2,48,1,51,1,54,1,57,2,60,2,63,2,67,1,70,2,76,2,83,1,86,2,89,2,92,2,95,2,99,1,102,2,106,2,110,1,113,2,120,2,126,2,129,2,133,1,136,2,139,1,142,1,145,2,149,2,153,1,156,2],[3,3,8,1,11,2,16,4,21,1,23,5,32,2,40,2,45,1,48,1,51,1,53,8,63,2,66,6,76,2,82,8,95,2,99,1,102,2,106,1,109,6,120,2,126,1,129,2,132,6,140,4,145,2,149,1,152,6],[5,2,8,1,11,2,15,2,18,2,21,7,33,1,40,2,45,1,48,1,51,1,53,2,59,2,63,2,66,2,76,2,82,2,88,2,95,2,99,1,102,2,106,1,109,2,120,2,126,1,129,2,132,2,139,2,142,2,145,2,149,1,152,2],[0,2,5,2,8,1,11,2,14,2,17,3,21,3,25,2,33,2,37,2,41,2,44,2,48,1,51,1,54,1,57,1,60,2,63,2,67,1,70,1,76,2,83,1,86,1,89,2,92,2,95,2,99,2,102,2,106,1,110,1,113,1,120,2,126,1,129,2,133,1,136,1,138,2,141,3,145,2,149,1,153,1,156,1],[1,5,8,1,11,2,15,5,22,2,25,2,34,4,42,3,48,1,51,1,54,4,60,5,67,4,76,6,83,4,89,4,95,3,99,5,106,1,110,4,120,2,126,1,129,2,133,4,139,5,145,3,149,1,153,4],[60,2,63,2],[60,4]]]],"aim":[-14.53,-5.91]},
    {"id":"cuhk-ming-hua","model":"ming","anchor":[608.38,1970.5],"angle":0,"roof":[[634,1982],[638,1973],[639,1972],[638,1972],[637,1971],[636,1972],[620,1965],[619,1964],[618,1964],[616,1963],[615,1963],[615,1961],[613,1960],[611,1960],[609,1960],[607,1959],[607,1962],[605,1962],[604,1962],[603,1962],[601,1963],[582,1968],[581,1966],[579,1967],[582,1979],[604,1973],[605,1972],[607,1972],[608,1972],[610,1972],[611,1972],[613,1973],[614,1974],[615,1974]],"h":14.4,"cap":[[1,2,3],[3,4,5],[6,7,8],[8,9,10],[10,11,12],[14,15,16],[18,19,20],[21,22,23],[20,25,26],[31,32,33],[5,0,1],[1,3,5],[31,8,10],[10,12,13],[13,14,16],[26,18,20],[21,23,24],[0,5,33],[33,5,6],[10,13,16],[18,26,17],[25,21,24],[8,33,6],[33,8,31],[17,26,16],[21,25,20],[31,10,30],[27,16,26],[16,30,10],[28,16,27],[30,16,29],[29,16,28]],"floors":4,"front":24,"side":33,"wall":"#dcac90","trim":"#f7e9d9","survey":9599,"aim":[-5.54,1.98]},
    {"id":"cuhk-health-centre","model":"health","anchor":[584.21,1756.09],"angle":0,"roof":[[609,1739],[598,1741],[599,1746],[589,1748],[589,1747],[551,1754],[554,1769],[589,1762],[590,1768],[606,1765],[605,1759],[613,1758]],"h":9.8,"cap":[[0,1,2],[3,4,5],[5,6,7],[7,8,9],[2,11,0],[3,5,7],[7,9,10],[11,2,10],[2,3,7],[7,10,2]],"floors":3,"front":4,"side":6,"wall":"#e4e1d3","trim":"#78a69c","survey":139392,"aim":[-12.22,-4.81],"datum":[569,1744]},
    {"id":"cuhk-tin-ka-ping","model":"tin","anchor":[2.5,1739.5],"angle":0,"roof":[[13,1722],[-8,1722],[-8,1757],[13,1757]],"h":43,"cap":[[0,1,2],[2,3,0]],"floors":11,"front":2,"side":3,"wall":"#cfc9bd","trim":"#889599","survey":246032,"aim":[0.0,6.12]},
    {"id":"cuhk-wong-foo-yuan","model":"wong","anchor":[313.62,2239.24],"angle":0,"roof":[[293,2231],[295,2236],[296,2235],[310,2259],[324,2251],[321,2246],[326,2243],[337,2237],[331,2227],[320,2233],[320,2232],[319,2232],[318,2232],[316,2233],[317,2235],[315,2236],[311,2228],[310,2227],[311,2227],[310,2226],[313,2224],[312,2221]],"h":30.0,"cap":[[0,1,2],[5,3,4],[6,7,8],[9,10,11],[14,12,13],[2,16,17],[17,18,19],[19,20,21],[17,0,2],[15,3,5],[9,6,8],[12,9,11],[0,19,21],[14,6,9],[12,14,9],[0,17,19],[6,14,5],[16,2,15],[5,14,15],[3,15,2]],"floors":8,"front":2,"side":21,"wall":"#f2ece4","trim":"#b96968","survey":336097,"aim":[-10.09,7.37],"datum":[297,2247]},
    {"id":"cuhk-mong-man-wai","model":"mong-science","anchor":[483.45,1677.55],"angle":0,"roof":[[486,1640],[485,1638],[480,1639],[481,1645],[478,1645],[477,1640],[465,1643],[467,1648],[463,1649],[467,1662],[465,1663],[466,1667],[476,1707],[478,1713],[479,1716],[479,1717],[484,1716],[483,1714],[489,1713],[489,1714],[489,1715],[490,1715],[490,1716],[491,1716],[492,1716],[492,1715],[494,1715],[495,1715],[496,1715],[496,1714],[496,1713],[496,1712],[496,1711],[495,1711],[498,1710],[498,1711],[499,1710],[500,1708],[500,1706],[500,1704],[500,1702],[500,1700],[500,1697],[500,1694],[504,1693],[497,1667],[496,1665],[488,1645]],"h":45.9,"cap":[[0,1,2],[7,5,6],[7,8,9],[9,10,11],[17,12,13],[14,15,16],[19,20,21],[21,22,23],[23,24,25],[27,28,29],[31,32,33],[34,35,36],[34,37,38],[43,44,45],[3,0,2],[5,7,4],[42,12,41],[17,14,16],[18,19,21],[21,23,25],[26,27,29],[30,31,33],[37,34,36],[11,45,46],[0,3,47],[9,4,7],[12,43,11],[14,17,13],[18,21,25],[30,26,29],[26,30,33],[33,34,38],[9,46,3],[47,3,46],[4,9,3],[12,17,18],[26,33,25],[33,38,39],[11,46,9],[45,11,43],[40,18,33],[25,33,18],[33,39,40],[43,12,42],[18,41,12],[18,40,41]],"floors":11,"front":11,"side":8,"wall":"#d6d4c9","trim":"#879fa4","survey":271134,"sign":[[60,[[33,2,38,1],[4,2,9,2,17,11,33,1,35,8,47,2,54,1],[1,6,8,6,17,1,26,2,32,2,37,2,42,1,47,2,51,7],[4,2,9,2,17,1,26,2,32,12,47,2,51,1,54,1,57,1],[2,12,17,11,32,2,46,13],[2,1,12,2,17,1,22,2,31,3,35,8,47,2,51,1,54,1,57,1],[4,8,17,1,22,2,31,3,35,2,42,1,47,3,51,8],[17,1,22,2,32,2,35,8,46,4,51,1,54,1,57,1],[1,13,17,12,32,2,39,2,46,4,51,7],[3,6,10,3,17,1,22,2,32,12,46,3,53,2,56,1],[1,3,6,6,17,1,23,1,32,2,35,2,39,2,47,2,50,9],[1,10,17,1,23,2,28,1,32,2,35,9,47,2,51,6],[2,4,8,1,10,3,17,5,24,2,27,2,32,2,39,2,47,2,52,6],[1,2,6,3,12,2,17,3,25,3,32,2,39,2,47,2,50,4,57,2],[]]],[125,[[1,2,6,3,34,2,39,3,58,2,62,2,67,1,75,1,81,5,96,1,99,1,105,2,109,1],[1,3,5,4,34,3,38,4,58,2,62,3,66,2,81,2,85,2,99,1,105,2],[1,3,5,4,11,3,17,4,24,5,34,3,38,4,43,4,49,4,58,2,62,3,66,2,69,4,75,1,81,2,85,2,89,1,92,2,96,1,99,1,102,5,109,1,112,4,119,5],[1,3,5,4,10,2,13,2,17,2,20,2,24,2,27,2,34,3,38,4,43,1,46,1,49,2,52,2,59,6,66,2,69,1,72,1,75,1,81,5,89,1,92,2,96,1,99,1,102,2,105,2,109,1,112,2,115,2,119,2,122,2],[1,1,3,3,7,4,14,1,17,1,20,2,23,2,27,2,34,1,36,3,40,2,44,4,49,1,52,2,59,4,64,3,70,4,75,1,81,2,85,2,89,1,92,2,96,1,99,1,101,2,105,2,109,1,112,1,115,2,118,2,122,2],[1,1,3,3,7,4,14,1,17,1,20,2,23,2,27,2,34,1,36,3,40,2,43,2,46,2,49,1,52,2,59,3,64,3,69,2,72,2,75,1,81,2,86,1,89,1,92,2,96,1,99,1,101,2,105,2,109,1,112,1,115,2,118,2,122,2],[1,1,3,3,7,2,10,2,13,2,17,1,20,2,24,2,27,2,34,1,36,3,40,4,45,3,49,1,52,2,59,3,64,3,68,2,71,3,75,1,81,2,85,2,89,2,92,2,96,1,99,1,102,2,105,2,109,1,112,1,115,2,119,2,122,2],[1,1,4,2,7,2,11,3,17,1,20,2,24,5,34,1,37,2,40,2,43,5,49,1,52,2,60,2,65,2,69,5,75,1,81,6,89,5,96,1,99,1,102,5,109,1,112,1,115,2,119,5],[24,2,27,2,119,2,122,2],[24,4,119,4]]]],"aim":[-8.09,6.14]},
    {"id":"cuhk-biotechnology","model":"bio","anchor":[920.58,1404.43],"angle":0,"roof":[[933.0,1386.0],[890.0,1397.0],[891.0,1399.0],[888.0,1399.0],[889.0,1403.0],[886.0,1403.0],[887.0,1407.0],[890.0,1406.0],[891.0,1407.0],[890.0,1407.0],[892.0,1414.0],[893.0,1414.0],[893.0,1416.0],[891.0,1416.0],[890.0,1417.0],[890.0,1418.0],[890.0,1419.0],[894.0,1418.0],[895.0,1422.0],[897.0,1422.0],[898.0,1423.0],[936.0,1413.0],[937.0,1416.0],[938.0,1417.0],[939.0,1418.0],[940.0,1418.0],[933.8,1387.0],[933.0,1387.0]],"h":22.7,"cap":[[27,1,2],[2,3,4],[4,5,6],[8,9,10],[15,13,14],[15,16,17],[17,18,19],[11,20,21],[21,22,23],[23,24,25],[21,26,27],[1,27,0],[4,6,7],[8,10,11],[13,15,12],[11,19,20],[21,23,25],[8,2,4],[4,7,8],[12,15,17],[26,21,25],[21,2,8],[11,12,17],[2,21,27],[21,8,11],[19,11,17]],"floors":5,"front":20,"side":0,"wall":"#d8d9cd","trim":"#a7bcc7","survey":55827,"annex":[[940.0,1418.0],[950.0,1415.0],[951.0,1415.0],[949.0,1409.0],[954.0,1408.0],[952.0,1398.0],[953.0,1398.0],[952.0,1391.0],[938.0,1395.0],[938.0,1393.0],[941.0,1392.0],[941.0,1391.0],[941.0,1389.0],[937.0,1390.0],[936.0,1387.0],[933.8,1387.0]],"annexCap":[[1,2,3],[3,4,5],[5,6,7],[9,10,11],[11,12,13],[13,14,15],[0,1,3],[8,5,7],[9,11,13],[8,15,0],[8,3,5],[15,9,13],[3,8,0],[9,15,8]],"annexH":9,"aim":[-2.29,8.68]},
    {"id":"cuhk-grace-tien","model":"grace","anchor":[630.82,1508.53],"angle":0,"roof":[[652,1494],[638,1494],[630,1494],[630,1498],[619,1510],[614,1510],[614,1529],[625,1529],[625,1519],[638,1506],[639,1505],[653,1505],[652,1501],[656,1501],[656,1499],[652,1499]],"h":20,"cap":[[1,2,3],[8,5,6],[6,7,8],[10,11,12],[12,13,14],[15,0,1],[9,3,4],[5,8,4],[15,12,14],[10,1,3],[4,8,9],[12,15,10],[3,9,10],[1,10,15]],"floors":5,"front":3,"side":5,"wall":"#e4d8ca","trim":"#bb876a","survey":166480,"aim":[-4.36,-3.13]},
    {"id":"cuhk-na-humanities","model":"humanities","anchor":[372.55,1498.18],"angle":0,"roof":[[391,1505],[392,1502],[397,1502],[397,1499],[405,1499],[405,1500],[415,1500],[415,1488],[412,1488],[412,1485],[405,1486],[405,1488],[387,1488],[387,1492],[357,1492],[357,1497],[327,1497],[327,1509],[330,1509],[330,1508],[360,1508],[360,1504],[387,1504],[387,1505]],"h":17.0,"cap":[[1,2,3],[4,5,6],[6,7,8],[8,9,10],[3,12,13],[13,14,15],[19,16,17],[17,18,19],[15,20,21],[22,23,0],[4,6,8],[8,10,11],[16,19,15],[22,0,1],[11,4,8],[12,3,11],[20,15,19],[13,1,3],[4,11,3],[15,21,13],[1,13,22],[22,13,21]],"floors":4,"front":19,"side":21,"wall":"#dbd1b6","trim":"#eee6d0","survey":506,"aim":[-11.85,4.22]},
    {"id":"cuhk-hui-yeung-shing","model":"hui","anchor":[337.91,2270.84],"angle":0,"roof":[[346,2267],[347,2264],[341,2262],[343,2255],[341,2254],[341,2253],[333,2251],[332,2254],[331,2253],[329,2253],[320,2258],[326,2267],[340,2290],[340,2291],[341,2293],[344,2291],[345,2294],[353,2289],[351,2286],[352,2286],[349,2281],[348,2282],[351,2273],[345,2271]],"h":34.0,"cap":[[0,1,2],[2,3,4],[4,5,6],[7,8,9],[9,10,11],[15,13,14],[15,16,17],[18,19,20],[21,22,23],[23,0,2],[7,4,6],[7,9,11],[13,15,12],[15,17,18],[18,20,21],[11,2,7],[4,7,2],[23,12,21],[21,15,18],[2,11,23],[15,21,12],[12,23,11]],"floors":10,"front":11,"side":10,"wall":"#dbcec0","trim":"#b79285","survey":272259,"aim":[-3.73,5.82]},
    {"id":"cuhk-tc-cheng","model":"tc-cheng","anchor":[20.52,1546.59],"angle":0,"roof":[[-6,1552],[47,1552],[47,1542],[37,1542],[37,1541],[37,1540],[37,1539],[36,1538],[33,1538],[32,1539],[32,1540],[32,1541],[31,1542],[-6,1541]],"h":18.0,"cap":[[3,1,2],[5,6,7],[10,8,9],[12,13,0],[12,1,3],[10,5,7],[8,10,7],[1,12,0],[5,10,4],[4,10,11],[11,12,3],[4,11,3]],"floors":5,"front":0,"side":12,"wall":"#e5e4db","trim":"#b4c5c7","survey":67225,"annex":[[-27,1540],[-27,1538],[-24,1534],[-23,1536],[-17,1534],[-17,1536],[-11,1535],[-10,1521],[-19,1522],[-20,1519],[-30,1523],[-31,1520],[-37,1525],[-41,1532],[-42,1539]],"annexCap":[[2,3,4],[4,5,6],[4,7,8],[8,9,10],[10,11,12],[1,13,14],[14,0,1],[7,4,6],[2,12,1],[13,1,12],[2,4,8],[12,2,10],[10,2,8]],"annexH":4.8,"aim":[-0.01,2.87]},
    {"id":"cuhk-ya-qun","model":"ya","anchor":[-263.41,1365.17],"angle":0,"roof":[[-252,1378],[-249,1373],[-249,1372],[-251,1371],[-250,1369],[-253,1368],[-251,1364],[-253,1363],[-252,1361],[-255,1359],[-257,1362],[-263,1359],[-262,1357],[-266,1355],[-266,1356],[-270,1354],[-270,1355],[-271,1356],[-274,1355],[-278,1362],[-271,1367],[-273,1372],[-268,1375],[-264,1368],[-263,1367],[-255,1371],[-257,1374],[-257,1378],[-254,1377]],"h":6.6,"cap":[[3,1,2],[3,4,5],[5,6,7],[7,8,9],[14,12,13],[14,15,16],[17,18,19],[20,21,22],[28,26,27],[1,28,0],[10,7,9],[12,14,11],[14,16,17],[17,19,20],[20,22,23],[26,28,25],[1,3,28],[7,10,5],[11,14,17],[24,20,23],[25,28,3],[24,10,11],[20,11,17],[5,25,3],[10,25,5],[20,24,11],[10,24,25]],"floors":2,"front":19,"side":24,"wall":"#e1d7c2","trim":"#997964","survey":238209,"aim":[-5.1,-0.31]},
    {"id":"cuhk-lee-shu-pui","model":"lee","anchor":[672.47,2008.96],"angle":0,"roof":[[649,1997],[649,1998],[647,2009],[652,2010],[664,2012],[664,2014],[673,2016],[672,2019],[681,2021],[682,2017],[695,2019],[696,2015],[697,2007],[682,2004],[682,2003],[680,2003],[679,2004],[679,2005],[667,2002],[667,2000],[665,1999],[664,2000]],"h":29.7,"cap":[[1,2,3],[4,5,6],[6,7,8],[9,10,11],[11,12,13],[13,14,15],[15,16,17],[21,19,20],[21,0,1],[21,3,4],[6,8,9],[9,11,13],[13,15,17],[19,21,18],[3,21,1],[17,6,9],[9,13,17],[18,21,4],[18,6,17],[6,18,4]],"floors":8,"front":3,"side":9,"wall":"#eee9e3","trim":"#d19488","survey":11685,"aim":[-5.79,0.82]}
  ];
  sites.push(...additions);
  packets.push(
    [12.6,[[617,2050],[616,2061],[644,2067],[646,2060],[666,2065],[668,2054],[644,2049],[643,2056]]],
    [9.4,[[694,1865],[693,1816],[669,1816],[669,1857],[667,1858],[667,1855],[665,1855],[665,1860],[669,1860],[669,1866]]],
    [9.7,[[524,1994],[501,1990],[500,1995],[502,1995],[502,2001],[529,2004],[554,1993],[550,1984]]],
    [9.0,[[296,2022],[295,2028],[280,2025],[279,2031],[282,2032],[282,2035],[311,2040],[313,2031],[302,2029],[303,2024]]],
    [19.1,[[460,1565],[469,1565],[469,1559],[475,1559],[475,1557],[487,1557],[502,1557],[502,1568],[511,1568],[511,1587],[500,1587],[500,1596],[491,1596],[491,1602],[482,1602],[482,1587],[460,1587]]],
    [36.2,[[421,2363],[423,2362],[411,2338],[410,2339],[406,2332],[404,2334],[398,2322],[385,2329],[419,2393],[425,2390],[428,2396],[430,2396],[429,2390],[430,2387],[433,2386]]],
    [8.9,[[632,1831],[632,1838],[629,1838],[628,1840],[628,1847],[631,1847],[632,1844],[632,1856],[653,1856],[653,1845],[659,1847],[658,1842],[660,1842],[660,1831]]],
    [14.8,[[626,1668],[644,1663],[648,1678],[629,1682]]],
    [17.4,[[2,1896],[2,1865],[36,1865],[36,1877],[19,1877],[17,1877],[17,1896]]],
    [10.6,[[315,2139],[317,2121],[326,2122],[326,2119],[335,2119],[335,2123],[342,2123],[340,2142],[333,2142],[333,2144],[324,2143],[324,2141]]],
    [15.3,[[121,1723],[121,1702],[145,1702],[145,1724]]],
    [14.7,[[153,1721],[153,1704],[167,1704],[167,1701],[238,1701],[238,1703],[246,1704],[246,1721]]],
    [9.2,[[196,1668],[197,1662],[207,1659],[210,1664],[211,1664],[214,1659],[224,1662],[226,1668],[221,1677],[223,1677],[223,1682],[224,1682],[225,1691],[215,1691],[215,1689],[206,1689],[206,1691],[196,1691],[198,1682],[204,1683],[204,1681]]],
    [17.0,[[503,1508],[503,1496],[520,1496],[520,1499],[537,1499],[536,1502],[547,1502],[547,1513],[536,1513],[536,1514],[533,1514],[533,1510],[519,1510],[519,1511],[516,1511],[516,1509]]],
    [22.3,[[28,1372],[28,1360],[47,1361],[53,1359],[66,1349],[73,1358],[59,1370],[67,1392],[58,1395],[50,1373]]],
    [15.0,[[-23,1626],[38,1626],[38,1634],[-23,1634]]],
    [17.5,[[671,1956],[673,1943],[719,1953],[716,1968],[702,1964],[704,1962]]],
    [13.0,[[-322,1420],[-317,1403],[-313,1404],[-312,1400],[-300,1402],[-300,1406],[-288,1404],[-282,1432],[-285,1434],[-291,1436],[-297,1436],[-302,1435],[-305,1424]]],
    [14.4,[[578,1965],[601,1959],[606,1958],[611,1958],[616,1959],[639,1969],[635,1981],[613,1971],[610,1970],[608,1970],[604,1971],[583,1977]]],
    [9.8,[[598,1741],[599,1746],[551,1754],[554,1769],[589,1762],[590,1768],[606,1765],[605,1759],[613,1758],[609,1739]]],
    [43.0,[[-9,1722],[23,1722],[24,1757],[-8,1757]]],
    [30.0,[[293,2229],[309,2219],[315,2228],[319,2226],[327,2238],[336,2232],[340,2238],[324,2248],[328,2253],[312,2262]]],
    [26.4,[[459,1643],[474,1641],[480,1640],[485,1648],[490,1659],[494,1673],[498,1685],[498,1701],[494,1716],[474,1716]]],
    [18.1,[[892,1407],[895,1406],[893,1402],[943,1387],[944,1391],[945,1391],[946,1393],[945,1394],[947,1402],[958,1398],[960,1405],[958,1406],[960,1414],[955,1416],[957,1423],[945,1426],[944,1425],[942,1421],[940,1414],[900,1425],[899,1422],[896,1423],[895,1419],[897,1419],[894,1410],[893,1410]]],
    [22.7,[[892,1407],[895,1406],[893,1402],[943,1387],[944,1391],[945,1391],[946,1393],[945,1394],[947,1402],[947,1404],[948,1403],[949,1406],[945,1407],[946,1412],[940,1414],[900,1425],[899,1422],[896,1423],[895,1419],[897,1419],[894,1410],[893,1410]]],
    [18.6,[[610,1498],[615,1497],[625,1485],[625,1480],[648,1479],[648,1483],[652,1483],[652,1492],[649,1492],[649,1497],[634,1497],[621,1509],[621,1520],[610,1521],[610,1511],[610,1506]]],
    [15.9,[[326,1508],[326,1489],[355,1490],[355,1487],[389,1487],[389,1496],[395,1496],[395,1502],[389,1502],[389,1505],[359,1505],[359,1508]]],
    [34.0,[[347,2264],[341,2262],[343,2255],[341,2253],[333,2251],[332,2254],[329,2253],[320,2258],[341,2293],[344,2291],[345,2294],[353,2289],[349,2281],[351,2273],[345,2271]]],
    [21.0,[[-42,1539],[-42,1537],[-42,1535],[-41,1533],[-40,1530],[-39,1528],[-38,1526],[-37,1525],[-35,1523],[-33,1522],[-31,1520],[-28,1518],[-23,1517],[-19,1516],[-15,1515],[-11,1515],[-10,1515],[-10,1517],[-7,1517],[-7,1523],[6,1523],[6,1530],[10,1530],[10,1539],[-3,1539],[-3,1541],[47,1541],[47,1557],[-33,1556],[-34,1556],[-34,1539],[-20,1548],[-11,1548],[-11,1541],[-20,1541]]],
    [6.6,[[-279,1360],[-275,1351],[-272,1353],[-271,1351],[-267,1352],[-266,1351],[-263,1353],[-264,1355],[-258,1359],[-256,1355],[-254,1357],[-255,1359],[-252,1361],[-254,1363],[-251,1364],[-253,1368],[-250,1369],[-252,1373],[-255,1373],[-259,1374],[-260,1371],[-258,1369],[-264,1364],[-270,1372],[-274,1370],[-271,1364]]],
    [17.7,[[650,2014],[653,2001],[700,2011],[699,2014],[697,2024],[685,2022],[684,2025],[675,2023],[675,2020]]],
    [14.4,[[639,1972],[615,1963],[615,1961],[613,1960],[607,1959],[607,1962],[582,1968],[581,1966],[579,1967],[582,1979],[605,1972],[611,1972],[634,1982]]],
    [19.6,[[721,1960],[715,1959],[715,1957],[693,1952],[693,1950],[676,1947],[674,1953],[672,1953],[672,1956],[674,1956],[673,1958],[718,1972]]],
    [29.7,[[647,2009],[664,2012],[664,2014],[673,2016],[672,2019],[681,2021],[682,2017],[695,2019],[697,2007],[682,2003],[680,2003],[679,2005],[667,2002],[667,2000],[665,1999],[664,2000],[649,1997]]],
    [10.6,[[329,2141],[335,2141],[338,2120],[331,2119],[332,2117],[324,2116],[323,2119],[319,2119],[317,2138],[321,2138],[321,2142],[328,2143]]],
    [30,[[310,2259],[324,2251],[321,2246],[337,2237],[331,2227],[320,2233],[316,2233],[317,2235],[315,2236],[310,2227],[313,2224],[312,2221],[293,2231]]]
  );
  sites.push(
    {"id":"cuhk-fung-king-hey-building","model":"H27","anchor":[-117.25,1738.13],"angle":0,"roof":[[-85,1731],[-158,1731],[-159,1743],[-101,1743],[-101,1749],[-81,1749],[-81,1737],[-85,1737]],"h":21.8,"cap":[[3,1,2],[3,4,5],[5,6,7],[3,0,1],[3,5,7],[0,3,7]],"floors":6,"front":2,"side":0,"wall":"#dcded9","trim":"#768a8b","survey":24781,"aim":[-7.27,2.78]},
    {"id":"cuhk-leung-kau-kui-building","model":"H28","anchor":[-170.91,1682.56],"angle":0,"roof":[[-155,1647],[-164,1641],[-167,1648],[-169,1647],[-171,1651],[-169,1652],[-174,1667],[-179,1678],[-180,1683],[-180,1692],[-181,1692],[-180,1706],[-182,1708],[-181,1710],[-182,1711],[-181,1712],[-183,1713],[-179,1720],[-169,1720],[-169,1718],[-166,1713],[-167,1712],[-166,1708],[-169,1706],[-169,1684]],"h":25.2,"cap":[[0,1,2],[2,3,4],[24,8,9],[9,10,11],[11,12,13],[13,14,15],[15,16,17],[17,18,19],[19,20,21],[21,22,23],[5,0,2],[2,4,5],[8,24,7],[21,15,19],[15,17,19],[13,23,11],[6,0,5],[7,24,6],[15,21,13],[0,6,24],[23,13,21],[23,24,9],[11,23,9]],"floors":7,"front":24,"side":23,"wall":"#d6ddda","trim":"#407463","survey":23945,"aim":[5.08,-9.72]},
    {"id":"cuhk-li-dak-sum-building","model":"H23","anchor":[-88.36,1756.57],"angle":0,"roof":[[-76,1763],[-76,1750],[-99,1750],[-99,1752],[-101,1752],[-101,1763]],"h":42.2,"cap":[[3,1,2],[3,4,5],[1,3,0],[3,5,0]],"floors":10,"front":5,"side":1,"wall":"#d7d3ca","trim":"#87634d","survey":239184,"aim":[-0.08,3.67]},
    {"id":"cuhk-lee-shau-kee-building","model":"H23a","anchor":[-56.9,1734.2],"angle":0,"roof":[[-53,1760],[-44,1760],[-44,1703],[-47,1703],[-47,1702],[-67,1702],[-67,1750],[-76,1750],[-76,1763],[-60,1763],[-60,1765],[-53,1765]],"h":42.2,"cap":[[6,2,3],[3,4,5],[6,7,8],[9,10,11],[2,6,1],[3,5,6],[6,8,9],[9,11,0],[1,6,0],[6,9,0]],"floors":10,"front":1,"side":5,"wall":"#e7dfce","trim":"#638293","survey":87733,"aim":[7.35,-1.54]},
    {"id":"cuhk-university-administration-building","model":"H2","anchor":[86.41,1795.22],"angle":0,"roof":[[109,1786],[58,1786],[58,1798],[95,1798],[95,1801],[91,1801],[91,1814],[103,1814],[103,1801],[99,1801],[99,1798],[109,1798]],"h":13.2,"cap":[[3,1,2],[4,5,6],[9,7,8],[10,11,0],[1,3,0],[7,9,6],[10,0,3],[4,6,9],[9,10,3],[3,4,9]],"floors":3,"front":0,"side":2,"wall":"#e4e1d5","trim":"#6f6c62","survey":329387,"aim":[-1.66,-5.26]},
    {"id":"cuhk-cho-yiu-conference-hall","model":"MAP8","anchor":[50.24,1787.4],"angle":0,"roof":[[62,1786],[62,1782],[61,1781],[42,1780],[41,1782],[41,1794],[42,1795],[58,1795],[58,1786]],"h":7.7,"cap":[[8,1,2],[8,3,4],[4,5,6],[6,7,8],[1,8,0],[8,4,6],[3,8,2]],"floors":2,"front":2,"side":6,"wall":"#e3d5bd","trim":"#985b48","survey":329390,"aim":[0.72,-3.93]},
    {"id":"cuhk-benjamin-franklin-centre","model":"H1","anchor":[78.25,1862.74],"angle":0,"roof":[[125,1866],[84,1866],[84,1851],[105,1851],[105,1840],[51,1840],[51,1851],[62,1851],[62,1867],[60,1867],[60,1863],[53,1862],[53,1867],[49,1867],[49,1862],[46,1863],[46,1867],[36,1867],[36,1878],[59,1878],[59,1881],[94,1881],[94,1878],[125,1878]],"h":17.8,"cap":[[2,3,4],[7,5,6],[12,10,11],[13,14,15],[16,17,18],[1,20,21],[22,23,0],[2,5,7],[10,12,9],[13,15,16],[16,18,19],[1,21,22],[22,0,1],[5,2,4],[13,16,19],[20,1,19],[1,2,7],[12,13,19],[1,7,8],[9,12,19],[19,1,8],[8,9,19]],"floors":4,"front":4,"side":0,"wall":"#eceae1","trim":"#8b968b","survey":243313,"aim":[-0.14,-12.96]},
    {"id":"cuhk-fok-ying-tung-remote-sensing-science-building","model":"H40a","anchor":[242.54,1539.42],"angle":0,"roof":[[227,1564],[230,1567],[233,1566],[241,1562],[249,1556],[252,1552],[241,1543],[261,1519],[262,1520],[264,1517],[262,1515],[261,1517],[253,1511],[226,1544],[231,1549],[232,1548],[233,1549],[232,1550],[236,1556],[228,1561]],"h":21.0,"cap":[[0,1,2],[18,3,4],[4,5,6],[7,8,9],[9,10,11],[6,13,15],[13,14,15],[16,17,18],[2,19,0],[18,2,3],[7,9,11],[13,6,12],[19,2,18],[12,7,11],[6,15,16],[6,18,4],[7,12,6],[18,6,16]],"floors":5,"front":12,"side":6,"wall":"#e7e5da","trim":"#577999","survey":17954,"aim":[-1.73,-6.79]},
    {"id":"cuhk-charles-kuen-kao-building","model":"H10.K","anchor":[366.5,1715.0],"angle":0,"roof":[[408,1724],[418,1724],[419,1725],[422,1724],[422,1706],[421,1706],[421,1705],[419,1704],[418,1706],[396,1706],[396,1705],[394,1705],[394,1706],[369,1706],[369,1705],[366,1705],[366,1706],[351,1706],[351,1705],[348,1705],[348,1706],[323,1706],[323,1705],[321,1705],[321,1706],[314,1706],[314,1705],[312,1705],[311,1706],[311,1724],[312,1724],[312,1725],[314,1725],[314,1724],[321,1724],[322,1725],[324,1725],[324,1724],[342,1724],[342,1725],[345,1724],[372,1724],[373,1725],[375,1725],[375,1724],[394,1724],[394,1725],[396,1725],[396,1724],[403,1724],[403,1725]],"h":19.2,"cap":[[1,2,3],[3,4,5],[5,6,7],[9,10,11],[13,14,15],[17,18,19],[21,22,23],[25,26,27],[30,28,29],[30,31,32],[37,35,36],[38,39,40],[44,42,43],[45,46,47],[49,50,0],[1,3,5],[5,7,8],[9,11,12],[13,15,16],[17,19,20],[21,23,24],[28,25,27],[30,32,33],[35,37,34],[42,44,41],[45,47,48],[8,1,5],[28,30,25],[1,8,0],[33,25,30],[9,0,8],[25,33,24],[0,9,49],[34,24,33],[49,9,48],[24,34,21],[48,9,45],[37,21,34],[12,45,9],[38,21,37],[45,12,44],[21,38,20],[13,44,12],[40,20,38],[44,13,41],[20,40,17],[16,41,13],[17,40,16],[41,16,40]],"floors":5,"front":20,"side":40,"wall":"#d5d3c8","trim":"#83847a","survey":24144,"aim":[-17.67,-5.13]},
    {"id":"cuhk-science-centre-east-block","model":"H10a","anchor":[442.25,1775.28],"angle":0,"roof":[[434,1756],[434,1762],[432,1762],[432,1768],[433,1768],[433,1774],[434,1774],[434,1795],[451,1795],[451,1756]],"h":32.0,"cap":[[4,2,3],[4,5,6],[6,7,8],[1,9,0],[2,4,1],[9,6,8],[4,9,1],[9,4,6]],"floors":8,"front":8,"side":6,"wall":"#c8c7bf","trim":"#586f7e","survey":82061,"aim":[4.99,0.13]},
    {"id":"cuhk-choh-ming-li-basic-medical-sciences-building","model":"H11","anchor":[444.93,1742.46],"angle":0,"roof":[[406,1730],[406,1751],[464,1751],[464,1752],[461,1752],[461,1753],[460,1753],[462,1755],[464,1754],[464,1756],[459,1757],[459,1766],[461,1766],[462,1768],[472,1767],[472,1757],[468,1757],[468,1751],[479,1751],[479,1742],[481,1742],[481,1738],[479,1738],[479,1730]],"h":38.2,"cap":[[0,1,2],[3,4,5],[5,6,7],[12,10,11],[12,13,14],[14,15,16],[17,18,19],[19,20,21],[2,23,0],[8,5,7],[10,12,9],[12,14,16],[22,19,21],[23,2,22],[5,8,3],[9,12,16],[19,22,17],[17,2,3],[8,9,16],[2,17,22],[17,8,16],[8,17,3]],"floors":9,"front":23,"side":1,"wall":"#e3dfd6","trim":"#69808b","survey":246030,"aim":[-1.39,-7.1]},
    {"id":"cuhk-lady-ho-tung-hall","model":"H12","anchor":[468.93,1839.8],"angle":0,"roof":[[474,1850],[480,1838],[474,1835],[473,1836],[471,1835],[471,1833],[466,1831],[465,1832],[463,1831],[458,1840],[461,1841],[460,1843],[465,1845],[466,1844],[469,1845],[468,1847]],"h":10.3,"cap":[[3,1,2],[7,5,6],[10,8,9],[10,11,12],[14,15,0],[14,1,3],[5,7,4],[8,10,7],[10,12,13],[1,14,0],[4,7,10],[4,13,14],[14,3,4],[13,4,10]],"floors":3,"front":0,"side":8,"wall":"#c4b5a3","trim":"#885d46","survey":82039,"aim":[4.6,2.39]},
    {"id":"cuhk-yali-guest-house","model":"H17","anchor":[646.62,1712.91],"angle":0,"roof":[[642,1720],[654,1718],[651,1705],[647,1706],[647,1708],[644,1708],[644,1707],[639,1708]],"h":10.6,"cap":[[4,1,2],[2,3,4],[5,6,7],[1,4,0],[5,7,0],[0,4,5]],"floors":3,"front":1,"side":7,"wall":"#eae3d3","trim":"#8b6856","survey":246031,"aim":[3.35,-0.8]},
    {"id":"cuhk-security-and-transport-building","model":"H26","anchor":[-57.07,1849.75],"angle":0,"roof":[[-57,1855],[-50,1854],[-50,1847],[-57,1846],[-57,1845],[-64,1845],[-64,1853],[-57,1853]],"h":6.0,"cap":[[7,1,2],[3,4,5],[3,6,7],[1,7,0],[6,3,5],[7,2,3]],"floors":2,"front":5,"side":0,"wall":"#d3d4ca","trim":"#54716e","survey":246217,"aim":[-3.95,-0.43]},
    {"id":"cuhk-chan-chun-ha-hall","model":"H15","anchor":[590.0,1888.7],"angle":0,"roof":[[610,1875],[600,1877],[601,1880],[594,1881],[594,1880],[571,1883],[563,1885],[565,1894],[572,1893],[573,1901],[597,1897],[596,1893],[603,1893],[604,1897],[614,1896]],"h":12.8,"cap":[[0,1,2],[3,4,5],[8,6,7],[11,9,10],[12,13,14],[12,0,2],[6,8,5],[9,11,8],[0,12,14],[5,8,3],[11,12,2],[11,3,8],[3,11,2]],"floors":4,"front":9,"side":4,"wall":"#c5a08c","trim":"#70483e","survey":82820,"aim":[-2.85,5.87]},
    {"id":"cuhk-chung-chi-college-administration-building","model":"C2","anchor":[376.09,2292.97],"angle":0,"roof":[[378,2270],[368,2276],[367,2275],[367,2276],[364,2278],[364,2283],[365,2283],[366,2286],[368,2285],[372,2292],[366,2295],[376,2313],[377,2312],[378,2314],[377,2316],[376,2316],[377,2318],[379,2318],[386,2314],[385,2312],[388,2310],[377,2290],[386,2285]],"h":17.4,"cap":[[1,2,3],[6,4,5],[6,7,8],[12,10,11],[14,15,16],[13,18,19],[12,20,21],[21,22,0],[6,3,4],[10,12,9],[17,14,16],[18,13,17],[21,0,1],[3,6,1],[19,12,13],[14,17,13],[8,21,1],[1,6,8],[20,12,19],[9,21,8],[12,21,9]],"floors":5,"front":20,"side":10,"wall":"#dbd4c5","trim":"#95705b","survey":245028,"aim":[3.65,4.01],"pattern":"arcade","hand":-1,"spacing":3.3,"study":true},
    {"id":"cuhk-li-wai-chun-building","model":"C3","anchor":[264.28,2225.05],"angle":0,"roof":[[273,2234],[239,2175],[229,2181],[264,2240],[269,2237],[286,2267],[289,2274],[300,2267],[279,2231]],"h":10.2,"cap":[[0,1,2],[2,3,4],[5,6,7],[5,8,0],[0,2,4],[8,5,7],[5,0,4]],"floors":3,"front":2,"side":0,"wall":"#dadcd6","trim":"#547383","survey":334593,"aim":[-10.13,-8.29],"pattern":"ribbon","hand":1,"spacing":3.6599999999999997,"study":true},
    {"id":"cuhk-chen-kou-bun-building","model":"C3c","anchor":[294.35,2207.05],"angle":0,"roof":[[272,2196],[275,2200],[276,2200],[292,2227],[291,2228],[293,2231],[312,2221],[310,2218],[307,2220],[306,2219],[305,2220],[305,2218],[300,2211],[316,2202],[310,2191],[299,2197],[298,2196],[295,2198],[296,2199],[294,2200],[289,2192],[290,2191],[289,2190],[293,2188],[291,2186]],"h":34.3,"cap":[[0,1,2],[3,4,5],[8,6,7],[8,9,10],[10,11,12],[15,13,14],[18,16,17],[20,21,22],[22,23,24],[20,0,2],[6,8,5],[13,15,12],[16,18,15],[0,22,24],[10,5,8],[12,15,18],[0,20,22],[5,10,3],[12,18,19],[19,20,2],[12,3,10],[12,19,2],[3,12,2]],"floors":10,"front":2,"side":5,"wall":"#d3b4a2","trim":"#8c5142","survey":336095,"aim":[-5.9,3.68],"pattern":"shaft","hand":-1,"spacing":4.02,"study":true},
    {"id":"cuhk-sino-building","model":"C3d","anchor":[275.95,2174.48],"angle":0,"roof":[[272,2196],[291,2186],[289,2183],[286,2185],[286,2184],[284,2183],[280,2175],[295,2166],[289,2156],[279,2162],[278,2162],[278,2161],[275,2162],[276,2164],[274,2165],[271,2160],[257,2168],[270,2189],[271,2192],[270,2193]],"h":29.9,"cap":[[3,1,2],[3,4,5],[9,7,8],[10,11,12],[14,15,16],[18,19,0],[1,3,0],[7,9,6],[10,12,13],[6,16,17],[18,0,3],[13,9,10],[16,6,14],[5,18,3],[9,13,6],[18,5,17],[14,6,13],[17,5,6]],"floors":9,"front":16,"side":0,"wall":"#e0dcd4","trim":"#748383","survey":336096,"aim":[-7.1,2.29],"pattern":"glass","hand":1,"spacing":4.38,"study":true},
    {"id":"cuhk-theology-building","model":"C5","anchor":[194.23,1976.99],"angle":0,"roof":[[172,2004],[175,2008],[179,2004],[182,2006],[180,2008],[182,2010],[184,2008],[186,2010],[188,2008],[186,2006],[188,2004],[186,2002],[184,2004],[181,2000],[180,2000],[221,1954],[213,1947],[210,1949],[211,1950],[207,1954],[205,1952],[206,1950],[204,1948],[203,1950],[202,1949],[199,1952],[204,1957],[184,1980],[185,1981],[168,1999],[172,2003],[173,2002]],"h":20.3,"cap":[[0,1,2],[3,4,5],[6,7,8],[9,10,11],[2,13,14],[18,15,16],[16,17,18],[23,21,22],[23,24,25],[26,27,28],[31,29,30],[31,0,2],[3,5,6],[6,8,9],[9,11,12],[19,15,18],[21,23,20],[20,25,26],[14,29,31],[3,6,9],[26,15,19],[25,20,23],[29,14,28],[12,3,9],[19,20,26],[3,12,2],[28,15,26],[13,2,12],[15,28,14],[2,14,31]],"floors":6,"front":14,"side":26,"wall":"#e1b6a9","trim":"#efeae2","survey":29804,"aim":[3.57,0.01],"pattern":"gallery","hand":-1,"spacing":4.74,"study":true},
    {"id":"cuhk-president-chi-tung-yung-memorial-building","model":"C5a","anchor":[191.41,2039.25],"angle":0,"roof":[[200,2047],[200,2031],[183,2031],[183,2048]],"h":19.5,"cap":[[0,1,2],[2,3,0]],"floors":6,"front":3,"side":1,"wall":"#d5d7d1","trim":"#7c9299","survey":159654,"aim":[0.05,4.7],"pattern":"screen","hand":1,"spacing":3.3,"study":true},
    {"id":"cuhk-ho-tim-building","model":"C8","anchor":[350.07,2200.32],"angle":0,"roof":[[353,2231],[365,2223],[364,2221],[368,2217],[362,2207],[360,2209],[357,2210],[352,2200],[351,2201],[348,2195],[374,2180],[368,2169],[326,2193],[341,2220],[343,2219],[349,2229],[352,2228]],"h":26.5,"cap":[[16,1,2],[5,3,4],[6,7,8],[9,10,11],[12,13,14],[14,15,16],[1,16,0],[3,5,2],[9,11,12],[6,14,16],[6,2,5],[8,9,12],[2,6,16],[14,8,12],[8,14,6]],"floors":8,"front":11,"side":12,"wall":"#dbd4c5","trim":"#95705b","survey":267054,"aim":[-1.75,-11.01],"pattern":"gallery","hand":-1,"spacing":3.6599999999999997,"study":true},
    {"id":"cuhk-orchid-lodge","model":"C9","anchor":[329.46,2177.13],"angle":0,"roof":[[331,2185],[336,2182],[329,2169],[323,2172],[329,2183]],"h":7.6,"cap":[[4,1,2],[2,3,4],[1,4,0]],"floors":2,"front":1,"side":3,"wall":"#dadcd6","trim":"#547383","survey":30793,"aim":[1.73,-0.93],"pattern":"lodge","hand":1,"spacing":4.02,"study":true},
    {"id":"cuhk-fong-yun-wah-hall","model":"C13","anchor":[633.86,2165.67],"angle":0,"roof":[[629,2179],[638,2168],[647,2159],[640,2153],[638,2154],[621,2172]],"h":5.1,"cap":[[4,2,3],[1,4,5],[5,0,1],[2,4,1]],"floors":1,"front":4,"side":0,"wall":"#d3b4a2","trim":"#8c5142","survey":246219,"aim":[-2.49,-1.52],"pattern":"arcade","hand":-1,"spacing":4.38,"study":true},
    {"id":"cuhk-fong-shu-chuen-building","model":"C14","anchor":[612.14,2195.16],"angle":0,"roof":[[609,2211],[612,2206],[613,2206],[614,2204],[613,2203],[625,2182],[622,2180],[621,2183],[615,2180],[600,2206]],"h":9.9,"cap":[[1,2,3],[5,6,7],[4,8,9],[9,0,1],[1,3,4],[4,5,7],[9,1,4],[8,4,7]],"floors":3,"front":8,"side":4,"wall":"#e0dcd4","trim":"#748383","survey":244185,"aim":[-2.64,-1.23],"pattern":"ribbon","hand":1,"spacing":4.74,"study":true},
    {"id":"cuhk-chung-chi-staff-quarters-b","model":"C16","anchor":[333.61,2032.53],"angle":0,"roof":[[336,2022],[329,2024],[331,2029],[316,2035],[318,2040],[321,2039],[322,2043],[351,2032],[347,2024],[337,2027]],"h":8.3,"cap":[[9,1,2],[5,3,4],[2,7,9],[7,8,9],[1,9,0],[3,5,2],[7,2,6],[6,2,5]],"floors":2,"front":6,"side":2,"wall":"#e4d9bf","trim":"#776356","survey":269612,"aim":[1.65,2.83],"pattern":"screen","hand":-1,"spacing":3.3,"study":true},
    {"id":"cuhk-chung-chi-staff-quarters-c","model":"C17","anchor":[366.0,2011.19],"angle":0,"roof":[[377,2002],[379,1999],[375,1995],[369,2002],[368,2001],[366,2004],[364,2003],[355,2013],[357,2015],[352,2020],[360,2027],[380,2004]],"h":10.4,"cap":[[0,1,2],[3,4,5],[8,6,7],[8,9,10],[5,11,0],[0,2,3],[6,8,5],[5,10,11],[5,0,3],[10,5,8]],"floors":3,"front":10,"side":6,"wall":"#d5d7d1","trim":"#7c9299","survey":120021,"aim":[2.28,2.46],"pattern":"veranda","hand":1,"spacing":3.6599999999999997,"study":true},
    {"id":"cuhk-wen-chih-tang","model":"C24","anchor":[741.53,1971.09],"angle":0,"roof":[[756,1980],[756,1979],[758,1979],[759,1974],[757,1974],[758,1969],[728,1962],[727,1967],[724,1966],[723,1971],[726,1972],[725,1973]],"h":14.0,"cap":[[4,2,3],[7,5,6],[7,8,9],[10,11,0],[2,4,1],[5,7,4],[7,9,10],[10,0,1],[10,4,7],[4,10,1]],"floors":4,"front":11,"side":5,"wall":"#e2afa8","trim":"#84aebb","survey":11673,"aim":[-0.59,3.08],"pattern":"gallery","hand":-1,"spacing":4.02,"study":true},
    {"id":"cuhk-chung-chi-staff-quarters-s","model":"C25","anchor":[709.75,2020.32],"angle":0,"roof":[[719,2027],[722,2018],[700,2013],[699,2016],[700,2016],[699,2024]],"h":12.5,"cap":[[4,1,2],[2,3,4],[4,5,0],[1,4,0]],"floors":4,"front":1,"side":5,"wall":"#dadcd6","trim":"#547383","survey":12162,"aim":[0.71,-2.75],"pattern":"shaft","hand":1,"spacing":4.38,"study":true},
    {"id":"cuhk-pentecostal-mission-hall-high-block-sir-cho-yiu-hall","model":"C34a","anchor":[498.52,1844.82],"angle":0,"roof":[[475,1848],[478,1850],[477,1851],[481,1853],[487,1853],[488,1857],[518,1853],[517,1844],[519,1844],[518,1840],[516,1840],[515,1832],[485,1836],[486,1839],[483,1839],[482,1841],[479,1839]],"h":31.4,"cap":[[1,2,3],[4,5,6],[7,8,9],[13,11,12],[13,14,15],[15,16,0],[15,3,4],[4,6,7],[7,9,10],[11,13,10],[1,15,0],[3,15,1],[4,7,10],[15,4,13],[13,4,10]],"floors":9,"front":5,"side":11,"wall":"#dfded9","trim":"#b9afbd","survey":82015,"aim":[2.55,5.8],"pattern":"gallery","hand":-1,"spacing":4.74,"study":true},
    {"id":"cuhk-pentecostal-mission-hall-low-block","model":"C34b","anchor":[549.37,1812.02],"angle":0,"roof":[[538,1820],[563,1817],[562,1813],[564,1813],[561,1804],[536,1807],[537,1812],[534,1812],[535,1816],[537,1816]],"h":31.7,"cap":[[0,1,2],[2,3,4],[4,5,6],[6,7,8],[9,0,2],[2,4,6],[6,8,9],[9,2,6]],"floors":9,"front":0,"side":4,"wall":"#e2dfdc","trim":"#bfada7","survey":246033,"aim":[0.64,3.69],"pattern":"gallery","hand":1,"spacing":3.3,"study":true},
    {"id":"cuhk-wu-ho-man-yuen-building","model":"C39b","anchor":[738.23,2049.77],"angle":0,"roof":[[714,2066],[720,2083],[729,2074],[728,2073],[733,2070],[765,2036],[753,2023],[751,2026],[745,2023],[730,2042]],"h":53.6,"cap":[[3,1,2],[9,5,7],[5,6,7],[7,8,9],[1,3,0],[5,9,4],[4,9,0],[4,0,3]],"floors":15,"front":4,"side":9,"wall":"#e4d9bf","trim":"#776356","survey":105370,"aim":[6.14,1.84],"pattern":"glass","hand":-1,"spacing":3.6599999999999997,"study":true},
    {"id":"cuhk-leung-fung-yee-building","model":"C41a","anchor":[393.57,1913.51],"angle":0,"roof":[[414,1905],[400,1895],[399,1896],[396,1893],[386,1907],[391,1911],[388,1915],[386,1914],[383,1916],[381,1914],[377,1918],[379,1920],[374,1925],[384,1935],[387,1932],[388,1933],[396,1925],[392,1920],[396,1914],[403,1919]],"h":27.3,"cap":[[0,1,2],[2,3,4],[6,7,8],[8,9,10],[14,12,13],[14,15,16],[18,19,0],[5,2,4],[11,8,10],[12,14,11],[14,16,17],[2,18,0],[17,8,11],[11,14,17],[2,5,18],[8,17,6],[6,18,5],[18,6,17]],"floors":8,"front":19,"side":0,"wall":"#d5d7d1","trim":"#7c9299","survey":331186,"aim":[8.51,-0.86],"pattern":"shaft","hand":1,"spacing":4.02,"study":true},
    {"id":"cuhk-kunkle-student-centre","model":"C41b","anchor":[429.39,1975.54],"angle":0,"roof":[[427,1958],[420,1964],[421,1965],[416,1970],[415,1969],[411,1973],[431,1993],[434,1989],[433,1988],[440,1985],[441,1986],[448,1979]],"h":22.5,"cap":[[0,1,2],[3,4,5],[8,6,7],[9,10,11],[9,0,2],[6,8,5],[0,9,11],[8,2,3],[3,5,8],[2,8,9]],"floors":6,"front":11,"side":5,"wall":"#dbd4c5","trim":"#95705b","survey":331187,"aim":[4.62,-4.01],"pattern":"arcade","hand":-1,"spacing":4.38,"study":true},
    {"id":"cuhk-chih-hsing-hall","model":"N5","anchor":[582.0,1549.15],"angle":0,"roof":[[599,1568],[599,1566],[600,1566],[600,1546],[598,1546],[598,1540],[601,1540],[601,1533],[598,1533],[598,1532],[579,1531],[579,1533],[573,1533],[573,1530],[566,1530],[566,1533],[564,1533],[564,1552],[566,1552],[566,1559],[563,1559],[563,1565],[566,1565],[566,1567],[586,1567],[586,1565],[592,1565],[592,1568]],"h":27.6,"cap":[[1,2,3],[5,6,7],[11,9,10],[12,13,14],[15,16,17],[19,20,21],[22,23,24],[1,27,0],[1,3,4],[5,7,8],[9,11,8],[12,14,15],[15,17,18],[19,21,22],[22,24,25],[27,1,26],[5,8,11],[12,15,18],[19,22,25],[26,1,4],[4,5,11],[11,12,18],[18,19,25],[25,26,4],[4,11,18],[18,25,4]],"floors":8,"front":2,"side":23,"wall":"#dbd4c5","trim":"#95705b","survey":123745,"aim":[10.26,3.9],"pattern":"veranda","hand":-1,"spacing":3.3,"study":true},
    {"id":"cuhk-friendship-lodge","model":"N6","anchor":[442.57,1475.03],"angle":0,"roof":[[450,1487],[456,1478],[435,1462],[430,1470],[434,1473],[433,1475],[437,1478],[436,1479],[441,1484],[443,1482]],"h":26.3,"cap":[[4,1,2],[2,3,4],[4,5,6],[6,7,8],[1,9,0],[1,4,6],[6,8,9],[1,6,9]],"floors":8,"front":1,"side":0,"wall":"#dadcd6","trim":"#547383","survey":22539,"aim":[1.67,-2.87],"pattern":"gallery","hand":1,"spacing":3.6599999999999997,"study":true},
    {"id":"cuhk-daisy-li-hall","model":"N9","anchor":[638.42,1555.98],"angle":0,"roof":[[656,1537],[631,1537],[632,1565],[622,1565],[622,1577],[637,1577],[637,1575],[644,1575],[644,1549],[656,1549]],"h":26.8,"cap":[[2,3,4],[4,5,6],[2,7,8],[8,9,0],[2,4,6],[8,0,1],[7,2,6],[2,8,1]],"floors":8,"front":1,"side":7,"wall":"#d3b4a2","trim":"#8c5142","survey":68307,"aim":[-3.94,-2.84],"pattern":"shaft","hand":-1,"spacing":4.02,"study":true},
    {"id":"cuhk-mei-yun-tang","model":"N12","anchor":[396.24,1651.17],"angle":0,"roof":[[387,1662],[403,1661],[403,1652],[420,1652],[420,1654],[438,1654],[447,1655],[454,1657],[457,1645],[437,1642],[422,1642],[422,1638],[403,1637],[402,1630],[387,1630],[387,1638],[390,1638],[389,1649],[374,1649],[373,1656],[341,1649],[337,1660],[353,1665],[362,1666],[369,1668],[386,1669]],"h":24.6,"cap":[[17,1,2],[3,4,5],[6,7,8],[3,10,2],[10,11,12],[16,13,14],[14,15,16],[17,18,19],[22,20,21],[19,22,23],[0,24,25],[9,6,8],[13,16,12],[22,19,20],[19,24,0],[6,9,5],[17,12,16],[24,19,23],[1,17,0],[10,5,9],[2,12,17],[0,17,19],[5,10,3],[12,2,10]],"floors":7,"front":19,"side":8,"wall":"#e0dcd4","trim":"#748383","survey":311545,"aim":[-22.37,0.76],"pattern":"ribbon","hand":1,"spacing":4.38,"study":true},
    {"id":"cuhk-cheung-chuk-shan-amenities-building","model":"U4","anchor":[121.41,1574.96],"angle":0,"roof":[[147,1563],[127,1563],[127,1568],[100,1569],[100,1573],[85,1573],[85,1580],[94,1580],[94,1583],[135,1583],[135,1589],[138,1589],[138,1583],[147,1583]],"h":13.8,"cap":[[0,1,2],[2,3,4],[7,5,6],[4,8,9],[9,10,11],[12,13,0],[5,7,4],[9,11,12],[12,0,2],[8,4,7],[2,9,12],[9,2,4]],"floors":4,"front":8,"side":2,"wall":"#e4d9bf","trim":"#776356","survey":111920,"aim":[-3.94,4.58],"pattern":"arcade","hand":-1,"spacing":4.74,"study":true},
    {"id":"cuhk-adam-schall-residence","model":"U5","anchor":[118.37,1481.97],"angle":0,"roof":[[135,1470],[135,1466],[133,1465],[132,1466],[132,1470],[131,1470],[131,1464],[107,1464],[107,1470],[106,1470],[106,1466],[104,1465],[102,1467],[103,1470],[101,1470],[101,1464],[81,1464],[81,1472],[87,1472],[87,1500],[106,1500],[106,1505],[109,1506],[109,1500],[129,1499],[128,1504],[129,1506],[131,1506],[131,1505],[132,1505],[132,1499],[150,1499],[150,1472],[157,1472],[157,1464],[136,1464],[136,1470]],"h":11.5,"cap":[[3,1,2],[1,3,4],[5,6,7],[12,10,11],[10,12,13],[18,15,16],[16,17,18],[14,19,20],[23,21,22],[28,25,26],[26,27,28],[28,29,30],[30,31,32],[32,33,34],[32,35,36],[1,4,0],[5,7,8],[10,13,9],[15,18,14],[21,23,20],[25,28,24],[35,32,34],[19,14,18],[8,20,23],[24,28,30],[30,32,36],[14,20,13],[4,30,0],[0,30,36],[13,20,9],[5,30,4],[9,20,8],[30,5,24],[24,8,23],[8,24,5]],"floors":3,"front":18,"side":31,"wall":"#d5d7d1","trim":"#7c9299","survey":82943,"aim":[-17.88,2.3],"pattern":"gallery","hand":1,"spacing":3.3,"study":true,"courts":[[[125,1489],[125,1485],[127,1485],[127,1472],[139,1472],[139,1489]],[[113,1489],[99,1489],[99,1472],[111,1472],[111,1485],[113,1485]]],"panels":[[[132.0,1466.0],[135.0,1466.0],[133.0,1465.0]],[[135.0,1466.0],[132.0,1466.0],[132.0,1470.0]],[[127.0,1472.0],[131.0,1464.0],[107.0,1464.0]],[[102.0,1467.0],[106.0,1466.0],[104.0,1465.0]],[[106.0,1466.0],[102.0,1467.0],[103.0,1470.0]],[[87.0,1472.0],[101.0,1464.0],[81.0,1464.0]],[[81.0,1464.0],[81.0,1472.0],[87.0,1472.0]],[[99.0,1489.0],[87.0,1472.0],[87.0,1500.0]],[[111.0,1472.0],[111.0,1485.0],[113.0,1485.0]],[[113.0,1485.0],[113.0,1489.0],[125.0,1485.0]],[[125.0,1485.0],[127.0,1485.0],[127.0,1472.0]],[[125.0,1489.0],[125.0,1485.0],[113.0,1489.0]],[[87.0,1472.0],[99.0,1489.0],[99.0,1472.0]],[[109.0,1500.0],[106.0,1505.0],[109.0,1506.0]],[[131.0,1505.0],[128.0,1504.0],[129.0,1506.0]],[[129.0,1506.0],[131.0,1506.0],[131.0,1505.0]],[[131.0,1505.0],[132.0,1505.0],[132.0,1499.0]],[[150.0,1472.0],[157.0,1472.0],[157.0,1464.0]],[[139.0,1472.0],[136.0,1464.0],[136.0,1470.0]],[[135.0,1466.0],[132.0,1470.0],[135.0,1470.0]],[[111.0,1472.0],[107.0,1464.0],[107.0,1470.0]],[[106.0,1466.0],[103.0,1470.0],[106.0,1470.0]],[[99.0,1472.0],[101.0,1464.0],[87.0,1472.0]],[[111.0,1472.0],[113.0,1485.0],[125.0,1485.0]],[[106.0,1500.0],[99.0,1489.0],[87.0,1500.0]],[[106.0,1505.0],[109.0,1500.0],[106.0,1500.0]],[[128.0,1504.0],[131.0,1505.0],[129.0,1499.0]],[[136.0,1464.0],[150.0,1472.0],[157.0,1464.0]],[[101.0,1464.0],[99.0,1472.0],[101.0,1470.0]],[[111.0,1472.0],[125.0,1485.0],[127.0,1472.0]],[[99.0,1489.0],[106.0,1500.0],[113.0,1489.0]],[[113.0,1489.0],[129.0,1499.0],[125.0,1489.0]],[[129.0,1499.0],[131.0,1505.0],[132.0,1499.0]],[[139.0,1472.0],[136.0,1470.0],[135.0,1470.0]],[[101.0,1470.0],[99.0,1472.0],[103.0,1470.0]],[[109.0,1500.0],[113.0,1489.0],[106.0,1500.0]],[[129.0,1499.0],[113.0,1489.0],[109.0,1500.0]],[[139.0,1472.0],[135.0,1470.0],[132.0,1470.0]],[[103.0,1470.0],[99.0,1472.0],[106.0,1470.0]],[[132.0,1499.0],[125.0,1489.0],[129.0,1499.0]],[[127.0,1472.0],[132.0,1470.0],[131.0,1470.0]],[[111.0,1472.0],[106.0,1470.0],[99.0,1472.0]],[[125.0,1489.0],[132.0,1499.0],[139.0,1489.0]],[[106.0,1470.0],[111.0,1472.0],[107.0,1470.0]],[[139.0,1489.0],[132.0,1499.0],[150.0,1499.0]],[[127.0,1472.0],[107.0,1464.0],[111.0,1472.0]],[[150.0,1472.0],[139.0,1489.0],[150.0,1499.0]],[[131.0,1464.0],[127.0,1472.0],[131.0,1470.0]],[[139.0,1489.0],[150.0,1472.0],[139.0,1472.0]],[[132.0,1470.0],[127.0,1472.0],[139.0,1472.0]],[[136.0,1464.0],[139.0,1472.0],[150.0,1472.0]]]},
    {"id":"cuhk-bethlehem-hall","model":"U6","anchor":[173.51,1520.14],"angle":0,"roof":[[180,1544],[190,1537],[186,1532],[188,1531],[175,1512],[176,1511],[167,1496],[162,1500],[160,1498],[158,1500],[159,1501],[157,1503],[165,1515],[163,1516],[173,1530],[171,1531]],"h":17.1,"cap":[[0,1,2],[2,3,4],[7,5,6],[10,8,9],[7,11,12],[12,13,14],[14,15,0],[14,2,4],[5,7,4],[8,10,7],[4,12,14],[2,14,0],[11,7,10],[7,12,4]],"floors":5,"front":3,"side":5,"wall":"#dbd4c5","trim":"#95705b","survey":42517,"aim":[4.55,0.78],"pattern":"veranda","hand":-1,"spacing":3.6599999999999997,"study":true},
    {"id":"cuhk-u-c-staff-residence","model":"U7","anchor":[95.89,1317.59],"angle":0,"roof":[[112,1332],[117,1326],[108,1319],[109,1318],[106,1316],[104,1319],[93,1311],[96,1308],[93,1306],[89,1311],[80,1305],[75,1311],[84,1318],[86,1316],[91,1320],[91,1319],[97,1323],[96,1324],[99,1326],[102,1323]],"h":15.3,"cap":[[0,1,2],[2,3,4],[6,7,8],[13,10,11],[11,12,13],[13,14,15],[16,17,18],[19,0,2],[2,4,5],[6,8,9],[10,13,9],[16,18,19],[19,2,5],[15,6,9],[9,13,15],[5,16,19],[16,5,6],[16,6,15]],"floors":4,"front":5,"side":19,"wall":"#dadcd6","trim":"#547383","survey":243572,"aim":[1.49,-1.48],"pattern":"lodge","hand":1,"spacing":4.02,"study":true},
    {"id":"cuhk-choi-kai-yau-residence","model":"U9","anchor":[-52.68,1624.75],"angle":0,"roof":[[-33,1622],[-44,1621],[-44,1602],[-73,1602],[-73,1630],[-58,1630],[-58,1649],[-33,1649]],"h":16.0,"cap":[[1,2,3],[3,4,5],[5,6,7],[7,0,1],[1,3,5],[5,7,1]],"floors":5,"front":2,"side":3,"wall":"#d3b4a2","trim":"#8c5142","survey":284860,"aim":[-3.32,-12.97],"pattern":"glass","hand":-1,"spacing":4.38,"study":true},
    {"id":"cuhk-chan-chun-ha-hostel","model":"U11","anchor":[44.49,1466.64],"angle":0,"roof":[[35,1462],[40,1462],[40,1468],[35,1468],[35,1480],[37,1480],[37,1483],[35,1483],[32,1481],[30,1484],[33,1486],[35,1484],[37,1484],[37,1486],[47,1486],[51,1485],[51,1488],[53,1491],[60,1492],[64,1487],[64,1483],[62,1483],[62,1480],[52,1480],[52,1483],[47,1483],[47,1444],[42,1444],[42,1440],[45,1443],[47,1443],[49,1441],[49,1438],[47,1435],[44,1435],[44,1437],[37,1436],[36,1441],[39,1441],[39,1438],[40,1438],[40,1444],[35,1444]],"h":33.0,"cap":[[5,3,4],[7,8,9],[9,10,11],[12,13,14],[15,16,17],[21,18,19],[19,20,21],[21,22,23],[1,26,27],[31,29,30],[35,31,32],[35,33,34],[39,37,38],[41,42,0],[3,5,2],[11,7,9],[25,15,24],[21,17,18],[24,21,23],[31,35,29],[33,35,32],[37,39,36],[41,0,1],[25,5,6],[7,11,6],[17,24,15],[29,35,28],[40,36,39],[6,11,12],[24,17,21],[36,40,35],[25,6,12],[15,25,14],[28,35,40],[14,25,12],[41,28,40],[5,25,2],[28,41,27],[1,2,25],[1,27,41],[26,1,25]],"floors":9,"front":25,"side":42,"wall":"#e0dcd4","trim":"#748383","survey":22541,"aim":[1.43,-1.79],"pattern":"shaft","hand":1,"spacing":4.74,"study":true},
    {"id":"cuhk-kuo-mou-hall-high-block","model":"S1","anchor":[-373.82,1423.63],"angle":0,"roof":[[-368,1407],[-375,1418],[-385,1412],[-387,1412],[-392,1421],[-392,1422],[-379,1431],[-376,1442],[-365,1440],[-365,1439],[-364,1439],[-366,1430],[-368,1430],[-368,1429],[-367,1429],[-358,1414],[-358,1413]],"h":40.8,"cap":[[4,2,3],[1,4,5],[9,7,8],[9,10,11],[1,14,15],[15,16,0],[4,1,2],[7,12,6],[12,9,11],[1,15,0],[6,1,5],[7,9,12],[14,1,13],[13,6,12],[6,13,1]],"floors":12,"front":14,"side":5,"wall":"#e4d9bf","trim":"#776356","survey":244054,"aim":[6.45,-1.21],"pattern":"screen","hand":-1,"spacing":3.3,"study":true},
    {"id":"cuhk-kuo-mou-hall-low-block","model":"S2","anchor":[-366.36,1398.12],"angle":0,"roof":[[-375,1418],[-363,1399],[-344,1394],[-347,1383],[-374,1389],[-374,1393],[-375,1393],[-379,1400],[-382,1400],[-381,1403],[-387,1412],[-385,1412]],"h":44.6,"cap":[[1,2,3],[1,4,5],[5,6,7],[7,8,9],[9,10,11],[7,0,1],[4,1,3],[0,7,9],[0,9,11],[7,1,5]],"floors":13,"front":3,"side":0,"wall":"#d5d7d1","trim":"#7c9299","survey":108368,"aim":[3.34,-6.91],"pattern":"veranda","hand":1,"spacing":3.6599999999999997,"study":true},
    {"id":"cuhk-wen-lan-tang","model":"S3","anchor":[-285.65,1330.62],"angle":0,"roof":[[-277,1343],[-264,1321],[-277,1312],[-283,1322],[-299,1313],[-306,1325],[-291,1335],[-303,1354],[-291,1354],[-282,1340]],"h":22.6,"cap":[[3,1,2],[3,4,5],[6,7,8],[1,9,0],[3,5,6],[6,8,9],[1,3,9],[3,6,9]],"floors":6,"front":0,"side":6,"wall":"#dbd4c5","trim":"#95705b","survey":108366,"aim":[8.64,0.79],"pattern":"gallery","hand":-1,"spacing":4.02,"study":true},
    {"id":"cuhk-huen-wing-ming-building","model":"S4a","anchor":[-252.12,1396.95],"angle":0,"roof":[[-248,1380],[-254,1377],[-257,1378],[-256,1379],[-263,1381],[-261,1386],[-259,1386],[-252,1413],[-256,1413],[-255,1417],[-254,1417],[-253,1419],[-246,1418],[-247,1411],[-244,1411],[-246,1403],[-245,1402],[-246,1399],[-245,1399],[-247,1394],[-248,1394],[-251,1383],[-249,1383]],"h":6.6,"cap":[[3,1,2],[6,4,5],[10,8,9],[7,11,12],[13,14,15],[15,16,17],[17,18,19],[21,22,0],[21,1,3],[4,6,3],[8,10,7],[7,12,13],[20,15,17],[17,19,20],[1,21,0],[15,7,13],[11,7,10],[7,20,6],[6,21,3],[20,7,15],[21,6,20]],"floors":2,"front":6,"side":20,"wall":"#dadcd6","trim":"#547383","survey":237395,"aim":[-1.93,1.45],"pattern":"lodge","hand":1,"spacing":4.38,"study":true},
    {"id":"cuhk-yat-sen-hall","model":"S6","anchor":[-341.04,1317.56],"angle":0,"roof":[[-346,1300],[-357,1294],[-363,1304],[-349,1312],[-347,1315],[-339,1353],[-328,1351],[-327,1349],[-328,1349],[-330,1336],[-331,1336],[-337,1310],[-328,1295],[-339,1289],[-345,1300],[-343,1301],[-345,1303],[-347,1302]],"h":22.7,"cap":[[17,1,2],[8,5,6],[6,7,8],[8,9,10],[15,12,13],[13,14,15],[1,17,0],[10,5,8],[12,15,11],[3,17,2],[5,10,4],[16,11,15],[17,3,16],[11,4,10],[3,11,16],[11,3,4]],"floors":6,"front":4,"side":10,"wall":"#d3b4a2","trim":"#8c5142","survey":237396,"aim":[-1.12,9.37],"pattern":"ribbon","hand":-1,"spacing":4.74,"study":true},
    {"id":"cuhk-student-hostel-ii-low-block","model":"S8","anchor":[-351.95,1271.97],"angle":0,"roof":[[-351,1274],[-340,1281],[-334,1270],[-342,1266],[-352,1259],[-354,1262],[-357,1261],[-360,1266],[-363,1268],[-362,1268],[-369,1279],[-359,1285],[-352,1274],[-354,1274],[-352,1271],[-350,1273]],"h":25.4,"cap":[[3,1,2],[3,4,5],[5,6,7],[7,8,9],[13,10,11],[11,12,13],[1,15,0],[14,5,7],[13,7,9],[10,13,9],[1,3,15],[5,14,3],[7,13,14],[15,3,14]],"floors":7,"front":0,"side":9,"wall":"#e0dcd4","trim":"#748383","survey":108358,"aim":[3.68,3.15],"pattern":"shaft","hand":1,"spacing":3.3,"study":true},
    {"id":"cuhk-ho-tim-hall","model":"SH1","anchor":[587.83,1843.37],"angle":0,"roof":[[605,1833],[564,1839],[566,1852],[568,1851],[597,1847],[598,1856],[599,1855],[608,1854]],"h":54.1,"cap":[[1,2,3],[4,5,6],[4,7,0],[4,1,3],[7,4,6],[1,4,0]],"floors":15,"front":0,"side":3,"wall":"#e4d9bf","trim":"#776356","survey":321968,"aim":[-1.9,-4.2],"pattern":"veranda","hand":-1,"spacing":3.6599999999999997,"study":true},
    {"id":"cuhk-lee-quo-wei-hall","model":"SH2","anchor":[549.27,1875.6],"angle":0,"roof":[[546,1897],[564,1859],[562,1859],[553,1854],[535,1891],[540,1894],[539,1894],[541,1895],[541,1894]],"h":39.2,"cap":[[0,1,2],[8,3,4],[5,6,7],[8,0,2],[8,4,5],[5,7,8],[3,8,2]],"floors":11,"front":0,"side":3,"wall":"#d5d7d1","trim":"#7c9299","survey":321969,"aim":[3.27,1.37],"pattern":"screen","hand":1,"spacing":4.02,"study":true},
    {"id":"cuhk-jockey-club-postgraduate-hall-1","model":"PGH1","anchor":[782.01,1647.69],"angle":0,"roof":[[812,1599],[809,1597],[808,1597],[807,1599],[806,1598],[797,1616],[801,1618],[800,1620],[798,1620],[797,1617],[778,1624],[780,1628],[779,1628],[779,1629],[775,1627],[766,1651],[763,1652],[763,1653],[760,1655],[760,1657],[739,1666],[739,1665],[736,1666],[738,1670],[740,1671],[739,1672],[740,1674],[742,1673],[744,1677],[749,1675],[748,1672],[761,1667],[760,1664],[761,1663],[761,1664],[763,1664],[763,1665],[765,1665],[765,1666],[770,1666],[770,1665],[773,1664],[775,1666],[774,1667],[793,1675],[793,1673],[794,1673],[794,1674],[802,1674],[802,1675],[816,1675],[816,1671],[815,1671],[815,1669],[816,1669],[816,1665],[796,1666],[778,1658],[777,1653],[776,1653],[776,1650],[782,1636],[780,1635],[782,1633],[781,1632],[783,1632],[784,1630],[784,1632],[798,1627],[797,1625],[803,1624],[803,1623],[804,1623],[804,1620],[806,1620],[815,1603],[811,1601]],"h":29.0,"cap":[[3,1,2],[3,4,5],[66,10,11],[11,12,13],[62,14,15],[15,16,17],[17,18,19],[20,21,22],[20,23,24],[24,25,26],[30,28,29],[30,31,32],[33,34,35],[35,36,37],[37,38,39],[42,43,44],[46,47,48],[52,49,50],[50,51,52],[53,54,55],[57,58,59],[60,61,62],[62,63,64],[64,65,66],[66,67,68],[69,70,71],[71,72,73],[76,74,75],[1,76,0],[3,5,6],[10,66,9],[14,62,13],[35,19,33],[23,20,22],[24,26,27],[28,30,27],[19,35,17],[40,37,39],[45,42,44],[49,52,48],[53,55,56],[66,68,69],[7,71,73],[6,74,76],[1,3,76],[69,9,66],[30,20,24],[24,27,30],[17,40,15],[56,42,45],[53,48,52],[48,53,56],[71,7,69],[6,76,3],[32,20,30],[59,41,57],[56,45,46],[48,56,46],[74,6,73],[20,32,19],[15,41,59],[42,56,57],[73,6,7],[33,19,32],[42,57,41],[8,69,7],[37,17,35],[41,15,40],[9,69,8],[40,17,37],[64,66,11],[15,59,60],[13,64,11],[62,15,60],[64,13,62]],"floors":8,"front":14,"side":19,"wall":"#dbd4c5","trim":"#95705b","survey":245369,"aim":[-6.56,-4.95],"pattern":"arcade","hand":-1,"spacing":3.3,"study":true},
    {"id":"cuhk-international-house-3","model":"IH3","anchor":[580.91,1680.41],"angle":0,"roof":[[592,1670],[596,1665],[588,1659],[585,1663],[586,1664],[584,1665],[580,1670],[584,1672],[582,1674],[579,1672],[572,1682],[575,1685],[574,1687],[570,1685],[563,1695],[569,1698],[570,1696],[574,1698],[575,1696],[578,1698],[582,1692],[578,1690],[580,1688],[583,1690],[590,1680],[587,1677],[588,1675],[592,1678],[595,1673]],"h":13.5,"cap":[[4,1,2],[2,3,4],[7,5,6],[8,9,10],[16,13,14],[14,15,16],[16,17,18],[18,19,20],[22,23,24],[26,27,28],[1,4,0],[5,7,4],[8,10,11],[13,16,12],[21,18,20],[22,24,25],[26,28,0],[0,4,7],[22,8,11],[18,12,16],[12,18,21],[8,25,7],[26,0,7],[21,11,12],[25,8,22],[25,26,7],[22,11,21]],"floors":4,"front":9,"side":13,"wall":"#e2e1d8","trim":"#879ea6","survey":251646,"aim":[-3.08,-1.94],"pattern":"ribbon","hand":1,"spacing":4.02,"study":true},
    {"id":"cuhk-international-house-4","model":"IH4","anchor":[540.32,1706.79],"angle":0,"roof":[[539,1716],[549,1708],[546,1704],[547,1703],[543,1698],[535,1702],[536,1703],[531,1707],[535,1712],[536,1711]],"h":15.4,"cap":[[9,1,2],[2,3,4],[4,5,6],[9,7,8],[1,9,0],[2,4,6],[7,9,6],[9,2,6]],"floors":4,"front":0,"side":4,"wall":"#e2e1d8","trim":"#879ea6","survey":245854,"aim":[2.1,2.97],"pattern":"ribbon","hand":-1,"spacing":4.38,"study":true},
    {"id":"cuhk-international-house-5","model":"IH5","anchor":[521.82,1715.46],"angle":0,"roof":[[521,1725],[531,1717],[527,1712],[528,1711],[524,1706],[519,1710],[518,1709],[517,1711],[512,1715],[516,1720],[517,1719]],"h":13.2,"cap":[[10,1,2],[2,3,4],[5,6,7],[10,8,9],[1,10,0],[2,4,5],[8,10,7],[10,2,5],[7,10,5]],"floors":4,"front":0,"side":10,"wall":"#e2e1d8","trim":"#879ea6","survey":246029,"aim":[2.38,3.16],"pattern":"ribbon","hand":1,"spacing":4.74,"study":true},
    {"id":"cuhk-vice-chancellor-s-residence","model":"V1","anchor":[-170.1,2048.16],"angle":0,"roof":[[-175,2048],[-182,2036],[-189,2040],[-187,2043],[-186,2043],[-178,2056],[-177,2055],[-175,2058],[-167,2054],[-165,2058],[-153,2051],[-159,2039],[-163,2042],[-168,2044],[-167,2045],[-171,2048],[-172,2047]],"h":7.9,"cap":[[4,1,2],[2,3,4],[4,5,6],[6,7,8],[8,9,10],[10,11,12],[12,13,14],[15,16,0],[1,4,0],[15,6,8],[14,10,12],[6,0,4],[10,14,8],[6,15,0],[8,14,15]],"floors":2,"front":4,"side":0,"wall":"#e4d9bf","trim":"#776356","survey":171543,"aim":[-6.78,0.76],"pattern":"lodge","hand":-1,"spacing":3.3,"study":true},
    {"id":"cuhk-academic-building-no-1","model":"H33","anchor":[292.93,1968.62],"angle":0,"roof":[[284,1982],[313,1971],[309,1962],[298,1966],[297,1964],[298,1963],[295,1955],[276,1963],[281,1973]],"h":24.9,"cap":[[3,1,2],[4,5,6],[4,7,8],[1,3,0],[7,4,6],[0,3,8],[3,4,8]],"floors":7,"front":0,"side":6,"wall":"#dbd4c5","trim":"#95705b","survey":272621,"aim":[3.17,4.49],"pattern":"gallery","hand":-1,"spacing":3.3,"study":true},
    {"id":"cuhk-academic-building-no-2","model":"E2","anchor":[943.63,1367.12],"angle":0,"roof":[[939,1361],[938,1363],[941,1365],[940,1366],[934,1363],[931,1369],[936,1372],[937,1375],[940,1376],[942,1372],[943,1372],[941,1377],[947,1380],[956,1364],[939,1354],[936,1360]],"h":22.5,"cap":[[0,1,2],[6,4,5],[9,7,8],[10,11,12],[0,13,14],[14,15,0],[4,6,3],[7,9,6],[13,10,12],[13,0,2],[9,3,6],[13,2,10],[10,3,9],[3,10,2]],"floors":6,"front":13,"side":12,"wall":"#e2e1d8","trim":"#879ea6","survey":243394,"aim":[2.21,-4.63],"pattern":"shaft","hand":1,"spacing":3.6599999999999997,"study":true},
    {"id":"cuhk-simon-f-s-li-marine-science-laboratory","model":"E3","anchor":[1025.2,1435.84],"angle":0,"roof":[[1005,1431],[1003,1431],[1004,1440],[1012,1439],[1012,1444],[1025,1443],[1025,1453],[1036,1452],[1036,1449],[1043,1448],[1044,1446],[1044,1441],[1047,1441],[1046,1428],[1019,1430],[1019,1428],[1021,1427],[1020,1417],[1010,1420],[1008,1421],[1008,1423],[1005,1423]],"h":14.7,"cap":[[0,1,2],[3,4,5],[8,6,7],[8,9,10],[11,12,13],[15,16,17],[20,18,19],[20,21,0],[0,2,3],[6,8,5],[8,10,11],[5,13,14],[18,15,17],[14,0,3],[5,8,11],[18,20,15],[0,14,20],[13,5,11],[15,20,14],[5,14,3]],"floors":4,"front":13,"side":4,"wall":"#d3b4a2","trim":"#8c5142","survey":244805,"aim":[4.16,-3.9],"pattern":"ribbon","hand":-1,"spacing":4.02,"study":true},
    {"id":"cuhk-shanghai-fraternity-association-research-services-centre","model":"E5","anchor":[822.59,2122.34],"angle":0,"roof":[[849,2078],[847,2076],[809,2112],[809,2111],[808,2111],[806,2113],[807,2114],[800,2120],[802,2122],[797,2126],[801,2130],[800,2132],[817,2149],[818,2148],[829,2158],[833,2157],[834,2155],[837,2141],[831,2135],[835,2130],[831,2128],[830,2129],[817,2116],[827,2106],[826,2105],[828,2103],[830,2105],[834,2101],[835,2102],[840,2098],[837,2095],[839,2094],[843,2098],[845,2097]],"h":20.7,"cap":[[25,1,2],[2,3,4],[4,5,6],[6,7,8],[8,9,10],[13,11,12],[16,14,15],[13,16,17],[21,19,20],[22,23,24],[25,26,27],[27,28,29],[31,32,33],[2,4,6],[21,13,18],[11,13,10],[14,16,13],[19,21,18],[30,27,29],[31,33,0],[22,2,6],[13,21,10],[13,17,18],[10,22,8],[27,30,25],[1,31,0],[22,10,21],[31,1,30],[8,22,6],[30,1,25],[2,22,24],[25,2,24]],"floors":6,"front":1,"side":11,"wall":"#e0dcd4","trim":"#748383","survey":244184,"aim":[3.08,-16.15],"pattern":"glass","hand":1,"spacing":4.38,"study":true},
    {"id":"cuhk-physical-geography-experimental-station","model":"E5a","anchor":[792.67,2184.2],"angle":0,"roof":[[803,2179],[798,2173],[795,2176],[796,2177],[790,2183],[789,2182],[786,2184],[788,2185],[782,2191],[786,2195]],"h":6.2,"cap":[[3,1,2],[7,5,6],[7,8,9],[1,3,0],[5,7,4],[4,9,0],[0,3,4],[9,4,7]],"floors":2,"front":9,"side":3,"wall":"#e4d9bf","trim":"#776356","survey":82455,"aim":[1.04,1.6],"pattern":"lodge","hand":-1,"spacing":4.74,"study":true},
    {"id":"cuhk-lady-shaw-building","model":"H24","anchor":[248.18,1803.9],"angle":0,"roof":[[217,1835],[277,1835],[277,1819],[278,1818],[277,1815],[278,1815],[277,1812],[278,1811],[277,1809],[278,1808],[277,1806],[278,1805],[277,1802],[278,1802],[277,1799],[278,1799],[277,1796],[278,1795],[277,1793],[277,1789],[286,1784],[285,1779],[278,1771],[272,1770],[269,1776],[215,1776],[215,1790],[217,1790],[216,1795],[217,1796],[216,1798],[217,1799],[216,1802],[217,1802],[216,1805],[217,1806],[216,1808],[217,1809],[216,1811],[217,1812],[215,1815],[217,1815],[216,1818],[217,1818]],"h":16.0,"cap":[[0,1,2],[2,3,4],[4,5,6],[6,7,8],[8,9,10],[10,11,12],[12,13,14],[14,15,16],[16,17,18],[19,20,21],[24,22,23],[27,25,26],[27,28,29],[29,30,31],[31,32,33],[33,34,35],[35,36,37],[37,38,39],[39,40,41],[41,42,43],[43,0,2],[24,21,22],[25,27,24],[4,43,2],[21,24,19],[24,27,29],[43,4,41],[19,24,18],[14,31,12],[41,4,39],[18,24,16],[37,8,35],[6,39,4],[29,16,24],[8,37,6],[39,6,37],[16,29,14],[10,35,8],[31,14,29],[35,10,33],[33,12,31],[12,33,10]],"floors":5,"front":0,"side":24,"wall":"#d5d7d1","trim":"#7c9299","survey":257987,"aim":[-0.67,17.73],"pattern":"arcade","hand":1,"spacing":3.3,"study":true,"courts":[[[229,1817],[229,1795],[265,1795],[265,1817]]],"panels":[[[217.0,1806.0],[229.0,1817.0],[229.0,1795.0]],[[265.0,1817.0],[277.0,1835.0],[277.0,1819.0]],[[277.0,1819.0],[278.0,1818.0],[277.0,1815.0]],[[277.0,1815.0],[278.0,1815.0],[277.0,1812.0]],[[277.0,1812.0],[278.0,1811.0],[277.0,1809.0]],[[277.0,1809.0],[278.0,1808.0],[277.0,1806.0]],[[277.0,1806.0],[278.0,1805.0],[277.0,1802.0]],[[277.0,1802.0],[278.0,1802.0],[277.0,1799.0]],[[277.0,1799.0],[278.0,1799.0],[277.0,1796.0]],[[277.0,1796.0],[278.0,1795.0],[277.0,1793.0]],[[277.0,1789.0],[286.0,1784.0],[285.0,1779.0]],[[269.0,1776.0],[278.0,1771.0],[272.0,1770.0]],[[217.0,1790.0],[215.0,1776.0],[215.0,1790.0]],[[217.0,1790.0],[216.0,1795.0],[217.0,1796.0]],[[217.0,1796.0],[216.0,1798.0],[217.0,1799.0]],[[217.0,1799.0],[216.0,1802.0],[217.0,1802.0]],[[217.0,1802.0],[216.0,1805.0],[217.0,1806.0]],[[217.0,1806.0],[216.0,1808.0],[217.0,1809.0]],[[217.0,1809.0],[216.0,1811.0],[217.0,1812.0]],[[217.0,1812.0],[215.0,1815.0],[217.0,1815.0]],[[217.0,1815.0],[216.0,1818.0],[217.0,1818.0]],[[229.0,1817.0],[217.0,1818.0],[217.0,1835.0]],[[265.0,1817.0],[229.0,1817.0],[217.0,1835.0]],[[265.0,1817.0],[277.0,1819.0],[277.0,1815.0]],[[269.0,1776.0],[285.0,1779.0],[278.0,1771.0]],[[229.0,1795.0],[215.0,1776.0],[217.0,1790.0]],[[229.0,1817.0],[217.0,1815.0],[217.0,1818.0]],[[277.0,1835.0],[265.0,1817.0],[217.0,1835.0]],[[285.0,1779.0],[269.0,1776.0],[277.0,1789.0]],[[229.0,1795.0],[217.0,1790.0],[217.0,1796.0]],[[229.0,1817.0],[217.0,1812.0],[217.0,1815.0]],[[277.0,1812.0],[265.0,1817.0],[277.0,1815.0]],[[265.0,1795.0],[277.0,1789.0],[269.0,1776.0]],[[229.0,1795.0],[217.0,1796.0],[217.0,1799.0]],[[229.0,1817.0],[217.0,1809.0],[217.0,1812.0]],[[277.0,1809.0],[265.0,1817.0],[277.0,1812.0]],[[277.0,1789.0],[265.0,1795.0],[277.0,1793.0]],[[229.0,1817.0],[217.0,1806.0],[217.0,1809.0]],[[277.0,1806.0],[265.0,1817.0],[277.0,1809.0]],[[277.0,1793.0],[265.0,1795.0],[277.0,1796.0]],[[217.0,1802.0],[217.0,1806.0],[229.0,1795.0]],[[265.0,1817.0],[277.0,1806.0],[265.0,1795.0]],[[277.0,1796.0],[265.0,1795.0],[277.0,1799.0]],[[217.0,1799.0],[217.0,1802.0],[229.0,1795.0]],[[277.0,1802.0],[265.0,1795.0],[277.0,1806.0]],[[215.0,1776.0],[229.0,1795.0],[269.0,1776.0]],[[277.0,1799.0],[265.0,1795.0],[277.0,1802.0]],[[269.0,1776.0],[229.0,1795.0],[265.0,1795.0]]]},
    {"id":"cuhk-panacea-lodge","model":"H20a","anchor":[594.1,1647.27],"angle":0,"roof":[[597,1657],[599,1650],[598,1650],[599,1647],[600,1648],[602,1641],[595,1639],[594,1642],[589,1640],[586,1650],[591,1651],[590,1655]],"h":13.8,"cap":[[0,1,2],[3,4,5],[5,6,7],[10,8,9],[10,11,0],[3,5,7],[8,10,7],[10,0,2],[2,3,7],[7,10,2]],"floors":4,"front":8,"side":0,"wall":"#e2e1d8","trim":"#879ea6","survey":245647,"aim":[-3.76,-1.29],"pattern":"ribbon","hand":1,"spacing":4.02,"study":true},
    {"id":"cuhk-pommerenke-student-centre","model":"C38","anchor":[433.45,2013.96],"angle":0,"roof":[[452,2024],[429,2000],[418,2011],[430,2023],[437,2017],[447,2028]],"h":30.1,"cap":[[4,2,3],[4,5,0],[2,4,1],[4,0,1]],"floors":9,"front":0,"side":2,"wall":"#d3b4a2","trim":"#8c5142","survey":135300,"aim":[4.02,-1.12],"wings":[[[[444,1986],[429,2000],[452,2024],[463,2012],[450,2000],[453,1998],[454,1999],[456,1998]],[[4,1,2],[2,3,4],[5,6,7],[1,4,0],[5,7,0],[0,4,5]],16.2],[[[450,2000],[463,2012],[452,2024],[447,2028],[451,2031],[471,2021],[468,2018],[471,2014],[474,2012],[458,1996],[454,1999],[453,1998]],[[2,3,4],[2,5,6],[1,8,9],[10,11,0],[5,2,4],[1,6,7],[1,9,10],[10,0,1],[6,1,2],[8,1,7]],11.9],[[[473,1987],[458,1972],[444,1986],[456,1998],[458,1996],[461,1999]],[[4,1,2],[2,3,4],[4,5,0],[1,4,0]],20.2]],"pattern":"gallery","hand":-1,"spacing":4.38,"study":true},
    {"id":"cuhk-jockey-club-postgraduate-hall-2","model":"PGH2","anchor":[182.33,1014.42],"angle":0,"roof":[[176,1034],[186,1018],[192,1022],[193,1019],[195,1017],[190,1014],[191,1012],[197,1004],[198,1001],[203,1004],[205,1000],[192,993],[189,995],[185,992],[183,995],[186,997],[179,1007],[182,1009],[180,1012],[176,1010],[165,1027],[167,1028],[164,1032],[163,1031],[161,1033],[170,1039],[174,1033]],"h":35.5,"cap":[[1,2,3],[3,4,5],[12,7,8],[8,9,10],[8,11,12],[15,13,14],[15,16,17],[21,19,20],[22,23,24],[22,25,26],[26,0,1],[1,3,5],[11,8,10],[13,15,12],[19,21,18],[25,22,24],[17,5,6],[15,7,12],[6,15,17],[26,21,22],[21,26,1],[15,6,7],[21,1,18],[5,17,1],[17,18,1]],"floors":10,"front":19,"side":0,"wall":"#dadcd6","trim":"#547383","survey":329821,"aim":[-6.74,2.33],"pattern":"glass","hand":1,"spacing":3.6599999999999997,"study":true},
    {"id":"cuhk-postgraduate-hall-no-4","model":"PGH4","anchor":[40.16,1260.64],"angle":0,"roof":[[41,1277],[47,1275],[47,1276],[52,1275],[47,1258],[48,1258],[47,1255],[46,1255],[42,1242],[34,1245],[36,1249],[34,1250],[35,1256],[26,1259],[29,1268],[38,1265]],"h":29.1,"cap":[[1,2,3],[4,5,6],[10,8,9],[10,11,12],[12,13,14],[15,0,1],[1,3,4],[4,6,7],[8,10,7],[12,14,15],[15,1,4],[12,7,10],[4,12,15],[12,4,7]],"floors":8,"front":3,"side":7,"wall":"#d3b4a2","trim":"#8c5142","survey":22456,"aim":[5.32,3.34],"pattern":"shaft","hand":-1,"spacing":4.02,"study":true},
    {"id":"cuhk-postgraduate-hall-no-5","model":"PGH5","anchor":[52.79,1206.37],"angle":0,"roof":[[50,1219],[54,1211],[65,1216],[67,1212],[68,1213],[70,1208],[56,1201],[57,1199],[54,1198],[53,1199],[41,1193],[38,1200],[45,1206],[46,1204],[48,1205],[43,1216]],"h":29.2,"cap":[[1,2,3],[3,4,5],[6,7,8],[13,10,11],[11,12,13],[1,15,0],[6,3,5],[6,8,9],[10,13,9],[15,1,14],[3,6,1],[14,9,13],[14,1,6],[9,14,6]],"floors":8,"front":5,"side":9,"wall":"#e0dcd4","trim":"#748383","survey":324825,"aim":[5.82,-1.07],"pattern":"veranda","hand":1,"spacing":4.38,"study":true},
    {"id":"cuhk-postgraduate-hall-no-6","model":"PGH6","anchor":[18.8,1189.21],"angle":0,"roof":[[17,1203],[22,1192],[25,1194],[24,1195],[27,1197],[28,1196],[33,1198],[36,1191],[24,1185],[25,1183],[22,1181],[21,1183],[7,1176],[4,1185],[15,1190],[10,1199]],"h":27.1,"cap":[[2,3,4],[5,6,7],[11,9,10],[14,12,13],[14,15,0],[2,4,5],[2,7,8],[9,11,8],[12,14,11],[14,0,1],[7,2,5],[1,11,14],[1,2,8],[11,1,8]],"floors":8,"front":11,"side":7,"wall":"#e4d9bf","trim":"#776356","survey":324826,"aim":[-2.74,-5.53],"pattern":"screen","hand":-1,"spacing":4.74,"study":true},
    {"id":"cuhk-international-house-1","model":"IH1","anchor":[-17.31,1328.41],"angle":0,"roof":[[-28,1346],[-17,1334],[-13,1338],[-8,1332],[-11,1329],[-1,1317],[-8,1310],[-35,1339]],"h":30.1,"cap":[[1,2,3],[4,5,6],[1,7,0],[1,3,4],[7,1,6],[1,4,6]],"floors":9,"front":6,"side":0,"wall":"#d5d7d1","trim":"#7c9299","survey":22413,"aim":[-2.39,-2.23],"pattern":"ribbon","hand":1,"spacing":3.3,"study":true},
    {"id":"cuhk-international-house-2","model":"IH2","anchor":[-7.44,1279.58],"angle":0,"roof":[[-19,1297],[-7,1284],[-4,1288],[4,1280],[0,1277],[9,1268],[2,1262],[-25,1290]],"h":33.5,"cap":[[1,2,3],[4,5,6],[1,7,0],[1,3,4],[7,1,6],[1,4,6]],"floors":10,"front":6,"side":0,"wall":"#dbd4c5","trim":"#95705b","survey":22585,"aim":[-2.31,-2.04],"pattern":"gallery","hand":-1,"spacing":3.6599999999999997,"study":true},
    {"id":"cuhk-university-residence-no-3","model":"R3","anchor":[-149.85,1525.36],"angle":0,"roof":[[-149,1535],[-147,1530],[-132,1535],[-129,1525],[-133,1523],[-134,1525],[-164,1516],[-163,1514],[-167,1513],[-170,1523],[-155,1528],[-157,1533]],"h":30.5,"cap":[[5,2,3],[3,4,5],[6,7,8],[6,9,10],[10,11,0],[2,5,1],[9,6,8],[10,0,1],[1,5,6],[6,10,1]],"floors":9,"front":5,"side":1,"wall":"#d5d7d1","trim":"#7c9299","survey":73556,"aim":[0.48,-2.77],"pattern":"gallery","hand":1,"spacing":3.6599999999999997,"study":true},
    {"id":"cuhk-university-residence-no-10","model":"R10","anchor":[368.87,1143.89],"angle":0,"roof":[[371,1160],[381,1156],[376,1143],[377,1143],[376,1139],[375,1140],[370,1127],[360,1130],[364,1141],[356,1144],[358,1152],[367,1149]],"h":30.7,"cap":[[11,1,2],[5,3,4],[8,6,7],[11,9,10],[1,11,0],[3,5,2],[6,8,5],[9,11,8],[11,2,5],[5,8,11]],"floors":9,"front":1,"side":5,"wall":"#e2e1d8","trim":"#879ea6","survey":22637,"aim":[5.49,3.2],"pattern":"arcade","hand":-1,"spacing":4.02,"study":true},
    {"id":"cuhk-university-residence-no-11","model":"R11","anchor":[389.06,1202.31],"angle":0,"roof":[[391,1218],[401,1215],[396,1202],[397,1201],[396,1198],[395,1198],[390,1185],[381,1188],[385,1200],[375,1203],[378,1210],[387,1207]],"h":31.5,"cap":[[11,1,2],[5,3,4],[8,6,7],[8,9,10],[1,11,0],[3,5,2],[6,8,5],[8,10,11],[8,2,5],[2,8,11]],"floors":9,"front":1,"side":5,"wall":"#e2e1d8","trim":"#879ea6","survey":81369,"aim":[5.38,3.53],"pattern":"arcade","hand":1,"spacing":4.38,"study":true},
    {"id":"cuhk-university-residence-no-12","model":"R12","anchor":[255.32,1183.07],"angle":0,"roof":[[257,1197],[267,1191],[262,1183],[271,1178],[268,1172],[266,1173],[265,1170],[263,1171],[262,1170],[257,1172],[257,1171],[248,1178],[247,1176],[244,1178],[245,1179],[240,1182],[242,1184],[240,1185],[241,1187],[239,1188],[243,1194],[252,1189]],"h":40.3,"cap":[[0,1,2],[5,3,4],[5,6,7],[7,8,9],[9,10,11],[14,12,13],[14,15,16],[16,17,18],[18,19,20],[21,0,2],[3,5,2],[2,7,9],[12,14,11],[21,16,18],[18,20,21],[7,2,5],[2,9,11],[21,14,16],[11,21,2],[14,21,11]],"floors":12,"front":0,"side":10,"wall":"#d3b4a2","trim":"#8c5142","survey":22698,"aim":[3.81,6.23],"pattern":"shaft","hand":-1,"spacing":4.74,"study":true},
    {"id":"cuhk-university-residence-no-13","model":"R13","anchor":[294.21,1185.96],"angle":0,"roof":[[295,1200],[305,1194],[301,1186],[310,1181],[307,1175],[306,1176],[304,1173],[302,1174],[301,1173],[296,1176],[295,1174],[292,1176],[293,1177],[287,1181],[286,1179],[283,1181],[284,1183],[279,1185],[280,1187],[278,1188],[282,1197],[291,1192]],"h":39.9,"cap":[[21,1,2],[5,3,4],[5,6,7],[7,8,9],[12,10,11],[13,14,15],[16,17,18],[18,19,20],[1,21,0],[3,5,2],[2,7,9],[10,12,9],[13,15,16],[21,18,20],[12,2,9],[7,2,5],[16,21,13],[18,21,16],[13,2,12],[2,13,21]],"floors":11,"front":0,"side":2,"wall":"#e0dcd4","trim":"#748383","survey":55139,"aim":[3.3,6.29],"pattern":"shaft","hand":1,"spacing":3.3,"study":true},
    {"id":"cuhk-university-residence-no-14","model":"R14","anchor":[275.76,1240.41],"angle":0,"roof":[[281,1256],[287,1253],[286,1251],[288,1250],[287,1248],[289,1247],[286,1242],[287,1242],[286,1239],[284,1239],[280,1229],[279,1230],[276,1226],[275,1227],[274,1225],[271,1226],[270,1225],[265,1228],[270,1237],[262,1241],[268,1251],[276,1247]],"h":46.3,"cap":[[0,1,2],[2,3,4],[4,5,6],[6,7,8],[9,10,11],[11,12,13],[13,14,15],[15,16,17],[18,19,20],[21,0,2],[21,4,6],[6,8,9],[18,11,13],[18,15,17],[18,20,21],[4,21,2],[11,18,9],[15,18,13],[9,21,6],[21,9,18]],"floors":13,"front":19,"side":9,"wall":"#e4d9bf","trim":"#776356","survey":243390,"aim":[-6.13,3.19],"pattern":"screen","hand":-1,"spacing":3.6599999999999997,"study":true},
    {"id":"cuhk-university-residence-no-15","model":"R15","anchor":[236.17,1292.81],"angle":0,"roof":[[238,1306],[248,1301],[244,1293],[252,1288],[247,1280],[245,1279],[238,1282],[238,1281],[225,1288],[226,1290],[221,1292],[222,1294],[220,1295],[222,1298],[220,1299],[224,1305],[234,1299]],"h":30.8,"cap":[[16,1,2],[2,3,4],[4,5,6],[6,7,8],[9,10,11],[11,12,13],[13,14,15],[1,16,0],[2,4,6],[6,8,9],[9,11,13],[13,15,16],[16,2,6],[16,9,13],[9,16,6]],"floors":9,"front":7,"side":15,"wall":"#d5d7d1","trim":"#7c9299","survey":83118,"aim":[-2.66,-4.74],"pattern":"gallery","hand":1,"spacing":4.02,"study":true},
    {"id":"cuhk-university-residence-no-16","model":"R16","anchor":[357.71,1266.83],"angle":0,"roof":[[364,1285],[369,1282],[367,1278],[368,1277],[364,1271],[365,1270],[364,1269],[372,1264],[371,1261],[372,1260],[369,1255],[360,1261],[357,1259],[356,1260],[352,1253],[351,1254],[348,1250],[343,1254],[346,1261],[347,1260],[349,1264],[345,1266],[344,1268],[346,1270],[348,1269],[349,1271],[352,1270],[353,1271],[350,1273],[352,1275],[350,1276],[352,1279],[357,1276],[362,1284],[363,1283]],"h":37.8,"cap":[[34,1,2],[2,3,4],[4,5,6],[6,7,8],[8,9,10],[11,12,13],[13,14,15],[15,16,17],[17,18,19],[24,21,22],[22,23,24],[24,25,26],[27,28,29],[29,30,31],[32,33,34],[1,34,0],[11,8,10],[19,15,17],[21,24,20],[32,29,31],[32,34,2],[8,11,6],[15,19,13],[20,24,26],[29,32,27],[32,2,4],[26,11,13],[20,13,19],[6,27,4],[27,32,4],[26,13,20],[11,27,6],[11,26,27]],"floors":11,"front":10,"side":6,"wall":"#e2e1d8","trim":"#879ea6","survey":22524,"aim":[3.87,-5.03],"pattern":"arcade","hand":-1,"spacing":4.38,"study":true},
    {"id":"cuhk-university-residence-no-17","model":"R17","anchor":[396.37,1298.95],"angle":0,"roof":[[391,1294],[380,1290],[377,1296],[379,1297],[379,1298],[387,1301],[386,1307],[388,1309],[389,1306],[392,1307],[393,1305],[395,1306],[394,1308],[396,1309],[395,1311],[398,1313],[401,1307],[405,1308],[404,1309],[409,1311],[410,1310],[412,1311],[414,1305],[410,1303],[411,1302],[404,1299],[402,1296],[406,1286],[400,1284],[399,1285],[397,1284],[393,1293],[392,1292]],"h":45.5,"cap":[[3,1,2],[3,4,5],[8,6,7],[8,9,10],[11,12,13],[13,14,15],[17,18,19],[20,21,22],[23,24,25],[29,27,28],[29,30,31],[31,32,0],[1,3,0],[6,8,5],[16,13,15],[17,19,20],[20,22,23],[27,29,26],[0,3,5],[5,8,10],[13,16,11],[17,20,23],[26,29,31],[10,0,5],[26,10,11],[25,17,23],[10,26,31],[10,31,0],[17,25,16],[11,25,26],[25,11,16]],"floors":13,"front":0,"side":26,"wall":"#e2e1d8","trim":"#879ea6","survey":22648,"aim":[-6.2,-3.96],"pattern":"arcade","hand":1,"spacing":4.74,"study":true},
    {"id":"cuhk-jockey-club-postgraduate-hall-3","model":"PGH3","anchor":[142.76,990.48],"angle":0,"roof":[[128,1004],[125,1011],[134,1016],[135,1014],[134,1013],[136,1009],[138,1010],[146,996],[149,993],[148,992],[150,989],[152,990],[161,977],[165,980],[167,976],[158,971],[156,971],[154,969],[153,971],[151,971],[147,968],[145,971],[148,973],[142,983],[137,980],[134,985],[140,989],[137,991],[132,987],[128,995],[131,997],[127,1003]],"h":35.2,"cap":[[4,1,2],[2,3,4],[5,6,7],[7,8,9],[10,11,12],[12,13,14],[12,15,16],[16,17,18],[22,20,21],[23,24,25],[27,28,29],[30,31,0],[1,4,0],[26,7,9],[15,12,14],[20,22,19],[23,25,26],[27,29,30],[5,0,4],[12,22,10],[18,12,16],[18,19,22],[10,26,9],[7,30,5],[0,5,30],[23,10,22],[12,18,22],[30,7,27],[26,10,23],[27,7,26]],"floors":10,"front":6,"side":11,"wall":"#dadcd6","trim":"#547383","survey":329822,"aim":[-0.43,7.14],"pattern":"gallery","hand":-1,"spacing":3.3,"study":true},
    {"id":"cuhk-centralized-general-research-laboratory-complex-block-2","model":"A9","anchor":[-13.5,903.0],"angle":0,"roof":[[25,881],[-56,890],[-52,925],[29,916]],"h":28.7,"cap":[[0,1,2],[2,3,0]],"floors":8,"front":0,"side":2,"wall":"#dadcd6","trim":"#547383","survey":286641,"aim":[-1.14,-9.97],"pattern":"glass","hand":1,"spacing":3.6599999999999997,"study":true},
    {"id":"cuhk-lo-kwee-seong-integrated-biomedical-sciences-building","model":"A8","anchor":[-51.04,849.09],"angle":0,"roof":[[-18,830],[-27,831],[-27,832],[-73,837],[-72,839],[-78,840],[-79,837],[-86,838],[-83,868],[-75,867],[-76,865],[-70,865],[-70,866],[-24,860],[-24,861],[-15,860]],"h":40.1,"cap":[[0,1,2],[2,3,4],[5,6,7],[8,9,10],[11,12,13],[13,14,15],[15,0,2],[10,5,8],[5,7,8],[4,13,2],[13,15,2],[11,5,10],[13,4,11],[5,11,4]],"floors":11,"front":12,"side":2,"wall":"#e2e7e8","trim":"#8899aa","survey":168968,"aim":[2.3,7.93],"pattern":"ribbon","hand":-1,"spacing":4.02,"study":true,"courts":[[[-45,844],[-32,843],[-31,851],[-44,852]]],"panels":[[[-18.0,830.0],[-27.0,831.0],[-27.0,832.0]],[[-45.0,844.0],[-73.0,837.0],[-72.0,839.0]],[[-78.0,840.0],[-79.0,837.0],[-86.0,838.0]],[[-83.0,868.0],[-75.0,867.0],[-76.0,865.0]],[[-44.0,852.0],[-70.0,865.0],[-70.0,866.0]],[[-72.0,839.0],[-44.0,852.0],[-45.0,844.0]],[[-24.0,860.0],[-24.0,861.0],[-15.0,860.0]],[[-32.0,843.0],[-18.0,830.0],[-27.0,832.0]],[[-76.0,865.0],[-78.0,840.0],[-83.0,868.0]],[[-78.0,840.0],[-86.0,838.0],[-83.0,868.0]],[[-44.0,852.0],[-72.0,839.0],[-70.0,865.0]],[[-24.0,860.0],[-44.0,852.0],[-70.0,866.0]],[[-18.0,830.0],[-32.0,843.0],[-15.0,860.0]],[[-70.0,865.0],[-78.0,840.0],[-76.0,865.0]],[[-78.0,840.0],[-70.0,865.0],[-72.0,839.0]],[[-44.0,852.0],[-24.0,860.0],[-31.0,851.0]],[[-73.0,837.0],[-45.0,844.0],[-27.0,832.0]],[[-15.0,860.0],[-31.0,851.0],[-24.0,860.0]],[[-27.0,832.0],[-45.0,844.0],[-32.0,843.0]],[[-31.0,851.0],[-15.0,860.0],[-32.0,843.0]]]},
    {"id":"cuhk-c-w-chu-college-piazza","model":"CW1","anchor":[198.19,1102.61],"angle":0,"roof":[[197,1080],[180,1077],[179,1080],[177,1079],[172,1103],[174,1104],[172,1116],[180,1117],[180,1116],[190,1118],[190,1119],[206,1122],[206,1120],[214,1121],[221,1117],[220,1116],[232,1107],[231,1106],[234,1104],[231,1100],[237,1096],[236,1095],[235,1096],[230,1088],[225,1092],[225,1093],[215,1100],[217,1103],[209,1108],[192,1106]],"h":26.6,"cap":[[0,1,2],[2,3,4],[8,6,7],[12,10,11],[15,13,14],[15,16,17],[17,18,19],[20,21,22],[25,23,24],[25,26,27],[29,0,2],[2,4,5],[6,8,5],[10,12,9],[28,13,15],[27,19,25],[19,20,22],[23,25,22],[29,2,5],[29,8,9],[13,28,12],[19,22,25],[8,29,5],[29,9,12],[19,27,17],[12,28,29],[17,27,15],[27,28,15]],"floors":8,"front":28,"side":29,"wall":"#d9d8d2","trim":"#637e84","survey":99397,"aim":[4,-6]},
    {"id":"cuhk-wen-lin-tang","model":"C31","anchor":[336.18,2426.19],"angle":0,"roof":[[346,2444],[352,2439],[347,2433],[349,2430],[344,2425],[342,2426],[338,2422],[340,2420],[329,2409],[321,2417],[322,2418],[321,2419],[328,2426],[327,2427],[328,2430],[330,2430],[332,2428],[340,2439]],"h":9.1,"cap":[[0,1,2],[5,3,4],[6,7,8],[8,9,10],[10,11,12],[12,13,14],[12,15,16],[2,17,0],[3,5,2],[6,8,10],[15,12,14],[17,2,5],[12,6,10],[6,12,16],[17,5,16],[6,16,5]],"floors":3,"front":7,"side":16,"wall":"#f3f1ed","trim":"#403c50","survey":129291,"aim":[-0.96,-6.66]},
    {"id":"cuhk-chan-kwan-tung-inter-university-hall","model":"H17a","anchor":[640.81,1692.0],"angle":0,"roof":[[648,1697],[649,1690],[648,1688],[646,1687],[646,1684],[642,1685],[642,1686],[639,1687],[638,1685],[632,1687],[633,1692],[636,1691],[637,1695],[634,1695],[635,1700],[637,1701],[638,1700],[641,1700],[641,1698]],"h":16.9,"cap":[[3,1,2],[3,4,5],[7,8,9],[9,10,11],[12,13,14],[14,15,16],[16,17,18],[1,18,0],[3,5,6],[7,9,11],[12,14,16],[1,3,18],[18,6,7],[12,7,11],[18,12,16],[18,7,12],[6,18,3]],"floors":5,"front":0,"side":18,"wall":"#f1ebdf","trim":"#907963","survey":246028,"aim":[4.38,0.85],"wings":[[[[648,1697],[652,1697],[650,1684],[646,1684],[646,1687],[647,1687],[649,1690],[649,1694],[648,1694]],[[5,3,4],[7,8,0],[3,5,2],[7,0,1],[2,5,6],[6,7,1],[1,2,6]],5.7]]},
    {"id":"cuhk-water-sports-centre","model":"E4","anchor":[1019.28,1843.14],"angle":0,"roof":[[1026,1840],[1014,1840],[1013,1844],[1011,1844],[1011,1846],[1026,1846]],"h":3.7,"cap":[[5,1,2],[2,3,4],[1,5,0],[5,2,4]],"floors":1,"front":4,"side":0,"wall":"#e5e3d6","trim":"#387980","survey":11684,"aim":[-0.44,1.63],"wings":[[[[1026,1838],[1026,1828],[1018,1828],[1018,1838]],[[0,1,2],[2,3,0]],5]]},
    {"id":"cuhk-mona-shaw-hall","model":"S7","anchor":[-276.63,1284.84],"angle":0,"roof":[[-301,1261],[-303,1265],[-304,1264],[-307,1269],[-306,1269],[-307,1271],[-308,1270],[-310,1274],[-266,1301],[-269,1305],[-261,1310],[-258,1306],[-250,1311],[-244,1301],[-247,1299],[-244,1295],[-258,1287],[-260,1291],[-280,1279],[-274,1268],[-287,1260],[-291,1267],[-294,1266]],"h":28.3,"cap":[[4,2,3],[5,6,7],[8,9,10],[14,12,13],[14,15,16],[21,19,20],[22,0,1],[2,4,1],[18,7,8],[8,10,11],[12,14,11],[14,16,17],[19,21,18],[4,22,1],[22,4,5],[17,8,11],[11,14,17],[5,21,22],[7,18,5],[8,17,18],[21,5,18]],"floors":7,"front":7,"side":17,"wall":"#efefeb","trim":"#995830","survey":286640,"aim":[-6.48,1.52]}
  );
  packets.push(
    [21.8,[[-159,1731],[-85,1731],[-85,1737],[-81,1737],[-81,1749],[-102,1749],[-102,1742],[-159,1743]]],
    [25.2,[[-183,1713],[-181,1712],[-182,1711],[-181,1710],[-182,1708],[-180,1705],[-180,1682],[-179,1679],[-164,1641],[-155,1647],[-169,1681],[-169,1705],[-167,1708],[-168,1710],[-167,1711],[-168,1712],[-165,1713],[-169,1719],[-169,1720],[-179,1720]]],
    [42.2,[[-103,1762],[-103,1750],[-68,1751],[-68,1763]]],
    [29.0,[[-122,1720],[-122,1703],[-56,1704],[-44,1704],[-44,1712],[-45,1778],[-56,1778],[-56,1763],[-68,1763],[-68,1751],[-68,1720]]],
    [13.2,[[58,1806],[58,1795],[58,1783],[106,1783],[106,1795],[98,1795],[98,1799],[102,1799],[102,1814],[91,1814],[91,1799],[95,1799],[95,1794],[86,1794],[86,1806]]],
    [7.7,[[40,1780],[58,1780],[58,1783],[58,1795],[41,1795]]],
    [17.8,[[36,1877],[36,1865],[36,1863],[44,1861],[61,1863],[61,1850],[51,1850],[51,1839],[105,1839],[105,1852],[84,1852],[84,1866],[125,1866],[125,1878],[94,1878],[94,1885],[58,1884],[58,1877],[44,1877]]],
    [16.1,[[220,1537],[247,1505],[255,1510],[252,1514],[256,1516],[262,1521],[259,1525],[261,1528],[256,1534],[259,1536],[252,1543],[239,1556],[226,1562],[223,1557],[230,1546],[229,1539],[221,1540]]],
    [19.2,[[311,1720],[311,1702],[427,1704],[427,1723],[364,1721],[359,1721]]],
    [32.0,[[434,1762],[432,1762],[434,1774],[434,1795],[451,1795],[451,1756],[434,1756]]],
    [38.2,[[406,1748],[406,1726],[479,1727],[479,1750]]],
    [11.2,[[480,1838],[471,1835],[471,1833],[463,1831],[458,1840],[461,1841],[460,1843],[469,1845],[468,1847],[474,1850]]],
    [10.6,[[641,1709],[655,1705],[657,1716],[643,1721]]],
    [6.0,[[-50,1854],[-50,1847],[-64,1845],[-64,1853],[-57,1853],[-57,1855]]],
    [12.8,[[600,1877],[601,1880],[563,1885],[565,1894],[572,1893],[573,1901],[597,1897],[596,1893],[603,1893],[604,1897],[614,1896],[610,1875]]],
    [17.4,[[368,2276],[367,2275],[364,2278],[364,2283],[366,2286],[368,2285],[372,2292],[366,2295],[376,2313],[377,2312],[378,2314],[376,2316],[377,2318],[386,2314],[385,2312],[388,2310],[377,2290],[386,2285],[378,2270]]],
    [10.2,[[239,2175],[229,2181],[264,2240],[269,2237],[289,2274],[300,2267],[279,2231],[273,2234]]],
    [34.3,[[273,2196],[291,2186],[294,2193],[298,2190],[306,2203],[316,2197],[320,2203],[305,2211],[309,2219],[293,2229],[289,2221],[279,2207]]],
    [29.9,[[258,2169],[278,2157],[285,2167],[295,2162],[299,2167],[285,2176],[291,2186],[273,2196],[271,2191]]],
    [20.3,[[175,2008],[179,2004],[182,2006],[180,2008],[182,2010],[184,2008],[186,2010],[188,2008],[186,2006],[188,2004],[186,2002],[184,2004],[180,2000],[221,1954],[213,1947],[207,1954],[204,1948],[199,1952],[204,1957],[184,1980],[185,1981],[168,1999],[172,2003],[172,2004]]],
    [5.1,[[182,2014],[188,2008],[186,2006],[188,2004],[186,2002],[184,2004],[180,2000],[221,1954],[213,1947],[207,1954],[204,1948],[199,1952],[204,1957],[184,1980],[185,1981],[168,1999],[172,2003],[172,2004]]],
    [19.5,[[200,2031],[183,2031],[183,2048],[200,2047]]],
    [26.5,[[365,2223],[364,2221],[368,2217],[362,2207],[357,2210],[348,2195],[374,2180],[368,2169],[326,2193],[341,2220],[343,2219],[349,2229],[352,2228],[353,2231]]],
    [7.6,[[323,2170],[330,2167],[335,2177],[338,2183],[331,2186]]],
    [5.1,[[647,2159],[640,2153],[621,2172],[629,2179]]],
    [9.9,[[625,2182],[622,2180],[621,2183],[615,2180],[600,2206],[609,2211]]],
    [9.0,[[329,2024],[331,2029],[316,2035],[318,2040],[321,2039],[322,2043],[351,2032],[347,2024],[337,2027],[336,2022]]],
    [10.4,[[379,1999],[375,1995],[369,2002],[368,2001],[366,2004],[364,2003],[355,2013],[357,2015],[352,2020],[360,2027],[380,2004],[377,2002]]],
    [15.6,[[720,1969],[723,1958],[756,1964],[753,1975]]],
    [12.5,[[697,2024],[699,2014],[727,2020],[725,2030]]],
    [36.9,[[481,1853],[487,1853],[488,1857],[518,1853],[517,1844],[519,1844],[518,1840],[516,1840],[515,1832],[485,1836],[486,1839],[483,1839],[482,1841],[479,1839],[475,1848]]],
    [31.7,[[563,1817],[562,1813],[564,1813],[561,1804],[536,1807],[537,1812],[534,1812],[538,1820]]],
    [53.6,[[720,2083],[729,2074],[728,2073],[733,2070],[765,2036],[753,2023],[751,2026],[745,2023],[714,2066]]],
    [22.5,[[406,1968],[426,1946],[455,1974],[434,1995]]],
    [19.5,[[618,1558],[628,1558],[626,1529],[653,1527],[654,1544],[642,1545],[644,1571],[619,1572]]],
    [24.6,[[335,1661],[340,1648],[365,1648],[369,1642],[388,1644],[389,1633],[454,1638],[450,1652],[400,1648],[400,1660],[386,1659],[383,1669]]],
    [18.5,[[85,1579],[85,1572],[100,1572],[100,1569],[128,1569],[128,1564],[147,1564],[147,1560],[172,1560],[172,1592],[147,1591],[147,1584],[138,1584],[138,1589],[135,1589],[135,1584],[94,1582],[94,1579]]],
    [28.7,[[81,1472],[81,1464],[157,1464],[157,1472],[150,1472],[150,1499],[132,1499],[132,1505],[131,1505],[131,1506],[130,1506],[129,1506],[128,1505],[128,1499],[127,1499],[111,1499],[109,1499],[109,1505],[109,1506],[108,1506],[107,1506],[106,1506],[106,1505],[106,1499],[87,1499],[88,1472],[99,1488],[112,1488],[112,1485],[111,1485],[111,1472],[99,1472],[125,1488],[139,1488],[139,1472],[127,1472],[127,1485],[125,1485]]],
    [17.1,[[157,1503],[159,1502],[158,1499],[161,1498],[162,1499],[167,1496],[176,1510],[175,1512],[188,1530],[187,1531],[190,1537],[180,1544],[171,1530],[173,1530],[164,1516],[165,1515]]],
    [15.3,[[75,1312],[81,1303],[92,1311],[93,1308],[97,1310],[96,1312],[105,1319],[106,1317],[118,1324],[112,1332],[101,1324],[100,1327],[96,1324],[97,1323],[88,1318],[87,1319]]],
    [33.0,[[29,1483],[32,1481],[35,1483],[35,1424],[48,1425],[48,1434],[49,1435],[50,1436],[50,1437],[50,1438],[50,1440],[49,1441],[48,1442],[48,1479],[62,1479],[62,1481],[62,1483],[64,1483],[65,1484],[65,1486],[64,1487],[63,1488],[62,1489],[61,1491],[60,1492],[58,1492],[57,1492],[55,1492],[54,1491],[53,1489],[52,1488],[51,1486],[51,1485],[47,1485],[47,1491],[35,1491],[36,1484],[35,1484],[33,1486]]],
    [22.6,[[-309,1321],[-301,1310],[-287,1319],[-282,1310],[-265,1320],[-278,1340],[-284,1336],[-293,1351],[-302,1346],[-293,1330]]],
    [6.6,[[-267,1380],[-258,1378],[-259,1374],[-255,1373],[-252,1373],[-249,1377],[-251,1381],[-251,1383],[-245,1412],[-255,1414],[-261,1385],[-265,1386]]],
    [22.7,[[-364,1300],[-357,1288],[-347,1295],[-340,1285],[-335,1287],[-329,1291],[-337,1305],[-325,1359],[-337,1361],[-351,1308]]],
    [25.4,[[-369,1278],[-356,1257],[-333,1270],[-337,1277],[-341,1281],[-352,1274],[-359,1286]]],
    [54.1,[[564,1839],[566,1852],[597,1847],[598,1856],[608,1854],[605,1833]]],
    [39.2,[[564,1859],[553,1854],[535,1891],[546,1897]]],
    [29.0,[[740,1665],[760,1657],[760,1654],[762,1653],[764,1651],[765,1651],[776,1628],[778,1628],[778,1627],[779,1627],[779,1625],[779,1624],[796,1617],[797,1620],[798,1619],[798,1618],[799,1618],[800,1618],[797,1616],[806,1598],[815,1602],[806,1620],[804,1619],[804,1620],[804,1621],[804,1622],[803,1622],[803,1623],[802,1623],[801,1624],[800,1624],[799,1623],[800,1625],[785,1632],[784,1630],[784,1631],[783,1631],[782,1632],[781,1635],[782,1637],[776,1651],[778,1652],[779,1656],[779,1659],[796,1665],[817,1665],[817,1674],[794,1675],[770,1665],[767,1666],[764,1665],[743,1674]]],
    [13.5,[[562,1691],[586,1658],[596,1664],[573,1698]]],
    [15.4,[[532,1706],[542,1698],[549,1707],[539,1715]]],
    [13.2,[[513,1716],[523,1706],[531,1715],[520,1724]]],
    [9.6,[[-182,2036],[-189,2040],[-178,2056],[-177,2055],[-175,2058],[-167,2054],[-165,2058],[-153,2051],[-159,2039],[-168,2044],[-167,2045],[-171,2048],[-175,2048]]],
    [24.9,[[281,1969],[292,1966],[289,1957],[298,1953],[301,1962],[310,1959],[314,1969],[286,1979]]],
    [22.5,[[935,1372],[944,1357],[960,1367],[951,1382]]],
    [14.7,[[1004,1432],[1005,1432],[1005,1426],[1010,1425],[1010,1422],[1018,1418],[1019,1431],[1045,1428],[1046,1442],[1043,1442],[1044,1446],[1035,1449],[1035,1452],[1028,1453],[1027,1442],[1012,1444],[1011,1439],[1004,1441]]],
    [20.7,[[793,2122],[848,2068],[843,2095],[834,2099],[828,2104],[824,2108],[821,2113],[820,2118],[836,2134],[829,2164],[827,2164],[794,2132],[798,2127]]],
    [6.0,[[790,2185],[800,2176],[803,2179],[793,2188]]],
    [29.0,[[216,1776],[245,1775],[271,1775],[275,1770],[280,1771],[288,1778],[289,1784],[278,1789],[278,1830],[279,1840],[220,1840],[220,1793],[218,1791],[232,1817],[270,1817],[270,1795],[232,1796]]],
    [13.8,[[586,1650],[588,1640],[593,1642],[594,1639],[603,1641],[601,1648],[598,1648],[597,1650],[599,1650],[597,1657],[589,1654],[591,1651]]],
    [25.2,[[418,2011],[434,1995],[455,1974],[458,1971],[474,1987],[462,1999],[479,2018],[451,2032],[437,2016],[430,2023]]],
    [35.5,[[161,1034],[162,1032],[164,1033],[167,1029],[165,1028],[176,1011],[179,1013],[181,1010],[179,1009],[187,998],[182,996],[184,993],[187,994],[190,997],[192,994],[196,997],[196,996],[204,1001],[203,1005],[199,1002],[197,1004],[194,1009],[192,1013],[191,1014],[195,1018],[194,1020],[192,1023],[185,1019],[183,1023],[181,1027],[176,1033],[176,1034],[174,1033],[170,1040],[163,1035]]],
    [3.4,[[161,1034],[162,1032],[164,1033],[167,1029],[165,1028],[176,1011],[179,1013],[181,1010],[179,1009],[187,998],[182,996],[184,993],[187,994],[189,990],[195,993],[195,992],[210,1002],[206,1009],[197,1004],[194,1009],[198,1011],[195,1014],[192,1013],[191,1014],[195,1018],[194,1020],[199,1023],[196,1029],[183,1023],[181,1027],[191,1031],[185,1038],[176,1033],[176,1034],[174,1033],[170,1040]]],
    [29.1,[[26,1259],[35,1256],[33,1250],[35,1249],[34,1245],[41,1242],[45,1255],[48,1255],[48,1258],[47,1258],[52,1275],[48,1277],[47,1276],[41,1277],[38,1265],[29,1268]]],
    [15.7,[[37,1202],[41,1194],[53,1199],[54,1197],[57,1199],[56,1200],[70,1208],[68,1213],[67,1211],[64,1216],[54,1211],[50,1220],[41,1217],[48,1206],[44,1205],[44,1207],[40,1205],[41,1204]]],
    [27.1,[[3,1185],[5,1180],[4,1180],[7,1176],[21,1183],[22,1180],[25,1183],[24,1185],[36,1190],[32,1198],[27,1196],[26,1198],[23,1196],[24,1194],[22,1193],[17,1204],[8,1200],[14,1190]]],
    [30.1,[[-36,1339],[-8,1310],[-1,1317],[-12,1329],[-8,1332],[-13,1338],[-17,1334],[-29,1345]]],
    [33.5,[[-26,1290],[2,1261],[8,1268],[0,1277],[3,1280],[-4,1288],[-7,1285],[-19,1297]]],
    [30.5,[[-172,1522],[-169,1510],[-131,1520],[-134,1532],[-148,1528],[-149,1532],[-158,1529],[-157,1525]]],
    [30.7,[[356,1142],[365,1139],[361,1128],[372,1125],[382,1156],[371,1160],[368,1149],[359,1152]]],
    [16.4,[[379,1204],[387,1200],[384,1189],[395,1186],[407,1218],[396,1222],[391,1211],[383,1214]]],
    [40.3,[[239,1187],[268,1169],[273,1177],[265,1183],[268,1189],[259,1196],[254,1189],[245,1195]]],
    [39.9,[[278,1189],[307,1172],[312,1180],[304,1186],[308,1193],[298,1199],[294,1193],[284,1198]]],
    [46.3,[[261,1240],[269,1235],[263,1225],[273,1218],[291,1247],[279,1254],[274,1246],[267,1250]]],
    [30.8,[[217,1294],[246,1276],[252,1287],[243,1292],[247,1299],[238,1306],[233,1299],[224,1304]]],
    [37.8,[[341,1253],[350,1247],[358,1259],[368,1253],[374,1262],[364,1269],[372,1281],[363,1288],[356,1278],[351,1281],[343,1267],[347,1265]]],
    [45.5,[[375,1296],[379,1284],[391,1290],[397,1279],[407,1284],[402,1294],[415,1301],[411,1311],[400,1307],[397,1312],[383,1306],[386,1300]]],
    [35.2,[[125,1010],[126,1008],[129,1003],[128,1003],[131,998],[128,996],[132,988],[138,991],[140,989],[134,986],[135,983],[137,980],[142,983],[145,978],[148,973],[145,971],[146,968],[148,969],[153,971],[154,969],[158,971],[159,970],[166,976],[167,976],[165,980],[164,979],[161,977],[159,980],[157,984],[153,990],[149,989],[148,990],[147,992],[148,992],[146,997],[142,1004],[138,1010],[136,1009],[134,1013],[135,1014],[134,1017]]],
    [3.7,[[112,1013],[119,1003],[126,1008],[129,1003],[128,1003],[131,998],[128,996],[132,988],[138,991],[140,989],[134,986],[135,983],[133,982],[138,973],[145,978],[148,973],[145,971],[146,968],[148,969],[150,966],[157,969],[158,969],[167,974],[166,976],[167,976],[165,980],[164,979],[163,982],[159,980],[157,984],[162,988],[157,996],[148,990],[147,992],[148,992],[146,997],[155,1001],[149,1009],[142,1004],[138,1010],[136,1009],[134,1013],[135,1014],[139,1017],[137,1019],[150,1028],[149,1030],[152,1031],[145,1042],[142,1041],[141,1043],[113,1025],[119,1018]]],
    [20.0,[[-85,837],[-78,837],[-78,841],[-72,839],[-73,836],[-18,831],[-15,860],[-82,867],[-44,844],[-44,853],[-31,852],[-32,843]]],
    [26.6,[[172,1116],[174,1104],[173,1104],[176,1080],[179,1080],[180,1076],[197,1080],[193,1105],[209,1108],[217,1103],[215,1100],[231,1090],[233,1092],[236,1096],[231,1101],[234,1104],[232,1106],[233,1107],[220,1116],[214,1121],[206,1120],[205,1122],[190,1120],[191,1117],[180,1116],[180,1117]]],
    [9.1,[[352,2439],[347,2433],[349,2430],[344,2425],[342,2426],[338,2422],[340,2420],[329,2409],[321,2417],[321,2419],[328,2426],[328,2430],[332,2428],[340,2439],[346,2444]]],
    [14.5,[[633,1690],[650,1686],[653,1700],[638,1703]]],
    [31.5,[[401,1215],[396,1202],[396,1198],[390,1185],[381,1188],[385,1200],[375,1203],[378,1210],[387,1207],[391,1218]]],
    [3.7,[[125,1011],[134,1016],[136,1009],[138,1010],[142,1004],[149,1009],[154,1001],[146,996],[149,993],[148,992],[149,991],[157,995],[162,988],[156,984],[159,980],[163,982],[167,975],[151,966],[145,971],[148,973],[145,977],[138,973],[133,982],[135,984],[134,985],[140,989],[137,991],[132,987],[128,995],[131,997],[127,1003],[128,1004]]],
    [8.2,[[31,892],[27,893],[25,881],[-56,890],[-52,925],[33,915]]],
    [19.1,[[758,1979],[759,1974],[757,1974],[758,1969],[728,1962],[727,1967],[724,1966],[723,1971],[726,1972],[725,1973],[756,1980]]],
    [13.0,[[722,2018],[700,2013],[699,2024],[719,2027]]],
    [7.6,[[336,2182],[329,2169],[323,2172],[331,2185]]],
    [30.1,[[429,2000],[418,2011],[430,2023],[437,2017],[447,2028],[452,2024]]],
    [16.2,[[429,2000],[452,2024],[463,2012],[450,2000],[456,1998],[444,1986]]],
    [11.9,[[463,2012],[447,2028],[451,2031],[471,2021],[468,2018],[474,2012],[458,1996],[450,2000]]],
    [20.2,[[458,1972],[444,1986],[456,1998],[458,1996],[461,1999],[473,1987]]],
    [24.9,[[313,1971],[309,1962],[298,1966],[295,1955],[276,1963],[284,1982]]],
    [27.3,[[396,1893],[386,1907],[391,1911],[388,1915],[386,1914],[383,1916],[381,1914],[377,1918],[379,1920],[374,1925],[384,1935],[387,1932],[388,1933],[396,1925],[392,1920],[396,1914],[403,1919],[414,1905]]],
    [22.5,[[420,1964],[421,1965],[416,1970],[415,1969],[411,1973],[431,1993],[434,1989],[433,1988],[440,1985],[441,1986],[448,1979],[427,1958]]],
    [6.8,[[1014,1840],[1011,1846],[1026,1846],[1026,1840]]],
    [6.2,[[798,2173],[790,2183],[789,2182],[786,2184],[788,2185],[782,2191],[786,2195],[803,2179]]],
    [20.7,[[847,2076],[809,2112],[808,2111],[806,2113],[807,2114],[800,2120],[802,2122],[797,2126],[801,2130],[800,2132],[817,2149],[818,2148],[829,2158],[833,2157],[834,2155],[837,2141],[831,2135],[835,2130],[831,2128],[830,2129],[817,2116],[827,2106],[826,2105],[828,2103],[830,2105],[840,2098],[837,2095],[839,2094],[843,2098],[845,2097],[849,2078]]],
    [36.5,[[-56,890],[-52,925],[29,916],[25,881]]]
  );
  const byKey=new Map(packets.map(([h,r])=>[r[0].join('/')+'/'+r.length+'/'+r[1].join('/'),[h,r]]));
  function replaces(base,height){
    const [x,,z]=base[0];
    const pair=byKey.get(Math.round(x/.022)+'/'+Math.round(z/.022)+'/'+base.length+'/'+Math.round(base[1][0]/.022)+'/'+Math.round(base[1][2]/.022));
    return !!pair&&Math.abs(pair[0]-height)<.01&&base.every(([e,,s],n)=>
      Math.abs(e/.022-pair[1][n][0])<.01&&Math.abs(s/.022-pair[1][n][1])<.01);
  }
  function place(id){
    return sites.find(t=>t.id===id);
  }
  // Each basis rotates one complete exterior about its own ground anchor.
  function frame(t,emit){
    const rad=t.angle*Math.PI/180,c=Math.cos(rad),s=Math.sin(rad),[x,z]=t.origin||t.anchor;
    const pt=(u,h,v)=>[x+u*c-v*s,h,z+u*s+v*c];
    const face=(ink,...points)=>emit(points.map(p=>pt(...p)),ink);
    const slab=(u,v,w,d,y,h,wall,cap=wall)=>{
      const l=u-w/2,r=u+w/2,a=v-d/2,b=v+d/2;
      const ring=[[l,a],[r,a],[r,b],[l,b]];
      ring.forEach(([e,n],i)=>{
        const [g,m]=ring[(i+1)%4];
        face(wall,[e,y,n],[g,y,m],[g,y+h,m],[e,y+h,n]);
      });
      face(cap,...ring.map(([e,n])=>[e,y+h,n]));
      if(y>0)face(wall,...ring.map(([e,n])=>[e,y,n]));
    };
    const panel=(u,y,v,w,h,ink)=>face(ink,[u,y,v],[u+w,y,v],[u+w,y+h,v],[u,y+h,v]);
    const plan=(u,v,w,d,y,ink)=>face(ink,[u,y,v],[u+w,y,v],[u+w,y,v+d],[u,y,v+d]);
    return {pt,face,slab,panel,plan};
  }
  const pale='#f0ecdf',concrete='#c6bfae',edge='#dcd7c9',dark='#38484e',glass='#436472',sand='#d1b691',stone='#978e7f',green='#78955e';
  function tang({face,slab,panel}){
    // Repeated A-frames with open feet and a horizontal projecting dining floor.
    slab(0,0,46.8,22,-6,6.5,stone);
    slab(0,0,43,16,.5,3.3,dark);
    slab(0,0,52,19,3.8,4.9,pale,concrete);
    for(const sign of [-1,1]){
      const x=sign*27.48;
      face(pale,[x,8.7,-9.5],[x,8.7,9.5],[x,22.4,0]);
      const b=sign*26.04;
      face(glass,[b,5.15,-9.5],[b,5.15,9.5],[b,7.85,9.5],[b,7.85,-9.5]);
      for(let i=-9;i<10;i+=1.5)slab(b,i,.13,.1,5.15,2.7,concrete);
      const v=sign*9.53;
      for(let j=-21;j<22;j+=4)panel(j,4.95,v,3.6,2.7,glass);
      face('#e4e2d8',[-27.8,6.3,sign*10.6],[27.8,6.3,sign*10.6],[27.8,22.7,0],[-27.8,22.7,0]);
      for(let i=0;i<=6;i++){
        const u=55.8*(i/6-.5),foot=sign*14.3;
        for(const dx of [-.62,.62])face('#c3b69c',[u+dx,0,foot],[u+dx,0,foot-sign*1.52],[u+dx,23,.15*sign],[u+dx,23.7,.83*sign]);
        face('#a69c86',[u-.62,0,foot],[u+.62,0,foot],[u+.62,23.7,.83*sign],[u-.62,23.7,.83*sign]);
      }
    }
    slab(0,0,57.2,1.7,22.54,1.16,concrete);
  }
  function pavilion({face,slab,panel}){
    slab(0,-8,19,19,-12,21,'#92867b');
    slab(0,2,19,19,1.2,8,glass);
    for(let i=-9;i<=9;i+=2)slab(i,11.55,.14,.14,1.15,8,edge);
    for(let i=0;i<9;i++)slab(-9.6,15.3-i*.74,5.8,.76,-5,5+i*.55,concrete,edge);
    const corners=[[-12.5,-16,18.9],[12.9,-18.4,20.2],[12.9,18.8,21.6],[-12.5,18.8,19.6]];
    const lip=([u,v])=>[u,8.9+.085*v,v],top=([u,v,h])=>[u,h,v];
    for(let i=0;i<4;i++){
      const p=corners[i],q=corners[(i+1)%4];
      face(i%2?'#b9ac95':'#c2b59e',lip(p),lip(q),top(q),top(p));
      face('#918776',lip(p),lip(q),[0,7.3,0]);
      face('#d7cdc0',top(p),top(q),[2,22.2,0]);
    }
    for(let i=0;i<28;i++)panel(-12+i*.87,11.65,18.86,.105,7.65+i*.064,'#ddd0b3');
    panel(-8,14.95,18.91,4.3,3.1,'#777a6e');
    for(let i=0;i<5;i++)panel(-7.9+i*.85,14.95,18.98,.065,3.1,'#ceb88e');
    slab(2,2,8,12,21.62,.81,concrete,'#c7c4b7');
  }
  function courtyard({face,slab,panel,plan}){
    // Four ranges, leaving the court open all the way down to its pool.
    slab(0,0,45.5,32,-9,10.3,stone,'#ded7c9');
    for(const side of [-1,1]){
      slab(side*17.45,0,10.4,31.5,1.3,10.65,pale,edge);
      slab(0,side*11.7,24.6,8.05,1.3,10.65,pale,edge);
      for(let i=0;i<2;i++){
        const y=1.42+5.3*i;
        panel(-11.95,y,side*7.64,23.9,3.9,'#6f4130');
        panel(-11.95,y,side*15.79,23.9,3.2,glass);
        const u=side*12.19;
        face('#704536',[u,y,-7.7],[u,y,7.7],[u,y+3.9,7.7],[u,y+3.9,-7.7]);
        slab(0,side*7.15,25,1.8,y+3.92,.45,pale);
        slab(side*11.55,0,1.55,15,y+3.92,.45,pale);
      }
      for(let i=-10;i<=10;i+=4)slab(i,side*6.65,.25,.25,1.3,10.3,edge);
      for(let i=-6;i<=6;i+=3)slab(side*11.28,i,.27,.27,1.3,10.3,pale);
      for(let i=-14;i<15;i+=3)slab(side*19,i,5.8,.18,11.98,.27,stone);
    }
    plan(-9,-5,18,10,1.37,'#486c62');
    plan(-8.6,-4.6,17.2,9.2,1.43,'#648e83');
    slab(-2,.3,13.5,1.35,1.43,.23,edge);
    for(const [x,z,r] of [[3.3,-2.6,1.75],[5.9,-2.4,1.24],[2.2,-3.25,.9],[-6,2.1,.87]]){
      for(let j=0;j<6;j++){
        const a=j*Math.PI/3,b=a+Math.PI/3;
        face(j%2?'#7e7968':'#918d7a',[x+r*Math.cos(a),1.44,z+r*Math.sin(a)],[x+r*Math.cos(b),1.44,z+r*Math.sin(b)],[x-.4,1.5+r*1.52,z+.15]);
      }
    }
    // Curved opening on the inside of the gallery, with a dark reveal.
    for(let j=0;j<24;j++){
      const a=j*Math.PI/12,b=a+Math.PI/12;
      const rim=(v,r)=>[r*2.67*Math.cos(v),6.4+r*Math.sin(v),-6.31];
      face('#a15b3a',rim(a,4.85),rim(b,4.85),rim(b,4.43),rim(a,4.43));
    }
  }
  function chapel({slab,panel,face}){
    slab(0,0,35.6,19.8,-6,19.7,'#c5b5bf');
    slab(0,0,38,21.6,13.7,.74,pale,edge);
    slab(0,0,37,21,5.1,.56,pale);
    slab(9,0,.56,.56,14.4,3.8,'#908b84');
    for(const side of [-1,1]){
      const v=side*10;
      panel(-17.7,.25,v,35.4,4.87,dark);
      panel(-17.7,11,v,35.4,2.3,glass);
      for(let i=-17.4;i<9;i+=5.12)slab(i,v,.37,.44,5.66,8.04,pale);
      // Staggered T blocks below, interlocking right angles above.
      for(let j=0;j<7;j++){
        panel(-17.7,.32+j*.68,v*1.008,35.4,.15,pale);
        for(let i=-17.55+(j%2)*.72;i<17.65;i+=1.44)
          panel(i,.32+j*.68,v*1.008,.18,.68,pale);
      }
      panel(8.52,5.66,v,8.97,7.97,dark);
      for(let i=0;i<6;i++)for(let j=0;j<5;j++){
        const x=8.52+i*1.49,y=5.68+j*1.57;
        panel(x,y,v*1.008,1.49,.14,pale);
        panel(x,y,v*1.008,.14,1.57,pale);
        panel(x+.7,y+.71,v*1.008,.79,.14,pale);
        panel(x+.7,y+(j%2?0:.71),v*1.008,.14,.85,pale);
      }
      slab(17.69,side*6.5,.9,7,5.65,8,stone);
      const x=side*17.85;
      face(glass,[x,0,-4],[x,0,4],[x,11,4],[x,11,-4]);
    }
  }
  function wu({slab,panel,face}){
    slab(0,0,19.4,26,-7,11.35,dark);
    for(let i=-14;i<=14;i+=6.6)for(const sign of [-1,1])
      slab(sign*11.6,i,.93,1.05,-4,8.7,edge);
    slab(0,0,28,35,4.3,1.6,pale);
    for(let i=0;i<2;i++){
      const y=5.9+4.6*i;
      slab(0,0,25.6,32.1,y,2.6,glass);
      slab(0,0,28,35,y+2.48,2.12,pale,'#e0dfd5');
      for(let j=-15;j<=15;j+=2.14)for(const sign of [-1,1])
        slab(12.84*sign,j,.13,.14,y,2.55,'#b1bbb3');
      for(const s of [-1,1])for(let j=-12;j<13;j+=2.15)
        panel(j,y,16.12*s,.14,2.48,'#a2afb0');
    }
    slab(5,-2,6,12,15.12,.68,edge);
  }
  function architecture({face,slab,panel,plan}){
    // The glazed lantern covers a continuous slot between the two studios.
    slab(0,0,43,23,-8,11,dark);
    for(const sign of [-1,1]){
      slab(0,sign*9.35,48,11,3,19.5,pale,concrete);
      slab(0,sign*9.35,49,11.7,22.5,.54,pale);
      for(let i=0;i<4;i++){
        const y=5+i*4.6;
        for(let x=-22;x<=18;x+=5.22){
          panel(x,y,sign*14.93,4.6,2.5,i%2?'#799ba0':glass);
          slab(x+2.3,sign*15.09,4.9,.56,y+2.5,.19,edge);
        }
      }
      plan(-20,sign*9.35-4.18,40,8.36,23.09,green);
      for(let i=-20;i<20;i+=6){
        slab(i+2,sign*10.4,4.1,1.32,23.12,.64,'#607e46');
        plan(i,sign*9.35-4.18,.6,8.36,23.17,'#e8daa8');
      }
      slab(sign*21,0,6,7.75,3,20,glass);
      const x=sign*24.05;
      face('#cb4a36',[x,4,1],[x,4,3.3],[x,20,3.3],[x,20,1]);
      face('#a5c9ce',[-20,23,sign*4],[20,23,sign*4],[20,26.2,0],[-20,26.2,0]);
      for(let i=-20;i<=20;i+=4)face(pale,[i,23.1,sign*4],[i+.26,23.1,sign*4],[i+.26,26.3,0],[i,26.3,0]);
    }
    slab(0,0,40,.4,26.18,.2,edge);
  }
  function science({slab,panel}){
    slab(0,0,109,16,-8,26.42,glass);
    for(const side of [-1,1]){
      for(let i=0;i<=4;i++)slab(0,side*8.58,110,1.7,i*4.5,1.04,concrete,pale);
      for(let i=-53;i<54;i+=6.625){
        slab(i,side*8.6,.72,2.4,-.5,19.5,edge);
        panel(i+3.3,0,side*8.02,.15,18.1,'#b1afa1');
      }
    }
    slab(0,0,112,19.22,18.91,.58,edge);
    // Two separate projecting lecture theatres and the narrow link to the north block.
    slab(-4,-27,5,33,-5,20.8,concrete);
    for(const s of [-1,1]){
      const x=s<0?-14:5;
      slab(x,-28,10.7,14,-7,13.3,stone);
      slab(x,-28,16,18,6.3,10.5,edge,concrete);
      for(let j=-7;j<8;j+=4.6)slab(x,-28+j,17.7,1.09,4.92,13.11,pale);
      slab(x,-28,17.8,20,16.81,.95,pale);
      slab(x-8.1,-28,.33,14,8.6,6.77,'#93806c');
      for(let j=-6;j<7;j+=.72)slab(x-8.41,-28+j,.33,.21,8.6,6.77,concrete);
      slab(x,-28,9,8,17.79,.7,stone);
    }
    for(let i=-40;i<=40;i+=20)slab(i,0,7,4,19.49,1.5,concrete);
  }
  function morning({face,slab,panel}){
    const brick='#ae7158',ivory='#ece0cf';
    slab(0,0,18,15.6,-12,62.4,brick);
    for(const sign of [-1,1]){
      for(let floor=0;floor<14;floor++){
        const y=2.65+3.37*floor;
        for(let i=-8.1;i<8;i+=3.53)panel(i,y,sign*7.89,2.26,2.1,glass);
        slab(0,sign*8,18,.65,y+2.25,.26,ivory);
        const x=sign*9.04;
        for(let z=-6;z<7;z+=4)face(glass,[x,y,z],[x,y,z+2],[x,y+1.95,z+2],[x,y+1.95,z]);
      }
      for(let x=-8.78;x<9;x+=8.77)slab(x,sign*8,.51,1.12,0,50.9,ivory);
    }
    slab(0,0,18.55,16.7,50.42,.48,pale,edge);
    slab(1,0,8,6,50.9,1.22,stone);
    // Surveyed front and rear edges paired along the arc of the low block.
    const front=[[-20.38,-17.77],[-16.13,-16.78],[-11.92,-16.02],[-7.73,-15.5],[-3.57,-15.25],[0.56,-15.23],[4.65,-15.44],[8.71,-15.91],[12.75,-16.62],[16.74,-17.58],[20.71,-18.78],[24.65,-20.22],[28.56,-21.91],[32.43,-23.84],[36.27,-26.02],[40.09,-28.44],[43.87,-31.11]],back=[[-16.79,-29.91],[-13.37,-29.19],[-9.97,-28.64],[-6.59,-28.3],[-3.21,-28.15],[0.14,-28.19],[3.49,-28.41],[6.81,-28.83],[10.13,-29.44],[13.43,-30.24],[16.71,-31.23],[19.98,-32.42],[23.24,-33.79],[26.47,-35.35],[29.7,-37.1],[32.91,-39.06],[36.11,-41.19]];
    function strip(a,b,y,h,color){
      face(color,[a[0],y,a[1]],[b[0],y,b[1]],[b[0],y+h,b[1]],[a[0],y+h,a[1]]);
    }
    for(let i=1;i<front.length;i++){
      const a=front[i-1],b=front[i],c=back[i],d=back[i-1];
      face(edge,...[a,b,c,d].map(([u,v])=>[u,25.1,v]));
      if(i===1)strip(d,a,-10,35.1,brick);
      if(i===front.length-1)strip(b,c,-10,35.1,brick);
      for(const [l,r] of [[a,b],[c,d]]){
        strip(l,r,-10,13.5,dark);
        const lerp=k=>[l[0]*(1-k)+r[0]*k,l[1]*(1-k)+r[1]*k];
        for(let j=0;j<6;j++){
          const y=3.5+j*3.6;
          strip(l,r,y,.46,ivory);
          strip(l,lerp(.21),y+.46,2.24,brick);
          strip(lerp(.21),lerp(.91),y+.46,2.24,glass);
          strip(lerp(.91),r,y+.46,2.24,ivory);
          strip(l,r,y+2.7,.9,brick);
        }
      }
    }
  }
  function rubble(geo,x,y,v,w,h,side=false){
    // Shared, deterministic joints, with the face inset around each stone.
    const cols=Math.ceil(w/1.55),rows=Math.ceil(h/.95);
    const jitter=(i,j)=>Math.sin(7.49*i+15.29*j)*.19;
    function joint(i,j){
      return [x+(i+(i===0||i===cols?0:(j%2)*.39+jitter(i,j)))*w/cols,
        y+(j+(j===0||j===rows?0:jitter(j,i)))*h/rows];
    }
    const p=(a,b)=>side?[v,b,a]:[a,b,v];
    const palette=['#777369','#79776f','#8d877a','#696c64','#78796e','#615e58'];
    for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
      const ring=[joint(i,j),joint(i+1,j),joint(i+1,j+1),joint(i,j+1)];
      const cx=ring.reduce((s,z)=>s+z[0],0)/4,cy=ring.reduce((s,z)=>s+z[1],0)/4;
      geo.face(palette[(i*7+j*5+i*j)%6],...ring.map(([a,b])=>p(cx+.93*(a-cx),cy+.91*(b-cy))));
    }
  }
  function inno(geo){
    const {face,slab,panel}=geo;
    slab(0,0,10.5,32.5,-6,27,edge);
    slab(0,0,11.8,33.5,21,.5,pale,stone);
    for(const sign of [-1,1]){
      const x=sign*5.29;
      rubble(geo,-16,0,sign*5.36,14,20.96,true);
      for(let j=0;j<6;j++){
        const h=.32+3.42*j;
        face(glass,[x,h,-1.85],[x,h,15.67],[x,h+2.39,15.67],[x,h+2.39,-1.85]);
        slab(sign*6.1,6.95,1.96,17.55,h,.36,pale);
        slab(sign*7.05,6.95,.16,17.55,h+.29,.57,concrete);
        for(let z=-14;z<-3;z+=4.6)slab(sign*5.47,z,.3,1.7,h+1.12,.88,dark);
      }
      rubble(geo,-5.22,0,sign*16.31,10.44,20.9);
      for(let j=0;j<6;j++)panel(-2,1.4+3.4*j,sign*16.39,4.3,1.04,dark);
    }
    slab(-6.2,.6,4,9,3,.37,pale);
  }
  function moore(geo){
    const {slab,panel}=geo;
    slab(0,0,63,22,-9,25,concrete);
    slab(0,0,64,23,16,.61,edge);
    for(const sign of [-1,1]){
      rubble(geo,-10.95,0,31.58*sign,21.9,16,true);
      rubble(geo,-31.45,.2,sign*11.08,62.9,4.75);
      const v=sign*11.17;
      panel(-6,.28,v,12,4.3,glass);
      for(const h of [6.12,11.25]){
        panel(-30.75,h,v,61.5,3.77,dark);
        for(let j=0;j<=30;j++)slab(-30.75+j*2.05,v,.17,1.22,h,3.86,edge);
        for(let j=0;j<=3;j++)slab(0,v,61.56,.92,h+j*1.24,.17,'#a69f94');
      }
    }
    slab(0,12,15,7,4.55,.58,pale);
    slab(20,0,9,6,16.61,1.85,concrete);
  }
  function sun({slab,panel,face,plan}){
    slab(0,0,55,50,-15,19,stone,'#d6c5b5');
    slab(0,19,55,12,2,14,glass);
    slab(0,19,55,13,16,.56,concrete,green);
    for(const sign of [-1,1]){
      const x=sign*21.85;
      slab(x,0,12,50,2,34,'#837e74',edge);
      slab(x,-24.78,12.26,1.21,1.9,34.3,'#454950');
      for(let j=0;j<10;j++){
        const y=2.4+j*3.29;
        for(let n=-22;n<23;n+=4.42){
          const a=sign*15.78;
          face(j%2?'#537378':dark,[a,y,n],[a,y,n+3.98],[a,y+2.4,n+3.98],[a,y+2.4,n]);
          panel(x-4.1,y,25.08,8.1,1.92,glass);
          const b=sign*27.89;
          face(glass,[b,y,n],[b,y,n+3.75],[b,y+2,n+3.75],[b,y+2,n]);
        }
        slab(sign*14.94,-1,2.08,45,y,.28,edge);
        slab(sign*13.95,-1,.18,45,y+.25,.78,'#a7bba8');
        slab(x,-25.55,6,.34,y,2.6,'#719788');
        if(j<4)panel(-15,y,-sign*6.06+19,30,2.1,'#729b61');
      }
      slab(sign*12,13,6,8,16.61,1.37,'#5b833d');
      slab(sign*8,21,10,3,16.58,.57,'#799b49');
      slab(sign*5.55,18,2.5,11,16.61,.1,sand);
      for(let j=0;j<4;j++)slab(sign*9,-4+j*2,6,2.1,4,.4+j*.32,edge);
    }
    plan(-13,-23,26,34,4.1,'#d0b7a2');
    for(let j=0;j<5;j++)slab(0,12+j*2.5,1,1,16.6,.46,'#899c4e');
  }
  function sing({slab,panel,plan,face}){
    // North residential bar, south edge and curved east corner of the court.
    slab(0,0,70,64,-16,17,stone,'#c8bfaa');
    plan(-30,-28,42,44,1.06,green);
    plan(-27,-25,36,38,1.08,'#91ae65');
    for(const [x,z,w,d,h] of [[9,-17,12,49,25.2],[-19,27,46,11,16.7],[20,14,34,10,29]]){
      slab(x,z,w,d,-8,h+8,'#c1b4a6',edge);
      slab(x,z,w+.7,d+.7,h,.29,pale);
      for(let y=2;y<h-1;y+=3.21)for(const s of [-1,1]){
        const v=z+s*(d/2+.35),u=x+s*(w/2+.36);
        panel(x-w/2+1,y,v,w-2,2.25,'#486c79');
        slab(x,v,w,.75,y,.25,pale);
        face(glass,[u,y,z-d/2+.5],[u,y,z+d/2-.5],[u,y+2,z+d/2-.5],[u,y+2,z-d/2+.5]);
        slab(u,z,.8,d,y,.32,pale);
      }
      for(let a=-w/2;a<=w/2;a+=3)slab(x+a,z,.3,d+.62,1,h,pale);
      for(let a=-d/2;a<=d/2;a+=4)slab(x,z+a,w+.56,.3,1,h,edge);
    }
    slab(6,8,17,8,1,3.8,glass);
    for(let j=0;j<4;j++)slab(-7+j,0,1,11,1.1,.25+j*.23,sand);
    for(let j=0;j<8;j++)slab(-30,-22+j*5,2,4.7,1,.79,'#5a8044');
  }
  function harmony({slab,face,plan}){
    slab(0,0,16.8,17,-14,15.75,stone,'#b8b19d');
    plan(-7,-8.32,14,9.6,1.81,'#669fa7');
    plan(-6.9,-8,13.8,5,1.86,'#83b3bd');
    for(let i=0;i<5;i++)plan(-5+i*1.36,-5+i*.71,2.5,.095,1.9,'#b2d6d5');
    for(const s of [-1,1]){
      for(const z of [1.4,7.45])slab(s*5.61,z,.25,.25,.8,4.2,'#848e82');
      slab(s*5.63,4.4,.22,7,4.94,.18,pale);
      slab(0,4.55+s*3.2,12,.22,4.94,.18,pale);
      for(let j=0;j<12;j++){
        const u=s*(6.05+.68*(j%3)),z=1.9+j*.51,h=5.6+Math.sin(j*7);
        slab(u,z,.132,.132,.83,h,'#8a9e54');
        for(let k=0;k<5;k++){
          const y=h-.26*k;
          face(k%2?'#50714a':'#81994e',[u,y,z],[u+.05,y+.41,z+.28],[u+Math.cos(k+j)*1.02,y+.95,z+Math.sin(k+j)*.81]);
        }
      }
    }
    // Narrow edge reflections and rafters leave open sightlines through the canopy.
    for(let i=-5;i<=5;i++){
      slab(i,4.55,.066,6.3,5,.09,'#b4d4d3');
      plan(i+.1,1.44,.18,6.24,5.08,'#cce5df');
    }
    slab(0,6.45,5.2,.9,2.16,.28,concrete);
    for(const x of [-2,2])slab(x,6.45,.42,.6,1.75,.45,stone);
  }
  function clock({slab,face,panel}){
    slab(0,0,4.2,4.2,-3,3.41,stone,edge);
    planClock();
    function planClock(){
      for(let i=0;i<24;i++){
        const p=(r,j)=>[r*Math.cos(j*Math.PI/12),.22,r*Math.sin(j*Math.PI/12)];
        face(i%2?stone:concrete,p(2,i),p(2,i+1),p(4.3,i+1),p(4.3,i));
      }
    }
    slab(0,0,3.4,3.4,.41,.23,concrete);
    for(const s of [-1,1]){
      const tri=[[s*1.4,-1.31],[s*1.4,1.31],[s*.21,0]];
      for(let j=0;j<3;j++){
        const [x,z]=tri[j],[u,v]=tri[(j+1)%3];
        face('#c0b298',[x,.64,z],[u,.64,v],[u,7.32,v],[x,7.32,z]);
      }
    }
    slab(0,0,2.65,2.65,7.3,2.83,stone);
    for(const y of [7.04,10.1]){
      for(let i=0;i<32;i++){
        const at=(j,h)=>[1.98*Math.cos(Math.PI*j/16),h,1.98*Math.sin(Math.PI*j/16)];
        face(stone,at(i,y),at(i+1,y),at(i+1,y+.26),at(i,y+.26));
        face(concrete,at(i,y+.26),at(i+1,y+.26),[0,y+.26,0]);
      }
    }
    for(let i=0;i<4;i++){
      const c=Math.cos(i*Math.PI/2),s=Math.sin(i*Math.PI/2);
      const p=(u,h,d)=>[u*c-d*s,8.73+h,d*c+u*s];
      const mark=(angle,start,end,width,d,ink)=>{
        const a=Math.cos(angle),b=Math.sin(angle),xy=(r,w)=>p(r*a-b*w,r*b+a*w,d);
        face(ink,xy(start,-width),xy(end,-width),xy(end,width),xy(start,width));
      };
      face('#e6ebde',p(-1.17,-1.17,1.34),p(1.17,-1.17,1.34),p(1.17,1.17,1.34),p(-1.17,1.17,1.34));
      for(let j=0;j<12;j++)mark(j*Math.PI/6,.78,1,.045,1.37,dark);
      mark(.48,-.13,.84,.043,1.395,dark);
      mark(2.57,-.06,.53,.063,1.4,dark);
    }
  }
  function amphi({face,slab}){
    const pt=(r,h,t)=>[9+r*Math.cos(t),h+2.1,-10+r*Math.sin(t)];
    const a=1.19,b=3.46,n=32;
    for(let j=0;j<n;j++){
      const x=a+(b-a)*j/n,z=a+(b-a)*(j+1)/n;
      face('#b9aea1',pt(9,.8,x),pt(9,.8,z),[9,2.9,-10]);
      const q=(j,h)=>pt(9,h,j*Math.PI/16);
      face('#bcab96',q(j,.79),q(j+1,.79),[9,2.89,-10]);
      face(stone,q(j,-6),q(j+1,-6),q(j+1,.79),q(j,.79));
      for(let i=0;i<8;i++){
        const r=9+1.43*i,h=1.14+i*.36;
        face(j%8===0?edge:i%2?concrete:'#a0998c',pt(r,h,x),pt(r,h,z),pt(r+1.43,h,z),pt(r+1.43,h,x));
        face(stone,pt(r,h-.4,x),pt(r,h-.4,z),pt(r,h,z),pt(r,h,x));
      }
      face(stone,pt(20.44,-7,x),pt(20.44,-7,z),pt(20.44,3.66,z),pt(20.44,3.66,x));
      for(const [r,y] of [[20.41,3.67],[12.32,1.82]]){
        if(j%8===0)continue;
        face('#6d6961',pt(r,y,x),pt(r,y,z),pt(r,y+1.88,z),pt(r,y+1.88,x));
        face(edge,pt(r-.06,y+.39,x+.004),pt(r-.06,y+.39,z-.004),pt(r-.06,y+1.66,z-.004),pt(r-.06,y+1.66,x+.004));
        face(sand,pt(r+.08,y+1.88,x),pt(r+.08,y+1.88,z),pt(r-.12,y+1.88,z),pt(r-.12,y+1.88,x));
      }
    }
  }
  // Correct the former Hall envelope that extended through the reflecting pool.
  // The survey places its north face twelve metres further south (123745).
  function hall(emit){
    const {slab,panel}=frame({anchor:[582,1549],angle:0},emit);
    for(const sign of [-1,1]){
      slab(sign*12,0,12,36,-9,36.6,'#cdbda9',edge);
      slab(0,sign*12.5,12,11,-9,36.6,'#cdbda9',edge);
      for(let i=-16;i<17;i+=3.45)for(let j=1;j<26;j+=3.45)
        {
        panel(i,j,18.09*sign,2.4,1.83,glass);
        const e=18.1*sign;
        emit([[582+e,j,1549+i],[582+e,j,1551.4+i],[582+e,j+1.83,1551.4+i],[582+e,j+1.83,1549+i]],glass);
      }
    }
  }
  function rooftop({plan,slab},x,z,h,rows){
    // Panel banks stop short of the lift overruns and ventilation boxes.
    for(let j=0;j<rows;j++){
      plan(x,z+j*2.7,14,2.35,h+.13,'#384c5a');
      for(let i=1;i<7;i++)plan(x+2*i,z+j*2.7,.1,2.35,h+.17,'#79939c');
    }
    slab(x-4.4,z+4,6.3,9,h,1.64,'#898d8b','#d4d8cf');
    for(let j=0;j<2;j++)slab(x-4.4,z+2+j*4,3.2,3.2,h+1.64,.35,'#859699','#4d6062');
  }
  function ho(frame){
    const {slab,panel,face}=frame;
    const mint='#cce0d9',belt='#686473',pier='#999293',window='#456064';
    const level=n=>deck+(n-5)*storey;
    slab(290,1907,34,23,-15,level(11)+15,mint,edge);
    slab(286.5,1927,31,20,-15,level(11)+15,mint,edge);
    // Recessed north-facing entrance at the upper pedestrian concourse.
    slab(295.8,1889,31.4,15,-12,level(5)+12,mint);
    slab(295.8,1893.5,31.4,6,deck,storey,dark);
    slab(295.8,1889,31.4,15,level(6),5*storey,mint,edge);
    slab(295.8,1886,32,11,deck-.7,.7,belt,'#cbc3af');
    for(let i=0;i<6;i++)panel(284+i*3.9,deck+.12,1890.41,3.52,3.53,'#5f8483');
    for(const x of [281,288,303.5,310.5])slab(x,1883,1.18,2,deck,storey,pier);
    // Striped cores, narrow glazing and the projecting edge of each floor.
    for(let n=0;n<=10;n++){
      const h=level(n);
      for(const [x,z,w,d] of [[290,1907,34.5,23.5],[286.5,1927,31.5,20.5],[295.8,1889,31.95,15.5]]){
        if(n===5&&z===1889)continue;
        slab(x,z,w,d,h+2.93,1.05,belt);
      }
      for(const side of [-1,1]){
        const x=290+side*17.05;
        for(let j=0;j<5;j++){
          const z=1896+j*4.44;
          face(window,[x,h+.56,z],[x,h+.56,z+4],[x,h+2.86,z+4],[x,h+2.86,z]);
        }
      }
      if(n!==5)for(let i=0;i<4;i++){
        panel(284.66+i*5.32,h+.14,1881.39,4.9,n<5?1.56:.48,window);
        panel(287+i*5.32,h+.12,1881.34,.09,1.62,pier);
      }
      for(let i=0;i<6;i++)panel(272+i*4.8,h+.58,1937.05,4.33,2.26,window);
    }
    for(const [x,z,w,d,top] of [[282,1888,4.8,17,56],[308.55,1887.5,5.6,17,60.45],[272,1925,4.8,19,55.3],[300,1928,4,19,54.5]]){
      slab(x,z,w,d,-14,top+14,pier,edge);
      slab(x,z,w+.24,d+.24,top-.6,.64,belt,concrete);
      for(let i=0;i<11;i++)slab(x,z,w+.18,d+.15,level(i)+2.95,1.03,belt);
    }
    for(let i=0;i<=4;i++){
      const x=284.43+i*5.32;
      slab(x,1881.35,.56,.92,level(6),5*storey,'#998d91',edge);
      slab(x,1881.26,.4,.7,level(0),5*storey,'#a79d9d',edge);
    }
    for(let j=0;j<2;j++){
      const z=1897+j*21.5;
      slab(293,z,40.5,4.1,-10,64,edge,pale);
      for(let i=0;i<11;i++)panel(274,level(i)+3,z+2.11,38,.94,belt);
    }
    rooftop(frame,290,1883,level(11),4);
    rooftop(frame,284,1921,level(11),5);
    slab(290,1907,7,19,level(11),1.4,pier,edge);
    // A single covered span across the ravine. The sides stay open above the rails.
    slab(324,1884,29,4.9,deck-.82,.82,'#a9aba3','#d7ccab');
    for(const z of [1881.8,1886.2]){
      panel(309.6,deck,z,28.8,.79,'#bccfca');
      for(const h of [.84,1.09,3.22])slab(324,z,28.8,.18,deck+h,.14,'#edf2e9');
      for(let k=0;k<=8;k++)slab(310+k*3.5,z,.19,.19,deck,3.46,'#f3f2e6');
    }
    for(const side of [-1,1]){
      const e=1884+2.55*side;
      face('#72a7a3',[309.5,deck+3.45,e],[338.5,deck+3.45,e],[338.5,deck+3.97,1884],[309.5,deck+3.97,1884]);
    }
    slab(324,1884,29,.26,deck+3.94,.17,'#d8e4db');
  }
  function mong(frame){
    const {slab,panel,face}=frame;
    const ivory='#f1f0e8',teal='#4c9495',jade='#377b80',grey='#9eacaa';
    const level=n=>deck+(n-9)*storey,top=level(12);
    slab(352.5,1897,30,39,level(0),top-level(0),grey,'#c8cfca');
    // Tinted corner galleries, alternating spandrels and deep white frames.
    for(let n=0;n<12;n++){
      const h=level(n);
      for(const z of [1877.41,1916.59]){
        panel(337.5,h+.43,z,30,2.82,n%3?teal:jade);
        for(let j=1;j<15;j++)panel(337.5+j*2,h+.43,z+(z<1897?-.04:.04),.12,2.82,grey);
      }
      for(const x of [337.41,367.59]){
        for(let j=0;j<10;j++){
          const z=1877.63+j*3.86;
          face(j%2?teal:jade,[x,h+.39,z],[x,h+.39,z+3.61],[x,h+3.26,z+3.61],[x,h+3.26,z]);
        }
      }
      slab(352.5,1897,31,40,h+3.34,.47,grey,ivory);
      panel(338,h+1,1877.32,29,.12,'#8db5b0');
    }
    for(const x of [341.7,363.3]){
      slab(x,1897,2.2,41,level(0),top-level(0)+1.1,ivory);
      slab(x,1897,3,40.8,top-.6,1.74,ivory);
    }
    for(const x of [336.2,367.4]){
      slab(x,1895.5,3.8,19,level(0),top-level(0)+1,ivory);
      for(const z of [1889,1896.3]){
        const e=x+(x>350?1.98:-1.98);
        face('#446368',[e,level(1),z],[e,level(1),z+5.3],[e,top-3,z+5.3],[e,top-3,z]);
        for(let i=1;i<11;i++)slab(e,z+2.65,.22,5.45,level(i),.57,grey);
      }
    }
    slab(352.5,1877,15,6.1,level(0),top-level(0)+3.5,ivory,edge);
    for(let n=1;n<12;n++){
      panel(347.2,level(n)+.47,1873.86,10.6,2.67,jade);
      for(let i=1;i<=5;i++)panel(347.2+i*1.76,level(n)+.47,1873.78,.12,2.67,grey);
      panel(347.2,level(n)+2.16,1873.78,10.6,.11,grey);
    }
    slab(352.5,1897,31.5,40.8,top-.65,.82,ivory);
    slab(336.8,1884,1.8,4.22,deck,3.4,dark);
    slab(337.2,1884,3.2,4.72,deck-.82,.82,ivory);
    rooftop(frame,349,1881,top+.17,11);
    slab(352,1877,8,4,top+3.5,.75,grey);
  }
  // South elevation on Central Avenue. The volume over the stage hangs
  // forward of the fluted band. The foyer and its canopy are at the west end.
  function shaw({slab,panel,face,plan}){
    const board='#b6afa3',flute='#746f68',trim='#e5e0d3';
    slab(1,5,43,27,-10,17.3,trim);
    slab(8,-10,26,20,-10,23,board,concrete);
    slab(22,-.3,11.8,18,-9,18,edge,concrete);
    slab(-7,-6,17,22,-9,18,concrete);
    slab(-19.4,13,12.6,10,-9,14.4,'#475456');
    panel(-25.55,.12,18.63,12.5,4.82,dark);
    for(let i=0;i<8;i++)panel(-25.4+1.45*i,.4,18.72,1.33,4.35,i%2?'#926443':'#797163');
    slab(-19,19.2,14,6.8,4.9,.6,pale);
    for(const x of [-24,-13,20])slab(x,18.4,.95,1.45,-3,10,trim);
    slab(-1,13.8,49.4,12.5,5.55,5.7,board,concrete);
    for(let i=0;i<106;i++)panel(-25.46+i*.46,5.57,20.15,.137,5.58,flute);
    for(const x of [-19,-17,-15]){
      panel(x,5.65,20.23,1.92,5.35,x===-17?'#b05140':'#2f6973');
      for(let j=0;j<3;j++)panel(x+.23,6.1+j*.55,20.29,1.21,.14,pale);
    }
    // Deep transfer beams under the projecting upper box, with panel joints.
    for(const x of [-11,-3,5,13,20])slab(x,19,1,6.4,9.3,2,edge);
    slab(4,3.1,34,38.6,11.2,7.65,'#e2ddd1','#c2bcaf');
    for(let j=0;j<16;j++)panel(-12.9+j*2.17,11.23,22.48,.065,7.54,'#a49f95');
    slab(4,3.1,34.45,38.95,18.8,.27,pale);
    for(let j=0;j<7;j++)plan(-11.6+j*4.5,-14.5,.09,35.35,19.12,stone);
    slab(6,-11,16,9,19.08,1.1,concrete,edge);
    for(let i=0;i<8;i++)plan(-1+i*1.8,-14.55,1.05,6.5,20.23,'#89877f');
    slab(-1,20.65,49,5.6,-9,8.9,stone,edge);
    slab(-1,24.4,49,2.1,-9,8.62,stone,concrete);
    for(let i=0;i<10;i++)slab(-18.6,26.8-i*.74,14,.78,-9,7.92+i*.18,edge);
    for(let i=0;i<10;i++)slab(-17,29.9-i*.32,10,.36,-9,6.17+i*.18,concrete,edge);
    for(const x of [-9,16]){
      slab(x,21,4.5,2.4,-2,2.8,stone,green);
      for(let j=0;j<6;j++){
        const t=j*Math.PI/3;
        face(j%2?'#568255':'#7f9c58',[x-.4,1,21],[x+1.9*Math.cos(t),2.2,21+1.4*Math.sin(t)],[x+.45,1,21]);
      }
    }
  }
  // Long gallery building above the stone retaining wall at New Asia.
  function cheng({face,panel,slab,plan}){
    const white='#eae9e2',rib='#d8d9d3',grey='#a4aaa5';
    slab(-.5,.5,51,12,-8,20.1,grey,concrete);
    for(const side of [-1,1]){
      const z=.5+side*6.1;
      for(let f=0;f<4;f++){
        const y=1+f*2.94;
        panel(-25.5,y,z,50,1.97,dark);
        for(let j=0;j<20;j++){
          const x=-25.5+j*2.51;
          panel(x+.17,y+.15,z+side*.06,2.22,1.57,(f+j)%4?'#597785':'#7c9496');
        }
        slab(-.5,z+.35*side,51.8,1.23,y+1.84,.78,white,rib);
      }
      for(let i=0;i<7;i++)slab(-25.4+8.32*i,z+.22*side,.58,1.24,-2,14.8,rib);
      for(let i=0;i<3;i++)slab(-17.1+i*16.64,z+.56*side,1.42,1.6,-3,13.4,grey,rib);
      slab(-.5,z,52.4,2,9.18,.51,white);
      for(const x of [-18,-5,8,21])slab(x,z-side*.28,6.45,2,10.4,2.8,white);
      const x=-.5+side*25.65;
      slab(x,.5,1.34,13.5,-7,19.3,'#b2b3ab');
      slab(x+side*.43,3.25,1.4,9.75,9,4.3,white);
      for(let i=0;i<3;i++){
        const a=x+side*.75,v=.3+.7*i;
        face(dark,[a,4,v],[a,4,v+.26],[a,8.5,v+.26],[a,8.5,v]);
      }
    }
    slab(-.5,.5,52,13.6,12.2,.6,rib);
    for(let i=0;i<4;i++){
      slab(-20+13*i,0,9,7,12.8,1.1,white,grey);
      for(let k=0;k<4;k++)plan(-23.8+13*i+2*k,-3,1,6,14,concrete);
    }
    for(let i=0;i<21;i++)slab(-18,18.35-i*.49,7,.53,-9,6.13+i*.21,stone,edge);
    for(const [x,w] of [[-24,4],[5.1,37.9]]){
      slab(x,10,w,4,-6,7,stone,'#889761');
      for(let j=-4;j<3;j++)for(let k=0;k<Math.floor(w/1.38);k++)
        panel(x-w/2+.12+k*1.37+(j%2)*.24,j*.5-.6,12.05,1.26,.43,(j+k)%3?concrete:'#b6a28d');
    }
  }
  // The two high square reveals are cut into the pale wall of the library.
  function mu({face,slab,panel,plan}){
    const porcelain='#efeee7',joint='#b7bbb6',blue='#42616d';
    slab(0,-.65,31.6,30.25,-9,24.1,'#d7d8d3',joint);
    slab(-.5,12.2,30.6,5.7,-3,8.7,blue);
    panel(-15.6,.25,15.14,31.2,5.4,'#374951');
    for(let j=0;j<9;j++)panel(-5.4+j*1.23,.45,15.22,1.09,3.9,j%2?glass:'#789094');
    for(const x of [-14,-9,-5.8,5.8,10,14])slab(x,15.1,.87,2.15,-3.4,8.3,porcelain);
    slab(0,14.6,32.2,4.7,4.35,1.5,porcelain);
    panel(-15.7,5.89,15.55,31.4,.95,dark);
    for(let j=0;j<23;j++)panel(-15+j*1.34,5.94,15.65,.065,.82,joint);
    slab(0,14.8,32,3.06,6.83,2.58,porcelain);
    slab(0,14.8,32,3.06,11.8,3.55,porcelain);
    for(const [x,w]of [[-12.5,7],[-.5,12],[12,8]])slab(x,14.8,w,3.06,9.4,2.42,porcelain);
    for(const x of [-7.75,6.75]){
      panel(x-1.28,9.38,14.65,2.56,2.47,blue);
      slab(x,15.54,2.52,1.65,9.38,.16,joint);
    }
    for(const y of [7.2,8.65,12.2,13.7,15.14])panel(-16,y,16.4,32,.044,joint);
    for(let x=-14;x<=14;x+=3.5)for(const [y,h] of [[6.9,2.46],[11.85,3.34]])panel(x,y,16.42,.042,h,joint);
    for(const sign of [-1,1]){
      const x=sign*15.91;
      for(const y of [4,8.5,12.7]){
        face(blue,[x,y,-14],[x,y,6],[x,y+1.2,6],[x,y+1.2,-14]);
        slab(x, -4,.9,21,y+1.2,.3,porcelain);
      }
    }
    for(let j=0;j<5;j++)slab(0,19-j*.6,16,.64,-4,4+j*.13,edge);
    slab(-5,-3,19,18,15.12,.59,porcelain,joint);
    for(let j=0;j<3;j++)plan(-13,-10+j*5.3,16,3.9,15.8,'#9aa6a5');
  }
  // North-facing gallery windows and entry of the main museum complex.
  // Keep the adjacent east wing, separate from the new pavilion downhill.
  function museum({slab,panel,face,plan}){
    const ash='#cbc5b8',frame='#e4ded0',bronze='#705843';
    slab(1.5,-.5,18.9,34.8,-8,23,ash,concrete);
    slab(-9,-.5,4,19.9,-7,20,frame);
    slab(19,1.2,16.1,31.4,-8,21.8,frame,ash);
    slab(27.6,.85,2.5,25,-7,21,ash);
    slab(12,-14,4.4,5,-7,21.3,glass);
    slab(20.7,-15,10.6,4,-5,19.4,ash);
    slab(2,-17.9,19.2,.64,8,7.03,frame);
    panel(-7.4,2.5,-18.06,18.6,5.8,dark);
    panel(-3.1,8.2,-18.29,12.85,5.29,'#574c3c');
    for(let j=0;j<7;j++){
      const x=-2.9+j*1.8;
      panel(x,3.34,-18.16,1.57,4.1,j%2?'#45636b':'#64777a');
      for(let i=0;i<2;i++)panel(x,8.39+i*2.57,-18.36,1.63,2.39,i?'#7b827b':'#616e6c');
    }
    for(let j=0;j<3;j++)panel(9.9,2.4+j*4.26,-16.65,4.21,2.64,glass);
    slab(3,-19.07,13.68,4.8,7,1.27,edge,ash);
    slab(9.16,-19,.87,4.38,-2,9.1,frame);
    for(const y of [13.7,14.5])panel(-7.46,y,-18.36,18.94,.062,stone);
    for(let i=0;i<3;i++){
      const y=2.2+4.14*i;
      panel(-6,y,17.02,16,2.25,glass);
      slab(1.7,17.56,18.4,1.21,y+2.25,.4,frame);
      for(let j=0;j<5;j++)panel(-5.8+3.26*j,y,17.09,.24,2.26,bronze);
    }
    for(let i=0;i<5;i++)slab(2.4,-25+i*.86,13.8,.9,-4.5,7.87+i*.17,ash,frame);
    slab(2.4,-19.6,13.8,3.8,-3,7.06,ash,frame);
    for(const x of [-6,13]){
      slab(x,-20.8,4,4,-3,7.15,ash,green);
      slab(x,-20.8,3.42,3.26,4.16,.6,'#56764d');
    }
    slab(1.5,-.4,19.36,35.1,15,.45,frame,ash);
    for(let j=0;j<4;j++){
      slab(2,-11+j*6.68,14,4,15.46,1.02,frame,'#829794');
      plan(-5,-11+j*6.68,14,.22,16.55,edge);
    }
  }
  // The entrance drum follows the round southern end of the shared podium.
  function yasumoto({slab,face,panel,plan}){
    const ice='#e9eeeb',aluminium='#91a8af',aqua='#3e6978';
    slab(0,0,17.7,46.8,-9,75.2,aluminium);
    for(const s of [-1,1]){
      const u=s*8.96;
      for(let j=0;j<10;j++){
        const y=25+4.05*j;
        face(aqua,[u,y,-23.2],[u,y,23.2],[u,y+3.58,23.2],[u,y+3.58,-23.2]);
        for(let i=0;i<12;i++){
          const x=u+s*.096,z=-22.95+i*3.83;
          face((i+j)%5?'#5a8090':'#90afb7',[x,y+.32,z],[x,y+.32,z+3.58],[x,y+3.22,z+3.58],[x,y+3.22,z]);
        }
        slab(u,0,2.5,47.7,y+3.43,.63,ice,aluminium);
        for(const h of [.83,2.9])slab(u+s*.58,0,.85,47.35,y+h,.12,'#a6c2cc');
        panel(-8.8,y,s*23.53,17.6,3.71,glass);
        slab(0,s*23.52,19.5,1.74,y+3.48,.57,ice);
      }
      for(let i=0;i<=6;i++)slab(s*9.48,-23.1+i*7.7,1.4,.62,23.9,42.8,ice);
      slab(5*s,23.6*s,6,1.4,23.6,43,'#c1c8c6');
      slab(-1*s,23.6*s,.57,1.2,24.2,42,ice);
    }
    slab(0,0,20.6,48.85,24.1,1.35,ice);
    slab(0,0,20.67,48.9,66.3,.85,ice,aluminium);
    slab(1,-8,13,25,67.15,2.76,concrete,edge);
    for(let j=0;j<7;j++)plan(-4,-18+j*3.03,10,1.9,70.02,glass);
    // Cylindrical curtain wall and closely spaced horizontal brise-soleil.
    const point=(i,r,y)=>[-14.1+Math.cos(i*Math.PI/12)*(r+1.45),y,25+Math.sin(i*Math.PI/12)*(r+1.45)];
    for(let i=0;i<24;i++){
      const strip=(r,y,h,ink)=>face(ink,point(i,r,y),point(i+1,r,y),point(i+1,r,y+h),point(i,r,y+h));
      strip(9,-8,36.5,i%3?'#295361':'#467581');
      for(let j=0;j<15;j++)strip(9.48,5+j*1.55,.34,'#a1afb3');
      strip(9.51,28.38,.73,ice);
      face('#8ca7a8',[-14.1,29.16,25],point(i,9.56,29.16),point(i+1,9.56,29.16));
      face('#88a1a5',point(i,9.06,0),point(i+.07,9.06,0),point(i+.07,9.06,28.5),point(i,9.06,28.5));
    }
    slab(-9,21.4,19,10,28.4,.88,ice);
  }
  const models={shaw,cheng,mu,museum,yasumoto,ho,mong,harmony,inno,sun,clock,sing,amphi,moore,tang,pavilion,courtyard,chapel,wu,architecture,science,morning};
// Distances along each clockwise survey edge run left to right when seen
  // from outside. Projecting entrance details share that basis with the chart.
  function exterior(t,emit,patch){
    const {roof:r,h,floors:n,front,side,model:k,wall,trim}=t;
    const ice='#f6f3e8',glass='#36596a',shade='#253c47',silver='#a9b6b6',brick='#964937';
    const wire='#6c7776',step='#d7cdbc',sea='#87bac5',top='#cec9bb';
    const plan=!!patch;
    function shell(ring,tris,y,ink){
      if(plan){patch(ring,ink,.42);return}
      for(const tri of tris)emit(tri.map(i=>[ring[i][0],y,ring[i][1]]),ink);
      ring.forEach(([x,z],i)=>{
        const [u,v]=ring[(i+1)%ring.length];
        emit([[x,-24,z],[u,-24,v],[u,y,v],[x,y,z]],wall);
      });
    }
    if(t.annex)shell(t.annex,t.annexCap,t.annexH,'#b3b7b1');
    for(const [shape,tri,y] of t.wings||[])shell(shape,tri,y,'#b6b8af');
    if(!t.courts)shell(r,t.cap,h,top);
    else {
      for(const face of t.panels){
        if(plan)patch(face,top,0);
        else emit(face.map(([x,z])=>[x,h,z]),top);
      }
      for(const part of [r,...t.courts]){
        if(plan)continue;
        part.forEach(([x,z],i)=>{
          const [u,v]=part[(i+1)%part.length];
          emit([[x,-24,z],[u,-24,v],[u,h,v],[x,h,z]],wall);
        });
      }
    }
    function edge(j,r=t.roof,outset=0,rise=0){
      const [x,z]=r[j],[a,b]=r[(j+1)%r.length],L=Math.hypot(a-x,b-z),m=L/2;
      const c=(a-x)/L,s=(b-z)/L;
      const at=(u,y,d)=>[x+u*c-(d+outset)*s,y+rise,z+u*s+(d+outset)*c];
      function plane(ink,...p){
        if(!plan)emit(p.map(v=>at(...v)),ink);
      }
      function plate(u,w,d,l,y,ink){
        const p=[[u,y,d],[u+w,y,d],[u+w,y,d+l],[u,y,d+l]];
        if(plan)patch(p.map(v=>{const [x,,z]=at(...v);return [x,z]}),ink,.12);
        else plane(ink,...p);
      }
      function pane(u,y,w,H,d,ink){
        if(!plan)plane(ink,[u,y,d],[u+w,y,d],[u+w,y+H,d],[u,y+H,d]);
      }
      function box(u,y,w,H,d,D,ink,cap=ink){
        plate(u,w,d,D,y+H,cap);
        if(plan)return;
        pane(u,y,w,H,d+D,ink);pane(u,y,w,H,d,ink);
        for(const i of [u,u+w])plane(ink,[i,y,d],[i,y,d+D],[i,y+H,d+D],[i,y+H,d]);
        plate(u,w,d,D,y,ink);
      }
      function drum(u,d,r,y,hi,ink){
        const p=Array.from({length:18},(_,i)=>[u+r*Math.cos(i*Math.PI/9),d+r*Math.sin(i*Math.PI/9)]);
        if(plan){patch(p.map(([e,v])=>{const [x,,z]=at(e,0,v);return [x,z]}),ink,.23);return}
        for(let i=0;i<p.length;i++){
          const [a,b]=p[i],[c,z]=p[(i+1)%p.length];
          plane(ink,[a,y,b],[c,y,z],[c,hi,z],[a,hi,b]);
          plane(ice,[u,hi,d],[a,hi,b],[c,hi,z]);
        }
      }
      function stairs(u,w,num,depth=.48,base=0){
        for(let i=0;i<num;i++){
          const rise=.18*(num-i);
          box(u-w/2,base-.75,w,rise+.75,.5+i*depth,depth,i%2?step:'#c8bfac',i%2?ice:step);
        }
      }
      function porch(u,w,hi,depth,ink,base=0){
        const a=u-w/2;
        pane(a,base,w,hi,.48,shade);
        const bays=Math.max(2,Math.round(w/1.7));
        for(let j=0;j<bays;j++)pane(a+j*w/bays+.07,base+.14,w/bays-.14,hi-.34,.56,j%2?glass:'#547583');
        box(a-.55,base+hi,w+1.1,.36,0,depth,ink);
        for(const i of [a,a+w-.26])box(i,base-1,.26,hi+1,depth-.36,.3,trim);
      }
      function sign(u,w,y,H,ink){
        if(plan||!t.sign)return;
        for(const [row,band] of t.sign.entries()){
          const [width,lines]=band,sx=w*(row?1:.62)/width,sy=H*(row?.44:.52)/lines.length;
          const left=u-width*sx/2;
          for(const [v,pairs] of lines.entries())for(let p=0;p<pairs.length;p+=2)
            pane(left+pairs[p]*sx,y+(row?0:.48*H)+(lines.length-1-v)*sy,pairs[p+1]*sx,sy*1.03,.82,ink);
        }
      }
      function ribs(first,last,y,height,count,ink,depth=.45){
        for(let i=0;i<count;i++)box(first+(last-first)*i/(count-1)-.16,y,.32,height,-.15,depth+.15,ink);
      }
      return {m,L,plate,pane,box,drum,stairs,porch,sign,ribs,plane};
    }
    // Windows follow the surveyed wall segments, including oblique returns.
    const strip=['liang','pi-chiu','health','humanities','tc-cheng','hang-seng','tsang','xuesi','grace'];
    const pitch=h/n;
    for(let j=0;j<r.length;j++){
      const {L,pane,box,ribs,plate}=edge(j);
      if(L<3.5)continue;
      const principal=j===front||j===side;
      if(plan){
        plate(0,L,-.58,.58,h+.1,trim);
        continue;
      }
      if(k==='sports'||k==='kwok'||k==='theatre'||k==='tin'||k==='bio'&&principal)continue;
      if(k==='stone'&&principal)continue;
      const bays=Math.max(1,Math.round(L/(k==='fulton'?4.6:k==='lee'?3.1:3.7)));
      const bay=(L-.6)/bays;
      for(let i=0;i<n;i++){
        const y=i*pitch;
        if(strip.includes(k))pane(.24,y+pitch*.24,L-.48,pitch*.59,.09,shade);
        if(['ying','ming','wong','pi-chiu','hui','hang-seng','grace','xuesi','tc-cheng'].includes(k))
          pane(.08,y+.03,L-.16,pitch*.23,.1,trim);
        for(let b=0;b<bays;b++){
          const u=.3+b*bay;
          if(k==='esther'&&i<4&&j!==front)continue;
          if(k==='chiang'&&L<4&&i%2)continue;
          const w=bay*(strip.includes(k)?.93:k==='lee'?.49:k==='chiang'?.54:.72);
          const a=u+(bay-w)/2;
          if(k==='lee')pane(a-.22,y+.56,w+.44,pitch*.68,.072,trim);
          pane(a,y+pitch*.28,w,pitch*.51,.135,(b+i)%4?glass:'#537683');
          if(principal||bay>4)pane(a+w*.48,y+pitch*.27,.085,pitch*.54,.165,silver);
          if(principal&&['fulton','madam','lee','ming'].includes(k))
            pane(a+w-.34,y+.44,.56,.43,.22,ice);
        }
        if(strip.includes(k)||k==='wong'||k==='madam'||k==='ying'||k==='ming'){
          if(principal)box(0,y+pitch*.81,L,.19,-.05,k==='liang'?1.15:.6,ice);
          else pane(0,y+pitch*.8,L,.2,.19,ice);
        }
      }
      if(principal&&['ying','ming','madam','humanities','pao','pi-chiu','leung','tsang','fulton','hui'].includes(k))
        ribs(.24,L-.24,-.55,h+.84,k==='pi-chiu'?Math.round(bays/2)+1:bays+1,k==='pao'?wall:ice,.72);
      if(principal)box(-.12,h-.34,L+.24,.41,-.3,.98,trim);
    }
    const {L,m,plate,pane,box,drum,stairs,porch,sign,ribs,plane}=edge(front);
    const alt=edge(side);
    switch(k){
case 'H27':
        ribs(.5,L-.5,0,h,12,ice,.84);
        stairs(.38*L,12,6);porch(.38*L,10,3.2,2.6,wall,1.05);
        pane(.38*L-5,4.7,10,.26,.93,trim);break;
      case 'H28':
        porch(m,8,3.4,3.1,trim);stairs(m,9,5);
        plane(silver,[m+3,.9,3],[m+10,.1,3],[m+10,.1,5],[m+3,.9,5]);
        for(let j=0;j<=6;j++)box(m+3+j,.72-j*.11,.09,1.12,4.9,.1,wire);
        plane(wire,[m+3,1.8,5],[m+10,1,5],[m+10,1.1,5],[m+3,1.9,5]);
        for(let i=1;i<n;i++)box(0,i*pitch,L,.48,-.1,1,ice);break;
      case 'H23':
        for(const x of [1,2.1,L-3,L-1.9])box(x,0,.6,h+1,-.3,1.5,trim);
        box(0,h,L,1,-2,2.9,wall);porch(m,7,3.2,2.1,wire);break;
      case 'H23a':
        pane(1,4,L-2,h-5,.22,glass);ribs(1,L-1,4,h-4,17,wall,.82);
        for(let i=1;i<n;i++)pane(.8,i*pitch,L-1.6,.5,.87,sea);
        porch(m,11,4,3.4,trim);break;
      case 'H2':
        box(0,3.9,L,.87,-.35,2.72,ice);
        ribs(.5,L-.5,-1,5,11,wall,2.2);porch(.31*L,7.2,3,3.7,trim);
        box(.1,h,L-.2,.46,-1.4,2.7,trim);break;
      case 'MAP8':
        r.forEach((_,i)=>{const p=edge(i);p.box(0,h-.42,p.L,.7,-.8,2,trim)});
        pane(.1,3,L-.2,2.8,.25,glass);ribs(.3,L-.3,3,3,10,ice);
        porch(m,7,2.9,3,ice);break;
      case 'H1':
        for(const p of [edge(front),alt]){
          for(let i=1;i<=n;i++)p.box(0,i*pitch-.65,p.L,.62,-.18,1.73,ice);
          p.ribs(.25,p.L-.25,-1,5,8,wire,1.27);
        }
        porch(m,12,3.4,4,trim);break;
      case 'H40a':
        for(let i=0;i<3;i++)box(0,h-i*2*pitch,L,.8,-1,2.1,trim);
        box(2,h,6,2,-5,5,silver);ribs(1,L-1,0,h,7,ice);break;
      case 'H10.K':
        for(let j=0;j<r.length;j++){
          const p=edge(j);if(p.L<6)continue;
          p.ribs(.25,p.L-.25,-.3,h,Math.max(2,Math.round(p.L/4)),wall,.95);
          for(let i=1;i<=n;i++)p.box(0,i*pitch-.5,p.L,.44,-.3,1.38,ice);
        }break;
      case 'H10a':
        pane(m-3,0,6,h,.31,glass);ribs(m-3,m+3,0,h+1,5,silver,.73);
        for(let i=0;i<n;i++)box(m-3,i*pitch,6,.35,-.1,1,trim);
        porch(m,6,3.4,2,ice);break;
      case 'H11':
        for(const p of [alt,edge(front)]){
          p.ribs(.5,p.L-.5,.1,h,12,wall,.8);
          for(let i=1;i<n;i++)p.box(0,i*pitch,p.L,.34,-.22,1.5,trim,ice);
          for(let i=0;i<3;i++)p.box(i*9+4,h,6,1.6,-7,4,wire);
        }break;
      case 'H12':
        for(let i=0;i<5;i++)box(.4+i*L/5,.1,.6,h,-.2,.93,trim);
        porch(m,5,3,2.65,ice);stairs(m,6,3);break;
      case 'H17':
        for(let i=1;i<=n;i++)box(0,i*pitch-.4,L,.43,-.4,2.1,trim);
        for(let i=0;i<5;i++)box(.2+i*(L-.8)/4,-1,.34,h+1,1.13,.4,ice);
        porch(m,3,2.65,2,wall);break;
      case 'H26':
        pane(.3,2,L-.6,2,.28,glass);ribs(.4,L-.4,2,2,6,trim);
        porch(m,3.4,2.4,2,trim);box(-.4,h,L+.8,.6,-3,4.6,ice);break;
      case 'H15':
        for(let i=0;i<4;i++){
          box(i*L/4,.1,.7,h+.5,-.42,1.5,trim);
          box(i*L/4,h,L/4-.24,.42,-2,2.73,ice);
        }
        porch(m,6,3,2.4,wall);break;

      case 'C31':{
        for(let j=0;j<r.length;j++){
          const e=edge(j);if(e.L<5)continue;
          const cnt=Math.max(1,Math.round(e.L/4)),w=e.L/cnt;
          for(let b=0;b<cnt;b++){
            const x=b*w+.19*w;
            e.box(x,3,.62*w,h-2.9,-.15,1.02,trim);
            for(let t=0;t<2;t++)e.pane(x+.13,3.4+t*3,.62*w-.26,2.11,.9,'#71798c');
          }
          e.box(0,2.83,e.L,.17,0,1.14,ice);
        }break;
      }
      case 'S7':{
        const y=h-16.6,w=L/23;
        box(0,0,L,y,-.1,1,shade);
        for(let b=0;b<24;b++)box(b*w,y,.24,h-y+.2,-.3,1.25,ice);
        for(let j=0;j<=5;j++)box(0,y+j*3.32,L,.28,-.1,1.11,ice);
        for(const [u,v] of [[L*.15,12],[L*.72,10]]){
          box(u,0,v,7,1,1,trim);pane(u+.68,.2,v-1.36,6,2.03,glass);
          for(let i=1;i<5;i++)box(u+v*i/5,0,.11,6.2,2,.2,shade);
        }
        for(const j of [11,18]){
          box(j*w,y,w*2,h-y,0,1.24,trim);
          pane(j*w+.34,y+.44,w*2-.68,h-y-.88,1.26,glass);
        }
        box(L*.36,h,L*.5,2.16,-2,2,shade);break;
      }
      case 'H17a':{
        for(let j=0;j<r.length;j++){
          const e=edge(j);if(e.L<3)continue;
          for(let i=1;i<5;i++)e.box(0,i*pitch,e.L,.29,-.2,.68,ice);
        }
        porch(m,4,3,1.6,trim);break;
      }
      case 'E4':{
        box(-.35,h,L+.7,.34,-1.8,3.7,trim);
        for(let i=0;i<3;i++){
          const x=i*L/3;box(x,0,.2,h,1.36,.22,ice);
          pane(x+.33,0,L/3-.66,2.57,.82,glass);
        }break;
      }
      case 'CW1':{
        if(plan)patch([[197,1083],[217,1095],[208,1107],[193,1105]],'#d5c8ae',.18);
        for(const e of [edge(29),edge(28),edge(27),edge(25)]){
          const bays=Math.max(2,Math.floor(e.L/3.3));
          for(let i=0;i<=bays;i++)e.box(i*(e.L-.26)/bays,-1,.26,8,-.1,1.6,ice);
          for(const y of [3.5,7.0])e.box(0,y,e.L,.43,-.12,1.98,ice);
          e.pane(0,4,e.L,1,1.72,'#718d99');
          for(let i=0;i<bays;i++)e.box(i*e.L/bays,7.4,.19,h-7,-.1,.79,trim);
        }
        porch(m,9,3,2.6,ice);break;
      }
case 'A8':{
        const span=L/9;
        for(const x of [-10,L]){
          box(x,-1,10,h+1.2,-2,3,ice);
          for(let b=0;b<9;b++){
            box(x+(x<0?0:5),b*h/9+1.3,5,1.72,.92,.31,shade);
            box(x+(x<0?5:0),b*h/9+.3,5,.74,.93,.51,'#627960');
          }
        }
        for(let b=0;b<9;b++){
          box(0,b*h/9,L,1.29,-.5,2,ice);
          pane(0,b*h/9+1.3,L,2.8,.91,'#8baabf');
          box(0,b*h/9+3.7,L,.25,.68,1.1,trim);
        }
        for(let j=0;j<10;j++)box(span*j,h,.36,3,-1,1,ice);
        box(0,h+2.8,L,.39,-1,1,ice);box(0,h-1.38,L,1.38,0,1.5,ice);break;
      }
      case 'C5':
        stairs(m,14,9,.58);porch(m,13,3,3,ice,1.6);
        for(let b=0;b<n;b++)box(0,(b+.86)*pitch,L,.5,-.3,1.62,ice);
        ribs(.34,L-.34,1,h-1,12,ice,.42);break;
      case 'C24':
        for(const u of [1,L*.27,L*.68,L-2]){
          box(u,-1,1.15,h+1.7,-.6,1.6,ice);
          for(let b=1;b<n;b++)pane(u,b*pitch,1.15,.7,1.05,glass);
        }
        box(0,h-.2,L,.48,-.5,1.5,sea);porch(m,8,3,2.6,sea);break;
      case 'C34a':case 'C34b':{
        const count=k==='C34a'?8:6, w=L/count;
        for(let b=0;b<count;b++){
          const u=b*w;
          box(u,4,.32,h-3,-.44,1.7,ice);
          plane(ice,[u,h,1.2],[u+w,h,1.2],[u+.52*w,h+1.2,.15]);
          for(let j=1;j<n;j++){
            box(u,j*pitch,w,.38,0,1.28,wall);
            pane(u+.35,j*pitch+.39,w-.5,.68,1.26,trim);
          }
        }
        porch(m,L*.43,3.25,k==='C34a'?4:2.8,ice);break;
      }
      default:{
        if(!t.study)break;
        const width=Math.min(10,L*.51),count=Math.max(3,Math.round(L/t.spacing)),step=L/count;
        const {pattern}=t;
        if(pattern==='arcade'){
          for(let i=0;i<count;i++)box(i*step,-1,.51,5.3,1.77,.51,ice);
          box(0,3.8,L,.72,-.41,3.1,trim);stairs(m,width,6);
          porch(m,width,3.3,3.5,wall,.86);
        }
        if(pattern==='glass'){
          const w=Math.min(7,L*.35);
          pane(m-w/2,1,w,h-.7,.32,glass);
          ribs(m-w/2,m+w/2,0,h+.7,5,silver,.8);
          for(let i=1;i<n;i++)pane(m-w/2,i*pitch,w,.26,.85,sea);
          porch(m,w,3.6,2.5,trim);
        }
        if(pattern==='veranda'){
          for(let i=1;i<n;i++)for(let b=0;b<count;b++){
            const x=b*step+.1;
            box(x,i*pitch,step-.2,.24,-.3,1.72,ice);
            pane(x,i*pitch+.23,step-.2,.68,1.38,trim);
            box(x,i*pitch+1,step-.2,.09,1.34,.13,silver);
          }
          ribs(.2,L-.2,0,h,count+1,ice,1.48);
          box(0,h,L,.44,-1,2.74,ice);
        }
        if(pattern==='ribbon'){
          for(const p of [edge(front),alt])for(let i=1;i<=n;i++){
            p.pane(.25,(i-.7)*pitch,p.L-.5,pitch*.45,.25,glass);
            p.box(0,i*pitch-.4,p.L,.45,-.34,1.5,trim,ice);
          }
          porch(.4*L,width,2.8,2.48,wall);
        }
        if(pattern==='shaft'){
          const u=t.hand>0?L*.13:L*.7,w=Math.min(3.4,L*.19);
          box(u,-1,w,h+2.4,-1,2.24,trim);
          for(let i=0;i<n;i++)pane(u+.23,(i+.33)*pitch,w-.46,.72,1.31,shade);
          box(u,h,w,1.42,-3,4.4,trim);porch(m,width*.63,3,2.4,ice);
        }
        if(pattern==='screen'){
          const u=t.hand>0?0:.65*L;
          for(let i=0;i<8;i++)box(u+i*.34*L/8,0,.21,h,-.21,1.15,trim);
          for(let i=0;i<n;i++)box(u,i*pitch,L*.35,.31,-.21,1.24,ice);
          porch(m,width*.65,2.85,2.1,ice);
        }
        if(pattern==='gallery'){
          for(let i=0;i<=count;i++)box(.1+i*(L-.6)/count,0,.35,h+.62,-.32,1.25,ice);
          for(let i=1;i<=n;i++)box(0,i*pitch-.2,L,.32,-.5,1.64,trim);
          stairs(m,width,4);porch(m,width,3,2.2,ice,.67);
        }
        if(pattern==='lodge'){
          for(const p of [edge(front),alt])p.box(-.2,h-.16,p.L+.4,.42,-1.2,2.5,trim);
          porch(m,width,2.9,3.4,trim);
          for(let i=0;i<5;i++)box(m-width/2+i*width/4,3.36,.16,.17,-.4,4.1,wall);
        }
        break;
      }

      case 'ying':
        porch(m,8,3.3,3.4,brick,1.1);stairs(m,9,6);
        alt.box(0,-1,1.2,h+2.3,-.4,1.45,ice);
        alt.box(.8,h,alt.L-1,.52,-4,4,trim);
        for(let i=0;i<3;i++)alt.pane(1.2,i*pitch+.3,alt.L-2.1,.7,.24,'#cb7963');
        break;
      case 'sports':
        pane(.5,3.65,L-1,2.9,.08,silver);
        for(let i=0;i<12;i++)pane(.6+i*(L-1)/12,3.85,(L-1)/12-.17,2.5,.13,i%3?sea:'#bdc8c7');
        porch(m-2,15,3.35,3,wall);stairs(m-2,16,2);
        sign(m,14.6,6.94,1.95,'#763b2c');
        for(let i=0;i<8;i++)box(.4,h,(L-1),.42,-5.9*i-4,3.3,'#aab0b1',ice);
        break;
      case 'stone':
        for(const p of [edge(front),alt,edge(6),edge(23)]){
          p.pane(0,0,p.L,h,.06,ice);
          for(let i=0;i<15;i++){
            let a=0;
            for(let j=0;a<p.L-.12;j++){
              const w=Math.min(.64+((17*j+i*7)%11)*.065,p.L-a),y=i*h/15;
              const ink=['#675f59','#82796c','#77736a','#686c67','#5f625e'][(j*11+i*3)%5];
              p.plane(ink,[a+.03,y,.12],[a+w-.08,y+.03,.12],[a+w-.035,y+.53,.12],[a+.12,y+.61,.12]);a+=w;
            }
          }
          p.pane(p.m-1,0,2,h,.18,'#d1cdc2');
          for(let i=0;i<3;i++)for(const j of [.22,.5,.78]){
            const u=p.L*j,w=j===.5?1.08:2.6;
            p.pane(u-w/2-.15,i*pitch+.63,w+.3,1.93,.23,silver);
            p.pane(u-w/2,i*pitch+.8,w,1.64,.26,shade);
          }
          p.plate(p.m-1,2,-2,2.3,h+.3,ice);
        }break;
      case 'screen':
        for(const [u,w,y,H,rows] of [[.1,L-.2,0,3.86,7],[L*.64,L*.31,4.08,3.7,6]]){
          pane(u,y,w,H,.33,shade);
          for(let i=0;i<=rows;i++)pane(u,y+i*H/rows,w,.115,.4,trim);
          for(let i=0;i<rows;i++)for(let v=.1+(i%2)*.34;v<w-.12;v+=.79)
            pane(u+v,y+i*H/rows,.16,H/rows,.45,trim);
        }
        box(-.36,h,L+.7,.35,-4.2,5.8,ice);break;
      case 'leung':
        pane(.1,8,L-.2,h-8,.91,wall);
        ribs(.75,L-.75,8,h-8,14,wall,1.1);
        stairs(m+2,17,10,.58);porch(m+2,14,5,2.4,ice,1.75);
        drum(3,1,3.9,-1,h+.8,ice);
        box(3.5,h,1.45,3,-2,1.6,wall);break;
      case 'esther':{
        // The entrance is on the uphill face of the shared podium.
        const p=edge(front,r,1.6,9);
        p.box(-.1,-5,L,18,-2,2.41,wall);
        p.porch(m,6.6,3.5,3.4,sea,1.05);p.stairs(m,7,6);
        for(let i=0;i<3;i++)p.pane(.6,5+i*2.3,9,.85,1.04,shade);
        p.drum(L-1,.45,2.5,-5,13,wall);
        for(let i=0;i<4;i++)p.drum(L-1,.45,2.54,i*3.8,i*3.8+.95,'#d6e1df');
        box(m-3,h,6,2.4,-6,4.4,wall);break;
      }
      case 'kwok':
        for(const p of [edge(front),edge(side),edge(0)]){
          for(let i=0;i<3;i++)p.pane(.38,2+i*2.8,p.L-.76,.6,.09,glass);
          p.ribs(.3,p.L-.3,-.5,h+.9,4,trim,.55);
          for(let i=0;i<3;i++)p.plate(i*p.L/3+.32,p.L/3-.6,-4.2,3.9,h+.1,'#afbbb8');
        }
        porch(m,4.4,2.8,1.6,trim);break;
      case 'chiang':
        box(.05,-1,1.2,h+1.7,-.4,1.14,ice);
        for(let i=0;i<n;i++)box(L-2.5,i*pitch,2.4,.28,-.14,1.1,trim);
        alt.box(1,h,3,1.7,-3.6,3.2,wire);
        edge(13).porch(3.2,3.3,2.8,2,trim);break;
      case 'fulton':
        porch(L-5,7.1,3,3,wall);
        box(0,h-3,L,.56,0,1,trim);
        for(let j=0;j<6;j++)plate(2+j*4.4,3,-6,2.3,h+.08,silver);break;
      case 'club':
        porch(m,6,3,2.85,trim,.54);stairs(m,7,3);
        for(let i=0;i<6;i++)box(m-3+i*1.2,3.9,.21,.18,0,3.2,trim);
        box(.1,h,L-.2,.45,-1.1,1.6,trim);alt.box(.2,h,alt.L-.4,.4,-1,1.3,trim);break;
      case 'pao':
        stairs(m,13,8,.7);porch(m,11.5,2.9,3.4,wall,1.36);
        for(let i=1;i<4;i++)box(.1,i*pitch,L-.2,.43,-.2,1,wall);
        for(let i=0;i<7;i++){
          const a=2+i*3.35,H=5+(i*3)%5;
          alt.plane(i%2?'#776b5b':'#928575',[a-2,-1,3],[a+2,-1,3],[a+1,H,6],[a-1,H-.8,7]);
          alt.plate(a-1.4,3,4,2,H,'#968675');
        }break;
      case 'pi-chiu':
        box(-.3,h-.15,L+.6,.6,-.6,2.1,wall);porch(L*.67,6.6,3.3,3.4,wall);
        box(0,-1,4.3,h+1,-.1,1.1,ice);for(let i=0;i<4;i++)pane(1,i*pitch+.86,1.9,1.8,1.17,shade);
        for(let j=0;j<9;j++)plate(6+j*6.6,4,-8,2,h+.1,wire);break;
      case 'liang':
        for(const j of [6,10,12,19,4]){
          const p=edge(j);
          for(let i=0;i<2;i++)p.box(0,i*pitch+.1,p.L,1.36,-.3,1.37,trim);
          p.box(-.2,h-.72,p.L+.4,.87,-1.3,2.8,ice);
        }break;
      case 'xuesi':
        for(let i=0;i<n;i++)box(L-3.5,i*pitch,3,.57,-.55,1.6,trim);
        box(L-1.2,0,1.2,h+.9,-.44,1.63,ice);
        alt.porch(alt.m,5,3,2,trim);break;
      case 'hang-seng':
        for(const p of [edge(front),edge(3),alt]){
          p.box(0,-1,1.42,h+1.95,-.3,1.03,ice);
          p.pane(1.45,.3,4.4,h-.5,.85,shade);
          for(let i=0;i<n;i++)p.box(1.4,i*pitch+.15,4.56,.65,.2,1.2,trim);
        }break;
      case 'tsang':
        pane(0,-.6,L,4,.84,shade);ribs(.5,L-.5,-1,5,14,ice,2.35);
        box(0,3.8,L,.48,-.36,3.12,trim);stairs(m,9,3);break;
      case 'madam':
        porch(m,9.6,6.8,2.34,ice);
        pane(m-4.8,3.24,9.6,.4,.66,trim);
        drum(m+5.6,.51,1.33,-.6,h+.86,trim);
        for(let i=1;i<n;i++)drum(m+5.6,.51,1.36,i*pitch,i*pitch+.1,silver);break;
      case 'theatre':
        for(const p of [edge(front),alt,edge(29)]){
          p.pane(.25,4.25,p.L-.5,5,.18,sea);
          p.ribs(.35,p.L-.35,-1,h+.55,4,trim,.66);
          p.box(-.1,h-.45,p.L+.2,.71,-.22,1,trim);
        }
        porch(m,10,3.5,3.7,trim);
        pane(0,9.25,L,3.6,.75,ice);sign(m,L-.9,9.64,2.56,brick);
        plane('#5e8fb0',[0,6.5,1.1],[L,8.4,1.1],[L,9.1,1.1],[0,7.2,1.1]);
        for(let i=0;i<4;i++)drum(1.15+i*3.9,4.8,.85,-.6,1.5-i%2*.4,'#68884e');break;
      case 'ming':
        for(const p of [edge(front),alt]){
          p.box(0,h-.26,p.L,.52,-.64,1.74,ice);
          p.box(p.L-2.1,-1,1.75,h+1.4,-.36,1.3,wall);
          for(let i=0;i<n;i++)p.pane(.4,i*pitch+.12,p.L-2.6,.57,.36,'#c68768');
        }break;
      case 'health':
        porch(m+5,9,3,4,trim);box(m+4,3.45,2,.5,0,.81,trim);
        box(m+4.75,2.7,.5,2,.56,.29,trim);
        for(let i=0;i<4;i++)box(4+6*i,h,3,1,-6,3,silver);break;
      case 'tin':
        r.forEach((_,j)=>{
          const p=edge(j);
          p.box(-1.2,-1,p.L+2.4,8.6,-.4,2.7,ice);
          p.pane(.12,3.82,p.L-.24,2.3,2.36,glass);
          p.ribs(.4,p.L-.4,0,7.64,Math.round(p.L/3),wall,2.53);
          p.pane(2,8,p.L-4,32,.13,glass);
          for(let i=0;i<9;i++)p.pane(1,8+3.62*i,p.L-2,.89,.3,wall);
          p.box(p.m-2,7,4,35,-.3,1.35,wall);
          for(const x of [0,p.L-4.5]){
            p.ribs(x+.11,x+4.39,7.5,34,5,trim,1.3);
            for(let i=0;i<16;i++)p.pane(x,7.5+i*2.12,4.5,.17,1.38,silver);
            p.box(x,40,4.55,3.8,-3.2,4,wall);
            p.ribs(x+.3,x+4,40,4.6,4,ice,1.35);
          }
        });
        box(m-4,h,8,2.5,-16,8,wire);break;
      case 'wong':
        stairs(m,11,13,.56);porch(m,10,3.5,3.65,wire,2.35);
        for(const u of [m-4,m,m+4])box(u-.08,1,.16,1.7,1,7,silver);
        for(let i=0;i<6;i++){
          const y=6+i*3.86;
          for(const u of [-1,1]){
            plane(glass,[m,y,1.81],[m+u*2.15,y,.56],[m+u*2.15,y+2.01,.56],[m,y+2.01,1.81]);
            plane(ice,[m,y+2.01,1.81],[m+u*2.15,y+2.01,.56],[m+u*2.15,y+3.86,.56],[m,y+3.86,1.81]);
          }
        }break;
      case 'mong-science':
        box(m-10,0,20,8,-.09,.5,wall);porch(m,13,3.7,3.6,trim);
        pane(m-8,4.1,16,3.6,.73,ice);sign(m,15,4.45,2.9,shade);
        for(const u of [1.6,L-4.2])box(u,0,2.6,h+1.9,-1.5,2.74,trim);break;
      case 'bio':
        pane(.2,4,L-.4,h-5,.12,glass);
        ribs(.5,L-.5,3,h-3,16,trim,.4);
        for(let i=0;i<7;i++)pane(0,4+2.7*i,L,.19,.51,trim);
        box(0,0,L,4,0,1.45,ice);
        for(let i=0;i<9;i++)pane(1+4*i,.4,3.48,3,1.56,silver);
        for(const u of [0,L-1.3])box(u,0,1.3,h+.68,-1.5,3.4,wall);
        alt.pane(1,3,alt.L-2,h-4,.3,glass);
        t.annex.forEach((_,i)=>{
          const p=edge(i,t.annex);
          if(p.L>6)for(const y of [1,5])p.pane(.6,y,p.L-1.2,2.2,.14,glass);
        });break;
      case 'grace':
        porch(m,4.36,2.6,2,trim,.7);stairs(m,5,4);
        box(m-1.8,4,3.6,h-3,-.33,.94,trim);
        for(let i=1;i<n;i++)pane(m-.75,i*pitch+.86,1.5,1.72,.7,glass);break;
      case 'humanities':
        for(const p of [edge(front),alt]){
          p.box(-.15,h-.41,p.L+.3,.66,-1,2.1,ice);
          p.box(0,h-.12,2,1.12,-4,4.4,wall);
          p.pane(.2,0,p.L-.4,3.3,.88,shade);
          p.ribs(.4,p.L-.4,-.2,3.77,7,wall,1.45);
        }break;
      case 'hui':
        for(let i=0;i<10;i++)pane(.15,i*pitch+.15,L-.3,.42,.35,trim);
        stairs(m,9,6);porch(m,8,3.2,3.5,wall,1);
        box(L-3,-1,2.82,h+2,-2,3.1,trim);break;
      case 'tc-cheng':
        ribs(.24,L-.24,.1,h,16,ice,.48);
        box(0,h-.3,L,.61,-2.3,3,wall);
        for(let i=0;i<4;i++)pane(.1,3.6*i+.49,L-.2,.38,.33,trim);
        porch(m-9,7,3.2,2.5,trim);break;
      case 'ya':
        for(const j of [19,24,18,10,22]){
          const p=edge(j);
          for(let i=0;i<2;i++){
            p.box(.34+i*p.m,3.15,p.m-.62,.57,-.22,1.54,trim);
            p.box(.14+i*p.m,h,p.m-.27,.41,-1.7,2.68,wall);
          }
        }
        porch(m,3.6,2.7,1.6,trim);break;
      case 'lee':
        for(const j of [3,5,9,12,21]){
          const p=edge(j);
          p.box(0,-1,.85,h+2.7,-.38,1.12,ice);
          p.ribs(.24,p.L-.24,h,1.62,4,ice,.24);
          p.box(-.1,h+1.42,p.L+.2,.43,-.36,.91,ice);
        }
        for(let i=1;i<8;i++)box(.12,i*pitch,L-.24,.41,-.11,1.18,ice);
        break;
    }
  }

  function draw(t,emit){
    if(t.survey)return exterior(t,emit);
    models[t.model](frame(t,emit));
  }
  function chart(shape){
    for(const t of sites){
      const {pt}=frame(t);
      function patch(pts,ink,width=.4){
        shape('path',ink,{d:'M'+pts.map(pair=>pair.join(' ')).join('L')+'Z',stroke:'#656762',
          'stroke-width':width,'stroke-linejoin':'round','data-cuhk-detail':t.id});
      }
      function rect(u,v,w,d,ink){
        patch([[u,v],[u+w,v],[u+w,v+d],[u,v+d]].map(([a,b])=>{
          const [x,,z]=pt(a,0,b);return [x,z];
        }),ink,.21);
      }
      if(t.survey){exterior(t,null,patch);continue}
      patch(t.roof,'#ded5c1',.68);
      switch(t.model){
        case 'shaw':
          rect(-25,7,49,13,'#b6afa3');rect(-26,18,14,5,pale);
          for(let i=0;i<7;i++)rect(-24,23+i*.87,12,.64,concrete);
          rect(-13,-16,34,38.6,edge);rect(-2,-15,16,9,stone);
          for(let i=0;i<8;i++)rect(-1+i*1.8,-14,1,7,concrete);break;
        case 'cheng':
          rect(-26,-6.5,52,14,pale);
          for(let i=0;i<4;i++)rect(-24+13*i,-3.5,9,7,'#a4aaa5');
          for(let j=0;j<10;j++)rect(-21.5,8+j*1.04,7,.67,edge);
          rect(-14,8,38,4,green);break;
        case 'mu':
          rect(-15,-15,30,31,pale);rect(-14,-12,19,18,'#babeb9');
          for(let j=0;j<3;j++)rect(-13,-10+j*5.3,16,3.9,'#9aa6a5');
          rect(-15,13,30,4,edge);rect(-8,17,16,2.5,concrete);break;
        case 'museum':
          rect(11,-14,16,30,concrete);rect(-8,-18,19,35,edge);
          for(let j=0;j<4;j++)rect(-5,-13+j*6.68,14,4,'#829794');
          rect(-4,-21.45,14,4.8,pale);
          for(const x of [-8,11])rect(x,-22.8,4,4,green);break;
        case 'yasumoto':
          patch(Array.from({length:24},(_,i)=>{
            const a=i*Math.PI/12,[x,,z]=pt(-14.1+10.95*Math.cos(a),0,25+10.95*Math.sin(a));return [x,z];
          }),'#86a6ad');
          rect(-10,-24.4,20,48.8,'#dbe7e7');rect(-5.5,-20.5,13,25,concrete);
          for(let j=0;j<7;j++)rect(-4,-18+j*3.03,10,1.9,glass);break;
        case 'ho':
          rect(280,1881,31,15,'#bfdbce');rect(273,1896,34,22,'#ceddd8');
          rect(271,1919,31,18,'#bfdbce');
          for(const z of [1895,1916.5])rect(273,z,37,3.8,pale);
          for(const [x,z] of [[290,1883],[284,1921]])rect(x,z,14,11,'#566b73');
          rect(306,1879,5,17,'#988e90');
          rect(311,1881.5,27,5,'#72a7a3');rect(311,1883.8,27,.4,pale);break;
        case 'mong':
          rect(338,1878,29,38,'#acc9c6');rect(349,1881,14,30,'#566b73');
          for(let i=0;i<10;i++)rect(349,1883+i*2.7,14,.2,'#95aeaf');
          rect(334,1887,5,17,pale);rect(345,1874,15,6,pale);break;
        case 'inno':
          rect(-5,-16,10,32,'#918c7d');
          for(let i=0;i<5;i++)rect(-6,1+i*3,12,1,edge);break;
        case 'moore':
          rect(-30,-10,60,20,edge);rect(0,9,8,6,pale);
          for(let x=-26;x<=26;x+=3)rect(x,-11,.4,22,stone);break;
        case 'sun':
          rect(-16,-22,32,35,'#dcbfa4');rect(-16,13,32,11,green);
          for(const x of [-27,16])rect(x,-25,11,50,pale);break;
        case 'sing':
          rect(-30,-28,42,44,green);rect(3,-41,12,49,edge);
          rect(-42,21.5,46,11,edge);rect(3,9,34,10,pale);break;
        case 'clock':
          shape('circle',stone,{cx:t.anchor[0],cy:t.anchor[1],r:1.92});rect(-.32,-1,.64,1.44,pale);break;
        case 'harmony':
          rect(-7,-8,14,10,'#72aeb9');rect(-6,2,12,5,'#ddede3');
          for(const x of [-7.5,6])rect(x,1,1.5,7,green);break;
        case 'amphi':
          for(let i=0;i<8;i++){
            const r=9+i*1.45;
            const row=[...Array(24)].map((_,j)=>[391+r*Math.cos(1.19+j*.098),1564+r*Math.sin(1.19+j*.098)]);
            shape('path','none',{d:'M'+row.map(a=>a.join(' ')).join('L'),stroke:i===2||i===7?stone:concrete,'stroke-width':1.16});
          } break;
        case 'tang':
          rect(-23.5,-12,47,24,'#c3b59e');
          for(let i=0;i<=6;i++)rect(-23.9+i*47/6,-14,.87,28,pale);
          rect(-24,-.9,48,1.8,'#a5937a');break;
        case 'pavilion':
          patch([[176.5,1791],[202,1789],[202,1824]],'#ccbca1');
          rect(-3,-9,9,16,'#8e9290');break;
        case 'courtyard':
          rect(-12,-7,24,14,'#f1ede0');rect(-9,-5,18,10,'#61968d');
          rect(-8,.2,13,1.4,edge);rect(2,-3,4,2,stone);break;
        case 'chapel':
          rect(-17,-8.5,34,17,'#cfcbc0');
          for(let i=-17;i<17;i+=2.4)rect(i,8.7,.84,1.42,stone);
          rect(8,-1,2,2,pale);break;
        case 'wu':
          rect(-11.7,-15,23.4,28,pale);rect(2,-8,6,12,stone);break;
        case 'architecture':
          for(const s of [-1,1])rect(-20,s*9-4,40,8,green);
          rect(-20,-3.5,40,7,'#80b8c3');
          for(let i=-20;i<21;i+=4)rect(i,-3.5,.29,7,pale);break;
        case 'science':
          rect(-23,-37,36,18,concrete);rect(-6,-44,5,33,stone);
          for(let i=-52;i<53;i+=6.5)rect(i,-10,1,19,edge);break;
        case 'morning':
          patch(t.wing,'#c48768');rect(-8,-7,16,14,'#ede3cf');
          rect(-3,-3,8,6,stone);break;
      }
    }
  }
  const trees=[[554,1509],[557,1513],[575,1511],[580,1518],[577,1523],[558,1529],
    [515,1549],[524,1552],[526,1563],[505,1552],[501,1555],[530,1562],
    [366,1555],[367,1563],[367,1572],[372,1581],[380,1588],[390,1589],[399,1587],
    [406,1583],[405,1564],[409,1555],[385,1549],[397,1550],
    [-58,1401],[-52,1395],[-49,1404],[-43,1397],[-38,1393],[-28,1390],
    [-23,1401],[-58,1416],[-56,1424],[-32,1416],[-21,1416],[-18,1422],
    [549,2031],[557,2035],[566,2035],[508,2064],[506,2053],[521,2072],
    [273,2110],[283,2114],[287,2121],[254,2111],[248,2106],
    [199,1830],[171,1813],[168,1822],[174,1831],[408,2061],[416,2056],
    [315,1880],[322,1878],[329,1879],[316,1889],[324,1891],[329,1893],
    [318,1897],[326,1900],[317,1905],[324,1908],[330,1911],[317,1916],
    [341,1871],[347,1869],[358,1868],[365,1871],[374,1885],[373,1891],
    [375,1897],[372,1903],[376,1909],[373,1916],[368,1923],[359,1926],
    [423,2085],[447,2080],[470,2074],[505,2464],[501,2444],[530,2420]].map(([x,z],i)=>
      [x,z,2.5+(i*7%9)*.18,5+(i*5%11)*.4,['#53784c','#637f43','#496749','#739356'][i%4]]);
  return {sites,place,replaces,draw,chart,hall,trees,outdoorPaths};
})();



// CUHK viewpoints use the Explorer's east/south grid. These are views, not walking directions.
const CUHKGuide=(()=>{
  const stops=[
    ["fung-king-hey-building","Fung King Hey Building",-117.25,1738.13,30,53,344,56,5.4,"The long teaching wing has a recessed glazed entrance above a flight of steps."],
    ["leung-kau-kui-building","Leung Kau Kui Building",-170.91,1682.56,30,53,275,60,6.8,"Look for the jade band above the entrance and the sloping approach beside it."],
    ["li-dak-sum-building","Li Dak Sum Building",-88.36,1756.57,68,42,15,60,14.1,"This narrow tower adjoins Lee Shau Kee Building. Notice its paired upright fins."],
    ["lee-shau-kee-building","Lee Shau Kee Building",-56.9,1734.2,36,37,275,42,14.1,"The long teaching block turns towards Li Dak Sum Building at its south end."],
    ["university-administration-building","University Administration Building",86.41,1795.22,44,81,164,56,1.7,"The shorter return wing projects towards the Benjamin Franklin Centre."],
    ["cho-yiu-conference-hall","Cho Yiu Conference Hall",50.24,1787.4,68,100,121,38,0,"Look for the low hall next to the administration wing and its projecting roof."],
    ["benjamin-franklin-centre","Benjamin Franklin Centre",78.25,1862.74,28,47,164,56,3.7,"Wide horizontal shades overlook the plaza. The pool is on the other side."],
    ["fok-ying-tung-remote-sensing-science-building","Fok Ying Tung Remote Sensing Science Building",242.54,1539.42,40,74,144,56,5.0,"A blue roof edge follows the angled teaching wing near the receiving station."],
    ["charles-kuen-kao-building","Charles Kuen Kao Building",366.5,1715.0,28,39,190,29,4.3,"Deep window recesses line the north wing of the Science Centre."],
    ["science-centre-east-block","Science Centre East Block",442.25,1775.28,55,47,83,40,9.8,"This narrow north–south block stands east of the long science wings."],
    ["choh-ming-li-basic-medical-sciences-building","Choh-Ming Li Basic Medical Sciences Building",444.93,1742.46,31,41,186,32,12.4,"The campus map places the Teaching Annex within this medical sciences footprint. The division is approximate."],
    ["lady-ho-tung-hall","Lady Ho Tung Hall",468.93,1839.8,68,100,55,45,0.4,"The small hall turns at an angle beside the road below the laboratories."],
    ["yali-guest-house","Yali Guest House",646.62,1712.91,68,108,241,56,0.6,"A compact guest house sits beside Chan Kwan Tung Hall near Clinic Road."],
    ["security-and-transport-building","Security and Transport Building",-57.07,1849.75,68,108,74,56,0,"A compact roadside office stands west of the pool and the Franklin Centre."],
    ["chan-chun-ha-hall","Chan Chun Ha Hall",590.0,1888.7,44,81,6,56,1.5,"This hall near the sports grounds is distinct from United College’s Chan Chun Ha Hostel."],
    ["chung-chi-college-administration-building","Chung Chi College Administration Building",376.09,2292.97,46,86,256,56,3.5,"Illustrative view of Chung Chi College Administration Building. A covered arcade runs below the projecting upper floor."],
    ["li-wai-chun-building","Li Wai Chun Building",264.28,2225.05,28,42,222,33,0.4,"Illustrative view of Li Wai Chun Building. Shading bands turn the corner above recessed glazing."],
    ["chen-kou-bun-building","Chen Kou Bun Building",294.35,2207.05,49,51,43,33,10.7,"Illustrative view of Chen Kou Bun Building. Small horizontal windows mark the projecting stair tower."],
    ["sino-building","Sino Building",275.95,2174.48,54,59,73,60,8.9,"Illustrative view of Sino Building. A glazed bay rises from the entrance canopy."],
    ["theology-building","Theology Building",194.23,1976.99,36,66,327,56,4.7,"Broad steps meet a long pink and white teaching wing."],
    ["president-chi-tung-yung-memorial-building","President Chi-Tung Yung Memorial Building",191.41,2039.25,68,90,12,56,4.4,"Illustrative view of President Chi-Tung Yung Memorial Building. A screen of narrow fins shades one end of the façade."],
    ["ho-tim-building","Ho Tim Building",350.07,2200.32,37,66,165,60,7.4,"Illustrative view of Ho Tim Building. A grid of pale piers frames the entrance steps."],
    ["orchid-lodge","Orchid Lodge",329.46,2177.13,68,108,226,56,0,"Illustrative view of Orchid Lodge. Wide eaves shelter a short entrance porch."],
    ["fong-yun-wah-hall","Fong Yun Wah Hall",633.86,2165.67,68,108,117,56,0,"Illustrative view of Fong Yun Wah Hall. A covered arcade runs below the projecting upper floor."],
    ["fong-shu-chuen-building","Fong Shu Chuen Building",612.14,2195.16,67,108,104,56,0.3,"Illustrative view of Fong Shu Chuen Building. Shading bands turn the corner above recessed glazing."],
    ["chung-chi-staff-quarters-b","Chung Chi Staff Quarters B",333.61,2032.53,60,108,354,56,0,"Illustrative view of Chung Chi Staff Quarters B. A screen of narrow fins shades one end of the façade."],
    ["chung-chi-staff-quarters-c","Chung Chi Staff Quarters C",366.0,2011.19,65,108,295,56,0.5,"Illustrative view of Chung Chi Staff Quarters C. Stacked balconies face the slope."],
    ["wen-chih-tang","Wen Chih Tang",741.53,1971.09,59,108,357,33,2.0,"Pink panels are framed with pale blue trim."],
    ["chung-chi-staff-quarters-s","Chung Chi Staff Quarters S",709.75,2020.32,68,108,208,56,1.4,"Illustrative view of Chung Chi Staff Quarters S. Small horizontal windows mark the projecting stair tower."],
    ["pentecostal-mission-hall-high-block-sir-cho-yiu-hall","Pentecostal Mission Hall High Block (Sir Cho Yiu Hall)",498.52,1844.82,50,56,336,60,9.5,"A tall grid of shaded bays rises above an open entrance."],
    ["pentecostal-mission-hall-low-block","Pentecostal Mission Hall Low Block",549.37,1812.02,68,55,337,33,9.6,"Projecting window frames form a serrated roof edge."],
    ["wu-ho-man-yuen-building","Wu Ho Man Yuen Building",738.23,2049.77,38,33,328,60,19.0,"Illustrative view of Wu Ho Man Yuen Building. A glazed bay rises from the entrance canopy."],
    ["leung-fung-yee-building","Leung Fung Yee Building",393.57,1913.51,52,64,143,33,7.7,"Illustrative view of Leung Fung Yee Building. Small horizontal windows mark the projecting stair tower."],
    ["kunkle-student-centre","Kunkle Student Centre",429.39,1975.54,58,78,209,33,5.7,"Illustrative view of Kunkle Student Centre. A covered arcade runs below the projecting upper floor."],
    ["chih-hsing-hall","Chih Hsing Hall",582.0,1549.15,56,64,254,60,7.9,"Illustrative view of Chih Hsing Hall. Stacked balconies face the slope."],
    ["friendship-lodge","Friendship Lodge",442.57,1475.03,68,67,201,60,7.3,"Illustrative view of Friendship Lodge. A grid of pale piers frames the entrance steps."],
    ["daisy-li-hall","Daisy Li Hall",638.42,1555.98,54,73,55,44,7.5,"Illustrative view of Daisy Li Hall. Small horizontal windows mark the projecting stair tower."],
    ["mei-yun-tang","Mei Yun Tang",396.24,1651.17,28,35,176,60,6.6,"Tin Ka Ping Hall is the first of the three blocks of Mei Yun Tang."],
    ["cheung-chuk-shan-amenities-building","Cheung Chuk Shan Amenities Building",121.41,1574.96,37,67,15,56,1.9,"Illustrative view of Cheung Chuk Shan Amenities Building. A covered arcade runs below the projecting upper floor."],
    ["adam-schall-residence","Adam Schall Residence",118.37,1481.97,31,55,74,56,0.9,"Illustrative view of Adam Schall Residence. A grid of pale piers frames the entrance steps."],
    ["bethlehem-hall","Bethlehem Hall",173.51,1520.14,46,86,220,56,3.4,"Illustrative view of Bethlehem Hall. Stacked balconies face the slope."],
    ["u-c-staff-residence","U.C. Staff Residence",95.89,1317.59,52,99,231,56,2.6,"Illustrative view of U.C. Staff Residence. Wide eaves shelter a short entrance porch."],
    ["choi-kai-yau-residence","Choi Kai Yau Residence",-52.68,1624.75,47,88,195,56,2.9,"Illustrative view of Choi Kai Yau Residence. A glazed bay rises from the entrance canopy."],
    ["chan-chun-ha-hostel","Chan Chun Ha Hostel",44.49,1466.64,40,53,254,60,10.2,"Illustrative view of Chan Chun Ha Hostel. Small horizontal windows mark the projecting stair tower."],
    ["kuo-mou-hall-high-block","Kuo Mou Hall (High Block)",-373.82,1423.63,60,43,316,60,13.5,"Illustrative view of Kuo Mou Hall (High Block). A screen of narrow fins shades one end of the façade."],
    ["kuo-mou-hall-low-block","Kuo Mou Hall (Low Block)",-366.36,1398.12,51,39,182,60,15.2,"Illustrative view of Kuo Mou Hall (Low Block). Stacked balconies face the slope."],
    ["wen-lan-tang","Wen Lan Tang",-285.65,1330.62,52,78,316,60,5.7,"Illustrative view of Wen Lan Tang. A grid of pale piers frames the entrance steps."],
    ["huen-wing-ming-building","Huen Wing Ming Building",-252.12,1396.95,52,99,59,56,0,"Illustrative view of Huen Wing Ming Building. Wide eaves shelter a short entrance porch."],
    ["yat-sen-hall","Yat Sen Hall",-341.04,1317.56,36,65,93,60,5.8,"Illustrative view of Yat Sen Hall. Shading bands turn the corner above recessed glazing."],
    ["student-hostel-ii-low-block","Student Hostel II (Low Block)",-351.95,1271.97,60,69,47,60,6.9,"Illustrative view of Student Hostel II (Low Block). Small horizontal windows mark the projecting stair tower."],
    ["ho-tim-hall","Ho Tim Hall",587.83,1843.37,50,32,187,60,19.3,"Illustrative view of Ho Tim Hall. Stacked balconies face the slope."],
    ["lee-quo-wei-hall","Lee Quo Wei Hall",549.27,1875.6,51,45,279,60,12.9,"Illustrative view of Lee Quo Wei Hall. A screen of narrow fins shades one end of the façade."],
    ["jockey-club-postgraduate-hall-1","Jockey Club Postgraduate Hall 1",782.01,1647.69,29,52,95,60,8.5,"Illustrative view of Jockey Club Postgraduate Hall 1. A covered arcade runs below the projecting upper floor."],
    ["international-house-3","International House 3",580.91,1680.41,55,106,140,56,1.8,"Illustrative view of International House 3. Shading bands turn the corner above recessed glazing."],
    ["international-house-4","International House 4",540.32,1706.79,68,108,336,56,2.6,"Illustrative view of International House 4. Shading bands turn the corner above recessed glazing."],
    ["international-house-5","International House 5",521.82,1715.46,68,108,305,56,1.7,"Illustrative view of International House 5. Shading bands turn the corner above recessed glazing."],
    ["vice-chancellor-s-residence","Vice-Chancellor’s Residence",-170.1,2048.16,59,108,42,56,0,"Illustrative view of Vice-Chancellor’s Residence. Wide eaves shelter a short entrance porch."],
    ["academic-building-no-1","Academic Building No.1",292.93,1968.62,58,70,323,60,6.7,"Illustrative view of Academic Building No.1. A grid of pale piers frames the entrance steps."],
    ["academic-building-no-2","Academic Building No.2",943.63,1367.12,68,78,225,60,5.7,"Illustrative view of Academic Building No.2. Small horizontal windows mark the projecting stair tower."],
    ["simon-f-s-li-marine-science-laboratory","Simon F.S. Li Marine Science Laboratory",1025.2,1435.84,50,94,160,56,2.3,"Illustrative view of Simon F.S. Li Marine Science Laboratory. Shading bands turn the corner above recessed glazing."],
    ["shanghai-fraternity-association-research-services-centre","Shanghai Fraternity Association Research Services Centre",822.59,2122.34,29,51,152,56,4.9,"Illustrative view of Shanghai Fraternity Association Research Services Centre. A glazed bay rises from the entrance canopy."],
    ["physical-geography-experimental-station","Physical Geography Experimental Station",792.67,2184.2,68,108,301,56,0,"Illustrative view of Physical Geography Experimental Station. Wide eaves shelter a short entrance porch."],
    ["lady-shaw-building","Lady Shaw Building",248.18,1803.9,33,58,344,56,2.9,"Illustrative view of Lady Shaw Building. A covered arcade runs below the projecting upper floor."],
    ["panacea-lodge","Panacea Lodge",594.1,1647.27,68,108,91,56,1.9,"Illustrative view of Panacea Lodge. Shading bands turn the corner above recessed glazing."],
    ["pommerenke-student-centre","Pommerenke Student Centre",433.45,2013.96,62,58,241,60,8.9,"Illustrative view of Pommerenke Student Centre. A grid of pale piers frames the entrance steps."],
    ["jockey-club-postgraduate-hall-2","Jockey Club Postgraduate Hall 2",182.33,1014.42,47,49,107,60,11.3,"Illustrative view of Jockey Club Postgraduate Hall 2. A glazed bay rises from the entrance canopy."],
    ["postgraduate-hall-no-4","Postgraduate Hall No.4",40.16,1260.64,60,60,269,60,8.5,"Illustrative view of Postgraduate Hall No.4. Small horizontal windows mark the projecting stair tower."],
    ["postgraduate-hall-no-5","Postgraduate Hall No.5",52.79,1206.37,65,60,191,60,8.6,"Illustrative view of Postgraduate Hall No.5. Stacked balconies face the slope."],
    ["postgraduate-hall-no-6","Postgraduate Hall No.6",18.8,1189.21,65,65,222,60,7.7,"Illustrative view of Postgraduate Hall No.6. A screen of narrow fins shades one end of the façade."],
    ["international-house-1","International House 1",-17.31,1328.41,59,58,117,60,8.9,"Illustrative view of International House 1. Shading bands turn the corner above recessed glazing."],
    ["international-house-2","International House 2",-7.44,1279.58,60,52,118,60,10.4,"Illustrative view of International House 2. A grid of pale piers frames the entrance steps."],
    ["university-residence-no-3","University Residence No.3",-149.85,1525.36,53,58,212,60,9.1,"Illustrative view of University Residence No.3. A grid of pale piers frames the entrance steps."],
    ["university-residence-no-10","University Residence No.10",368.87,1143.89,64,57,233,60,9.2,"Illustrative view of University Residence No.10. A covered arcade runs below the projecting upper floor."],
    ["university-residence-no-11","University Residence No.11",389.06,1202.31,64,56,233,60,9.5,"Illustrative view of University Residence No.11. A covered arcade runs below the projecting upper floor."],
    ["university-residence-no-12","University Residence No.12",255.32,1183.07,65,38,155,38,13.3,"Illustrative view of University Residence No.12. Small horizontal windows mark the projecting stair tower."],
    ["university-residence-no-13","University Residence No.13",294.21,1185.96,65,44,313,60,13.2,"Illustrative view of University Residence No.13. Small horizontal windows mark the projecting stair tower."],
    ["university-residence-no-14","University Residence No.14",275.76,1240.41,67,38,74,60,15.9,"Illustrative view of University Residence No.14. A screen of narrow fins shades one end of the façade."],
    ["university-residence-no-15","University Residence No.15",236.17,1292.81,65,57,167,60,9.2,"Illustrative view of University Residence No.15. A grid of pale piers frames the entrance steps."],
    ["university-residence-no-16","University Residence No.16",357.71,1266.83,60,46,161,60,12.3,"Illustrative view of University Residence No.16. A covered arcade runs below the projecting upper floor."],
    ["university-residence-no-17","University Residence No.17",396.37,1298.95,58,39,215,60,15.6,"Illustrative view of University Residence No.17. A covered arcade runs below the projecting upper floor."],
    ["jockey-club-postgraduate-hall-3","Jockey Club Postgraduate Hall 3",142.76,990.48,46,50,315,60,11.1,"Illustrative view of Jockey Club Postgraduate Hall 3. A grid of pale piers frames the entrance steps."],
    ["centralized-general-research-laboratory-complex-block-2","Centralized General Research Laboratory Complex (Block 2)",-13.5,903.0,28,38,208,43,8.3,"Illustrative view of Centralized General Research Laboratory Complex (Block 2). A glazed bay rises from the entrance canopy."],
    ["lo-kwee-seong-integrated-biomedical-sciences-building","Lo Kwee-Seong Integrated Biomedical Sciences Building",-51.04,849.09,33,47,345,41,13.2,"Horizontal sunshades stretch between planted recesses and dark louvres."],
    ["c-w-chu-college-piazza","C.W. Chu College Piazza",198.19,1102.61,35,52,193,52,7.4,"From the piazza, the Dr Ina Chan Ho wing is on the left, Feng Yu Building in the centre and the David & Marina Chu Building on the right."],
    ["wen-lin-tang","Wen Lin Tang",336.18,2426.19,60,89,224,48,0,"Dark projecting bays contrast with the white three-storey hillside hostel."],
    ["chan-kwan-tung-inter-university-hall","Chan Kwan Tung Inter-University Hall",640.81,1692.0,68,82,77,48,3.3,"The main block stands beside Yali Guest House. Window bands are illustrative."],
    ["water-sports-centre","Water Sports Centre",1019.28,1843.14,68,107,340,48,0,"The shoreline site includes several low roofs. Their exact uses and finishes are uncertain."],
    ["mona-shaw-hall","Mona Shaw Hall",-276.63,1284.84,35,74,45,48,8.2,"Five residential floors sit above timber-coloured entrance frames."],
    ["ying-lin","Ying Lin Tang",642.02,2057.71,43,82,25,51,1,"The rose-coloured east wing steps along the hill above a short covered entrance."],
    ["sports-centre","University Sports Centre",681.03,1841.13,45,86,351,66,1,"Look for the bilingual lettering above a sheltered glass entrance beside the squash building."],
    ["hua-lien","Hua Lien Tang",526.88,1995.65,42,76,23,60,0,"A narrow vertical strip divides the rough stonework and square windows."],
    ["staff-quarters-a","Chung Chi College Staff Quarters Block A",296.43,2031.79,62,94,358,60,0,"A perforated stair screen breaks up the upper wall above an openwork ground floor."],
    ["leung-hung-kee","Leung Hung Kee Building",488.29,1584.62,42,84,14,58,4,"Broad steps run up beside the round concrete stair tower of the New Asia student centre."],
    ["esther-lee","Esther Lee Building",409.46,2357.61,33,58,62,54,16,"Pink entrance walls and a curved stair mark the approach near Chung Chi Gate."],
    ["kwok-sports","Kwok’s Building (Kwok Sports Building)",643.98,1842.87,65,98,338,61,0,"Six squash courts occupy a separate three-storey building west of the Sports Centre."],
    ["chiang","Chiang’s Building",633.85,1668.73,68,63,279,55,9,"The narrow end of the postgraduate hall turns from Clinic Road towards Tolo Harbour."],
    ["john-fulton","John Fulton Centre",14.55,1878.64,25,36,3,42,4,"Rows of square windows lead to the low shelter at the end of the poolside building."],
    ["staff-club","Original Chung Chi Staff Club clubhouse",327.33,2129.46,68,94,301,59,0,"The low clubhouse stands north of Orchid Lodge. Look for its narrow projecting porch."],
    ["sui-loong-pao","Sui Loong Pao Building",133.35,1712.68,68,89,343,60,2,"Steps climb to a concrete grid of windows with a rocky slope behind the building."],
    ["pi-chiu","Pi Ch’iu Building",198.67,1713.95,33,49,197,59,3,"Repeated upright frames stretch along the road under one long roof edge."],
    ["yc-liang","Y.C. Liang Hall",210.99,1675.27,65,91,20,59,0,"Pale horizontal bands follow the angled wings above the road."],
    ["xuesi","Xuesi Hall",526.39,1511.71,45,81,323,59,4,"The eastern end of this long hostel looks towards the Pavilion of Harmony."],
    ["hang-seng","Hang Seng Hall",54.07,1370.09,45,76,313,55,6,"A recessed balcony stack marks the junction of the hostel wings below Residence Road."],
    ["tsang-shiu-tim","Tsang Shiu Tim Building",6.86,1630.07,37,53,192,50,3,"A long shaded arcade faces the United College lawn near Wu Chung Library."],
    ["madam-ho","Madam S.H. Ho Hall",696.78,1958.83,45,81,341,55,4,"The glass entrance rises through two levels next to a rounded blue column."],
    ["shaw-lecture","Shaw College Lecture Theatre",-297.63,1424.38,55,86,124,62,2,"A tilted blue frame and entrance lettering mark the theatre beside Shaw College’s plaza."],
    ["ming-hua","Ming Hua Tang",608.38,1970.5,38,69,339,53,3,"Four storeys of peach panels turn at the bend of the hillside hostel."],
    ["health-centre","University Health Centre",584.21,1756.09,37,78,173,53,9,"A low entrance canopy interrupts three storeys of windows along Clinic Road."],
    ["tin-ka-ping","Tin Ka Ping Building",2.5,1739.5,60,38,330,64,16,"Four metal corner frames rise above the wide two-storey base."],
    ["wong-foo-yuan","Wong Foo Yuan Building",313.62,2239.24,50,76,65,34,13,"Wide steps and a pointed window bay line up above the entrance."],
    ["mong-man-wai","Mong Man Wai Building",483.45,1677.55,33,39,75,55,15,"The bilingual entrance identifies the science building, separate from Mong Engineering."],
    ["biotechnology","Hong Kong Institute of Biotechnology",920.58,1404.43,34,59,2,60,7,"A large grid of glass stops above a low adjoining block on the harbour side."],
    ["grace-tien","Grace Tien Hall",630.82,1508.53,52,88,148,55,4,"Look for the smaller rear doorway at the bend in the hostel."],
    ["na-humanities","New Asia Humanities Building",372.55,1498.18,33,51,348,59,4,"Long window strips face the original New Asia court opposite Cheng Ming Building."],
    ["hui-yeung-shing","Hui Yeung Shing Building",337.91,2270.84,51,48,61,52,13,"Count the ten levels rising above the lower campus beside the stepped approach."],
    ["tc-cheng","T C Cheng Building",20.52,1546.59,42,75,12,55,4,"Renewed pale wall panels frame the long teaching wing of United College."],
    ["ya-qun","Ya Qun Lodge",-263.41,1365.17,68,99,44,59,0,"The visiting flats step along the short wings attached to the staff lodge."],
    ["lee-shu-pui","Lee Shu Pui Hall",672.47,2008.96,45,55,25,51,10,"Eight rows of windows rise to an open roof frame between taller white piers."],
    ['ho-sin-hang',"Ho Sin Hang Engineering Building",290,1906,48,46,164,52,29,
      "The green bands wrap around the uphill tower. Its fifth floor opens onto the bridge to the William M.W. Mong Engineering Building."],
    ['mong-engineering',"William M.W. Mong Engineering Building",352,1896,48,47,214,53,26,
      "Look for the turquoise windows between white piers. The same bridge reaches the ninth floor here because this building stands farther downhill."],
    ['chung-chi-tang',"Chung Chi Tang Student Centre",542.5,2053.5,48,67,269,74,8,
      "Look along the ridge of the roof. Repeated concrete A-frames carry the dining hall beside the lake."],
    ['lo-kwee-seong',"Lo Kwee Seong Pavilion",189.3,1805,45,69,344,75,6,
      "From the downhill side of University Avenue, the angular gallery projects above the glass entrance of the Art Museum extension."],
    ['chinese-studies',"Institute of Chinese Studies",139,1771,60,106,3,28,1,
      "The galleries enclose a garden court. Look for the curved opening, stone outcrops and narrow crossing over the pond."],
    ['architecture',"Lee Shau Kee Architecture Building",751.5,2099.7,42,53,311,48,14,
      "A glazed roof lights the central atrium between planted terraces. This is the architecture school in Chung Chi College."],
    ['science-centre',"University Science Centre",353,1743,31,77,106,64,7,
      "R.C. Lee Lecture Hall links the north and south blocks of the Science Centre. Its rounded outline is simplified."],
    ['morningside',"Morningside College residences",603.5,1809.5,33,42,324,60,20,
      "The rectangular high block stands next to the curved Maurice R. Greenberg Building. Follow the line of windows along the hillside."],
    ['harmony',"Pavilion of Harmony",564,1518,65,142,54,80,5,
      "Look across the bamboo-framed reflecting pond towards Tolo Harbour under the transparent roof."],
    ['innoport',"InnoPort",521.5,2446.5,48,69,72,73,8,
      "InnoPort occupies the former Inter-University Hall. Irregular stonework rises beside a stack of balconies."],
    ['wu-yee-sun',"Wu Yee Sun College",-190.5,1445,35,42,169,58,18,
      "The existing east and west wings flank the courtyard. The new hostel project is on the former Residence No. 4 site."],
    ['new-asia-clock',"New Asia College Clock Tower",518,1557,86,195,345,76,1,
      "A circular crown, a square base and two triangular supports express the idea of a round sky and square earth. The taller T-shaped structure is the water tower."],
    ['lee-woo-sing',"Lee Woo Sing College",-17.5,1411.5,31,39,152,53,14,
      "The college buildings frame a green courtyard where students gather for outdoor concerts."],
    ['amphitheatre',"New Asia Amphitheatre",382,1574,52,52,116,58,8,
      "Two curved walls record graduates’ names around the stepped seats. Look beyond the stands for the Gentleman Tower."],
    ['mall','University Mall',191,1738,24,26,348,36,0,
      'Two rows of trees frame the avenue. Look west towards the Gate of Wisdom and the University Library.'],
    ['gate','Gate of Wisdom',91,1740,40,82,268,71,1,
      'Ju Ming’s bronze sculpture stands on the Beacon in front of the University Library. It was unveiled in 1987.'],
    ['library','University Library',44.5,1739.5,32,37,300,54,9,
      'Li Dak Sum Yip Yio Chin Building is the Library Extension. Its position within the shared library outline is approximate.'],
    ['art-museum','Art Museum',173,1772,53,64,180,63,3,
      'Tall north windows light the main gallery above the recessed glass doors. The angular Lo Kwee Seong Pavilion is downhill.'],
    ['shaw-hall','Sir Run Run Shaw Hall',273,1667,40,48,14,71,3,
      'The upper auditorium projects beyond a ribbed concrete wall. Look for the glass foyer beneath the banners.'],
    ['shaw-science','Run Run Shaw Science Building',366,1805,41,44,339,74,19,
      'The south wall curves along the hillside. Its five rows of coloured glass panels draw on the periodic table.'],
    ['united-water-tower','United College Water Tower',77.5,1591.5,62,83,26,80,14,
      'The Lady Tower has curved shoulders where its concrete shaft widens into the tank. Compare it with the straight edges of the New Asia tower.'],
    ['new-asia-water-tower','New Asia College Water Tower',427,1604.5,62,78,295,79,15,
      'The Gentleman Tower has a T-shaped profile. The straight overhangs distinguish it from the curved United College tower.'],
    ['wu-chung',"Wu Chung Library",32,1585,36,68,88,80,4,
      "The upper floors project above a shaded entrance. Look beyond the roof for the United College Water Tower."],
    ['cheng-ming','Cheng Ming Building',361.5,1540,43,57,23,65,2,
      'Steps climb through the stone retaining wall to the galleries. Projecting white bands shade the long rows of windows.'],
    ['chien-mu','Ch’ien Mu Library',417,1522,56,65,20,70,3,
      'Two square openings punctuate the pale upper wall. A narrow strip of glass runs above the shaded library entrance.'],
    ['chapel',"Chung Chi College Chapel",259,2128.5,44,94,196,73,4,
      "Two patterns of concrete breeze blocks filter light along the chapel wall."],
    ['moore',"Elisabeth Luce Moore Library",438.5,2065,39,59,337,68,5,
      "Rubble-stone walls anchor the long library with its deep window screens. Compare the masonry with InnoPort."],
    ['yasumoto','Yasumoto International Academic Park',679.5,2092,38,28,36,68,24,
      'Horizontal sunshades wrap around the curved glass entrance. A white grid frames the teaching rooms above.'],
    ['cheng-yu-tung','Cheng Yu Tung Building',636,2529,40,40,229,69,30,
      'White fins step across the curved glass of CUHK Business School. The taller tower with horizontal bands behind it is the Hyatt.'],
    ['hyatt-sha-tin','Hyatt Regency Hong Kong, Sha Tin',692,2597,28,25,226,68,39,
      'Look for the curved green tower with horizontal rows of windows. The circular driveway faces the harbour and the pool is on the railway side.'],
    ['medical-centre','CUHK Medical Centre',703,2404,26,24,52,68,25,
      'Fine vertical fins shade the blue-green glass of the clinical tower. A planted terrace runs along the lower podium beside University Station.']
  ];
  const places=Object.fromEntries(stops.map(([key,name,east,south,zoom,detailZoom,bearing,tilt,lookHeight,detail])=>
    ['cuhk-'+key,{name,x:50+east/87,y:50+south/58,zoom,detailZoom,bearing,tilt,lookHeight,detail,recreationSite:true}]));
  for(const t of CUHKArchitecture.sites){places[t.id].campusExterior=true;if(t.aim)places[t.id].campusAim=t.aim;}
  const sections=[
    ['Central Campus',['cuhk-mall','cuhk-gate','cuhk-library','cuhk-art-museum','cuhk-shaw-hall','cuhk-shaw-science','cuhk-lo-kwee-seong','cuhk-chinese-studies','cuhk-science-centre','cuhk-ho-sin-hang','cuhk-mong-engineering',"cuhk-chiang","cuhk-john-fulton","cuhk-sui-loong-pao","cuhk-pi-chiu","cuhk-yc-liang","cuhk-health-centre","cuhk-tin-ka-ping","cuhk-mong-man-wai","cuhk-fung-king-hey-building","cuhk-leung-kau-kui-building","cuhk-li-dak-sum-building","cuhk-lee-shau-kee-building","cuhk-university-administration-building","cuhk-cho-yiu-conference-hall","cuhk-benjamin-franklin-centre","cuhk-fok-ying-tung-remote-sensing-science-building","cuhk-charles-kuen-kao-building","cuhk-science-centre-east-block","cuhk-choh-ming-li-basic-medical-sciences-building","cuhk-lady-ho-tung-hall","cuhk-yali-guest-house","cuhk-security-and-transport-building","cuhk-chan-chun-ha-hall","cuhk-vice-chancellor-s-residence","cuhk-academic-building-no-1","cuhk-lady-shaw-building","cuhk-panacea-lodge","cuhk-chan-kwan-tung-inter-university-hall"]],
    ['Hilltop colleges',['cuhk-wu-chung','cuhk-united-water-tower','cuhk-new-asia-water-tower','cuhk-cheng-ming','cuhk-chien-mu','cuhk-new-asia-clock','cuhk-harmony','cuhk-amphitheatre','cuhk-wu-yee-sun','cuhk-lee-woo-sing','cuhk-morningside',"cuhk-leung-hung-kee","cuhk-xuesi","cuhk-hang-seng","cuhk-tsang-shiu-tim","cuhk-shaw-lecture","cuhk-grace-tien","cuhk-na-humanities","cuhk-tc-cheng","cuhk-ya-qun","cuhk-chih-hsing-hall","cuhk-friendship-lodge","cuhk-daisy-li-hall","cuhk-mei-yun-tang","cuhk-cheung-chuk-shan-amenities-building","cuhk-adam-schall-residence","cuhk-bethlehem-hall","cuhk-u-c-staff-residence","cuhk-choi-kai-yau-residence","cuhk-chan-chun-ha-hostel","cuhk-kuo-mou-hall-high-block","cuhk-kuo-mou-hall-low-block","cuhk-wen-lan-tang","cuhk-huen-wing-ming-building","cuhk-yat-sen-hall","cuhk-student-hostel-ii-low-block","cuhk-ho-tim-hall","cuhk-lee-quo-wei-hall","cuhk-jockey-club-postgraduate-hall-1","cuhk-international-house-3","cuhk-international-house-4","cuhk-international-house-5","cuhk-jockey-club-postgraduate-hall-2","cuhk-postgraduate-hall-no-4","cuhk-postgraduate-hall-no-5","cuhk-postgraduate-hall-no-6","cuhk-international-house-1","cuhk-international-house-2","cuhk-university-residence-no-3","cuhk-university-residence-no-10","cuhk-university-residence-no-11","cuhk-university-residence-no-12","cuhk-university-residence-no-13","cuhk-university-residence-no-14","cuhk-university-residence-no-15","cuhk-university-residence-no-16","cuhk-university-residence-no-17","cuhk-jockey-club-postgraduate-hall-3","cuhk-c-w-chu-college-piazza","cuhk-mona-shaw-hall"]],
    ['Chung Chi College',['cuhk-chapel','cuhk-moore','outdoor-pond-of-virtue','cuhk-arched-bridge',
      'cuhk-lions-pavilion','outdoor-lake-ad-excellentiam','cuhk-crooked-bridge','outdoor-lingnan-stadium','cuhk-yasumoto','cuhk-chung-chi-tang','cuhk-architecture','cuhk-innoport',"cuhk-ying-lin","cuhk-sports-centre","cuhk-hua-lien","cuhk-staff-quarters-a","cuhk-esther-lee","cuhk-kwok-sports","cuhk-staff-club","cuhk-madam-ho","cuhk-ming-hua","cuhk-wong-foo-yuan","cuhk-hui-yeung-shing","cuhk-lee-shu-pui","cuhk-chung-chi-college-administration-building","cuhk-li-wai-chun-building","cuhk-chen-kou-bun-building","cuhk-sino-building","cuhk-theology-building","cuhk-president-chi-tung-yung-memorial-building","cuhk-ho-tim-building","cuhk-orchid-lodge","cuhk-fong-yun-wah-hall","cuhk-fong-shu-chuen-building","cuhk-chung-chi-staff-quarters-b","cuhk-chung-chi-staff-quarters-c","cuhk-wen-chih-tang","cuhk-chung-chi-staff-quarters-s","cuhk-pentecostal-mission-hall-high-block-sir-cho-yiu-hall","cuhk-pentecostal-mission-hall-low-block","cuhk-wu-ho-man-yuen-building","cuhk-leung-fung-yee-building","cuhk-kunkle-student-centre","cuhk-pommerenke-student-centre","cuhk-wen-lin-tang"]],
    ['Eastern Campus',['cuhk-cheng-yu-tung','cuhk-hyatt-sha-tin','cuhk-medical-centre',"cuhk-biotechnology","cuhk-academic-building-no-2","cuhk-simon-f-s-li-marine-science-laboratory","cuhk-shanghai-fraternity-association-research-services-centre","cuhk-physical-geography-experimental-station","cuhk-centralized-general-research-laboratory-complex-block-2","cuhk-lo-kwee-seong-integrated-biomedical-sciences-building","cuhk-water-sports-centre"]]
  ];
  function mount(scene,focus,guide=null){
    const polyu=guide!==null,base=polyu?'polyu':'cuhk',abbr=polyu?'PolyU':'CUHK';
    const tourName=abbr+' landmarks',all=guide?guide.places:places,groups=guide?guide.sections:sections;
    const finder=document.getElementById('place-select');
    const campus=finder.querySelector('option[value="'+base+'"]');
    campus.textContent=polyu?'PolyU · Hung Hom campus':'CUHK · Campus overview';
    const group=document.createElement('optgroup');
    group.label=tourName;
    for(const [id,p] of Object.entries(all))group.append(new Option(p.name,id));
    finder.insertBefore(group,campus.parentElement.nextSibling||null);
    const nav=document.createElement('nav');
    nav.id=base+'-tour';nav.hidden=true;nav.setAttribute('aria-label',tourName);
    function button(label,arrow){
      const b=document.createElement('button');
      b.type='button';b.title=label;b.setAttribute('aria-label',label);
      if(arrow)b.dataset.step=arrow;
      else b.textContent=abbr;
      nav.append(b);
      return b;
    }
    const home=button(abbr+' campus overview');
    home.className='cuhk-home';
    const picker=document.createElement('select');
    picker.id=base+'-stop';picker.setAttribute('aria-label',tourName);
    const count=document.createElement('span');
    count.className='cuhk-count';count.setAttribute('aria-hidden','true');
    const selected=document.createElement('span');
    selected.id=base+'-selected-name';selected.setAttribute('aria-hidden','true');selected.translate=false;
    nav.append(picker,selected,count);
    function syncName(){
      const label=picker.selectedOptions[0]?.label||'';
      if(selected.textContent!==label)selected.textContent=label;
    }
    // Translations may update option text after the first selection.
    new MutationObserver(syncName).observe(picker,{childList:true,characterData:true,subtree:true,attributes:true,attributeFilter:['label']});
    const back=button('Previous campus stop','back'),next=button('Next campus stop','next');
    scene.parentElement.querySelector('.map-controls').prepend(nav);
    const ids=[base];
    picker.append(new Option('Campus overview',base));
    const links=groups.map(([title,items])=>{
      const el=document.createElement('optgroup');
      el.label=title;
      for(const key of items){
        const p=all[key]||HarbourOutdoors.places[key];
        if(!p)continue;
        ids.push(key);
        el.append(new Option(p.name,key));
      }
      picker.append(el);
      const tab=button(title);tab.className='cuhk-area';tab.textContent=title;
      tab.onclick=()=>focus(el.firstElementChild.value);
      return [tab,items];
    });
    home.onclick=()=>focus(base);
    picker.onchange=()=>focus(picker.value);
    const step=n=>focus(ids[(picker.selectedIndex+n+ids.length)%ids.length]);
    back.onclick=()=>step(-1);next.onclick=()=>step(1);
    return key=>{
      const i=ids.indexOf(key);
      nav.hidden=i<0;
      if(i<0){delete scene.dataset[base+'Stop'];return}
      scene.dataset[base+'Stop']=key;
      picker.value=key;
      syncName();
      count.textContent=(i+1)+' / '+ids.length;
      home.setAttribute('aria-pressed',String(i===0));
      for(const [tab,items] of links)tab.setAttribute('aria-pressed',String(items.includes(key)));
    };
  }
  // Paired rows either side of the central walk, broken at the crossing paths.
  const trees=[];
  for(const [a,b,n] of [[112,160,6],[181,201,3],[224,239,3],[266,293,4]]){
    for(let k=0;k<n;k++){
      const x=a+(b-a)*k/(n-1);
      for(const side of [-1,1]){
        const i=trees.length;
        trees.push([x,1738.2+(x-106)*.003+side*7.9,3.6+(i*13%9)*.13,7.8+(i*7%9)*.27,
          ['#53794a','#406e50','#6c8a47','#4e7750','#668649'][i*3%5]]);
      }
    }
  }
  function chart(svg){
    const layer=document.createElementNS(svg.namespaceURI,'g');
    layer.id='cuhk-mall-plan';svg.append(layer);
    function shape(type,ink,attrs){
      const node=document.createElementNS(svg.namespaceURI,type);
      node.setAttribute('fill',ink);
      for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v);
      layer.append(node);
    }
    for(const [cx,cy,r,,ink] of [...upperGrove,...CUHKArchitecture.trees]){
      shape('circle','#647857',{cx:cx+.75,cy:cy+1,r:r*.92});
      shape('circle',ink,{cx,cy,r:r*.91});
      shape('circle','#8ea85f',{cx:cx-r*.28,cy:cy-r*.28,r:r*.5});
    }
    CUHKUpper.chart(shape);
    CUHKEast.chart(shape);
    CUHKArchitecture.chart(shape);
    // University pool, east of Fulton. Water and lane spacing are schematic.
    shape('rect','#e2ded1',{x:69,y:1894,width:56,height:24});
    shape('rect','#55b2c4',{x:72,y:1896,width:50,height:20});
    for(let i=1;i<8;i++)shape('rect','#d5f2ed',{x:72,y:1896+2.5*i,width:50,height:.14});
    shape('path','#d7c5a9',{d:'M67 1729H107V1732L304 1733V1744L107 1743V1766H67Z'});
    shape('path','#f4e5c9',{d:'M71 1731H105V1735L304 1736V1742L105 1741V1751H71Z'});
    shape('rect','#c4a076',{x:83,y:1732,width:16,height:16,rx:1});
    shape('path','#604434',{d:'M88 1743L90 1739L92 1736L95 1737L92 1741L90 1744Z'});
    for(let i=0;i<6;i++)shape('rect','#829a99',{x:71+i*6+(i>=3?3:0),y:1756,width:4.5,height:8,rx:.6});
    for(const [cx,cy,r] of trees)shape('circle','#b19e78',{cx:cx+1.2,cy:cy+1.7,r});
    for(const [cx,cy,r,,ink] of trees){
      shape('circle',ink,{cx,cy,r});
      shape('circle','#95a964',{cx:cx-r*.24,cy:cy-r*.24,r:r*.58});
    }
  }
  // Keep the surveyed library roof. Extrusions here are relative to that roof,
  // not the sloped 100 m terrain cells at individual columns.
  function library(box){
    box(66.18,1739.5,-17.6,.55,31.5,17.7,'#ece6d6');
    box(66.56,1739.5,-14.2,.32,25.8,12.2,'#48616a');
    for(let k=0;k<=14;k++)box(66.87,1726.9+k*1.8,-14.3,.64,.24,12.4,'#d9d5c5');
    for(let k=0;k<4;k++)box(66.81,1739.5,-13.9+k*3.75,.7,26.5,.36,'#faf3dc');
    box(66.8,1739.5,-17.5,1,11,8.4,'#31454a');
    for(let i=-2;i<=2;i++)box(67.5,1739.5+i*2.5,-17.7,.55,.26,8.6,'#ddd9ca');
    box(68.3,1739.5,-9.3,4.8,14,.58,'#e5dfc7','#c2b892');
    box(44.5,1739.5,-.05,41,34,.25,'#dbd8c8','#c3bfb1');
    for(const side of [-1,1]){
      box(69.8,1739.5+side*6,-17.7,.52,.5,8.5,'#f1eddb');
      box(44.5,1739.5+side*17.4,-.18,41,.5,.95,'#dad5c7');
    }
    for(let i=0;i<4;i++){
      box(47,1727.5+i*8,.02,24,5,.57,'#a69f8a','#527580');
      box(47,1727.5+i*8,.58,.48,5,.18,'#e5dfd0');
    }
  }
  // The small entrance is a separate 9 m square in the neighbourhood packet.
  function entrance(box){
    box(70.6,1740.5,-.1,10.7,11.1,.52,'#ece6d6','#cbbfa5');
    box(75.1,1740.5,-6,.24,9,5.9,'#36525b');
    for(const side of [-1,1]){
      box(70.6,1740.5+side*4.55,-6,9.1,.28,6,'#e5dfca');
      box(75.6,1740.5+side*4.8,-6,.46,.52,6,'#ece4cd');
    }
    for(let i=-3;i<=3;i++)box(75.34,1740.5+i*1.38,-6,.18,.12,5.9,'#cbb696');
  }
  // Small canopy groups follow the wooded slopes around the two shafts
  // and the science building. Individual trees are illustrative.
  const upperGrove=[
    [66,1581],[71,1577],[77,1581],[83,1576],[88,1583],[91,1591],[94,1596],[83,1601],
    [80,1607],[69,1608],[71,1601],[66,1595],[66,1587],[90,1604],[86,1610],[98,1603],
    [411,1591],[418,1596],[425,1594],[431,1586],[437,1591],[440,1598],[435,1605],
    [443,1609],[438,1614],[429,1616],[421,1613],[415,1607],[411,1602],[419,1585],
    [408,1615],[435,1619],[445,1617],[452,1614],[448,1599],[411,1582],[427,1581],
    [337,1843],[342,1842],[347,1838],[352,1833],[361,1824],[364,1828],[371,1821],[377,1818],
    [383,1822],[393,1816],[397,1821],[403,1816],[413,1814],[422,1817]
  ].map(([x,z],i)=>[x,z,3.7+(i*7%13)*.134,6+(i*11%16)*.38,
    ['#537747','#40674b','#719650','#487450','#637d3d','#506e49','#779045'][i%7]]);
  function hillside(emit){grove(upperGrove,emit,0);grove(CUHKArchitecture.trees,emit,0)}
  function landscape(emit){
    // Follow the local ground surface and clear the mapped footway deck (.078 scene units).
    function slab(x0,z0,x1,z1,h,ink){
      emit([[x0,h,z0],[x0,h,z1],[x1,h,z1],[x1,h,z0]],ink);
    }
    for(let x=106;x<304;x+=6){
      const z=1738.2+(x-106)*.003;
      slab(x,z-6,x+6,z+6,3.75,'#d7bc93');
      slab(x,z-4,x+6,z+4,3.86,'#e9d5af');
    }
    for(let x=67;x<106;x+=3)slab(x,1729,x+3,1766,3.76,'#d2c5af');
    slab(79,1729,105,1752,3.88,'#ecdfc9');
    for(let i=0;i<6;i++){
      const x=71+i*6+(i>=3?3:0);
      slab(x,1756,x+4.5,1764,3.91,'#827f71');
      slab(x+.32,1756.3,x+4.18,1763.7,4.06,'#81a3ab');
      slab(x+.32,1759.8,x+4.18,1760.2,4.2,'#d0d9cf');
    }
    // Short paving joins at the intersections and flanking beds.
    for(const [a,b] of [[108,165],[176,205],[220,243],[262,296]]){
      for(const side of [-1,1]){
        const z=1738.2+(a-106)*.003+side*8;
        slab(a,z-2,b,z+2,3.79,'#b9ac85');
        slab(a+.4,z-1.6,b-.4,z+1.6,3.91,'#7d955c');
      }
    }
    for(let x=110;x<303;x+=12)slab(x,1734.6,x+.32,1742.3,3.99,'#cbb798');
    grove(trees,emit,3.8);
    // The Beacon, with an angular bronze arch. Local u runs along the diagonal
    // of the sculpture. The proportions are illustrative, about 6 m by 3 m.
    for(let i=0;i<3;i++)slab(82+i,1731+i,100-i,1749-i,4.04+i*.18,['#af9f88','#c9b69c','#d3c3a9'][i]);
    const bronze=(u,h,v)=>[91+u*.49+v*.872,4.48+h,1740-u*.872+v*.49];
    for(const part of [
      [[-3,-.6],[-1.47,-.6],[-.76,2.02],[-2.47,2.45]],
      [[-2.47,2.45],[-.76,2.02],[.38,2.18],[.86,2.94],[-1.7,3.25]],
      [[.83,1.86],[1.54,-.65],[2.95,-.65],[2.6,2.34]],
      [[.16,2.16],[.83,1.86],[2.6,2.34],[1.95,3.13],[.65,3.02]]
    ]){
      const front=part.map(([u,h])=>bronze(u,h,.67)),rear=part.map(([u,h])=>bronze(u+.16,h,-.6));
      emit(front,'#584131',91,1740);emit(rear,'#745339',91,1740);
      for(let i=0;i<part.length;i++){
        const j=(i+1)%part.length;
        emit([front[i],rear[i],rear[j],front[j]],'#8b6746',91,1740);
      }
    }
  }
  function grove(list,emit,y){
    for(const [x,z,r,h,ink] of list){
      const ring=(radius,level,turn)=>Array.from({length:7},(_,i)=>{
        const a=turn+2*Math.PI*i/7;
        return [x+Math.cos(a)*radius,level,z+Math.sin(a)*radius];
      });
      for(const sign of [-1,1])emit([[x-.28,0,z-sign*.28],[x+.28,0,z+sign*.28],
        [x+.18,y+h*.73,z+sign*.18],[x-.18,y+h*.73,z-sign*.18]],'#796247',x,z);
      const a=ring(r,y+h*.62,x),b=ring(.69*r,y+h*.93,x+.27);
      for(let i=0;i<7;i++){
        const j=(i+1)%7;
        emit([a[i],a[j],[x,y+h*.34,z]],'#345f46',x,z);
        emit([a[i],b[i],b[j],a[j]],ink,x,z);
        emit([b[i],b[j],[x-.4,y+h*1.08,z]],ink,x,z);
      }
    }
  }
  return {places,sections,mount,chart,library,entrance,landscape,hillside};
})();



// Names and point anchors: PolyU Campus Map mapmarker (not waypoints).
// Roof indices are opt-in; no nearest-roof snapping at shared podiums.
// See docs/polyu-guide.md for the source IDs, joins and scope.
const PolyUGuide=(()=>{
  const stops=[
    ["polyu-innovation-tower","Block V (Jockey Club Innovation Tower)",-2602,14419,null,"Designed by Zaha Hadid, the Innovation Tower houses PolyU’s School of Design. Compare its position with the auditorium to the east."],
    ["polyu-library","Block L (Pao Yue-Kong Library)",-2554,14576,[54,24.8,14.2,10.8],"The library is the campus landmark just east of Stephen Cheong Kam Chuen Memorial Plaza. The dot is the university’s map pin; the outline shows the surveyed roof."],
    ["polyu-li-ka-shing","Block M (Li Ka Shing Tower)",-2561,14532,[13,7.9,-7.1,36.4],"Block M stands north of the library. In the chart, compare their two roof shapes; in 3D, compare the massing of the buildings."],
    ["polyu-jockey-club-auditorium","Jockey Club Auditorium",-2474,14435,[31,2.3,2.6,2.3],"The auditorium lies east of the Innovation Tower. Lam Tai Fai Amphitheatre is a separate place just to its west."],
    ["polyu-lee-shau-kee","Block Y (Lee Shau Kee Building)",-2450,14333,[46,11.7,-18.0,27.8],"Block Y is north of Block W. The university’s pin and the surveyed outline of Lee Shau Kee Building are shown separately."],
    ["polyu-shaw-amenities","Block VA (Shaw Amenities Building)",-2621,14473,[10,15.9,-1.8,4.5],"Block VA and the Shaw Sports Complex carry the same donor name but are separate stops. The sports complex lies to the west."],
    ["polyu-shaw-sports","Block VS (Shaw Sports Complex)",-2670,14479,[27,9.4,23.2,5.8],"The sports complex is Block VS, west of the Shaw Amenities Building (VA). Do not confuse it with the Block X Sports Centre."],
    ["polyu-anita-chan","Core P (Anita Chan Lai Ling Building)",-2470,14536,null,"On the campus map, this stop is east of Li Ka Shing Tower."],
    ["polyu-shirley-chan","Core R (Shirley Chan Building)",-2503,14441,[57,-10.6,48.1,18.7],"On the campus map, this stop is west of Jockey Club Auditorium."],
    ["polyu-communal-building","Core S (Communal Building)",-2526,14433,[37,-0.1,-6.9,8.1],"On the campus map, this stop is west of Jockey Club Auditorium."],
    ["polyu-realink","Core U (Realink Building)",-2416,14369,[49,2.8,-0.9,8.5],"On the campus map, this stop is southeast of Lee Shau Kee Building."],
    ["polyu-ho-iu-kwong","Block W (Ho Iu Kwong Building)",-2471,14371,[47,10.0,-16.5,12.7],"On the campus map, this stop is southwest of Lee Shau Kee Building."],
    ["polyu-block-x-sports","Block X Sports Centre",-2520,14383,null,"On the campus map, this stop is northwest of Jockey Club Auditorium."],
    ["polyu-wing-ag","Wing AG (Chung Sze Yuen Building)",-2702,14609,null,"On the campus map, this stop is northwest of Tang Ping Yuan Square."],
    ["polyu-wing-bc","Wing BC (Seal of Love Foundation Building)",-2676,14652,null,"On the campus map, this stop is southwest of Tang Ping Yuan Square."],
    ["polyu-wing-cd","Wing CD (CMA Building)",-2608,14663,null,"On the campus map, this stop is southeast of Tang Ping Yuan Square."],
    ["polyu-wing-cf","Wing CF (Tang Ping Yuan Building)",-2633,14621,null,"On the campus map, this stop is east of Tang Ping Yuan Square."],
    ["polyu-wing-de","Wing DE (Lui Che Woo Building)",-2570,14636,null,"On the campus map, this stop is south of Stephen Cheong Kam Chuen Memorial Plaza."],
    ["polyu-wing-ef","Wing EF (Chan Sui Wai Building)",-2593,14605,[61,1.5,19.2,11.7],"On the campus map, this stop is southwest of Stephen Cheong Kam Chuen Memorial Plaza."],
    ["polyu-wing-fg","Wing FG (Kinmay W. Tang Building)",-2657,14595,null,"On the campus map, this stop is southwest of Cheung Che Man and Kwok Yuen Ho Bamboo Court."],
    ["polyu-wing-fj","Wing FJ (Chan Tai Ho Building)",-2612,14559,[12,1.5,31.7,11.9],"On the campus map, this stop is east of Cheung Che Man and Kwok Yuen Ho Bamboo Court."],
    ["polyu-wing-gh","Wing GH (GH Podium Annexe)",-2678,14552,[11,-6.3,21.6,2.5],"On the campus map, this stop is northwest of Cheung Che Man and Kwok Yuen Ho Bamboo Court."],
    ["polyu-wing-hj","Wing HJ (Stanley Ho Building)",-2636,14536,[58,6.9,22.2,13.5],"On the campus map, this stop is north of Cheung Che Man and Kwok Yuen Ho Bamboo Court."],
    ["polyu-wing-pq","Wing PQ (Mong Man Wai Building)",-2449,14484,null,"On the campus map, this stop is southeast of Jockey Club Auditorium."],
    ["polyu-wing-qr","Wing QR (Choi Kai Yau Building)",-2487,14457,[56,5.4,17.1,14.8],"On the campus map, this stop is southwest of Jockey Club Auditorium."],
    ["polyu-wing-qt","Wing QT (Chow Yei Ching Building)",-2439,14441,[53,-9.1,14.4,13.5],"On the campus map, this stop is east of Jockey Club Auditorium."],
    ["polyu-wing-st","Wing ST (Ng Wing Hong Building)",-2472,14416,[22,4.3,6.2,13.5],"On the campus map, this stop is north of Jockey Club Auditorium."],
    ["polyu-wing-tu","Wing TU (Yip Kit Chuen Building)",-2429,14401,[28,-5.0,2.2,13.5],"On the campus map, this stop is northeast of Jockey Club Auditorium."],
    ["polyu-chan-sui-kau-square","Chan Sui Kau and Chan Lam Moon Chun Square",-2567,14463,null,"On the campus map, this stop is east of Shaw Amenities Building."],
    ["polyu-bamboo-court","Cheung Che Man and Kwok Yuen Ho Bamboo Court",-2644,14569,null,"Bamboo Court is east of the GH Podium Annexe. This dot identifies the courtyard, not a building or an entrance."],
    ["polyu-ho-iu-kwong-square","Ho Iu Kwong and Kwok Pui Chun Square",-2472,14393,null,"This square and the Ho Iu Kwong Building share a name. The square’s marker lies south of the building’s marker."],
    ["polyu-lam-tai-fai","Lam Tai Fai Amphitheatre",-2493,14442,null,"The university maps the amphitheatre west of the Jockey Club Auditorium. These two performance venues have separate markers."],
    ["polyu-stephen-cheong-plaza","Stephen Cheong Kam Chuen Memorial Plaza",-2577,14575,null,"On the campus map, this stop is west of Pao Yue-Kong Library."],
    ["polyu-suen-chi-sun-square","Suen Chi Sun Memorial Square",-2578,14488,null,"On the campus map, this stop is east of Shaw Amenities Building."],
    ["polyu-tang-ping-yuan-square","Tang Ping Yuan Square",-2663,14626,null,"On the campus map, this stop is south of Cheung Che Man and Kwok Yuen Ho Bamboo Court."]
  ];
  const sections=[
    ["Towers, library & facilities",["polyu-innovation-tower","polyu-library","polyu-li-ka-shing","polyu-jockey-club-auditorium","polyu-lee-shau-kee","polyu-shaw-amenities","polyu-shaw-sports","polyu-anita-chan","polyu-shirley-chan","polyu-communal-building","polyu-realink","polyu-ho-iu-kwong","polyu-block-x-sports"]],
    ["Academic wings",["polyu-wing-ag","polyu-wing-bc","polyu-wing-cd","polyu-wing-cf","polyu-wing-de","polyu-wing-ef","polyu-wing-fg","polyu-wing-fj","polyu-wing-gh","polyu-wing-hj","polyu-wing-pq","polyu-wing-qr","polyu-wing-qt","polyu-wing-st","polyu-wing-tu"]],
    ["Squares & courtyards",["polyu-chan-sui-kau-square","polyu-bamboo-court","polyu-ho-iu-kwong-square","polyu-lam-tai-fai","polyu-stephen-cheong-plaza","polyu-suen-chi-sun-square","polyu-tang-ping-yuan-square"]]
  ];
  const places=Object.fromEntries(stops.map(([id,name,east,south,roof,detail])=>[id,
    {name,x:50+east/87,y:50+south/58,zoom:40,detailZoom:roof?48:34,bearing:18,tilt:52,recreationSite:true,...(roof?{campusAim:roof.slice(1,3),lookHeight:roof[3]}:{}),detail}]));
  function chart(){
    const world=document.getElementById('flight-world'),ns='http://www.w3.org/2000/svg';
    const node=tag=>document.createElementNS(ns,tag);
    const svg=node('svg'),roof=node('path'),dots=node('g'),selected=node('circle');
    // This campus is outside the central SVG. Position a small SVG on the same metre grid.
    const x=-2840,y=14200,w=560,h=600;
    svg.id='polyu-chart';svg.setAttribute('viewBox',[x,y,w,h].join(' '));
    svg.setAttribute('preserveAspectRatio','none');svg.setAttribute('aria-hidden','true');
    Object.assign(svg.style,{left:(50+x/87)+'%',top:(50+y/58)+'%',width:(w/87)+'%',height:(h/58)+'%'});
    world.insertBefore(svg,document.getElementById('road-traffic'));
    svg.append(roof,dots,selected);roof.classList.add('polyu-roof');selected.classList.add('polyu-selected');
    for(const [id,,east,south] of stops){
      const dot=node('circle');dot.setAttribute('cx',east);dot.setAttribute('cy',south);dot.setAttribute('r',2.45);
      dots.append(dot);
    }
    const byId=new Map(stops.map(row=>[row[0],row]));
    return id=>{
      const site=byId.get(id);
      svg.style.display=id==='polyu'||site?'':'none';
      dots.style.display=id==='polyu'?'':'none';
      selected.style.display=site?'':'none';roof.setAttribute('d','');
      if(!site)return;
      const [,,east,south,match]=site;selected.setAttribute('cx',east);selected.setAttribute('cy',south);selected.setAttribute('r',3.3);
      if(match){
        const points=CampusGeometry.polyu.buildings[match[0]];
        if(points)roof.setAttribute('d','M'+points.map(p=>p.join(' ')).join('L')+'Z');
      }
    };
  }
  return {places,sections,chart};
})();

function createCampusGuide(scene,focus){
  const el=id=>document.getElementById(id);
  const chart=el('campus-ground'),overlay=el('campus-labels'),panel=el('campus-guide');
  const labels=Object.entries(HarbourCampuses.places).map(([key,place])=>{
    const data=CampusGeometry[key],button=el('label-'+key);
    const svgNS='http://www.w3.org/2000/svg';
    function path(segments,closed,className){
      const shape=document.createElementNS(svgNS,'path');
      shape.setAttribute('class',className);
      shape.setAttribute('d',segments.map(r=>'M'+r.map(p=>p.join(' ')).join('L')+(closed?'Z':'')).join(' '));
      chart.appendChild(shape);
    }
    // CityU sits outside the Tolo viewBox, so its colour is not painted on this overlay.
    if(button){
      path(data.buildings,true,'footprint-'+key);
      if(data.paths.length)path(data.paths,false,'mall-paths');
      if(data.egg)path([data.egg],true,'auditorium-roof');
    }
    return {key,place,button,leader:el('leader-'+key),dot:el('dot-'+key)};
  });
  const tour=CUHKGuide.mount(scene,focus),polyuTour=CUHKGuide.mount(scene,focus,PolyUGuide),polyuChart=PolyUGuide.chart();
  CUHKGuide.chart(chart);
  const highlight=document.createElementNS(chart.namespaceURI,'path');
  highlight.id='cuhk-selection';chart.append(highlight);
  for(const band of chart.querySelectorAll('[data-cuhk-front]'))chart.append(band);
  const photos={cuhk:el('aerial-cuhk'),science:el('aerial-science')};
  for(const [key,photo] of Object.entries(photos)){
    for(const [name,x,y] of CampusGeometry[key].tags){
      const pin=document.createElement('span');
      pin.className='aerial-tag';pin.dataset.below=String(name==='University Mall'||name==='Golden Egg');
      pin.style.left=x+'%';pin.style.top=y+'%';
      const text=document.createElement('b');text.textContent=name;pin.appendChild(text);photo.appendChild(pin);
    }
  }
  let lastLayout='';
  function select(place){
    const key=place?.campus;
    const id=el('place-select').value;
    tour(id);polyuTour(id);polyuChart(id);
    const stop=CUHKGuide.places[id];
    panel.hidden=!key;overlay.hidden=!!place&&!key;chart.hidden=!!place&&!key&&!stop;
    // Pick the existing surveyed footprint instead of a circular building buffer.
    const ring=stop&&HarbourCampuses.footprint((stop.x-50)*87,(stop.y-50)*58);
    highlight.style.fillOpacity=CUHKArchitecture.place(id)?'.12':CUHKEast.sites.some(t=>t.id===id)?'.23':'';
    highlight.setAttribute('d',ring?'M'+ring.map(p=>p.join(' ')).join('L')+'Z':'');
    scene.dataset.campusLabels=String(!chart.hidden);
    const figure=el('campus-aerials');
    if(figure)figure.hidden=!photos[key];
    for(const label of labels)if(label.button)label.button.setAttribute('aria-pressed',String(label.key===key));
    for(const [id,photo] of Object.entries(photos)){
      photo.hidden=id!==key;
      if(id===key){
        const img=photo.querySelector('img');if(!img.hasAttribute('src'))img.src=img.dataset.src;
      }
    }
    if(key){el('campus-name').textContent=place.name;el('campus-local').textContent=place.local;el('campus-description').textContent=place.detail}
    lastLayout='';
  }
  const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
  function layout(project,routes){
    if(overlay.hidden)return;
    const w=scene.clientWidth,h=scene.clientHeight;if(!w||!h)return;
    const pixels=(x,y)=>{const p=project(x,y);return [p[0]*w/100,p[1]*h/100]};
    const anchors=labels.map(({place})=>pixels(place.x,place.y));
    const obstacles=[...routes.map(k=>pixels(...Harbour.routes[k].point)),pixels(...FlightView.base)];
    const stamp=[w,h,...anchors.flat(),...obstacles.flat()].map(Math.round).join(',');
    if(stamp===lastLayout)return;lastLayout=stamp;
    const occupied=obstacles.map(([x,y],i)=>i===obstacles.length-1?[x-11,y-8,22,18]:[x-35,y+2,70,29]);
    occupied.push([0,0,147,37],[w-50,0,50,37],[0,h-35,69,35]);
    function overlap(x,y,width,height,box){
      return Math.max(0,Math.min(x+width,box[0]+box[2])-Math.max(x,box[0]))*
        Math.max(0,Math.min(y+height,box[1]+box[3])-Math.max(y,box[1]));
    }
    labels.forEach(({key,button,leader,dot},i)=>{
      if(!button)return;
      const [ax,ay]=anchors[i],visible=ax>=0&&ay>=0&&ax<=w&&ay<=h;
      button.hidden=!visible;leader.style.display=dot.style.display=visible?'':'none';
      if(!visible)return;
      const width=button.offsetWidth,height=button.offsetHeight;
      const side=key==='cuhk'?-1:1,above=key==='science'?-1:1;
      let picked;
      for(const up of [above,-above])for(const right of [side,-side])for(const gap of [6,22,40]){
        const x=clamp(ax+(right>0?12:-12-width),3,w-width-3);
        const y=clamp(ay+(up<0?-height-gap:gap),3,h-height-3);
        const lx=clamp(ax,x+5,x+width-5),ly=clamp(ay,y,y+height);
        const penalty=occupied.reduce((s,b)=>s+overlap(x-2,y-2,width+4,height+4,b),0)*100;
        const cost=penalty+Math.hypot(ax-lx,ay-ly)+(right!==side?12:0)+(up!==above?5:0);
        if(!picked||cost<picked.cost)picked={x,y,lx,ly,cost};
      }
      const {x,y,lx,ly}=picked;
      button.style.transform='translate('+x.toFixed(1)+'px,'+y.toFixed(1)+'px)';
      for(const [attr,n] of Object.entries({x1:ax,y1:ay,x2:lx,y2:ly}))leader.setAttribute(attr,n);
      dot.setAttribute('cx',ax);dot.setAttribute('cy',ay);
      occupied.push([x,y,width,height]);
    });
  }
  select(null);
  return {select,layout};
}
