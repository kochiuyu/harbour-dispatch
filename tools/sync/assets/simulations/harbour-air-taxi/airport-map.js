/* Regional airport exercise. The horizontal grid matches the harbour map's HK1980
   east/south metres from 114.2045 E, 22.4352 N. Only the lesson loads its region. */
(() => {
  'use strict';
  const airports = {
    HKG: {lon:113.914862, lat:22.311840, x:-29840.390, z:13637.156, name:['Hong Kong International Airport','香港國際機場','香港国际机场'], city:['Hong Kong','香港','香港']},
    SZX: {lon:113.803262, lat:22.639474, x:-41248.776, z:-22668.758, name:["Shenzhen Bao'an International Airport",'深圳寶安國際機場','深圳宝安国际机场'], city:['Shenzhen','深圳','深圳']},
    MFM: {lon:113.592003, lat:22.149599, x:-63176.220, z:31510.008, name:['Macau International Airport','澳門國際機場','澳门国际机场'], city:['Macau','澳門','澳门']}
  };
  const words = {
    expert:['Expert settings','進階設定','高级设置'],
    progress:['Flight progress','飛行進度','飞行进度'],
    aircraft:['Aircraft 1','飛行器 1','飞行器 1'],
    ground:['At {city}','停靠於{city}','停靠于{city}'],
    name:['Simulated vertiports in the Pearl River Estuary','珠江口模擬垂直起降場','珠江口模拟垂直起降场'],
    vertiport:['{city} vertiport (simulated)','{city}垂直起降場（模擬）','{city}垂直起降场（模拟）'],
    chart:['2D map','平面地圖','平面地图'], relief:['3D terrain','立體地形','立体地形'],
    left:['Rotate left','向左旋轉','向左旋转'], right:['Rotate right','向右旋轉','向右旋转'],
    water:['Pearl River Estuary','珠江口','珠江口'],
    route:['Illustrative flights','模擬航線','模拟航线'], occupied:['Passengers aboard','載客','载客'],
    planned:['Planned flight','預定航線','预定航线'],
    empty:['Empty flight','空載航班','空载航班'], exaggeration:['Terrain height ×4','地形高度 ×4','地形高度 ×4'],
    parked:['Aircraft 1 at {at}','1 號機停在 {at}','1 号机停在 {at}'],
    flying:['Aircraft 1 · {from} → {to}','1 號機 · {from} → {to}','1 号机 · {from} → {to}'],
    seats:['{n} aboard','機上 {n} 人','机上 {n} 人'], one:['1 aboard','機上 1 人','机上 1 人'],
    credit:['Map sources','地圖資料來源','地图资料来源'], airports:['Airport coordinates','機場座標','机场坐标'],
    terrain:['Terrain','地形','地形'], cover:['Land cover','地表覆蓋','地表覆盖'],
    waiting:['Loading regional geography…','正在載入區域地圖…','正在加载区域地图…'],
    failed:['Regional map data could not load.','無法載入區域地圖資料。','无法加载区域地图数据。']
  };
  const rad = Math.PI/180, ns = 'http://www.w3.org/2000/svg';
  const defaultView = {mode:'2d', angle:0};
  const known = code => Object.hasOwn(airports,code);
  const minutes = n => Math.max(0,Number.isFinite(n)?n:0);
  const clock = m => String(9+Math.floor(m/60)).padStart(2,'0')+':'+String(Math.floor(m)%60).padStart(2,'0');

  function schedule(legs) {
    if (!Array.isArray(legs)) return [];
    return legs.filter(l => l && known(l.from) && known(l.to) && l.from!==l.to &&
      Number.isFinite(l.departure) && Number.isFinite(l.arrival) && l.arrival>l.departure &&
      Number.isInteger(l.load) && l.load>=0).map(({from,to,departure,arrival,load}) =>
        ({from,to,departure,arrival,load})).sort((a,b)=>a.departure-b.departure);
  }
  function flightAt(time,legs) {
    let at='HKG';
    for (const leg of legs) {
      if (time<leg.departure) break;
      if (time<leg.arrival) return {leg, fraction:(time-leg.departure)/(leg.arrival-leg.departure)};
      at=leg.to;
    }
    return {at};
  }
  function elevation(grid,x,z) {
    if (!grid) return 0;
    const edge=grid.n-1;
    const u=Math.min(edge,Math.max(0,(x-grid.left)*edge/grid.width));
    const v=Math.min(edge,Math.max(0,(z-grid.top)*edge/grid.width));
    const i=Math.min(edge-1,Math.floor(u)),j=Math.min(edge-1,Math.floor(v));
    const k=j*grid.n+i, a=u-i,b=v-j,h=grid.samples;
    return grid.heightStep*(a+b<=1 ? h[k]*(1-a-b)+h[k+1]*a+h[k+grid.n]*b :
      h[k+grid.n+1]*(a+b-1)+h[k+1]*(1-b)+h[k+grid.n]*(1-a));
  }
  const verticalFraction = .19;
  function flightProfile(fraction) {
    const ease = value => {
      const v = Math.max(0, Math.min(1, value));
      return v * v * (3 - 2 * v);
    };
    const edge = Math.min(fraction, 1 - fraction);
    return {
      along: ease((fraction - verticalFraction) / (1 - 2*verticalFraction)),
      turn: ease((fraction - .04) / .15),
      lift: .38 * ease(edge / .10) + .62 * ease((edge - .10) / .16),
      phase: fraction < verticalFraction ? 'liftOff' : fraction > 1-verticalFraction ? 'landing' : 'cruise'
    };
  }
  function pointOnLeg(leg,fraction,grid) {
    const {along:t,lift} = flightProfile(fraction);
    const a=airports[leg.from],b=airports[leg.to], dx=b.x-a.x,dz=b.z-a.z;
    // Opposing tracks bow to opposite sides so the return remains legible.
    const arc=4*t*(1-t), bend=arc*(leg.load===0 ? .09 : .055);
    const x=a.x+dx*t-dz*bend, z=a.z+dz*t+dx*bend;
    return {x,z,h:elevation(grid,x,z)+760*lift};
  }
  // Offsets, width and depth in local airport metres. Presets compose the
  // mapped districts without changing the position of either simulated pad.
  const scenes={
    MFM:[
      [-1270,-150,4980,3760,28,['Airport','全景','全景']],
      [-1815,-879,570,504,0,['Terminal','客運樓','航站楼']],
      [-2890,-1160,2370,1720,336,['Taipa','氹仔','氹仔']],
      [-2820,425,2160,1510,16,['Cotai','路氹','路氹']]
    ],
    SZX:[
      [-86,-190,6990,5560,32,['Airport','全景','全景']],
      [210,703,890,720,0,['Terminal','客運樓','航站楼']],
      [1825,-3680,2120,1580,332,['Bao’an','寶安','宝安']],
      [2230,3355,1660,1250,21,['Flyovers','高架橋','高架桥']]
    ],
    HKG:[
      [400,-70,9550,5750,354,['Airport','全景','全景']],
      [1720,-330,1820,1380,349,['Terminal','客運樓','航站楼']],
      [2550,-460,1560,1160,13,['Access','接駁道路','接驳道路']],
      [1027,1417,1590,1060,4,['Cargo','貨運區','货运区']],
      [2700,2750,2240,1810,19,['Tung Chung','東涌','东涌']]
    ]
  };
  const bounds={MFM:[-4950,-3270,1030,3320],HKG:[-3980,-2530,4850,3830],SZX:[-4460,-5200,5090,4200]};
  // Each pin uses a point on the mapped feature, in local airport metres.
  // Height is a visual anchor. Only the three pad pins represent proposed sites.
  const interests={
    MFM:[
      [-1792,-936,79,'Vertiport','垂直起降場','垂直起降场'],
      [-2696,-984,147,'Taipa Grande','大潭山','大潭山'],
      [-1786,-1096,29,'Airport LRT','輕軌機場站','轻轨机场站'],
      [-1432,-671,47,'Control tower','控制塔','控制塔'],
      [-1866,-1495,28,'Ferry terminal LRT','輕軌氹仔碼頭站','轻轨氹仔码头站'],
      [-2582,-259,40,'MUST Library','澳科大圖書館','澳科大图书馆'],
      [-2359,138,25,'Cotai East LRT','輕軌路氹東站','轻轨路氹东站'],
      [-2222,1012,23,'East Asian Games Dome','澳門東亞運動會體育館','澳门东亚运动会体育馆'],
      [-3524,485,25,'Cotai West LRT','輕軌路氹西站','轻轨路氹西站'],
      [-2165,-529,31,'Cargo terminal','貨運站','货运站'],
      [-2201,-394,26,'MUST LRT','輕軌科大站','轻轨科大站'],
      [-92,-63,17,'Runway','跑道','跑道'],
      [-1876,-821,39,'Terminal','客運大樓','航站楼']
    ],
    SZX:[
      [210,707,59,'Vertiport','垂直起降場','垂直起降场'],
      [-355,-403,31,'Satellite hall','衛星廳','卫星厅'],
      [57,291,109,'Control tower','控制塔','控制塔'],
      [381,1052,33,'Terminal 3','三號航站樓','三号航站楼'],
      [-1099,-1727,17,'Airport North','機場北站','机场北站'],
      [1459,-3722,14,'Fuyong Blvd','福永大道','福永大道'],
      [2115,-3749,14,'Guangshen Hwy','廣深公路','广深公路'],
      [1452,-3134,16,'Cuigang Park','翠崗公園','翠岗公园'],
      [1117,-3314,17,'Huaide Station','懷德站','怀德站'],
      [2173,3600,27,'Shenzhen–Cenxi Expwy','深岑高速','深岑高速'],
      [2360,3284,15,'Baoyuan Rd','寶源路','宝源路'],
      [1645,3106,22,'Linghang Viaduct','領航高架橋','领航高架桥'],
      [1786,2942,21,'Airport South Rd','機場南路','机场南路'],
      [496,1341,17,'Airport Station','機場站','机场站'],
      [629,3988,33,'Ferry terminal','機場碼頭','机场码头']
    ],
    HKG:[
      [2052,-385,102,'Vertiport','垂直起降場','垂直起降场'],
      [1716,-439,94,'Sky Bridge','天際走廊','天际走廊'],
      [2438,-518,60,'Terminal 2','二號客運大樓','二号客运大楼'],
      [1975,-295,53,'Terminal 1','一號客運大樓','一号客运大楼'],
      [296,196,43,'Midfield Concourse','中場客運廊','中场客运廊'],
      [2979,-641,37,'SkyPier','海天中轉大樓','海天中转大楼'],
      [2929,-1047,42,'AsiaWorld-Expo','亞洲國際博覽館','亚洲国际博览馆'],
      [2614,-366,24,'Airport Road','機場路','机场路'],
      [1448,1431,42,'SuperTerminal 1','超級一號貨站','超级一号货站'],
      [867,1419,12,'Cargo apron','貨機坪','货机坪'],
      [710,1584,34,'AAT Terminal 1','亞洲空運中心一號貨站','亚洲空运中心一号货站'],
      [667,139,84,'Control tower','控制塔','控制塔'],
      [1584,-593,40,'Satellite concourse','衛星客運廊','卫星客运廊'],
      [-1593,-1693,17,'North runway','北跑道','北跑道'],
      [2718,2512,20,'Tung Chung Station','東涌站','东涌站'],
      [2431,2398,29,'Cable car terminal','纜車站','缆车站'],
      [2352,3323,125,'Yat Tung Estate','逸東邨','逸东邨'],
      [2627,1954,11,'Development Pier','東涌發展碼頭','东涌发展码头'],
      [2787,2748,74,'Fu Tung Estate','富東邨','富东邨']
    ]
  };
  const priorities={
    MFM:[[0,1,11,7],[0,2,12,3],[1,4,5,10],[6,7,8,5]],
    SZX:[[0,1,4,14],[0,3,2,13],[5,6,7,8],[9,11,10,12]],
    HKG:[[0,4,13,9],[0,1,3,12],[2,7,5,6],[9,8,10],[14,16,15,17,18]]
  };
  function placeNames(layer,cam,id,locale,w,h,metrics){
    const code=cam.district,features=interests[code],order=priorities[code][id];
    const o=airports[code],small=w<470||h<290;
    const size=small?11:12,limit=small?2:w>930&&h>510?5:3;
    const band=small?20:22,space=small?5:10;
    let boxes=[],taken=[];
    metrics.font='650 '+size+'px system-ui,sans-serif';
    for(const j of [...new Set([...order,...features.keys()])]){
      if(taken.length>=limit)break;
      const row=features[j],name=row[3+locale];
      let [x,y]=cam.project(o.x+row[0],o.z+row[1],row[2]);
      x=Math.round(x);y=Math.round(y);
      if(x<9||x>w-11||y<58||y>=h-57||x>w-57&&Math.abs(y-h/2)<94)continue;
      if(boxes.some(([a,b,c,d])=>x>a-space&&x<c+space&&y>b-space&&y<d+space))continue;
      const width=Math.ceil(metrics.measureText(name).width)+17;
      const tall=small?21:29;
      let picked;
      for(const [dx,dy] of [[0,-1],[0,1],[1,-1],[-1,-1],[1,1],[-1,1]]){
        let left=Math.round(x-width/2+dx*(width/2+10)),top=y+(dy<0?-tall-band:tall);
        const right=left+width,bottom=top+band;
        if(left<5||right>w-5||top<60||bottom>h-58)continue;
        if(right>w-57&&bottom>h/2-84&&top<h/2+93)continue;
        const rect=[Math.min(left,x-5),Math.min(top,y-6),Math.max(right,x+5),Math.max(bottom,y+6)];
        if(boxes.some(([a,b,c,d])=>rect[2]+space>a&&rect[0]-space<c&&rect[3]+space>b&&rect[1]-space<d))continue;
        boxes.push(rect);
        picked=[left,top,dy<0?bottom:top];break;
      }
      if(!picked)continue;
      const [l,t,b]=picked;
      taken.push(name);
      const g=svg('g',{'class':'amm-place'},layer);
      const d='M'+x+' '+y+'L'+Math.min(l+width-7,Math.max(x,l+7))+' '+b;
      svg('path',{d,stroke:'#163f48','stroke-width':3},g);
      svg('path',{d,stroke:'#fff9e8','stroke-width':1.4},g);
      svg('circle',{cx:x,cy:y,r:4.5,fill:'#163f48',stroke:'#fff9e8','stroke-width':1.3},g);
      svg('circle',{cx:x,cy:y,r:2.4,fill:j===0?'#ffc560':'#a5efe2'},g);
      svg('rect',{x:l,y:t,rx:6,width,height:band,fill:j===0?'#fff3d7':'#123941','fill-opacity':.94,
        stroke:j===0?'#294c45':'#e3faf3','stroke-width':.8},g);
      svg('text',{x:l+width/2,y:t+band/2+size*.34,'text-anchor':'middle',fill:j===0?'#163f48':'#fff',
        'font-size':size,'font-family':'system-ui,sans-serif','font-weight':650},g,name);
    }
    return taken;
  }
  function inspection(w,h,view,c,s,ct,st){
    const code=view.district,anchor=airports[code];
    const id=view.sight??(view.gates?1:0);
    let [a,b,sx,sz]=scenes[code][id];
    let angle=view.angle;
    if(!id&&w<h*.94){
      // Turn the long runway axis up the phone, keeping manual orbit.
      const [width,depth,yaw]=({HKG:[4260,8530,71],MFM:[3380,5030,341],SZX:[3930,7010,333]})[code];
      angle+=yaw-scenes[code][0][4];c=Math.cos(angle*rad);s=Math.sin(angle*rad);
      [a,b]=({HKG:[100,-565],MFM:[-1490,-158],SZX:[-480,-440]})[code];
      sx=width;sz=depth;
    }else if(id&&w<h*.91){
      sx*=Math.max(.66,.5+.34*w/h);
    }
    const [left,north,right,south]=bounds[code];
    const wide=w>h*1.55;
    const fit=Math.min((w-22)/sx,Math.max(105,h-(wide?60:43))/(sz*ct));
    const scale=Math.max(fit*(view.zoom||1),Math.hypot(w,h/ct)/22400);
    const margin=Math.max(0,13070-Math.hypot(w,h/ct)/(2*scale));
    const cx=anchor.x+Math.max(left,-margin,Math.min(right,margin,a+(view.dx||0)));
    const cz=anchor.z+Math.max(north,-margin,Math.min(south,margin,b+(view.dz||0)));
    const gates=id===1,relief=gates?1:1.26;
    const lift=Math.min(h*.16,scale*(gates?37:id>1?45:15));
    return {district:code,gates,scale,cx,cz,angle,project(x,z,alt=0){
      const dx=x-cx,dz=z-cz;
      return [w/2-6+scale*(c*dx+s*dz),h/2+lift+scale*((-s*dx+c*dz)*ct-alt*relief*st),0];
    }};
  }
  function camera(w,h,view,pair) {
    const oblique=view.mode==='3d', yaw=(oblique?view.angle:0)*rad, tilt=(oblique?49:0)*rad;
    const c=Math.cos(yaw),s=Math.sin(yaw),ct=Math.cos(tilt),st=Math.sin(tilt);
    // An optional pair frames one trip. The default anchor still fits every airport.
    const focused=Array.isArray(pair)&&pair.length===2&&pair.every(known)?pair.map(code=>airports[code]):null;
    const anchor=focused?{x:(focused[0].x+focused[1].x)/2,z:(focused[0].z+focused[1].z)/2}:{x:-46508,z:4421};
    const local=(x,z)=>[c*(x-anchor.x)+s*(z-anchor.z),-s*(x-anchor.x)+c*(z-anchor.z)];
    const points=(focused||Object.values(airports)).map(a=>local(a.x,a.z));
    const halfX=Math.max(...points.map(p=>Math.abs(p[0])))+(focused?14000:8500);
    const halfY=Math.max(...points.map(p=>Math.abs(p[1])*ct))+(focused?11000:6500);
    const scale=Math.min(w/(2*halfX),h/(2*halfY));
    // On a short phone chart the upper-right controls sit over the route unless the pair is shifted left.
    if(oblique&&view.district)return inspection(w,h,view,c,s,ct,st);
    const shiftX=focused&&h<220?-28:0;
    return {scale, project(x,z,alt=0) {
      const [u,v]=local(x,z);
      return [w/2+scale*u+shiftX,h/2+scale*(v*ct-alt*4*st),v*st+alt*4*ct];
    }};
  }

  // Frame the two arcs once, including the oblique altitude and space for
  // the aircraft at both ends. The planner keeps its own static camera.
  function journeyCamera(w,h,view,legs,grid,gutter=0) {
    const base=camera(w,h,view,[legs[0].from,legs[0].to]);
    const samples=legs.map(leg=>Array.from({length:33},(_,i)=>{
      const p=pointOnLeg(leg,i/32,grid);
      return base.project(p.x,p.z,p.h);
    }));
    const points=samples.flat();
    const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
    const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
    const oblique=view.mode==='3d';
    const top=oblique?40:28, bottom=oblique?33:28, side=oblique?39:28;
    const margin=Math.min(gutter,w*.36);
    const zoom=Math.max(.01,Math.min((w-margin-2*side-46)/Math.max(.01,x1-x0),
      (h-top-bottom)/Math.max(.01,y1-y0)));
    // The compass occupies the upper-right corner on the price page.
    const cx=Math.min((w+margin)*.5,w-46-side-(x1-x0)*zoom*.5);
    const fit=([x,y,z])=>[cx+zoom*(x-(x0+x1)*.5),(h+top-bottom+zoom*(2*y-y0-y1))*.5,z];
    const modelScale=oblique?Math.min(1,w/460):0;
    return {scale:base.scale*zoom,project:(x,z,alt)=>fit(base.project(x,z,alt)),
      radius:31*modelScale,offset:20*.42*modelScale*Math.sin(49*rad),
      paths:samples.map(row=>row.map(fit))};
  }

  // Reserve text positions for the entire journey. Labels do not jump to
  // the opposite side of the plane, including while seeking backwards.
  function routeLabels(w,h,cam,controls,reserved=[]) {
    const occupied=[...reserved,{x:w-43,y:5,w:43,h:57}];
    if(controls)occupied.push(controls);
    const clearance=Math.max(25,cam.radius+3);
    const points=cam.paths.flatMap((path,i)=>path.map(([x,y],j)=>
      [x,y-cam.offset,cam.readyToBook?(i?5:j?12:clearance):clearance]));
    return (node,x,y,compact=false,water=false)=>{
      const pill=node.tagName==='BUTTON';
      const box=pill?{width:node.offsetWidth,height:node.offsetHeight}:node.getBBox();
      const a=box.width,b=box.height,gap=clearance+5;
      if(a>w-10||b>h-10)return false;
      const choices=water?[[x-a/2,y-b/2]]:[];
      for (const d of [gap,gap+13]){
        choices.push([x+d,y-b/2],[x-d-a,y-b/2],[x-a/2,y+d],[x-a/2,y-d-b],
          [x+d*.7,y-d*.7-b],[x+d*.7,y+d*.7],[x-d*.7-a,y-d*.7-b],[x-d*.7-a,y+d*.7]);
      }
      // In a short landscape viewport place the three-letter airport code
      // in the nearest free space instead of under the aircraft or compass.
      if(compact){
        const options=[];
        for(let v=Math.max(5,y-90);v<=Math.min(h-b-4,y+90);v+=8)for(let u=Math.max(5,x-90);u<=Math.min(w-a-4,x+90);u+=10){
          const distance=Math.hypot(u+a/2-x,v+b/2-y);
          if(distance<=90)options.push([u,v,distance]);
        }
        choices.push(...options.sort((a,b)=>a[2]-b[2]));
      }
      for (const [u,v] of choices){
        const ox=Math.max(5,Math.min(w-a-5,u)),oy=Math.max(5,Math.min(h-b-5,v));
        if(occupied.some(r=>ox+a+5>r.x && ox<r.x+r.w+5 && oy+b+5>r.y && oy<r.y+r.h+5))continue;
        if(points.some(([px,py,r])=>Math.hypot(Math.max(0,ox-px,px-ox-a),Math.max(0,oy-py,py-oy-b))<r))continue;
        occupied.push({x:ox,y:oy,w:a,h:b});
        if(pill){
          node.style.left=Math.round(ox)+'px';
          node.style.top=Math.round(oy)+'px';
          const ex=Math.max(ox+11,Math.min(ox+a-11,x)),ey=Math.max(oy+9,Math.min(oy+b-9,y));
          const length=Math.max(1,Math.hypot(x-ex,y-ey));
          const line={x1:x+8*(ex-x)/length,y1:y+8*(ey-y)/length,x2:ex,y2:ey};
          const overlay=node.parentElement.querySelector('.amm-layer');
          svg('line',{...line,stroke:'#fffcea','stroke-width':3},overlay);
          svg('line',{...line,stroke:'#12394c','stroke-width':1.5},overlay);
        }else node.setAttribute('transform','translate('+(ox-(water?0:x)-box.x)+' '+(oy-(water?0:y)-box.y)+')');
        return true;
      }
      return false;
    };
  }
  function traceRoute(group,d,pts,leg) {
    // A warm or cool edge marks distance flown. The original dashed
    // empty-flight line and its arrow remain visible above this stroke.
    const trace=svg('path',{d,fill:'none',stroke:leg.load?'#57e6cd':'#ffb54d',
      'stroke-width':8,'stroke-opacity':.9,'stroke-linecap':'round',pathLength:1,
      'stroke-dasharray':'1 2','stroke-dashoffset':1,'pointer-events':'none'},group);
    const lengths=[0];
    for(let i=1;i<pts.length;i++)lengths.push(lengths.at(-1)+Math.hypot(
      pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));
    let last;
    return minute=>{
      const u=Math.min(1,Math.max(0,(minute-leg.departure)/(leg.arrival-leg.departure)));
      const k=u*(pts.length-1),i=Math.min(pts.length-2,Math.floor(k));
      const distance=lengths[i]+(k-i)*(lengths[i+1]-lengths[i]);
      const offset=(1-distance/(lengths.at(-1)||1)).toFixed(4);
      if(offset!==last){trace.setAttribute('stroke-dashoffset',offset);last=offset}
    };
  }
  // The regional WebGL model sits on the canvas under the SVG. Cut a
  // moving window through the route ink so it never runs over the cabin.
  let markerID=0;
  function aircraftWindow(layer,cam,w,h) {
    const id='taxi-flight-'+(++markerID);
    const clip=svg('clipPath',{id},svg('defs',{},layer));
    const r=cam.radius;
    const hole=svg('path',{'clip-rule':'evenodd',
      d:'M-'+w+' -'+h+'h'+2*w+'v'+2*h+'h-'+2*w+'Z M'+r+' 0A'+r+' '+r+' 0 1 1 -'+r+' 0A'+r+' '+r+' 0 1 1 '+r+' 0Z'},clip);
    const routes=svg('g',{'clip-path':'url(#'+id+')'},layer);
    const outline=svg('g',{fill:'none','pointer-events':'none','class':'amm-flight-ring'},layer);
    svg('circle',{r,stroke:'#173b43','stroke-width':3,'stroke-opacity':.82},outline);
    svg('circle',{r,stroke:'#ffefb9','stroke-width':1.4},outline);
    return {routes,move(x,y){
      const t='translate('+x.toFixed(2)+' '+(y-cam.offset).toFixed(2)+')';
      hole.setAttribute('transform',t);
      outline.setAttribute('transform',t);
    }};
  }

  // The estuary name is drawn at a surveyed point. On a phone that point can sit
  // under the aircraft, under the mode buttons, or past the stage edge, so the
  // glyphs are slid until the whole label is inside the stage and clear of both.
  function fitWaterLabel(box, stage, blocker, panel) {
    const margin=8, width=box.width, height=box.height;
    const limit=(value,size,span)=>{
      const max=span-margin-size;
      return max<margin?margin:Math.min(Math.max(value,margin),max);
    };
    const gap=(px,py)=>blocker?(()=>{
      const nx=Math.max(px,Math.min(blocker.x,px+width));
      const ny=Math.max(py,Math.min(blocker.y,py+height));
      return Math.hypot(nx-blocker.x,ny-blocker.y);
    })():Infinity;
    const clearPanel=(px,py)=>!panel||px+width<=panel.x||px>=panel.x+panel.w||py+height<=panel.y||py>=panel.y+panel.h;
    let x=limit(box.x,width,stage.w), y=limit(box.y,height,stage.h);
    if (blocker&&gap(x,y)<blocker.r) {
      const options=[
        [blocker.x-blocker.r-6-width,y],
        [x,blocker.y-blocker.r-6-height],
        [blocker.x+blocker.r+6,y],
        [x,blocker.y+blocker.r+6]
      ];
      let best=null,bestGap=-1,bestShift=Infinity;
      for (const [nx,ny] of options) {
        const tx=limit(nx,width,stage.w), ty=limit(ny,height,stage.h);
        const clearance=gap(tx,ty), shift=(tx-box.x)**2+(ty-box.y)**2;
        if (clearance>bestGap+.01||(Math.abs(clearance-bestGap)<=.01&&shift<bestShift)) {
          bestGap=clearance;bestShift=shift;best=[tx,ty];
        }
      }
      x=best[0];y=best[1];
    }
    if (!clearPanel(x,y)) {
      const options=[
        [panel.x-6-width,y],
        [x,panel.y+panel.h+6],
        [x,panel.y-6-height],
        [panel.x+panel.w+6,y]
      ];
      let best=null,bestShift=Infinity,bestClear=false;
      for (const [nx,ny] of options) {
        const tx=limit(nx,width,stage.w), ty=limit(ny,height,stage.h);
        const clear=clearPanel(tx,ty)&&( !blocker||gap(tx,ty)>=blocker.r);
        const shift=(tx-box.x)**2+(ty-box.y)**2;
        if (clear&&(!bestClear||shift<bestShift)) { bestClear=true;bestShift=shift;best=[tx,ty]; }
      }
      if (best) { x=best[0];y=best[1]; }
    }
    return {x,y};
  }

  // Rasterize the textured elevation triangles only when the camera or size changes.
  // The lesson clock redraws the SVG aircraft and routes independently.
  function drawTerrain(ctx,grid,cam,w,h,ratio) {
    const texture=grid.pixels,side=grid.texture.width,n=grid.n,step=grid.width/(n-1);
    const output=ctx.createImageData(w,h),pixels=new Uint32Array(output.data.buffer);
    const depth=new Float32Array(w*h);depth.fill(-Infinity);
    pixels.fill(grid.background);
    const vertices=[];
    for (let j=0;j<n;j++) for (let i=0;i<n;i++) {
      const [x,y,d]=cam.project(grid.left+i*step,grid.top+j*step,grid.samples[j*n+i]*grid.heightStep);
      vertices.push([x*ratio,y*ratio,d,i/(n-1)*(side-1),j/(n-1)*(side-1)]);
    }
    function triangle(a,b,c) {
      const ux=b[0]-a[0],uy=b[1]-a[1],vx=c[0]-a[0],vy=c[1]-a[1];
      const det=ux*vy-uy*vx;
      if (Math.abs(det)<.001) return;
      const left=Math.max(0,Math.ceil(Math.min(a[0],b[0],c[0])-.5));
      const right=Math.min(w-1,Math.floor(Math.max(a[0],b[0],c[0])-.5));
      const top=Math.max(0,Math.ceil(Math.min(a[1],b[1],c[1])-.5));
      const bottom=Math.min(h-1,Math.floor(Math.max(a[1],b[1],c[1])-.5));
      const ex=vy/det,fx=-uy/det;
      for (let y=top;y<=bottom;y++) {
        const row=y+.5-a[1],col=left+.5-a[0];
        let e=col*ex-row*vx/det,f=col*fx+row*ux/det;
        for (let x=left;x<=right;x++,e+=ex,f+=fx) {
          if (e<-.000001||f<-.000001||e+f>1.000001) continue;
          const k=y*w+x,d=a[2]+e*(b[2]-a[2])+f*(c[2]-a[2]);
          if (d<depth[k]) continue;
          depth[k]=d;
          const tx=Math.round(a[3]+e*(b[3]-a[3])+f*(c[3]-a[3]));
          const ty=Math.round(a[4]+e*(b[4]-a[4])+f*(c[4]-a[4]));
          pixels[k]=texture[ty*side+tx];
        }
      }
    }
    for (let j=0;j<n-1;j++) for (let i=0;i<n-1;i++) {
      const k=j*n+i;
      triangle(vertices[k],vertices[k+1],vertices[k+n]);
      triangle(vertices[k+n+1],vertices[k+n],vertices[k+1]);
    }
    ctx.putImageData(output,0,0);
  }

  const source=typeof document!=='undefined' ? document.currentScript?.src : null;
  let loading;
  function loadRegion() {
    if (loading) return loading;
    loading=(async()=>{
      if (!window.AirportMarketRegion) {
        await new Promise((resolve,reject)=>{
          const s=document.createElement('script');s.src=new URL('airport-region.js',source||document.baseURI);
          s.onload=resolve;s.onerror=reject;document.head.append(s);
        });
      }
      const data=window.AirportMarketRegion,image=new Image();
      await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=reject;image.src=data.image});
      const texture=document.createElement('canvas');texture.width=image.width;texture.height=image.height;
      const ctx=texture.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0);
      const pixels=new Uint32Array(ctx.getImageData(0,0,image.width,image.height).data.buffer);
      const samples=Uint8Array.from(atob(data.heights),c=>c.charCodeAt(0));
      return {...data,texture,pixels,samples,background:new Uint32Array(new Uint8Array([228,236,230,255]).buffer)[0]};
    })().catch(e=>{loading=null;throw e});
    return loading;
  }
  function el(tag,cls,parent) {
    const node=document.createElement(tag);if(cls)node.className=cls;parent.append(node);return node;
  }
  function svg(tag,attrs,parent,content) {
    const node=document.createElementNS(ns,tag);
    for (const [key,value] of Object.entries(attrs)) node.setAttribute(key,String(value));
    if (content!==undefined) node.textContent=content;parent.append(node);return node;
  }
  const mounted=new WeakMap();
  // Horizontal positions in the same projection as the route. Ignore altitude
  // here so a vertical lift never sends the shoreline sliding under the pad.
  function flightPose(cam,point,route,heading) {
    const project = code => cam.project(airports[code].x,airports[code].z);
    const [x0,y0]=project(route.from), [x1,y1]=project(route.to);
    const [x,y]=cam.project(point.x,point.z);
    const k=1/Math.hypot(x1-x0,y1-y0);
    return {bearing:heading*rad,x:(x-x0)*k,y:(y-y0)*k,dx:(x1-x0)*k,dy:(y1-y0)*k};
  }
  function mount(host, {onPose, onDistrict, onChooseCity, onMapFallback, canInspect, phoneCreditsHost, foldPhoneLegend = false} = {}) {
    if (mounted.has(host)) return mounted.get(host);
    const root=el('section','airport-market-map',host);
    const bar=el('div','amm-tools',root),modes=el('div','amm-modes',bar);
    const view={...defaultView};
    const buttons={};
    function button(key,parent,action) {
      const b=el('button','',parent);b.type='button';b.onclick=action;buttons[key]=b;
    }
    button('chart',modes,()=>changeView('2d'));button('relief',modes,()=>changeView('3d'));
    const orbit=el('div','amm-orbit',bar);
    button('left',orbit,()=>smoothOrbit(-30));button('right',orbit,()=>smoothOrbit(30));
    const stage=el('div','amm-stage',root),canvas=el('canvas','',stage);
    canvas.setAttribute('aria-hidden','true');
    const layer=svg('svg',{'class':'amm-layer','aria-hidden':'true'},stage);
    // Keep the buttons in the document when the map repaints. A selector
    // with keyboard focus must survive a new route, language or orientation.
    const cityButtons=new Map();
    if(onChooseCity)for(const code of ['SZX','MFM']) {
      const b=el('button','amm-choose',stage);
      b.hidden=true;b.type='button';b.dataset.mapCity=code;
      el('span','',b);el('b','',b);el('i','',b).setAttribute('aria-hidden','true');
      b.onclick=()=>{if(!b.hidden)onChooseCity(code)};
      cityButtons.set(code,b);
    }
    function positionCities(names,w,h,cam,locale,paths) {
      const points=names.map(({x,y})=>[x,y]);
      const place=routeLabels(w,h,{readyToBook:true,radius:16,offset:0,paths:[points,...paths]},null);
      // Port markers, route and labels move together, even on a tilted map.
      for(const {code,x,y,tag} of names){
        const b=cityButtons.get(code);
        if(!b)continue;
        const destination=airports[code].city[locale], served=visited.includes(code);
        const title=['Select ','選擇','选择'][locale]+destination+(served?[' · served',' · 已飛抵',' · 已飞抵'][locale]:'');
        if(b.getAttribute('aria-label')!==title){
          b.firstElementChild.textContent=destination;
          b.children[1].textContent=code;
          b.lastElementChild.textContent=served?'✓':'›';
          b.setAttribute('aria-label',title);
        }
        b.dataset.compact=String(w<=520);
        b.setAttribute('aria-pressed',String(code===previewRoute));
        b.hidden=false;
        if(!place(b,x,y)&&!place(b,x,y,true)){
          // A compact city name fits even at a large browser text scale.
          b.hidden=true;
          continue;
        }
        tag.setAttribute('visibility','hidden');
      }
      return place;
    }
    const badge=el('span','amm-loading',stage);
    const districtStyle=el('style','',root);
    districtStyle.textContent=`
      @media(max-width:820px){
        .pricing-desk .amm-inspecting>.amm-stage{height:clamp(270px,54svh,470px);flex-shrink:0}
        .pricing-desk .amm-inspecting .amm-tools .amm-orbit{display:flex!important}
        .pricing-desk .amm-inspecting .amm-tools .amm-orbit button{min-width:34px}
      }`;
    const extra=el('style','',root);
    extra.textContent=`
      /* In the phone fare desk the floating mode switch hid the district tabs.
         Let the card grow with its toolbar, chart and expanded settings.
         The flight keeps its separate tracking layout. */
      @media(max-width:700px){
        .pricing-desk .market-map-card:has(.airport-market-map:not(.amm-tracking)){
          flex-basis:auto}
        .pricing-desk .airport-market-map:not(.amm-tracking) .amm-tools{
          position:static;flex:none;border-radius:0;justify-content:center;padding:5px 6px}
        .pricing-desk .airport-market-map:not(.amm-tracking,.amm-inspecting) .amm-stage{
          min-height:clamp(180px,23svh,230px)}
      }
      .amm-inspecting .amm-stage{touch-action:pan-y;cursor:grab;user-select:none}
      .amm-inspecting .amm-stage:active{cursor:grabbing}
      .amm-inspecting .amm-stage:focus-visible{outline:3px solid #e9af54;outline-offset:-3px}
      .amm-inspecting .amm-stage button,.airport-market-map .amm-switch{
        appearance:none;cursor:pointer;touch-action:manipulation;border-radius:8px;
        font:650 13px/1.15 system-ui,sans-serif;border:1px solid #b3e3debb;background:#103b43f5;
        color:#fff;padding:6px 11px;white-space:nowrap;min-height:36px;box-sizing:border-box}
      .airport-market-map .amm-stage button:focus-visible{outline:3px solid #ffc257;outline-offset:1px}
      .airport-market-map .amm-stage button:hover{background:#1e6269}
      .amm-route-row,.amm-presets,.amm-zoom,.amm-rights,.amm-site-label{
        position:absolute;display:flex;gap:5px;z-index:3;align-items:center}
      .amm-route-row{left:9px;bottom:9px}
      .amm-route-row .amm-origin{border-color:#abd6cf;color:#dff9f2}
      .amm-presets,.amm-zoom{background:#102f39f5;box-shadow:0 2px 8px #0c282b4f;
        border:1px solid #edfbf7a6;border-radius:11px;padding:3px;gap:1px}
      .amm-presets{top:9px;left:9px;max-width:calc(100% - 60px)}
      .amm-zoom{flex-direction:column;right:6px;top:50%;transform:translateY(-45%)}
      .amm-inspecting .amm-presets button,.amm-inspecting .amm-zoom button{
        border:0;background:transparent;min-height:32px;padding:7px 11px;border-radius:7px}
      .amm-inspecting .amm-presets button[aria-pressed=true]{background:#fdf4df;color:#143b39}
      .amm-inspecting .amm-zoom button{min-width:33px;font-size:20px;line-height:1;padding:5px}
      .amm-zoom button:disabled{opacity:.45;cursor:default}
      .amm-zoom svg{display:block;margin:auto;pointer-events:none}
      .amm-inspecting .amm-zoom .amm-labels[aria-pressed=true]{background:#235d62;color:#c4ffe8}
      .amm-inspecting .amm-zoom .amm-labels[aria-pressed=false]::after{
        content:'';position:absolute;transform:translate(-12px,-10px) rotate(-45deg);width:24px;border-top:2px solid white}
      .airport-market-map>.amm-route-row{
        position:static;justify-content:center;gap:7px;padding:6px 10px;background:#edf2e8}
      .airport-market-map>.amm-route-row .amm-switch{font-size:13px;min-height:36px;flex:1 1 auto;border-color:#145059}
      .airport-market-map>.amm-route-row .amm-origin{color:#12464c;background:#f5fbf5}
      .airport-market-map>.amm-route-row .amm-switch:hover{background:#1c626a;color:white}
      .airport-market-map>.amm-route-row .amm-switch:focus-visible{outline:3px solid #df9a49;outline-offset:1px}
      .amm-inspecting .amm-stage{container-type:size}
      .amm-stage .amm-preparing:not([hidden]){
        position:absolute;z-index:6;pointer-events:none;left:50%;top:50%;transform:translate(-50%,-50%);
        display:flex;align-items:center;gap:9px;box-shadow:0 3px 20px #0f31343f;border:1px solid #a6d3cc;
        background:#113941f7;color:#fff;font:650 13px/1.3 system-ui,sans-serif;text-align:center;
        white-space:nowrap;border-radius:12px;padding:12px 16px}
      .amm-stage .amm-preparing:not([hidden])::before{content:'';width:13px;height:13px;border:2px solid #80b1ae;
        border-right-color:#fff;border-top-color:#ffcf79;border-radius:50%}
      @media(prefers-reduced-motion:no-preference){
        .amm-stage .amm-preparing:not([hidden])::before{animation:amm-load .9s linear infinite}
      }
      @keyframes amm-load{to{transform:rotate(360deg)}}
      @container (max-height:300px){
        .amm-inspecting .amm-zoom button{min-height:29px;min-width:31px;padding:4px}
        .amm-inspecting .amm-zoom{top:50%;transform:translateY(-50%)}
      }
      @container (max-height:245px){
        .amm-inspecting .amm-zoom{flex-direction:row;top:7px;right:52px;transform:none}
      }
      .amm-rights,.amm-site-label{color:#fff;background:#15383ce6;padding:3px 6px;
        border-radius:5px;font:550 11px/1.25 system-ui,sans-serif}
      .amm-rights{right:7px;bottom:8px;text-decoration:underline;text-underline-offset:2px}
      .amm-site-label{right:7px;bottom:31px;pointer-events:none}
      .amm-room{border:0;padding:0;margin:auto;width:100%;height:100dvh;max-width:100%;
        max-height:100dvh;background:#123f45;overflow:hidden;box-sizing:border-box}
      .amm-room[open]{display:flex;flex-direction:column}
      @media(min-width:540px){.amm-room[open] .amm-tools .market-map-title{display:flex!important}}
      .amm-room::backdrop{background:#0a2629}
      .airport-market-map .amm-room[open] .amm-stage{height:auto!important;min-height:0!important;
        flex:1;touch-action:none}
      .airport-market-map .amm-room .amm-tools{padding:6px 10px;flex:0 0 auto}
      /* The five airport views need their own strip on compact phones.
         Keep the zoom controls below the compass and the credit below them. */
      @container (max-width:590px) and (max-height:245px){
        .amm-inspecting .amm-stage .amm-zoom{right:7px;top:41px;flex-direction:column;transform:none}
        .amm-inspecting .amm-stage .amm-zoom button{min-height:28px}
        .amm-inspecting .amm-stage .amm-rights{bottom:3px}
        .amm-inspecting .amm-stage .amm-site-label{bottom:3px;right:116px}
      }
      @container (max-width:435px){
        .amm-presets{top:6px;left:6px;max-width:calc(100% - 52px)}
        .amm-inspecting .amm-presets button{font-size:11.5px;min-height:34px;padding:5px 7px}
        .amm-inspecting .amm-route-row button{padding:5px 8px;font-size:12px}
        .amm-route-row{left:6px;bottom:6px;gap:4px}
        .amm-rights,.amm-site-label{font-size:10px;right:5px;padding:3px 5px}
      }
      @container (max-width:335px){
        .amm-inspecting .amm-presets button{font-size:11px;padding:5px 4px}
        .amm-inspecting .amm-route-row button{font-size:11px;padding:5px 6px}
        .amm-site-label{bottom:28px}
      }
      @container (max-width:390px){
        .amm-inspecting .amm-presets[data-airport=HKG] button{font-size:11.5px;padding:5px 4px}
      }
      @container (max-width:314px){
        .amm-inspecting .amm-presets[data-airport=HKG] button{font-size:11px;padding:5px 3px}
      }
      @media (max-height:370px){
        .amm-room[open] .amm-tools{padding:2px 6px}
        .amm-room[open] .amm-zoom{top:51%}
      }
    `;
    const room=el('dialog','amm-room',root);
    const bottom=el('div','amm-route-row',stage);
    function control(parent,cls,fn){
      const b=el('button',cls,parent);b.type='button';b.hidden=true;b.onclick=fn;return b;
    }
    let beforeAngle=0,beforeMode,grab=null,drawRequest=0,lastCamera,showPins=true;
    const titles=[
      ['Map views','地圖視角','地图视角'],
      ['Zoom in','放大','放大'],['Zoom out','縮小','缩小'],
      ['Enlarge map','放大全圖','全屏显示地图'],['Close enlarged map','關閉全圖','退出全屏'],
      ['Simulated','模擬','模拟']
    ];
    function stopPan(){
      cancelAnimationFrame(drawRequest);drawRequest=0;
      if(grab&&stage.hasPointerCapture?.(grab.id))stage.releasePointerCapture(grab.id);
      grab=null;
    }
    function resizeMap(open,restore=true){
      if(open===room.open)return;
      stopPan();
      if(open){
        room.append(bar,stage);room.showModal();
      }else{
        room.close();root.prepend(bar,stage);
      }
      mapKey='';
      if(restore){
        expand.focus({preventScroll:true});
        if(!open)requestAnimationFrame(()=>{if(!disposed&&!room.open&&view.district)stage.scrollIntoView({block:'nearest',behavior:'instant'})});
      }
    }
    const preparing=el('span','amm-preparing',stage),ready=new Set();
    preparing.hidden=true;preparing.setAttribute('role','status');
    let buildFrame=0, requestedView=null, reportedDistrict=null;
    function cancelView(){
      if(!buildFrame)return;
      cancelAnimationFrame(buildFrame);buildFrame=0;
      preparing.hidden=true;stage.removeAttribute('aria-busy');
    }
    function leave(){
      requestedView=null;
      cancelView();
      if(!view.district)return;
      cancelAnimationFrame(orbitFrame);stopPan();resizeMap(false,false);
      view.angle=beforeAngle;view.mode=beforeMode;view.district=null;view.gates=false;
      view.dx=view.dz=0;view.zoom=1;view.sight=0;
    }
    function inspect(code,sight=0){
      if(!scenes[code]?.[sight]||detail.hidden||disposed)return;
      cancelView();
      cancelAnimationFrame(orbitFrame);stopPan();
      if(ready.has(code)){showView(code,sight);return}
      // Let the status paint first, including on software WebGL. A route
      // change, a booking or Escape can cancel either pending frame.
      preparing.textContent=['Preparing '+code+' in 3D…','載入 '+code+' 立體地圖…','加载 '+code+' 立体地图…'][index()];
      preparing.hidden=false;stage.setAttribute('aria-busy','true');
      buildFrame=requestAnimationFrame(()=>{
        buildFrame=requestAnimationFrame(()=>{
          cancelView();
          if(disposed||detail.hidden||engine===null)return;
          showView(code,sight);
          if(view.district===code)ready.add(code);
        });
      });
    }
    function showView(code,sight){
      cancelAnimationFrame(orbitFrame);stopPan();
      if(!view.district){beforeAngle=view.angle;beforeMode=view.mode}
      view.district=code;view.mode='3d';view.sight=sight;view.gates=sight===1;
      view.angle=scenes[code][sight][4];view.zoom=1;view.dx=view.dz=0;
      render();
      if(!room.open)stage.scrollIntoView({block:'nearest',behavior:'instant'});
    }
    function routeMap(){
      leave();render();
      if(!detail.hidden){
        detail.focus({preventScroll:true});
        if(root.offsetHeight<innerHeight)root.scrollIntoView({block:'nearest',behavior:'instant'});
        else detail.scrollIntoView({block:'nearest',behavior:'instant'});
      }
    }
    const detail=control(bottom,'amm-switch amm-district',()=>{
      if(view.district){routeMap();return}
      inspect(previewRoute||frameCodes?.find(code=>code!=='HKG'));
    });
    const origin=control(bottom,'amm-switch amm-origin',()=>{
      inspect(view.district==='HKG'?(previewRoute||frameCodes?.find(c=>c!=='HKG')):'HKG');
    });
    const selector=el('div','amm-presets',stage);selector.hidden=true;selector.setAttribute('role','group');
    const presets=['amm-airfield','amm-gates','amm-city','amm-approach','amm-town'].map((cn,i)=>
      control(selector,cn,()=>inspect(view.district,i)));
    const strip=el('div','amm-zoom',stage);strip.hidden=true;
    const plus=control(strip,'amm-in',()=>magnify(1.42));
    const minus=control(strip,'amm-out',()=>magnify(1/1.42));
    const pin=control(strip,'amm-labels',()=>{showPins=!showPins;render()});
    const pinSvg=svg('svg',{width:19,height:19,viewBox:'0 0 20 20','aria-hidden':'true'},pin);
    svg('path',{d:'M16 8Q16 12 10 18Q4 12 4 8a6 6 0 0 1 12 0Z',
      fill:'none',stroke:'currentColor','stroke-width':1.7,'stroke-linejoin':'round'},pinSvg);
    svg('circle',{cx:10,cy:8,r:2,fill:'currentColor'},pinSvg);
    const expand=control(strip,'amm-expand',()=>{resizeMap(!room.open);render()});
    plus.textContent='+';minus.textContent='−';
    const ico=svg('svg',{width:18,height:18,viewBox:'0 0 18 18','aria-hidden':'true'},expand);
    const icon=svg('path',{fill:'none',stroke:'currentColor','stroke-width':1.85,'stroke-linecap':'round'},ico);
    const rights=el('a','amm-rights',stage);rights.hidden=true;
    rights.href='https://www.openstreetmap.org/copyright';rights.target='_blank';rights.rel='noopener noreferrer';
    rights.textContent='© OpenStreetMap';
    const badgeCity=el('span','amm-site-label',stage);badgeCity.hidden=true;
    const visibleName=(b,text)=>{
      if(b.textContent!==text)b.textContent=text;
    };
    const nameControl=(b,t)=>{b.title=t;b.setAttribute('aria-label',t)};
    function syncInspection(cam,locale){
      const code=view.district;
      lastCamera=cam;
      if((bottom.parentNode===stage)!==!!code){
        const current=bottom.contains(document.activeElement)?document.activeElement:null;
        if(code)stage.append(bottom);else status.before(bottom);
        current?.focus({preventScroll:true});
      }
      strip.hidden=selector.hidden=badgeCity.hidden=rights.hidden=!code;
      if(!code){stage.removeAttribute('tabindex');stage.removeAttribute('aria-label');return}
      stage.tabIndex=0;
      selector.setAttribute('aria-label',titles[0][locale]);
      selector.dataset.airport=code;
      const compact=code==='HKG'&&locale===0&&stage.clientWidth<350;
      presets.forEach((b,i)=>{
        b.hidden=!scenes[code][i];
        b.setAttribute('aria-pressed',String(i===view.sight));
        if(b.hidden)return;
        const title=scenes[code][i][5][locale];
        visibleName(b,compact?(['HKIA','T1 / T2','Roads'][i]||title):title);
        nameControl(b,title);
      });
      const name=code+' · '+titles[5][locale];
      visibleName(badgeCity,name);
      const label=airports[code].name[locale]+' · '+presets[view.sight].textContent;
      stage.setAttribute('aria-label',label);room.setAttribute('aria-label',label);
      plus.hidden=minus.hidden=expand.hidden=pin.hidden=false;
      nameControl(pin,['Place names','地點名稱','地点名称'][locale]);
      pin.setAttribute('aria-pressed',String(showPins));
      nameControl(plus,titles[1][locale]);nameControl(minus,titles[2][locale]);
      nameControl(expand,titles[room.open?4:3][locale]);
      plus.disabled=view.zoom>=maximum();minus.disabled=view.zoom<=minimum();
      expand.setAttribute('aria-expanded',String(room.open));
      icon.setAttribute('d',room.open?'M6 2V6H2M12 2V6H16M6 16V12H2M12 16V12H16':'M2 7V2H7M11 2H16V7M2 11V16H7M11 16H16V11');
    }
    const maximum=()=>view.sight===0?8:view.sight===1?2.3:4;
    const minimum=()=>view.sight===0?1:view.sight===1?.52:.76;
    function magnify(k){
      if(!view.district)return;
      view.zoom=Math.min(maximum(),Math.max(minimum(),view.zoom*k));
      render();
    }
    function pan(dx,dy,base){
      const {district:k,sight:id}=view;
      if(!k||!lastCamera)return;
      const [a,b]=scenes[k][id],[l,n,r,s]=bounds[k];
      const yaw=lastCamera.angle*rad,cs=Math.cos(yaw),sn=Math.sin(yaw);
      const u=dx/lastCamera.scale,v=dy/(lastCamera.scale*Math.cos(49*rad));
      view.dx=Math.min(r-a,Math.max(l-a,base.x-u*cs+v*sn));
      view.dz=Math.min(s-b,Math.max(n-b,base.z-u*sn-v*cs));
      if(!drawRequest)drawRequest=requestAnimationFrame(()=>{drawRequest=0;render()});
    }
    stage.addEventListener('pointerdown',e=>{
      if(!view.district||e.button!==0||e.target!==stage||!e.isPrimary)return;
      cancelAnimationFrame(orbitFrame);stage.setPointerCapture(e.pointerId);
      grab={id:e.pointerId,u:e.clientX,v:e.clientY,x:view.dx,z:view.dz};
    });
    stage.addEventListener('pointermove',e=>{
      if(grab?.id===e.pointerId)pan(e.clientX-grab.u,e.clientY-grab.v,grab);
    });
    stage.addEventListener('lostpointercapture',e=>{if(grab?.id===e.pointerId)grab=null});
    stage.addEventListener('wheel',e=>{
      if(!room.open||e.ctrlKey||!e.deltaY)return;
      e.preventDefault();magnify(e.deltaY>0?.87:1.15);
    },{passive:false});
    stage.addEventListener('keydown',e=>{
      if(!view.district||e.target!==stage||e.altKey||e.metaKey||e.ctrlKey)return;
      const delta={ArrowLeft:[48,0],ArrowRight:[-48,0],ArrowUp:[0,48],ArrowDown:[0,-48]}[e.key];
      if(delta)pan(...delta,{x:view.dx,z:view.dz});
      else if(e.key==='+'||e.key==='=')magnify(1.42);
      else if(e.key==='-')magnify(1/1.42);
      else if(e.key==='Home'||e.key==='0')inspect(view.district,view.sight);
      else return;
      e.preventDefault();
    });
    room.addEventListener('cancel',e=>{e.preventDefault();resizeMap(false);render()});
    root.addEventListener('keydown',e=>{
      if(e.key!=='Escape'||(!view.district&&!buildFrame)||e.repeat)return;
      if(buildFrame){e.preventDefault();e.stopPropagation();cancelView();return}
      e.preventDefault();e.stopPropagation();
      if(room.open){resizeMap(false);render()}
      else routeMap();
    });
    const status=el('p','amm-status',root);status.setAttribute('role','status');
    const label=el('span','amm-summary',status);
    const percentage=el('span','amm-percent',status);
    percentage.setAttribute('aria-hidden','true');
    const progress=el('progress','amm-progress',root);
    progress.max=100;
    const description=el('p','amm-sr',root);
    const expert=el('details','amm-expert',root);
    const toggle=el('summary','',expert);
    const toolsBody=el('div','amm-expert-body',expert);
    const technical=el('p','amm-technical',toolsBody);
    const graphics=el('label','amm-graphics',toolsBody);
    const graphicsTitle=el('span','',graphics);
    const legend=el('div','amm-legend',toolsBody),details=el('details','amm-credits',toolsBody);
    const summary=el('summary','',details),references=el('div','',details);
    const phone = phoneCreditsHost && window.matchMedia('(max-width: 700px)');
    function placeCredits() {
      details.open = false;
      if (phone.matches) {
        phoneCreditsHost.append(details);
      } else {
        toolsBody.append(details);
      }
    }
    if (phone) {
      placeCredits();
      phone.addEventListener('change',placeCredits);
    }
    let lang='en',minute=0,legs=[],visited=null,previewRoute=null,frameCodes=null,tracking=false,grid=null,failed=false,disposed=false,lastState='',mapKey='';
    const t=(key,vars={})=>words[key][index()].replace(/\{(\w+)\}/g,(_,k)=>vars[k]);
    const index=()=>lang==='zh-HK'?1:lang==='zh-CN'?2:0;
    function changeView(mode) { cancelView();if (view.mode!==mode||view.district) {leave();view.mode=mode;render()} }
    function rotate(delta) { view.angle=(view.angle+delta+360)%360;render() }
    function link(parent,text,url) {
      const a=el('a','',parent);a.textContent=text;a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;
    }
    function text() {
      toggle.textContent=t('expert');
      progress.setAttribute('aria-label',t('progress'));
      root.lang=lang;root.setAttribute('aria-label',t('name'));
      for (const [key,b] of Object.entries(buttons)) {
        b.textContent=key==='left'?'↶':key==='right'?'↷':t(key);
        b.setAttribute('aria-label',t(key));b.title=t(key);
      }
      summary.textContent=t('credit')+' · © OpenStreetMap contributors · ESA WorldCover / Mapzen / OurAirports';references.replaceChildren();
      const positions=el('p','',references);positions.append(t('airports')+' · ');
      for (const [i,[code,icao]] of [['HKG','VHHH'],['SZX','ZGSZ'],['MFM','VMMC']].entries()) {
        if (i) positions.append(' · ');
        link(positions,code+' · '+airports[code].name[index()],'https://ourairports.com/airports/'+icao+'/');
      }
      const relief=el('p','',references);relief.append(t('terrain')+' · ');
      link(relief,'Lands Department / CSDI','https://portal.csdi.gov.hk/csdi-webpage/dataset/landsd_rcd_1637211194312_35158');
      relief.append(' · ');
      link(relief,'Mapzen / NASA SRTM','https://github.com/tilezen/joerd/blob/master/docs/attribution.md');
      relief.append(' · ');link(relief,'© OpenStreetMap contributors','https://www.openstreetmap.org/copyright');
      const cities=el('p','',references);
      cities.append([
        'Streets, buildings and land use around the airports from OpenStreetMap, 27 Dec 2026. Building heights, façades, vegetation and airport operations are partly estimated or illustrative.',
        '機場附近的街道、建築和土地用途來自 2026 年 12 月 27 日的開放街圖。部分建築高度為估算值，外牆、植被及機場運作為模擬。',
        '机场附近的街道、建筑和土地用途来自 2026 年 12 月 27 日的开放街图。部分建筑高度为估算值，外墙、植被及机场运作为模拟。'
      ][index()]+' ');
      link(cities,'Geofabrik','https://download.geofabrik.de/asia/china/guangdong.html');
      cities.append(' · ');
      link(cities,'ODbL 1.0','https://opendatacommons.org/licenses/odbl/1-0/');
      cities.append(' · ');
      link(cities,['Local district data','本地區域資料','本地区域数据'][index()],new URL('taxi-terrain.js',location.href).href);
      const cover=el('p','',references);
      link(cover,'© ESA WorldCover project 2021','https://doi.org/10.5281/zenodo.7254221');
      cover.append(' · Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium · ');
      link(cover,'CC BY 4.0','https://creativecommons.org/licenses/by/4.0/');
    }
    let revision=-1, paintAircraft, engine, orbitFrame=0;
    const quality=FlightQuality.menu(()=>{mapKey='';render()});
    quality.style.cssText='max-width:26%;font:600 12px system-ui;height:34px;border-radius:5px;color:#163c39;background:#f7efda';
    bar.style.gap='4px';bar.style.flexWrap='wrap';graphics.append(quality);
    // Fall back to the original CPU terrain if WebGL is unavailable or lost.
    let notified=false;
    function notifyFallback(){
      if(!onMapFallback||notified)return;
      notified=true;
      const code=view.district;
      queueMicrotask(()=>{if(!disposed)onMapFallback(code)});
    }
    function useLightMap(){
      notifyFallback();
      engine?.destroy();
      engine=null;
      mapKey='';
      if(!disposed)render();
    }
    function smoothOrbit(delta){
      if(!engine) {rotate(delta);return;}
      cancelAnimationFrame(orbitFrame);
      const start=performance.now(),from=view.angle;
      function step(now){
        if(disposed || view.mode!=='3d') return;
        const t=Math.min(1,Math.max(0,(now-start)/420));
        view.angle=(from+delta*t*t*(3-2*t)+360)%360;
        render();
        if(t<1) orbitFrame=requestAnimationFrame(step);
      }
      orbitFrame=requestAnimationFrame(step);
    }
    function seek(time) {
      minute = minutes(time);if(engine&&view.mode==="3d"&&revision!==FlightQuality.rev){render();return}
      paintAircraft?.();
    }
    function render() {
      if (disposed) return;
      const destination=previewRoute||frameCodes?.find(code=>code!=='HKG');
      if(view.district&&(!destination||(view.district!=='HKG'&&view.district!==destination)||engine===null||tracking))leave();
      if(reportedDistrict!==view.district) {
        reportedDistrict=view.district;
        onDistrict?.(reportedDistrict);
      }
      root.classList.toggle('amm-inspecting',!!view.district);
      root.classList.toggle('amm-tracking',tracking);
      const w=stage.clientWidth,h=stage.clientHeight;
      if (!w||!h) return;
      const is3d=view.mode==='3d';
      buttons.chart.setAttribute('aria-pressed',String(!is3d));buttons.relief.setAttribute('aria-pressed',String(is3d));
      quality.translateLabels(String(lang));graphicsTitle.textContent=quality.getAttribute('aria-label');
      graphics.hidden=!is3d||engine===null;orbit.hidden=!is3d;root.dataset.view=view.mode;
      const barPanel=root.querySelector('.amm-tools');
      const gutter=tracking&&getComputedStyle(barPanel).position==='absolute'?barPanel.offsetWidth+11:0;
      const cam=tracking?journeyCamera(w,h,view,legs,grid,gutter):camera(w,h,view,frameCodes);
      const ratio=Math.min(window.devicePixelRatio||1,1.5,1280/w,is3d?FlightQuality.ratio:1.5);
      const key=[w,h,ratio,FlightQuality.rev,view.mode,view.district,view.sight,view.zoom,view.dx,view.dz,is3d?view.angle:0,gutter,tracking?legs[0].to:frameCodes?frameCodes.join('/'):'all'].join('/');
      if (grid&&key!==mapKey) {
        if(canvas.width!==Math.round(w*ratio)||canvas.height!==Math.round(h*ratio)){
          canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
        }
        const ctx=canvas.getContext('2d');
        if (is3d) {
          try {
            if(engine===undefined) engine=window.AirTaxiTerrain?.create(stage,layer,useLightMap) ?? null;
            graphics.hidden=!engine;engine?.setup(grid,cam,w,h,ratio,cam.angle??view.angle);
          } catch(error) {
            engine?.destroy();engine=null;
            console.warn('Using lightweight terrain',error);
          }
          if(!engine)notifyFallback();
          if(!engine && view.district){leave();mapKey='';return render()}
          if(!engine) drawTerrain(ctx,grid,cam,canvas.width,canvas.height,ratio);
        }
        else {
          engine?.hide();
          const [x,y]=cam.project(grid.left,grid.top),size=grid.width*cam.scale;
          ctx.fillStyle='#e4ece6';ctx.fillRect(0,0,canvas.width,canvas.height);
          ctx.drawImage(grid.texture,x*ratio,y*ratio,size*ratio,size*ratio);
        }
        revision=FlightQuality.rev;mapKey=key;
      }
      badge.hidden=!!grid;badge.textContent=grid?'':t(failed?'failed':'waiting');
      const locale=index();
      layer.setAttribute('viewBox','0 0 '+w+' '+h);layer.replaceChildren();
      syncInspection(cam,locale);
      const picking=visited&&!view.district&&w>=235&&h>=200;
      const receipt=!!(onPose&&legs.length&&frameCodes);
      if(!picking)for(const b of cityButtons.values())b.hidden=true;
      detail.hidden=tracking||!destination||!grid||engine===null||(canInspect&&!canInspect())||!window.TaxiDistricts||!window.THREE||
        matchMedia('(prefers-reduced-motion: reduce)').matches||navigator.connection?.saveData||navigator.deviceMemory<3||
        new URLSearchParams(location.search).get('graphics')==='light';
      if(detail.hidden)cancelView();
      bottom.hidden=origin.hidden=detail.hidden;
      const targetAirport=view.district==='HKG'?destination:'HKG';
      visibleName(origin,targetAirport+' 3D');
      origin.setAttribute('aria-label',['Explore '+targetAirport+' in 3D','探索 '+targetAirport+' 立體機場','探索 '+targetAirport+' 立体机场'][locale]);
      visibleName(detail,!destination?'':view.district?['↩ Route map','↩ 航線圖','↩ 航线图'][locale]:['Explore '+destination+' in 3D','探索 '+destination+' 立體機場','探索 '+destination+' 立体机场'][locale]);
      detail.setAttribute('aria-pressed',String(!!view.district));
      if(view.district){
        // Static inspection needs no trajectory, fare animation or hidden SVG
        // labels. Keep one render per drag frame, even on a long timetable.
        if(showPins){
          const names=placeNames(layer,cam,view.sight,locale,w,h,canvas.getContext('2d'));
          if(names.length)stage.setAttribute('aria-label',stage.getAttribute('aria-label')+' · '+names.join(' · '));
        }
        const compass=svg('g',{transform:'translate('+(w-22)+' 26)'},layer);
        svg('circle',{r:16,'class':'amm-compass'},compass);
        const [x0,y0]=cam.project(cam.cx,cam.cz),[x1,y1]=cam.project(cam.cx,cam.cz-100);
        const bearing=Math.atan2(y1-y0,x1-x0)/rad+90;
        svg('path',{d:'M0 -11 4 6 0 3 -4 6Z',transform:'rotate('+bearing+')','class':'amm-pointer'},compass);
        if(h>260)svg('text',{x:0,y:28,'text-anchor':'middle','class':'amm-metric'},compass,locale?'北':'N');
        if(w>=515){
          const metres=[1000,500,200,100,50,20,10,5,2,1].find(m=>m*cam.scale<=Math.min(w*.18,124));
          const width=metres*cam.scale;
          const ruler=svg('g',{transform:'translate('+Math.round(w/2-width/2)+' '+(h-12)+')'},layer);
          svg('rect',{x:-10,y:-20,width:width+20,height:25,rx:6,fill:'#fff9e6','fill-opacity':.84},ruler);
          svg('path',{d:'M0 -4V0H'+width+'V-4','class':'amm-ruler'},ruler);
          svg('text',{x:width/2,y:-6,'text-anchor':'middle','class':'amm-metric'},ruler,
            metres===1000?(locale?'1 公里':'1 km'):metres+(locale?' 米':' m'));
        }
        paintAircraft=()=>{};
        try{engine?.draw(airports[view.district],0,0,minute,0)}
        catch(error){useLightMap();return}
        return;
      }
      const estuary=cam.project(-50700,10000);
      const water=svg('text',{x:estuary[0],y:estuary[1],'class':'amm-water','text-anchor':'middle'},layer,t('water'));
      // All selected legs are visible, even before departure; repeated tracks share one stroke.
      const routes=new Map(),traces=[],names=[],paths=[];
      const locator=tracking&&is3d&&engine?aircraftWindow(layer,cam,w,h):null;
      const chartInk=locator?.routes||layer;
      if (previewRoute) routes.set('preview',{from:'HKG',to:previewRoute});
      for (const leg of legs) {
        const key=[leg.from,leg.to,leg.load===0].join('/');
        if (!routes.has(key)) routes.set(key,leg);
      }
      for (const leg of routes.values()) {
        const pts=tracking?cam.paths[traces.length]:Array.from({length:33},(_,i)=>{const p=pointOnLeg(leg,i/32,grid);return cam.project(p.x,p.z,p.h)});
        if(picking||receipt)paths.push(pts);
        const d=pts.map(([x,y],i)=>(i?'L':'M')+x.toFixed(2)+' '+y.toFixed(2)).join(' ');
        const style=previewRoute?' amm-planned':leg.load===0?' amm-empty':'';
        const g=svg('g',{'data-from':leg.from,'data-to':leg.to},chartInk);
        if (!previewRoute) g.setAttribute('data-empty',String(leg.load===0));
        if(tracking)traces.push(traceRoute(g,d,pts,leg));
        svg('path',{d,'class':'amm-casing'},g);svg('path',{d,'class':'amm-track'+style},g);
        const [x,y]=pts[19],next=pts[20],angle=Math.atan2(next[1]-y,next[0]-x)/rad;
        svg('path',{d:'M-4 -3 2 0 -4 3',transform:'translate('+x+' '+y+') rotate('+angle+')','class':'amm-arrow'+style},g);
      }
      for (const [code,a] of Object.entries(airports)) {
        if((tracking||receipt)&&code!==legs[0].from&&code!==legs[0].to)continue;
        const [x,y]=cam.project(a.x,a.z,elevation(grid,a.x,a.z));
        const g=svg('g',{transform:'translate('+x+' '+y+')','data-airport':code},chartInk);
        svg('title',{},g,t('vertiport',{city:a.city[locale]}));
        svg('circle',{r:7,'class':'amm-port'},g);
        svg('path',{d:'M-3 -2.5 0 3 3 -2.5',fill:'none',stroke:'#fff4c7','stroke-width':1.6},g);
        const underTools=frameCodes&&y<56;
        const reserve=underTools?172:y<61?46:4;
        const label=code+' · '+a.city[locale],left=x+16+label.length*7.4>w-reserve;
        const tag=svg('text',{x:left?-11:11,y:!tracking&&y>h-24?-8:16,'text-anchor':left?'end':'start','class':'amm-airport-name'},g,label);
        if(tracking||picking||receipt)names.push({tag,x,y,code});
      }
      const waterBox=water.getBBox();
      const tools=barPanel.getBoundingClientRect();
      const stageBox=stage.getBoundingClientRect();
      const panel=tools.bottom>stageBox.top&&tools.top<stageBox.bottom&&tools.left<stageBox.right&&tools.right>stageBox.left
        ?{x:tools.left-stageBox.left,y:tools.top-stageBox.top,w:tools.width,h:tools.height}:null;
      if(tracking||picking||receipt){
        const place=picking?positionCities(names,w,h,cam,locale,paths):
          routeLabels(w,h,receipt?{paths,offset:0,radius:16}:cam,panel,
            receipt?[{x:3,y:h-36,w:18+10000*cam.scale,h:36}]:[]);
        for(const {tag,x,y,code} of names)if(!tag.hasAttribute('visibility')&&!place(tag,x,y)){
          tag.textContent=airports[code].city[locale];
          if(!place(tag,x,y)){
            tag.textContent=code;
            if(!place(tag,x,y,true))tag.setAttribute('visibility','hidden');
          }
        }
        if(!place(water,estuary[0],estuary[1],false,true))water.setAttribute('visibility','hidden');
      }
      const shadow = svg('ellipse',{rx:11,ry:4,fill:'#233e42','pointer-events':'none'},layer);
      const craft = svg('g',{'data-plane':'1'},layer);
      const body = svg('g',{},craft);
      function paintSymbol(route){
        const a=window.AirTaxiFleet.model(route);
        if(craft.getAttribute('data-aircraft')===a.code)return;
        craft.setAttribute('data-aircraft',a.code);
        body.replaceChildren();
        const west=a.duct,axes=west?[-7,7]:[-10,0,10];
        const beams=west?'M-7 -8L-3 0L-7 8M7 -8L3 0L7 8':
          'M-10 -9H10M-10 9H10M-7 -9L-4 0L-7 9M3 -9L6 0L3 9';
        for(const [stroke,width] of [['#fffbe1',4],[a.ink,2.6]]){
          svg('path',{d:beams,fill:'none',stroke,'stroke-width':width},body);
        }
        for (const x of axes) for (const s of [-1,1]){
          const cx=x,cy=s*(west?8:9);
          svg('circle',{cx,cy,r:west?5:3.6,fill:west?a.ink:'#bafaff','fill-opacity':.9,stroke:west?a.ink:'#062446','stroke-width':1.2},body);
          if(west)svg('circle',{cx,cy,r:4.35,fill:'none',stroke:a.trim,'stroke-width':1.44},body);
          svg('circle',{cx,cy,r:1.67,fill:west?a.bright:a.paint},body);
        }
        const d=west?'M10 0Q10 -4.5 4 -4.5H-4L-12 -2V2L-4 4.5H4Q10 4.5 10 0Z':
          'M15 0Q12 -3.6 5 -3.6H-5L-11 -2L-15 -5H-17L-15 0L-17 5H-15L-11 2L-5 3.6H5Q12 3.6 15 0Z';
        svg('path',{d,fill:'none',stroke:'#ffffec','stroke-width':3.3,'stroke-linejoin':'round'},body);
        svg('path',{d,class:'amm-plane',style:'fill:'+a.paint},body);
        svg('path',{d:west?'M2 -3.7Q8 -3.2 8 0Q8 3.2 2 3.7Z':'M3 -2.8Q12 -2 12 0Q12 2 3 2.8Z',fill:a.bright},body);
        svg('path',{d:'M-6 0H0',stroke:a.trim,'stroke-width':2.6},body);
      }
      function trackHeading(leg,fraction) {
        // Keep the nose aligned with the route during the vertical part of a flight.
        const t = Math.max(verticalFraction,Math.min(1-verticalFraction-.005,fraction));
        const a = pointOnLeg(leg,t,grid), b = pointOnLeg(leg,t+.005,grid);
        const start = cam.project(a.x,a.z), end = cam.project(b.x,b.z);
        return Math.atan2(end[1]-start[1],end[0]-start[0])/rad;
      }
      paintAircraft = () => {
        for(const draw of traces)draw(minute);
        const state = flightAt(minute,legs);
        const arrived = legs.findLast(l => l.arrival <= minute);
        const leg = state.leg || arrived || legs[0];
        // The return to HKG keeps the aircraft of the outbound leg.
        const route=window.AirTaxiFleet.routeFor(leg,previewRoute);
        paintSymbol(route);
        const fraction = state.leg ? state.fraction : leg && minute >= leg.arrival ? 1 : 0;
        const airport = airports[state.at || 'HKG'];
        const p = state.leg ? pointOnLeg(leg,fraction,grid) : {...airport,h:elevation(grid,airport.x,airport.z)};
        const pos = cam.project(p.x,p.z,p.h);
        const {lift,turn} = flightProfile(fraction);
        const ground = cam.project(p.x,p.z,elevation(grid,p.x,p.z));
        shadow.setAttribute('cx',ground[0]+lift*4);
        shadow.setAttribute('cy',ground[1]+lift*5);
        shadow.setAttribute('opacity',.3-lift*.15);
        let heading = leg ? trackHeading(leg,fraction) : -45;
        if (state.leg && arrived?.to === leg.from && turn < 1) {
          const approach = trackHeading(arrived,1);
          heading = approach + ((heading-approach+540)%360-180)*turn;
        }
        craft.setAttribute('transform','translate('+pos[0]+' '+pos[1]+')');
        body.setAttribute('transform','rotate('+heading+') scale('+(1+lift*.10)+')');
        if (is3d && engine) {
          try {
            engine.draw(p,heading,lift,minute,elevation(grid,p.x,p.z),route);
            locator?.move(pos[0],pos[1]);
            craft.setAttribute('visibility','hidden');
            shadow.setAttribute('visibility','hidden');
          } catch(error) {
            console.warn('Using lightweight aircraft',error);
            useLightMap();
            return;
          }
        }
        if (onPose && legs.length) onPose(flightPose(cam,p,legs[0],heading));
        if(!(tracking||picking||receipt)){
          const fitted = fitWaterLabel(waterBox,{w,h},{x:pos[0],y:pos[1],r:24},panel);
          water.setAttribute('x',estuary[0]+fitted.x-waterBox.x);
          water.setAttribute('y',estuary[1]+fitted.y-waterBox.y);
        }
        const n=state.leg?.load||0,occupancy=n===1?t('one'):n?t('seats',{n}):t('empty');
        const message=clock(minute)+' HKT · '+(state.leg?t('flying',state.leg)+' · '+occupancy:t('parked',{at:t('vertiport',{city:airports[state.at].city[locale]})}));
        if (technical.textContent!==message) technical.textContent=message;
        const next=state.leg||(!arrived ? legs[0] : null);
        const destination=next?.to||previewRoute;
        const location=destination ? airports[next?.from||state.at].city[locale]+' → '+airports[destination].city[locale] :
          t('ground',{city:airports[state.at].city[locale]});
        const headline=t('aircraft')+' · '+location+(state.leg?' · '+occupancy:'');
        if(label.textContent!==headline) label.textContent=headline;
        // The fare exercise includes boarding, disembarking and the empty return.
        // The timetable planner uses the time span of the scheduled flights.
        const start=(legs[0]?.departure??0)-(onPose ? window.AirportFlightWindow?.boardingMinutes||0 : 0);
        const end=legs.at(-1)?.arrival??0;
        const pct=legs.length?Math.max(0,Math.min(100,Math.floor(100*(minute-start)/(end-start)))):0;
        progress.hidden=percentage.hidden=!legs.length;
        if(progress.value!==pct||!progress.hasAttribute('value')) progress.value=pct;
        if(percentage.textContent!==pct+'%') percentage.textContent=pct+'%';
      };
      paintAircraft();
      const north=cam.project(-46508,3421),centre=cam.project(-46508,4421);
      const bearing=Math.atan2(north[1]-centre[1],north[0]-centre[0])/rad+90;
      const compass=svg('g',{transform:'translate('+(w-22)+' 27)'},layer);
      svg('circle',{r:16,'class':'amm-compass'},compass);
      svg('path',{d:'M0 -11 4 6 0 3 -4 6Z',transform:'rotate('+bearing+')','class':'amm-pointer'},compass);
      svg('text',{x:0,y:28,'text-anchor':'middle','class':'amm-metric'},compass,locale?'北':'N');
      const bar=svg('g',{'class':'amm-scale',transform:'translate(12 '+(h-9)+')'},layer);
      svg('path',{d:'M0 -4V0H'+10000*cam.scale+'V-4','class':'amm-ruler'},bar);
      svg('text',{x:5000*cam.scale,y:-6,'text-anchor':'middle','class':'amm-metric'},bar,locale?'10 公里':'10 km');
      legend.replaceChildren();
      if (previewRoute) el('span','amm-key amm-planned',legend).textContent=t('planned')+' · HKG → '+previewRoute;
      if (legs.length) {
        el('span','',legend).textContent=t('route');
        for (const [key,visible] of [['occupied',legs.some(l=>l.load>0)],['empty',legs.some(l=>l.load===0)]]) {
          if (visible) el('span','amm-key amm-'+key,legend).textContent=t(key);
        }
      }
      if (is3d) el('span','',legend).textContent=t('exaggeration');
      legend.hidden=!legend.children.length;
    }
    function update(input={}) {
      const language=['en','zh-HK','zh-CN'].includes(input.lang)?input.lang:'en';
      const time=minutes(input.minute),next=schedule(input.legs);
      const proposed=!next.length && ['SZX','MFM'].includes(input.previewRoute) ? input.previewRoute : null;
      const ends=new Set();
      if (input.framePair===true) {
        if (proposed) { ends.add('HKG'); ends.add(proposed); }
        for (const leg of next) { ends.add(leg.from); ends.add(leg.to); }
      }
      const framed=input.framePair===true && ends.size===2 ? [...ends] : null;
      const flight=input.inFlight===true&&!!onPose&&next.length===2&&!framed;
      const cities=proposed&&onChooseCity&&Array.isArray(input.served)?input.served:null;
      const signature=JSON.stringify([language,next,proposed,framed,flight,cities]);
      if (lastState===signature) {seek(time);return;}
      const translate=!lastState||lang!==language;
      cancelView();
      if(next.length && !legs.length)leave();
      lang=language;minute=time;legs=next;visited=cities;previewRoute=proposed;frameCodes=framed;tracking=flight;lastState=signature;
      if (translate) text();
      const names=Object.entries(airports).map(([code,a])=>code+' · '+t('vertiport',{city:a.city[index()]}));
      const selected=legs.map(l=>l.from+' → '+l.to+' · '+clock(l.departure)+'–'+clock(l.arrival)+' · '+
        (l.load===0?t('empty'):l.load===1?t('one'):t('seats',{n:l.load})));
      const descriptionText=[...names,...selected].join('. ');
      if (description.textContent!==descriptionText) description.textContent=descriptionText;
      render();
    }
    const observer=typeof ResizeObserver==='function'?new ResizeObserver(render):null;
    if (observer) observer.observe(stage);else window.addEventListener('resize',render);
    function destroy() {
      phone?.removeEventListener('change',placeCredits);
      cancelView();stopPan();resizeMap(false,false);details.remove();
      cancelAnimationFrame(orbitFrame);engine?.destroy();
      disposed=true;observer?.disconnect();window.removeEventListener('resize',render);
      root.remove();mounted.delete(host);
    }
    // Dedicated airport entry from the lesson menu also works on a cold
    // start. Use the existing map and honour its low-graphics fallback.
    function explore(code) {
      if(!scenes[code]||disposed)return;
      requestedView=code;
      const go=()=>{
        if(disposed||requestedView!==code)return;
        requestedView=null;
        render();
        if(!detail.hidden)inspect(code);
      };
      if(grid)go();
      else loadRegion().then(go,()=>{requestedView=null});
    }
    const leaveAirport=()=>{leave();mapKey='';render()};
    const api={update,seek,destroy,explore,leaveAirport};mounted.set(host,api);update({});
    loadRegion().then(result=>{grid=result;render()},()=>{failed=true;notifyFallback();render()});
    return api;
  }
  if (typeof window!=='undefined') window.AirportMarketMap={mount,flightProfile,loadRegion,airports,elevation};
  if (typeof module!=='undefined'&&module.exports) module.exports={mount,flightPose,airports,schedule,flightAt,flightProfile,pointOnLeg,camera,journeyCamera,elevation,drawTerrain,fitWaterLabel};
})();
