/* Passenger station guide shared by the chart, terrain camera and place finder. */
const HarbourMtr=(()=>{
  'use strict';
  const {stations,lines}=typeof module==='undefined'?HarbourMtrData:require('./mtr-data.js');
  const {landmarks}=typeof module==='undefined'?HarbourStationAreas:require('./station-areas.js');
  const routes={
    EAL:['East Rail Line','#419dc5'],TML:['Tuen Ma Line','#99643b'],KTL:['Kwun Tong Line','#248542'],
    TWL:['Tsuen Wan Line','#d32e32'],ISL:['Island Line','#1974ac'],TKL:['Tseung Kwan O Line','#8055a6'],
    TCL:['Tung Chung Line','#ce7225'],SIL:['South Island Line','#779b20'],
    DRL:['Disneyland Resort Line','#cd6194'],AEL:['Airport Express','#137f79']
  };
  const legacy={UNI:'university',TAP:'market',HEO:'heng',MOS:'mos',WKS:'wks'};
  const id=(line,code)=>code&&legacy[code]||'mtr-'+line.toLowerCase()+(code?'-'+code.toLowerCase():'');
  const served={},neighbours={},places={};
  const walk={HOK:'CEN',CEN:'HOK',TST:'ETS',ETS:'TST'};
  const notes={
    RAC:'Racecourse is served on race days. These trains run via Racecourse between Sha Tin and University.',
    SHS:'Northbound East Rail trains continue to either Lo Wu or Lok Ma Chau.',
    TKO:'The line branches here for Po Lam via Hang Hau, or for LOHAS Park.'
  };
  function overview(name,points,extra){
    const xs=points.map(p=>p[0]),zs=points.map(p=>p[1]);
    const l=Math.min(...xs),r=Math.max(...xs),t=Math.min(...zs),b=Math.max(...zs);
    const zoom=Math.min(2.5,6800/(r-l),4000/(b-t));
    return {name,x:50+(l+r)/174,y:50+(t+b)/116,overview:true,rail:true,zoom,detailZoom:zoom,detail:'',...extra};
  }
  for(const [line,data] of Object.entries(lines)){
    const codes=[...new Set(data.branches.flat())],name=routes[line][0];
    places[id(line)]=overview(name,codes.map(c=>stations[c].point),{railLine:line});
    neighbours[line]={};
    for(const code of codes){
      (served[code]??=[]).push(line);
      const links=new Set();
      for(const branch of data.branches){
        const at=branch.indexOf(code);
        if(at>=0)for(const n of [branch[at-1],branch[at+1]])if(n)links.add(n);
      }
      neighbours[line][code]=[...links];
      const station=stations[code],[x,z]=station.point;
      places[id(line,code)]={rail:true,railLine:line,railStop:code,name:station.en+' station',
        x:50+x/87,y:50+z/58,zoom:7,detailZoom:5,bearing:15,tilt:47,detail:notes[code]||''};
    }
  }
  places['mtr-network']=overview('MTR network',Object.values(stations).map(s=>s.point),{});

  function init(finder,jump){
    const root=document.getElementById('mtr-guide'),overlay=document.getElementById('mtr-overlay');
    const old=finder.querySelector('optgroup[label="Rail stations"]');
    const groups=document.createDocumentFragment();
    groups.append(new Option('MTR network','mtr-network'));
    for(const [line,[name]] of Object.entries(routes)){
      const group=document.createElement('optgroup');group.label=name;
      group.append(new Option(name,id(line)));
      for(const code of Object.keys(neighbours[line]))group.append(new Option(stations[code].en,id(line,code)));
      groups.append(group);
    }
    old.replaceWith(groups);
    const svg=(tag,attrs,parent=overlay)=>{
      const node=document.createElementNS('http://www.w3.org/2000/svg',tag);
      for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v);
      parent.append(node);return node;
    };
    let paths=[],markers=[],active=null,lastView='';
    function show(place){
      active=place?.rail?place:null;lastView='';paths=[];markers=[];
      document.getElementById('scene').dataset.mtr=String(!!active);
      overlay.replaceChildren();root.replaceChildren();root.hidden=!active;
      if(!active)return;
      const line=place.railLine,code=place.railStop,station=stations[code];
      const heading=document.createElement('strong');heading.tabIndex=-1;
      heading.textContent=place.railBuilding?station.en+' station':place.name;root.append(heading);
      const row=(label,items)=>{
        if(!items.length)return;
        const group=document.createElement('div'),caption=document.createElement('span');
        group.className='mtr-links';caption.textContent=label;group.append(caption);
        for(const [text,key,colour] of items){
          const link=document.createElement('button');link.type='button';link.textContent=text;
          if(colour)link.style.setProperty('--line-colour',colour);
          link.onclick=()=>{jump(key);root.querySelector('strong')?.focus({preventScroll:true})};
          group.append(link);
        }
        root.append(group);
      };
      const routeButton=k=>[routes[k][0],id(k),routes[k][1]];
      const moving={EAL:'east',TML:'tuen',TCL:'tung',AEL:'express'};
      if(!line||moving[line]){
        const modes=line?[moving[line]]:Object.keys(HarbourRail.lines);
        const trainId=HarbourTransitGuide.trainIds[moving[line]];
        if(trainId)row('Watch train',[[HarbourTransitGuide.places[trainId].name,trainId]]);
        row('Watch vehicles',modes.map(mode=>[HarbourRail.lines[mode].name,
          HarbourTransitGuide.id(mode,null,code),HarbourRail.lines[mode].stripe]));
      }
      if(station){
        const track=document.createElement('span');track.className='mtr-track-note';
        const setting={tunnel:'Underground track',viaduct:'Elevated track',surface:'Surface track'}[lines[line].setting[code]];
        track.textContent=line==='EAL'?setting+' · Nine-car trains':line==='TML'?setting+' · Eight-car trains':setting;
        root.append(track);
        row('Line',[routeButton(line)]);
        row('Adjacent stations',neighbours[line][code].map(n=>[stations[n].en,id(line,n)]));
        row('Change lines',served[code].filter(k=>k!==line).map(k=>[routes[k][0],id(k,code),routes[k][1]]));
        if(walk[code])row('Walking interchange',[[stations[walk[code]].en,id(served[walk[code]][0],walk[code])]]);
        if(station.exits.length){
          const label=document.createElement('label'),picker=document.createElement('select');
          label.className='mtr-exit-picker';label.append(document.createTextNode('Mapped exits'));
          picker.append(new Option('Station centre',''));
          for(const ref of new Set(station.exits.map(e=>e[0])))picker.append(new Option(ref,ref));
          picker.value=place.railExit||'';
          picker.onchange=()=>{
            jump(id(line,code),picker.value);root.querySelector('.mtr-exit-picker select')?.focus({preventScroll:true});
          };
          label.append(picker);root.append(label);
        }
        if(landmarks[code]?.length){
          const label=document.createElement('label'),picker=document.createElement('select');
          label.className='mtr-building-picker';label.append(document.createTextNode('Nearby buildings'));
          picker.append(new Option('Station centre',''));
          for(const building of landmarks[code])picker.append(new Option(building.en,building.en));
          picker.value=place.railBuilding?.en||'';
          picker.onchange=()=>{
            jump(id(line,code),null,picker.value);root.querySelector('.mtr-building-picker select')?.focus({preventScroll:true});
          };
          label.append(picker);root.append(label);
        }
        const layout=document.createElement('a');layout.textContent='Official station layout (PDF)';
        layout.href='https://www.mtr.com.hk/archive/ch/services/layouts/'+code.toLowerCase()+'.pdf';
        layout.target='_blank';layout.rel='noopener';root.append(layout);
      }else if(!line)row('Choose a line',Object.keys(routes).map(routeButton));
      else{
        const stationButtons=codes=>codes.map(c=>[stations[c].en,id(line,c)]);
        const branches=lines[line].branches;
        row('Stations',stationButtons(branches[0]));
        if(line==='EAL'){
          row('Lok Ma Chau branch',stationButtons(['SHS','LMC']));
          row('Race-day branch',stationButtons(['SHT','RAC','UNI']));
        }
        if(line==='TKL')row('LOHAS Park branch',stationButtons(['TKO','LHP']));
      }
      const legend=document.createElement('small');legend.textContent='Dashed track is underground.';root.append(legend);
      const visible=line?[line]:Object.keys(routes);
      if(station?.outline)paths.push({parts:station.outline,node:svg('path',{class:'mtr-footprint','fill-rule':'evenodd'})});
      for(const key of visible){
        const data=lines[key],ink=routes[key][1];
        for(const kind of ['surface','viaduct','tunnel']){
          const parts=data.paths.filter(p=>p[0]===kind).map(p=>p[1]);
          if(parts.length)paths.push({parts,node:svg('path',{class:'mtr-track '+kind,stroke:ink})});
        }
        if(station)for(const points of data.platforms[code]||[]){
          const closed=points[0].join()===points.at(-1).join();
          paths.push({parts:[points],node:svg('path',{class:'mtr-platform',fill:closed?'#dec8a4':'none'})});
        }
      }
      const codes=line?Object.keys(neighbours[line]):Object.keys(stations);
      for(const c of codes){
        const key=line||served[c][0],stop=stations[c];
        const g=svg('g',{'data-rail-jump':id(key,c),class:'mtr-stop'});
        svg('circle',{r:10,fill:'transparent'},g);
        svg('circle',{r:served[c].length>1?4.3:3.3,fill:'#fffbeb',stroke:routes[key][1],'stroke-width':2},g);
        if(served[c].length>1)svg('circle',{r:1.5,fill:'#263e3c'},g);
        const label=svg('text',{x:7,y:-5},g);label.textContent=stop.en;
        markers.push({point:stop.point,node:g,label,code:c});
      }
      if(station)for(const [ref,x,z] of station.exits){
        const g=svg('g',{class:'mtr-exit'}),label=svg('text',{'text-anchor':'middle',y:3},g);
        g.insertBefore(svg('rect',{x:-8,y:-6,width:16,height:12,rx:2},g),label);label.textContent=ref;
        markers.push({point:[x,z],node:g,exit:ref});
      }
    }
    function draw(signature,width,height,project){
      if(!active||signature===lastView||!width||!height)return;
      lastView=signature;overlay.setAttribute('viewBox','0 0 '+width+' '+height);
      for(const {node,parts} of paths){
        const polygon=node.classList.contains('mtr-footprint')||node.getAttribute('fill')==='#dec8a4';
        let d='';
        for(const part of parts){
          let prev=null,joined=false;
          for(const point of part){
            const p=project(point);
            if(prev&&p&&(polygon||!(prev[0]<-12&&p[0]<-12||prev[0]>width+12&&p[0]>width+12||
                          prev[1]<-12&&p[1]<-12||prev[1]>height+12&&p[1]>height+12))){
              if(!joined)d+='M'+prev[0].toFixed(1)+','+prev[1].toFixed(1);
              d+='L'+p[0].toFixed(1)+','+p[1].toFixed(1);joined=true;
            }else joined=false;
            prev=p;
          }
        }
        node.setAttribute('d',d);
      }
      const occupied=[],exits=[];
      for(const {point,node,label,code,exit} of markers){
        const p=project(point),visible=p&&p[0]>=2&&p[0]<width-2&&p[1]>=2&&p[1]<height-2;
        node.style.display=visible?'':'none';
        if(!visible)continue;
        const [x,y]=p;node.setAttribute('transform','translate('+x.toFixed(1)+' '+y.toFixed(1)+')');
        if(exit){
          const close=exits.some(p=>Math.abs(p[0]-x)<16&&Math.abs(p[1]-y)<12);
          if((active.railExit&&active.railExit!==exit)||(!active.railExit&&close))node.style.display='none';
          else exits.push(p);
          continue;
        }
        const w=label.textContent.length*(document.documentElement.lang.startsWith('zh')?11:6.3);
        const showLabel=code!==active.railStop&&x+w+10<width&&y>17&&
          !occupied.some(([from,to,at])=>x+7<to&&x+w+10>from&&Math.abs(y-at)<16);
        label.style.display=showLabel?'':'none';
        if(showLabel)occupied.push([x+4,x+w+12,y]);
      }
    }
    overlay.onclick=e=>{const stop=e.target.closest('[data-rail-jump]');if(stop)jump(stop.dataset.railJump)};
    document.getElementById('mtr-open').onclick=()=>jump('mtr-network');
    return {show,draw};
  }
  return {stations,lines,routes,served,neighbours,id,places,init};
})();
if(typeof module!=='undefined')module.exports=HarbourMtr;
