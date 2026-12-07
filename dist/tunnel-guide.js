/* Public-facing tunnel shapes and route annotations in the harbour metre grid.
   The route bake, photo references and reconstruction limits are in docs/hong-kong-tunnels.md. */
const HarbourTunnelGuide=(()=>{
  'use strict';
  const data=typeof module==='undefined'?HarbourTunnelData:require('./tunnel-guide-data.js');
  const mtr=typeof module==='undefined'?HarbourMtrData:require('./mtr-data.js');
  const td='https://www.td.gov.hk/en/transport_in_hong_kong/tunnels_and_bridges_n/location_map/index_t.html';
  const railLink='https://www.mtr.com.hk/en/customer/services/system_map.html';
  const roadGroup=['Road tunnels','道路隧道','道路隧道'],railGroup=['Cross-harbour rail crossings','過海鐵路','过海铁路'];
  const overview=['Whole tunnel','隧道全覽','隧道全览'];
  const directions=[['West portal','西面洞口','西面洞口'],['East portal','東面洞口','东面洞口'],
    ['North portal','北面洞口','北面洞口'],['South portal','南面洞口','南面洞口']];
  const railNames={
    'tsuen-wan':['Tsuen Wan Line harbour crossing','荃灣綫過海段','荃湾线过海段'],
    eastern:['Tseung Kwan O Line harbour crossing','將軍澳綫過海段','将军澳线过海段'],
    'airport-railway':['Airport Express and Tung Chung Line harbour crossing','機場快綫及東涌綫過海段','机场快线及东涌线过海段'],
    'east-rail':['East Rail Line harbour crossing','東鐵綫過海段','东铁线过海段']
  };
  const notes={
    road:['Dashes follow the covered road. Choose a portal for a street-side view.','虛線顯示有蓋路段。選擇洞口可從道路方向觀看。','虚线显示有盖路段。选择洞口可从道路方向观看。'],
    'cross-harbour':['The twin road tubes connect Hung Hom and Causeway Bay.','兩條行車管道連接紅磡與銅鑼灣。','两条行车管道连接红磡与铜锣湾。'],
    'eastern-harbour':['The road crosses from Cha Kwo Ling to Quarry Bay beside the Tseung Kwan O Line.','隧道連接茶果嶺與鰂魚涌，旁邊是將軍澳綫的過海鐵路。','隧道连接茶果岭与鲗鱼涌，旁边是将军澳线的过海铁路。'],
    'shing-mun':['An open valley crossing separates the Smugglers’ Ridge and Needle Hill tunnel sections.','隧道在孖指徑與針山之間穿過露天山谷。','隧道在孖指径与针山之间穿过露天山谷。'],
    'central-kowloon-kowloon-bay':['This section opened on 6 December 2026. It joins the Yau Ma Tei section to the Tseung Kwan O–Lam Tin Tunnel.','九龍灣段於2026年12月6日通車，連接油麻地段與將軍澳－藍田隧道。','九龙湾段于2026年12月6日通车，连接油麻地段与将军澳－蓝田隧道。'],
    'central-wan-chai':['The road follows the northern shore of Hong Kong Island between Central and North Point, with slip roads in between.','繞道沿香港島北岸連接中環與北角，沿途設有支路。','绕道沿香港岛北岸连接中环与北角，沿途设有支路。'],
    'airport':['A one-way bore connects the Hong Kong Port and Chek Lap Kok.','單向隧道連接香港口岸與赤鱲角。','单向隧道连接香港口岸与赤鱲角。'],
    'tuen-mun-chek-lap-kok':['Two road tubes pass under the sea between Pillar Point and the Hong Kong Port.','兩條行車管道從海底連接望后石與香港口岸。','两条行车管道从海底连接望后石与香港口岸。'],
    'discovery-bay':['A single two-way bore serves Discovery Bay. Access is restricted.','愉景灣由一條單管雙程隧道連接，車輛通行受限制。','愉景湾由一条单管双程隧道连接，车辆通行受限制。']
  };
  const endNames={
    'cross-harbour':[['Hung Hom portal','紅磡洞口','红磡洞口'],['Causeway Bay portal','銅鑼灣洞口','铜锣湾洞口']],
    'eastern-harbour':[['Quarry Bay portal','鰂魚涌洞口','鲗鱼涌洞口'],['Cha Kwo Ling portal','茶果嶺洞口','茶果岭洞口']],
    'shing-mun':[['Tsuen Wan portal','荃灣洞口','荃湾洞口'],['Valley, west side','山谷西側','山谷西侧'],['Valley, east side','山谷東側','山谷东侧'],['Sha Tin portal','沙田洞口','沙田洞口']]
  };
  const messages=[roadGroup,railGroup,overview,...directions,...Object.values(railNames),...Object.values(notes),
    ['Tunnel routes follow mapped roads and passenger tracks. Portal shapes, finishes and approach slopes are approximate.','隧道路線依據已繪製的道路和載客路軌。洞口外形、飾面與引道坡度均為示意。','隧道路线依据已绘制的道路和载客轨道。洞口外形、饰面与引道坡度均为示意。'],
    ['Tunnel view','隧道視角','隧道视角'],['Official map','官方地圖','官方地图']];
  const places={},guides={},scenery={};
  const mean=pts=>[0,1].map(i=>pts.reduce((sum,p)=>sum+p[i],0)/pts.length);
  const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  const unit=(a,b)=>{const d=dist(a,b);return [(b[0]-a[0])/d,(b[1]-a[1])/d]};
  function bounds(points){
    const xs=points.map(p=>p[0]),zs=points.map(p=>p[1]);
    return [Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)];
  }
  function place(names,point,guide,props){
    return {name:names[0],x:50+point[0]/87,y:50+point[1]/58,tunnelGuide:guide,recreationSite:true,...props};
  }
  function register(id,names,paths,detail,rail=false){
    const [l,t,r,b]=bounds(paths.flat()),pt=[(l+r)/2,(t+b)/2],span=Math.max(r-l,b-t,300);
    // Terrain uses the height of the scene; keep the long axis across the frame.
    const axis=paths.flat().reduce((a,p)=>dist(p,paths[0][0])>dist(a,paths[0][0])?p:a,paths[0][0]);
    const dx=axis[0]-paths[0][0][0],dz=axis[1]-paths[0][0][1];
    const angle=(Math.atan2(dx,-dz)*180/Math.PI+270+360)%360;
    const zoom=Math.min(8,2800/span);
    places[id]=place(names,pt,id,{zoom:Math.min(9,3000/span),detailZoom:zoom,bearing:angle,tilt:27,
      overview:true,crossingOverview:id,detail:detail[0]});
    messages.push(names,detail);
    guides[id]={id,names,paths,rail,stops:[],pins:[]};
    return guides[id];
  }
  // Opposite-facing mouths on either side of Shing Mun's open valley get
  // separate cameras. Parallel bores and their staggered faces share one stop.
  function clusters(mouths){
    const groups=[];
    for(const m of mouths){
      m.forward=unit(m.at,m.inside);
      const group=groups.find(g=>g.some(q=>dist(m.at,q.at)<93&&
        m.forward[0]*q.forward[0]+m.forward[1]*q.forward[1]>.55));
      if(group)group.push(m);else groups.push([m]);
    }
    return groups.map(members=>({members,centre:mean(members.map(m=>m.at))}));
  }
  for(const road of data.roads){
    const id='tunnel-'+road.id,guide=register(id,road.names,road.paths,notes[road.id]||notes.road);
    const groups=clusters(road.mouths),[l,t,r,b]=bounds(groups.map(g=>g.centre));
    const eastWest=road.id==='shing-mun'||road.id==='eastern-harbour'||r-l>b-t;
    groups.sort((a,b)=>a.centre[eastWest?0:1]-b.centre[eastWest?0:1]);
    groups.forEach(({members,centre},i)=>{
      const end=i===0?directions[eastWest?0:2]:directions[eastWest?1:3];
      const local=endNames[road.id]?.[i]||(i===0||i===groups.length-1?end:
        ['Intermediate approach '+i,'中途出入口 '+i,'中途出入口 '+i]);
      const names=road.names.map((n,j)=>n+' · '+local[j]),key=id+'-portal-'+(i+1);
      messages.push(names,local);
      const heading=mean(members.map(m=>m.forward)),angle=(Math.atan2(heading[0],-heading[1])*180/Math.PI+360)%360;
      const width=Math.max(...members.map(m=>dist(m.at,centre)));
      places[key]=place(names,centre,id,{bearing:Math.round(angle),tilt:65,zoom:42,
        detailZoom:Math.min(56,2550/(width+33)),detail:names[0]});
      guide.stops.push([key,local[0]]);guide.pins.push(centre);
      const [x,z,X,Z]=bounds(members.flatMap(m=>[m.at,m.outside,m.inside]));
      scenery[key]={areas:[],trees:[],lines:[],bounds:[x-22,z-22,X+22,Z+22],members,style:road.style,
        singlet:road.id==='discovery-bay',centralHood:road.id==='central-wan-chai'&&i===0};
    });
  }
  for(const rail of data.rails){
    const a=mtr.stations[rail.stations[0]],b=mtr.stations[rail.stations[1]];
    const detail=['Mapped passenger track between '+a.en+' and '+b.en+'.',
      '圖中顯示'+a.hk+'站與'+b.hk+'站之間的載客路軌。','图中显示'+a.cn+'站与'+b.cn+'站之间的载客路轨。'];
    const guide=register('rail-crossing-'+rail.id,railNames[rail.id],rail.paths,detail,true);
    guide.pins=[rail.paths[0][0],rail.paths[0].at(-1)];
  }
  const cladding={
    stone:'#8e8370',arch:'#aca99a',blue:'#87b6cf',sand:'#d3b991',slate:'#797d78',
    aqua:'#a5cbc5',teal:'#729796',cyan:'#6097a0',silver:'#a0a7a4',tiered:'#a1a198',
    cut:'#c2bcb0',canopy:'#c6bcb1',frame:'#a9aaa2',garden:'#8c9c77'
  };
  // An exterior in the shared metre grid. Each opening uses the local mapped
  // roadway width, tangent and approach grade. Profiles are illustrative.
  function fixtures(key,site,put){
    if(!Object.hasOwn(scenery,key))return;
    const sharedCanopy=key==='tunnel-cross-harbour-portal-1'||site.centralHood;
    if(sharedCanopy)entranceCanopy(site,put);
    for(const m of site.members){
      const {at,forward,deck,lanes}=m,style=m.ramp?'cut':site.style;
      const neighbours=site.members.filter(q=>q!==m);
      const spacing=Math.min(Infinity,...neighbours.map(q=>dist(q.at,at)));
      const half=Math.min(lanes*1.72+.52,Math.max(1.65,(spacing-.55)/2));
      const dx=forward[0],dz=forward[1];
      const p=(f,u,h)=>[at[0]+f*dx-u*dz,h+deck,at[1]+f*dz+u*dx];
      const face=(ps,ink)=>put(ps,ink,.088,at);
      const rect=(f,l,r,b,t,c)=>face([p(f,l,b),p(f,r,b),p(f,r,t),p(f,l,t)],c);
      const top=(f,F,l,r,h,c)=>face([p(f,l,h),p(f,r,h),p(F,r,h),p(F,l,h)],c);
      const arch=['stone','arch','blue'].includes(style),spring=arch?3.2:4.9;
      const colour=cladding[style],accent='#d0cdc0',dark='#303636';
      const roof=site.centralHood?13:style==='canopy'?8:5.5;
      const width=half+.63,profile=[];
      const crown=arch?2.3:0;
      for(let i=0;i<=(arch?12:1);i++){
        const a=arch?Math.PI*(1-i/12):Math.PI*(1-i);
        profile.push([half*Math.cos(a),spring+crown*Math.sin(a)]);
      }
      for(let i=1;i<profile.length;i++){
        const [u,h]=profile[i-1],[v,H]=profile[i];
        face([p(roof,u,0),p(roof,v,0),p(roof,v,H),p(roof,u,h)],dark);
        face([p(-.1,u,h),p(-.1,v,H),p(roof,v,H),p(roof,u,h)],'#575b55');
        face([p(-.1,u,h),p(-.1,v,H),p(-.1,v,H+.70),p(-.1,u,h+.70)],colour);
        face([p(-.1,u,h+.70),p(-.1,v,H+.70),p(roof,v,H+.70),p(roof,u,h+.70)],accent);
        if(style==='stone'||style==='blue'){
          face([p(.03,u,h+.70),p(.03,v,H+.70),p(.03,v,6.95),p(.03,u,6.95)],colour);
        }
      }
      if(style==='stone'||style==='blue')top(0,roof,-width,width,6.96,colour);
      for(const side of [-1,1]){
        const u=side*half,U=side*width;
        rect(-.12,Math.min(u,U),Math.max(u,U),0,spring+.72,colour);
        face([p(0,u,0),p(0,u,spring),p(roof,u,spring),p(roof,u,0)],'#84867d');
        face([p(0,U,0),p(0,U,spring+.70),p(roof,U,spring+.70),p(roof,U,0)],colour);
        // Splayed retaining walls tie the arch into the hillside.
        if(arch){
          const spread=U+side*2.6;
          face([p(.18,U,0),p(.18,U,spring+.65),p(.18,spread,.8),p(.18,spread,0)],colour);
          face([p(.18,U,spring+.65),p(roof,U,spring+.65),p(roof,spread,1.8),p(.18,spread,.8)],'#808572');
        }
        // The exposed tops of the approach walls taper towards the street.
        face([p(-12,u,.45),p(0,u,spring+.70),p(0,u,0),p(-12,u,0)],colour);
        face([p(-12,u,.45),p(-12,U,.45),p(0,U,spring+.70),p(0,u,spring+.70)],accent);
      }
      // Warm light at the reveal reads at night as well as in the shadow of an arch.
      for(const side of [-1,1]){
        const u=side*(half-.04);
        for(const f of [1,3.5])face([p(f,u,3.65),p(f+1.1,u,3.65),p(f+1.1,u,3.82),p(f,u,3.82)],'#f5cd84');
      }
      top(-12,roof,-half,half,.05,'#626665');
      for(let lane=1;lane<lanes;lane++){
        const u=half*(2*lane/lanes-1);
        for(const f of [-11,-5,1])top(f,f+2.6,u-.075,u+.075,.07,site.singlet?'#eee0a6':'#eee8d7');
      }
      if(!arch){
        const depth=style==='tiered'?2.8:1.4;
        face([p(-.22,-width,5.55),p(-.22,width,5.55),p(-.22,width,5.55+depth),p(-.22,-width,5.55+depth)],colour);
        top(-.22,roof,-width,width,5.55+depth,site.centralHood?'#91a275':colour);
        if(['tiered','slate','silver','teal'].includes(style)){
          for(const h of [5.87,6.18,6.49])rect(-.24,-half,half,h,h+.10,'#616d6e');
        }
        if(style==='canopy'&&!sharedCanopy){
          // Open transverse beams distinguish the broad canopy from solid cover.
          for(let i=0;i<4;i++)top(-7+i*1.8,-6.6+i*1.8,-width,width,5.62,accent);
          for(const u of [-width,0,width])top(-7,0,u-.12,u+.12,5.61,accent);
        }
      }else if(style==='stone'){
        for(let i=1;i<12;i++){
          const [u,h]=profile[i],v=u*.98;
          face([p(-.14,u-.07,h),p(-.14,u+.07,h),p(-.14,v+.10,h+.60),p(-.14,v-.10,h+.60)],'#c0b6a1');
        }
      }
    }
  }

  // Across both carriageways at Hung Hom and Central, the front of the
  // daylight screen has one continuous fascia. The Central hood has sloping
  // shoulders and a planted crown. The surveyed road ends register the span.
  function entranceCanopy(site,put){
    const origin=mean(site.members.map(m=>m.at)),[dx,dz]=unit([0,0],mean(site.members.map(m=>m.forward)));
    const local=site.members.map(m=>{
      const x=m.at[0]-origin[0],z=m.at[1]-origin[1],half=m.lanes*1.72+.9;
      return {u:-x*dz+z*dx,f:x*dx+z*dz,half};
    });
    const left=Math.min(...local.map(s=>s.u-s.half)),right=Math.max(...local.map(s=>s.u+s.half));
    const front=Math.min(...local.map(s=>s.f))-7.5,back=Math.max(...local.map(s=>s.f))+3;
    const inset=site.centralHood?3.4:.8,low=site.centralHood?1.1:4.85,top=6.25;
    const pos=(f,u,h)=>[origin[0]+dx*f-dz*u,h,origin[1]+dz*f+dx*u];
    const face=(ps,c)=>put(ps,c,.088,origin);
    for(const [outside,inside] of [[left-inset,left],[right+inset,right]]){
      face([pos(front,outside,low),pos(front,inside,top),pos(back,inside,top),pos(back,outside,low)],'#c3c0ac');
      face([pos(front,outside,0),pos(front,outside,low),pos(front,inside,top),pos(front,inside,0)],'#bdbbae');
    }
    face([pos(front,left,top-.87),pos(front,right,top-.87),pos(front,right,top),pos(front,left,top)],'#d9d6c6');
    for(let f=front;f<back;f+=2.1){
      face([pos(f,left,top),pos(f,right,top),pos(f+.37,right,top),pos(f+.37,left,top)],'#b8b9af');
    }
    for(let u=left;u<=right;u+=2.4){
      face([pos(front,u,top+.02),pos(front,u+.15,top+.02),pos(back,u+.15,top+.02),pos(back,u,top+.02)],'#9c9f94');
    }
    if(site.centralHood)face([pos(back,left,top),pos(back,right,top),pos(back+9,right,top),pos(back+9,left,top)],'#889e6e');
  }

  function chart(layer){
    if(layer.querySelector('[data-road-portals]'))return;
    const g=(layer.ownerDocument||document).createElementNS('http://www.w3.org/2000/svg','g');
    g.setAttribute('data-road-portals','');g.setAttribute('stroke','none');layer.append(g);
    for(const [key,site] of Object.entries(scenery)){
      const shapes=new Map();
      fixtures(key,site,(points,ink)=>{
        const r=points.map(([x,,z])=>[x,z]);
        const area=r.reduce((sum,[x,z],j)=>{const [X,Z]=r[(j+1)%r.length];return sum+x*Z-z*X},0);
        if(Math.abs(area)<.03)return;
        if(area<0)r.reverse();
        if(!shapes.has(ink))shapes.set(ink,[]);
        shapes.get(ink).push('M'+r.map(p=>p.map(v=>v.toFixed(1)).join(',')).join('L')+'Z');
      });
      // Draw pavement first. The roof and parapet conceal paint inside the bore.
      for(const ink of ['#626665','#eee8d7','#eee0a6',...Array.from(shapes.keys()).filter(c=>!['#626665','#eee8d7','#eee0a6'].includes(c))]){
        if(!shapes.has(ink))continue;
        const path=(layer.ownerDocument||document).createElementNS('http://www.w3.org/2000/svg','path');
        path.setAttribute('d',shapes.get(ink).join(''));path.setAttribute('fill',ink);g.append(path);
      }
    }
  }

  function init(finder,box,select,source,jump){
    const groups={};
    for(const guide of Object.values(guides)){
      const label=guide.rail?railGroup[0]:['tunnel-cross-harbour','tunnel-eastern-harbour'].includes(guide.id)?'Harbour crossings':roadGroup[0];
      let group=groups[label];
      if(!group){
        group=Array.from(finder.children).find(el=>el.label===label);
        if(!group){group=document.createElement('optgroup');group.label=label;finder.append(group)}
        groups[label]=group;
      }
      group.append(new Option(guide.names[0],guide.id));
    }
    select.onchange=()=>jump(select.value);
    let last;
    return id=>{
      const guide=guides[places[id]?.tunnelGuide];
      box.hidden=!guide;
      if(!guide){last=null;return}
      finder.value=guide.id;
      if(last!==guide){
        last=guide;
        select.replaceChildren(new Option(overview[0],guide.id),...guide.stops.map(([k,label])=>new Option(label,k)));
        source.href=guide.rail?railLink:td;
        select.parentElement.hidden=guide.rail;
      }
      select.value=id;
    };
  }
  // Only the route selected in the finder has a surface annotation. Project
  // each covered path independently to preserve open stretches and junctions.
  function overlay(svg){
    const node=(tag,attrs,parent=svg)=>{
      const el=(svg.ownerDocument||document).createElementNS('http://www.w3.org/2000/svg',tag);
      for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);parent.append(el);return el;
    };
    const g=node('g',{display:'none','pointer-events':'none'}),strokes={fill:'none','stroke-dasharray':'5 6','stroke-linecap':'round'};
    const rim=node('path',{...strokes,stroke:'#243d47','stroke-width':4.1},g);
    const ink=node('path',{...strokes,'stroke-width':1.9},g),marks=node('g',{},g);
    let active,last,pins;
    return (id,signature,w,h,project)=>{
      const guide=guides[id];
      if(guide!==active){
        active=guide;last=null;g.setAttribute('display',guide?'inline':'none');marks.replaceChildren();
        if(guide){
          ink.setAttribute('stroke',guide.rail?'#c7f2fb':'#f9d981');
          pins=guide.pins.map(()=>node(guide.rail?'circle':'rect',guide.rail?{r:3.8,fill:'#c7f2fb',stroke:'#284852'}:
            {x:-4,y:-3,width:8,height:6,rx:1.5,fill:'#f9d981',stroke:'#293e40'},marks));
        }
      }
      if(!guide||last===signature||!w||!h)return;
      last=signature;svg.setAttribute('viewBox','0 0 '+w+' '+h);
      let d='';
      for(const line of guide.paths){
        let start=true;
        for(let i=0;i<line.length;i++){
          const a=line[Math.max(0,i-1)],b=line[i],n=Math.max(1,Math.ceil(dist(a,b)/65));
          for(let j=1;j<=n;j++){
            const p=project([a[0]+(b[0]-a[0])*j/n,a[1]+(b[1]-a[1])*j/n]);
            if(!p){start=true;continue}
            d+=(start?'M':'L')+p[0].toFixed(1)+','+p[1].toFixed(1);start=false;
          }
        }
      }
      ink.setAttribute('d',d);rim.setAttribute('d',d);
      guide.pins.forEach((pt,i)=>{
        const p=project(pt);pins[i].setAttribute('display',p?'inline':'none');
        if(p)pins[i].setAttribute('transform','translate('+p[0]+','+p[1]+')');
      });
    };
  }
  return {guides,places,scenery,messages,fixtures,chart,init,overlay};
})();
if(typeof module!=='undefined')module.exports=HarbourTunnelGuide;
