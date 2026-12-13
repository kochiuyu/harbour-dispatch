const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const dist=path.join(__dirname,'../dist');
const detail=require('../dist/territory-detail.js');
const {phrase}=require('../dist/language.js');

function pieces(packet){
  const rows=[];
  for(const tile of packet.tiles)for(const layer of ['skyline','detail']){
    const data=Buffer.from(tile[layer]||'','base64');
    for(let at=0;at<data.length;){
      const height=data.readInt16LE(at)/10,style=data.readInt16LE(at+2);
      const rings=data.readInt16LE(at+4),points=data.readInt16LE(at+6),indices=data.readInt16LE(at+8);
      at+=10+2*rings;
      const coords=[];
      for(let i=0;i<points;i++){coords.push([data.readInt16LE(at),data.readInt16LE(at+2)]);at+=4}
      at+=2*indices;
      rows.push({height,style,coords});
    }
  }
  return rows;
}
const near=(rows,x,z,r,pred)=>rows.some(row=>pred(row)&&row.coords.some(([a,b])=>(a-x)**2+(b-z)**2<=r*r));

test('eastern island and Shenzhen packets stay lazy and off the existing camera probes',()=>{
  const probes=[
    ['science-park',759,883,1800],['kowloon-bay',2100,13600,300],['airport',-29546,13833,1000],
    ['mong-kok',-3708,12886,1000],['cyberport',-7619,19285,700],['yuen-long',-18386,-1030,800],
    ['tuen-mun',-23781,4837,800],['tsing-yi',-10212,8764,800]
  ];
  for(const id of ['shau-kei-wan','siu-sai-wan','shenzhen-lo-wu','shenzhen-futian','shenzhen-luohu','shenzhen-nanshan','shenzhen-qianhai','shenzhen-yantian','shenzhen-meisha']){
    const survey=detail.surveys.find(row=>row.name===id);
    assert.ok(survey,id);
    assert.ok(survey.roofs>=12,id);
    const [left,top,right,bottom]=survey.bounds;
    for(const [name,x,z,margin] of probes){
      const hit=x+margin>=left&&x-margin<=right&&z+margin>=top&&z-margin<=bottom;
      assert.equal(hit,false,name+' '+id);
    }
  }
  const index=fs.readFileSync(path.join(dist,'index.html'),'utf8');
  for(const id of ['shau-kei-wan','siu-sai-wan','shenzhen-lo-wu','shenzhen-futian','shenzhen-luohu','shenzhen-nanshan','shenzhen-qianhai','shenzhen-yantian','shenzhen-meisha']){
    assert.match(index,new RegExp('id="offline-'+id+'"'));
    assert.match(index,new RegExp(id+'-buildings\\.json\\?v=[0-9a-f]{12}'));
  }
});

test('Chai Wan, Siu Sai Wan and Shau Kei Wan use surveyed names in both Chinese scripts',()=>{
  for(const name of ['Chai Wan','Siu Sai Wan','Shau Kei Wan']){
    const place=detail.places.find(row=>row.name===name);
    assert.ok(place,name);
    assert.equal(phrase(place.detail,'zh-HK'),place.hk);
    assert.equal(phrase(place.detail,'zh-CN'),place.cn);
    assert.equal(phrase(name,'zh-HK')!==name,true);
    assert.match(place.detail,/Surveyed roofs fill/);
    assert.doesNotMatch(place.detail,/checkpoint|immigration|customs|procedure/i);
  }
});

