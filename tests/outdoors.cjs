const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const dist=path.join(__dirname,'../dist');
const ctx=vm.createContext({});
for(const name of ['flight-view','outdoor-data','north-data','airport-data','airport','territory-detail','outdoors']){
  vm.runInContext(fs.readFileSync(path.join(dist,name+'.js'),'utf8'),ctx);
}
const data=vm.runInContext('HarbourOutdoorData',ctx);
const outdoors=vm.runInContext('HarbourOutdoors',ctx);
const north=vm.runInContext('HarbourNorth',ctx);
test('CBD detail is deferred at Science Park and a failed district request can be retried',async()=>{
  const packet={tiles:[],chart:[]};
  ctx.document={getElementById:id=>({textContent:'',dataset:{src:id.slice(8)+'-buildings.json'}})};
  let requests=0,redraws=0;
  ctx.fetch=async()=>({ok:++requests>1,json:async()=>packet});
  const refresh=()=>redraws++;
  await outdoors.loadDistrictsNear(759,883,1800,refresh);
  assert.equal(requests,0);
  await outdoors.loadDistrictsNear(2100,13600,300,refresh);
  assert.ok(outdoors.districtUnavailable);
  outdoors.retryDistricts();
  await Promise.all([1,2].map(()=>outdoors.loadDistrictsNear(2100,13600,300,refresh)));
  assert.equal(requests,2);assert.equal(redraws,2);
  assert.equal(outdoors.surveys[0].data.tiles,packet.tiles);assert.ok(!outdoors.districtUnavailable);
  const requested=[];
  ctx.fetch=async url=>{requested.push(url);return {ok:true,json:async()=>packet}};
  await outdoors.loadDistrictsNear(-29546,13833,1000,refresh);
  assert.deepEqual(requested,['airport-buildings.json']);
  await outdoors.loadDistrictsNear(-3708,12886,1000,refresh);
  assert.deepEqual(requested,['airport-buildings.json','kowloon-buildings.json']);
  await outdoors.loadDistrictsNear(-7619,19285,700,refresh);
  assert.deepEqual(requested,['airport-buildings.json','kowloon-buildings.json','island-buildings.json']);
  for(const [district,x,z] of [['yuen-long',-18386,-1030],['tuen-mun',-23781,4837],['tsuen-wan',-10212,8764]]){
    requested.length=0;
    await outdoors.loadDistrictsNear(x,z,800,refresh);
    assert.deepEqual(requested,[district+'-buildings.json']);
  }
});

