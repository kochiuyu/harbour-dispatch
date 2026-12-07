/* Exterior plans on the shared Hong Kong metre grid, east and south positive.
   OSM ways and official references are listed in docs/civic-landmarks.md. */
const HarbourCivic=(()=>{
  'use strict';
  const court='court-of-final-appeal',legco='legislative-council-complex';
  const sites=[
    {id:court,name:'Court of Final Appeal Building',point:[-4547,17085],zoom:42,detailZoom:40,bearing:98,tilt:51,lookHeight:8,
      detail:'The dome rises above two tiled roofs. On the Statue Square side, Themis stands above the columns. The Legislative Council met here from 1985 to 2011.'},
    {id:legco,name:'Legislative Council Complex',point:[-3947,17046],zoom:27,detailZoom:18,bearing:124,tilt:60,lookHeight:31,
      detail:'The round end of the Chamber Block faces the harbour at Tamar. Behind it, the High Block gained four storeys in the expansion completed in 2025.'}
  ];
  // Local u follows the long frontage south, v increases towards Statue Square.
  const courtPoint=(u,v)=>[-4547.1-.269*u-.963*v,17085.1+.963*u-.269*v];
  const rect=(l,t,r,b)=>[[l,t],[r,t],[r,b],[l,b]];
  const circle=(u,v,r,n=24)=>Array.from({length:n},(_,i)=>[u+r*Math.cos(2*Math.PI*i/n),v+r*Math.sin(2*Math.PI*i/n)]);
  const base=rect(-35.1,-19.1,35.1,19.1);
  const chamber=[[-3958,17005],[-3956,17001],[-3952,16997],[-3948,16995],[-3943,16993],[-3938,16993],[-3933,16993],[-3928,16995],[-3923,16997],[-3920,17000],[-3916,17004],[-3914,17009],[-3913,17014],[-3913,17019],[-3958,17102],[-3990,17084],[-3987,17077],[-3993,17073]];
  const office=[[-3916,17089],[-3929,17081],[-3899,17026],[-3913,17019],[-3958,17102],[-3944,17109],[-3945,17112],[-3942,17113],[-3923,17123],[-3917,17097]];
  const infill=[[-3899,17026],[-3900,17029],[-3904,17036],[-3902,17037],[-3916,17089],[-3929,17081]];
  const garden=[[-3960,17048],[-3940,17059],[-3960,17094],[-3982,17082]];
  // Lands Department 5 m terrain model, sampled at the renderer's existing
  // 100 m grid vertices (decimetres above Hong Kong Principal Datum).
  const grade=[
    [398,354,[[50,50,50,50,50],[50,50,50,50,51],[50,46,50,70,80],[282,138,85,98,80]]],
    [404,354,[[60,38,90,55],[60,52,74,60],[60,60,60,60],[58,40,50,54]]]
  ];
  function applyGrade(data,heights,coast){
    // Restrict these indices to their georeferenced grid. Smaller lesson
    // packets use a different origin and keep their original elevations.
    if(Math.abs(data.x0+979.89783)>.001||Math.abs(data.z0+406.56583)>.001||
        Math.abs(data.step-2.2)>.00001||data.cols<408||data.rows<358)return;
    for(const [left,top,rows] of grade)rows.forEach((row,j)=>row.forEach((dm,i)=>{
      const k=(top+j)*data.cols+left+i;
      heights[k]=.12+.0029*dm*Math.max(0,Math.min(1,coast[k]/32));
    }));
  }
  function match(x,z,h){
    if(Math.abs(x+4547)<.6&&Math.abs(z-17085.25)<.6&&Math.abs(h-18.6)<.1)return court;
    if(Math.abs(x+3935.72)<.6&&Math.abs(z-17040)<.6&&Math.abs(h-79)<.1)return legco;
    return null;
  }
  function draw(id,emit,strips){
    const isCourt=id===court,transform=isCourt?courtPoint:(x,z)=>[x,z];
    const point=([u,v],h)=>{const [x,z]=transform(u,v);return [x,h,z]};
    const face=(vs,ink,material=0)=>emit(vs.map(([u,h,v])=>point([u,v],h)),ink,material);
    function band(low,high,from,to,ink){
      for(let i=0;i<low.length;i++){
        const j=(i+1)%low.length;
        emit([point(low[i],from),point(low[j],from),point(high[j],to),point(high[i],to)],ink);
      }
    }
    function cap(r,h,ink){
      const world=r.map(([u,v])=>transform(u,v));
      strips([[...world,world[0]]],q=>emit(q.map(([x,z])=>[x,h,z]),ink));
    }
    function solid(r,from,to,side,top=side){
      band(r,r,from,to,side);cap(r,to,top);
    }
    if(isCourt){
      const granite='#bcb1a0',trim='#ddcfb8',shadow='#655f58',tile='#665754';
      solid(base,0,.85,granite);
      solid(rect(-32.5,-16.4,32.5,16.4),.85,12.1,shadow);
      // Open arches below the upper verandah. Cut out each arch in the wall
      // itself, so daylight and the recessed wall remain visible behind it.
      function arcade(start,end,count){
        const dx=end[0]-start[0],dz=end[1]-start[1],width=Math.hypot(dx,dz)/count;
        const at=(s,h)=>[start[0]+dx*s/(width*count),h,start[1]+dz*s/(width*count)];
        for(let n=0;n<count;n++){
          const centre=(n+.5)*width,r=width*.33,spring=3.4;
          for(const [lo,hi] of [[n*width,centre-r],[centre+r,(n+1)*width]])
            face([at(lo,.85),at(hi,.85),at(hi,6.6),at(lo,6.6)],granite);
          for(let i=0;i<8;i++){
            const a=Math.PI*i/8,b=Math.PI*(i+1)/8;
            const u=centre+r*Math.cos(a),v=centre+r*Math.cos(b);
            face([at(u,spring+r*Math.sin(a)),at(v,spring+r*Math.sin(b)),at(v,6.6),at(u,6.6)],granite);
          }
          const f=n/count,u=start[0]+dx*f,v=start[1]+dz*f;
          solid(circle(u,v,.62,8),6.4,11.55,granite);
          solid(rect(u-.87,v-.76,u+.87,v+.76),11.5,12.05,trim);
          // A narrow pool of warm architectural light beneath each capital.
          const p=at(n*width,11.52),q=at(n*width+.58,11.52);
          const ox=dz/(width*count)*.78,oz=-dx/(width*count)*.78;
          face([p,q,[q[0],11.76,q[2]],[p[0],11.76,p[2]]].map(([x,h,z])=>[x+ox,h,z+oz]),trim,58);
        }
      }
      for(let i=0;i<4;i++)arcade(base[i],base[(i+1)%4],i%2===0?12:6);
      solid(base,6.3,6.7,trim);solid(base,11.95,12.7,trim);
      function wing(u){
        const r=rect(u-9,-16.7,u+9,16.7);
        solid(r,12.7,16.0,'#b7ab99');
        for(const side of [-1,1]){
          const v=side*16.74;
          for(let i=-6;i<=6;i+=6)face([[u+i-1,13,v],[u+i+1,13,v],[u+i+1,15.4,v],[u+i-1,15.4,v]],shadow);
        }
        const ridge=[[u,21,-8],[u,21,8]];
        const corners=r.map(([x,z])=>[x,16,z]);
        face([corners[0],corners[1],ridge[0]],tile);face([corners[1],corners[2],ridge[1],ridge[0]],tile);
        face([corners[2],corners[3],ridge[1]],tile);face([corners[3],corners[0],ridge[0],ridge[1]],tile);
      }
      wing(-23.1);wing(23.1);
      solid(rect(-11.7,-14.6,11.7,13.3),12.7,19.1,granite,'#d0ccc2');
      solid(circle(0,0,9.35),19.1,23,trim);
      for(let i=0;i<16;i++){
        const a=i*Math.PI/8;
        const panel=[a-.115,a+.115].map(t=>[9.39*Math.cos(t),9.39*Math.sin(t)]);
        emit([point(panel[0],19.7),point(panel[1],19.7),point(panel[1],22.4),point(panel[0],22.4)],shadow);
      }
      for(let i=0;i<8;i++){
        const a=i*Math.PI/17,b=(i+1)*Math.PI/17;
        const r1=9.35*Math.cos(a),r2=9.35*Math.cos(b);
        const h1=23+10*Math.sin(a),h2=23+10*Math.sin(b);
        band(circle(0,0,r1),circle(0,0,r2),h1,h2,'#77756d');
        for(let rib=0;rib<12;rib++){
          const theta=2*Math.PI*rib/12;
          const edge=(r,t,h)=>[(r+.07)*Math.cos(t),h+.05,(r+.07)*Math.sin(t)];
          face([edge(r1,theta-.015,h1),edge(r1,theta+.015,h1),edge(r2,theta+.015,h2),edge(r2,theta-.015,h2)],'#5b5a54');
        }
      }
      solid(circle(0,0,1.36,12),32.9,35.15,'#706d61');
      for(let i=0;i<8;i++){
        const a=i*Math.PI/4,u=1.28*Math.cos(a),v=1.28*Math.sin(a);
        solid(circle(u,v,.15,6),32.98,35.15,trim);
      }
      band(circle(0,0,1.55,12),circle(0,0,.22,12),35.15,37,'#8e8677');
      // The western portico has its own pediment and a small statue of Justice.
      const end=19.15,back=12.7,r=11.9;
      face([[-r,12.7,end],[r,12.7,end],[0,16.55,end]],trim);
      for(const side of [-1,1])face([[side*r,12.7,end],[side*r,12.7,back],[0,16.55,back],[0,16.55,end]],tile);
      band(circle(0,end-.65,.57,8),circle(0,end-.65,.32,8),16.55,18.57,'#cfc4af');
      solid(circle(0,end-.65,.31,8),18.57,19.11,'#cfc4af');
      face([[0,18.1,end-.51],[-.85,18.4,end-.51],[-.92,18.21,end-.51],[0,17.82,end-.51]],'#cfc4af');
      face([[-1.34,18.17,end-.51],[-.48,18.17,end-.51],[-.50,18.26,end-.51],[-1.32,18.26,end-.51]],'#a8a18e');
      return;
    }
    function curtain(r,top,curved){
      const area=r.reduce((s,a,i)=>{const b=r[(i+1)%r.length];return s+a[0]*b[1]-a[1]*b[0]},0);
      for(let i=0;i<r.length;i++){
        const a=r[i],b=r[(i+1)%r.length],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
        const nx=Math.sign(area)*dz/len,nz=-Math.sign(area)*dx/len;
        const at=(f,h,d=0)=>[a[0]+dx*f+nx*d,h,a[1]+dz*f+nz*d];
        const glass=curved?'#788b8e':'#536b75',material=Math.abs(dx)>Math.abs(dz)?5:6;
        face([at(0,0),at(1,0),at(1,top),at(0,top)],glass,material);
        const bays=Math.max(1,Math.round(len/(curved?3.2:3.8)));
        for(let j=0;j<bays;j++){
          const u=j/bays,v=Math.min(1,u+(curved?.20:.44)/len);
          face([at(u,1,.13),at(v,1,.13),at(v,top,.48),at(u,top,.48)],curved?'#a59782':'#a1aeb0');
          if(!curved)face([at(u,1,.13),at(u,1,.53),at(u,top,.89),at(u,top,.48)],'#677e86');
        }
        for(const h of curved?[8.5,15.8,23.3,30.4]:[15,36,57.5,top-1.1]){
          if(h>top-1)continue;
          face([at(0,h,.16),at(1,h,.16),at(1,h+.45,.16),at(0,h+.45,.16)],'#a8b2b1');
        }
      }
      cap(r,top,curved?'#b1b7b1':'#8f9c9d');
    }
    curtain(chamber,33.3,true);curtain(office,79,false);curtain(infill,57.5,false);
    cap(garden,33.39,'#819677');
    const roof=circle(-3936,17017,19.7,40),rim=circle(-3936,17017,6.25,40);
    band(roof,rim,33.44,34.35,'#c2c8bf');solid(rim,34.35,34.6,'#838f8c','#79949c');
  }
  function chart(element,layer){
    for(const {id} of sites){
      const g=element('g',{'data-civic':id,stroke:'#626c67','stroke-width':.32,'stroke-linejoin':'round'},layer);
      const add=(r,ink)=>element('path',{d:'M'+r.map(p=>p.map(v=>v.toFixed(1)).join(' ')).join('L')+'Z',fill:ink},g);
      if(id===court){
        const local=(r,c)=>add(r.map(([u,v])=>courtPoint(u,v)),c);
        local(base,'#d3c8b6');
        for(const u of [-23.1,23.1])local(rect(u-9,-16.7,u+9,16.7),'#75675e');
        local(rect(-11.7,-14.6,11.7,13.3),'#ccc9bd');local(circle(0,0,9.35),'#8c8a7f');local(circle(0,0,1.4),'#d8d2c2');
        local(rect(-11.9,12.7,11.9,19.15),'#9b9384');
      }else{
        add(chamber,'#b5bbb3');add(garden,'#819677');add(circle(-3936,17017,19.7,40),'#d1d5c8');add(circle(-3936,17017,6.25,40),'#79949c');
        add(infill,'#91a09f');add(office,'#83959b');
      }
    }
  }
  return {sites,applyGrade,match,draw,chart};
})();
if(typeof module!=='undefined')module.exports=HarbourCivic;