test('Shenzhen outlines sit north of the mapped boundary and stay labelled as illustrative',()=>{
  const ctx=vm.createContext({});
  for(const name of ['flight-view','outdoor-data','north-data','airport-data','airport','territory-detail','outdoors']){
    vm.runInContext(fs.readFileSync(path.join(dist,name+'.js'),'utf8'),ctx);
  }
  const boundary=vm.runInContext('HarbourNorth',ctx).boundary;
  const packet=require('../dist/shenzhen-lo-wu-buildings.json');
  const futian=require('../dist/shenzhen-futian-buildings.json');
  const extra=[
    ['Luohu',require('../dist/shenzhen-luohu-buildings.json')],
    ['Nanshan',require('../dist/shenzhen-nanshan-buildings.json')],
    ['Qianhai',require('../dist/shenzhen-qianhai-buildings.json')],
    ['Yantian',require('../dist/shenzhen-yantian-buildings.json')],
    ['Meisha',require('../dist/shenzhen-meisha-buildings.json')]
  ];
  function boundaryZ(x){
    // West of the drawn line, the same north test uses the line's western end.
    // East of Starling Inlet, Yantian and Meisha use the line's eastern end.
    const west=boundary.reduce((best,point)=>point[0]<best[0]?point:best);
    const east=boundary.reduce((best,point)=>point[0]>best[0]?point:best);
    if(x<west[0]-30)return west[1];
    if(x>east[0]+30)return east[1];
    let best=null;
    for(let i=1;i<boundary.length;i++){
      const [x0,z0]=boundary[i-1],[x1,z1]=boundary[i];
      const lo=Math.min(x0,x1),hi=Math.max(x0,x1);
      if(x<lo-30||x>hi+30)continue;
      const span=x1-x0||1;
      const t=Math.max(0,Math.min(1,(x-x0)/span));
      const z=z0+(z1-z0)*t;
      const miss=x<lo||x>hi?Math.min(Math.abs(x-x0),Math.abs(x-x1)):0;
      if(!best||miss<best.miss)best={z,miss};
    }
    assert.ok(best,'boundary near '+x);
    return best.z;
  }
  const futianSurvey=detail.surveys.find(row=>row.name==='shenzhen-futian');
  const loWuSurvey=detail.surveys.find(row=>row.name==='shenzhen-lo-wu');
  const luohuSurvey=detail.surveys.find(row=>row.name==='shenzhen-luohu');
  assert.equal(futianSurvey.roofs,606);
  assert.equal(loWuSurvey.roofs,418);
  assert.equal(luohuSurvey.roofs,1735);
  assert.equal(detail.surveys.find(row=>row.name==='shenzhen-nanshan').roofs,3555);
  assert.equal(detail.surveys.find(row=>row.name==='shenzhen-qianhai').roofs,2284);
  assert.ok(futianSurvey.bounds[2]<loWuSurvey.bounds[0]-500,'Futian and Lo Wu packets stay apart');
  assert.ok(luohuSurvey.bounds[0]<=futianSurvey.bounds[2]+30,'Luohu meets the Futian edge');
  assert.ok(luohuSurvey.bounds[2]>=loWuSurvey.bounds[0]-30,'Luohu meets the Lo Wu edge');
  const gapLeft=futianSurvey.bounds[2],gapRight=loWuSurvey.bounds[0];
  const gapXs=pieces(extra[0][1]).map(row=>row.coords.reduce((sum,p)=>sum+p[0],0)/row.coords.length)
    .filter(x=>x>=gapLeft&&x<=gapRight).sort((a,b)=>a-b);
  assert.ok(gapXs.length>=12,'Luohu roofs occupy the Futian–Lo Wu gap');
  let hole=0,prev=gapLeft;
  for(const x of gapXs){hole=Math.max(hole,x-prev);prev=x}
  hole=Math.max(hole,gapRight-prev);
  assert.ok(hole<1500,'open stretch remains inside the Luohu gap: '+hole);
  const nanshanSurvey=detail.surveys.find(row=>row.name==='shenzhen-nanshan');
  const qianhaiSurvey=detail.surveys.find(row=>row.name==='shenzhen-qianhai');
  assert.ok(nanshanSurvey.bounds[2]>=futianSurvey.bounds[0]-40,'Nanshan meets Futian');
  assert.ok(nanshanSurvey.bounds[2]<futianSurvey.bounds[0]+80,'Nanshan does not swallow Futian');
  assert.ok(qianhaiSurvey.bounds[2]>=nanshanSurvey.bounds[0]-40,'Qianhai meets Nanshan');
  assert.ok(qianhaiSurvey.bounds[0]>=-32768,'Qianhai stays inside the building mesh');
  function deepInside(bounds,packet){
    return pieces(packet).some(row=>{
      const x=row.coords.reduce((sum,p)=>sum+p[0],0)/row.coords.length;
      const z=row.coords.reduce((sum,p)=>sum+p[1],0)/row.coords.length;
      return x>bounds[0]+40&&x<bounds[2]-40&&z>bounds[1]+40&&z<bounds[3]-40;
    });
  }
  assert.equal(deepInside(futianSurvey.bounds,extra[0][1]),false,'Luohu copies Futian roofs');
  assert.equal(deepInside(loWuSurvey.bounds,extra[0][1]),false,'Luohu copies Lo Wu roofs');
  assert.equal(deepInside(futianSurvey.bounds,extra[1][1]),false,'Nanshan copies Futian roofs');
  assert.equal(deepInside(nanshanSurvey.bounds,extra[2][1]),false,'Qianhai copies Nanshan roofs');
  const shenzhen=vm.runInContext('HarbourNorth',ctx).labels.find(row=>row.name==='Shenzhen');
  assert.equal(JSON.stringify(shenzhen.point),'[-15072,-11943]');
  for(const [name,roofs,source] of [['Lo Wu',pieces(packet),packet.source],['Futian',pieces(futian),futian.source],...extra.map(([name,item])=>[name,pieces(item),item.source])]){
    assert.ok(roofs.length>=12,name);
    for(const roof of roofs){
      const x=roof.coords.reduce((sum,p)=>sum+p[0],0)/roof.coords.length;
      const z=roof.coords.reduce((sum,p)=>sum+p[1],0)/roof.coords.length;
      // North of the boundary is the smaller z. Keep a few metres of clearance.
      assert.ok(z<boundaryZ(x)-5,name+' '+x+','+z);
      assert.ok(roof.height>=6&&roof.height<=400);
      for(const [x,z] of roof.coords)assert.ok(x>=-32768&&x<=32767,name+' mesh '+x);
    }
    assert.match(source,/illustrative/);
    assert.match(source,/OpenStreetMap/);
    assert.match(source,/not an official Shenzhen or border product/i);
    assert.doesNotMatch(source,/Lands Department|checkpoint|immigration|customs|procedure/i);
  }
  const note=vm.runInContext('HarbourOutdoors',ctx).places['outdoor-lo-wu'].detail;
  assert.match(note,/OpenStreetMap building outlines/);
  assert.match(note,/not an official Shenzhen or border product/);
  assert.match(note,/Hong Kong side of the river/);
  assert.doesNotMatch(note,/checkpoint|immigration|customs|procedure/i);
  for(const lang of ['zh-HK','zh-CN'])assert.notEqual(phrase(note,lang),note);
});