test('surveyed places are unique, translated and framed for their buildings',()=>{
  const {phrase}=require('../dist/language.js');
  const names=['Hong Kong International Airport','Terminal 1','Terminal 2','T1 Midfield Concourse','AsiaWorld-Expo',
    'Sham Shui Po','Mong Kok','Kowloon Park','Yau Ma Tei','Avenue of Stars','Tsim Sha Tsui Clock Tower',
    'Hong Kong Cultural Centre','Hong Kong Museum of Art','Salisbury Garden Phase II',
    'Tsim Sha Tsui East Waterfront Podium Garden','Hung Hom','Kowloon City','Kai Tak Sports Park',
    'Causeway Bay','Victoria Park','Hong Kong Park','Cyberport','Cyberport Waterfront Park','North Point','North Point Ferry Piers',
    'Happy Valley','Kennedy Town','Aberdeen','Yuen Long','Yuen Long Park','YOHO Mall','Tuen Mun','Tuen Mun Park',
    'Tuen Mun Ferry Terminal','Tin Shui Wai','Kam Tin','Tsuen Wan','Tsing Yi'];
  for(const name of names){
    const place=outdoors.places['outdoor-'+name.toLowerCase().replaceAll(' ','-')];
    assert.equal(place.name,name);assert.ok(Number.isFinite(place.bearing));
    assert.equal(outdoors.labels.filter(p=>p.name===name).length,1);
    assert.ok(name==='Hong Kong International Airport'?place.detailZoom<2:place.detailZoom>=3);
    for(const lang of ['zh-HK','zh-CN']){
      assert.notEqual(phrase(name,lang),name);assert.notEqual(phrase(place.detail,lang),place.detail);
    }
  }
  const waterfront={
    'Avenue of Stars':['星光大道','星光大道'],
    'Tsim Sha Tsui Clock Tower':['尖沙咀鐘樓','尖沙咀钟楼'],
    'Hong Kong Cultural Centre':['香港文化中心','香港文化中心'],
    'Hong Kong Museum of Art':['香港藝術館','香港艺术馆'],
    'Salisbury Garden Phase II':['梳士巴利花園二期','梳士巴利花园二期'],
    'Tsim Sha Tsui East Waterfront Podium Garden':['尖沙咀東海濱平台花園','尖沙咀东海滨平台花园']
  };
  for(const [name,[hk,cn]] of Object.entries(waterfront)){
    assert.equal(phrase(name,'zh-HK'),hk,name);
    assert.equal(phrase(name,'zh-CN'),cn,name);
  }
  assert.equal(phrase('Tsim Sha Tsui','zh-HK'),'尖沙咀');
  assert.equal(phrase('Tsim Sha Tsui','zh-CN'),'尖沙咀');
  assert.equal('咀'.codePointAt(0),0x5480);
  assert.equal('嘴'.codePointAt(0),0x5634);
  for(const lang of ['zh-HK','zh-CN']){
    const label=phrase('Tsim Sha Tsui',lang);
    assert.equal(label.includes('\u5480'),true,lang);
    assert.equal(label.includes('\u5634'),false,lang);
    assert.equal(label.codePointAt(label.indexOf('\u5480')),0x5480);
  }
  const zhRows=fs.readFileSync(path.join(dist,'zh.js'),'utf8');
  for(const line of zhRows.split('\n')){
    if(!line.includes('Tsim Sha Tsui')&&!line.includes('尖沙'))continue;
    assert.equal(line.includes('\u5634'),false,line.slice(0,80));
    if(line.includes('尖沙'))assert.equal(line.includes('\u5480'),true);
  }
  for(const survey of outdoors.surveys){
    const [left,top,right,bottom]=survey.bounds;
    const {tiles}=require('../dist/'+survey.name+'-buildings.json');
    for(const {bounds:[l,t,r,b]} of tiles)assert.ok(l>=left&&t>=top&&r<=right&&b<=bottom,survey.name);
  }
});
test('western town cameras reach surveyed blocks and their mapped public landmarks',()=>{
  const expected={
    'yuen-long':[['Yuen Long','light-rail',90],['Yuen Long Park','park',260],['YOHO Mall','light-rail',350],
      ['Tin Shui Wai','water',300],['Kam Tin','water',500]],
    'tuen-mun':[['Tuen Mun','light-rail',300],['Tuen Mun Park','water',250],['Tuen Mun Ferry Terminal','pier',100]],
    'tsuen-wan':[['Tsuen Wan','park',400],['Tsing Yi','water',180]]
  };
  for(const [district,targets] of Object.entries(expected)){
    const {tiles,spaces,chart}=require('../dist/'+district+'-buildings.json');
    const surfaces=[...spaces.paths,...spaces.areas.map(([kind,[ring]])=>[kind,ring])];
    for(const [name,kind,radius] of targets){
      const place=outdoors.places['outdoor-'+name.toLowerCase().replaceAll(' ','-')];
      const x=(place.x-50)*87,z=(place.y-50)*58;
      assert.ok(tiles.some(tile=>Math.hypot(tile.x-x,tile.z-z)<850),name);
      assert.ok(surfaces.some(([type,points])=>type===kind&&points.some(([px,pz])=>Math.hypot(px-x,pz-z)<radius)),name);
    }
    if(district==='yuen-long')assert.equal(chart.filter(([kind])=>kind==='aviary-pagoda').length,1);
  }
});
const polygonArea=ring=>Math.abs(ring.reduce((sum,p,i)=>{
  const q=ring[(i+1)%ring.length];return sum+p[0]*q[1]-p[1]*q[0];
},0))/2;

