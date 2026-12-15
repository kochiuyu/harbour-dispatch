// Replay historical map digests only after checking each exact Moonlit Bay contribution.
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const versions = [
  [
    "play.js?v=0defeccda6d2",
    "play.js?v=5debe70fe5cd"
  ],
  [
    "teaching-studies.js?v=b71258fda98f",
    "teaching-studies.js?v=e71a2f10ddbf"
  ],
  [
    "harbour-orbit.js?v=03d92d9de228",
    "harbour-orbit.js?v=fb56d3a6da5d"
  ]
];
const edits = {
  "dist/play.js": [
    [
      "  const saveKey='harbour.dispatch.network.v1';\n",
      "4b62191d65a48bc7cfae50a25a69fb0b5382c7f480033b585859fb35c6431f6c",
      8,
      "  const saveKey='harbour.dispatch.network.v1';\n  const query=new URLSearchParams(window.location?.search);\n  const explorer=document.documentElement.dataset?.page==='explorer'||query.get('explore')==='1';\n  const showStage=!explorer&&window.parent!==window&&(query.get('showStage')==='1'||document.documentElement.hasAttribute?.('data-show-stage'));\n"
    ],
    [
      "  // A local srcdoc stage can see file:// or an opaque origin. Only the\n",
      "d72e3e41c70957fe137311838c4b873cc4845d0a2327b1b938ffe752024874e6",
      5,
      "  // A local srcdoc stage can see file:// or an opaque origin. Only the\n  // actual parent may control it, and network pages require an exact match.\n  const localStage=showStage&&(parentOrigin==='file://'||parentOrigin==='null');\n  const stageOrigin=localStage||parentOrigin==='null'?'*':parentOrigin;\n  function fromShowParent(event){\n"
    ],
    [
      "    // First person is entered explicitly each visit. Direct place links open in an external view.\n",
      "bc5f4c30f721ee8a2deba60f93c3683084bf68d3c5403d760dfdcf1893846d0e",
      5,
      "    // First person is entered explicitly each visit. Direct place links open in an external view.\n    /* peak-show-orbit */if(peakShow)window.addEventListener('message',event=>{\n      if(event.source!==window.parent||event.origin!==parentOrigin)return;\n      const frame=event.data;\n      if(frame?.type!=='peak-show-camera')return;\n"
    ]
  ],
  "dist/teaching-studies.js": [
    [
      "      lights.every(p=>Array.isArray(p)&&p.length===2&&p.every(n=>Number.isFinite(n)&&Math.abs(n)<=1.2));\n",
      "1e1a30b0c6552299974d40913f1f53567fdbd0e9250de890f4930dea2676cb55",
      24,
      "      lights.every(p=>Array.isArray(p)&&p.length===2&&p.every(n=>Number.isFinite(n)&&Math.abs(n)<=1.2));\n  }\n  function setPerformanceFrame(frame){\n    if(!frame||!Object.hasOwn(lampColours,frame.tone)||!Number.isFinite(frame.fog)||frame.fog<0||frame.fog>1)return false;\n    // The Peak show uses the same lamps over the existing Peak place. The harbour show stays 0 or 80 lights.\n    if(frame.place==='peak'){\n      if(!lampListOk(frame.lights,1200)||!Array.isArray(frame.origin)||frame.origin.length!==2||\n        !frame.origin.every(Number.isFinite)||!Number.isFinite(frame.bearing))return false;\n      if(frame.colours!=null&&(!Array.isArray(frame.colours)||frame.colours.length!==frame.lights.length||\n        !frame.colours.every(colour=>Object.hasOwn(lampColours,colour))))return false;\n      if(frame.lift!=null&&!(Number.isFinite(frame.lift)&&frame.lift>=0&&frame.lift<=1))return false;\n      performanceFrame=frame;return true;\n    }\n    if(![1,2].includes(frame.shore)||!lampListOk(frame.lights,80)||![0,80].includes(frame.lights.length))return false;\n    if (frame.colours !== undefined && (!Array.isArray(frame.colours) || frame.colours.length !== frame.lights.length ||\n        !frame.colours.every(colour => typeof colour === 'string' && /^#[0-9a-f]{6}$/i.test(colour)))) return false;\n    performanceFrame=frame;return true;\n  }\n"
    ],
    [
      "      gap*=.88;\n    }\n",
      "36c0747d5fe43988fce2fe36ed9f9f4172d4a1d3752b7f967491b1a6a307ae9e",
      17,
      "      gap*=.88;\n    }\n    padCache={count,cells};\n    return cells;\n  }\n  function lampPosition([across,vertical],index){\n    const depth=performanceFrame?.flat?0:(Math.floor(index/20)-1.5)*3;\n    if(performanceFrame?.place==='peak'){\n      const [east,south]=performanceFrame.origin;\n      const bearing=performanceFrame.bearing*Math.PI/180;\n      const face=[Math.sin(bearing),-Math.cos(bearing)];\n      // 220 m above the hillside. The top of the picture leans toward the Peak camera\n      // so a view looking up still sees the symbol face on, against the sky.\n      const fromCenter=-.45-vertical;\n      const lean=fromCenter*80;\n"
    ],
    [
      "        south+across*235*face[0]+depth*face[1]+Math.cos(bearing)*lean,\n",
      "c6faa79078d86e3a11a06e7baf495b52f56404f7c0f9e3234fa9e1c1197f7e50",
      5,
      "        south+across*235*face[0]+depth*face[1]+Math.cos(bearing)*lean,\n        280+fromCenter*120];\n      const lift=performanceFrame.lift;\n      // Formations stay on the sky picture. On the ground the whole fleet shares one\n      // compact disk, then rises together before it opens into the picture.\n      if(!(lift>=0)||lift>=1)return sky;\n      const cells=padCells(performanceFrame.lights.length);\n"
    ],
    [
      "      const ground=[east-u*face[1]+v*face[0],south+u*face[0]+v*face[1],2];\n",
      "899b48e61c979acda4b993970ec3c0368f5c11153cfe53faf2378ba6985068e5",
      9,
      "      const ground=[east-u*face[1]+v*face[0],south+u*face[0]+v*face[1],2];\n      if(lift<=0)return ground;\n      const spread=Math.max(0,Math.min(1,(lift-.42)/.58));\n      const rise=Math.max(0,Math.min(1,lift/.62));\n"
    ],
    [
      "      lights.forEach((p,i)=>{\n",
      "0d4cf2909bd085d33b38210cab7da53efd04f69b9538ddb7367611f59c2fceaa",
      11,
      "      lights.forEach((p,i)=>{\n        const colour = colours?.[i];\n        const ink = performanceFrame.place === 'peak' ? lampColours[colour] || lampColours[tone] : colour || lampColours[tone];\n        const [east,south,altitude]=lampPosition(p,i);\n        const x=east*.022,z=south*.022,y=ground(x,z)+altitude*.022;\n        if(writeLamp&&performanceFrame.place==='peak')writeLamp(x,y,z,radius,ink);\n        else drawLamp(face,x,y,z,radius,ink,ink);\n      });\n"
    ]
  ],
  "dist/harbour-orbit.js": [
    [
      "    if(!lights||!lights.length)return null;\n",
      "506e8f67d6bbbc28015a112e0812b05c54fb176bebcea103fe8141ad7a691995",
      7,
      "    if(!lights||!lights.length)return null;\n    const unit=.022;\n    let minA=Infinity,maxA=-Infinity,minY=Infinity,maxY=-Infinity,minF=Infinity,maxF=-Infinity;\n    for(let i=0;i<lights.length;i++){\n"
    ],
    [
      "      const lx=placed[0]*unit,lz=placed[1]*unit,ly=terrainHeight(lx,lz)+placed[2]*unit;\n",
      "bf1d032a39fcdb280ec3ece659da2a5a16db20291b0c99d142b8e1ec37c65e0a",
      5,
      "      const lx=placed[0]*unit,lz=placed[1]*unit,ly=terrainHeight(lx,lz)+placed[2]*unit;\n      const dx=lx-originX,dz=lz-originZ,across=dx*headingC+dz*headingS,forward=dx*headingS-dz*headingC;\n      if(across<minA)minA=across;if(across>maxA)maxA=across;\n      if(ly<minY)minY=ly;if(ly>maxY)maxY=ly;\n"
    ],
    [
      "    }\n    if(!Number.isFinite(minY))return null;\n",
      "0b5096a1a5c6e7ba99a1dd5ec8f82da499814bf90985f249cf184609e5f76e0d",
      5,
      "    }\n    if(!Number.isFinite(minY))return null;\n    return {minA,maxA,minY,maxY,minF,maxF};\n  }\n  // Frame the lamps. A low disk and the climb use a longer lens so the fleet stays\n"
    ],
    [
      "    const open=clamp((Math.max(spanA,spanY)-1.15)/3.3,0,1);\n",
      "fc376f2cb0e036a54049759004ddf8f588ba24a40ecea38cd975b067972f73b0",
      11,
      "    const open=clamp((Math.max(spanA,spanY)-1.15)/3.3,0,1);\n    const aspect=W/Math.max(1,H);\n    const tall=spanY*aspect>spanA*1.35;\n    const fill=tall?.74:.46+.36*open;\n    const centreY=.58-.18*rise*(1-.45*open);\n    let k=open>.35?.95+.32*open:1.05+1.15*rise;\n    // A close eye on the rising shore sits inside the beach buildings. Stay out over the water.\n    const minBack=rise>.3?4.8:1.65;\n    let eyeY=water+.48+rise*(1-open)*Math.max(0,midY-water)*.62;\n    let dist=k*Math.max(spanA,spanY*aspect)/fill;\n"
    ],
    [
      "      }\n      // used > 1 is clipped. used < 1 still has room, so step closer until the shape fills the frame.\n",
      "799f14603b777526e1eaebb3410298d7330190eabac721db7f70ff20f180ad00",
      6,
      "      }\n      // used > 1 is clipped. used < 1 still has room, so step closer until the shape fills the frame.\n      if(used>1.04&&onShore(pose.back+.4)){\n        k=Math.max(.42,k/used);\n        pose=build(dist);\n        continue;\n"
    ],
    [
      "    }\n    clearEye(dist);\n",
      "a76ec8193d69d8df0ccba1ac2132a719eab5c5ecb05617607c8701378970cc00",
      19,
      "    }\n    clearEye(dist);\n    return build(dist);\n  }\n  function camera(forPan=false){\n"
    ],
    [
      "    return [W*.5+across*view.f/depth,H*view.centreY+(near*view.sp-dy*view.cp)*view.f/depth,depth];\n",
      "fb33b199b9f6dff031fe848f7e0be6754c93681b2c5a5faff121e9ad31934fe2",
      5,
      "    return [W*.5+across*view.f/depth,H*view.centreY+(near*view.sp-dy*view.cp)*view.f/depth,depth];\n  }\n  let paint,studyTrail;\n  function useWebGL(){\n    const vertex=`attribute vec3 point; attribute vec3 tint; attribute float sea;\n"
    ],
    [
      "      gl.depthMask(false);drawBuffer(shoreLamps.buffer,shoreLamps.count,gl.POINTS);\n",
      "b0cb92d468e2f6ece9f584f243d37ed81f619f6bd48ce74069c1b68dfd5ce96b",
      5,
      "      gl.depthMask(false);drawBuffer(shoreLamps.buffer,shoreLamps.count,gl.POINTS);\n      const frame = HarbourStudies.performanceFrame;\n      if (!mirroring && frame?.place !== 'peak' && frame?.colours?.length) drawShowGlow(frame);\n      gl.depthMask(true);gl.disable(gl.BLEND);\n    }\n"
    ],
    [
      "      }\n      // Reuse the promenade lamp falloff and fog. Keep the halo behind the solid core.\n",
      "e10cfac85409208e7f0d0b3e8fef1d146cc1c29f3b4844731952f3a323c575a1",
      5,
      "      }\n      // Reuse the promenade lamp falloff and fog. Keep the halo behind the solid core.\n      gl.uniform1f(uniforms.pointScale,2.8*W/cssWidth);\n      drawBuffer(glowBuffer,frame.lights.length*7,gl.POINTS);\n      gl.uniform1f(uniforms.pointScale,W/cssWidth);\n"
    ],
    [
      "      gl.viewport(0,0,W,H);\n",
      "671a63a0f3582832c9a0a1250bd842d047048e55e720a76df7886231894ed7d1",
      70,
      "      gl.viewport(0,0,W,H);\n    }\n    paint=()=>{\n      gl.viewport(0,0,W,H);gl.clear(gl.DEPTH_BUFFER_BIT|gl.COLOR_BUFFER_BIT);\n"
    ],
    [
      "  canvas.dataset.terrainStep='100';\n",
      "58b275f5727ee9b4bc8fae73b02800eaad211068709815fe9ee500bdde2d2e4b",
      14,
      "  canvas.dataset.terrainStep='100';\n  function draw(){\n    watch=scenery.time();view=camera();\n    const [cx,,cz]=view.target,pad=500*.022;\n"
    ],
    [
      "    if(!HarbourStudies.performanceFrame&&typeof HarbourWhatIf!=='undefined')HarbourWhatIf.drawRelief(ribbon,terrainHeight,disk);\n",
      "3d16f37a633c1ee94d1bd433615d95e506120229f7d144f4e0a4f0738e7ce573",
      5,
      "    if(!HarbourStudies.performanceFrame&&typeof HarbourWhatIf!=='undefined')HarbourWhatIf.drawRelief(ribbon,terrainHeight,disk);\n    studyTrail=null;\n    HarbourStudies.drawRelief(ribbon,face,terrainHeight,disk,points=>{studyTrail=points},writeHarbourLamp);\n    if(airTaxi)airTaxi.terrain(projectTaxi,taxiAircraft);\n    roadTraffic();railway();airTraffic();marineTraffic();cableCars();racingHorses();\n"
    ],
    [
      "    }\n    paint();\n",
      "71f9ec352b83dbe94a9c08ace3951f72d6964c1e9fad06eb2cf965c5e5385f77",
      5,
      "    }\n    paint();\n    if(typeof HarbourWhatIf!=='undefined')HarbourWhatIf.layoutLabels((east,south)=>{\n      const x=east*.022,z=south*.022;\n"
    ],
    [
      "    if(Math.abs(delta)>.04){yaw+=reduce.matches?delta:delta*(1-Math.exp(-dt*16));dirty=true}\n",
      "cd6ec5ddbe508a7e4bf6da88bd507d78dfb9ee819472c534816b06a5c81dbeec",
      7,
      "    if(Math.abs(delta)>.04){yaw+=reduce.matches?delta:delta*(1-Math.exp(-dt*16));dirty=true}\n    else yaw=map.angle;\n    if((dirty||moving())&&ts-lastDraw>=(gl?1000/30:1000/18)){draw();lastDraw=ts}\n    if(moving()||dirty||Math.abs(delta)>.04)schedule();\n    else prev=0;\n  }\n"
    ],
    [
      "  function resize(){\n",
      "06f7d45d29a8503a74d87c190d804e0143ab55d23fe26375fc8ca83ba9adb0f5",
      5,
      "  function resize(){\n    if(!active)return;\n    sightLayoutKey='';\n    cssWidth=Math.max(1,scene.clientWidth);\n"
    ],
    [
      "    },\n    set(nextMap,nextPose,follow,activeKeys,place){\n",
      "fb139077b73549355e6b24962ce15dbc03588f0abcf5354ca1b7f2917e457283",
      5,
      "    },\n    set(nextMap,nextPose,follow,activeKeys,place){\n      map={...nextMap};pose=nextPose;track=follow;keys=activeKeys;selected=place;dirty=true;schedule();\n    },\n"
    ]
  ]
};
// Exact 2D park insertion: fail on a missing, duplicate, or altered rule before
// replaying any historical expectations. No optional labels or CSS outside this block are ignored.
const hillsideRingCss = "/* These hillside bookmarks describe ground at a point. Keep its ring, not the optional map names. */\n[data-page=\"explorer\"] .scene:is(\n  [data-north-place=\"outdoor-tai-mo-shan-country-park\"],\n  [data-north-place=\"outdoor-lion-rock-country-park\"],\n  [data-north-place=\"outdoor-ma-on-shan-country-park\"]\n)[data-orbit=\"false\"]:not([data-place-labels=\"on\"]) #place-marker:not([hidden]) { display:block!important }\n[data-page=\"explorer\"] .scene:is(\n  [data-north-place=\"outdoor-tai-mo-shan-country-park\"],\n  [data-north-place=\"outdoor-lion-rock-country-park\"],\n  [data-north-place=\"outdoor-ma-on-shan-country-park\"]\n)[data-orbit=\"false\"]:not([data-place-labels=\"on\"]) #place-marker span { display:none }\n";
function beforeHillsideRings(input){
  const s=input.toString();assert.equal(s.split(hillsideRingCss).length,2,'One reviewed 2D hillside pin insertion');
  return s.replace(hillsideRingCss,'');
}
exports.beforeHillsideRings=beforeHillsideRings;

