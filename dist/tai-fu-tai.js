/* Tai Fu Tai: measured perimeter, with illustrated roof and courtyard details.
   © Hong Kong SAR Government, Lands Department, via the CSDI Portal.
   https://portal.csdi.gov.hk/csdi-webpage/doc/TNC */
const HarbourTaiFuTai=(()=>{
  'use strict';
  const id='tai-fu-tai-mansion',origin=[-13181.77,-7141.61];
  const survey={oid:27571,base:5,top:11,ring:[
    [-13190.92,-7152.97],[-13194.65,-7133.35],[-13190.53,-7132.58],[-13190.54,-7132.51],
    [-13187.82,-7132.01],[-13187.54,-7133.53],[-13172.12,-7130.66],[-13168.74,-7148.85]]};
  const site={id,name:'Tai Fu Tai Mansion',point:origin,zoom:40,detailZoom:99,bearing:28,tilt:49,lookHeight:.6,
    detail:'In San Tin, two halls frame an open courtyard at Tai Fu Tai Mansion. Look for the recessed entrance, granite base and tiled roofs. The layout details are illustrative. Footprint and height © Hong Kong SAR Government, Lands Department, via the CSDI Portal.'};
  const source='https://www.amo.gov.hk/en/historic-buildings/monuments/new-territories/monuments_32/index.html';
  const co=.983181914443856,si=.182628921889481;
  const xy=(u,v)=>[origin[0]+u*co-v*si,origin[1]+u*si+v*co];
  const rect=(l,t,r,b)=>[xy(l,t),xy(r,t),xy(r,b),xy(l,b)];
  const close=ring=>[...ring,ring[0]];
  // Relative arrangement follows AMO's interpretation. These are not surveyed room sizes.
  const halls=[[-6.40,-9.16,7.15,-3.25,3.88,5.62,'main-hall'],
    [-6.40,2.85,7.15,8.82,3.73,5.42,'entrance-hall']];
  const wings=[[-6.40,-3.25,-2.43,2.85,3.45,4.68,'west-side-chamber'],
    [2.55,-3.25,7.15,2.85,3.52,4.91,'east-side-chamber'],
    [-10.85,-9.15,-7.15,-4.05,2.82,3.99,'west-annex-rear'],
    [-10.85,-3.85,-7.15,1.40,2.84,4.06,'west-annex-middle'],
    [-10.85,1.62,-7.15,10.19,2.87,4.08,'west-annex-front'],
    [7.32,-9.16,11.19,-3.86,3.08,4.35,'east-parlour'],
    [7.32,2.34,11.19,8.77,3.01,4.26,'east-annex']];
  const courts=[[-2.43,-3.25,2.55,2.85,'central-courtyard'],[7.32,-3.86,11.19,2.34,'east-courtyard']];
  const art=(oid,ring,fill)=>({oid,rings:[close(ring)],fill});
  const roofPlan=[art('survey-envelope',survey.ring,'#b1a99a')];
  for(const [l,t,r,b,key] of courts)roofPlan.push(art(key,rect(l,t,r,b),'#d9c9af'));
  for(const [l,t,r,b,,,key] of [...halls,...wings]){
    const m=(t+b)/2;
    roofPlan.push(art(key,rect(l,t,r,b),'#354440'),
      art(key+'-near',rect(l+.11,m,r-.11,b-.11),'#74837b'),
      art(key+'-far',rect(l+.11,t+.11,r-.11,m),'#536662'),
      art(key+'-ridge',rect(l+.11,m-.09,r-.11,m+.09),'#959485'));
  }
  const styles={'tai-fu-tai-envelope':['#afa897',.005,0]};
  const data={[id]:{bounds:[-13196,-7154,-13167,-7128],
    areas:[['tai-fu-tai-envelope',[close(survey.ring)]]],lines:[],points:[],trees:[],chartRoofPlan:roofPlan}};
  function fixtures(put){
    const face=(points,ink)=>put(points.map(([u,h,v])=>{
      const [x,z]=xy(u,v);return [x,h,z];
    }),ink,.011,origin);
    const front=(a,b,v,lo,hi,ink)=>face([[a,lo,v],[b,lo,v],[b,hi,v],[a,hi,v]],ink);
    function walls(l,t,r,b,e){
      const q=[[l,t],[r,t],[r,b],[l,b]];
      for(let i=0;i<q.length;i++){
        const [u,v]=q[i],[x,z]=q[(i+1)%q.length];
        const band=(a,b,ink)=>face([[u,a,v],[x,a,z],[x,b,z],[u,b,v]],ink);
        band(-.65,.46,'#b1a894');band(.46,e,'#879591');
      }
    }
    function roof(l,t,r,b,e,p,isHall){
      const m=(t+b)/2,turn=isHall?.28:.10,segments=[[l,turn],[l+.45,0],[r-.45,0],[r,turn]];
      for(const [v,ink] of [[t,'#526762'],[b,'#6a7971']]){
        const h=(x,raise,f)=>[x,e+(p-e)*(1-Math.pow(1-f,1.21))+raise*(.4+.6*f),m+(v-m)*(1-f)];
        for(let i=1;i<segments.length;i++){
          const [a,y]=segments[i-1],[b,z]=segments[i];
          for(let j=0;j<4;j++)face([h(a,y,j/4),h(b,z,j/4),h(b,z,(j+1)/4),h(a,y,(j+1)/4)],ink);
          face([[a,p+y,m-.11],[b,p+z,m-.11],[b,p+z,m+.11],[a,p+y,m+.11]],isHall?'#ada688':'#859082');
        }
      }
      for(const x of [l,r])face([[x,e,t],[x,p+turn,m],[x,e,b]],'#82918b');
    }
    for(const [l,t,r,b,e,p,key] of [...halls,...wings]){
      if(key==='entrance-hall'){
        // Three facade bays with a sheltered, recessed entrance in the middle.
        walls(l,t,-1.42,b,e);walls(1.48,t,r,b,e);
        front(-1.42,1.48,b-.46,-.65,e,'#546761');
        for(const [a,z] of [[-1.43,-.91],[.94,1.49]])front(a,z,b+.018,0,2.62,'#c8c0af');
        front(-1.44,1.49,b+.018,2.59,2.84,'#c8c0af');
        front(-.81,.86,b+.029,3.06,3.35,'#854f48');
        for(const [a,z] of [[l+.45,-1.77],[1.73,r-.42]])front(a,z,b+.023,3.10,3.40,'#d6c9ad');
      }else walls(l,t,r,b,e);
      roof(l,t,r,b,e,p,key.endsWith('-hall'));
    }
    for(const [l,t,r,b] of courts)face([[l,.09,t],[r,.09,t],[r,.09,b],[l,.09,b]],'#c8bca6');
  }
  return {site,source,survey,data,styles,fixtures};
})();
if(typeof module!=='undefined')module.exports=HarbourTaiFuTai;