test('country-park cameras face the slopes and show the sampled ground height at each marker',()=>{
  const terrain=require('../dist/terrain-data.json');
  const cells=Buffer.from(terrain.cells,'base64');
  const ground=(x,z)=>cells.readUInt16LE(4*(z*terrain.cols+x));
  const parks=Object.values(outdoors.places).filter(p=>p.name.includes('Country Park'));
  assert.equal(parks.length,24);
  for(const p of parks){
    const col=((p.x-50)*1.914-terrain.x0)/terrain.step,row=((p.y-50)*1.276-terrain.z0)/terrain.step;
    const i=Math.floor(col),j=Math.floor(row),u=col-i,v=row-j;
    const a=ground(i,j),b=ground(i+1,j),c=ground(i,j+1),d=ground(i+1,j+1);
    const metres=u+v<=1?a+(b-a)*u+(c-a)*v:d+(c-d)*(1-u)+(b-d)*(1-v);
    assert.ok(Math.abs(p.groundMetres-metres)<=5,p.name);
    assert.ok(p.tilt>=65&&p.tilt<=80,p.name);
  }
  assert.equal(outdoors.places['outdoor-lion-rock-country-park'].groundMetres,320);
  assert.equal(outdoors.places['outdoor-tai-mo-shan-country-park'].groundMetres,490);
  assert.equal(outdoors.places['outdoor-hong-kong-wetland-park'].groundMetres,undefined);
  const {phrase}=require('../dist/language.js');
  assert.equal(phrase('≈ 320 m','zh-HK'),'約 320 米');
  assert.equal(phrase('The ground at the marker is about 490 m above sea level.','zh-CN'),'标记所在位置的地面海拔约为 490 米。');
});

test('country-park terrain draws reserve boundaries and paths without covering hillsides',()=>{
  const previous=ctx.HarbourRoadMesh;
  try{
    for(const district of ['lion-rock','tai-mo-shan']){
      const {spaces}=require('../dist/'+district+'-buildings.json');
      const outlines=spaces.areas.filter(([kind])=>kind==='reserve').flatMap(([,rings])=>rings);
      const decks=[];
      ctx.HarbourRoadMesh={
        appendSurface(){assert.fail('a reserve obscured the terrain')},
        appendDeck(v,g,h,line,width){decks.push({line,width})}
      };
      outdoors.buildPublicSpaces([],{},()=>0,spaces);
      assert.equal(decks.length,outlines.length+spaces.paths.length);
      for(const [i,ring] of outlines.entries()){
        assert.deepEqual(decks[i].line[0],ring[0]);
        assert.deepEqual(decks[i].line.at(-1),ring.at(-1));
        assert.ok(decks[i].width<3.5);
      }
      assert.deepEqual(decks.slice(outlines.length).map(d=>d.line),spaces.paths.map(([,line])=>line));
    }
  }finally{ctx.HarbourRoadMesh=previous}
});

test('island terrain preserves park holes, courts, both ferry piers and the Chun Yeung Street tram',()=>{
  const {spaces}=require('../dist/island-buildings.json');
  const areas=spaces.areas, paths=spaces.paths;
  const near=(points,x,z,r)=>points.some(p=>Math.hypot(p[0]-x,p[1]-z)<r);
  const areaAt=(kind,x,z,r)=>areas.some(([k,[ring]])=>k===kind&&near(ring,x,z,r));
  assert.ok(areaAt('tennis',-1537,16874,180));
  assert.ok(areaAt('park',-7573,19675,200));
  assert.ok(areaAt('park',-4433,17494,80),'Hong Kong Park');
  assert.ok(paths.some(([k,line])=>k==='path'&&near(line,-4433,17494,160)),'Hong Kong Park paths');
  assert.ok(areaAt('pier',-477,15647,40)&&areaAt('pier',-371,15619,40));
  assert.ok(paths.some(([k,line])=>k==='tram'&&near(line,-765,15957,40)));
  assert.ok(paths.some(([k,line])=>k==='path'&&near(line,-7573,19675,140)));
  assert.ok(paths.some(([k])=>k==='court-line'));
  const expected=areas.reduce((s,[,rings])=>s+polygonArea(rings[0])-rings.slice(1).reduce((t,r)=>t+polygonArea(r),0),0);
  let painted=0,decks=0;
  ctx.HarbourRoadMesh={
    appendSurface(v,g,h,q){painted+=polygonArea(q)},
    appendDeck(v,g,h,line,width){assert.ok(width>0&&line.length>1);decks++}
  };
  outdoors.buildPublicSpaces([],{},()=>0,spaces);
  assert.ok(Math.abs(painted-expected)<.01);
  assert.equal(decks,paths.length);
});

