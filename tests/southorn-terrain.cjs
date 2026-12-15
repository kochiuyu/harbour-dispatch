'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f)),s=f=>read(f).toString();
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');

test('Southorn reuses the ordinary site and the measured venue-only ground and stand vertices',()=>{
  const p=require('../dist/recreation-sites').sites.filter(f=>f.id==='southorn-playground');
  assert.equal(p.length,1);assert.equal(p[0].name,'Southorn Playground');assert.deepEqual(p[0].point,[-3328,17521]);
  const code=s('dist/southorn-terrain-dialog.js');
  const payload=code.match(/const surveyed=(.*);/)[1],data=JSON.parse(payload);
  assert.equal(sha(payload+'\n'),'f1458528823d322c7b294ba46874b91b4e5e7dfeebf2075d74353bcc5df045ac');
  assert.equal(data.mesh.length,1665*21);assert.equal(data.mass.length,193*21);
  assert.equal(data.proof.coveredPlanM2,8657.6534092);assert.equal(data.proof.noRoadOrRailMesh,true);
  assert.equal(data.proof.noDataPolicy,'hold; no generated fill');
  assert.deepEqual(data.proof.roofChecks.map(r=>[r.oid,r.topHKPD]),[[179061,11.5],[180347,11.5],[181182,11.6],[243230,11.4]]);
  for(let i=0;i<data.mass.length;i+=7)assert.equal(data.mass[i+2],data.mass[i+3],'Stand vertices use exactly the same elevations');
  assert.match(code,/e\.source!==frame\.contentWindow\|\|e\.origin!=='null'/);
  assert.doesNotMatch(code,/allow-same-origin|allow-popups|window\.opener|window\.history|location\.(href|hash|search)/);
  assert.match(code,/scope\.before\(frame\)/);
});

