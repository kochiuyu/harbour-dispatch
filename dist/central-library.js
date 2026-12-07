/* Hong Kong Central Library, on the same east/south metre grid as its survey roofs. */
const HarbourCentralLibrary=(()=>{
  'use strict';
  const stone='#d3bb93',trim='#e5cea8',shadow='#9f927d',glass='#587881',metal='#829899';
  // The long face looking across Causeway Road runs between these survey vertices.
  const span=Math.hypot(51,38),along=[51/span,-38/span];
  function point(u,y,d){
    return [-1540.5+along[0]*u-along[1]*d,y,17179+along[1]*u+along[0]*d];
  }
  function match(x,z,h){
    if(Math.abs(x+1526.24)<.1&&Math.abs(z-17197.96)<.1&&Math.abs(h-52)<.05)return 'hall';
    if(Math.abs(x+1534.58)<.1&&Math.abs(z-17191.21)<.1&&Math.abs(h-7.6)<.05)return 'podium';
    return null;
  }
  function draw(part,rings,emit,strips){
    // Close each survey ring independently; the podium has a small interior cutout.
    const height=part==='hall'?48:7.6;
    for(const ring of rings){
      for(let i=0;i<ring.length;i++){
        const [x,z]=ring[i],[X,Z]=ring[(i+1)%ring.length];
        emit([[x,0,z],[X,0,Z],[X,height,Z],[x,height,z]],part==='hall'?stone:'#baac95');
      }
    }
    strips(rings.map(r=>[...r,r[0]]),quad=>emit(quad.map(([x,z])=>[x,height,z]),part==='hall'?'#bcb5a4':'#cfbea6'));
    const face=(coords,ink,m=0)=>emit(coords.map(p=>point(...p)),ink,m);
    const front=(l,b,r,t,d,ink,m=0)=>face([[l,b,d],[r,b,d],[r,t,d],[l,t,d]],ink,m);
    function box(l,b,r,t,near,far,ink){
      front(l,b,r,t,near,ink);
      face([[l,b,far],[l,b,near],[l,t,near],[l,t,far]],ink);
      face([[r,b,near],[r,b,far],[r,t,far],[r,t,near]],ink);
      face([[r,b,far],[l,b,far],[l,t,far],[r,t,far]],ink);
      face([[l,t,near],[r,t,near],[r,t,far],[l,t,far]],ink);
    }
    if(part==='podium'){
      // The stepped forecourt descends from the raised fountain terrace to Causeway Road.
      for(let i=0;i<12;i++)box(-8,0,8,(i+1)*.59,-27+i*.74,-26.25+i*.74,'#cabea7');
      const globe=(u,d,r,b,h,ink)=>{
        const ring=y=>Array.from({length:16},(_,i)=>[u+r*Math.sin(i*Math.PI/8),y,d+r*Math.cos(i*Math.PI/8)]);
        const low=ring(b),high=ring(h);
        for(let i=0;i<16;i++)face([low[i],low[(i+1)%16],high[(i+1)%16],high[i]],ink);
        face(high,ink);
      };
      // Raised circular forecourt basin and the granite globe of the Fountain of Wisdom.
      globe(0,-10,4.2,7.62,8.15,shadow);globe(0,-10,3.8,8.15,8.23,'#7aa9ae');
      for(let band=0;band<8;band++){
        const vertex=(i,j)=>{const a=i*Math.PI/8,b=j*Math.PI/8-Math.PI/2;
          return [1.12*Math.cos(b)*Math.cos(a),9.3+1.12*Math.sin(b),-10+1.12*Math.cos(b)*Math.sin(a)]};
        for(let i=0;i<16;i++)face([vertex(i,band),vertex(i+1,band),vertex(i+1,band+1),vertex(i,band+1)],'#897b6a');
      }
      return;
    }
    // Recessed curtain wall below the arch, with the central entrance under the name panel.
    front(-15,8,15,43,-.25,glass,.21);
    for(let u=-14;u<=14;u+=2)front(u,8,u+.13,33,-.38,metal);
    for(let y=12;y<33;y+=3.7)front(-15,y,15,y+.19,-.40,metal);
    for(const sign of [-1,1]){
      const l=sign<0?-28:15,r=sign<0?-15:28;
      box(l,7.55,r,48,-1.1,.55,stone);
      for(let y=11;y<46;y+=4.05)for(const x of [l+2,l+7.6]){
        front(x,y,x+3.25,y+2.45,-1.2,glass,.21);
        front(x-.22,y-.25,x+3.48,y,-1.28,trim);
      }
      box(sign*10-.48,29,sign*10+.48,36.9,-1.27,-.42,trim);
    }
    front(-15,36,15,37.4,-.52,stone);
    // Cut the arched head into the pale surround. The inner part shows recessed glazing.
    for(let i=0;i<24;i++){
      const a=i*Math.PI/24,b=(i+1)*Math.PI/24;
      const v=(angle,r)=>[r*Math.cos(angle),38+r*.64*Math.sin(angle),-.82];
      const p=v(a,6.6),q=v(b,6.6);
      face([p,q,[q[0],46,q[2]],[p[0],46,p[2]]],stone);
      face([v(a,6.6),v(b,6.6),v(b,6.15),v(a,6.15)],trim);
    }
    front(-15,37.35,-6.6,46,-.82,stone);front(6.6,37.35,15,46,-.82,stone);
    front(-13.5,12.2,13.5,16.5,-.64,stone);
    box(-7.5,46.2,7.5,50.6,-1.25,3.15,shadow);
    for(const u of [-7,-4.2,-1.4,1.4,4.2,7])box(u-.38,46.25,u+.38,50.6,-1.7,-1.2,trim);
    box(-8.3,50.6,8.3,51.25,-1.85,3.6,trim);
    face([[-8.3,51.25,-1.85],[8.3,51.25,-1.85],[0,52,-1.85]],stone);
    face([[-8.3,51.25,-1.85],[0,52,-1.85],[0,52,3.6],[-8.3,51.25,3.6]],shadow);
    face([[8.3,51.25,-1.85],[0,52,-1.85],[0,52,3.6],[8.3,51.25,3.6]],trim);
  }
  function chart(building,add){
    for(const [part,ink] of [['podium','#cdbfa9'],['hall','#b8afa1']])add(building[part],ink,part);
    const footprint=(u,d)=>{const [x,,z]=point(u,0,d);return [x,z]};
    add([[[-7.8,-1.6],[7.8,-1.6],[7.8,3.6],[-7.8,3.6]].map(([u,d])=>footprint(u,d))],trim,'crown');
    for(const [r,ink] of [[4.2,shadow],[3.75,'#80b6bc'],[1.12,'#897b6a']]){
      add([Array.from({length:24},(_,i)=>footprint(r*Math.cos(i*Math.PI/12),-10+r*Math.sin(i*Math.PI/12)))],ink,'fountain');
    }
  }
  return {match,draw,chart};
})();
if(typeof module!=='undefined')module.exports=HarbourCentralLibrary;