test('both maps cover the territory including offshore islands and the airport reclamation',()=>{
  const terrain=require('../dist/terrain-data.json'),view=require('../dist/flight-view.js');
  const data=Buffer.from(terrain.cells,'base64');
  const coast=(x,z)=>{
    const col=Math.round((x*.022-terrain.x0)/terrain.step),row=Math.round((z*.022-terrain.z0)/terrain.step);
    assert.ok(col>=0&&col<terrain.cols&&row>=0&&row<terrain.rows);
    return data[(row*terrain.cols+col)*4+2]-128;
  };
  // Corners of the Lands Department's geographic envelope in local metres.
  for(const [x,z] of [[-39886,-16450],[32100,-16443],[-40007,33383],[32211,33389]]){
    assert.ok(50+x/87>=view.bounds.west && 50+x/87<=view.bounds.east);
    assert.ok(50+z/58>=view.bounds.north && 50+z/58<=view.bounds.south);
    coast(x,z);
  }
  assert.equal(outdoors.places['hong-kong'].zoom,view.overviewZoom);
  const ends=points=>[points[0].join(','),points.at(-1).join(',')].sort();
  assert.deepEqual(ends(north.maritime),ends(north.boundary));
  assert.ok(north.maritime.every((p,i)=>!i||p.join(',')!==north.maritime[i-1].join(',')));
  const {phrase}=require('../dist/language.js');
  for(const {name,point} of Object.values(north.regions).flat()){
    const target=Object.values(outdoors.places).find(p=>p.name===name);
    assert.ok(target);
    for(const locale of ['zh-HK','zh-CN']){
      assert.notEqual(phrase(name,locale),name);
      assert.notEqual(phrase(target.detail,locale),target.detail);
    }
    assert.ok(name==='Victoria Harbour'?coast(...point)<0:coast(...point)>0,name);
  }
  assert.ok(coast(-31600,12000)>0,'reclaimed airport island');
});

test('the full land boundary and northern town targets lie inside both playable maps',()=>{
  const view=require('../dist/flight-view.js'),terrain=require('../dist/terrain-data.json');
  const [west,top,east,south]=north.frame;
  assert.ok(west<=(view.bounds.west-50)*87 && east>=(view.bounds.east-50)*87);
  assert.ok(top<=(view.bounds.north-50)*58 && south>=(view.bounds.south-50)*58);
  for(const [x,z] of [...north.boundary,...north.places.map(p=>p.point)]){
    assert.ok(x>=west && x<=east && z>=top && z<=south);
    assert.ok(50+x/87>=view.bounds.west && 50+x/87<=view.bounds.east);
    assert.ok(50+z/58>=view.bounds.north && 50+z/58<=view.bounds.south);
    assert.ok(x*.022>=terrain.x0 && x*.022<=terrain.x0+terrain.width);
    assert.ok(z*.022>=terrain.z0 && z*.022<=terrain.z0+terrain.depth);
  }
  const ends=[north.boundary[0],north.boundary.at(-1)].sort((a,b)=>a[0]-b[0]);
  assert.ok(Math.hypot(ends[0][0]+17536,ends[0][1]+7854)<100,'Deep Bay end');
  assert.ok(Math.hypot(ends[1][0]-2219,ends[1][1]+12080)<100,'Starling Inlet end');
  assert.ok(north.boundary.length>50 && outdoors.places.boundary.overview);
  for(const {name} of north.places)assert.ok(Object.values(outdoors.places).some(p=>p.name===name));
});

test('both routes preserve disjoint chart crossings and focus on a mapped vertex',()=>{
  for(const trail of data.trails){
    assert.ok(trail.paths.length>1);
    assert.ok(trail.paths.some(p=>p.some(([x,z])=>x===trail.point[0]&&z===trail.point[1])));
    for(const p of trail.paths)for(let i=0;i<p.length;i++){
      const [x,z]=p[i];assert.ok(Math.abs(x)<=8701&&Math.abs(z)<=5801);
      if(i)assert.ok(x!==p[i-1][0]||z!==p[i-1][1]);
    }
  }
});

test('terrain fills preserve the mapped areas and the open centre of each running track',()=>{
  const fillAreas=new Map(),trailCounts={7:0,8:0};
  ctx.HarbourRoadMesh={
    appendSurface(_,grid,height,quad,color,lift){
      fillAreas.set(lift,(fillAreas.get(lift)||0)+polygonArea(quad));
    },
    appendDeck(_,grid,height,ribbon,width,lift,material){
      if(material===7||material===8)trailCounts[material]++;
      for(const [x,z] of ribbon)assert.ok(Number.isFinite(x)&&Number.isFinite(z));
    }
  };
  outdoors.terrain([],{},()=>0);
  const expected=new Map(),lifts={ground:.010,track:.020,pitch:.028,swimming_pool:.030};
  for(const site of data.sites)for(const {kind,rings} of site.areas){
    const total=polygonArea(rings[0])-rings.slice(1).reduce((s,r)=>s+polygonArea(r),0);
    const key=lifts[kind];expected.set(key,(expected.get(key)||0)+total);
  }
  for(const [lift,total] of expected)assert.ok(Math.abs(fillAreas.get(lift)-total)<.001);
  assert.equal(trailCounts[7],data.trails[0].paths.length);
  assert.equal(trailCounts[8],data.trails[1].paths.length);
});

