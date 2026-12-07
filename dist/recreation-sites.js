/* Native map geometry for Tai Hang Tung Recreation Ground and Shek O Beach.
   Coordinates use the shared east/south metre grid. See docs/recreation-sites.md. */
const HarbourRecreation=(()=>{
  'use strict';
  const data=typeof module==='undefined'?HarbourRecreationData:require('./recreation-data.js');
  const sites=[
    {id:'tai-hang-tung-recreation-ground',name:'Tai Hang Tung Recreation Ground',point:[-3436,11865],zoom:13,detailZoom:9,bearing:338,tilt:40,
      detail:'Three grass football pitches flank the rugby field. Find the two gateball courts beside the northern jogging loop.'},
    {id:'tai-hang-tung-rugby',name:'Tai Hang Tung rugby pitch',point:[-3431,11892],zoom:26,detailZoom:19,bearing:330,tilt:47,
      detail:'The H-shaped posts mark the rugby pitch. A stormwater storage tank lies beneath this pitch and the football pitch to its south.'},
    {id:'tai-hang-tung-gateball',name:'Tai Hang Tung gateball courts',point:[-3474,11754],zoom:36,detailZoom:27,bearing:334,tilt:42,
      detail:'Two small grass courts share the northwestern enclosure. Each court has three gates and a finishing peg.'},
    {id:'shek-o-beach',name:'Shek O Beach',point:[4832,22852],zoom:9,detailZoom:9,bearing:153,tilt:45,
      detail:'The main beach curves between the village and the rocky southern headland. Four lifeguard towers face the line of floats offshore.'},
    {id:'shek-o-lifeguard-towers',name:'Shek O lifeguard towers',point:[4825,22830],zoom:23,detailZoom:16,bearing:145,tilt:49,
      detail:'Follow the lifeguard towers along the sand. The beach office and village rooftops sit behind them.'},
    {id:'shek-o-barbecue',name:'Shek O barbecue area',point:[4680,22873],zoom:28,detailZoom:20,bearing:155,tilt:42,
      detail:'The barbecue area sits inland of the southern end of the beach, beside the paths to the sand.'},
    {id:'tamar-park',name:'Tamar Park',point:[-4004,17032],zoom:17,detailZoom:13,bearing:156,tilt:44,lookHeight:11.2,
      detail:'Follow the lawns from the amphitheatre past two narrow pools to the Central waterfront.'},
    {id:'tamar-amphitheatre',name:'Tamar Amphitheatre',point:[-3969,17184],zoom:48,detailZoom:46,bearing:350,tilt:23,lookHeight:11.2,
      detail:'Curved seating steps face the open stage at the southern end of Tamar Park.'},
    {id:'tamar-floating-platform',name:'Tamar floating platform',point:[-4027,17027],zoom:42,detailZoom:30,bearing:336,tilt:42,lookHeight:11.2,
      detail:'A timber platform sits between the two water features on the landscaped podium.'},
    {id:'central-promenade',name:'Central and Western District Promenade – Central Section',point:[-4032,16831],zoom:10,detailZoom:8.5,bearing:166,tilt:45,
      detail:'Follow the harbourfront past Culture Plaza, the viewing platforms and the pet garden.'},
    {id:'central-culture-plaza',name:'Central waterfront Culture Plaza',point:[-4066,16853],zoom:26,detailZoom:20,bearing:159,tilt:44,
      detail:'Culture Plaza opens onto the harbour. Paths lead inland toward Tamar Park and east to the viewing platforms.'},
    {id:'central-promenade-lookouts',name:'Central promenade viewing platforms',point:[-3909,16836],zoom:29,detailZoom:21,bearing:169,tilt:50,lookHeight:7.7,
      detail:'Four lookouts project toward Victoria Harbour. The enclosed pet garden lies just inland.'}
  ];
  const guides=[
    ['tai-hang-tung-recreation-ground',['tai-hang-tung-rugby','tai-hang-tung-gateball'],
      'https://www.lcsd.gov.hk/ls/tender/en/list/forms/LCLSQLRKSSPTHTRG202001_EN.pdf#page=93'],
    ['shek-o-beach',['shek-o-lifeguard-towers','shek-o-barbecue'],
      'https://www.lcsd.gov.hk/en/beach/index/beach-location-hk/beach-address-south.html'],
    ['tamar-park',['tamar-amphitheatre','tamar-floating-platform'],'tp/layout_map.html'],
    ['central-promenade',['central-culture-plaza','central-promenade-lookouts'],'cwdpc/map.html']
  ];
  const styles={
    'park-paving':['#c9c6b8',.073,0],'lookout-terrace':['#d1bc9f',.087,0],
    'waterfront-lawn':['#86ad73',.093,60],'culture-plaza':['#d4bfa8',.096,0],
    'pet-garden':['#91ae74',.099,0],'tamar-water':['#699e9c',.102,0],
    'floating-deck':['#b8936b',.108,0],amphitheatre:['#d3c4ac',.101,0],
    grounds:['#98aa81',.083,54],sand:['#e6d1a1',.052,0],'wet-sand':['#c8b68e',.061,0],
    rock:['#a79e91',.062,0],barbecue:['#c2ac88',.097,0],picnic:['#b5aa88',.096,0],
    'mini-golf':['#8faa77',.095,0],'car-park':['#92918a',.086,0],
    'grass-football':['#77a463',.103,0],rugby:['#78a267',.103,0],gateball:['#95ac75',.103,0]
  };
  const lineStyles={stream:['#83abb0',1.4,.07],floatline:['#c9b777',.38,.014],
    'waterside-path':['#dfd5c2',3.3,.119],'paving-joint':['#a79b8f',.28,.105],
    'deck-joint':['#947456',.1,.114]};
  const fields=new Set(['grass-football','rugby','gateball']);
  // Interpolate inside the actual four corners so stripes, touchlines and posts agree.
  function fieldFrame(ring){
    let [a,b,c,d]=ring;
    const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
    if(distance(a,b)<distance(b,c))[a,b,c,d]=[b,c,d,a];
    const length=(distance(a,b)+distance(d,c))/2,width=(distance(a,d)+distance(b,c))/2;
    const at=(s,t,h=0)=>{
      const u=s/length+.5,v=t/width+.5;
      return [(1-v)*((1-u)*a[0]+u*b[0])+v*((1-u)*d[0]+u*c[0]),h,
              (1-v)*((1-u)*a[1]+u*b[1])+v*((1-u)*d[1]+u*c[1])];
    };
    return {at,length,width};
  }
  function fieldSurface(kind,ring,emit){
    if(!fields.has(kind))return;
    const {at,length,width}=fieldFrame(ring),paint='#f3efdc';
    function quad(x,y,X,Y,h,ink){emit([at(x,y,h),at(X,y,h),at(X,Y,h),at(x,Y,h)],ink)}
    function line(x,y,X,Y,ink=paint,thickness=.32){
      const len=Math.hypot(X-x,Y-y),dx=-(Y-y)/len*thickness/2,dy=(X-x)/len*thickness/2;
      emit([at(x+dx,y+dy,.55),at(X+dx,Y+dy,.55),at(X-dx,Y-dy,.55),at(x-dx,y-dy,.55)],ink);
    }
    function box(x,y,X,Y){line(x,y,X,y);line(X,y,X,Y);line(X,Y,x,Y);line(x,Y,x,y)}
    const L=length/2-1,W=width/2-1;
    if(kind==='gateball'){
      for(const x of [-length/4,length/4])box(x-10,-7.5,x+10,7.5);
      return;
    }
    const stripe=2*L/10;
    for(let i=0;i<10;i+=2)quad(-L+i*stripe,-W,-L+(i+1)*stripe,W,.28,'#86ad71');
    box(-L,-W,L,W);line(0,-W,0,W);
    if(kind==='grass-football'){
      const radius=Math.min(9.15,W*.30);
      for(let i=0;i<40;i++){const a=i*Math.PI/20,b=(i+1)*Math.PI/20;line(radius*Math.cos(a),radius*Math.sin(a),radius*Math.cos(b),radius*Math.sin(b))}
      for(const side of [-1,1]){
        for(const [depth,w] of [[5.5,9.16],[Math.min(16.5,L*.35),Math.min(20.16,W*.75)]]){
          const x=side*L,X=x-side*depth;
          line(x,-w,X,-w);line(X,-w,X,w);line(X,w,x,w);
        }
      }
    }else{
      for(const s of [-1,1]){
        const tryX=s*(L-8);
        line(tryX,-W,tryX,W);line(tryX-s*22,-W,tryX-s*22,W);
        for(let t=-W+1;t<W;t+=8)line(s*10,t,s*10,Math.min(t+3,W));
      }
    }
  }
  // Match cityBlocks' level roof over sloping ground, including its minimum clearance.
  function roofFloor(roof,terrain){
    const elevations=roof.vertices.map(([x,z])=>terrain(x*.022,z*.022)),height=roof.height*.022;
    return Math.max(elevations.reduce((s,y)=>s+y,0)/elevations.length+height,
      Math.max(...elevations)+Math.min(height,.04));
  }
  function waterfrontFloor(site,terrain){
    if(!site.roof)return terrain;
    const top=roofFloor(site.roof,terrain);
    if(!site.ramp)return ()=>top;
    return (x,z)=>{
      const zTop=16942+(x/.022+4002)*9/63;
      const fraction=Math.min(1,Math.max(0,1-(zTop-z/.022)/92));
      const ground=terrain(x,z);
      return ground+(top-ground)*fraction;
    };
  }
  function waterfrontFixtures(site,put,prism,bar){
    function rail(a,b,height,colour,emit){
      const length=Math.hypot(a[0]-b[0],a[1]-b[1]);
      if(length<.3)return;
      const n=Math.ceil(length/3);
      for(let i=0;i<n;i++)prism(a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n,.15,.15,0,height,colour,emit);
      for(const h of [height*.42,height])bar([a[0],h,a[1]],[b[0],h,b[1]],.075,colour,emit);
    }
    for(const [kind,[ring]] of site.areas){
      if(kind==='amphitheatre'){
        const emit=(p,c)=>put(p,c,.101);
        const cx=-3968.5,cz=17184.3;
        const at=(p,r,h)=>[cx+(p[0]-cx)*r,h,cz+(p[1]-cz)*r];
        for(let i=1;i<ring.length;i++){
          const a=ring[i-1],b=ring[i];
          // Leave the harbour-facing opening and the accessible aisle clear.
          if((a[1]+b[1])/2<cz-2||Math.abs((a[0]+b[0])/2-cx)<1.4)continue;
          for(let row=0;row<5;row++){
            const inner=.47+row*.098,outer=inner+.095,h=.33*(row+1);
            emit([at(a,inner,h-.33),at(b,inner,h-.33),at(b,inner,h),at(a,inner,h)],'#a89c89');
            emit([at(a,inner,h),at(b,inner,h),at(b,outer,h),at(a,outer,h)],row%2?'#d2be9e':'#dfd0b5');
          }
        }
      }else if(kind==='pet-garden'){
        const emit=(p,c)=>put(p,c,.099);
        for(let i=1;i<ring.length;i++){
          const a=ring[i-1],b=ring[i];
          // Leave an opening at the southwestern approach.
          if(a[0]<-3920&&a[1]>16908)continue;
          rail(a,b,1.1,'#667766',emit);
        }
      }
    }
    for(const [kind,[x,z]] of site.points){
      if(kind!=='lookout')continue;
      const emit=(p,c)=>put(p,c,.098);
      const corner=(u,v)=>[x+u-.17*v,z+.17*u+v];
      const ends=[corner(-4,1.8),corner(-4,-3.4),corner(4,-3.4),corner(4,1.8)];
      for(let i=1;i<ends.length;i++)rail(ends[i-1],ends[i],1.25,'#8a9794',emit);
    }
  }
  function fixtures(key,site,put,prism,bar){
    if(key.startsWith('tamar-')||key.startsWith('central-'))waterfrontFixtures(site,put,prism,bar);
    let lift=.103;
    const emit=(p,c)=>put(p,c,lift);
    const pole=(p,h,r,colour)=>prism(p[0],p[2],r,r,0,h,colour,emit);
    for(const [kind,[ring]] of site.areas){
      if(!fields.has(kind))continue;
      const {at,length}=fieldFrame(ring),L=length/2-1;
      if(kind==='gateball'){
        for(const center of [-length/4,length/4]){
          for(const [u,v] of [[-7,-4],[6,4],[-5,3]]){
            const left=at(center+u,v-.16,.28),right=at(center+u,v+.16,.28);
            pole(left,.28,.08,'#b95341');pole(right,.28,.08,'#b95341');bar(left,right,.04,'#b95341',emit);
          }
          pole(at(center,0),.25,.09,'#e2bc52');
        }
        continue;
      }
      for(const side of [-1,1]){
        const rugby=kind==='rugby',x=side*(rugby?L-8:L);
        const half=rugby?2.8:3.66,h=rugby?3:2.44;
        for(const v of [-half,half]){
          pole(at(x,v),rugby?8:h,.19,'#f1ede0');
          if(!rugby)bar(at(x,v,h),at(x+side,v,.2),.07,'#d3d4c6',emit);
        }
        bar(at(x,-half,h),at(x,half,h),.11,'#f1ede0',emit);
      }
    }
    for(const [type,[x,z]] of site.points){
      lift=type==='lifeguard'?.052:.090;
      if(type==='lifeguard'){
        for(const dx of [-1.1,1.1])for(const dz of [-.9,.9])
          prism(x+dx,z+dz,.22,.22,0,3.9,'#d5cec1',emit);
        prism(x,z,2.8,2.35,2,2.28,'#d8d1bc',emit);
        prism(x,z+.9,2.6,.16,2.28,2.85,'#ede6cf',emit);
        for(const dx of [-1.4,1.4])
          bar([x+dx,3.92,z-1.22],[x+dx,4.46,z],.09,'#95483d',emit);
        for(const side of [-1,1])emit([[x-1.62,3.92,z+side*1.45],[x+1.62,3.92,z+side*1.45],
          [x+1.62,4.47,z],[x-1.62,4.47,z]],side<0?'#a95947':'#bc7160');
        for(const dx of [-.35,.35])bar([x+dx,0,z-2.15],[x+dx,2.25,z-1.0],.055,'#b4b4a4',emit);
        for(let i=1;i<=6;i++){
          const dz=-2.15+i*.16,h=i*.32;
          bar([x-.35,h,z+dz],[x+.35,h,z+dz],.045,'#a6a596',emit);
        }
      }else if(type==='bench'){
        prism(x,z,1.7,.45,.32,.48,'#af875d',emit);
        for(const dx of [-.56,.56])prism(x+dx,z,.17,.35,0,.32,'#797868',emit);
      }
    }
    if(key!=='shek-o-beach')return;
    lift=.097;
    // Illustrative grill stations within the mapped public barbecue enclosure.
    for(const [x,z] of [[4671,22854],[4675,22860],[4675,22868],[4677,22875],[4678,22884],[4686,22888]]){
      prism(x,z,1.5,1.25,0,.82,'#a48770',emit);
      prism(x,z,1.12,.85,.82,.89,'#4d4b43',emit);
      prism(x+2.1,z,1.55,.66,.64,.78,'#b29c7f',emit);
      for(const dz of [-.76,.76])prism(x+2.1,z+dz,1.45,.36,.26,.42,'#a28969',emit);
    }
  }
  function floats(site,emit){
    // One continuous spacing interval along the bent net. Heights are relative to water.
    const line=site.lines.find(([k])=>k==='floatline');
    if(!line)return;
    let carry=0,n=0;
    for(let i=1;i<line[1].length;i++){
      const a=line[1][i-1],b=line[1][i],dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);
      for(;carry<length;carry+=5.5){
        const x=a[0]+dx*carry/length,z=a[1]+dz*carry/length,large=n++%5===0,r=large?.6:.36;
        const ring=Array.from({length:8},(_,k)=>[x+r*Math.cos(k*Math.PI/4),.25,z+r*Math.sin(k*Math.PI/4)]);
        for(let k=0;k<8;k++)emit([ring[k],ring[(k+1)%8],[x,large?.94:.52,z]],large?'#db742f':'#e8bb5b');
      }
      carry-=length;
    }
  }
  return {sites,guides,data,styles,lineStyles,fields,fieldFrame,fieldSurface,roofFloor,waterfrontFloor,fixtures,floats};
})();
if(typeof module!=='undefined')module.exports=HarbourRecreation;
