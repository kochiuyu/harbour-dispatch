/* Statue Square exterior meshes. draw(id, [east,south], emit) emits convex
   faces as emit([[east,height,south], ...], '#rrggbb'). All three axes are
   metres. Height starts at local ground; the caller places the whole model on
   one level datum. Positions use the shared map grid, east and south positive. */
const HarbourStatueSquareArt=(()=>{
  'use strict';
  const tau=2*Math.PI;
  const sites={
    // OSM way 737551130: 5.12 x 3.08 m monument outline, height tag 10.66 m.
    // Platform extents follow the inner endpoints of the four approach ways.
    cenotaph:{anchor:[-4524.233,17005.731],bearing:105.82,height:10.66},
    // OSM node 9705188417. The figure looks towards the former Supreme Court.
    // Its bearing and 3.10 m overall height are photo-based approximations.
    'sir-thomas-jackson':{anchor:[-4618.780,17075.077],bearing:98,height:3.10}
  };
  const rect=(x,z)=>[[-x,-z],[x,-z],[x,z],[-x,z]];
  const oval=(x,z,rx,rz,n)=>Array.from({length:n},(_,i)=>{
    const a=i*tau/n;return [x+rx*Math.cos(a),z+rz*Math.sin(a)];
  });
  function draw(id,anchor,emit){
    const site=sites[id];
    if(!Object.hasOwn(sites,id))return;
    const angle=site.bearing*Math.PI/180,dx=Math.sin(angle),dz=-Math.cos(angle);
    // Local x is the long axis of the memorial or the front of the statue.
    // Local z is to the right when looking along x (south for an eastward gaze).
    function face(points,colour){
      emit(points.map(([x,h,z])=>[anchor[0]+dx*x-dz*z,h,anchor[1]+dz*x+dx*z]),colour);
    }
    function skin(lower,upper,ink){
      for(let i=0;i<lower.length;i++){
        const j=(i+1)%lower.length;
        face([lower[i],lower[j],upper[j],upper[i]],ink);
      }
    }
    const level=(ring,h)=>ring.map(([x,z])=>[x,h,z]);
    function stack(sections,ink){
      let last;
      for(const [h,ring,colour=ink] of sections){
        const cur=level(ring,h);
        if(last)skin(last,cur,colour);
        last=cur;
      }
      face(last,ink);
    }
    // The profile consists of [height, half length, half width, optional ink].
    const masonry=(profile,ink)=>stack(profile.map(([h,x,z,c])=>[h,rect(x,z),c]),ink);
    const body=(profile,ink,n=10)=>stack(profile.map(([h,x,z,rx,rz])=>[h,oval(x,z,rx,rz,n)]),ink);
    if(id==='cenotaph'){
      // AMO heritage appraisal and photo set, including the two end wreaths,
      // stone wreath on the tomb and three bare bronze staffs per long side.
      // https://www.amo.gov.hk/en/historic-buildings/monuments/hong-kong-island/monuments_102/index.html
      // https://www.openstreetmap.org/way/737551130
      // Individual moulding heights, joints and wreath relief follow the
      // photographs. The inscriptions are below this model's lettering scale.
      const granite='#b7aa97',stone='#d0c4ae',ledge='#dcceb8',joint='#b6aa96';
      masonry([[0,10.4,9.8],[.14,10.4,9.8],[.14,10.0,9.4],[.28,10.0,9.4],
        [.28,9.6,9.0],[.42,9.6,9.0],[.42,9.2,8.6],[.56,9.2,8.6]],granite);
      masonry([[.56,2.56,1.54],[.72,2.56,1.54],[.72,2.43,1.42],[.86,2.43,1.42],
        [.92,2.28,1.31],[2.57,2.22,1.27],[2.64,2.25,1.30,ledge],[2.81,2.02,1.12,ledge],
        [7.79,1.94,1.04],[7.82,1.79,.98],[8.69,1.76,.96],
        [8.72,1.48,.88],[9.32,1.46,.86],[9.35,1.22,.78]],stone);
      masonry([[9.35,1.18,.76],[9.48,1.27,.82],[9.56,1.22,.78],
        [10.10,1.19,.76],[10.16,1.31,.85],[10.27,1.31,.85],[10.34,1.16,.71]],ledge);
      // Thin flush courses on the shaft. Taper on both axes follows the stone.
      for(let i=1;i<10;i++){
        const t=i/10,h=2.81+(7.79-2.81)*t,ring=rect(2.023-.08*t,1.123-.08*t);
        skin(level(ring,h),level(ring,h+.016),joint);
      }
      function wreath(point,rx,ry,depth){
        const profile=(a)=>Array.from({length:8},(_,j)=>{
          const b=tau*j/8,relief=1+.10*Math.cos(12*a);
          return point((rx+depth*relief*Math.cos(b))*Math.cos(a),
            (ry+depth*relief*Math.cos(b))*Math.sin(a),depth*.80*Math.sin(b));
        });
        const n=24;
        for(let i=0;i<n;i++)skin(profile(tau*i/n),profile(tau*(i+1)/n),i%2?'#c7b99e':'#d2c4a9');
      }
      for(const sign of [-1,1]){
        wreath((across,up,out)=>[sign*(1.993+out-.016*up),6.92+up,across],.61,.65,.13);
        for(const x of [-1.13,0,1.13]){
          const staff='#715e4d',z=sign*1.19;
          body([[2.78,x,z,.044,.044],[6.95,x,z,.044,.044],[7.06,x,z,.081,.081],
            [7.18,x,z,.025,.025]],staff,6);
        }
      }
      wreath((along,across,up)=>[along,10.50+up,across],.78,.39,.2);
      return;
    }
    // Mario Raggi's bronze: open knee-length coat, waistcoat, left hand at
    // lapel and right hand by hip. Plain replacement stone block, front plaque.
    // https://vanderkrogt.net/statues/object.php?record=hk002
    // https://discovery.ucl.ac.uk/id/eprint/1537340/1/Wu_Hsiang_Ying_PhD_Thesis.pdf (p. 124)
    // https://www.openstreetmap.org/node/9705188417
    const stone='#a79987',bronze='#434945',shadow='#343b38',edge='#646a60';
    masonry([[0,.49,.55],[.10,.49,.55],[.10,.54,.58],[1.03,.54,.58]],stone);
    face([[.543,.30,-.45],[.543,.30,.45],[.543,.85,.45],[.543,.85,-.45]],'#645447');
    const feet=[[-.025,.125],[.065,-.135]];
    for(const [x,z] of feet){
      body([[1.03,x+.055,z,.151,.075],[1.09,x+.055,z,.154,.079],[1.16,x,z,.093,.072]],bronze);
      body([[1.12,x,z,.084,.073],[1.48,x-.023,z,.080,.080],[1.66,x+.014,z,.096,.09],
        [2.05,0,z,.129,.103]],shadow);
    }
    body([[1.96,-.015,0,.13,.18],[2.15,.005,0,.15,.189],[2.41,.014,0,.147,.212],
      [2.65,0,0,.134,.222],[2.74,-.012,0,.101,.118]],bronze);
    // An open sweep makes two coat edges and leaves the front of the legs visible.
    const coat=(h,rx,rz,gap)=>Array.from({length:15},(_,i)=>{
      const t=gap+(tau-2*gap)*i/14;return [-.021+rx*Math.cos(t),h,rz*Math.sin(t)];
    });
    const hems=[coat(1.56,.183,.253,.72),coat(2.09,.167,.227,.63),
      coat(2.50,.167,.238,.72),coat(2.67,.138,.247,.84),coat(2.72,.106,.159,.93)];
    for(let i=1;i<hems.length;i++){
      for(let j=0;j<hems[i].length-1;j++)face([hems[i-1][j],hems[i-1][j+1],hems[i][j+1],hems[i][j]],bronze);
    }
    for(const sign of [-1,1]){
      face([[.076,2.72,sign*.097],[.142,2.64,sign*.174],[.150,2.56,sign*.119],
        [.152,2.39,sign*.083]],edge);
    }
    face([[.133,2.67,-.045],[.151,2.65,0],[.136,2.62,-.012]],'#73766a');
    face([[.133,2.67,.045],[.137,2.62,.012],[.151,2.65,0]],'#73766a');
    face([[.152,2.64,0],[.159,2.60,.021],[.164,2.53,.005],[.158,2.60,-.018]],shadow);
    for(let i=0;i<3;i++){
      const h=2.21+i*.079;
      face([[.158,h-.012,-.009],[.168,h-.012,.011],[.167,h+.008,.011],[.158,h+.008,-.009]],edge);
    }
    // Sleeves follow individual shoulder, elbow and wrist centres; contour
    // sections are cut perpendicular to the centre line, including the bent arm.
    function sleeve(points){
      let last;
      for(let i=0;i<points.length;i++){
        const [x,h,z,r]=points[i],prev=points[Math.max(0,i-1)],next=points[Math.min(i+1,points.length-1)];
        const ax=next[0]-prev[0],ay=next[1]-prev[1],az=next[2]-prev[2];
        const len=Math.hypot(ax,ay,az),xy=Math.hypot(ax,ay);
        const bx=ay/xy,by=-ax/xy;
        const cur=Array.from({length:8},(_,j)=>{
          const c=r*Math.cos(tau*j/8),s=r*Math.sin(tau*j/8);
          return [x+c*bx-s*az*by/len,h+c*by+s*az*bx/len,z-s*xy/len];
        });
        if(last)skin(last,cur,bronze);
        last=cur;
      }
      face(last,bronze);
    }
    sleeve([[-.01,2.61,.204,.082],[.004,2.32,.266,.077],[.057,2.06,.269,.062]]);
    sleeve([[-.015,2.62,-.20,.085],[-.01,2.30,-.300,.078],[.092,2.27,-.242,.075],[.166,2.40,-.143,.061]]);
    body([[1.94,.068,.268,.041,.039],[2.00,.066,.267,.059,.046],[2.075,.055,.268,.043,.040]],bronze,8);
    body([[2.37,.168,-.145,.049,.045],[2.425,.173,-.131,.062,.048],[2.47,.163,-.112,.038,.032]],bronze,8);
    body([[2.69,-.004,0,.079,.073],[2.80,.007,0,.083,.079]],shadow);
    body([[2.76,.028,0,.079,.074],[2.82,.029,0,.111,.099],[2.94,.007,0,.129,.103],
      [3.04,-.003,0,.115,.091],[3.10,-.022,0,.050,.049]],bronze,12);
    // A receding hairline, ears and short moustache break the head silhouette.
    for(const sign of [-1,1]){
      body([[2.84,-.008,sign*.097,.021,.014],[2.885,-.011,sign*.103,.030,.020],
        [2.91,-.009,sign*.098,.022,.015]],edge,8);
      face([[.110,2.956,sign*.061],[.133,2.957,sign*.018],[.136,2.939,sign*.020],
        [.117,2.941,sign*.059]],edge);
      face([[.006,3.065,sign*.077],[-.067,3.05,sign*.097],[-.078,2.966,sign*.087],
        [-.049,2.922,sign*.094],[.006,2.993,sign*.104]],shadow);
    }
    face([[.137,2.945,-.030],[.182,2.887,0],[.141,2.872,.029]],edge);
    face([[.141,2.875,-.050],[.160,2.876,0],[.141,2.875,.050],[.144,2.851,0]],shadow);
  }
  return {sites,draw};
})();
if(typeof module!=='undefined')module.exports=HarbourStatueSquareArt;
