/* Browse simulated passenger services and the stops served by each direction. */
const HarbourTransitGuide=(()=>{
  'use strict';
  const R=typeof module==='undefined'?HarbourRail:require('./rail.js');
  const places={},modes=Object.keys(R.lines);
  const id=(mode,key,stop)=>'transit-'+mode+(key?'-'+R.slug(key):'')+(stop?'-stop-'+stop.toLowerCase():'');
  const forMode=mode=>R.services.filter(s=>s.mode===mode);
  const keys=mode=>[...new Set(forMode(mode).map(s=>s.key))].sort((a,b)=>a.localeCompare(b,'en',{numeric:true}));
  const stopIds=ss=>[...new Set(ss.flatMap(s=>s.stops.map(([c])=>c)))];
  const stopLabel=c=>R.stops[c][0]+(R.stops[c][4]?' · '+R.stops[c][4]:'');
  for(const mode of modes){
    for(const key of [null,...keys(mode)]){
      const services=forMode(mode).filter(s=>!key||s.key===key),ids=stopIds(services);
      const points=ids.map(c=>R.stops[c][3]),xs=points.map(p=>p[0]),zs=points.map(p=>p[1]);
      const l=Math.min(...xs),r=Math.max(...xs),t=Math.min(...zs),b=Math.max(...zs);
      const base={transit:true,mode,serviceKey:key,detail:''},zoom=Math.min(2.5,6500/(r-l||1),3900/(b-t||1));
      const name=key?(mode==='light'?'Light Rail '+key:key):R.lines[mode].name;
      places[id(mode,key)]={...base,name,x:50+(l+r)/174,y:50+(t+b)/116,zoom,detailZoom:zoom,overview:true};
      for(const code of ids){
        const [x,z]=R.stops[code][3];
        places[id(mode,key,code)]={...base,name:stopLabel(code),transitStop:code,x:50+x/87,y:50+z/58,
          zoom:8,detailZoom:9,bearing:12,tilt:43};
      }
    }
  }
  const trainIds={tung:'tung-chung-train',express:'airport-express-train'};
  for(const [mode,key] of Object.entries(trainIds)){
    const common=places[id(mode)];
    places[key]={trainMode:mode,x:common.x,y:common.y,zoom:28,detailZoom:28,bearing:0,tilt:62,
      name:mode==='tung'?'Tung Chung Line train':'Airport Express train',
      detail:mode==='tung'?'Eight silver cars with five pairs of doors on each side.':'Seven blue passenger cars and a baggage car at the Hong Kong end.'};
  }
  function init(finder,jump){
    const root=document.getElementById('transit-guide'),overlay=document.getElementById('transit-overlay');
    const main=document.createElement('optgroup');main.label='Moving rail services';
    for(const key of Object.values(trainIds))main.append(new Option(places[key].name,key));
    for(const mode of modes)main.append(new Option(R.lines[mode].name,id(mode)));
    finder.insertBefore(main,finder.querySelector('optgroup[label="Rail stations"]'));
    const svg=(tag,attrs)=>{
      const el=document.createElementNS('http://www.w3.org/2000/svg',tag);
      for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);
      overlay.append(el);return el;
    };
    let active=null,staticPaths=[],stops=[],vehicles=[],project=null,width=0,height=0,signature='',lastTime=-1,board=null;
    function show(place){
      active=place?.transit?place:null;project=null;signature='';lastTime=-1;
      root.replaceChildren();overlay.replaceChildren();staticPaths=[];stops=[];vehicles=[];board=null;root.hidden=!active;
      document.getElementById('scene').dataset.transit=String(!!active);
      if(!active)return;
      const {mode,serviceKey,transitStop}=active,colour=R.lines[mode].stripe;
      const services=forMode(mode).filter(s=>(!serviceKey||s.key===serviceKey)&&(!s.race||serviceKey===s.key||transitStop==='RAC'));
      const title=document.createElement('strong');title.textContent=active.name;root.append(title);
      function picker(label,options,value){
        const wrap=document.createElement('label'),select=document.createElement('select');
        wrap.append(document.createTextNode(label),select);select.dataset.field=label;
        for(const [text,key] of options)select.append(new Option(text,key));
        select.value=value;select.onchange=()=>{jump(select.value);root.querySelector('[data-field="'+label+'"]')?.focus({preventScroll:true})};
        root.append(wrap);
      }
      if(trainIds[mode]){
        const key=trainIds[mode],link=document.createElement('button');
        link.type='button';link.textContent=places[key].name;link.onclick=()=>jump(key);root.append(link);
      }
      picker('Rail system',modes.map(m=>[R.lines[m].name,id(m)]),id(mode));
      picker('Service',[['All services',id(mode)],...keys(mode).map(k=>[k,id(mode,k)])],id(mode,serviceKey));
      const ids=stopIds(serviceKey?services:forMode(mode));
      picker('Stop',[['Whole route',id(mode,serviceKey)],...ids.map(c=>[stopLabel(c),id(mode,serviceKey,c)])],id(mode,serviceKey,transitStop));
      const note=document.createElement('small');
      note.textContent='Moving dots show simulated vehicles. Dashed rings mark underground trains.';root.append(note);
      if(serviceKey==='Race-day branch'||serviceKey==='751P'){
        const special=document.createElement('small');special.textContent=serviceKey==='751P'?'Peak-hour service demonstration.':'Race-day service demonstration.';root.append(special);
      }
      if(transitStop&&(serviceKey||mode==='light'||mode==='tram')){board=document.createElement('span');root.append(board)}
      const ways=new Set(services.flatMap(s=>s.ways.map(Math.abs)));
      for(const kind of [0,1,2]){
        const paths=[...ways].map(w=>R.paths[w-1]).filter(p=>p.kind===kind).map(p=>p.points);
        if(paths.length)staticPaths.push({paths,node:svg('path',{class:'service-track'+(kind===2?' tunnel':''),stroke:colour})});
      }
      const terminals=new Set(services.flatMap(s=>[s.stops[0][0],s.stops.at(-1)[0]]));
      const interchanges=new Set(['TAW','HUH','KAT','NAC','SHS','YUL','lr-SHL','lr-YLL','lr-TSL']);
      for(const c of ids){
        const node=svg('circle',{r:transitStop===c?4:2.5,class:'service-stop',stroke:colour,'data-stop':c});
        const title=document.createElementNS(node.namespaceURI,'title');title.textContent=stopLabel(c);node.append(title);
        const label=svg('text',{class:'service-label'});
        label.textContent=R.stops[c][0].replace(/ Terminus$/,'');
        stops.push({node,label,id:c,point:R.stops[c][3],priority:terminals.has(c)?2:interchanges.has(c)?1:0});
      }
      stops.sort((a,b)=>b.priority-a.priority);
      for(const train of R.trains){
        if(train.plan.key!==mode||serviceKey&&train.plan.legs[0].key!==serviceKey||!R.operating(train))continue;
        vehicles.push({train,node:svg('circle',{class:'service-vehicle',r:transitStop?4.5:3.4,stroke:colour})});
      }
    }
    overlay.onclick=e=>{const code=e.target.dataset.stop;if(code&&active)jump(id(active.mode,active.serviceKey,code))};
    function locate(node,p){
      const visible=p&&p[0]>=-5&&p[0]<=width+5&&p[1]>=-5&&p[1]<=height+5;
      node.style.display=visible?'':'none';
      if(visible){node.setAttribute('cx',p[0].toFixed(1));node.setAttribute('cy',p[1].toFixed(1))}
      return visible;
    }
    function draw(token,w,h,projection){
      if(!active||!w||!h||token===signature)return;
      signature=token;project=projection;width=w;height=h;lastTime=-1;
      overlay.setAttribute('viewBox','0 0 '+w+' '+h);
      for(const {paths,node} of staticPaths){
        let d='';
        for(const path of paths){
          let prev=null,joined=false;
          for(const point of path){
            const p=project(point);
            if(prev&&p&&!(prev[0]<-8&&p[0]<-8||prev[0]>w+8&&p[0]>w+8||prev[1]<-8&&p[1]<-8||prev[1]>h+8&&p[1]>h+8)){
              if(!joined)d+='M'+prev[0].toFixed(1)+','+prev[1].toFixed(1);
              d+='L'+p[0].toFixed(1)+','+p[1].toFixed(1);joined=true;
            }else joined=false;
            prev=p;
          }
        }
        node.setAttribute('d',d);
      }
      const boxes=[],names=new Set(),budget=w<500?6:12;
      for(const {node,label,id,point} of stops){
        const p=project(point);
        label.style.visibility='hidden';
        if(!locate(node,p)||id===active.transitStop||boxes.length>=budget||names.has(label.textContent))continue;
        const x=p[0]+5,y=p[1]-5,len=label.getComputedTextLength()||Array.from(label.textContent).length*7;
        if(x<2||x+len+3>w||y<15||y>h-2)continue;
        if(boxes.some(b=>x<b[1]+6&&x+len>b[0]-6&&Math.abs(y-b[2])<16))continue;
        label.setAttribute('x',x.toFixed(1));label.setAttribute('y',y.toFixed(1));
        label.style.visibility='visible';boxes.push([x,x+len,y]);names.add(label.textContent);
      }
    }
    function tick(time){
      if(!active||!project||lastTime>=0&&Math.abs(time-lastTime)<.075)return;
      lastTime=time;
      for(const {train,node} of vehicles){
        const state=R.state(train,time),p=R.point(state.phase.track,state.d);
        if(locate(node,project([p.x,p.z,p.lift]))){
          node.setAttribute('fill',p.kind===2||active.transitStop?'none':R.lines[active.mode].stripe);
          node.setAttribute('stroke-dasharray',p.kind===2?'2 2':'none');
        }
      }
      if(board){
        const next=R.nextAt(active.transitStop,time,active.mode,active.serviceKey);
        const direction=next&&(next.circular?'Circular service':next.terminates?'Terminates here':'towards '+next.dest);
        const message=next?(next.at?'At the platform':'Next vehicle in '+next.seconds+' s')+' · '+direction:'';
        if(board.dataset.message!==message){board.dataset.message=message;board.textContent=message}
      }
    }
    return {show,draw,tick};
  }
  return {places,init,id,keys,trainIds};
})();
if(typeof module!=='undefined')module.exports=HarbourTransitGuide;
