/* Shared, metre-referenced coastline for the SVG chart and the terrain mesh. */
const HarbourCoast=(()=>{
  'use strict';
  const data=typeof module==='undefined'?HarbourCoastData:require('./coast-data.js');
  function decode(text){
    if(Uint8Array.fromBase64)return Uint8Array.fromBase64(text);
    const raw=atob(text),bytes=new Uint8Array(raw.length);
    for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
    return bytes;
  }
  const [left,top,right,bottom]=data.frame;
  const ns='http://www.w3.org/2000/svg';
  function rings(){
    const bytes=decode(data.rings),v=new DataView(bytes.buffer),paths=[];
    for(let p=0;p<bytes.length;){
      const count=v.getUint32(p,true);let x=v.getInt32(p+4,true),z=v.getInt32(p+8,true);p+=12;
      const points=[[x,z]];
      for(let n=1;n<count;n++){
        let dx=v.getInt16(p,true),dz=v.getInt16(p+2,true);p+=4;
        if(dx===-32768&&dz===-32768){dx=v.getInt32(p,true);dz=v.getInt32(p+4,true);p+=8}
        x+=dx;z+=dz;points.push([x,z]);
      }
      paths.push(points);
    }
    return paths;
  }
  const roadData=typeof module==='undefined'?()=>HarbourHighwayData:()=>require('./highway-data.js');
  const bridgePaths=()=>data.bridges.map(([i,j])=>{
    const road=roadData().segments[i];return {road,path:road.paths[j]};
  });
  function chart(parent){
    const el=(tag,props,node)=>{
      const e=document.createElementNS(ns,tag);
      for(const [k,val] of Object.entries(props))e.setAttribute(k,val);node.append(e);return e;
    };
    const land=rings().map(pts=>'M'+pts.map(p=>p.join(' ')).join('L')+'Z').join('');
    const rect='M'+left+' '+top+'H'+right+'V'+bottom+'H'+left+'Z';
    const defs=el('defs',{},parent);
    for(const [key,path] of [['land',land],['water',rect+land]]){
      const clip=el('clipPath',{id:'coast-'+key+'-clip',clipPathUnits:'userSpaceOnUse'},defs);
      el('path',{d:path,'clip-rule':'evenodd'},clip);
      const image=el('image',{x:left,y:top,width:right-left,height:bottom-top,preserveAspectRatio:'none',
        href:document.getElementById('shore-assets').dataset[key],'clip-path':'url(#coast-'+key+'-clip)'},parent);
      image.setAttribute('aria-hidden','true');
    }
    const detail=HarbourGroundDetail.chart(el('g',{id:'chart-ground-detail',
      'clip-path':'url(#coast-land-clip)','pointer-events':'none','aria-hidden':'true'},parent));
    const photoIds=['tsing-yi-satellite','discovery-bay-golf-photo'];
    try { if(new URLSearchParams(location.search).get('peakShow')==='1') photoIds.push('peak-photo'); } catch {}
    for(const id of photoIds){
      const photo=document.getElementById(id);
      if(!photo?.dataset.frame)continue;
      const [x,y,width,height]=photo.dataset.frame.split(',').map(Number);
      el('image',{id:id+'-chart',x,y,width,height,href:photo.dataset.src,
        preserveAspectRatio:'none','clip-path':'url(#coast-land-clip)','aria-hidden':'true'},parent);
    }
    // Same photograph as the 3D terrain. Rising ground only; the alpha mask
    // leaves the Tung Chung floor and the airport on the existing chart.
    const [hx,hy,hw,hh]=[-31500,15600,8000,6000];
    el('image',{id:'lantau-hills-photo-chart',x:hx,y:hy,width:hw,height:hh,
      href:'lantau-hills-ground.webp?v=b82b71f0468c',preserveAspectRatio:'none',
      'clip-path':'url(#coast-land-clip)','aria-hidden':'true'},parent);
    const northFrame=typeof HarbourNorth==='undefined'?null:HarbourNorth.frame;
    const crossesChart=frame=>{
      if(!northFrame)return false;
      const [x,y,w,h]=frame,[l,t,r,b]=northFrame;
      const crosses=y<t||y+h>b||x<l||x+w>r;
      return crosses&&x<r&&x+w>l&&y<b&&y+h>t;
    };
    const surveyHillPhotos=/*survey-hill-photos*/[
      {id:'repulse',src:'survey-repulse-hills.webp?v=af7994a11fb9',frame:[-3200,20000,5000,3200],clip:'land',before:''},
      {id:'stanley',src:'survey-stanley-hills.webp?v=5bff74d63dcc',frame:[-400,23200,3800,3200],clip:'land',before:''},
      {id:'shek-o',src:'survey-shek-o-hills.webp?v=1a33bc979681',frame:[3600,21800,4200,4600],clip:'land',before:''},
      {id:'tsing-yi',src:'survey-tsing-yi-ground.webp?v=f825ffca8fc2',frame:[-12600,7200,4800,4200],clip:'land',before:'tsing-yi-satellite'},
      {id:'tuen-mun',src:'survey-tuen-mun-hills.webp?v=edfa2a8d4d5b',frame:[-29000,2200,7000,5200],clip:'land',before:''},
      {id:'shing-mun',src:'survey-shing-mun-hills.webp?v=2dd3ed8f3a9a',frame:[-9000,3200,5200,3400],clip:'land',before:''},
      {id:'discovery-bay',src:'survey-discovery-bay-hills.webp?v=63e2fb4f3a33',frame:[-22400,13800,4600,4000],clip:'land',before:''},
      {id:'wan-chai',src:'survey-wan-chai-hills.webp?v=05e53b009540',frame:[-4200,16800,3800,4600],clip:'land',before:''},
      {id:'aberdeen',src:'survey-aberdeen-hills.webp?v=15243e953b80',frame:[-7600,19200,4000,3000],clip:'land',before:''},
      {id:'lion-rock',src:'survey-lion-rock-hills.webp?v=9cf5013822da',frame:[-4600,7000,5200,3600],clip:'land',before:''},
      {id:'boundary',src:'survey-boundary-shenzhen.webp?v=94b26fa20043',frame:[-15000,-13000,8000,5500],clip:'open',before:''},
      {id:'baoan',src:'survey-baoan-ground.webp?v=f15a99bf6f6b',frame:[-46000,-26000,9000,7000],clip:'open',before:''},
      {id:'macau',src:'survey-macau-ground.webp?v=26e328c2ead3',frame:[-67000,28500,8000,6000],clip:'open',before:''},
      {id:'meisha',src:'survey-meisha-ground.webp?v=21078d1f9f69',frame:[3500,-20500,11000,6500],clip:'open',before:''},
      {id:'lamma-north',src:'survey-lamma-north.webp?v=9636c6eddd0e',frame:[-11000,21400,3080,4800],clip:'land',before:''},
      {id:'tai-o',src:'survey-tai-o.webp?v=aeda03244213',frame:[-38000,17200,6180,5600],clip:'land',before:''},
      {id:'peng-chau',src:'survey-peng-chau.webp?v=17fff85e3162',frame:[-17480,15400,1880,2200],clip:'land',before:''},
      {id:'waglan',src:'survey-waglan.webp?v=3f71ba7cd3bc',frame:[9600,27000,1600,1600],clip:'land',before:''},
      {id:'po-toi',src:'survey-po-toi.webp?v=1e1fd37932be',frame:[4400,27600,3200,3800],clip:'land',before:''},
      {id:'hei-ling-chau',src:'survey-hei-ling-chau.webp?v=737e84338555',frame:[-18800,19000,3000,2800],clip:'land',before:''},
      {id:'kam-shan',src:'survey-kam-shan.webp?v=8ba74b95b962',frame:[-7000,6920,2080,3080],clip:'land',before:''},
      {id:'peak-west',src:'survey-peak-west.webp?v=82f4b26a5d20',frame:[-7800,16600,3280,2280],clip:'land',before:''},
      {id:'mai-po',src:'survey-mai-po.webp?v=e561e3eb47a6',frame:[-19200,-7180,3880,2980],clip:'land',before:''},
      {id:'kiu-tsui',src:'survey-kiu-tsui.webp?v=aeecbb05fd9e',frame:[7800,5600,2200,3600],clip:'land',before:''},
      {id:'tung-ping-chau',src:'survey-tung-ping-chau.webp?v=7bb33bfa46b1',frame:[22000,-13600,2800,2800],clip:'land',before:''}
    ];
    for(const photo of surveyHillPhotos){
      const [x,y,width,height]=photo.frame;
      if(photo.clip==='open'&&crossesChart(photo.frame)){
        // The chart rectangle would cover the part inside Hong Kong and leave a
        // straight cut. Draw this one in the map itself, including past that edge.
        el('image',{id:photo.id+'-chart',x,y,width,height,href:photo.src,
          preserveAspectRatio:'none','aria-hidden':'true'},parent);
      }else if(photo.clip==='open'){
        const svg=parent.ownerSVGElement;
        if(!svg||typeof document.createElement!=='function')continue;
        const img=document.createElement('img');
        img.id=photo.id+'-chart';img.alt='';img.src=photo.src;
        img.style.cssText='position:absolute;pointer-events:none;inset:auto;left:'+(50+x/87)+
          '%;top:'+(50+y/58)+'%;width:'+(width/87)+'%;height:'+(height/58)+'%';
        svg.parentElement.insertBefore(img,svg);
      }else{
        el('image',{id:photo.id+'-chart',x,y,width,height,href:photo.src,
          preserveAspectRatio:'none','clip-path':'url(#coast-land-clip)','aria-hidden':'true'},parent);
      }
    }
    for(const {road,path} of bridgePaths()){
      const d='M'+path.map(([x,z])=>x+' '+z).join('L');
      el('path',{d,fill:'none',stroke:'#b5a687','stroke-width':HarbourHighways.width(road),'stroke-linecap':'round'},parent);
    }
    return detail;
  }
  function terrain(packet){
    const bytes=decode(packet),v=new DataView(bytes.buffer);
    const index=new Int32Array(data.cols*data.rows).fill(-1),tileSize=16;
    const tileCols=Math.ceil(data.cols/tileSize),tiles=new Uint8Array(tileCols*Math.ceil(data.rows/tileSize));
    for(let p=0;p<bytes.length;){
      const cell=v.getUint32(p,true);p+=4;index[cell]=p;
      const col=cell%data.cols,row=Math.floor(cell/data.cols);
      tiles[Math.floor(row/tileSize)*tileCols+Math.floor(col/tileSize)]=1;
      if(bytes[p]===2)p+=4+6*v.getUint16(p+1,true)+4*v.getUint16(p+3,true);
      p++;
    }
    function detailed(left,top,right,bottom){
      for(let j=Math.floor(top/tileSize);j<=Math.floor((bottom-1)/tileSize);j++)
        for(let i=Math.floor(left/tileSize);i<=Math.floor((right-1)/tileSize);i++)
          if(tiles[j*tileCols+i])return true;
      return false;
    }
    function draw(col,row,face,height,wash){
      let p=index[row*data.cols+col];
      if(p<0)return false;
      const kind=bytes[p++];
      if(!kind)return true;
      const step=data.step*.022,x=(left+col*data.step)*.022,z=(top+row*data.step)*.022;
      function vertex(u,w){const a=x+u*step,b=z+w*step;return [a,height(a,b),b]}
      if(kind===1){
        const a=vertex(0,0),b=vertex(1,0),c=vertex(0,1),d=vertex(1,1);
        face([a,b,c],'#ffffff',1,2.25);face([b,d,c],'#ffffff',1,2.25);return true;
      }
      const triangles=v.getUint16(p,true),sides=v.getUint16(p+2,true);p+=4;
      const next=()=>vertex(bytes[p++]/200,bytes[p++]/200);
      for(let n=0;n<triangles;n++)face([next(),next(),next()],'#ffffff',1,2.25);
      for(let n=0;n<sides;n++){
        const a=next(),b=next();
        face([a,b,[b[0],0,b[2]],[a[0],0,a[2]]],'#aaad93');
        if(wash)wash(a,b);
      }
      return true;
    }
    return {draw,detailed};
  }
  return {chart,terrain,rings,bridgePaths,data};
})();
if(typeof module!=='undefined')module.exports=HarbourCoast;
