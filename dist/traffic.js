/* Scenery uses real seconds and never advances the dispatch clock. */
const HarbourTraffic = (() => {
  'use strict';
  const paths = typeof module === 'undefined' ? ToloCarriageways : require('./highway-paths.js');
  const lanes = paths.map(points => {
    const distances = [0];
    for (let i = 1; i < points.length; i++) {
      const [x, z] = points[i], [lastX, lastZ] = points[i - 1];
      distances.push(distances[i - 1] + Math.hypot(x - lastX, z - lastZ));
    }
    return {points, distances, length: distances[distances.length - 1]};
  });
  const models = {
    car: {length: 23, width: 10, height: 6},
    van: {length: 29, width: 11, height: 9},
    bus: {length: 44, width: 12, height: 13}
  };
  const colours = ['#fff0d1', '#ce5c4a', '#d7e5ec', '#3c8799', '#e4b366', '#becac8'];
  let regionalNetwork;
  function nearby(x,z,radius,seconds,focus){
    if(!regionalNetwork){
      const data=typeof module==='undefined'?HarbourHighwayData:require('./highway-data.js');
      const traffic=typeof module==='undefined'?HarbourRoadTraffic:require('./regional-traffic.js');
      regionalNetwork=traffic.build(data.segments,data.names,lanes);
    }
    return regionalNetwork.nearby(x,z,radius,seconds,focus);
  }
  const fleet = [];
  let seed = 31457;
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  lanes.forEach((lane, direction) => {
    // A lane shares a cruising speed so a car never drives through the one ahead.
    for (let offset = direction ? 97 : 32; offset < lane.length - 60; offset += 115 + random() * 225) {
      const mix = random(), kind = mix < .09 ? 'bus' : mix < .30 ? 'van' : 'car';
      const colour = kind === 'bus' ? '#f0b85c' : colours[Math.floor(random() * colours.length)];
      fleet.push({lane, offset, speed: direction ? 21 : 23, kind, colour});
    }
  });
  function position(vehicle, seconds) {
    const {lane} = vehicle, d = (vehicle.offset + seconds * vehicle.speed) % lane.length;
    let low = 0, high = lane.points.length - 1;
    while (high - low > 1) {
      const mid = (low + high) >> 1;
      if (lane.distances[mid] <= d) low = mid;
      else high = mid;
    }
    const [x, z] = lane.points[low], [endX, endZ] = lane.points[high];
    const dx = endX - x, dz = endZ - z, span = lane.distances[high] - lane.distances[low];
    const fraction = (d - lane.distances[low]) / span;
    return {x: x + dx * fraction, z: z + dz * fraction, angle: Math.atan2(dz, dx),
      size: Math.min(1, d / 50, (lane.length - d) / 50)};
  }
  // At harbour scale a true-size car is subpixel. Size symbols in screen
  // pixels while leaving their positions locked to the carriageways.
  function symbolScale(pixelsPerMetre, zoom) {
    const target=3.6+1.4*Math.min(3,Math.max(0,zoom-1));
    return Math.max(1,Math.min(4,target/(models.car.length*pixelsPerMetre)));
  }
  function regionalScale(pixelsPerMetre,zoom){
    const target=3.4+Math.min(zoom,8)*.18;
    return Math.max(.24,Math.min(1,target/(models.car.length*pixelsPerMetre)));
  }
  function attach(scene, svg, button, reducedMotion, railView, mapObjects, remember=true) {
    const ns = 'http://www.w3.org/2000/svg';
    const element = (tag, props, parent) => {
      const node = document.createElementNS(ns, tag);
      for (const [key, value] of Object.entries(props)) node.setAttribute(key, value);
      parent.appendChild(node);
      return node;
    };
    for (const lane of lanes) {
      const d = 'M' + lane.points.map(p => p.join(' ')).join('L');
      element('path', {d, fill:'none', stroke:'#667473', 'stroke-width':17, 'stroke-linejoin':'round'}, svg);
      element('path', {d, fill:'none', stroke:'#d7d1b8', 'stroke-width':1.6, 'stroke-dasharray':'12 19'}, svg);
    }
    const defs = element('defs', {}, svg);
    for (const [kind, m] of Object.entries(models)) {
      const shape = element('g', {id:'traffic-' + kind}, defs);
      element('rect', {x:-m.length/2,y:-m.width/2,width:m.length,height:m.width,rx:kind==='car'?3:2,
        fill:'currentColor',stroke:'#354c4d','stroke-width':1.2}, shape);
      element('rect', {x:m.length*.18,y:1.5-m.width/2,width:m.length*.15,height:m.width-3,rx:1,fill:'#304b56'},shape);
      if (kind==='car') element('rect',{x:-m.length*.27,y:1.8-m.width/2,width:3,height:m.width-3,fill:'#546b71'},shape);
      if (kind==='bus') element('rect',{x:-m.length*.28,y:-2.5,width:8,height:5,rx:1,fill:'#faf4db'},shape);
    }
    const icons = fleet.map(v=>element('use',{href:'#traffic-'+v.kind,color:v.colour},svg));
    const regional=document.getElementById('regional-traffic'),pool=[];
    const shapes=Array.from(defs.children);
    let lastSize='',windowKey='',chart=null,iconScale=1;
    function regionalDraw(seconds){
      const vehicles=chart?nearby(chart.x,chart.z,chart.radius,seconds,chart.road):[];
      for(let i=0;i<vehicles.length;i++){
        const v=vehicles[i],p=v.p,node=pool[i]||(pool[i]=element('use',{},regional));
        if(node.dataset.vehicle!==v.id){
          node.dataset.vehicle=v.id;node.setAttribute('href','#traffic-'+v.kind);node.setAttribute('color',v.colour);
        }
        node.removeAttribute('display');
        node.setAttribute('transform','translate('+p.x.toFixed(1)+' '+p.z.toFixed(1)+') rotate('+
          (p.angle*180/Math.PI).toFixed(1)+') scale('+(p.size*iconScale).toFixed(3)+')');
      }
      for(let i=vehicles.length;i<pool.length;i++)pool[i].setAttribute('display','none');
    }
    function setChartZoom(frame,road,showTraffic) {
      const {scale:zoom,pixelsPerMetre,halfEast,halfSouth}=frame;
      const x=(frame.x-50)*87,z=(frame.y-50)*58,radius=Math.hypot(halfEast,halfSouth);
      railView.zoom(zoom,pixelsPerMetre,x,z,radius);
      const size=symbolScale(pixelsPerMetre,zoom).toFixed(2);
      iconScale=regionalScale(pixelsPerMetre,zoom)/Number(size);
      const key=[zoom.toFixed(3),Math.round(x),Math.round(z),frame.width,frame.height,road,showTraffic].join();
      if(key!==windowKey){
        windowKey=key;chart=showTraffic?{x,z,radius,road}:null;
        if(!orbit){regionalDraw(time());railView.draw(time());mapObjects.draw(time())}
      }
      if(size===lastSize)return;
      lastSize=size;
      for(const shape of shapes)shape.setAttribute('transform','scale('+size+')');
    }
    let forced = null, orbit = false, visible = true, timer = 0, elapsed = 0, from = null;
    const key = 'harbour.scenery.paused';
    try { if (localStorage.getItem(key)==='yes') forced=false; } catch {}
    const playing = () => forced ?? !reducedMotion.matches;
    const time = () => elapsed + (from===null ? 0 : (performance.now()-from)/1000);
    function draw() {
      timer=0;
      if (orbit || !visible || document.hidden) return;
      const seconds=time();
      for (let i=0; i<fleet.length; i++) {
        const p=position(fleet[i],seconds);
        icons[i].setAttribute('transform', 'translate('+p.x.toFixed(1)+' '+p.z.toFixed(1)+') rotate('+
          (p.angle*180/Math.PI).toFixed(1)+')'+(p.size<1?' scale('+p.size.toFixed(2)+')':''));
      }
      regionalDraw(seconds);
      railView.draw(seconds);mapObjects.draw(seconds);railView.report(seconds,playing());
      if (playing()) timer=setTimeout(draw,80);
    }
    function sync() {
      elapsed=time(); from=playing() && visible && !document.hidden ? performance.now() : null;
      clearTimeout(timer); draw();railView.report(time(),playing(),true);
      button.textContent=playing()?'Pause scenery':'Play scenery';
      scene.dispatchEvent(new Event('scenerychange'));
    }
    button.addEventListener('click',()=>{
      forced=!playing();
      if (remember) try { if (forced) localStorage.removeItem(key); else localStorage.setItem(key,'yes'); } catch {}
      sync();
    });
    reducedMotion.addEventListener?.('change',()=>{if(forced===true)forced=null;sync()});
    document.addEventListener('visibilitychange',sync);
    if ('IntersectionObserver' in window) new IntersectionObserver(entries=>{
      // Focus and scrolling can queue an exit and re-entry in the same callback.
      visible=entries.at(-1).isIntersecting;sync();
    }).observe(scene);
    sync();
    return {time,playing,setChartZoom,selectStation(name,line){railView.select(name,time(),playing(),line)},
      updateStation(){railView.report(time(),playing())},setOrbit(value){orbit=value;sync()}};
  }
  return {lanes,models,fleet,position,symbolScale,regionalScale,nearby,attach};
})();
if (typeof module !== 'undefined') module.exports=HarbourTraffic;
