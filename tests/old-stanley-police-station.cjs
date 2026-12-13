'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {readFileSync}=require('node:fs');
const {resolve}=require('node:path');
const base=resolve(__dirname,'..');
const file=f=>readFileSync(resolve(base,f));
const digest=d=>createHash('sha256').update(d).digest('hex');
const rec=require('../dist/recreation-sites.js'),blake=require('../dist/blake-pier.js');
const id='old-stanley-police-station';
const position=rec.heritageSites.findIndex(p=>p.id===id),pin=rec.heritageSites[position];

test('Old Stanley Police Station is a distinct chart-only Civic landmarks bookmark',()=>{
  assert.equal(rec.heritageSites.filter(p=>p.id===id).length,1);
  assert.equal(rec.heritageSites[position-1],blake.site);
  assert.equal(rec.heritageSites[position+1].id,'hong-kong-film-archive');
  assert.deepEqual([pin.name,pin.zoom,pin.detailZoom,pin.bearing,pin.tilt,pin.chartOnly],
    ['Old Stanley Police Station',40,4.6,175,48,true]);
  assert.match(pin.detail,/1859.+declared monument.+2D close-up/);
  assert.equal(Object.hasOwn(rec.data,id),false);
  const rows=require('../dist/zh.js'),names=rows.filter(([en])=>en===pin.name),description=rows.filter(([en])=>en===pin.detail);
  assert.deepEqual(names,[['Old Stanley Police Station','舊赤柱警署','旧赤柱警署']]);
  assert.equal(description.length,1);
  assert.match(description[0][1],/法定古蹟.+建築輪廓.+中央留白/);
  assert.match(description[0][2],/法定古迹.+建筑轮廓.+中央留白/);
  const style=file('dist/ui.css').toString();
  const direct='[data-page="explorer"] .scene[data-north-place="old-stanley-police-station"][data-orbit="false"]';
  assert.ok(style.includes(direct+':not([data-place-labels="on"]) #place-marker:not([hidden]) { display:block!important }'));
  assert.ok(style.includes(direct+':not([data-place-labels="on"]) #place-marker span { display:none }'));
  assert.ok(style.includes(direct+'[data-place-labels="on"] #place-marker span { bottom:clamp(38px,6vw,90px) }'));
});