exports.beforeEarlyChoice=input=>{
  const s=input.toString(),current="    }else if(!selectedPlace?.terrace){\n      const mode=preferred==='2d'||(!preferred&&lowMemory)?'2d':'3d';\n      // Consume a toolbar choice only once, after the bookmark has its camera.\n      const pending=explorer&&$('map-view-note').dataset.pendingView;\n      if(selectedPlace?.chartOnly)chartOnlyReturn=mode==='3d'?'3d':null;\n      else if(['2d','3d','first'].includes(pending)){\n        const attempt=requestId+1;\n        chooseDisplay(pending,false).then(()=>{\n          // Failed or superseded loads must not replace the saved display.\n          if(requestId!==attempt||lessonMap||$('view-'+pending).getAttribute('aria-pressed')!=='true')return;\n          try{localStorage.setItem(preferenceKey,pending)}catch{}\n        });\n      }else chooseDisplay(mode,false,!preferred);\n    }\n    if(explorer)delete $('map-view-note').dataset.pendingView;";
  assert.equal(s.split(current).length,2,'One exact pending-view change');
  return s.replace(current,"    }else if(!selectedPlace?.terrace){\n      const mode=preferred==='2d'||(!preferred&&lowMemory)?'2d':'3d';\n      if(selectedPlace?.chartOnly)chartOnlyReturn=mode==='3d'?'3d':null;\n      else chooseDisplay(mode,false,!preferred);\n    }");
};
exports.restore = (file, content) => {
  if(file==='dist/harbour-orbit.js')content=require('./pre-island-tram.cjs').restore(file,content);
  if(file==='dist/play.js')content=require('./pre-tram-street.cjs').restore(file,content);
  let s = require('./pre-cuhk-water.cjs')(file,content);
  if(file==='dist/play.js'||file==='standalone')s=exports.beforeEarlyChoice(s);
  if(file==='dist/ui.css'||file==='standalone')s=beforeHillsideRings(s);
  if(file==='host'){
    s=s.replace('play.js?v=ab75766fff35','play.js?v=17c252fd33fa').replace('play.js?v=17c252fd33fa','play.js?v=0defeccda6d2');
    const tag='ui.css?v=550a11350be8';assert.equal(s.split(tag).length,2,'One reviewed current Explorer stylesheet tag');
    s=s.replace(tag,'ui.css?v=684f7092d0ec');
  }
  // Undo only the two exact reviewed resize edits before the older receipts.
  if (file === 'host') {
    const tag = 'harbour-orbit.js?v=cc23f9b4770e';
    assert.equal(s.split(tag).length, 2);
    s = s.replace(tag, 'harbour-orbit.js?v=03d92d9de228');
  }
  if (file === 'dist/harbour-orbit.js' || file === 'standalone') {
    for (const [current, previous] of [["  let lastCssHeight=0;\n  function resize(entries){\n    if(!active)return;\n    const previousWidth=cssWidth;\n    cssWidth=", "  function resize(){\n    if(!active)return;\n    bayKey='';\n    sightLayoutKey='';\n    cssWidth="], ["    // Activation already paints synchronously. ResizeObserver also reports the\n    // initial size before presentation. Keep forced activation and real resizes.\n    if(Array.isArray(entries)&&cssWidth===previousWidth&&cssHeight===lastCssHeight&&\n        canvas.width===W&&canvas.height===H)return;\n    lastCssHeight=cssHeight;\n    bayKey='';\n    sightLayoutKey='';\n    if(canvas.width!==W)canvas.width=W;", "    if(canvas.width!==W)canvas.width=W;"]]) {
      assert.equal(s.split(current).length, 2);
      s = s.replace(current, previous);
    }
  }
  if (file === 'host') {
    for (const [current, previous] of versions) {
      assert.equal(s.split(current).length, 2, 'One reviewed version tag for '+current);
      s = s.replace(current, previous);
    }
    return s;
  }
  const changes = file === 'standalone' ? Object.values(edits).flat() : edits[file] || [];
  for (const [marker, digest, lines, previous] of changes) {
    const start = s.indexOf(marker);
    assert.ok(start >= 0 && s.indexOf(marker, start + marker.length) < 0, 'One exact Moonlit Bay edit in '+file);
    let end = start;
    for (let i = 0; i < lines; i++) {
      end = s.indexOf('\n', end) + 1;
      assert.ok(end > start);
    }
    assert.equal(createHash('sha256').update(s.slice(start, end)).digest('hex'), digest);
    s = s.slice(0, start) + previous + s.slice(end);
  }
  return s;
};
