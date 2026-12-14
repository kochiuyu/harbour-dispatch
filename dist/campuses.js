/* Campus positions use the same east/south metre grid as the roads and trains. */
const HarbourCampuses=(()=>{
  const places={
    cuhk:{name:'The Chinese University of Hong Kong',short:'CUHK',bearing:0,tilt:38,detailZoom:4.65,local:'香港中文大學',detail:'University Mall runs east from the University Library on the hillside above University station.'},
    science:{name:'Hong Kong Science Park',short:'Science Park',local:'香港科學園',detail:'The Golden Egg marks the Science Park waterfront at Pak Shek Kok. Your drone uses the nearby harbour pad.'},
    cityu:{name:'City University of Hong Kong',short:'CityU',local:'香港城市大學',zoom:5,detailZoom:4.6,bearing:25,tilt:52,
      detail:'The Kowloon Tong campus of City University of Hong Kong, with Cornwall Street Park beside it. Surveyed building names include Alice Cheng Hall, the Mong Man-wai Building and the Fong Yun-wah Building.'},
    hkbu:{name:'Hong Kong Baptist University',local:'香港浸會大學',zoom:3.4,detailZoom:4,bearing:20,tilt:52,
      detail:'Surveyed roofs, mapped paths and pitches cross the grounds of Hong Kong Baptist University.'},
    polyu:{name:'The Hong Kong Polytechnic University',local:'香港理工大學',zoom:4.6,detailZoom:4.4,bearing:30,tilt:52,
      detail:'Surveyed roofs, mapped paths and pitches cross the grounds of The Hong Kong Polytechnic University.'},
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
  const byKey=new Map(packets.map(([h,r])=>[r[0].join('/')+'/'+r.length,[h,r]]));
  function replaces(base,height){
    const [x,,z]=base[0];
    const pair=byKey.get(Math.round(x/.022)+'/'+Math.round(z/.022)+'/'+base.length);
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
  const models={harmony,inno,sun,clock,sing,amphi,moore,tang,pavilion,courtyard,chapel,wu,architecture,science,morning};
  function draw(t,emit){models[t.model](frame(t,emit))}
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
      patch(t.roof,'#ded5c1',.68);
      switch(t.model){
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
    [423,2085],[447,2080],[470,2074],[505,2464],[501,2444],[530,2420]].map(([x,z],i)=>
      [x,z,2.5+(i*7%9)*.18,5+(i*5%11)*.4,['#53784c','#637f43','#496749','#739356'][i%4]]);
  return {sites,place,replaces,draw,chart,hall,trees};
})();



// CUHK viewpoints use the Explorer's east/south grid. These are views, not walking directions.
const CUHKGuide=(()=>{
  const stops=[
    ['chung-chi-tang',"Chung Chi Tang Student Centre",542.5,2053.5,48,67,269,74,8,
      "Look along the ridge of the roof. Repeated concrete A-frames carry the dining hall beside the lake."],
    ['lo-kwee-seong',"Lo Kwee Seong Pavilion",189.3,1805,45,69,344,75,6,
      "From the downhill side of University Avenue, the angular gallery projects above the glass entrance of the Art Museum extension."],
    ['chinese-studies',"Institute of Chinese Studies",139,1771,60,106,3,28,1,
      "The galleries enclose a garden court. Look for the curved opening, stone outcrops and narrow crossing over the pond."],
    ['architecture',"Lee Shau Kee Architecture Building",751.5,2099.7,42,53,311,48,14,
      "A glazed roof lights the central atrium between planted terraces. This is the architecture school in Chung Chi College."],
    ['science-centre',"University Science Centre",353,1743,31,77,106,64,7,
      "The lecture theatres project from the centre between long rows of recessed windows. The coloured glass of Run Run Shaw Science Building is farther south."],
    ['morningside',"Morningside College residences",603.5,1809.5,33,42,324,60,20,
      "The rectangular high block stands next to the curved Maurice R. Greenberg Building. Follow the line of windows along the hillside."],
    ['harmony',"Pavilion of Harmony",564,1518,65,142,54,80,5,
      "Look across the bamboo-framed reflecting pond towards Tolo Harbour under the transparent roof."],
    ['innoport',"InnoPort",521.5,2446.5,48,69,72,73,8,
      "InnoPort occupies the former Inter-University Hall. Irregular stonework rises beside a stack of balconies."],
    ['wu-yee-sun',"Wu Yee Sun College",-190.5,1445,35,42,169,58,18,
      "The hostel wings face the central courtyard. The sky garden on the fifth floor opens between the balconies."],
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
      'The main entrance faces the piazza at the west end of University Mall. The library also extends beneath the square.'],
    ['art-museum','Art Museum',173,1772,35,42,170,48,6,
      'The Art Museum stands just south of University Mall, beside the Institute of Chinese Studies.'],
    ['shaw-hall','Sir Run Run Shaw Hall',273,1667,32,34,342,47,7,
      'The auditorium stands on Central Avenue, north of University Mall.'],
    ['shaw-science','Run Run Shaw Science Building',366,1805,41,44,339,74,19,
      'The south wall curves along the hillside. Its five rows of coloured glass panels draw on the periodic table.'],
    ['united-water-tower','United College Water Tower',77.5,1591.5,62,83,26,80,14,
      'The Lady Tower has curved shoulders where its concrete shaft widens into the tank. Compare it with the straight edges of the New Asia tower.'],
    ['new-asia-water-tower','New Asia College Water Tower',427,1604.5,62,78,295,79,15,
      'The Gentleman Tower has a T-shaped profile. The straight overhangs distinguish it from the curved United College tower.'],
    ['wu-chung',"Wu Chung Library",32,1585,36,68,88,80,4,
      "The upper floors project above a shaded entrance. Look beyond the roof for the United College Water Tower."],
    ['cheng-ming','Cheng Ming Building',361.5,1540,32,38,340,43,4,
      'This long, narrow building at New Asia College lies west of Ch’ien Mu Library.'],
    ['chien-mu','Ch’ien Mu Library',417,1522,32,38,332,42,6,
      'New Asia College’s library houses collections on Chinese art and literature.'],
    ['chapel',"Chung Chi College Chapel",259,2128.5,44,94,196,73,4,
      "Two patterns of concrete breeze blocks filter light along the chapel wall."],
    ['moore',"Elisabeth Luce Moore Library",438.5,2065,39,59,337,68,5,
      "Rubble-stone walls anchor the long library with its deep window screens. Compare the masonry with InnoPort."],
    ['yasumoto','Yasumoto International Academic Park',679.5,2092,22,22,24,48,25,
      'The tall teaching block stands between the lake and University Station.'],
    ['cheng-yu-tung','Cheng Yu Tung Building',636,2529,40,40,229,69,30,
      'White fins step across the curved glass of CUHK Business School. The taller tower with horizontal bands behind it is the Hyatt.'],
    ['hyatt-sha-tin','Hyatt Regency Hong Kong, Sha Tin',692,2597,28,25,226,68,39,
      'Look for the curved green tower with horizontal rows of windows. The circular driveway faces the harbour and the pool is on the railway side.'],
    ['medical-centre','CUHK Medical Centre',703,2404,26,24,52,68,25,
      'Fine vertical fins shade the blue-green glass of the clinical tower. A planted terrace runs along the lower podium beside University Station.']
  ];
  const places=Object.fromEntries(stops.map(([key,name,east,south,zoom,detailZoom,bearing,tilt,lookHeight,detail])=>
    ['cuhk-'+key,{name,x:50+east/87,y:50+south/58,zoom,detailZoom,bearing,tilt,lookHeight,detail,recreationSite:true}]));
  for(const t of CUHKArchitecture.sites)places[t.id].campusExterior=true;
  const sections=[
    ['Central Campus',['cuhk-mall','cuhk-gate','cuhk-library','cuhk-art-museum','cuhk-shaw-hall','cuhk-shaw-science','cuhk-lo-kwee-seong','cuhk-chinese-studies','cuhk-science-centre']],
    ['Hilltop colleges',['cuhk-wu-chung','cuhk-united-water-tower','cuhk-new-asia-water-tower','cuhk-cheng-ming','cuhk-chien-mu','cuhk-new-asia-clock','cuhk-harmony','cuhk-amphitheatre','cuhk-wu-yee-sun','cuhk-lee-woo-sing','cuhk-morningside']],
    ['Chung Chi College',['cuhk-chapel','cuhk-moore','outdoor-pond-of-virtue','cuhk-arched-bridge',
      'cuhk-lions-pavilion','outdoor-lake-ad-excellentiam','cuhk-crooked-bridge','outdoor-lingnan-stadium','cuhk-yasumoto','cuhk-chung-chi-tang','cuhk-architecture','cuhk-innoport']],
    ['Eastern Campus',['cuhk-cheng-yu-tung','cuhk-hyatt-sha-tin','cuhk-medical-centre']]
  ];
  function mount(scene,focus){
    const finder=document.getElementById('place-select');
    const campus=finder.querySelector('option[value="cuhk"]');
    campus.textContent='CUHK · Campus overview';
    const group=document.createElement('optgroup');
    group.label='CUHK landmarks';
    for(const [id,p] of Object.entries(places))group.append(new Option(p.name,id));
    finder.insertBefore(group,campus.parentElement.nextSibling||null);
    const nav=document.createElement('nav');
    nav.id='cuhk-tour';nav.hidden=true;nav.setAttribute('aria-label','CUHK landmarks');
    function button(label,arrow){
      const b=document.createElement('button');
      b.type='button';b.title=label;b.setAttribute('aria-label',label);
      if(arrow)b.dataset.step=arrow;
      else b.textContent='CUHK';
      nav.append(b);
      return b;
    }
    const home=button('CUHK campus overview');
    home.className='cuhk-home';
    const picker=document.createElement('select');
    picker.id='cuhk-stop';picker.setAttribute('aria-label','CUHK landmarks');
    const count=document.createElement('span');
    count.className='cuhk-count';count.setAttribute('aria-hidden','true');
    const selected=document.createElement('span');
    selected.id='cuhk-selected-name';selected.setAttribute('aria-hidden','true');selected.translate=false;
    nav.append(picker,selected,count);
    function syncName(){
      const label=picker.selectedOptions[0]?.label||'';
      if(selected.textContent!==label)selected.textContent=label;
    }
    // Translations may update option text after the first selection.
    new MutationObserver(syncName).observe(picker,{childList:true,characterData:true,subtree:true,attributes:true,attributeFilter:['label']});
    const back=button('Previous campus stop','back'),next=button('Next campus stop','next');
    scene.parentElement.querySelector('.map-controls').prepend(nav);
    const ids=['cuhk'];
    picker.append(new Option('Campus overview','cuhk'));
    const links=sections.map(([title,items])=>{
      const el=document.createElement('optgroup');
      el.label=title;
      for(const key of items){
        const p=places[key]||HarbourOutdoors.places[key];
        if(!p)continue;
        ids.push(key);
        el.append(new Option(p.name,key));
      }
      picker.append(el);
      const tab=button(title);tab.className='cuhk-area';tab.textContent=title;
      tab.onclick=()=>focus(el.firstElementChild.value);
      return [tab,items];
    });
    home.onclick=()=>focus('cuhk');
    picker.onchange=()=>focus(picker.value);
    const step=n=>focus(ids[(picker.selectedIndex+n+ids.length)%ids.length]);
    back.onclick=()=>step(-1);next.onclick=()=>step(1);
    return key=>{
      const i=ids.indexOf(key);
      nav.hidden=i<0;
      if(i<0){delete scene.dataset.cuhkStop;return}
      scene.dataset.cuhkStop=key;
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
  const tour=CUHKGuide.mount(scene,focus);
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
    tour(id);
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