test('the stock exterior and inner outline remain exact and the pin stays off every edge',()=>{
  const packet=require('../dist/stanley-buildings.json');
  const shape='M901,24019l-20,-16 -11,12 10,8 2,-2 10,9zM876,24012l4,-5 8,6 -5,6z';
  assert.equal(packet.chart.filter(([kind,d])=>kind==='shatin-low'&&d.includes(shape)).length,1);
  // Object 262132 has an inner ring. The original drawing, not a new trace, is the reference.
  const polygon=[[901,24019],[881,24003],[870,24015],[880,24023],[882,24021],[892,24030]];
  const opening=[[876,24012],[880,24007],[888,24013],[883,24019]];
  function inside([x,y],ring){
    return ring.reduce((result,[a,b],i)=>{
      const [c,d]=ring[(i+1)%ring.length],straddles=(b>y)!==(d>y);
      return straddles&&x<(c-a)*(y-b)/(d-b)+a?!result:result;
    },false);
  }
  function clearance([x,y],ring){
    return Math.min(...ring.map(([a,b],i)=>{
      const [c,d]=ring[(i+1)%ring.length],dx=c-a,dy=d-b;
      const t=Math.max(0,Math.min(1,((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy)));
      return Math.hypot(x-a-t*dx,y-b-t*dy);
    }));
  }
  assert.ok(inside(pin.point,polygon)&&!inside(pin.point,opening));
  assert.ok(Math.min(clearance(pin.point,polygon),clearance(pin.point,opening))>6.7);
  for(const [source,expected] of Object.entries({
    'dist/stanley-buildings.json':'54653dd73236dd0b2dbf80d35b6f3a5f44fc299ffa3a8b20d88bfcf902e410bb',
    'dist/harbour-orbit.js':'fb56d3a6da5df8b8edda5cabbf75adb6209677011ffd9520ea6f0ce56578748d',
    'dist/outdoor-data.js':'87d6c3822bef54c1641ae9bb2635014cfe384ec1e3c4bd930ad7912630c9aa31',
    'dist/terrain-data.json':'5614bade31fa5f2b61baebf521fd5d6b1b1126ce68ba901a08fa29f1ec3e1e8c',
    'dist/outdoors.js':'4505da13c57a2a57f682dd97b0b8199212e52cd270987f84db600cd18b1acdb3',
    // Keep the approved phone-teaching release's exact dispatch script.
    'dist/play.js':'5feacb8cbc948f2271baa1847f9f4c3d534b9719c0a9c6aa25a5c67e5b7962e6',
    'dist/blake-pier.js':'5720b91fc8d168cb1b17d0b49cb49bd8c07400f9ddb910ba64a2220a49a46019',
  }))assert.equal(digest(source==='dist/outdoors.js'?require('./helpers/pre-sheung-yiu.cjs')(file(source)):
    source==='dist/play.js'?require('./helpers/pre-shek-o-frame.cjs').runtime(file(source)):
    source==='dist/outdoor-data.js'?require('./helpers/pre-cuhk-water.cjs')(source,file(source)):
    source==='dist/harbour-orbit.js'?require('./helpers/pre-moonlit.cjs').restore(source,file(source)):file(source)),expected,source);
  // Ignore exactly the separately tested Law Uk bookmark when reconstructing the previous release.
  const lawUk=`    // Law Uk: existing Chai Wan station survey; heritage plan identifies the historic house, not the whole site.
    // https://www.amo.gov.hk/filemanager/amo/common/form/plan/plan_38.pdf | LandsD Building OID 75346.
    {id:'law-uk-folk-museum',name:'Law Uk Folk Museum',point:[3190.46,18926.92],
      zoom:40,detailZoom:4.6,bearing:175,tilt:48,chartOnly:true,
      detail:'The building at the centre is Law Uk, a Hakka house in Chai Wan. Its indented outline is shown on the 2D map; the separate building to the south is not part of the historic house.'},
`;
  const withMedical=require('./helpers/pre-tea-ware-closeup.cjs').restore('dist/recreation-sites.js',file('dist/recreation-sites.js'));
  const medical="    // Main block only: LandsD Building 181560, original CBD survey. No new map geometry.\n    // https://www.amo.gov.hk/en/heritage-trails/cw-trails/sheungwan/section-b/b20/index.html | https://www.hkmms.org.hk/en/visit-us/hours-location/\n    {id:'hong-kong-museum-of-medical-sciences',name:'Hong Kong Museum of Medical Sciences',point:[-5756.10,16802.68],\n      zoom:40,detailZoom:5,bearing:15,tilt:47,chartOnly:true,\n      detail:'The main building of the Old Pathological Institute at 2 Caine Lane now houses the museum. This 2D view centres on its surveyed outline, not the neighbouring buildings.'},\n";
  assert.equal(withMedical.split(medical).length,2);
  const withMei=withMedical.replace(medical,'');
  const mei=`    // Original Block 41 only (LandsD Building OID 61207); the adjoining building is separate.
    // https://www.heritage.gov.hk/en/about-us/revitalisation-scheme/mei-ho-house/index.html
    {id:'mei-ho-house',name:'Mei Ho House',point:[-4202.6859845456975,11205.770183852917],
      zoom:40,detailZoom:5,bearing:15,tilt:47,chartOnly:true,
      detail:'Two parallel wings meet at a central link, giving Mei Ho House its H-shaped outline.'},
`;
  assert.equal(withMei.split(mei).length,2);
  const withLei=withMei.replace(mei,'');
  const lei=`    // Modern exhibition hall only, not the tomb or its protective canopy. LandsD Building OID 252259.
    // https://hk.history.museum/en/web/mh/about-us/lei-cheng-uk-han-tomb-museum.html
    {id:'lei-cheng-uk-han-tomb-museum-exhibition-hall',name:'Lei Cheng Uk Han Tomb Museum (Exhibition Hall)',point:[-4579.5,10775.5],
      zoom:40,detailZoom:5,bearing:15,tilt:47,chartOnly:true,
      detail:'The notched outline at the centre is the museum’s modern exhibition hall. The ancient tomb and its protective canopy are separate from this building.'},
`;
  assert.equal(withLei.split(lei).length,2);
  const withJao=withLei.replace(lei,'');
  const jao=`    // Existing Mei Foo station chart, two Low Zone exhibition halls only (P and Q).
    // Operator map: https://www.jtia.hk/_files/ugd/8fc01b_db9600aedd9b4e2f882c78b8bdba4fa6.pdf#page=1
    // Government GeoAddresses: The Gallery 3267122093T20050430; Heritage Hall 3268422098T20050430.
    {id:'jao-tsung-i-academy-low-zone',name:'Jao Tsung-I Academy (Low Zone)',point:[-6436,10770],
      zoom:40,detailZoom:5,bearing:15,tilt:47,chartOnly:true,
      detail:'The longer building on the Castle Peak Road side is The Gallery (Block P). Across the courtyard is the shorter Heritage Hall (Block Q).'},
`;
  assert.equal(withJao.split(jao).length,2);
  const withMuseum=withJao.replace(jao,'');
  const museum=`    // Existing LandsD CBD survey, OID 212890: Central Pier No. 8, not a plan of the museum interior.
    // Museum location: https://www.hkmaritimemuseum.org/plan-your-visit
    {id:'hong-kong-maritime-museum',name:'Hong Kong Maritime Museum',point:[-4369,16441],
      zoom:24,detailZoom:7,bearing:12,tilt:50,chartOnly:true,
      detail:'The museum is at Central Pier No. 8, next to the Star Ferry pier (No. 7). This 2D view uses the existing mapped outline of Pier No. 8.'},
`;
  assert.equal(withMuseum.split(museum).length,2);
  const withOil=withMuseum.replace(museum,'');
  const oil=`    // Existing LandsD island survey, OID 257064; the former clubhouse is not the whole arts venue.
    // Heritage assessment figure 3: https://www.amo.gov.hk/filemanager/amo/common/form/AAB_20_2011-12_v2.pdf#page=13
    {id:'oil-street-art-space',name:'Oi! Oil Street Art Space (Former Clubhouse)',point:[-1177.74,16208.57],
      zoom:40,detailZoom:4.6,bearing:175,tilt:48,chartOnly:true,
      detail:'This 2D view centres on the red-brick former yacht clubhouse at Oi! Oil Street Art Space. The neighbouring annexes and newer buildings are not part of the clubhouse.'},
`;
  assert.equal(withOil.split(oil).length,2);
  const source=withOil.replace(oil,'');
  assert.equal(source.split(lawUk).length,2);
  const recreation=source.replace(lawUk,'');
  const original=recreation.replace(/    blake\.site,\n    \/\/ Chart bookmark only; retain both stock Stanley packet rings \(LandsD 262132\)\.\n    \/\/ Building history:[^\n]*\n    \{id:'old-stanley-police-station'[^\n]*\n      zoom:40,[^\n]*\n      detail:'[^\n]+'\},\n    filmArchive\.site,/,'    blake.site,filmArchive.site,');
  assert.notEqual(recreation,original);
  assert.equal(digest(original),'1fafa686a090cc077018360fb837829e8c1eec6ccb698b232c2daf1b18a7a33b');
});

test('Former Kowloon British School uses the existing 2D CBD outline and one trilingual bookmark',()=>{
  // AMO KM 4 identifies the building on the east side of Nathan Road, south of St Andrew’s.
  // https://www.amo.gov.hk/filemanager/amo/common/form/plan/plan_45.pdf
  // LandsD Building 261017 (3578118068T20050430). The official named point
  // E835786 N818069 and the pin are inside its long wing, clear of the recess.
  const key='former-kowloon-british-school', name='Former Kowloon British School';
  const matches=rec.heritageSites.filter(p=>p.id===key||p.name===name);
  assert.equal(matches.length,1);
  const [site]=matches;
  assert.deepEqual([site.id,site.name,site.chartOnly,site.point],[key,name,true,[-3329,14798]]);
  assert.equal(Object.hasOwn(rec.data,key),false);
  const rows=require('../dist/zh.js');
  assert.deepEqual(rows.filter(r=>r[0]===name),[[name,'前九龍英童學校','前九龙英童学校']]);
  const details=rows.filter(r=>r[0]===site.detail);
  assert.equal(details.length,1);
  for(const text of details[0])assert.match(text,/136.+1991/);
  const packet=file('dist/cbd-buildings.json');
  assert.equal(digest(packet),'f16843eb4e80add82af599d7b9440ae1d55d7093bef20a2655c436c8a50c2a7f');
  const path='M-3315,14776l-7,0 0,2 -15,2 1,3 -3,1 0,8 3,26 14,-1 -2,-26 6,0 1,4 3,0z';
  assert.equal(JSON.parse(packet).chart.filter(([kind,d])=>kind==='shatin-low'&&d.includes(path)).length,1);
  const ring=[];
  for(const m of path.matchAll(/(-?\d+),(-?\d+)/g)){
    const [x,y]=ring.at(-1)||[0,0];
    ring.push([x+Number(m[1]),y+Number(m[2])]);
  }
  for(const [x,y] of [site.point,[835786-839111.8957254,832867.418826-818069]]){
    let inside=false;
    ring.forEach(([a,b],i)=>{
      const [c,d]=ring[(i+1)%ring.length];
      if((b>y)!==(d>y)&&x<a+(c-a)*(y-b)/(d-b))inside=!inside;
    });
    assert.ok(inside);
  }
});

test('Hong Kong Observatory (1883 Building) uses the existing 2D CBD outline and one trilingual bookmark',()=>{
  // AMO KM 1, south of the annex and west of the Centenary Building.
  // https://www.amo.gov.hk/filemanager/amo/common/form/plan/plan_24.pdf
  // LandsD 118248 (3598818136T20050430), named point E835988 N818136.
  const key='hong-kong-observatory-1883-building', name='Hong Kong Observatory (1883 Building)';
  const matches=rec.heritageSites.filter(p=>p.id===key||p.name===name);
  assert.equal(matches.length,1);
  const [site]=matches;
  assert.deepEqual([site.id,site.name,site.chartOnly,site.point],[key,name,true,[-3124,14731]]);
  assert.equal(Object.hasOwn(rec.data,key),false);
  const rows=require('../dist/zh.js');
  assert.deepEqual(rows.filter(r=>r[0]===name),[[name,'香港天文台一八八三大樓','香港天文台一八八三大楼']]);
  const details=rows.filter(r=>r[0]===site.detail);
  assert.equal(details.length,1);
  for(const text of details[0])assert.match(text,/134A.+1984/);
  const packet=file('dist/cbd-buildings.json');
  assert.equal(digest(packet),'f16843eb4e80add82af599d7b9440ae1d55d7093bef20a2655c436c8a50c2a7f');
  const path='M-3109,14725l-22,0 0,3 -6,-2 0,2 -7,0 0,7 4,0 1,4 30,0z';
  assert.equal(JSON.parse(packet).chart.filter(([kind,d])=>kind==='shatin-low'&&d.includes(path)).length,1);
  const ring=[];
  for(const m of path.matchAll(/(-?\d+),(-?\d+)/g)){
    const [x,y]=ring.at(-1)||[0,0];
    ring.push([x+Number(m[1]),y+Number(m[2])]);
  }
  for(const [x,y] of [site.point,[835988-839111.8957254,832867.418826-818136]]){
    let inside=false;
    ring.forEach(([a,b],i)=>{
      const [c,d]=ring[(i+1)%ring.length];
      if((b>y)!==(d>y)&&x<a+(c-a)*(y-b)/(d-b))inside=!inside;
    });
    assert.ok(inside);
  }
});

test('Kowloon Union Church uses the existing 2D CBD outline and one trilingual bookmark',()=>{
  // AMO KM9818, church on Jordan Road, southwest of the adjoining block.
  // https://www.amo.gov.hk/filemanager/amo/common/form/plan/plan_116.pdf
  // LandsD 223210 (3583018513T20050430), named point E835831 N818510.
  const key='kowloon-union-church', name='Kowloon Union Church';
  const matches=rec.heritageSites.filter(p=>p.id===key||p.name===name);
  assert.equal(matches.length,1);
  const [site]=matches;
  assert.deepEqual([site.id,site.name,site.chartOnly,site.point],[key,name,true,[-3281,14356]]);
  assert.equal(Object.hasOwn(rec.data,key),false);
  const rows=require('../dist/zh.js');
  assert.deepEqual(rows.filter(r=>r[0]===name),[[name,'九龍佑寧堂','九龙佑宁堂']]);
  const details=rows.filter(r=>r[0]===site.detail);
  assert.equal(details.length,1);
  for(const text of details[0])assert.match(text,/1931.+2017/);
  const packet=file('dist/cbd-buildings.json');
  assert.equal(digest(packet),'f16843eb4e80add82af599d7b9440ae1d55d7093bef20a2655c436c8a50c2a7f');
  const path='M-3275,14344l-3,2 -2,-3 -3,2 2,3 -6,4 -2,-3 -6,5 3,4 -2,1 5,6 -3,3 2,4 2,-3 21,-15z';
  assert.equal(JSON.parse(packet).chart.filter(([kind,d])=>kind==='shatin-low'&&d.includes(path)).length,1);
  const ring=[];
  for(const m of path.matchAll(/(-?\d+),(-?\d+)/g)){
    const [x,y]=ring.at(-1)||[0,0];
    ring.push([x+Number(m[1]),y+Number(m[2])]);
  }
  for(const [x,y] of [site.point,[835831-839111.8957254,832867.418826-818510]]){
    let inside=false;
    ring.forEach(([a,b],i)=>{
      const [c,d]=ring[(i+1)%ring.length];
      if((b>y)!==(d>y)&&x<a+(c-a)*(y-b)/(d-b))inside=!inside;
    });
    assert.ok(inside);
  }
});

test('Hoi Ha Visitor Centre uses one measured 2D outline and one trilingual bookmark',()=>{
  // AFCD locator and LandsD CSDI 307416, EPSG:2326. ArchSD exhibition 8386 site plan at 00:28.
  const key='hoi-ha-visitor-centre', name='Hoi Ha Visitor Centre';
  const matches=rec.heritageSites.filter(p=>p.id===key||p.name===name);
  assert.equal(matches.length,1);
  const [site]=matches;
  assert.deepEqual([site.id,site.name,site.chartOnly,site.point],[key,name,true,[12484.10427,-2577.58117]]);
  assert.equal(Object.hasOwn(rec.data,key),false);
  const rows=require('../dist/zh.js');
  assert.deepEqual(rows.filter(r=>r[0]===name),[[name,'海下遊客中心','海下游客中心']]);
  const details=rows.filter(r=>r[0]===site.detail);
  assert.equal(details.length,1);
  for(const text of details[0])assert.match(text,/333.+CSDI/);
  const survey=[[851599.23846, 835458.45226], [851604.09225, 835455.65868], [851608.89264, 835452.89584], [851601.3123, 835439.00519], [851591.41835, 835444.5061], [851596.45847, 835453.49451]];
  const ring=survey.map(([e,n])=>[+(e-839111.8957254).toFixed(5),+(832867.418826-n).toFixed(5)]);
  assert.equal(site.chartOutline,'M'+ring.join('L')+'Z');
  const area=ring.reduce((sum,[x,y],i)=>{
    const [u,v]=ring[(i+1)%ring.length];
    return sum+(x*v-y*u)/2;
  },0);
  assert.ok(Math.abs(area-178.611363)<1e-6);
  for(const [x,y] of [site.point,[851596-839111.8957254,832867.418826-835445]]){
    let inside=false;
    ring.forEach(([a,b],i)=>{
      const [c,d]=ring[(i+1)%ring.length];
      if((b>y)!==(d>y)&&x<a+(c-a)*(y-b)/(d-b))inside=!inside;
    });
    assert.ok(inside);
  }
});
