/* The Pearl River estuary shares the dispatch chart's metre grid and camera. */
const HarbourEstuary=(()=>{
  const frame=[-75540.81045454546,-34480.265,35859.18954545454,39819.735];
  const core=[-44540.81045454546,-18480.265,frame[2],35819.735];
  const limits={west:50+frame[0]/87,east:50+frame[2]/87,north:50+frame[1]/58,south:50+frame[3]/58};
  const extent=frame.map(n=>n*.022);
  const sites={
    SZX:{name:"Shenzhen Bao’an International Airport (SZX)",point:[-41249,-22669],bearing:336,
      detail:'Follow the coastal runways past the passenger terminal at Shenzhen Bao’an.'},
    MFM:{name:'Macau International Airport (MFM)',point:[-63176,31510],bearing:340,
      detail:'The runway is on an offshore island. Two taxiway bridges connect it to the terminal on Taipa.'}
  };
  function addPlaces(finder,places){
    const group=document.createElement('optgroup');group.label='Pearl River airports';
    for(const [code,site] of Object.entries(sites)){
      const key='airport-'+code.toLowerCase(),[x,z]=site.point;
      places[key]={name:site.name,detail:site.detail,x:50+x/87,y:50+z/58,zoom:1.05,detailZoom:1.0,bearing:site.bearing,tilt:46};
      group.append(new Option(site.name,key));
    }
    finder.append(group);
  }
  const contains=(b,x,z)=>x>=b[0]&&x<=b[2]&&z>=b[1]&&z<=b[3];
  function nearEdge(x,z,pad){return x-pad<core[0]||z-pad<core[1]||z+pad>core[3]}
  let terrain,fields,ready=false,loading=null,failed=false;
  async function read(id){
    const tag=document.getElementById(id);
    if(tag.textContent.trim())return JSON.parse(tag.textContent);
    const response=await fetch(tag.dataset.src);
    if(!response.ok)throw Error('Regional map unavailable');
    return response.json();
  }
  function position(element,bounds){
    const [l,t,r,b]=bounds;
    Object.assign(element.style,{left:(50+l/87)+'%',top:(50+t/58)+'%',width:(r-l)/87+'%',height:(b-t)/58+'%'});
  }
  const colours={apron:'#b0ada2',taxiway:'#878b82',runway:'#505960',terminal:'#c3d5da'};
  function chart(world,packet,airports){
    const image=document.createElement('img');image.id='estuary-chart';image.alt='';
    image.src=packet.image;position(image,frame);world.prepend(image);
    const ns='http://www.w3.org/2000/svg';
    for(const [code,airport] of Object.entries(airports)){
      const svg=document.createElementNS(ns,'svg'),[l,t,r,b]=airport.frame;
      svg.classList.add('estuary-airfield');svg.setAttribute('aria-hidden','true');
      svg.setAttribute('data-airport',code);svg.setAttribute('viewBox',[l,t,r-l,b-t].join(' '));
      position(svg,airport.frame);
      for(const kind of Object.keys(colours)){
        const path=document.createElementNS(ns,'path');
        const parts=airport.features.filter(f=>f.kind===kind);
        path.setAttribute('d',parts.map(f=>f.rings.map(ring=>'M'+ring.map(p=>p.join(' ')).join('L')+'Z').join('')).join(''));
        path.setAttribute('fill',colours[kind]);path.setAttribute('class','estuary-'+kind);
        svg.append(path);
      }
      for(const strip of airport.features.filter(f=>f.axis)){
        const ink=document.createElementNS(ns,'path');
        ink.setAttribute('d','M'+strip.axis.map(p=>p.join(' ')).join('L'));
        ink.setAttribute('fill','none');ink.setAttribute('stroke','#ebe9d8');
        ink.setAttribute('stroke-width','2');ink.setAttribute('stroke-dasharray','32 32');
        svg.append(ink);
      }
      const label=document.createElementNS(ns,'text');
      label.setAttribute('x',airport.point[0]);label.setAttribute('y',airport.point[1]-110);
      label.textContent=code;svg.append(label);
      world.insertBefore(svg,document.getElementById('road-traffic'));
    }
  }
  function ensure(world,redraw){
    if(ready||loading||failed)return;
    loading=Promise.all([read('offline-estuary-terrain'),read('offline-estuary-airfields')]).then(([packet,airfields])=>{
      terrain=packet.tiles.map(tile=>({frame:tile.frame,meisha:tile.meisha,packet:tile}));
      fields=airfields.airports;
      chart(world,packet,fields);ready=true;redraw();
    }).catch(()=>{failed=true;redraw()}).finally(()=>{loading=null});
  }
  function grid(tile){return tile.grid||(tile.grid=HarbourOutdoors.decodeGround(tile.packet))}
  function height(x,z){
    const tile=terrain?.find(item=>contains(item.frame,x/.022,z/.022));
    if(tile)return grid(tile).height(x,z);
  }
  function airfieldMesh(site,ground){
    const vertices=[];
    const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);
    const lifts={apron:.04,taxiway:.075,runway:.11,terminal:.13};
    for(const {kind,rings,tri,height,axis} of site.features){
      const colour=rgb(colours[kind]),points=rings.flat().map(([x,z])=>{
        const y=Math.max(ground(x*.022,z*.022),.12+site.elevation*.029)+lifts[kind];
        return [x*.022,y,z*.022];
      });
      for(const idx of tri){const [x,y,z]=points[idx];vertices.push(x,y+height*.022,z,...colour,0)}
      if(axis){
        let distance=0;
        for(let i=1;i<axis.length;i++){
          const [x,z]=axis[i-1],dx=axis[i][0]-x,dz=axis[i][1]-z,len=Math.hypot(dx,dz);
          if(!len)continue;
          let along=0;
          while(along<len){
            const phase=(distance+along)%64,run=Math.min(len-along,phase<32?32-phase:64-phase);
            if(run<1e-8)break;
            if(phase<32){
              for(const [u,side] of [[along,-1],[along,1],[along+run,1],[along,-1],[along+run,1],[along+run,-1]]){
                const px=(x+(dx*u-dz*side)/len)*.022,pz=(z+(dz*u+dx*side)/len)*.022;
                vertices.push(px,Math.max(ground(px,pz),.12+site.elevation*.029)+.13,pz,.93,.92,.86,0);
              }
            }
            along+=run;
          }
          distance+=len;
        }
      }
      if(kind==='terminal'){
        const wall=[.46,.55,.56];let offset=0;
        for(const ring of rings){
          for(let i=0;i<ring.length;i++){
            const a=points[offset+i],b=points[offset+(i+1)%ring.length];
            for(const [p,top] of [[a,0],[b,0],[b,1],[a,0],[b,1],[a,1]])
              vertices.push(p[0],p[1]+top*height*.022,p[2],...wall,0);
          }
          offset+=ring.length;
        }
      }
    }
    return new Float32Array(vertices);
  }
  return {sites,frame,core,limits,extent,nearEdge,addPlaces,ensure,height,grid,airfieldMesh,
    get unavailable(){return failed},retry(){failed=false},
    get tiles(){return terrain||[]},get airports(){return fields||{}}};
})();
if(typeof module!=='undefined')module.exports=HarbourEstuary;