test('Central and Western promenade finders keep confirmed characters in both scripts',()=>{
  const {phrase}=require('../dist/language.js');
  const labels=[
    ['Central and Western District Promenade','中西區海濱長廊','中西区海滨长廊',
      '地圖上的小徑穿過中西區海濱長廊一段段分開的海濱公園。','地图上的小路穿过中西区海滨长廊一段段分开的海滨公园。'],
    ['Sai Ying Pun Harbourfront Park','西營盤海濱公園','西营盘海滨公园',
      '沿地圖上的小徑走過西營盤海濱公園。','沿地图上的小路走过西营盘海滨公园。'],
    ['Western Wholesale Food Market Section','西區副食品批發市場段','西区副食品批发市场段',
      '地圖上的小徑穿過海濱長廊西區副食品批發市場段。','地图上的小路穿过海滨长廊西区副食品批发市场段。'],
    ['Sheung Wan Section','上環段','上环段',
      '地圖上的小徑穿過海濱長廊上環段，位於中環碼頭以西。','地图上的小路穿过海滨长廊上环段，位于中环码头以西。'],
    ['Central Section','中環段','中环段',
      '中環段面向海港，旁邊是龍和道。添馬公園就在內陸一側。','中环段面向海港，旁边是龙和道。添马公园就在内陆一侧。'],
    ['Hong Kong Observation Wheel','香港摩天輪','香港摩天轮',
      '這座高60米的摩天輪位於中環九號碼頭旁。在3D地形中，可看到42個車廂隨摩天輪在海濱上方緩緩轉動。','这座高60米的摩天轮位于中环九号码头旁。在3D地形中，可看到42个车厢随摩天轮在海滨上方缓缓转动。']
  ];
  for(const [en,hk,cn,detailHk,detailCn] of labels){
    const place=outdoors.places['outdoor-'+en.toLowerCase().replaceAll(' ','-')];
    assert.equal(place.name,en);
    assert.equal(phrase(en,'zh-HK'),hk);
    assert.equal(phrase(en,'zh-CN'),cn);
    assert.equal(phrase(place.detail,'zh-HK'),detailHk);
    assert.equal(phrase(place.detail,'zh-CN'),detailCn);
    assert.equal(/[区滨营盘轮环发马]/.test(hk+detailHk),false,en);
    assert.equal(/[區濱營盤輪環發馬]/.test(cn+detailCn),false,en);
  }
  const wheel=outdoors.places['outdoor-hong-kong-observation-wheel'];
  assert.ok(wheel.recreationSite&&wheel.lookHeight>20&&wheel.detailZoom>15);
  assert.ok(Math.hypot((wheel.x-50)*87+4403.5,(wheel.y-50)*58-16599)<1);
  assert.equal(outdoors.places['outdoor-central'].bearing,178);
  assert.equal(outdoors.places['outdoor-admiralty'].bearing,175);
  assert.equal(outdoors.places['outdoor-kennedy-town'].bearing,220);
  assert.equal(outdoors.places['outdoor-central'].name,'Central');
  assert.equal(outdoors.labels.filter(p=>p.name==='Central').length,1);
  assert.equal(outdoors.labels.filter(p=>p.name==='Admiralty').length,1);
  assert.equal(outdoors.labels.filter(p=>p.name==='Kennedy Town').length,1);
});

