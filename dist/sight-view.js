/* Shared landmark finder for the chart and terrain. */
function createSightGuide(scene,finder,jump){
  const el=id=>document.getElementById(id),guide=el('sight-guide'),siteMenu=el('sight-site'),stopMenu=el('sight-stop');
  const layer=el('sight-labels'),chart=el('sight-chart'),sources={
    'sha-tin-racecourse':'https://entertainment.hkjc.com/en-us/visit-us/sha-tin-racecourse',
    'happy-valley-racecourse':'https://entertainment.hkjc.com/en-us/visit-us/happy-valley-racecourse',
    hku:'https://www.hku.hk/visit/downloads/en/Visit-HKU.pdf',
    hkust:'https://hkust.edu.hk/campus-highlights',
    disneyland:'https://www.hongkongdisneyland.com/en/attractions/',
    'ocean-park':'https://www.oceanpark.com.hk/en/a-day-at-the-park/attractions/cable-car-the-waterfront',
    'ngong-ping':'https://www.discoverhongkong.com/eng/neighbourhoods/outlying-islands/hiking-on-lantau-island.html',
    'the-peak':'https://www.thepeak.com.hk/en/the-peak-experience/the-peak-tram',
    'chi-lin':'https://www.discoverhongkong.com/eng/place-to-go/travel.guide-chi-lin-nunnery-and-nan-lian-garden.html'
  };
  const group=document.createElement('optgroup');group.label='Hong Kong landmarks';
  for(const [id,site] of Object.entries(HarbourSights.sites)){
    siteMenu.append(new Option(site.name,id));group.append(new Option(site.name,id));
  }
  finder.insertBefore(group,finder.querySelector('optgroup'));
  el('sights-open').onclick=()=>jump(siteMenu.value||'hkust');
  siteMenu.onchange=()=>jump(siteMenu.value);
  stopMenu.onchange=()=>jump(siteMenu.value+(stopMenu.value?'-'+stopMenu.value:''));
  const [left,top,right,bottom]=HarbourNorth.frame;
  chart.setAttribute('viewBox',[left,top,right-left,bottom-top].join(' '));
  Object.assign(chart.style,{left:(50+left/87)+'%',top:(50+top/58)+'%',width:(right-left)/87+'%',height:(bottom-top)/58+'%'});
  const cableData=typeof HarbourNgongPingCable==='undefined'?null:HarbourNgongPingCable;
  let cableGroup=null,cableShown=false;
  const cablePins=[];
  if(cableData&&cableData.cables.length&&!cableData.cabins){
    const ns='http://www.w3.org/2000/svg',g=document.createElementNS(ns,'g');
    g.setAttribute('data-cable','ngong-ping-360');g.style.display='none';
    const add=(tag,attrs)=>{
      const node=document.createElementNS(ns,tag);
      for(const [key,value] of Object.entries(attrs))node.setAttribute(key,value);
      g.append(node);return node;
    },path=pts=>'M'+pts.map(p=>p.join(' ')).join('L');
    for(const stop of [...cableData.terminals,...cableData.angles]){
      if(stop.ring&&stop.ring.length>=4)add('path',{d:path(stop.ring)+'Z',class:'np360-station'});
    }
    for(const pts of cableData.cables)add('path',{d:path(pts),class:'np360-cable'});
    for(const pylon of cableData.pylons)add('circle',{cx:pylon.point[0],cy:pylon.point[1],r:'8',class:'np360-pylon'});
    for(const roller of cableData.rollers)add('circle',{cx:roller.point[0],cy:roller.point[1],r:'5',class:'np360-roller'});
    chart.append(g);cableGroup=g;
    for(const stop of [...cableData.terminals,...cableData.angles]){
      const node=document.createElement('span');
      node.className='cable-pin';node.textContent=stop.name;node.hidden=true;
      layer.append(node);cablePins.push({node,stop});
    }
  }
  const built=new Set(),groups=new Map(),cars=[],runners=new Map(),visibleCourses=new Set();
  let selected=null,labels=[],showCars=false,needsLayout=true;
  function renderSite(id){
    if(built.has(id))return;
    const g=HarbourSightArt.chart(chart,id);groups.set(id,g);built.add(id);
    if(HarbourSights.courses[id]){
      const markers=[];
      HarbourSights.horses(id,0,n=>{
        const marker=document.createElementNS('http://www.w3.org/2000/svg','g');
        marker.setAttribute('class','course-horse');g.append(marker);markers.push(marker);
        const path=document.createElementNS(marker.namespaceURI,'path');
        path.setAttribute('d','M-6 0 -3 -2 1 -2 3 -3 5 -2 5 0 2 0 0 2 -3 2Z');
        path.setAttribute('fill','#573b2b');marker.append(path);
        const cap=document.createElementNS(marker.namespaceURI,'circle');
        cap.setAttribute('r','1.8');cap.setAttribute('fill',HarbourSightArt.silks[n%3]);marker.append(cap);
      });
      runners.set(id,markers);
    }
    if(id!=='ocean-park')return;
    for(let i=0;i<HarbourSights.cables.length*18;i++){
      const node=document.createElementNS('http://www.w3.org/2000/svg','circle');
      node.setAttribute('r','3.1');node.setAttribute('fill',['#b54d3f','#daa735','#367e8e','#ae6658'][i%4]);
      node.setAttribute('stroke','#f5ebd6');node.setAttribute('stroke-width','1');g.append(node);cars.push(node);
    }
  }
  function select(p){
    needsLayout=true;selected=p?.sight?p:null;guide.hidden=!selected;scene.dataset.sight=String(!!selected);
    for(const {node} of labels)node.remove();
    labels=[];
    if(!selected)return;
    const id=p.sight,site=HarbourSights.sites[id];siteMenu.value=id;
    stopMenu.replaceChildren(new Option('Landmark overview',''));
    for(const stop of site.stops){
      stopMenu.append(new Option(stop.name,stop.id));
      const key=id+'-'+stop.id,node=document.createElement('button');
      node.type='button';node.textContent=stop.name;node.className='sight-pin';
      node.setAttribute('aria-pressed',String(p.sightStop===stop.id));
      node.onclick=()=>jump(key);node.hidden=true;layer.append(node);
      labels.push({node,stop,lift:stop.model?HarbourSights.places[key].lookHeight*1.85:9});
    }
    stopMenu.value=p.sightStop||'';el('sight-note').textContent=p.detail;
    const local=['ocean-park','disneyland'].includes(id);
    el('sight-source').href=local?'parks/'+id+'.html'+(p.sightStop?'#'+id+'-'+p.sightStop:''):sources[id];
    el('sight-source').target=local?'_self':'_blank';
  }
  function layout(w,h,project){
    if(!selected)return;
    needsLayout=false;
    const occupied=[];
    // Put the selected label first so a nearby pin cannot hide it.
    const sorted=labels.slice().sort((a,b)=>Number(b.stop.id===selected.sightStop)-Number(a.stop.id===selected.sightStop));
    for(const {node,stop,lift} of sorted){
      const p=project(...stop.point,lift);
      if(!p||p[0]<3||p[0]>w-3||p[1]<18||p[1]>h-6){node.hidden=true;continue}
      node.hidden=false;
      const width=node.offsetWidth,height=node.offsetHeight;
      const x=Math.max(3,Math.min(w-width-3,p[0]-width/2)),y=Math.max(2,p[1]-height-4);
      if(occupied.some(b=>x<b[2]&&x+width>b[0]&&y<b[3]&&y+height>b[1])){node.hidden=true;continue}
      occupied.push([x-3,y-2,x+width+3,y+height+2]);
      node.style.left=x+'px';node.style.top=y+'px';
      if(stop.id===selected.sightStop&&stop.size&&stop.size[0]>0){
        // Leave the selected building visible beneath its label, including on small screens.
        const [l,d,a]=stop.size,[cx,cz]=stop.point,c=Math.cos(a),s=Math.sin(a),corners=[];
        for(const u of [-l*.48,l*.48])for(const v of [-d*.48,d*.48])for(const level of [0,lift]){
          const screen=project(cx+c*u-s*v,cz+s*u+c*v,level);
          if(screen)corners.push(screen);
        }
        if(corners.length){
          const xs=corners.map(p=>p[0]),ys=corners.map(p=>p[1]);
          occupied.push([Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)]);
        }
      }
    }
  }
  function setChart(frame){
    needsLayout=true;showCars=false;visibleCourses.clear();
    const x=(frame.x-50)*87,z=(frame.y-50)*58,dx=frame.halfEast+650/frame.scale,dz=frame.halfSouth+1000/frame.scale;
    for(const [id,b] of Object.entries(HarbourSights.bounds)){
      const show=frame.scale>=.65&&x+dx>b.left&&x-dx<b.right&&z+dz>b.top&&z-dz<b.bottom;
      if(show)renderSite(id);
      if(groups.has(id))groups.get(id).style.display=show?'':'none';
      if(show&&HarbourSights.courses[id])visibleCourses.add(id);
      if(id==='ocean-park')showCars=show;
    }
    if(cableGroup){
      const b=cableData.bounds;
      cableShown=frame.scale>=.65&&x+dx>b.left&&x-dx<b.right&&z+dz>b.top&&z-dz<b.bottom;
      cableGroup.style.display=cableShown?'':'none';
      if(!cableShown)for(const pin of cablePins)pin.node.hidden=true;
    }
  }
  function layoutCable(w,h,project,show=cableShown){
    if(!cablePins.length||!w||!h)return;
    const occupied=[];
    for(const {node,stop} of cablePins){
      if(!show){node.hidden=true;continue}
      const p=project(stop.point[0],stop.point[1],12);
      if(!p||p[0]<3||p[0]>w-3||p[1]<18||p[1]>h-6){node.hidden=true;continue}
      node.hidden=false;
      const width=node.offsetWidth||72,height=node.offsetHeight||16;
      const x=Math.max(3,Math.min(w-width-3,p[0]-width/2)),y=Math.max(2,p[1]-height-4);
      if(occupied.some(b=>x<b[2]&&x+width>b[0]&&y<b[3]&&y+height>b[1])){node.hidden=true;continue}
      occupied.push([x-3,y-2,x+width+3,y+height+2]);
      node.style.left=x+'px';node.style.top=y+'px';
    }
  }
  function draw(seconds){
    if(scene.dataset.orbit==='true')return;
    for(const id of visibleCourses)HarbourSights.horses(id,seconds,(n,x,z,angle)=>{
      runners.get(id)[n].setAttribute('transform','translate('+x.toFixed(1)+' '+z.toFixed(1)+') rotate('+(angle*180/Math.PI).toFixed(1)+')');
    });
    if(!showCars)return;
    HarbourSights.cabins(seconds,(line,n,i,t,x,z)=>{
      const node=cars[line*18+n];node.setAttribute('cx',x.toFixed(1));node.setAttribute('cy',z.toFixed(1));
    });
  }
  return {select,layout,setChart,draw,needsLayout:()=>needsLayout,layoutCable};
}
