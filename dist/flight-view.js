const FlightView = (() => {
  const base = [58.72, 65.22];
  // Position percentages use the original dispatch chart's 8.7 × 5.8 km grid.
  const bounds = {west:-450,east:450,north:-250,south:650};
  const overviewZoom = 100/(bounds.east-bounds.west);
  const zoomStops = [overviewZoom,.15,.2,.25,.35,.5,.65,.8,1,1.25,1.5,1.75,2,2.25,2.5,2.75,3,3.25,3.5,3.75,4,5,6,8];
  const terrainStops = [...zoomStops,10];
  const landmarkStops=[...terrainStops,12,14,16,20,28,40,56,70];
  const parkChartStops=[...zoomStops,10,12,16,20,28,40];
  function nextZoom(zoom,step,terrain=false,landmark=false,parkChart=false) {
    const stops=terrain?(landmark?landmarkStops:terrainStops):(parkChart?parkChartStops:zoomStops);
    return step>0 ? stops.find(value=>value>zoom) ?? stops.at(-1)
                  : stops.findLast(value=>value<zoom) ?? overviewZoom;
  }
  const bends = {ma: [66.69, 58.2], tai: [51.54, 24.42]};
  const clamp = (x, low = 0, high = 1) => Math.max(low, Math.min(high, x));
  function ease(x) {
    const t = clamp(x);
    return t * t * (3 - 2 * t);
  }
  const departureTurnFraction = .11;

  function timeline(flight, route) {
    const crossing = 1800 + 90 * route.leg;
    const wait = flight.handoff - flight.arrival;
    const pickup = crossing + (wait ? Math.min(1350, 470 + 90 * wait) : 0);
    const returnStart = pickup + 850;
    const touchdown = returnStart + crossing;
    return {flight, route, crossing, pickup, returnStart, touchdown, end: touchdown + 650};
  }

  function onboardPlayback(plan) {
    const departure = routeHeading(plan.flight.key,plan.route.point,0);
    const initial = plan.initialHeading ?? departure;
    const turnDegrees = Math.abs(((departure-initial+540)%360+360)%360-180);
    const turnMs = 3400; // Wall time for a half-turn on a delivery pad.
    const aligned = plan.crossing * departureTurnFraction;
    const phases = [
      {end:aligned, rate:aligned / Math.max(2*aligned, turnMs*turnDegrees/180)},
      {end:plan.pickup, rate:.5},
      {end:plan.returnStart, rate:(plan.returnStart-plan.pickup)/turnMs},
      {end:plan.end, rate:.5}
    ];
    return function advance(elapsed, frameMs) {
      // A stalled frame or background tab should not jump the viewpoint ahead.
      let remaining = Math.min(frameMs,100);
      for (const {end,rate} of phases) {
        if (elapsed >= end) continue;
        const wallMs = (end-elapsed)/rate;
        if (remaining <= wallMs) return elapsed + remaining*rate;
        elapsed = end;
        remaining -= wallMs;
      }
      return plan.end;
    };
  }

  function sample(plan, time) {
    const {flight, route, crossing, pickup, returnStart, touchdown, end} = plan;
    const ms = clamp(time, 0, end);
    const returning = ms >= returnStart;
    const travel = clamp((ms - (returning ? returnStart : 0)) / crossing);
    const distance = ease((travel - departureTurnFraction) / .80);
    const along = returning ? 1 - distance : distance;
    const altitude = ease(travel / .22) * ease((1 - travel) / .25);
    const [ex] = route.point;
    const [x,y] = groundPoint(flight.key,route.point,along);
    let heading=routeHeading(flight.key,route.point,along);
    // Turn on the delivery pad before starting the return leg.
    heading+=180*ease((ms-pickup)/(returnStart-pickup));
    if(Number.isFinite(plan.initialHeading)&&ms<crossing*departureTurnFraction){
      const delta=((heading-plan.initialHeading+540)%360+360)%360-180;
      heading=plan.initialHeading+delta*ease(ms/(crossing*departureTurnFraction));
    }
    const depth = 1 - .39 * (base[1] - y) / (base[1] - 21.65);
    const lift = altitude * 5.8 * depth;
    const bank = (ex < base[0] ? -1 : 1) * (returning ? -1 : 1) *
      5 * altitude * Math.cos(Math.PI * travel);
    const envelope = ease(ms/850) * ease((end-ms)/1120);
    const zoom = 1 + envelope * (.42 + .29 * (1 - Math.sin(Math.PI * along)));

    let phase, minute;
    if (ms < crossing || (returning && ms < touchdown)) {
      phase = travel < .16 ? 'Taking off' : travel > .77 ? 'Approaching' : returning ? 'Returning' : 'Outbound';
      minute = (returning ? flight.handoff + 1 : flight.start) + route.leg * travel;
    } else if (ms < pickup) {
      phase = 'Waiting for pickup';
      minute = flight.arrival + (flight.handoff-flight.arrival) * (ms-crossing)/(pickup-crossing);
    } else if (ms < returnStart) {
      phase = 'Customer handoff';
      minute = flight.handoff + (ms-pickup)/(returnStart-pickup);
    } else {
      phase = 'At Science Park';
      minute = flight.back - 1 + (ms-touchdown)/(end-touchdown);
    }
    return {
      x, y, heading, depth, lift, bank, zoom, phase, minute, returning,
      carrying: ms < pickup,
      motors: ms < crossing || (returning && ms < touchdown),
      groundParcel: ms >= pickup ? 1-ease((ms-returnStart-250)/700) : 0
    };
  }

  function groundPoint(key,end,along){
    const u=1-along;
    return base.map((v,i)=>u*u*v+2*u*along*bends[key][i]+along*along*end[i]);
  }
  function routeHeading(key,end,along){
    const bend=bends[key],u=1-along;
    const east=(u*(bend[0]-base[0])+along*(end[0]-bend[0]))*87;
    const north=-(u*(bend[1]-base[1])+along*(end[1]-bend[1]))*58;
    return Math.atan2(east,north)*180/Math.PI;
  }
  function camera(pose, follow) {
    const scale = 1 + (pose.zoom - 1) * clamp(follow);
    // Translate the scaled artwork only as far as its edges fill the view.
    const left = clamp(50 - pose.x * scale, 100*(1-scale), 0);
    const top = clamp(54 - (pose.y-pose.lift) * scale, 100*(1-scale), 0);
    return {scale, left, top};
  }
  function navigationBounds(x,zoom,frame,halfX=0){
    if(!frame||zoom<1||(x-halfX-50)*87<frame[0]||(x+halfX-50)*87>frame[2])return bounds;
    return {...bounds,north:50+frame[1]/58};
  }
  function hongKongOverview(map){
    return map.zoom===overviewZoom && map.angle===0 && map.x===(bounds.west+bounds.east)/2 && map.y===(bounds.north+bounds.south)/2;
  }
  function drawingBufferSize(width,height,dpr,maxWidth,maxHeight){
    // Limit extra samples, while keeping one pixel per CSS pixel on large displays.
    const extra=Math.max(1,Math.sqrt(3500000/(width*height)));
    const ratio=Math.min(Math.max(1,dpr),2,extra,maxWidth/width,maxHeight/height);
    return [Math.max(1,Math.round(width*ratio)),Math.max(1,Math.round(height*ratio))];
  }
  function mapCamera(pose, follow, map, width, height=1,extensionFrame) {
    const aspect=width/height;
    // The 100 × 100 dispatch coordinates span 8,700 × 5,800 ground metres.
    // Fit that sheet inside the viewport. At overview the spare axis shows margin.
    const worldWidth=Math.min(width,height*1.5),worldHeight=worldWidth/1.5;
    const automatic = camera(pose, follow);
    const radians = map.angle*Math.PI/180;
    const c = Math.cos(radians), s = Math.sin(radians);
    // Project the viewport corners back into artwork coordinates. This gives
    // both the minimum scale that fills the frame and the safe pan limits.
    const spanX = Math.abs(c)+Math.abs(s)/aspect;
    const spanY = Math.abs(c)+Math.abs(s)*aspect;
    const baseScale = map.zoom + overviewZoom*(Math.max(spanX,spanY)-1);
    const scale = baseScale+(automatic.scale-1);
    const halfX=50*spanX*width/(worldWidth*scale),halfY=50*spanY*height/(worldHeight*scale);
    const centre=(p,lo,hi,half)=>2*half>=hi-lo?(lo+hi)/2:clamp(p,lo+half,hi-half);
    const track = clamp(follow);
    const regional=map.regionalLimits&&!hongKongOverview(map)?map.regionalLimits:null;
    const lateral=regional||bounds;
    const x=centre(map.x+(pose.x-map.x)*track,lateral.west,lateral.east,halfX);
    const limits=regional||navigationBounds(x,map.zoom,extensionFrame,halfX);
    const targetY=pose.y-pose.lift-(pose.zoom>1?4*height/(worldHeight*scale):0);
    const y=centre(map.y+(targetY-map.y)*track,limits.north,limits.south,halfY);
    const pixelsPerMetre=worldWidth*scale/8700;
    function project(east,south){
      const dx=(east-(x-50)*87)*pixelsPerMetre,dy=(south-(y-50)*58)*pixelsPerMetre;
      return [width/2+c*dx-s*dy,height/2+s*dx+c*dy];
    }
    return {x,y,scale,c,s,baseScale,width,height,worldWidth,worldHeight,pixelsPerMetre,
      halfEast:halfX*87,halfSouth:halfY*58,project};
  }
  function panBy(view, dx, dy) {
    // Screen deltas are percentages of the viewport width and height.
    return {
      x:view.x-(view.c*dx*view.width+view.s*dy*view.height)/(view.worldWidth*view.scale),
      y:view.y-(-view.s*dx*view.width+view.c*dy*view.height)/(view.worldHeight*view.scale)
    };
  }
  // Fit the visible ground inside the surveyed mesh. An oblique top corner
  // reaches further behind a peak than a simple radius around the target.
  function terrainFrame(target,distance,pitch,c,s,aspect,extent) {
    const [left,top,right,bottom]=extent;
    function footprint(angle) {
      const sp=Math.sin(angle),cp=Math.cos(angle);
      let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity;
      for(const sy of [-.52/(aspect*.78),.48/(aspect*.78)]){
        const near=(sy*distance-target[1]*(cp-sy*sp))/(sp+sy*cp);
        const halfWidth=(distance-near*cp+target[1]*sp)*.5/.78;
        for(const across of [-halfWidth,halfWidth]){
          const x=across*c-near*s,z=across*s+near*c;
          x0=Math.min(x0,x);x1=Math.max(x1,x);
          z0=Math.min(z0,z);z1=Math.max(z1,z);
        }
      }
      return {x0,x1,z0,z1};
    }
    function fits(p){
      return target[0]+p.x0>=left && target[0]+p.x1<=right &&
             target[2]+p.z0>=top && target[2]+p.z1<=bottom;
    }
    // Keep the top ray below the horizon on taller displays.
    pitch=Math.max(pitch,Math.atan(.52/(aspect*.78))+.01);
    let p=footprint(pitch);
    if(!fits(p)){
      let low=pitch,high=Math.PI/2;
      for(let i=0;i<9;i++){
        const mid=(low+high)/2;
        if(fits(footprint(mid)))high=mid;else low=mid;
      }
      pitch=high;p=footprint(pitch);
      if(!fits(p)){
        // At a survey edge the camera is overhead. Fit and recenter its rectangle.
        const ratio=Math.min(1,(right-left)/(p.x1-p.x0),(bottom-top)/(p.z1-p.z0));
        distance=(distance+target[1])*ratio-target[1];
        p=footprint(pitch);
        target=[clamp(target[0],left-p.x0,right-p.x1),target[1],
                clamp(target[2],top-p.z0,bottom-p.z1)];
      }
    }
    return {c,s,target,distance,sp:Math.sin(pitch),cp:Math.cos(pitch)};
  }
  function horizonFrame(target,distance,c,s,extent,groundHeight,pitch=.15){
    // Keep the eye inside the survey when looking out from its edges.
    const [left,top,right,bottom]=extent;
    let reach=distance*Math.cos(pitch);
    for(const [position,direction,lo,hi] of [[target[0],-s,left,right],[target[2],c,top,bottom]]){
      if(Math.abs(direction)>1e-6)reach=Math.min(reach,((direction>0?hi:lo)-position)/direction);
    }
    reach=Math.max(0,reach);
    if(reach<.00001)return {c,s,target,distance,sp:1,cp:0};
    // Raise the sight line where a ridge lies between the eye and the focus.
    let slope=Math.tan(pitch);
    const steps=Math.max(2,Math.ceil(reach/2.2));
    for(let i=1;i<=steps;i++){
      const along=reach*i/steps;
      const y=groundHeight(target[0]-s*along,target[2]+c*along);
      slope=Math.max(slope,(y+.4-target[1])/along);
    }
    const cp=1/Math.hypot(1,slope);
    return {c,s,target,distance:reach/cp,sp:slope*cp,cp};
  }
  return {drawingBufferSize,base, bends, bounds, overviewZoom, maxChartZoom:zoomStops.at(-1), maxParkChartZoom:parkChartStops.at(-1), maxTerrainZoom:terrainStops.at(-1), maxLandmarkZoom:landmarkStops.at(-1), nextZoom, timeline, onboardPlayback, sample, groundPoint, routeHeading, camera, navigationBounds, hongKongOverview, mapCamera, panBy, terrainFrame, horizonFrame};
})();
if (typeof module !== 'undefined' && module.exports) module.exports = FlightView;