test('Southorn host inclusion changes only the new adapter and release cache tag',()=>{
  const data=read('dist/southorn-terrain-dialog.js'),tag='<script src="southorn-terrain-dialog.js?v='+sha(data).slice(0,12)+'"></script>';
  for(const [file,prior] of Object.entries({
    'dist/index.html':'0ed9e9e74a26fadec164be55a184812214db3ab881dc9ab67627fd45584a1b96',
    'dist/explore.html':'c400fd739883f01ce871bd36115123f787b3615e6102286a3fcf22ed2e68bab7'
  })){
    let hosted=s(file);
    if(file==='dist/explore.html'){
      hosted=require('./helpers/pre-survey.cjs')(hosted);
      const bootstrap="<script>\n  // play.js replaces these handlers as soon as the map is interactive.\n  (()=>{\n    const note=document.getElementById('map-view-note');\n    const modes=['2d','3d','first'];\n    const buttons=modes.map(mode=>document.getElementById('view-'+mode));\n    function announce(index){\n      const query=new URL(location.href).searchParams.get('lang');\n      let saved;\n      try{saved=localStorage.getItem('harbour.language')}catch{}\n      const locale=[query,saved].find(v=>['en','zh-HK','zh-CN'].includes(v))||\n        (navigator.languages||[navigator.language]).find(tag=>/^(zh|en)(-|$)/i.test(tag))||'en';\n      if(/^zh/i.test(locale)){\n        note.textContent=/Hant|HK|TW|MO/i.test(locale)?\n          ['已要求 2D · 地圖載入中⋯','已要求 3D · 地圖載入中⋯','已要求第一身視角 · 地圖載入中⋯','地圖未能載入，請重新整理。'][index]:\n          ['已请求 2D · 地图加载中……','已请求 3D · 地图加载中……','已请求第一人称视角 · 地图加载中……','地图加载失败，请刷新。'][index];\n      }else note.textContent=['2D requested · loading map…','3D requested · loading map…','First person requested · loading map…','Map unavailable. Reload the page.'][index];\n    }\n    function queue(){\n      const index=buttons.indexOf(this);\n      note.dataset.pendingView=modes[index];\n      announce(index);\n    }\n    for(const button of buttons)button.onclick=queue;\n    document.addEventListener('DOMContentLoaded',()=>{\n      if(!buttons.some(button=>button.onclick===queue)&&!note.dataset.pendingView)return;\n      delete note.dataset.pendingView;\n      for(const button of buttons){\n        if(button.onclick===queue){button.onclick=null;button.disabled=true}\n      }\n      announce(3);\n    },{once:true});\n  })();\n</script>\n";
      assert.equal(hosted.split(bootstrap).length,2);
      hosted=hosted.replace(bootstrap,'');
    }
    const src=require('./helpers/pre-rescue.cjs').restore('host',hosted
      .replace('territory-detail.js?v=673ac7ff55a3','territory-detail.js?v=6a65baad7434'))
      .replace('territory-detail.js?v=6a65baad7434','territory-detail.js?v=5bff6578f359')
      .replace('play.js?v=5de5fb42f719','play.js?v=54a4f02ff91b')
      .replace('urban-parks.js?v=67b3541be8e7','urban-parks.js?v=fddb74b0db36')
      .replace('recreation-sites.js?v=877077668834','recreation-sites.js?v=cbf75154ad80')
      .replace('zh.js?v=97c70ee7e3aa','zh.js?v=20949f74c2b2')
      .replace('ui.css?v=15ae0737ff8f','ui.css?v=0d0c3f04abb6')
      .replace('recreation-sites.js?v=cbf75154ad80','recreation-sites.js?v=ae939ce708f6')
      .replace('zh.js?v=20949f74c2b2','zh.js?v=e554847b9ea6')
      .replace('ui.css?v=0d0c3f04abb6','ui.css?v=1490f52ea1a9')
      .replace('recreation-sites.js?v=ae939ce708f6','recreation-sites.js?v=c270f3b593b4')
      .replace('zh.js?v=e554847b9ea6','zh.js?v=f88f1934ee6d')
      .replace('ui.css?v=1490f52ea1a9','ui.css?v=815596c7fbf1')
      .replace('recreation-sites.js?v=c270f3b593b4','recreation-sites.js?v=d61c448b7386')
      .replace('zh.js?v=f88f1934ee6d','zh.js?v=b92c65082c25')
      .replace('ui.css?v=815596c7fbf1','ui.css?v=ce10722ca5ef')
      .replace('marine-art.js?v=0bd3367cd92a','marine-art.js?v=5e149588c2bf')
      .replace('play.js?v=54a4f02ff91b','play.js?v=84f3421ef2f7')
      .replace('harbour-orbit.js?v=fb56d3a6da5d','harbour-orbit.js?v=3b736c3932ba')
      .replace('teaching-studies.js?v=60430b2697b5','teaching-studies.js?v=adefc4806eef');
    assert.equal(src.split(tag).length,2);
    assert.equal(sha(src.replace(tag,'')),prior);
  }
  // Reconstruct the exact earlier tram loop for the historical standalone hash.
  const tramDeck=`    // Repeated tram samples give the deck a zero-length normal. Keep the route intact.
    const deckPoints=mode==='tram'?points.filter(([x,z,lift],i)=>
      !i||x!==points[i-1][0]||z!==points[i-1][1]||lift!==points[i-1][2]):points;
    if(deckPoints.length<2)continue;
    const shaped=deckPoints.map(([x,z,lift])=>[x,z,lift*(.029/.022)]);`;
  const page='dist/Harbour-Dispatch-Split-Shift.html';
  // Validate and undo PolyU on the intact map before older snapshots strip edits.
  const beforePolyU=require('./helpers/pre-polyu-guide.cjs').restore('standalone',s(page));
  let current=require('./helpers/pre-blue-house.cjs').beforeSchool(page,require('./helpers/pre-blue-house.cjs').beforeObservatory(page,require('./helpers/pre-blue-house.cjs').beforeChurch(page,require('./helpers/pre-blue-house.cjs').beforeHoiHa(page,require('./helpers/pre-blue-house.cjs').beforeWanTsai(page,require('./helpers/pre-rescue.cjs').restore('standalone',require('./helpers/pre-blue-house.cjs').beforeLowerPark(page,beforePolyU)))))));
  // Reconstruct the historical degree-sign bytes before comparing the old snapshot.
  current=current.replace("String(heading).padStart(3,'0')+'\\u00b0';","String(heading).padStart(3,'0')+'\u00c2\u00b0';");
  // Undo the fixed-shore camera changes to check the original snapshot.
  current=current.replace(`    Object.assign(map,preset,{peakCamera:key,peakLookUp:!!preset.lookUp,
      peakShore:preset.lookUp?null:{tilt:preset.tilt,zoom:preset.zoom}});`,`    Object.assign(map,preset,{peakCamera:key,peakLookUp:!!preset.lookUp});`);
  current=current.replace(`      // Keep the selected shore on the first manual movement. Zoom the lens
      // about its preset, and tilt without lowering the eye into the ground.
      if(map.peakFramed===false&&map.peakShore){
        const shore=map.peakShore;
        const floor=Math.max(terrainHeight(x-s*across,z+c*across)+.45,.12+16*unit);
        const pitch=clamp(Math.atan2(floor-target[1],across)+(shore.tilt-map.tilt)*Math.PI/160,-1.45,1.45);
        const rise=across*Math.tan(pitch);
        target[1]=Math.max(target[1],floor-rise);
        const lens=.25+.75*map.zoom/shore.zoom;
        return {target,distance:Math.hypot(across,rise),c,s,sp:Math.sin(pitch),cp:Math.cos(pitch),
          f:W*.85*lens,centreY:.55};
      }
      const back=map.peakFramed!==false?across:Math.min(12,Math.max(across,frame.distance));`,`      const back=map.peakFramed!==false?across:Math.min(12,Math.max(across,frame.distance));`);
  assert.equal(current.split(tramDeck).length,2);
  const stand=current.replace(tramDeck,`    const shaped=points.map(([x,z,lift])=>[x,z,lift*(.029/.022)]);`),marker='<script>\n'+data.toString()+'\n</script>';
  assert.equal(stand.split(marker).length,2);
  // Pin the pre-Southorn snapshot with the new harbour lights and the original traffic loop.
  const start=stand.indexOf('      // Lung Cheung Road beneath Waterloo Road.');
  const end=stand.indexOf('    }\n    for(const v of HarbourTraffic.fleet)',start);
  assert.ok(start>=0&&end>start);
  const original=`      const mesh=vehicleMesh(v);
      for(let j=0;j<mesh.length;j+=7){
        const u=mesh[j]*displaySize,h=mesh[j+1]*displaySize,w=mesh[j+2]*displaySize;
        vertices.push(x+u*c-w*s,y+h+slope*u,z+u*s+w*c,mesh[j+3],mesh[j+4],mesh[j+5],0);
      }
`;
  assert.equal(sha((stand.slice(0,start)+original+stand.slice(end)).replace(marker,'')),'b27750db88ac60c7aca5c6eab2eff7c8bf47455410ba1f73668eac719c578012');
  assert.equal(sha(read('dist/terrain-data.json')),'5614bade31fa5f2b61baebf521fd5d6b1b1126ce68ba901a08fa29f1ec3e1e8c');
});

