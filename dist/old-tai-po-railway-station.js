/* Old Tai Po Market Railway Station.
   Exterior references only: https://www.amo.gov.hk/en/historic-buildings/monuments/new-territories/monuments_29/index.html
   The monument plan covers more than this one LandsD building; no museum boundary, track or interior is modelled. */
const HarbourOldTaiPoRailwayStation=(()=>{
  'use strict';
  const oid=100207,baseHeight=12.4,topHeight=20;
  const source='https://portal.csdi.gov.hk/server/rest/services/common/landsd_rcd_1637211194312_35158/FeatureServer/0/query?objectIds=100207&outSR=4326&returnGeometry=true&outFields=OBJECTID%2CBuildingNameEN%2CBuildingNameTC%2CBuildingCSUID%2CBaseHeight%2CTopHeight%2CDateStamp%2CShape__Area&f=geojson';
  // The single LandsD ring, projected by bake_outdoors.grid, local east/south metres.
  const outline=[
    [-4133.706,-1361.588],[-4125.146,-1368.34],[-4128.52,-1372.675],[-4127.727,-1373.333],
    [-4131.304,-1377.669],[-4131.993,-1377.189],[-4135.368,-1381.27],[-4143.928,-1374.596],
    [-4140.707,-1370.387],[-4141.678,-1369.527],[-4138.101,-1365.114],[-4137.105,-1365.797]
  ];
  const place={
    id:'old-tai-po-market-railway-station',name:'Old Tai Po Market Railway Station',
    point:[-4134.590,-1371.411],zoom:40,detailZoom:70,bearing:64,tilt:54,lookHeight:2.4,recreationSite:true,
    detail:'The 1913 building housed the former Tai Po Market railway station and is now part of the Hong Kong Railway Museum. The 2D outline is surveyed; the 3D tiled roofs and exterior details are illustrative. Outline and height © Hong Kong SAR Government, Lands Department, via the CSDI Portal.'
  };
  const legacy='M-4125,-1368l-6,-10 -1,1 -3,-4 -9,6 2,5 8,8z';
  const oldRing=[[-4125,-1368],[-4131,-1378],[-4132,-1377],[-4135,-1381],[-4144,-1375],[-4142,-1370],[-4134,-1362]];
  const m=.022;
  function applies(tile,layer){
    if(layer!=='detail'||tile.bounds.length!==5)return false;
    return tile.bounds.every((v,i)=>v===[-4509,-1517,-3737,-702,3][i]);
  }
  function matches(style,height,lengths,ring){
    return style===0&&Math.abs(height-7.6)<1e-8&&lengths.length===1&&lengths[0]===7&&ring.length===7&&
      oldRing.every(([x,z],i)=>Math.abs(ring[i][0]-x*m)<1e-8&&Math.abs(ring[i][2]-z*m)<1e-8);
  }
  function replaceChart(buildings){
    let count=0;
    const paths=buildings.map(([style,d])=>{
      if(style!=='shatin-low')return [style,d];
      const pieces=d.split(legacy);
      count+=pieces.length-1;return [style,pieces.join('')];
    });
    return count===1?{paths,matched:true}:{paths:buildings,matched:false};
  }
  function drawChart(parent,document){
    const path=document.createElementNS('http://www.w3.org/2000/svg','path');
    for(const [k,v] of Object.entries({'data-model':place.id,'data-survey-id':oid,
      'd':'M'+outline.map(p=>p.join(',')).join('L')+'Z',
      'fill':'#bfd9d1','stroke':'#245950','stroke-width':.63,'pointer-events':'none'}))path.setAttribute(k,v);
    parent.appendChild(path);
  }

  // Illustrative roof sectors in station axes: u runs along the wings;
  // v points from the historic track-side elevation to the rear. Use the
  // first surveyed end edge for orientation, not synthetic rotated bounds.
  const [ox,oz]=place.point;
  const span=Math.hypot(outline[1][0]-outline[0][0],outline[1][1]-outline[0][1]);
  const bx=(outline[1][0]-outline[0][0])/span,bz=(outline[1][1]-outline[0][1])/span;
  const into=([x,z])=>[-bz*(x-ox)+bx*(z-oz),bx*(x-ox)+bz*(z-oz)];
  const scene=([u,v],h)=>[ox-bz*u+bx*v,h,oz+bx*u+bz*v];
  const plan=outline.map(into),cuts=[-2.93,2.81];
  const central=u=>u>cuts[0]&&u<cuts[1];
  const roof=(v,mid)=>{
    const peak=mid?topHeight:18.48,eave=mid?17.19:15.88;
    return eave+(peak-eave)*Math.max(0,1-Math.abs(v)/(mid?6.70:5.58));
  };
  const wallFloor=(point,groundAt)=>{
    const [x,,z]=scene(point,0);
    // Keep the walls in contact even where the existing ground is slightly
    // lower than the measured base. Any buried wall is naturally occluded.
    return Math.min(baseHeight,groundAt(x,z))-.05;
  };
  const mix=(a,b,f)=>a.map((v,i)=>v+(b[i]-v)*f);
  function breaks(a,b,values,k){
    return values.map(c=>(c-a[k])/(b[k]-a[k])).filter(t=>t>1e-8&&t<1-1e-8);
  }
  function clip(poly,axis,at,side){
    const result=[];
    poly.forEach((a,i)=>{
      const b=poly[(i+1)%poly.length],av=(a[axis]-at)*side,bv=(b[axis]-at)*side;
      if(av>=0)result.push(a);
      if(av*bv<0)result.push(mix(a,b,av/(av-bv)));
    });
    return result;
  }
  function draw(emit,groundAt,strips){
    const face=(pts,t,ink)=>emit(pts.map(p=>scene(p,t(p))),ink);
    const wall=(a,b,low,high,ink)=>emit([scene(a,low(a)),scene(b,low(b)),scene(b,high(b)),scene(a,high(a))],ink);
    plan.forEach((a,i)=>{
      const b=plan[(i+1)%plan.length],split=[0,...breaks(a,b,cuts,0),...breaks(a,b,[0],1),1].sort((x,y)=>x-y);
      for(let j=1;j<split.length;j++){
        const p=mix(a,b,split[j-1]),q=mix(a,b,split[j]);
        const mid=central((p[0]+q[0])/2),top=v=>roof(v[1],mid);
        const foot=v=>wallFloor(v,groundAt);
        wall(p,q,foot,()=>13.88,'#d2c2a2');
        wall(p,q,()=>13.88,v=>top(v)-.38,'#d4d9d5');
        if(mid&&p[1]<-6.25&&q[1]<-6.25){
          wall(p,q,v=>top(v)-.38,v=>top(v)-.21,'#925650');
          wall(p,q,v=>top(v)-.21,top,'#3f625b');
        }else wall(p,q,v=>top(v)-.38,top,'#626d67');
      }
    });
    const ring=[...plan,plan[0]];
    strips([ring],quad=>{
      // Split the ring on the roof planes before giving each sector its pitch.
      const sectors=[clip(quad,0,cuts[0],-1),clip(clip(quad,0,cuts[0],1),0,cuts[1],-1),clip(quad,0,cuts[1],1)];
      for(let i=0;i<3;i++){
        const mid=i===1,limit=mid?.24:.20;
        for(const [v0,v1,ink] of [[-20,-limit,mid?'#525c5a':'#616966'],[-limit,0,mid?'#416963':'#495655'],
          [0,limit,mid?'#3d5e58':'#465451'],[limit,20,mid?'#59635e':'#68716c']]){
          const poly=clip(clip(sectors[i],1,v0,1),1,v1,-1);
          if(poly.length>=3)face(poly,v=>roof(v[1],mid),ink);
        }
      }
    });
    // Close the exposed step between the taller central bay and the wing roofs.
    for(const u of cuts){
      const touches=plan.flatMap((a,i)=>{
        const b=plan[(i+1)%plan.length],at=(u-a[0])/(b[0]-a[0]);
        return at>=0&&at<1?[mix(a,b,at)[1]]:[];
      }).sort((a,b)=>a-b);
      for(let i=1;i<touches.length;i+=2){
        const bands=[touches[i-1],...[0].filter(v=>v>touches[i-1]&&v<touches[i]),touches[i]];
        for(let j=1;j<bands.length;j++)
          wall([u,bands[j-1]],[u,bands[j]],p=>roof(p[1],false),p=>roof(p[1],true),'#c7ceca');
      }
    }
  }
  return {place,oid,source,outline,baseHeight,topHeight,applies,matches,replaceChart,drawChart,draw};
})();
if(typeof module!=='undefined')module.exports=HarbourOldTaiPoRailwayStation;