test('Yantian and Meisha keep sourced outlines, beaches and unmixed labels',()=>{
  const yantian=detail.surveys.find(row=>row.name==='shenzhen-yantian');
  const meisha=detail.surveys.find(row=>row.name==='shenzhen-meisha');
  const luohu=detail.surveys.find(row=>row.name==='shenzhen-luohu');
  assert.equal(yantian.roofs,848);
  assert.equal(yantian.paths,243);
  assert.equal(yantian.piers,2);
  assert.equal(yantian.parks,25);
  assert.equal(yantian.beaches,0);
  assert.equal(meisha.roofs,65);
  assert.equal(meisha.paths,292);
  assert.equal(meisha.piers,3);
  assert.equal(meisha.parks,5);
  assert.equal(meisha.beaches,4);
  assert.ok(yantian.bounds[0]>luohu.bounds[2]+5000,'Yantian stays east of Luohu');
  assert.ok(meisha.bounds[0]>yantian.bounds[2],'Meisha stays east of the Yantian roofs');
  const labels=[
    ['Yantian','鹽田','盐田'],
    ['Yantian Port','鹽田港','盐田港'],
    ['Shatoujiao','沙頭角','沙头角'],
    ['Haishan','海山','海山'],
    ['Dameisha','大梅沙','大梅沙'],
    ['Xiaomeisha','小梅沙','小梅沙']
  ];
  const placeCtx=vm.createContext({});
  for(const name of ['flight-view','outdoor-data','north-data','airport-data','airport','territory-detail','outdoors']){
    vm.runInContext(fs.readFileSync(path.join(dist,name+'.js'),'utf8'),placeCtx);
  }
  const finder=vm.runInContext('HarbourOutdoors',placeCtx).places;
  for(const [en,hk,cn] of labels){
    assert.equal(phrase(en,'zh-HK'),hk);
    assert.equal(phrase(en,'zh-CN'),cn);
    const place=detail.places.find(row=>row.name===en);
    assert.equal(place.group,'Shenzhen');
    assert.equal(place.hk.includes(hk),true);
    assert.equal(place.cn.includes(cn),true);
    assert.doesNotMatch(place.hk,/盐|头/);
    assert.doesNotMatch(place.cn,/鹽|頭/);
    assert.match(place.detail,/OpenStreetMap building outlines fill /);
    assert.match(place.detail,/not an official Shenzhen or border product/);
    assert.doesNotMatch(place.detail,/checkpoint|immigration|customs|metro|subway/i);
    assert.ok(Object.values(finder).some(row=>row.name===en),en);
  }
  assert.match(detail.places.find(row=>row.name==='Dameisha').detail,/Mapped beaches/);
  assert.doesNotMatch(detail.places.find(row=>row.name==='Yantian').detail,/beach/i);
  const messages=require('../dist/zh.js');
  let hkSalt=0,cnSalt=0;
  for(const [en,hk,cn] of messages){
    if(hk.includes('鹽田'))hkSalt++;
    if(cn.includes('盐田'))cnSalt++;
    assert.equal(/盐|头/.test(hk),false,en);
    assert.equal(/鹽|頭/.test(cn),false,en);
  }
  assert.ok(hkSalt>=1&&cnSalt>=1);
  function centres(packet){
    return pieces(packet).map(row=>{
      const x=row.coords.reduce((sum,p)=>sum+p[0],0)/row.coords.length;
      const z=row.coords.reduce((sum,p)=>sum+p[1],0)/row.coords.length;
      return [x,z];
    });
  }
  const yantianRoofs=centres(require('../dist/shenzhen-yantian-buildings.json'));
  const meishaRoofs=centres(require('../dist/shenzhen-meisha-buildings.json'));
  const buckets=new Set(yantianRoofs.map(([x,z])=>Math.round(x)+':'+Math.round(z)));
  const copied=meishaRoofs.filter(([x,z])=>buckets.has(Math.round(x)+':'+Math.round(z)));
  assert.equal(copied.length,0,'Meisha repeats a Yantian roof');
  // Ap Chau and Kat O sit in the bay east of Starling Inlet. The mask drops that detached land.
  for(const [name,x,z] of [['Ap Chau',6705,-12870],['Kat O',9005,-12831],['Kat O police post',9009,-12673]]){
    for(const roofs of [yantianRoofs,meishaRoofs]){
      const near=roofs.some(([a,b])=>Math.hypot(a-x,b-z)<1500);
      assert.equal(near,false,name);
    }
  }
  for(const [x,z] of [...yantianRoofs,...meishaRoofs]){
    assert.ok(x>=-32768&&x<=32767&&z>=-32768&&z<=32767);
    assert.ok(x>-2000&&x<20000,x+','+z);
  }
  const root=fs.readFileSync(path.join(dist,'../index.html'),'utf8');
  assert.match(root,/dist\/\?v=[0-9a-f]{12}/);
  assert.doesNotMatch(root,/58efd90817d9/);
});