{
const {createHash}=require('node:crypto');
const root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
const outdoorsSource=read('dist/outdoors.js'),point='brides-pool-nature-trail';
const translations=require('../dist/zh.js'),territory=require('../dist/territory-detail.js');
const title=["Bride's Pool Nature Trail (Start and Finish)", "新娘潭自然教育徑（起點及終點）", "新娘潭自然教育径（起点及终点）"],note=["The Agriculture, Fisheries and Conservation Department identifies this as both the start and finish of the trail. The marker does not show the waterfall.", "漁農自然護理署把這裡標示為自然教育徑的起點和終點。圖上的標記並非瀑布的位置。", "渔农自然护理署将这里标为自然教育径的起点和终点。图中的标记并不是瀑布的位置。"];
const before=require('./helpers/pre-cuhk-water.cjs').beforeBridesPool;
test('Bride’s Pool: one attributed chart-only shared endpoint and two unchanged parks',()=>{
  const registration=outdoorsSource.match(/if\(region==='New Territories'\)\{\n.*\n.*\n\s*regional\.push\((\{id:'brides-pool-nature-trail'[\s\S]+?\})\);/g);
  assert.equal(registration?.length,1,'Exactly one New Territories Finder entry');
  const site=vm.runInNewContext('('+registration[0].split('regional.push(').at(-1).slice(0,-2)+')');
  const xy=[+(842406.0674-839111.8957254).toFixed(2),+(832867.418826-840400.3933000006).toFixed(2)];
  assert.deepEqual(JSON.parse(JSON.stringify(site)),{id:point,name:title[0],point:xy,zoom:24,detailZoom:24,chartOnly:true,detail:note[0]});
  const registered=outdoors.places[point];
  assert.equal(registered?.chartOnly,true);assert.equal(registered.x,50+xy[0]/87);assert.equal(registered.y,50+xy[1]/58);
  assert.equal(registered?.name,title[0]);assert.equal(registered?.detail,note[0]);
  assert.ok(!Object.hasOwn(registered,'groundMetres')&&!Object.hasOwn(registered,'orbitView')&&!Object.hasOwn(registered,'recreationSite'));
  for(const entry of [title,note])assert.deepEqual(translations.filter(t=>t[0]===entry[0]),[entry]);
  for(const [name,position,ground] of [['Plover Cove Country Park',[6998,-7134],150],['Plover Cove Country Park (Extension)',[9206,-11384],20]]) {
    const matches=territory.places.filter(x=>x.name===name);
    assert.equal(matches.length,1);assert.equal(matches[0].group,'New Territories');
    assert.deepEqual(matches[0].point,position);assert.equal(matches[0].groundMetres,ground);assert.equal(matches[0].chartOnly,undefined);
    assert.ok(Math.hypot(position[0]-xy[0],position[1]-xy[1])>3500);
  }
  assert.match(read('docs/recreation-sites.md'),/AFCD CSDI record 84, trail nat_5/);
  assert.ok(read('docs/recreation-sites.md').includes("https://www.hiking.gov.hk/trail/info/id/T2lic3MxTlFSUnVjZUQ2dGxOb25iQT09"));
  const css=read('dist/ui.css'),lines=css.split('\n').filter(x=>x.includes('data-north-place="'+point+'"'));
  assert.equal(lines.length,4);assert.ok(lines.every(x=>x.startsWith('[data-page="explorer"] .scene[data-north-place="'+point+'"][data-orbit="false"]')));
  assert.match(lines[0],/#place-marker:not\(\[hidden\]\) \{ display:block!important \}/);
  assert.match(lines[1],/:not\(\[data-place-labels="on"\]\) #place-marker span \{ display:none \}/);
  for(const f of ['dist/ui.css','dist/outdoors.js','dist/zh.js','dist/index.html','dist/explore.html']) {
    const text=read(f),prev={"dist/outdoors.js": "09f70b47e811052e94bbdf78d67a4741bdf96228c80968b09385f6b6b5592248", "dist/zh.js": "35660d6d94f702231bfcc048aadc0021a3b923a2f3dd0c278be9ef537c60bd1c", "dist/ui.css": "d7d3d46196c91370e1ad78fb705de838533b3c3436289ef73b8b6fda754b8c79", "dist/index.html": "8071c20b5daea43fc1b746f1c799853a508af0668fcd87349f958c7d451d36d8", "dist/explore.html": "719a8ed6c6a20d24da44e7f9f49e043044fe9a31d354c5928efd0e4d82005083"},stamp=x=>createHash('sha256').update(x).digest('hex');
    const key=f.endsWith('.html')?'host':f;
    const baseline=require('./helpers/pre-cuhk-guide.cjs')(key,f==='dist/explore.html'?require('./helpers/pre-survey.cjs')(text):text);
    assert.equal(stamp(before(key,baseline)),prev[f],f+' inverse must recover the exact Finder source');
    if(f.endsWith('.html'))for(const asset of ['ui.css','outdoors.js','zh.js'])
      assert.equal(text.split(asset+'?v='+stamp(read('dist/'+asset)).slice(0,12)).length,2);
  }
});
}