test('Southorn renderer needs only Canvas 2D and keeps the surveyed roofs fixed in both ground views',()=>{
  const code=s('dist/southorn-terrain-dialog.js'),start=code.indexOf('  function renderVenue('),end=code.lastIndexOf('\n})();');
  assert.ok(start>=0&&end>start);
  const render=code.slice(start,end);
  assert.match(render,/const ctx=canvas\.getContext\('2d'/);
  assert.doesNotMatch(render,/webgl2|readPixels/);
  const data=JSON.parse(code.match(/const surveyed=(.*);/)[1]),vm=require('node:vm');
  for(const [width,height,dpr] of [[252,174,2],[360,251,2],[965,488,1]]){
    let image;
    const ctx={
      createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4),width:w,height:h}),
      putImageData:i=>{image=i;}
    };
    const canvas={clientWidth:width,clientHeight:height,dataset:{},setAttribute(){},
      getContext:name=>{assert.equal(name,'2d');return ctx;}};
    const events=[],messages=[],parent={postMessage:m=>messages.push(m)};
    vm.runInNewContext(render+'\nrenderVenue(data,"Fixture")',{
      data,parent,document:{getElementById:()=>canvas,addEventListener(){}},
      window:{devicePixelRatio:dpr,addEventListener:(type,f)=>{if(type==='message')events.push(f)}},
      ResizeObserver:class{observe(){}}
    });
    const sample=()=>{
      const a=image.data;let n=0,mask=0;
      for(let y=0;y<image.height;y+=2)for(let x=0;x<image.width;x+=2){
        const i=4*(y*image.width+x);
        if(a[i]===103&&a[i+1]===124&&a[i+2]===120){n++;mask=(Math.imul(mask,31)+i)|0;}
      }
      assert.ok(image.width<=1200&&image.height<=700&&n>80);
      return {hash:sha(a),n,mask,frame:[image.width,image.height]};
    };
    assert.deepEqual(messages,['southorn-ready']);
    const lidar=sample();
    for(const event of events)event({source:{},data:'southorn-select-old'});
    assert.equal(canvas.dataset.layer,'lidar');assert.deepEqual(sample(),lidar);
    for(const event of events)event({source:parent,data:'southorn-select-old'});
    assert.equal(canvas.dataset.layer,'old');
    const old=sample();assert.notEqual(old.hash,lidar.hash);
    assert.deepEqual([old.n,old.mask,old.frame],[lidar.n,lidar.mask,lidar.frame]);
    for(const event of events)event({source:parent,data:'southorn-select-lidar'});
    assert.deepEqual(sample(),lidar);
    assert.deepEqual(messages,['southorn-ready','southorn-layer-old','southorn-layer-lidar']);
  }
});
