/* Vector train symbols stay sharp as the north-up chart zooms. */
function createRailView(svg,status,onTick){
  const R=HarbourRail;
  function add(tag,attrs,parent=svg){
    const el=document.createElementNS('http://www.w3.org/2000/svg',tag);
    for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);
    parent.appendChild(el);return el;
  }
  const defs=add('defs',{});
  for(const [key,line] of Object.entries(R.lines)){
    const types=['front','rear','middle'];
    if(key==='express')types.push('front-baggage','rear-baggage');
    for(const cab of types){
      const shape=add('g',{id:'rail-'+key+'-'+cab},defs);
      if(key==='tram'){
        // Roof plan, front windscreen and trailing trolley pole; not the Peak Tram.
        add('rect',{x:-.49,y:-.5,width:.98,height:1,rx:.075,fill:'#194935'},shape);
        add('rect',{x:-.42,y:-.40,width:.84,height:.80,rx:.07,fill:'#f9e9bb'},shape);
        add('path',{d:'M.34 -.35L.44 -.29V.29L.34 .35Z',fill:'#294954'},shape);
        add('path',{d:'M.15 0L-.39 -.13',fill:'none',stroke:'#354246','stroke-width':.05,'stroke-linecap':'round'},shape);
        add('circle',{cx:.15,cy:0,r:.065,fill:'#48695f'},shape);
        continue;
      }
      if(line.stock){
        const end=cab!=='middle',blue=key==='express',bag=cab.endsWith('-baggage');
        const stock=add('g',{transform:cab.startsWith('rear')?'scale(-1 1)':'scale(1)'},shape);
        add('path',{d:end?'M-.49 -.49H.32Q.5 -.46 .5 -.28V.28Q.5 .46 .32 .49H-.49Z':'M-.49 -.49H.49V.49H-.49Z',
          fill:blue?'#2879ad':'#a9b5b9'},stock);
        const limit=end?.33:.48,doors=blue&&!bag?2:5;
        for(const side of [-1,1]){
          add('rect',{x:-.48,y:side>0?.39:-.49,width:limit+.48,height:.10,fill:blue?'#32aeac':'#ae3545'},stock);
          const span=(limit+.48)/doors;
          for(let d=0;d<doors;d++){
            const x=-.48+d*span;
            add('rect',{x:x+.012,y:side>0?.31:-.43,width:span-.025,height:.12,fill:bag?'#3c88b4':'#365967'},stock);
            add('rect',{x:x+span*.49,y:side>0?.33:-.49,width:bag?.023:.015,height:.16,fill:'#88999e'},stock);
          }
        }
        add('rect',{x:-.48,y:-.31,width:limit+.48,height:.62,fill:'#c4cccd'},stock);
        add('rect',{x:-.27,y:-.17,width:.39,height:.34,rx:.028,fill:'#88999c'},stock);
        if(end){
          add('path',{d:'M.33 -.42L.445 -.32Q.48 0 .445 .32L.33 .42Z',fill:'#203b49'},stock);
          add('path',{d:'M.475 -.22V-.12M.475 .12V.22',stroke:cab.startsWith('front')?'#fff2b5':'#d87570','stroke-width':.025},stock);
        }
        continue;
      }
      add('rect',{x:-.5,y:-.5,width:1,height:1,rx:.1,fill:'#233e4d'},shape);
      add('rect',{x:-.47,y:-.38,width:.94,height:.76,rx:.07,fill:'#f3f3df'},shape);
      add('rect',{x:-.46,y:.18,width:.92,height:.17,fill:line.stripe},shape);
      add('rect',{x:-.2,y:-.17,width:.34,height:.23,rx:.04,fill:'#90a3a5'},shape);
      if(cab!=='middle'){
        const front=cab==='front';
        add('rect',{x:front?.29:-.44,y:-.34,width:.15,height:.62,rx:.04,fill:'#204450'},shape);
        add('rect',{x:front?.44:-.49,y:-.27,width:.05,height:.47,fill:front?'#ffe58a':'#e56753'},shape);
      }
    }
  }
  // Landside street tracks: only narrow grooves and steel heads, leaving the
  // map's road showing between them. HK Tramways gauge is 1.067 m (TD digest).
  const tramRails=[];
  function railPair(points){
    const p=points.filter(([x,z],i)=>!i||x!==points[i-1][0]||z!==points[i-1][1]);
    if(p.length<2)return;
    const normals=p.slice(1).map(([x,z],i)=>{
      const dx=x-p[i][0],dz=z-p[i][1],m=Math.hypot(dx,dz);return [-dz/m,dx/m];
    });
    for(const side of [-1,1]){
      const q=p.map(([x,z],i)=>{
        const a=normals[Math.max(0,i-1)],b=normals[Math.min(i,normals.length-1)];
        const dot=a[0]*b[0]+a[1]*b[1],edge=.567*side;
        // Cap acute mitres and handle reverse-digitized seams without spikes.
        const m=Math.max(.5,1+dot);
        const nx=dot<-.98?b[0]:(a[0]+b[0])/m,nz=dot<-.98?b[1]:(a[1]+b[1])/m;
        return (x+edge*nx).toFixed(3)+','+(z+edge*nz).toFixed(3);
      });tramRails.push('M'+q.join('L'));
    }
  }
  const inks=new Map(),units=[];
  for(const {mode,kind,points} of R.surfacePaths){
    if(mode==='tram'&&kind!==2){railPair(points);continue}
    const key=mode+'/'+kind;if(!inks.has(key))inks.set(key,[]);
    inks.get(key).push('M'+points.map(([x,z])=>x+','+z).join('L'));
  }
  for(const [key,parts] of inks){
    const [mode,kind]=key.split('/');
    add('path',{d:parts.join(''),fill:'none',stroke:R.lines[mode].stripe,'stroke-width':mode==='tram'?3:5,
      'stroke-dasharray':kind==='2'?'14 16':'none',opacity:kind==='2'?'.3':'.73'});
  }
  if(tramRails.length){
    const d=tramRails.join(''),base={d,fill:'none','stroke-linecap':'round','stroke-linejoin':'round'};
    add('path',{...base,'data-tram-track':'grooves',stroke:'#515856','stroke-width':.30});
    add('path',{...base,'data-tram-track':'railheads',stroke:'#a6adaa','stroke-width':.067});
  }
  const panel=document.getElementById('platform-panel'),platform=document.getElementById('platform-view');
  const stock=add('defs',{},platform);
  for(const [key,line] of Object.entries(R.lines)){
    for(const end of ['cab','coach']){
      const shape=add('g',{id:'side-'+key+'-'+end},stock);
      add('rect',{x:-10.9,y:-7.6,width:21.8,height:6.7,rx:end==='cab'?1.7:.6,fill:'#e6eae2',stroke:'#53686c','stroke-width':.45},shape);
      add('rect',{x:-10.2,y:-6.6,width:20.3,height:2.55,rx:.4,fill:'#344f5b'},shape);
      add('path',{d:'M-10.6 -3.1h21.2',stroke:line.stripe,'stroke-width':1.15},shape);
      for(const x of [-7,-2.5,2,6.5]){
        add('rect',{x:x-.5,y:-6.5,width:1.4,height:5.3,fill:'#a9b9b6'},shape);
        add('rect',{class:'open-doors',x:x-.6,y:-6.5,width:1.65,height:5.3,fill:'#233e40'},shape);
      }
      add('path',{d:'M-7 -.65h3m8 0h3',stroke:'#253e40','stroke-width':1.2},shape);
      if(end==='cab')add('path',{d:'M8.4 -6.7h1.4l.7 2.9H8.4z',fill:'#244657'},shape);
    }
  }
  const consists=new Map();
  function consist(t){
    if(consists.has(t))return consists.get(t);
    const group=add('g',{display:'none'},document.getElementById('platform-near'));
    const count=R.lines[t.plan.key].cars;
    for(let i=0;i<count;i++){
      const offset=((count-1)/2-i)*23, cab=i===0||i===count-1;
      add('use',{href:'#side-'+t.plan.key+'-'+(cab?'cab':'coach'),
        transform:'translate('+offset+' 0)'+(i===count-1?' scale(-1 1)':'')},group);
    }
    consists.set(t,group);return group;
  }
  let width=13,station=null,lastUpdate=-1,lastPlatform=-1,lastMessage='',view=null,stationLine=null;
  function drawPlatform(seconds){
    R.trains.forEach((train,i)=>{
      const key=train.plan.key;
      if((key!=='east'&&key!=='tuen')||stationLine&&stationLine!==key||!R.operating(train)){
        consists.get(train)?.setAttribute('display','none');return;
      }
      const run=R.state(train,seconds),phase=run.phase;
      const stop=phase.track.stops[station],sign=phase.direction?-1:1;
      const offset=(run.d-stop)*sign;
      if(stop===undefined||Math.abs(offset)>305){consists.get(train)?.setAttribute('display','none');return}
      const node=consist(train);
      const far=phase.direction===1&&station!=='Wu Kai Sha'&&station!=='Tuen Mun';
      const row=document.getElementById(far?'platform-far':'platform-near');
      if(node.parentNode!==row)row.appendChild(node);
      node.removeAttribute('display');
      node.setAttribute('transform','translate('+offset.toFixed(1)+' '+(far?24:38)+') scale('+sign+' 1)');
      node.setAttribute('opacity',far?'.86':'1');
      node.classList.toggle('boarding',!!phase.dwell&&phase.station===station&&run.t-phase.at>1&&run.remain>2);
    });
  }
  function zoom(scale,pixelsPerMetre,x,z,radius){
    view={x,z,scale,radius:radius+130};
    width=Math.min(32,Math.max(8,(1.7+scale*.44)/pixelsPerMetre));
  }
  function draw(seconds){
    let used=0;
    if(view&&view.scale>=.7)for(const train of R.trains){
      if(!R.operating(train))continue;
      const run=R.state(train,seconds),centre=R.point(run.phase.track,run.d);
      if(Math.hypot(centre.x-view.x,centre.z-view.z)>view.radius)continue;
      const key=train.plan.key,n=R.lines[key].cars;
      for(let j=0;j<n;j++){
        const p=R.car(train,run,j);if(!p)continue;
        const node=units[used]||(units[used]=add('use',{}));used++;
        node.removeAttribute('display');
        node.setAttribute('href','#rail-'+key+'-'+(j===0?'front':j===n-1?'rear':'middle')+(p.baggage?'-baggage':''));
        const symbolWidth=R.lines[key].stock?Math.max(3.1,width*.42):key==='tram'?Math.min(9,Math.max(2.1,width*.36)):width;
        const symbolLength=key==='tram'?Math.max(p.length,3.7*symbolWidth):p.length;
        node.setAttribute('transform','translate('+p.x.toFixed(1)+' '+p.z.toFixed(1)+') rotate('+
          (p.angle*180/Math.PI).toFixed(1)+') scale('+symbolLength.toFixed(2)+' '+symbolWidth.toFixed(1)+')');
      }
    }
    for(let i=used;i<units.length;i++)units[i].setAttribute('display','none');
  }
  function report(seconds,playing,force=false){
    onTick(seconds);
    if(!station)return;
    if(force||seconds-lastPlatform>=.075){drawPlatform(seconds);lastPlatform=seconds}
    if(!force&&seconds-lastUpdate<.33)return;
    lastUpdate=seconds;
    const next=R.nextAt(station,seconds,stationLine);if(!next)return;
    const direction=next.circular?'Circular service':next.terminates?'Terminates here':'towards '+next.dest;
    const terminus=station==='Wu Kai Sha'||station==='Tuen Mun';
    const message=(playing?'':'Scenery paused · ')+(next.at?
      (terminus?'At the terminus':'At the platform')+' · '+(terminus?'turns back':direction):
      'Next train in '+next.seconds+' s · '+direction);
    if(message!==lastMessage){status.textContent=message;lastMessage=message}
  }
  function select(name,seconds,playing,line){
    stationLine=line;
    station=name;panel.hidden=status.hidden=!name;lastMessage='';lastUpdate=lastPlatform=-1;
    if(name)platform.setAttribute('aria-label','Side view of trains at '+name+' station');
    if(name)report(seconds,playing,true);
  }
  return {zoom,draw,report,select};
}
