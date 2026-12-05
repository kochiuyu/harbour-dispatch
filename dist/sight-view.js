/* Shared landmark finder for the chart and terrain. */
function createSightGuide(scene,finder,jump){
  const el=id=>document.getElementById(id),guide=el('sight-guide'),siteMenu=el('sight-site'),stopMenu=el('sight-stop');
  const layer=el('sight-labels'),chart=el('sight-chart'),sources={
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
  const built=new Set(),groups=new Map(),cars=[];
  let selected=null,labels=[],showCars=false,needsLayout=true;
  function renderSite(id){
    if(built.has(id))return;
    const g=HarbourSightArt.chart(chart,id);groups.set(id,g);built.add(id);
    if(id!=='ocean-park')return;
    for(let i=0;i<HarbourSights.cables.length*18;i++){
      const node=document.createElementNS('http://www.w3.org/2000/svg','circle');
      node.setAttribute('r','3.1');node.setAttribute('fill',['#b54d3f','#daa735','#367e8e','#ae6658'][i%4]);
      node.setAttribute('stroke','#f5ebd6');node.setAttribute('stroke-width','1');g.append(node);cars.push(node);
    }
  }
  function select(p){
    needsLayout=true;selected=p?.sight?p:null;guide.hidden=!selected;scene.dataset.sight=String(!!selected);
    layer.replaceChildren();labels=[];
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
    el('sight-source').href=sources[id];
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
    }
  }
  function setChart(frame){
    needsLayout=true;showCars=false;
    const x=(frame.x-50)*87,z=(frame.y-50)*58,dx=5000/frame.scale,dz=3900/frame.scale;
    for(const [id,b] of Object.entries(HarbourSights.bounds)){
      const show=frame.scale>=.65&&x+dx>b.left&&x-dx<b.right&&z+dz>b.top&&z-dz<b.bottom;
      if(show)renderSite(id);
      if(groups.has(id))groups.get(id).style.display=show?'':'none';
      if(id==='ocean-park')showCars=show;
    }
  }
  function draw(seconds){
    if(!showCars||scene.dataset.orbit==='true')return;
    HarbourSights.cabins(seconds,(line,n,i,t,x,z)=>{
      const node=cars[line*18+n];node.setAttribute('cx',x.toFixed(1));node.setAttribute('cy',z.toFixed(1));
    });
  }
  return {select,layout,setChart,draw,needsLayout:()=>needsLayout};
}
