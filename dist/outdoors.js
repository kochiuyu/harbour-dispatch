/* Cartographic details shared by the north-up chart and the relief model. */
const HarbourOutdoors = (() => {
  'use strict';
  const {trails,sites,peaks}=HarbourOutdoorData;
  const groundStyles={
    ground:{fill:'#90a18a',lift:.010},
    track:{fill:'#bd755c',lift:.020},
    pitch:{fill:'#71a578',lift:.028},
    swimming_pool:{fill:'#5eb8c3',lift:.030}
  };
  const trailInk=['#a44922','#554a9b'];
  const key=name=>'outdoor-'+name.toLowerCase().replaceAll(' ','-');
  const places={};
  const groups=[];
  const northNotes={
    'Lo Wu':'The Shenzhen River curves past Lo Wu, north of Sheung Shui.',
    'Lok Ma Chau':'Follow the river west from Lok Ma Chau towards the fish ponds and Deep Bay.',
    'Sha Tau Kok':'The eastern end of the land boundary meets Starling Inlet at Sha Tau Kok.',
    'Sheung Shui':'Sheung Shui lies between Tolo Harbour and the Shenzhen River.'
  };
  const districts=[
    {name:'Central',point:[-4658,16600],bearing:178,detail:'Two International Finance Centre stands by the ferry piers. The smaller blocks to its south run up the hillside.'},
    {name:'Admiralty',point:[-4068,17297],bearing:175,detail:'Look inland from the harbour towards the offices and podiums around Pacific Place.'},
    {name:'Wan Chai',point:[-3189,17182],bearing:175,detail:'Central Plaza rises behind the low waterfront buildings of the Convention and Exhibition Centre.'},
    {name:'Quarry Bay',point:[853,16349],bearing:155,detail:'One Taikoo Place and One Island East rise above the surrounding blocks in Quarry Bay.'},
    {name:'Tsim Sha Tsui',point:[-3739,15299],bearing:35,detail:'The Gateway towers line the western side of Tsim Sha Tsui above the Harbour City podiums.'},
    {name:'West Kowloon',point:[-4560,14598],bearing:25,detail:'The International Commerce Centre and the towers of The Cullinan stand above Kowloon Station.'},
    {name:'Kowloon Bay',point:[444,12768],bearing:50,detail:'Find the two Enterprise Square Five towers above the MegaBox podium.'},
    {name:'Kwun Tong',point:[2136,13603],bearing:35,detail:'The Millennium City buildings rise between Kwun Tong Road and the waterfront.'}
  ];
  const districtNames=new Set(districts.map(p=>p.name));
  let districtData=null,loadingDistricts=false,retryAfter=0,districtLayer;
  async function loadDistrictsNear(x,z,margin,redraw){
    if(districtData||loadingDistricts||Date.now()<retryAfter)return;
    if(!districts.some(p=>Math.abs(x-p.point[0])<margin+1700&&Math.abs(z-p.point[1])<margin+1700))return;
    loadingDistricts=true;
    try{
      const embedded=document.getElementById('offline-districts').textContent;
      let packet;
      if(embedded)packet=JSON.parse(embedded);
      else{
        const response=await fetch('cbd-buildings.json');
        if(!response.ok)throw Error('Buildings unavailable');
        packet=await response.json();
      }
      if(!Array.isArray(packet.tiles)||!Array.isArray(packet.chart))throw Error('Incomplete building data');
      districtData=packet;
    }catch{
      retryAfter=Date.now()+5000;
    }finally{
      loadingDistricts=false;
    }
    redraw();
  }
  function drawDistrictChart(){
    if(!districtData||districtLayer.childElementCount)return;
    const paths=document.createDocumentFragment();
    for(const [style,d] of districtData.chart){
      const path=document.createElementNS('http://www.w3.org/2000/svg','path');
      path.setAttribute('class',style);path.setAttribute('d',d);paths.appendChild(path);
    }
    districtLayer.appendChild(paths);
  }
  function group(label,features,zoom,detailZoom,describe){
    const options=[];
    for(const f of features){
      const id=key(f.name);
      places[id]={name:f.name,x:50+f.point[0]/87,y:50+f.point[1]/58,zoom,detailZoom,detail:describe(f)};
      options.push([id,f.name]);
    }
    groups.push({label,options});
  }
  const regionNotes={
    'Hong Kong Island':'Victoria Harbour lies to the north of Hong Kong Island. Stanley faces the South China Sea.',
    'Kowloon':'Follow the Kowloon waterfront from Tsim Sha Tsui in the west towards Kwun Tong in the east.',
    'New Territories':'The New Territories stretch from Tuen Mun in the west to the sheltered bays of Sai Kung in the east.',
    'Outlying islands':'Lantau, Cheung Chau and Lamma lie west of Hong Kong Island. Po Toi lies to its southeast and Tung Ping Chau is in Mirs Bay.'
  };
  const b=FlightView.bounds;
  places['hong-kong']={name:'All Hong Kong',overview:true,x:(b.west+b.east)/2,y:(b.north+b.south)/2,
    zoom:FlightView.overviewZoom,detailZoom:FlightView.overviewZoom,
    detail:'Explore Hong Kong Island, Kowloon, the New Territories and the outlying islands. Choose a place to look closer.'};
  group('Business districts',districts,6,3.5,f=>f.detail);
  for(const p of districts)places[key(p.name)].bearing=p.bearing;
  for(const [region,features] of Object.entries(HarbourNorth.regions)){
    group(region,features.filter(p=>!districtNames.has(p.name)),1.25,1.25,()=>regionNotes[region]);
  }
  group('Northern New Territories',HarbourNorth.places,3,3.5,f=>northNotes[f.name]);
  const bx=HarbourNorth.boundary.map(p=>p[0]),bz=HarbourNorth.boundary.map(p=>p[1]);
  places.boundary={name:'Shenzhen boundary',overview:true,x:50+(Math.min(...bx)+Math.max(...bx))/174,
    y:50+(Math.min(...bz)+Math.max(...bz))/116,zoom:.35,detailZoom:.35,
    detail:'Follow the dashed boundary from Deep Bay along the Shenzhen River and east to Sha Tau Kok.'};
  groups.at(-1).options.unshift(['boundary','Shenzhen boundary']);
  group('Hiking trails',trails,2.5,3.5,f=>f===trails[0]
    ?'Follow the ochre dashes around Pyramid Hill on the Ma On Shan ridge.'
    :'Follow the violet route across the slopes west of Grassy Hill.');
  group('Summits',peaks.filter(p=>p.name!=='Tai Mo Shan'),2,3,f=>'The triangle marks the mapped summit of '+f.name+'.');
  group('Sports grounds',sites,8,8,f=>{
    if(f===sites[0])return 'Look for the playing field inside Tai Po Sports Ground and the swimming pools immediately to its east.';
    if(f===sites[1])return 'The running track surrounds the playing field beside the Ma On Shan waterfront.';
    return 'The oval track and neighbouring courts mark Lingnan Stadium on the CUHK campus.';
  });

  const areaStyles=Object.keys(groundStyles);
  const areas=sites.flatMap(s=>s.areas).sort((a,b)=>areaStyles.indexOf(a.kind)-areaStyles.indexOf(b.kind));
  const pathD=points=>'M'+points.map(p=>p.join(',')).join('L');
  const length=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  function markings(area){
    if(!['pitch','swimming_pool'].includes(area.kind))return [];
    const ring=area.rings[0];
    // Only add standard markings to rectangular footprints of the right size.
    let a=ring[0],b=ring[1];
    for(let i=1;i<ring.length;i++)
      if(length(ring[i-1],ring[i])>length(a,b)){a=ring[i-1];b=ring[i]}
    const len=length(a,b);
    if(!len)return [];
    const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len;
    const along=ring.map(([x,z])=>dx*x+dz*z),across=ring.map(([x,z])=>-dz*x+dx*z);
    const u0=Math.min(...along),u1=Math.max(...along),v0=Math.min(...across),v1=Math.max(...across);
    const width=v1-v0,span=u1-u0;
    const twiceArea=ring.slice(1).reduce((s,p,i)=>s+ring[i][0]*p[1]-p[0]*ring[i][1],0);
    if(Math.abs(twiceArea)<1.86*span*width)return [];
    const local=(u,v)=>{
      u+=(u0+u1)/2;v+=(v0+v1)/2;
      return [u*dx-v*dz,u*dz+v*dx];
    };
    if(area.kind==='swimming_pool'){
      if(span<24||span>53||width<11||width>28)return [];
      const count=Math.round(width/2.5);
      return Array.from({length:count-1},(_,i)=>{
        const v=width*((i+1)/count-.5);
        return [local(-span/2+1,v),local(span/2-1,v)];
      });
    }
    if(span<88||span>122||width<51||width>82)return [];
    const end=span/2-1,side=width/2-1;
    const paths=[[local(0,-side),local(0,side)]];
    paths.push(Array.from({length:41},(_,i)=>local(9.15*Math.cos(i*Math.PI/20),9.15*Math.sin(i*Math.PI/20))));
    for(const sign of [-1,1]){
      paths.push([local(sign*end,-20.16),local(sign*(end-16.5),-20.16),
        local(sign*(end-16.5),20.16),local(sign*end,20.16)]);
    }
    return paths;
  }
  const details=areas.map(area=>({...area,lines:markings(area)}));

  const regionalPlaces=[...districts,...Object.values(HarbourNorth.regions).flat().filter(p=>!districtNames.has(p.name))];
  const mainLabels=['Hong Kong Island','Kowloon','Lantau Island','Tung Ping Chau','Sai Kung','Tuen Mun',
    'Po Toi','Lamma Island','Cheung Chau','Shenzhen'];
  const labels=[...regionalPlaces,...HarbourNorth.places,...HarbourNorth.labels]
    .sort((a,b)=>(mainLabels.includes(a.name)?mainLabels.indexOf(a.name):100)-(mainLabels.includes(b.name)?mainLabels.indexOf(b.name):100));
  const chartLabels=[];
  const labelWidths=new Map();
  let measure;
  function labelWidth(label){
    const title=label.textContent;
    if(!labelWidths.has(title)){
      if(!measure)measure=document.createElement('canvas').getContext('2d');
      measure.font='600 11px system-ui';
      labelWidths.set(title,Math.ceil(measure.measureText(title).width)+8);
    }
    return labelWidths.get(title);
  }
  function layoutLabels(view,width,height,selected){
    // The chart is north-up. Reserve actual label space at this viewport size.
    const occupied=[];
    for(const {place,node,label,id} of chartLabels){
      const x=(.5+(50+place.point[0]/87-view.x)*view.scale/100)*width;
      const y=(.5+(50+place.point[1]/58-view.y)*view.scale/100)*height;
      const w=labelWidth(label),flip=x+w>width,left=flip?x-w:x,right=flip?x:x+w;
      const hidden=id===selected || left<0 || right>width || y<18 || y>height ||
        (y<39&&(left<145||right>width-36)) ||
        occupied.some(([l,top,r])=>left<r && right>l && Math.abs(top-y)<17);
      node.style.display=hidden?'none':'';
      if(!hidden){
        label.setAttribute('text-anchor',flip?'end':'start');
        label.setAttribute('x',flip?-5:5);
        occupied.push([left-4,y,right+4]);
      }
    }
  }
  function init(chart,select){
    function element(name,attributes,parent=chart){
      const node=document.createElementNS('http://www.w3.org/2000/svg',name);
      for(const [key,value] of Object.entries(attributes))node.setAttribute(key,value);
      parent.appendChild(node);
      return node;
    }
    const originalGroups=select.querySelector('optgroup');
    select.insertBefore(new Option('All Hong Kong','hong-kong'),originalGroups);
    for(const {label,options} of groups){
      const group=document.createElement('optgroup');
      group.label=label;
      for(const [value,text] of options)group.appendChild(new Option(text,value));
      if(label==='Business districts'||label==='Northern New Territories'||Object.hasOwn(HarbourNorth.regions,label))select.insertBefore(group,originalGroups);
      else select.appendChild(group);
    }
    const north=document.getElementById('northern-map');
    const [left,top,right,bottom]=HarbourNorth.frame;
    for(const node of [north,document.getElementById('northern-art')]){
      Object.assign(node.style,{left:(50+left/87)+'%',top:(50+top/58)+'%',
        width:(right-left)/87+'%',height:(bottom-top)/58+'%'});
    }
    north.setAttribute('viewBox',[left,top,right-left,bottom-top].join(' '));
    const blocks=element('g',{class:'northern-blocks'},north);
    for(const [style,d] of HarbourNorth.buildings)element('path',{class:style,d},blocks);
    districtLayer=element('g',{id:'district-buildings'},blocks);
    const boundary=pathD(HarbourNorth.boundary);
    element('path',{d:boundary,class:'boundary-casing'},north);
    element('path',{d:boundary,class:'boundary-ink'},north);
    element('path',{d:pathD(HarbourNorth.maritime),class:'maritime-ink'},north);
    for(const place of labels){
      const {name,point}=place,area=HarbourNorth.labels.includes(place);
      const pin=element('g',{transform:'translate('+point.join(' ')+')','data-north-name':key(name)},north);
      const symbol=element('g',{class:area?'north-symbol area-name':'north-symbol'},pin);
      if(!area)element('circle',{r:2.6},symbol);
      const label=element('text',{x:5,y:-4},symbol);
      label.textContent=name;
      chartLabels.push({place,node:pin,label,id:key(name)});
    }
    for(const area of details){
      element('path',{d:area.rings.map(r=>pathD(r)+'Z').join(''),fill:groundStyles[area.kind].fill,
        'fill-rule':'evenodd',stroke:area.kind==='ground'?'none':'#e2e7d0','stroke-width':1.3});
      for(const line of area.lines)element('path',{d:pathD(line),fill:'none',stroke:'#f1edda','stroke-width':1.15});
    }
    trails.forEach((trail,i)=>{
      const d=trail.paths.map(pathD).join('');
      element('path',{d,class:'trail-casing'});
      element('path',{d,class:'trail-ink trail-'+i,stroke:trailInk[i]});
    });
    for(const {point,name} of peaks){
      const anchor=element('g',{transform:'translate('+point.join(' ')+')'});
      const symbol=element('g',{class:'summit-symbol'},anchor);
      element('path',{d:'M0 -4.8 L4.8 3.7 H-4.8 Z'},symbol);
      element('text',{x:8,y:3},symbol).textContent=name;
    }
  }

  // Even-odd scan conversion splits concave footprints and holes into convex
  // strips. Each strip can then be clipped to the underlying terrain facets.
  function strips(rings,emit){
    const edges=rings.flatMap(r=>r.slice(1).map((p,i)=>[r[i],p])).filter(([a,b])=>a[1]!==b[1]);
    const levels=[...new Set(edges.flatMap(([a,b])=>[a[1],b[1]]))].sort((a,b)=>a-b);
    const at=([a,b],z)=>a[0]+(z-a[1])*(b[0]-a[0])/(b[1]-a[1]);
    for(let i=1;i<levels.length;i++){
      const low=levels[i-1],high=levels[i],mid=(low+high)/2;
      const active=edges.filter(([a,b])=>(a[1]>mid)!==(b[1]>mid)).sort((a,b)=>at(a,mid)-at(b,mid));
      for(let j=1;j<active.length;j+=2){
        const a=active[j-1],b=active[j];
        emit([[at(a,low),low],[at(b,low),low],[at(b,high),high],[at(a,high),high]]);
      }
    }
  }
  function terrain(vertices,data,height){
    const ribbon=(p,w,lift,mat)=>HarbourRoadMesh.appendDeck(vertices,data,height,p,w,lift,mat);
    ribbon(HarbourNorth.boundary,110,.065,10);
    ribbon(HarbourNorth.maritime,210,.065,11);
    for(const area of details){
      const {fill,lift}=groundStyles[area.kind];
      const rgb=[1,3,5].map(i=>parseInt(fill.slice(i,i+2),16)/255);
      strips(area.rings,quad=>HarbourRoadMesh.appendSurface(vertices,data,height,quad,rgb,lift));
      if(area.kind!=='ground')for(const r of area.rings)ribbon(r,1.35,lift+.004,9);
      for(const p of area.lines)ribbon(p,1.1,lift+.006,9);
    }
    trails.forEach((trail,i)=>{for(const p of trail.paths)ribbon(p,12,.037+i*.003,7+i)});
    for(const {point:[x,z]} of peaks){
      const tri=[[x,z-19],[x+17,z+12],[x-17,z+12],[x,z-19]];
      ribbon(tri,5,.047,9);
    }
  }
  function drawBuildings(svg){
    if(svg.childElementCount)return;
    const ns='http://www.w3.org/2000/svg';
    const defs=document.createElementNS(ns,'defs');
    svg.appendChild(defs);
    for(const [i,tiles] of HarbourOutdoorData.streets.entries()){
      const layer=document.createElementNS(ns,'g');
      layer.setAttribute('id','chart-streets-'+i);
      for(const d of tiles){
        const path=document.createElementNS(ns,'path');path.setAttribute('d',d);layer.appendChild(path);
      }
      defs.appendChild(layer);
      for(const style of ['street-edge',i?'main-street':'local-street']){
        const ink=document.createElementNS(ns,'use');
        ink.setAttribute('href','#chart-streets-'+i);
        ink.setAttribute('class',style);svg.appendChild(ink);
      }
    }
    for(const [style,d] of HarbourOutdoorData.buildings){
      const path=document.createElementNS(ns,'path');
      path.setAttribute('class',style);path.setAttribute('d',d);svg.appendChild(path);
    }
  }
  return {init,places,labels,layoutLabels,terrain,drawBuildings,loadDistrictsNear,drawDistrictChart,
    get districtTiles(){return districtData?.tiles},
    get districtUnavailable(){return !districtData&&retryAfter>0&&!loadingDistricts},
    retryDistricts(){retryAfter=0}};
})();
