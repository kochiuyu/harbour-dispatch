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
      href:'lantau-hills-ground.webp?v=5752ecf8a56c',preserveAspectRatio:'none',
      'clip-path':'url(#coast-land-clip)','aria-hidden':'true'},parent);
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
