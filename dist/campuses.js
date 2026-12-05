/* Campus positions use the same east/south metre grid as the roads and trains. */
const HarbourCampuses=(()=>{
  const places={
    cuhk:{name:'The Chinese University of Hong Kong',short:'CUHK',local:'香港中文大學',detail:'University Mall runs east from the University Library on the hillside above University station.'},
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
  return {places,buildingCampus};
})();

function createCampusGuide(scene){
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
    panel.hidden=!key;overlay.hidden=!!place&&!key;chart.hidden=!!place&&!key;
    scene.dataset.campusLabels=String(!overlay.hidden);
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