test('harbour packets keep podium and skyline styles on surveyed footprints',()=>{
  // Towers under the old 110 m² cutoff, and three Kai Tak blocks the runway
  // overlap test had skipped, are in the mesh (6639 → 6942, 6170 → 6173).
  // The island window was not rebuilt.
  const counts={cbd:6942,island:4865,kowloon:6173};
  for(const [name,expected] of Object.entries(counts)){
    const packet=require(path.join(dist,name+'-buildings.json'));
    const roofs=pieces(packet);
    assert.equal(roofs.length,expected,name);
    assert.equal(roofs.filter(row=>row.style===1).length,0,name+' blank podiums');
    assert.ok(roofs.some(row=>row.style===3),name+' harbour podiums');
    assert.match(packet.source,/illustrative/);
    assert.match(packet.source,/Lands Department/);
  }
  const cbd=pieces(require('../dist/cbd-buildings.json'));
  assert.ok(near(cbd,-4658,16600,220,row=>row.height>=350&&row.style===4),'IFC fins');
  assert.ok(near(cbd,-3189,17182,220,row=>row.height>=300&&row.style===6),'Central Plaza');
  assert.ok(cbd.some(row=>row.style===5),'Bank of China Tower');
  assert.ok(cbd.some(row=>row.style===12||row.style===13||row.style===14),'varied skyline palettes');
  assert.equal(cbd.filter(row=>row.style===15).length,1,'HSBC exoskeleton');
  assert.equal(cbd.filter(row=>row.style===16).length,1,'Palace Museum stacks');
  assert.equal(cbd.filter(row=>row.style===17).length,1,'HKCEC atriums');
  assert.ok(near(cbd,-4634,17153,40,row=>row.height>160&&row.height<190&&row.style===15),'HSBC Main Building');
  assert.ok(near(cbd,-5079,14798,40,row=>row.height>40&&row.height<55&&row.style===16),'Hong Kong Palace Museum');
  assert.ok(near(cbd,-3238,16823,120,row=>row.height>60&&row.height<75&&row.style===17),'Hong Kong Convention and Exhibition Centre');
  // Surveyed towers the 110 m² cutoff had left at podium height.
  assert.ok(near(cbd,-5355,16658,30,row=>row.height>110&&row.style===2),'One96');
  assert.ok(near(cbd,-5832,16444,30,row=>row.height>80&&row.height<95&&row.style===2),'Medal Court');
  assert.ok(near(cbd,-5199,16920,30,row=>row.height>80&&row.height<95&&row.style===2),'The Mood Lyndhurst');
  const chart=require('../dist/cbd-buildings.json').chart.map(row=>row[0]);
  for(const name of ['hsbc-exoskeleton','palace-stacks','hkcec-atrium'])assert.ok(chart.includes(name),name);
  const css=fs.readFileSync(path.join(dist,'ui.css'),'utf8');
  const shader=fs.readFileSync(path.join(dist,'harbour-orbit.js'),'utf8');
  for(const name of ['hsbc-exoskeleton','palace-stacks','hkcec-atrium']){
    assert.match(css,new RegExp('#district-buildings \\.'+name));
  }
  const variedAt=shader.indexOf('if(wet>40.5)');
  const roadAt=shader.indexOf('else if(wet>21.5)');
  assert.ok(variedAt>0&&roadAt>variedAt,'styles 12–17 stay ahead of the road shader');
  const block=shader.slice(variedAt,roadAt);
  assert.match(block,/kind<2\.5/);
  assert.match(block,/kind<3\.5/);
  assert.match(block,/kind<4\.5/);
  assert.match(block,/kind<5\.5/);
  const shaTin=require('../dist/terrain-data.json').shaTin;
  let blank=0,harbour=0;
  for(const tile of shaTin)for(const row of pieces({tiles:[tile]})){
    if(row.style===1)blank++;
    if(row.style===3)harbour++;
  }
  assert.ok(blank>0&&harbour===0,'Sha Tin podiums stay blank');
  const airport=pieces(require('../dist/airport-buildings.json'));
  assert.equal(airport.filter(row=>row.style===3).length,0);
});

