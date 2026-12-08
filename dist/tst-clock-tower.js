/* Former KCR terminus clock tower. Coordinates are local east/south metres.
   Lands Department Building 3551517187T20050430 supplies the four wall corners.
   https://portal.csdi.gov.hk/csdi-webpage/dataset/landsd_rcd_1637211194312_35158
   The 44 m tower and 7 m lightning rod follow AMO. Intermediate heights,
   simplified stonework, dial markings and the static hand position are illustrative.
   https://www.amo.gov.hk/en/historic-buildings/monuments/kowloon/monuments_43/index.html
   https://www.lcsd.gov.hk/en/hkcc/TSTClockTower/AmazingFacts.html */
const HarbourTstClock=(()=>{
  'use strict';
  const outline=[[-3600.71,15676.34],[-3595.43,15680.91],[-3600.15,15686.22],[-3605.41,15681.71]];
  const centre=outline.reduce(([x,z],p)=>[x+p[0]/4,z+p[1]/4],[0,0]);
  const brick='#aa5842',stone='#c6b7a4',cream='#eee4ce',shadow='#45443f';
  // Map a unit square to the four measured corners, preserving their slight skew.
  function point(u,v,h){
    const s=(u+1)/2,t=(v+1)/2,w=[(1-s)*(1-t),s*(1-t),s*t,(1-s)*t];
    return [outline.reduce((a,p,i)=>a+w[i]*p[0],0),h,outline.reduce((a,p,i)=>a+w[i]*p[1],0)];
  }
  const square=(r,h)=>[[-r,-r],[r,-r],[r,r],[-r,r]].map(([u,v])=>point(u,v,h));
  const ring=(r,h,n=8)=>Array.from({length:n},(_,i)=>{
    const a=(i+.5)*2*Math.PI/n;return point(r*Math.cos(a),r*Math.sin(a),h);
  });
  function matches(east,south,height){
    // Vertex mean and height of this one registered CBD skyline block.
    return Math.abs(east+3600.25)<.15&&Math.abs(south-15681.25)<.15&&Math.abs(height-40.2)<.08;
  }
  function plan(emit){
    for(const [shape,colour] of [[square(1.06,0),stone],[square(.91,0),brick],
      [ring(.81,0),cream],[ring(.61,0),'#b5bab8']])emit(shape.map(([x,,z])=>[x,z]),colour);
  }
  function draw(emit){
    function band(a,b,colour){
      a.forEach((p,i)=>{const j=(i+1)%a.length;emit([p,a[j],b[j],b[i]],colour)});
    }
    function tier(shape,r0,h0,r1,h1,colour){band(shape(r0,h0),shape(r1,h1),colour)}
    tier(square,1.03,0,1.03,1.1,stone);
    tier(square,1.03,1.1,1,1.5,cream);
    tier(square,1,1.5,1,29.4,brick);
    const pi=Math.PI;
    for(let side=0;side<4;side++){
      // s runs along one wall, d is an outward offset in metres.
      const wall=(s,h,d=.025)=>{
        const u=s/3.5,v=-1-d/3.5;
        const uv=[[u,v],[-v,u],[-u,-v],[v,-u]][side];return point(...uv,h);
      };
      const panel=(lo,hi,b,t,ink,d)=>emit([wall(lo,b,d),wall(hi,b,d),wall(hi,t,d),wall(lo,t,d)],ink);
      for(const sign of [-1,1]){
        const lo=sign<0?-3.5:2.29,hi=sign<0?-2.29:3.5;
        panel(lo,hi,1.5,29.4,stone,.055);
        for(let h=2.8;h<29.3;h+=1.48)panel(lo,hi,h,h+.055,'#95897c',.07);
      }
      const circle=(radius,d,ink)=>{
        emit(Array.from({length:32},(_,i)=>wall(radius*Math.cos(i*pi/16),23.8+radius*Math.sin(i*pi/16),d)),ink);
      };
      circle(1.85,.09,cream);circle(1.52,.13,'#273d42');
      function hand(angle,inner,outer,width,depth,ink){
        const sn=Math.sin(angle),cs=Math.cos(angle);
        emit([[inner,-width],[outer,-width],[outer,width],[inner,width]].map(([r,w])=>
          wall(sn*r+cs*w,23.8+cs*r-sn*w,depth)),ink);
      }
      for(let i=0;i<12;i++)hand(i*pi/6,1.15,1.40,.068,.155,cream);
      hand(-pi/3,0,.81,.074,.18,cream);hand(pi/3,0,1.12,.058,.19,cream);
      for(const u of [-1.14,0,1.14])panel(u-.28,u+.28,26.75,28.5,shadow,.06);
      panel(-.75,.75,1.55,3.75,shadow,.05);
      const arch=Array.from({length:13},(_,i)=>wall(.75*Math.cos(i*pi/12),3.75+.75*Math.sin(i*pi/12),.05));
      emit(arch,shadow);
    }
    const crown=[[1,29.4,1.1,29.85,stone],[1.1,29.85,1.1,30.56,cream],
      [1.1,30.56,.85,30.87,stone],[.85,30.87,.85,33.05,brick],[.85,33.05,.9,33.5,cream]];
    for(const [r,h,R,H,ink] of crown)tier(square,r,h,R,H,ink);
    emit(square(.9,33.5),cream);
    tier(ring,.81,33.5,.81,35.3,brick);tier(ring,.82,35.3,.87,35.65,cream);
    // Open octagonal belfry. Gaps between corner piers reveal the far side.
    const posts=ring(.72,35.65);
    for(const [x,,z] of posts){
      const column=(h,r)=>Array.from({length:6},(_,i)=>[x+r*Math.cos(i*pi/3),h,z+r*Math.sin(i*pi/3)]);
      band(column(35.65,.30),column(39.9,.23),cream);
      band(column(39.9,.23),column(40.3,.37),stone);
    }
    tier(ring,.84,40.3,.85,40.85,cream);
    tier(ring,.85,40.85,.65,42.8,'#d6d8cf');
    tier(ring,.65,42.8,.33,43.65,'#dee0d9');
    tier(ring,.33,43.65,.075,44,cream);
    // Fine metal lattice narrows toward the tip; height follows the AMO figure.
    tier(ring,.071,44,.022,51,'#646660');emit(ring(.022,51),'#646660');
  }
  return {centre,outline,matches,draw,plan};
})();
if(typeof module!=='undefined')module.exports=HarbourTstClock;
