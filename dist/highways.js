/* Public highway map, route guide and terrain carriageways. Coordinates are local metres. */
const HarbourHighways=(()=>{
  'use strict';
  const data=typeof module==='undefined'?HarbourHighwayData:require('./highway-data.js');
  const {names,segments,exits}=data;
  const colours=['#666a54','#914b71','#207e9c','#29825f','#956421','#626c9d','#ad7010',
    '#aa5876','#2c5982','#34776c','#a45134'];
  const groups=new Map(),places={},roads=new Map(),exitGroups=new Map();
  const slug=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  const allRoads=-1;
  const routeId=r=>r===allRoads?'major-roads':r===null?'highway-network':r?'highway-route-'+r:'highway-other';
  const routeName=r=>r===allRoads?'Major roads':r===null?'Highways':r?'Route '+r:'Other highways';
  const append=(map,key,v)=>{if(!map.has(key))map.set(key,[]);map.get(key).push(v)};
  const roadKey=(r,n)=>r===allRoads?'road-'+slug(names[n][0]):'highway-'+(r||'other')+'-'+slug(names[n][0]);
  const exitKey=(r,ref)=>routeId(r)+'-exit-'+ref.toLowerCase();
  const routesOf=s=>s.routes.length?s.routes:[0];
  for(const s of segments){
    for(const r of (s.street?[allRoads]:[...routesOf(s),allRoads])){
      append(groups,r,s);
      if(!roads.has(r))roads.set(r,new Map());
      for(const n of new Set([s.road,s.crossing]))if(n>=0)append(roads.get(r),n,s);
    }
  }
  for(const e of exits)for(const r of routesOf(e)){
    if(!exitGroups.has(r))exitGroups.set(r,new Map());
    append(exitGroups.get(r),e.ref,e);
  }
  function frame(name,points,detail,extra){
    let l=Infinity,t=Infinity,r=-Infinity,b=-Infinity;
    for(const [x,z] of points){l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,z);b=Math.max(b,z)}
    let x=(l+r)/2,z=(t+b)/2;
    const zoom=detail?6:Math.min(3,6700/Math.max(1,r-l),4050/Math.max(1,b-t));
    if(detail){
      let best=Infinity;
      for(const p of points){const d=(p[0]-(l+r)/2)**2+(p[1]-(t+b)/2)**2;
        if(d<best){best=d;x=p[0];z=p[1]}}
    }
    return {highway:true,name,x:50+x/87,y:50+z/58,zoom,detailZoom:detail?5.5:zoom,
      ...(detail?{bearing:20,tilt:50}:{overview:true}),detail:'',...extra};
  }
  const pointsOf=items=>items.flatMap(s=>s.paths.flat());
  const highways=segments.filter(s=>!s.street);
  places[routeId(null)]=frame('Highways',pointsOf(highways),false,{route:null});
  for(const [r,items] of groups){
    places[routeId(r)]=frame(routeName(r),pointsOf(items.filter(s=>!s.ramp)),false,{route:r});
    for(const [n,list] of roads.get(r)||[]){
      const main=list.filter(s=>!s.ramp);
      places[roadKey(r,n)]=frame(names[n][0],pointsOf(main.length?main:list),true,
        {route:r,road:n,...(r===allRoads?{zoom:8,detailZoom:9,tilt:43}:{})});
    }
    for(const [ref,items] of exitGroups.get(r)||[]){
      places[exitKey(r,ref)]=frame('Exit '+ref,items.map(e=>e.point),true,{route:r,exit:ref});
    }
  }
  const width=s=>(s.street?3.1:3.45)*(s.lanes||(s.ramp?1:2))+(s.ramp?1.5:2.5);
  const svg=(tag,attrs,parent)=>{
    const e=document.createElementNS('http://www.w3.org/2000/svg',tag);
    for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);
    parent.append(e);return e;
  };
  function drawChart(){
    const layer=document.getElementById('highway-chart');
    if(layer.childElementCount)return;
    const inks=new Map();
    for(const s of segments){
      const kind=s.pending?'scheduled':s.kind;
      append(inks,[kind,width(s),s.street?s.rank:0].join('/'),s.paths.map(p=>
        'M'+p.map(([x,z])=>x+','+z).join('L')).join(''));
    }
    const order={tunnel:0,surface:1,bridge:2,scheduled:3};
    for(const [key,parts] of [...inks].sort(([a],[b])=>order[a.split('/')[0]]-order[b.split('/')[0]])){
      const [kind,w,rank]=key.split('/'),d=parts.join('');
      if(kind==='bridge')svg('path',{d,class:'road-rim','stroke-width':Number(w)+3},layer);
      svg('path',{d,class:'road-'+kind+' road-class-'+rank,'stroke-width':w},layer);
    }
    if(typeof HarbourTunnelGuide!=='undefined')HarbourTunnelGuide.chart(layer);
    if(typeof HarbourWesternCrossing!=='undefined')HarbourWesternCrossing.chart(layer);
  }
  function init(finder,jump){
    const guide=document.getElementById('highway-guide'),overlay=document.getElementById('highway-overlay');
    const group=document.createElement('optgroup');group.label='Roads & traffic';
    const routes=[allRoads,null,1,2,3,4,5,6,7,8,9,10,0];
    for(const r of routes)group.append(new Option(routeName(r),routeId(r)));
    finder.insertBefore(group,finder.querySelector('optgroup[label="Road traffic"]'));
    document.getElementById('highways-open').onclick=()=>jump(routeId(allRoads));
    let active=null,last='',strokes=[],markers=[];
    function show(place){
      active=place?.highway?place:null;last='';strokes=[];markers=[];
      document.getElementById('scene').dataset.highways=String(!!active);
      document.getElementById('scene').dataset.highwayDetail=String(active?.road!==undefined||!!active?.exit);
      overlay.replaceChildren();guide.replaceChildren();guide.hidden=!active;
      if(!active)return;
      const {route,road,exit}=active;
      const heading=document.createElement('strong');heading.textContent=active.name;guide.append(heading);
      if(route===allRoads&&road===undefined){
        const note=document.createElement('small');note.textContent='Choose a road or zoom in to see moving traffic.';guide.append(note);
        const shortcuts=document.createElement('div');shortcuts.className='road-shortcuts';
        for(const id of ['road-nathan-road','road-queen-s-road-central','road-castle-peak-road-yuen-long']){
          if(!places[id])continue;
          const button=document.createElement('button');button.type='button';button.textContent=places[id].name;
          button.onclick=()=>{jump(id);guide.querySelector('input[type=search]')?.focus({preventScroll:true})};
          shortcuts.append(button);
        }
        guide.append(shortcuts);
      }
      function picker(label,items,value){
        const wrap=document.createElement('label'),select=document.createElement('select');
        const displayLabel=label==='Highway route'&&route===allRoads?'Road network':label;
        wrap.append(document.createTextNode(displayLabel));select.dataset.field=label;
        for(const [text,id] of items)select.append(new Option(text,id));
        select.value=value;select.onchange=()=>{jump(select.value);guide.querySelector('[data-field="'+label+'"]')?.focus({preventScroll:true})};
        wrap.append(select);guide.append(wrap);return select;
      }
      picker('Highway route',routes.map(r=>[r===null?'All highways':routeName(r),routeId(r)]),routeId(route));
      const byRoad=roads.get(route),byExit=exitGroups.get(route);
      if(byRoad){
        const list=[...byRoad.keys()].sort((a,b)=>names[a][0].localeCompare(names[b][0],'en'));
        const selected=road===undefined?routeId(route):roadKey(route,road);
        if(route===allRoads){
          const label=document.createElement('label'),input=document.createElement('input');
          input.type='search';input.autocomplete='off';label.append('Search road names',input);guide.append(label);
          const select=picker('Road or crossing',[],selected);
          let matches=[];
          const clean=str=>str.normalize('NFKD').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'');
          function filter(){
            const query=clean(input.value);
            matches=list.filter(n=>!query||names[n].some(v=>clean(v).includes(query)));
            const options=document.createDocumentFragment();
            options.append(new Option(matches.length?'Choose a road':'No matching roads',routeId(route)));
            for(const n of matches)options.append(new Option(names[n][0],roadKey(route,n)));
            select.replaceChildren(options);select.value=matches.includes(road)?selected:routeId(route);
          }
          input.oninput=filter;
          input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing&&matches.length===1){
            e.preventDefault();jump(roadKey(route,matches[0]));guide.querySelector('input[type=search]')?.focus({preventScroll:true});
          }};
          filter();
        }else picker('Road or crossing',[['Whole route',routeId(route)],...list.map(n=>[names[n][0],roadKey(route,n)])],selected);
      }
      if(byExit){
        const refs=[...byExit.keys()].sort((a,b)=>a.localeCompare(b,'en',{numeric:true}));
        picker('Mapped exits',[['Whole route',routeId(route)],...refs.map(ref=>['Exit '+ref,exitKey(route,ref)])],
               exit?exitKey(route,exit):routeId(route));
      }
      if(exit){
        const site=byExit.get(exit).find(e=>e.name>=0);
        if(site){const p=document.createElement('span');p.textContent=names[site.name][0];guide.append(p)}
      }
      const items=road!==undefined?byRoad.get(road):groups.get(route)||highways;
      if(road!==undefined){
        const counts=[...new Set(items.filter(s=>!s.ramp&&s.lanes).map(s=>s.lanes))].sort((a,b)=>a-b);
        if(counts.length){const p=document.createElement('span');p.textContent='Mapped lane counts · '+counts.join(' / ');guide.append(p)}
      }
      const key=document.createElement('small');
      key.textContent='Dashed lines mark tunnels. Double edges mark bridges.';guide.append(key);
      if(route===6||route===null){
        const note=document.createElement('small');
        note.textContent='Dotted sections show the Route 6 connection that opened on 6 December 2026.';guide.append(note);
      }
      if(route!==allRoads){
        const official=document.createElement('a');official.target='_blank';official.rel='noopener';official.textContent='Official route diagram';
        official.dataset.tdRoute=route||'';
        official.href=diagramUrl(route,document.documentElement.lang);guide.append(official);
      }
      const outlines=new Map();
      for(const s of items){
        if(s.ramp&&road===undefined)continue;
        if(route===allRoads&&road===undefined&&s.rank>2)continue;
        const kind=s.pending?'scheduled':s.kind,r=route===allRoads?(s.routes[0]||0):route??s.routes[0]??0;
        const id=r+'/'+kind;
        if(!outlines.has(id))outlines.set(id,[]);
        for(const p of s.paths)outlines.get(id).push(p);
      }
      for(const [id,paths] of outlines){
        const [r,kind]=id.split('/');
        const rim=kind==='bridge'?svg('path',{class:'guide-bridge-rim'},overlay):null;
        const node=svg('path',{class:'guide-road '+kind,stroke:colours[r]},overlay);
        strokes.push({paths,node,rim});
      }
      function badge(text,point,dest,shield){
        const g=svg('g',{class:shield?'route-shield':'exit-badge','data-road-jump':dest},overlay);
        const w=text.length>2?22:17;
        if(shield)svg('path',{d:'M-10 -9H10V1Q10 6 0 10Q-10 6 -10 1Z'},g);
        else svg('rect',{x:-w/2,y:-7,width:w,height:14,rx:3},g);
        svg('text',{'text-anchor':'middle',y:3},g).textContent=text;
        markers.push({point,node:g});
      }
      if(route===null){
        for(const [r,list] of groups)if(r>0){
          const p=frame('',pointsOf(list.filter(s=>!s.ramp)),true,{});
          badge(String(r),[(p.x-50)*87,(p.y-50)*58],routeId(r),true);
        }
      }else for(const e of exits){
        if(routesOf(e).includes(route)&&(!exit||e.ref===exit))badge(e.ref,e.point,exitKey(route,e.ref),false);
      }
    }
    overlay.onclick=e=>{const badge=e.target.closest('[data-road-jump]');if(badge)jump(badge.dataset.roadJump)};
    function draw(signature,w,h,project){
      if(!active||signature===last||!w||!h)return;
      last=signature;overlay.setAttribute('viewBox','0 0 '+w+' '+h);
      for(const {paths,node,rim} of strokes){
        let d='';
        for(const path of paths){
          let prev=null,join=false;
          for(const point of path){
            const p=project(point);
            if(prev&&p&&!(prev[0]<-10&&p[0]<-10||prev[0]>w+10&&p[0]>w+10||prev[1]<-10&&p[1]<-10||prev[1]>h+10&&p[1]>h+10)){
              if(!join)d+='M'+prev[0].toFixed(1)+','+prev[1].toFixed(1);
              d+='L'+p[0].toFixed(1)+','+p[1].toFixed(1);join=true;
            }else join=false;
            prev=p;
          }
        }
        node.setAttribute('d',d);if(rim)rim.setAttribute('d',d);
      }
      const occupied=[];
      for(const {point,node} of markers){
        const p=project(point),visible=p&&p[0]>10&&p[0]<w-10&&p[1]>10&&p[1]<h-10&&
          !occupied.some(q=>Math.abs(q[0]-p[0])<23&&Math.abs(q[1]-p[1])<17);
        node.style.display=visible?'':'none';
        if(visible){node.setAttribute('transform','translate('+p[0]+','+p[1]+')');occupied.push(p)}
      }
    }
    return {show,draw};
  }
  // Keep local road meshes small enough to bake on demand when the camera approaches.
  function terrainTiles(size=2000){
    const tiles=new Map();
    for(const s of segments){
      if(s.pending||s.kind==='tunnel')continue;
      for(const path of s.paths){
        let lastKey=null,run;
        for(let i=1;i<path.length;i++){
          const a=path[i-1],b=path[i],x=Math.floor((a[0]+b[0])/(2*size)),z=Math.floor((a[1]+b[1])/(2*size));
          const key=x+','+z;
          if(key!==lastKey){
            if(!tiles.has(key))tiles.set(key,{x:(x+.5)*size,z:(z+.5)*size,runs:[]});
            run=[a];tiles.get(key).runs.push({s,path,points:run});lastKey=key;
          }
          run.push(b);
        }
      }
    }
    return [...tiles.values()];
  }
  function diagramUrl(route,lang){
    const prefix=lang==='zh-HK'?'tc':lang==='zh-CN'?'sc':'en';
    return 'https://www.td.gov.hk/'+prefix+'/transport_in_hong_kong/hk_strategic_route_and_exit_number_system/map/'+(route?'r'+route+'/':'')+'index.html';
  }
  const bridgePaths=new Map();
  for(const s of segments)if(s.kind==='bridge'){
    for(const n of new Set([s.road,s.crossing]))if(n>=0){
      const name=names[n][0];
      if(!bridgePaths.has(name))bridgePaths.set(name,[]);
      bridgePaths.get(name).push(...s.paths);
    }
  }
  function deckRise(name,x,z,reach=45){
    let best=reach**2,lift=0;
    for(const path of bridgePaths.get(name)||[])for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i],dx=b[0]-a[0],dz=b[1]-a[1];
      const t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)));
      const d=(a[0]+dx*t-x)**2+(a[1]+dz*t-z)**2;
      if(d<best){best=d;lift=a[2]+(b[2]-a[2])*t}
    }
    return lift;
  }
  const trafficLift=(x,z)=>deckRise('Tolo Highway',x,z,14)*.022;
  return {places,routeId,init,drawChart,terrainTiles,width,trafficLift,deckRise,diagramUrl};
})();
if(typeof module!=='undefined')module.exports=HarbourHighways;