test('Kai Tak runway roofs and West Kowloon park grounds stay on surveyed sources',()=>{
  // West lawn, station square, riverside park, Shing Kai Road Garden,
  // Bridge Road Park and Green Plaza are mapped grounds. Roof counts stay 6173 and 6942.
  const kowloon=require('../dist/kowloon-buildings.json');
  const cbd=require('../dist/cbd-buildings.json');
  const roofs=pieces(kowloon);
  assert.equal(roofs.length,6173);
  assert.equal(roofs.filter(row=>row.style===8).length,1,'Kai Tak Stadium');
  assert.equal(roofs.filter(row=>row.style===1).length,0,'no blank podiums');
  assert.ok(near(roofs,264,13521,250,row=>row.height>=40&&(row.style===0||row.style===2||row.style===3)),
    'runway towers use ordinary harbour styles');
  assert.ok(near(roofs,-62,13328,40,row=>row.height>100&&row.style===2),'Victoria Voyage Tower 3A');
  assert.ok(near(roofs,628,13374,40,row=>row.height>12&&row.height<22&&row.style===0),'Public Works Central Laboratory');
  function nearSpace(spaces,x,z,radius,kind){
    return spaces.areas.some(([got,rings])=>got===kind&&rings.some(ring=>ring.some(([a,b])=>(a-x)**2+(b-z)**2<=radius*radius)));
  }
  assert.ok(nearSpace(cbd.spaces,-3516,14922,180,'park'),'Kowloon Park');
  assert.ok(nearSpace(cbd.spaces,-3254,15622,40,'park'),'Salisbury Garden Phase II');
  assert.ok(nearSpace(cbd.spaces,-2947,15369,40,'park'),'Tsim Sha Tsui East Waterfront Podium Garden');
  assert.ok(nearSpace(cbd.spaces,-3642,15646,30,'park'),'unnamed waterfront garden');
  assert.ok(cbd.spaces.paths.some(([kind,line])=>kind==='path'&&line.some(([a,b])=>Math.hypot(a+2934,b-15594)<30)),'Avenue of Stars');
  assert.equal(cbd.spaces.areas.length,20);
  assert.equal(cbd.spaces.paths.length,190);
  assert.equal(pieces(cbd).length,6942);
  assert.equal(kowloon.spaces.areas.length,43);
  assert.equal(kowloon.spaces.paths.length,291);
  const island=require('../dist/island-buildings.json');
  assert.equal(pieces(island).length,4865);
  assert.equal(island.spaces.areas.length,53);
  assert.equal(island.spaces.paths.length,410);
  assert.ok(nearSpace(cbd.spaces,-4912,14922,280,'park'),'Art Park');
  assert.ok(nearSpace(cbd.spaces,-4994,14670,280,'park'),'Nursery Park');
  assert.ok(nearSpace(kowloon.spaces,-534,12403,500,'park'),'Kai Tak Sports Park');
  assert.ok(nearSpace(kowloon.spaces,-903,12554,25,'park'),'Kai Tak Sports Park west lawn');
  assert.ok(nearSpace(kowloon.spaces,-297,11493,25,'park'),'Kai Tak Station Square');
  assert.ok(nearSpace(kowloon.spaces,-545,11751,25,'park'),'Kai Tak Riverside Park');
  assert.ok(nearSpace(kowloon.spaces,-982,12481,25,'park'),'Shing Kai Road Garden');
  assert.ok(nearSpace(kowloon.spaces,293,13122,25,'grounds'),'Kai Tak Bridge Road Park');
  assert.ok(nearSpace(cbd.spaces,-4059,14544,25,'grounds'),'Green Plaza');
  assert.ok(nearSpace(kowloon.spaces,255,13562,180,'park'),'Kai Tak Promenade');
  assert.ok(nearSpace(kowloon.spaces,887,14282,200,'park'),'Kai Tak Cruise Terminal Park');
  assert.ok(cbd.spaces.paths.some(([kind])=>kind==='path'));
  assert.ok(kowloon.spaces.paths.some(([kind])=>kind==='path'));
  assert.match(cbd.spaces.source,/OpenStreetMap/);
  assert.match(kowloon.spaces.source,/OpenStreetMap/);
  assert.match(kowloon.source,/Lands Department/);
  assert.match(kowloon.source,/illustrative/);
});

