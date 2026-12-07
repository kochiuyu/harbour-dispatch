/* Surveyed exterior at Chek Lap Kok and scorecard viewpoints on Lantau. */
const HarbourLantauVenues=(()=>{
  'use strict';
  const scorecard='https://www.dbgc.hk/icms/File/dbgc/Scorecard/DBGC_Scorecard_2023_12_S.pdf';
  const golf=[
    {id:'discovery-bay-golf-club',name:'Discovery Bay Golf Club',point:[-20596,16528],zoom:2.35,detailZoom:2.2,bearing:3,tilt:35,
      detail:'Three nine-hole courses wind across the hills above Discovery Bay. Follow Diamond west along the ridge, Ruby northeast and Jade around the southeastern ponds.'},
    {id:'discovery-bay-diamond',name:'Diamond Course',point:[-21353,16678],zoom:5.5,detailZoom:5.2,bearing:346,tilt:39,
      detail:'Diamond follows the narrow western ridge. Pale bunkers and strips of woodland separate the fairways.'},
    {id:'discovery-bay-ruby',name:'Ruby Course',point:[-20034,16293],zoom:6.2,detailZoom:5.6,bearing:25,tilt:36,
      detail:'Ruby climbs the northeastern hillside above the clubhouse and the large central pond.'},
    {id:'discovery-bay-jade',name:'Jade Course',point:[-19834,16715],zoom:6.3,detailZoom:5.6,bearing:345,tilt:35,
      detail:'Jade turns around ponds in the southeastern part of the course. The sand bunkers stand out against the greens.'}
  ];
  const cargo={id:'cathay-pacific-cargo-terminal',name:'Cathay Pacific Cargo Terminal',point:[-28812,15157],zoom:13,detailZoom:11,bearing:340,tilt:51,lookHeight:15,recreationSite:true,
    detail:'Cathay Cargo Terminal stands south of the passenger terminals at Chek Lap Kok. The broad white hall rises above a stepped roof and faces the public side of the airport cargo district.'};
  const ring=[[-28643,15187],[-28659,15141],[-28651,15138],[-28668,15090],[-28685,15041],[-28694,15015],[-28747,15033],[-28990,15117],[-28931,15287]];
  const data={[cargo.id]:{bounds:[-28995,15011,-28639,15291],areas:[["event-paving",[[...ring,ring[0]]]]],lines:[],points:[],trees:[],chartRoof:true}};
  function terminal(put){
    const emit=(vertices,colour)=>put(vertices,colour,.012,cargo.point);
    const p=(u,h,v)=>[-28990+.945*u+.326*v,h,15117-.326*u+.945*v];
    const rect=(u,v,U,V,h)=>[p(u,h,v),p(U,h,v),p(U,h,V),p(u,h,V)];
    const box=(u,v,U,V,low,high,wall,roof)=>{
      const a=rect(u,v,U,V,low),b=rect(u,v,U,V,high);
      for(let i=0;i<4;i++){const j=(i+1)%4;emit([a[i],a[j],b[j],b[i]],wall)}
      emit(b,roof);
    };
    // CSDI 108174. The lower terraced roof follows the surveyed change of line at the east end.
    for(let i=0;i<ring.length;i++){
      const a=ring[i],b=ring[(i+1)%ring.length];
      const point=(t,h)=>[a[0]+(b[0]-a[0])*t,h,a[1]+(b[1]-a[1])*t];
      emit([point(0,0),point(1,0),point(1,22),point(0,22)],'#dbd9cd');
      emit([[-28813,22,15153],point(0,22),point(1,22)],'#888c8b');
      const bays=Math.max(1,Math.round(Math.hypot(a[0]-b[0],a[1]-b[1])/13));
      for(let j=0;j<bays;j++)for(const [h,H] of [[.7,3.6],[9.1,10.5],[15.8,17.1]]){
        const l=(j+.07)/bays,r=(j+.92)/bays;
        // Small outward displacement keeps the window ribbons visible against the wall.
        const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
        const sash=(t,y)=>{const q=point(t,y);q[0]-=.12*dz/len;q[2]+=.12*dx/len;return q};
        emit([sash(l,h),sash(r,h),sash(r,H),sash(l,H)],'#65716e');
      }
    }
    // Roof massing and the recessed strips follow the operator's exterior illustration.
    box(80,4,209,159,22,35.4,'#dedfd8','#e9e9df');
    for(let u=89;u<207;u+=19)for(let v=14;v<155;v+=26)
      emit(rect(u,v,u+8,v+1.6,35.5),'#aeb5b3');
    box(53,146,231,178.8,22,37.9,'#f0eede','#e9e9e1');
    for(const [left,right] of [[6,34],[36,51],[233,259],[277,302]]){
      box(left,9,right,91,22,25.6,'#cecec2','#999c97');
      box(left,102,right,143,22,27.9,'#e1dfd0','#a0a29c');
    }
    for(let u=55;u<78;u+=2.5)emit(rect(u,14,u+.65,135,22.15),'#b8bcb7');
    for(const [left,right] of [[58,132],[145,218]])emit([p(left,23,179),p(right,23,179),p(right,24.1,179),p(left,24.1,179)],'#717670');
    // Small coloured lettering panel, in the position of the public-facing building name.
    emit([p(157,30,179.05),p(213,30,179.05),p(213,30.65,179.05),p(157,30.65,179.05)],'#3e7168');
  }
  function isGolfSurface(kind,rings){
    return kind==='grounds'&&rings[0]?.length>0&&rings[0].every(([x,z])=>x>=-21950&&x<=-19262&&z>=15975&&z<=17063);
  }
  return {golf,cargo,data,terminal,ring,scorecard,isGolfSurface};
})();
if(typeof module!=='undefined')module.exports=HarbourLantauVenues;
