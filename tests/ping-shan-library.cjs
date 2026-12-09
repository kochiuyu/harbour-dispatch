const assert=require('node:assert/strict');
const {test}=require('node:test');
const {readFileSync}=require('node:fs');
const {resolve}=require('node:path');
const {createHash}=require('node:crypto');
const site=require('../dist/ping-shan-library.js');
const district=require('../dist/yuen-long-buildings.json');
const station=JSON.parse(readFileSync(resolve(__dirname,'../dist/station-areas.js'),'utf8').split('const HarbourStationAreas=')[1].split(';\n')[0]);
const load=p=>readFileSync(resolve(__dirname,'..',p));
const hash=p=>createHash('sha256').update(load(p)).digest('hex');
const meter=.022;
function* blocks(encoded){
  const bytes=Buffer.from(encoded,'base64');
  let off=0;
  const word=()=>{const n=bytes.readInt16LE(off);off+=2;return n};
  while(off<bytes.length){
    const height=word()/10,style=word(),n=word(),p=word(),ix=word();
    const lengths=Array.from({length:n},word);
    const points=Array.from({length:p},()=>[word()*meter,.29,word()*meter]);
    const faces=Array.from({length:ix},word);
    yield {style,height,lengths,points,faces};
  }
}
test('Tin Shui Wai library finish is tied to the only exact high-block record, never its podium or sports wing',()=>{
  const tile=district.tiles[12], high=[...blocks(tile.skyline)][12];
  assert.equal(high.height,31.9);
  assert.equal(high.points.length,19);
  assert.equal(site.applies('yuen-long','skyline',tile),true);
  assert.equal(site.applies('yuen-long','detail',tile),false);
  assert.equal(site.applies('station-4-9','skyline',tile),false);
  assert.equal(site.applies('yuen-long','skyline',district.tiles[11]),false);
  const match=b=>site.matches(b.style,b.height,b.lengths,b.points);
  assert.equal(match(high),true);
  assert.equal(match({...high,height:31.8}),false);
  assert.equal(match({...high,style:1}),false);
  const changed=[...high.points];changed[8]=[changed[8][0]+meter,...changed[8].slice(1)];
  assert.equal(match({...high,points:changed}),false);
  const details=[...blocks(tile.detail)];
  assert.equal(details[7].height,5.6);
  assert.equal(details[0].height,22.3);
  assert.equal(match(details[7]),false);
  assert.equal(match(details[0]),false);
  const theatre=[...blocks(district.tiles[24].skyline)][5];
  assert.equal(theatre.height,29.7);
  assert.equal(match(theatre),false);
  assert.equal(site.applies('yuen-long','skyline',district.tiles[24]),false);
  const matches=district.tiles.flatMap(t=>['skyline','detail'].flatMap(k=>[...blocks(t[k])].filter(match)));
  assert.deepEqual(matches,[high]);
});
test('each decorated wall partitions the original plane including the unchanged lower band; no duplicate faces',()=>{
  const high=[...blocks(district.tiles[12].skyline)][12];
  const pigments=new Set();let screened=0;const yRoof=1.032;
  for(const [i,point] of high.points.entries()){
    const a=[point[0],.255+i*.001,point[2]];
    const end=high.points[(i+1)%high.points.length],b=[end[0],.285-i*.001,end[2]];
    const vx=b[0]-a[0],vz=b[2]-a[2],dd=vx*vx+vz*vz;
    const coords=([x,y,z])=>{
      const u=((x-a[0])*vx+(z-a[2])*vz)/dd;
      const low=a[1]+(b[1]-a[1])*u;
      assert.ok(Math.abs((x-a[0])*vz-(z-a[2])*vx)<1e-9,'panels stay in the existing wall plane');
      return [u,(y-low)/(yRoof-low)];
    };
    const cells=[];
    site.wall(a,b,yRoof,i,(ps,ink)=>{
      assert.equal(ps.length,4);
      const uv=ps.map(coords);
      assert.ok(uv.flat().every(v=>v>-1e-8&&v<1+1e-8));
      const [[l,bottom],,[r,top]]=uv;
      assert.ok(r>l&&top>bottom);
      cells.push([l,bottom,r,top]);
      if(ink){pigments.add(ink);assert.ok(bottom>=.30-1e-8);}
      else{
        assert.ok(Math.abs(bottom)<1e-8&&Math.abs(top-.30)<1e-8);
      }
    });
    assert.ok(Math.abs(cells.reduce((s,[l,b,r,t])=>s+(r-l)*(t-b),0)-1)<1e-8);
    for(const [j,[l,b,r,t]] of cells.entries()) for(const [e,n,w,s] of cells.slice(j+1))
      assert.ok(Math.min(r,w)-Math.max(l,e)<1e-8||Math.min(t,s)-Math.max(b,n)<1e-8);
    if(cells.length>2)screened++;
  }
  assert.equal(screened,7);
  assert.ok(pigments.size>=6);
});
test('station finder, unrelated 2D code, roof packet, terrain and ground colour are untouched',()=>{
  const found=station.landmarks.TIS[0];
  assert.deepEqual(found,{en:'PING SHAN TIN SHUI WAI LIBRARY',hk:'屏山天水圍圖書館',cn:'屏山天水围图书馆',point:[-20567,-1376],height:6});
  assert.equal(hash('dist/yuen-long-buildings.json'),'a403c3088495c4c35d2aa644c8592513afd201b5965b475fd13e9c369da9a752');
  assert.equal(hash('dist/terrain-data.json'),'5614bade31fa5f2b61baebf521fd5d6b1b1126ce68ba901a08fa29f1ec3e1e8c');
  assert.equal(hash('dist/ground-detail/3-3.webp'),'29916007f69bdeb7186a9b27ea0e3ce8bb0750e57a63bca49e7023c8e71c9427');
  for(const [file,digest] of Object.entries({"dist/station-areas.js": "bfd3c5d7061e229a453c789034e15e805a7400cbd62f3cefcebec5b002736818", "dist/mtr-guide.js": "81a1196a80634c775c78e0b63903db4fa19b7de147f1e749e51c32a31bf7565a"}))assert.equal(hash(file),digest);
  // Scope the prior release guard to all remaining bytes after undoing the exact unrelated chart and localization additions.
  const restore=(text,added,original)=>{
    assert.equal(text.split(added).length,2);
    return text.replace(added,original);
  };
  const digest=text=>createHash('sha256').update(text,'utf8').digest('hex');
  const preTang=require('./helpers/pre-tang-chung-ling.cjs');
  const noMedicalUi=restore(preTang.ui(require('./helpers/pre-tea-ware-closeup.cjs').restore('dist/ui.css',load('dist/ui.css'))),"/* Medical museum: keep the surveyed roof clear when the optional name is shown. */\n[data-page=\"explorer\"] .scene[data-north-place=\"hong-kong-museum-of-medical-sciences\"][data-orbit=\"false\"][data-place-labels=\"on\"] #place-marker i { display:none }\n[data-page=\"explorer\"] .scene[data-north-place=\"hong-kong-museum-of-medical-sciences\"][data-orbit=\"false\"][data-place-labels=\"on\"] #place-marker span { bottom:clamp(36px,6vw,84px) }\n",'');
  const noMeiUi=restore(noMedicalUi,`/* The selected pin would cover the link between the two wings of Mei Ho House. */
[data-page="explorer"] .scene[data-north-place="mei-ho-house"][data-orbit="false"] #place-marker { display:none }
`,'');
  const noLeiUi=restore(noMeiUi,`/* Keep the small notched exhibition-hall footprint visible with either label setting. */
[data-page="explorer"] .scene[data-north-place="lei-cheng-uk-han-tomb-museum-exhibition-hall"][data-orbit="false"] #place-marker { display:none }
`,'');
  const noJaoUi=restore(noLeiUi,`/* Leave the two stock exhibition-hall outlines unobscured in the Low Zone close-up. */
[data-page="explorer"] .scene[data-north-place="jao-tsung-i-academy-low-zone"][data-orbit="false"] #place-marker { display:none }
`,'');
  const noMuseumUi=restore(noJaoUi,`/* Keep both Central pier outlines clear; the selected museum name remains in the Finder. */
[data-page="explorer"] .scene[data-north-place="hong-kong-maritime-museum"][data-orbit="false"] #place-marker { display:none }
`,'');
  const noOilUi=restore(noMuseumUi,`/* Oil Street is closely packed; keep the full name in the Finder instead of covering any roof. */
[data-page="explorer"] .scene[data-north-place="oil-street-art-space"][data-orbit="false"] #place-marker { display:none }
`,'');
  const lawUkUi=restore(noOilUi,`/* Law Uk: keep both annotations opt-in; the historic house is smaller than a normal marker on phones. */
[data-page="explorer"] .scene[data-north-place="law-uk-folk-museum"][data-orbit="false"][data-place-labels="on"] #place-marker i { width:5px;height:5px;left:-2.5px;top:-2.5px;border:1px solid #ffdd78;box-shadow:0 0 0 1px #533c26 }
[data-page="explorer"] .scene[data-north-place="law-uk-folk-museum"][data-orbit="false"][data-place-labels="on"] #place-marker span { bottom:clamp(38px,6vw,90px) }
`,'');
  const ui=restore(restore(lawUkUi,"/* The surveyed row is narrow: keep the optional name above it instead of masking it with a pin. */\n[data-page=\"explorer\"] .scene[data-north-place=\"sheung-yiu-folk-museum\"][data-orbit=\"false\"] #place-marker i { display:none }\n[data-page=\"explorer\"] .scene[data-north-place=\"sheung-yiu-folk-museum\"][data-orbit=\"false\"] #place-marker span { bottom:clamp(50px,9vw,110px) }\n",''),`/* Keep the selected historic-building pin visible without enabling other labels. */
[data-page="explorer"] .scene[data-north-place="old-stanley-police-station"][data-orbit="false"]:not([data-place-labels="on"]) #place-marker:not([hidden]) { display:block!important }
[data-page="explorer"] .scene[data-north-place="old-stanley-police-station"][data-orbit="false"]:not([data-place-labels="on"]) #place-marker span { display:none }
[data-page="explorer"] .scene[data-north-place="old-stanley-police-station"][data-orbit="false"][data-place-labels="on"] #place-marker span { bottom:clamp(38px,6vw,90px) }
`,'');
  // The reconstructed sheet includes the phone status-row layout. Update this digest when that layout changes on purpose.
  assert.equal(digest(ui),'6db197d1ea8dc5fdfab37bc088869b88e1f94e586f92446da8686c77d79236b4');
  // Share links may change their URL handling, but not the close-up's camera or survey data.
  assert.equal(hash('dist/mtr-data.js'),'49b4c8f96106a0a60fe6f973ac4843a4c4c70ae1249201a888db34c61c0c9e76');
  assert.equal(hash('dist/ping-shan-library.js'),'6ab62cfc8f32803c01dccd46a27f16b22726bd117aed89bb587c86a9552bc083');
  const play=load('dist/play.js').toString();
  const zoomBlock=play.split('    const zoom=in3D?(selectedPlace.detailZoom||');
  assert.equal(zoomBlock.length,2);
  const heading=zoomBlock[1].split('    if(showStage){')[0];
  assert.equal(digest('    const zoom=in3D?(selectedPlace.detailZoom||'+heading),'86b3587a3865207e9125bc4f18851856c1ea0dd3833c1dea930264941943f8ec');
  let outdoors=require('./helpers/pre-sheung-yiu.cjs')(load('dist/outdoors.js'));
  outdoors=restore(outdoors,`      if(cityHall?.matched)HarbourCityHallLowBlock.draw(layer,chartElement);
      const stoneHouses=survey.name==='kowloon'&&typeof HarbourStoneHouses!=='undefined'
        ?HarbourStoneHouses.replace(survey.data.chart):null;
      if(stoneHouses?.matched)HarbourStoneHouses.draw(layer,chartElement);
      // Paint the main outline before the untouched adjoining podium path.
      if(zeroCarbon?.park)HarbourZeroCarbonPark.draw(podiums,chartElement);
      for(const [style,d] of stoneHouses?.chart??cityHall?.chart??zeroCarbon?.chart??theatre?.chart??temple?.chart??survey.data.chart){`,`      if(cityHall?.matched)HarbourCityHallLowBlock.draw(layer,chartElement);
      // Paint the main outline before the untouched adjoining podium path.
      if(zeroCarbon?.park)HarbourZeroCarbonPark.draw(podiums,chartElement);
      for(const [style,d] of cityHall?.chart??zeroCarbon?.chart??theatre?.chart??temple?.chart??survey.data.chart){`);
  outdoors=restore(outdoors,`      if(typeof HarbourZeroCarbonPark!=='undefined')regional.push(HarbourZeroCarbonPark.place);
      if(typeof HarbourStoneHouses!=='undefined')regional.push(HarbourStoneHouses.place);
    }`,`      if(typeof HarbourZeroCarbonPark!=='undefined')regional.push(HarbourZeroCarbonPark.place);
    }`);
  outdoors=restore(outdoors,`      const cityHall=survey.name==='cbd'&&typeof HarbourCityHallLowBlock!=='undefined'
        ?HarbourCityHallLowBlock.replace(zeroCarbon?.chart??survey.data.chart):null;
      if(cityHall?.matched)HarbourCityHallLowBlock.draw(layer,chartElement);
      // Paint the main outline before the untouched adjoining podium path.
      if(zeroCarbon?.park)HarbourZeroCarbonPark.draw(podiums,chartElement);
      for(const [style,d] of cityHall?.chart??zeroCarbon?.chart??theatre?.chart??temple?.chart??survey.data.chart){`,`      // Paint the main outline before the untouched adjoining podium path.
      if(zeroCarbon?.park)HarbourZeroCarbonPark.draw(podiums,chartElement);
      for(const [style,d] of zeroCarbon?.chart??theatre?.chart??temple?.chart??survey.data.chart){`);
  outdoors=restore(outdoors,`    if(region==='Hong Kong Island'){
      regional.push(...islandTowns.map(p=>({zoom:6,...p})));
      if(typeof HarbourCityHallLowBlock!=='undefined')regional.push(HarbourCityHallLowBlock.place);
    }`,`    if(region==='Hong Kong Island')regional.push(...islandTowns.map(p=>({zoom:6,...p})));`);
  outdoors=restore(outdoors,`      if(typeof HarbourYuenLongTheatre!=='undefined')regional.push(HarbourYuenLongTheatre.place);
      if(typeof HarbourOldTaiPoRailwayStation!=='undefined')regional.push(HarbourOldTaiPoRailwayStation.place);`,`      if(typeof HarbourYuenLongTheatre!=='undefined')regional.push(HarbourYuenLongTheatre.place);`);
  outdoors=restore(outdoors,`    const stationChart=typeof HarbourOldTaiPoRailwayStation!=='undefined'
      ?HarbourOldTaiPoRailwayStation.replaceChart(HarbourOutdoorData.buildings):null;
    for(const [style,d] of stationChart?.paths??HarbourOutdoorData.buildings){`,`    for(const [style,d] of HarbourOutdoorData.buildings){`);
  outdoors=restore(outdoors,`path.setAttribute('d',typeof HarbourGreenHub==='undefined'?d:HarbourGreenHub.withoutLegacyChart(style,d));svg.appendChild(path);
    }
    if(stationChart?.matched)HarbourOldTaiPoRailwayStation.drawChart(svg,document);
  }`,`path.setAttribute('d',typeof HarbourGreenHub==='undefined'?d:HarbourGreenHub.withoutLegacyChart(style,d));svg.appendChild(path);
    }
  }`);
  outdoors=restore(outdoors,`      const zeroCarbon=survey.name==='cbd'&&typeof HarbourZeroCarbonPark!=='undefined'
        ?HarbourZeroCarbonPark.replace(survey.data.chart):null;
      // Paint the main outline before the untouched adjoining podium path.
      if(zeroCarbon?.park)HarbourZeroCarbonPark.draw(podiums,chartElement);
      for(const [style,d] of zeroCarbon?.chart??theatre?.chart??temple?.chart??survey.data.chart){`,`      for(const [style,d] of theatre?.chart??temple?.chart??survey.data.chart){`);
  outdoors=restore(outdoors,`    if(region==='Kowloon'){
      regional.push(...kowloonTowns.map(p=>({zoom:6,detailZoom:3.5,...p})));
      if(typeof HarbourZeroCarbonPark!=='undefined')regional.push(HarbourZeroCarbonPark.place);
    }`,`    if(region==='Kowloon')regional.push(...kowloonTowns.map(p=>({zoom:6,detailZoom:3.5,...p})));`);
  assert.equal(digest(outdoors),'ba27d347057c2938638eae9bc4c4308abc0f703f19cb7e353b4f60e5f2d41cb6');
  const noMedicalZh=restore(preTang.zh(require('./helpers/pre-kiu-tsui-tide-note.cjs').zh(require('./helpers/pre-tea-ware-closeup.cjs').restore('dist/zh.js',load('dist/zh.js')))),"  [\"Hong Kong Museum of Medical Sciences\",\"香港醫學博物館\",\"香港医学博物馆\"],\n  [\"The main building of the Old Pathological Institute at 2 Caine Lane now houses the museum. This 2D view centres on its surveyed outline, not the neighbouring buildings.\",\"上環堅巷二號的舊病理學院主樓，現為香港醫學博物館。這個 2D 近景以主樓的實測輪廓為中心，不包括旁邊的建築。\",\"上环坚巷二号的旧病理学院主楼，现为香港医学博物馆。这个 2D 近景以主楼的实测轮廓为中心，不包括旁边的建筑。\"],\n",'');
  const noMeiZh=restore(noMedicalZh,`  ["Mei Ho House","美荷樓","美荷楼"],
  ["Two parallel wings meet at a central link, giving Mei Ho House its H-shaped outline.","圖中央的美荷樓呈 H 字形：兩排平行的樓翼在中段相連。","图中央的美荷楼呈 H 形：两排平行的楼翼在中部相连。"],
`,'');
  const noLeiZh=restore(noMeiZh,`  ["Lei Cheng Uk Han Tomb Museum (Exhibition Hall)","李鄭屋漢墓博物館（展覽廳）","李郑屋汉墓博物馆（展览厅）"],
  ["The notched outline at the centre is the museum’s modern exhibition hall. The ancient tomb and its protective canopy are separate from this building.","近景中央有凹位的建築是博物館的現代展覽廳。古墓及其保護上蓋不在這幢建築的範圍內。","近景中央带有凹口的建筑是博物馆的现代展览厅。古墓及其保护顶棚不在这栋建筑的范围内。"],
`,'');
  const noJaoZh=restore(noLeiZh,`  ["Jao Tsung-I Academy (Low Zone)","饒宗頤文化館（下區）","饶宗颐文化馆（下区）"],
  ["The longer building on the Castle Peak Road side is The Gallery (Block P). Across the courtyard is the shorter Heritage Hall (Block Q).","靠青山道一側、較長的建築是藝術館（P 座），隔着庭院、較短的一幢是保育館（Q 座）。","靠近青山道、较长的建筑是艺术馆（P 座），庭院另一侧较短的是保育馆（Q 座）。"],
`,'');
  const noMuseumZh=restore(noJaoZh,`  ["Hong Kong Maritime Museum","香港海事博物館","香港海事博物馆"],
  ["The museum is at Central Pier No. 8, next to the Star Ferry pier (No. 7). This 2D view uses the existing mapped outline of Pier No. 8.","博物館位於中環八號碼頭，毗鄰天星小輪的七號碼頭。這個 2D 近景沿用八號碼頭的原有地圖輪廓。","博物馆位于中环八号码头，毗邻天星小轮的七号码头。这个 2D 近景沿用八号码头的原有地图轮廓。"],
`,'');
  const noOilZh=restore(noMuseumZh,`  ["Oi! Oil Street Art Space (Former Clubhouse)","油街實現：舊會所","油街实现：旧会所"],
  ["This 2D view centres on the red-brick former yacht clubhouse at Oi! Oil Street Art Space. The neighbouring annexes and newer buildings are not part of the clubhouse.","這個 2D 近景以油街實現的紅磚建築為中心。這幢建築原是遊艇會會所，不包括旁邊的附樓和較新的建築。","这个 2D 近景以油街实现的红砖建筑为中心。这栋建筑原是游艇会会所，不包括旁边的附楼和较新的建筑。"],
`,'');
  const lawUkZh=restore(noOilZh,`  ["Law Uk Folk Museum","羅屋民俗館","罗屋民俗馆"],
  ["The building at the centre is Law Uk, a Hakka house in Chai Wan. Its indented outline is shown on the 2D map; the separate building to the south is not part of the historic house.","圖中央是柴灣的客家古屋羅屋。2D 地圖上可見屋身輪廓的凹位；南面另一幢建築不屬於古屋。","图中央是柴湾的客家古屋罗屋。2D 地图上可以看到屋身轮廓的凹口；南面另一栋建筑不属于古屋。"],
`,'');
  let zh=restore(restore(lawUkZh,"  [\"Sheung Yiu Folk Museum\",\"上窰民俗文物館\",\"上窑民俗文物馆\"],\n  [\"The 2D outline traces the connected row of former Hakka village houses, not the whole museum site or the nearby lime kiln. Outline © Hong Kong SAR Government, Lands Department, via the Common Spatial Data Infrastructure (CSDI) Portal.\",\"2D 地圖勾勒出上窰村一列相連客家村屋的外形，並非整個文物館的範圍，也不包括附近的灰窰。輪廓資料 © 香港特別行政區政府地政總署，經空間數據共享平台提供。\",\"2D 地图勾勒出上窑村一排相连客家村屋的外形，并非整个文物馆的范围，也不包括附近的灰窑。轮廓数据 © 香港特别行政区政府地政总署，经空间数据共享平台提供。\"],\n  [\"CSDI terms of use\",\"空間數據共享平台使用條款\",\"空间数据共享平台使用条款\"],\n",''),`const HarbourMessages = [
  ["Old Stanley Police Station","舊赤柱警署","旧赤柱警署"],
  ["Built in 1859, the former police station is a declared monument. This 2D close-up uses the existing mapped building outline and shows the gap inside it.","舊赤柱警署建於 1859 年，是香港法定古蹟。這個 2D 近景保留原有的建築輪廓和中央留白。","旧赤柱警署建于 1859 年，是香港法定古迹。这个 2D 近景保留原有的建筑轮廓和中央留白。"],
`,`const HarbourMessages = [
`);
  zh=restore(zh,`const HarbourMessages = [
  ["Stone Houses Family Garden","石屋家園","石屋家园"],
  ["The 2D map highlights one surveyed outline for the row of five historic stone houses. It does not show the whole garden or later additions. The 3D view is unchanged. Outline © Hong Kong SAR Government, Lands Department, via the CSDI Portal.","2D 地圖以一個實測輪廓標出相連的五間舊石屋，不包括整個園區或後期增建部分。3D 畫面維持原樣。輪廓資料 © 香港特區政府地政總署，由空間數據共享平台提供。","2D 地图以一个实测轮廓标出相连的五间旧石屋，不包括整个园区或后来增建的部分。3D 画面保持原样。轮廓数据 © 香港特区政府地政总署，由空间数据共享平台提供。"],
`,`const HarbourMessages = [
`);
  zh=restore(zh,`const HarbourMessages = [
  ["Hong Kong City Hall (Low Block)","香港大會堂（低座）","香港大会堂（低座）"],
  ["The 2D map highlights the surveyed outline of the main Low Block at Edinburgh Place. It does not include the adjoining passage, High Block or Memorial Garden. The 3D view is unchanged. Outline © Hong Kong SAR Government, Lands Department, via the CSDI Portal.","2D 地圖標出愛丁堡廣場大會堂低座主樓的實測輪廓，不包括相連的通道、高座或紀念花園。3D 畫面維持原樣。輪廓資料 © 香港特區政府地政總署，由空間數據共享平台提供。","2D 地图标出爱丁堡广场大会堂低座主楼的实测轮廓，不包括相连的通道、高座或纪念花园。3D 画面保持原样。轮廓数据 © 香港特区政府地政总署，由空间数据共享平台提供。"],
`,`const HarbourMessages = [
`);
  zh=restore(zh,`const HarbourMessages = [
  ["Old Tai Po Market Railway Station","舊大埔墟火車站","旧大埔墟火车站"],
  ["The 1913 building housed the former Tai Po Market railway station and is now part of the Hong Kong Railway Museum. The 2D outline is surveyed; the 3D tiled roofs and exterior details are illustrative. Outline and height © Hong Kong SAR Government, Lands Department, via the CSDI Portal.","這座建於 1913 年的舊火車站，現為香港鐵路博物館的一部分。2D 採用實測輪廓；3D 的瓦頂及外觀細節為示意。輪廓及高度資料 © 香港特區政府地政總署，由空間數據共享平台提供。","这座建于 1913 年的旧火车站，现为香港铁路博物馆的一部分。2D 采用实测轮廓；3D 的瓦顶及外观细节为示意。轮廓及高度数据 © 香港特区政府地政总署，由空间数据共享平台提供。"],
`,`const HarbourMessages = [
`);
  zh=restore(zh,`const HarbourMessages = [
  ["CIC Zero Carbon Park","建造業零碳天地","建造业零碳天地"],
  ["The 2D map highlights the surveyed outline of the main building in Kowloon Bay, not the whole park. The 3D view is unchanged. Outline © Hong Kong SAR Government, Lands Department, via the CSDI Portal.","2D 地圖標出九龍灣建造業零碳天地的主樓實測輪廓，並非整個園區。3D 畫面維持原樣。輪廓資料 © 香港特區政府地政總署，由空間數據共享平台提供。","2D 地图标出九龙湾建造业零碳天地的主楼实测轮廓，并非整个园区。3D 画面保持原样。轮廓数据 © 香港特区政府地政总署，由空间数据共享平台提供。"],
`,`const HarbourMessages = [
`);
  assert.equal(digest(zh),'20bdc8e4ee53601708916e1fc8bcd180d14bdb5804a6739114f1d73472e734a7');
  assert.match(load('dist/explore.html').toString(),/ping-shan-library\.js\?v=[0-9a-f]{12}/);
  assert.match(load('build_offline.py').toString(),/ping-shan-library\.js/);
});