test('3D activation paints once before the same-size observer report and redraws for real changes',()=>{
  const source=fs.readFileSync(path.join(dist,'harbour-orbit.js'),'utf8');
  const start=source.indexOf('  let lastCssHeight=0;'),end=source.indexOf("  scene.addEventListener('scenerychange'",start);
  assert.ok(start>0 && end>start);
  const env={active:true,scene:{clientWidth:600,clientHeight:400},gl:{},viewport:[2048,2048],maxBuffer:2048,
    FlightView:require('../dist/flight-view.js'),window:{devicePixelRatio:1},
    canvas:{},count:0,schedule(){},cssWidth:450,draw:()=>env.count++};
  vm.runInNewContext(source.slice(start,end),env);
  env.resize();assert.equal(env.count,1);
  env.resize([{}]);assert.equal(env.count,1);
  env.window.devicePixelRatio=2;env.resize([{}]);assert.equal(env.count,2);
  assert.deepEqual([env.canvas.width,env.canvas.height],[1200,800]);
  env.scene.clientHeight++;env.resize([{}]);assert.equal(env.count,3);
  env.scene.clientWidth++;env.resize([{}]);assert.equal(env.count,4);
  // A capped drawing buffer must not suppress CSS layout updates.
  env.scene.clientWidth=2048;env.scene.clientHeight=2048;env.resize([{}]);
  env.scene.clientHeight++;env.resize([{}]);assert.equal(env.count,6);
  env.resize();assert.equal(env.count,7);
  env.active=false;env.resize([{}]);assert.equal(env.count,7);
});
