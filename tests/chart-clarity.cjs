const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {drawingBufferSize}=require('../dist/flight-view.js');
const {chartWindow}=require('../dist/ground-detail.js');
const dist=path.join(__dirname,'../dist');
const index={origin:[0,0],span:100,pixels:20,tiles:{'0-0':'a','1-0':'b','2-0':'c'}};
const camera=(east,south,halfEast,halfSouth)=>({x:50+east/87,y:50+south/58,halfEast,halfSouth,pixelsPerMetre:.25});

test('WebGL spends spare pixels on high-density displays and preserves native 4K',()=>{
  const size=(w,h,dpr)=>drawingBufferSize(w,h,dpr,8192,8192);
  assert.deepEqual(size(390,844,3),[780,1688]);
  assert.deepEqual(size(1051,437,2),[2102,874]);
  assert.deepEqual(size(3840,2160,1),[3840,2160]);
  assert.deepEqual(size(3840,2160,2),[3840,2160]);
  const [w,h]=size(1920,1080,2);
  assert.ok(w>1920&&w<3840&&Math.abs(w/h-16/9)<.002);
  assert.deepEqual(drawingBufferSize(5000,2000,1,4096,4096),[4096,1638]);
});

test('the chart selects only the visible tile rectangle, bounded to three rows and columns',()=>{
  assert.equal(chartWindow(index,camera(50,50,101,10)),null);
  for(let x=-180;x<=220;x+=7){
    for(const half of [2,59,100]){
      const window=chartWindow(index,camera(x,23,half,17));
      assert.ok(window.cols<=3&&window.rows<=3);
      assert.ok(window.x<=x-half&&window.x+window.cols*100>=x+half);
      assert.ok(window.z<=6&&window.z+window.rows*100>=40);
    }
  }
});

test('a late chart mosaic cannot replace a newer view and neighbouring windows reuse their shared tile',async()=>{
  const urls=[],decodes=[],canvases=[],encodes=[],revoked=[];
  const layer={nodes:[],setAttribute(){},replaceChildren(...nodes){this.nodes=nodes}};
  const document={
    getElementById:id=>id==='ground-detail-index'?{textContent:JSON.stringify(index)}:null,
    createElementNS(){return {setAttribute(k,v){this[k]=v}}},
    createElement(){const draws=[];canvases.push(draws);return {
      getContext:()=>({drawImage(img,x,y){draws.push([img.src,x,y])}}),
      toBlob:done=>encodes.push(done)
    }}
  };
  const ctx=vm.createContext({document,clearTimeout,setTimeout,
    Image:class {decode(){urls.push(this.src);return new Promise(resolve=>decodes.push(resolve))}},
    URL:{createObjectURL:()=> 'blob:chart',revokeObjectURL:url=>revoked.push(url)}
  });
  vm.runInContext(fs.readFileSync(path.join(dist,'ground-detail.js'),'utf8'),ctx);
  const update=vm.runInContext('HarbourGroundDetail',ctx).chart(layer);
  const settle=()=>new Promise(resolve=>setImmediate(resolve));
  update({...camera(100,50,20,20),pixelsPerMetre:.02});await settle();
  assert.equal(urls.length,0);
  update(camera(100,50,20,20));await settle();
  assert.deepEqual(urls,['ground-detail/0-0.webp?v=a','ground-detail/1-0.webp?v=b']);
  decodes.splice(0).forEach(done=>done());await settle();
  update(camera(200,50,20,20));encodes.shift()({});await settle();
  assert.equal(layer.nodes.length,0);
  assert.deepEqual(urls.slice(2),['ground-detail/2-0.webp?v=c']);
  decodes.shift()();await settle();encodes.shift()({});await settle();
  assert.deepEqual(canvases[1],[[urls[1],0,0],[urls[2],20,0]]);
  assert.deepEqual([layer.nodes[0].x,layer.nodes[0].y,layer.nodes[0].width,layer.nodes[0].height],[100,0,200,100]);
  update(null);assert.deepEqual(revoked,['blob:chart']);assert.deepEqual(layer.nodes,[]);
});

test('the land-clipped chart texture sits below the two local photos and every bridge stroke',()=>{
  function node(tag){return {tag,props:{},children:[],setAttribute(k,v){this.props[k]=v},append(e){this.children.push(e)}}}
  const parent=node('g');
  const ctx=vm.createContext({
    atob,HarbourCoastData:{frame:[0,0,200,200],rings:'',bridges:[[0,0]]},
    HarbourHighwayData:{segments:[{paths:[[[0,0],[200,200]]]}]},HarbourHighways:{width:()=>4},
    HarbourGroundDetail:{chart:()=>()=>{}},document:{createElementNS:(_,tag)=>node(tag),
      getElementById:id=>({dataset:{frame:'0,0,100,100',src:id,water:'water',land:'land'}})}
  });
  vm.runInContext(fs.readFileSync(path.join(dist,'coast.js'),'utf8'),ctx);
  vm.runInContext('HarbourCoast',ctx).chart(parent);
  assert.deepEqual(parent.children.map(n=>n.props.id||n.props.href||n.tag),[
    'defs','land','water','chart-ground-detail','tsing-yi-satellite-chart','discovery-bay-golf-photo-chart','lantau-hills-photo-chart',
    'repulse-chart','stanley-chart','shek-o-chart','tsing-yi-chart','tuen-mun-chart','shing-mun-chart','discovery-bay-chart','wan-chai-chart','aberdeen-chart','lion-rock-chart','lamma-north-chart','tai-o-chart','peng-chau-chart','waglan-chart','po-toi-chart','hei-ling-chau-chart','kam-shan-chart','peak-west-chart','mai-po-chart','kiu-tsui-chart','tung-ping-chau-chart','path'
  ]);
  assert.equal(parent.children[3].props['clip-path'],'url(#coast-land-clip)');
  assert.equal(parent.children[3].props['pointer-events'],'none');
});

test('Shing Mun uses the shallower orbit without moving or zooming its surveyed bookmark',()=>{
  const registry=fs.readFileSync(path.join(dist,'territory-detail.js'),'utf8');
  const places=vm.runInNewContext(registry+'\nHarbourTerritoryDetail.places');
  const shingMun=places.find(place=>place.name==='Shing Mun Country Park');
  assert.deepEqual([...shingMun.point],[-6367,5568]);
  assert.equal(shingMun.bearing,330);
  assert.equal(shingMun.detailZoom,4.2);
  assert.equal(shingMun.groundMetres,200);
  assert.equal(shingMun.tilt,80);
  assert.equal(places.find(place=>place.name==='Tai Lam Country Park').tilt,73);
  const baker=fs.readFileSync(path.join(__dirname,'../bake_detail.py'),'utf8');
  const shingMunConfig=baker.match(/dict\(id="shing-mun",[\s\S]*?afcd_ha=1400\)/)?.[0];
  assert.match(shingMunConfig,/camera_tilt=80\b/);
  assert.ok(baker.includes('tilt=area.get("camera_tilt", 73)'));
});
