'use strict';
// Remove only the Tung Chung hillside photograph so earlier snapshots match.
const assert = require('node:assert/strict');
const credit = '<p>Hills behind Tung Chung use the Lands Department Imagery Map on the rising ground south of the town. The service does not identify the capture date for these tiles. Imagery © The Government of the Hong Kong SAR, Lands Department.</p>';
const translation = '  ["Hills behind Tung Chung use the Lands Department Imagery Map on the rising ground south of the town. The service does not identify the capture date for these tiles. Imagery © The Government of the Hong Kong SAR, Lands Department.","東涌背後的山坡使用地政總署影像地圖，範圍是市鎮以南升起的地面。該服務沒有標明這些圖磚的拍攝日期。影像 © 香港特別行政區政府地政總署。","东涌背后的山坡使用地政总署影像地图，范围是市镇以南升起的地面。该服务没有标明这些图砖的拍摄日期。影像 © 香港特别行政区政府地政总署。"],\n';
const shaderNow = `          color=groundSurface(color,wet>2.12?.62:.86);
          float measuredCover=0.;
          if(regionalPhotoFrame.z>0.){
            vec2 uv=(loc.xz-regionalPhotoFrame.xy)/regionalPhotoFrame.zw;
            vec2 border=min(uv,1.-uv)*regionalPhotoFrame.zw;
            float edge=min(border.x,border.y);
            if(edge>0.){
              vec4 observed=texture2D(campusAtlas,uv);
              float weight=observed.a*.96*smoothstep(0.,1.32,edge);
              // Other photographs keep the small grey lift. This hillside matches the chart colour directly.
              vec3 graded=mix(observed.rgb,observed.rgb*.90+vec3(.07),1.-measuredPhoto);
              color=mix(color,graded,weight);
              // A measured aerial already contains canopy. The illustrative woodland
              // texture stays on the chart and on the other regional photographs.
              measuredCover=measuredPhoto*weight;
            }
          }`;
const shaderThen = `          color=groundSurface(color,wet>2.12?.62:.86);
          if(regionalPhotoFrame.z>0.){
            vec2 uv=(loc.xz-regionalPhotoFrame.xy)/regionalPhotoFrame.zw;
            vec2 border=min(uv,1.-uv)*regionalPhotoFrame.zw;
            float edge=min(border.x,border.y);
            if(edge>0.){
              vec4 observed=texture2D(campusAtlas,uv);
              color=mix(color,observed.rgb*.90+vec3(.07),observed.a*.96*smoothstep(0.,1.32,edge));
            }
          }`;

const coastPhoto = `    // Same photograph as the 3D terrain. Rising ground only; the alpha mask
    // leaves the Tung Chung floor and the airport on the existing chart.
    const [hx,hy,hw,hh]=[-31500,15600,8000,6000];
    el('image',{id:'lantau-hills-photo-chart',x:hx,y:hy,width:hw,height:hh,
      href:'lantau-hills-ground.webp?v=b82b71f0468c',preserveAspectRatio:'none',
      'clip-path':'url(#coast-land-clip)','aria-hidden':'true'},parent);
`;
const groundPhoto = `    // Hills behind Tung Chung. Lands Department Imagery Map, limited to rising ground.
    photos.push({src:'lantau-hills-ground.webp?v=b82b71f0468c',
      frame:[-31500,15600,8000,6000],retry:0,measured:true});
`;
const measuredLookup = "    const measured=gl.getUniformLocation(program,'measuredPhoto');\n";
const measuredUpload = "      gl.uniform1f?.(measured,show?.measured?1:0);\n";

function once(text, added, label) {
  if (!text.includes(added)) return text;
  assert.equal(text.split(added).length, 2, 'One exact hillside edit: ' + label);
  return text.replace(added, '');
}

const surveyCredit = '<p>Repulse Bay, Stanley, Shek O, Tsing Yi, Tuen Mun, Shing Mun, Discovery Bay, Wan Chai, Aberdeen and Lion Rock use the Lands Department Imagery Map. The hills keep that photograph on the rising ground, and Tsing Yi keeps it on the island above the sea. The service does not identify the capture date for these tiles. Imagery © The Government of the Hong Kong SAR, Lands Department.</p><p>The Shenzhen side of the boundary at Lok Ma Chau and Lo Wu, the land around Shenzhen Bao\'an Airport and Macau Airport, and Dameisha, Xiaomeisha and Yantian use ESA WorldCover 2021 Sentinel-2 colour, the same 10 m source as the close ground surface. Open water stays on the existing chart. Contains modified Copernicus Sentinel data (2021).</p>';
const surveyTranslation = '  ["Repulse Bay, Stanley, Shek O, Tsing Yi, Tuen Mun, Shing Mun, Discovery Bay, Wan Chai, Aberdeen and Lion Rock use the Lands Department Imagery Map. The hills keep that photograph on the rising ground, and Tsing Yi keeps it on the island above the sea. The service does not identify the capture date for these tiles. Imagery © The Government of the Hong Kong SAR, Lands Department.","淺水灣、赤柱、石澳、青衣、屯門、城門、愉景灣、灣仔、香港仔和獅子山使用地政總署影像地圖。山坡只在升起的地面使用這幅影像，青衣則在海面以上的島嶼使用。該服務沒有標明這些圖磚的拍攝日期。影像 © 香港特別行政區政府地政總署。","浅水湾、赤柱、石澳、青衣、屯门、城门、愉景湾、湾仔、香港仔和狮子山使用地政总署影像地图。山坡只在升起的地面使用这幅影像，青衣则在海面以上的岛屿使用。该服务没有标明这些图砖的拍摄日期。影像 © 香港特别行政区政府地政总署。"],\n  ["The Shenzhen side of the boundary at Lok Ma Chau and Lo Wu, the land around Shenzhen Bao\'an Airport and Macau Airport, and Dameisha, Xiaomeisha and Yantian use ESA WorldCover 2021 Sentinel-2 colour, the same 10 m source as the close ground surface. Open water stays on the existing chart. Contains modified Copernicus Sentinel data (2021).","落馬洲和羅湖邊界的深圳一側、深圳寶安機場和澳門機場一帶的陸地，以及大梅沙、小梅沙和鹽田，使用 ESA WorldCover 2021 Sentinel-2 色彩，與近地表面相同的 10 米來源。開闊水面仍用原來的地圖。包含經修改的哥白尼哨兵數據（2021）。","落马洲和罗湖边界的深圳一侧、深圳宝安机场和澳门机场一带的陆地，以及大梅沙、小梅沙和盐田，使用 ESA WorldCover 2021 Sentinel-2 色彩，与近地表面相同的 10 米来源。开阔水面仍用原来的地图。包含经修改的哥白尼哨兵数据（2021）。"],\n';

const surveyCoast = "    const northFrame=typeof HarbourNorth==='undefined'?null:HarbourNorth.frame;\n    const crossesChart=frame=>{\n      if(!northFrame)return false;\n      const [x,y,w,h]=frame,[l,t,r,b]=northFrame;\n      const crosses=y<t||y+h>b||x<l||x+w>r;\n      return crosses&&x<r&&x+w>l&&y<b&&y+h>t;\n    };\n    const surveyHillPhotos=/*survey-hill-photos*/[\n      {id:'repulse',src:'survey-repulse-hills.webp?v=af7994a11fb9',frame:[-3200,20000,5000,3200],clip:'land',before:''},\n      {id:'stanley',src:'survey-stanley-hills.webp?v=5bff74d63dcc',frame:[-400,23200,3800,3200],clip:'land',before:''},\n      {id:'shek-o',src:'survey-shek-o-hills.webp?v=1a33bc979681',frame:[3600,21800,4200,4600],clip:'land',before:''},\n      {id:'tsing-yi',src:'survey-tsing-yi-ground.webp?v=f825ffca8fc2',frame:[-12600,7200,4800,4200],clip:'land',before:'tsing-yi-satellite'},\n      {id:'tuen-mun',src:'survey-tuen-mun-hills.webp?v=edfa2a8d4d5b',frame:[-29000,2200,7000,5200],clip:'land',before:''},\n      {id:'shing-mun',src:'survey-shing-mun-hills.webp?v=2dd3ed8f3a9a',frame:[-9000,3200,5200,3400],clip:'land',before:''},\n      {id:'discovery-bay',src:'survey-discovery-bay-hills.webp?v=63e2fb4f3a33',frame:[-22400,13800,4600,4000],clip:'land',before:''},\n      {id:'wan-chai',src:'survey-wan-chai-hills.webp?v=05e53b009540',frame:[-4200,16800,3800,4600],clip:'land',before:''},\n      {id:'aberdeen',src:'survey-aberdeen-hills.webp?v=15243e953b80',frame:[-7600,19200,4000,3000],clip:'land',before:''},\n      {id:'lion-rock',src:'survey-lion-rock-hills.webp?v=9cf5013822da',frame:[-4600,7000,5200,3600],clip:'land',before:''},\n      {id:'boundary',src:'survey-boundary-shenzhen.webp?v=94b26fa20043',frame:[-15000,-13000,8000,5500],clip:'open',before:''},\n      {id:'baoan',src:'survey-baoan-ground.webp?v=f15a99bf6f6b',frame:[-46000,-26000,9000,7000],clip:'open',before:''},\n      {id:'macau',src:'survey-macau-ground.webp?v=26e328c2ead3',frame:[-67000,28500,8000,6000],clip:'open',before:''},\n      {id:'meisha',src:'survey-meisha-ground.webp?v=21078d1f9f69',frame:[3500,-20500,11000,6500],clip:'open',before:''},\n      {id:'lamma-north',src:'survey-lamma-north.webp?v=9636c6eddd0e',frame:[-11000,21400,3080,4800],clip:'land',before:''},\n      {id:'tai-o',src:'survey-tai-o.webp?v=aeda03244213',frame:[-38000,17200,6180,5600],clip:'land',before:''},\n      {id:'peng-chau',src:'survey-peng-chau.webp?v=17fff85e3162',frame:[-17480,15400,1880,2200],clip:'land',before:''},\n      {id:'waglan',src:'survey-waglan.webp?v=3f71ba7cd3bc',frame:[9600,27000,1600,1600],clip:'land',before:''},\n      {id:'po-toi',src:'survey-po-toi.webp?v=1e1fd37932be',frame:[4400,27600,3200,3800],clip:'land',before:''},\n      {id:'hei-ling-chau',src:'survey-hei-ling-chau.webp?v=737e84338555',frame:[-18800,19000,3000,2800],clip:'land',before:''},\n      {id:'kam-shan',src:'survey-kam-shan.webp?v=8ba74b95b962',frame:[-7000,6920,2080,3080],clip:'land',before:''},\n      {id:'peak-west',src:'survey-peak-west.webp?v=82f4b26a5d20',frame:[-7800,16600,3280,2280],clip:'land',before:''},\n      {id:'mai-po',src:'survey-mai-po.webp?v=e561e3eb47a6',frame:[-19200,-7180,3880,2980],clip:'land',before:''},\n      {id:'kiu-tsui',src:'survey-kiu-tsui.webp?v=aeecbb05fd9e',frame:[7800,5600,2200,3600],clip:'land',before:''},\n      {id:'tung-ping-chau',src:'survey-tung-ping-chau.webp?v=7bb33bfa46b1',frame:[22000,-13600,2800,2800],clip:'land',before:''}\n    ];\n    for(const photo of surveyHillPhotos){\n      const [x,y,width,height]=photo.frame;\n      if(photo.clip==='open'&&crossesChart(photo.frame)){\n        // The chart rectangle would cover the part inside Hong Kong and leave a\n        // straight cut. Draw this one in the map itself, including past that edge.\n        el('image',{id:photo.id+'-chart',x,y,width,height,href:photo.src,\n          preserveAspectRatio:'none','aria-hidden':'true'},parent);\n      }else if(photo.clip==='open'){\n        const svg=parent.ownerSVGElement;\n        if(!svg||typeof document.createElement!=='function')continue;\n        const img=document.createElement('img');\n        img.id=photo.id+'-chart';img.alt='';img.src=photo.src;\n        img.style.cssText='position:absolute;pointer-events:none;inset:auto;left:'+(50+x/87)+\n          '%;top:'+(50+y/58)+'%;width:'+(width/87)+'%;height:'+(height/58)+'%';\n        svg.parentElement.insertBefore(img,svg);\n      }else{\n        el('image',{id:photo.id+'-chart',x,y,width,height,href:photo.src,\n          preserveAspectRatio:'none','clip-path':'url(#coast-land-clip)','aria-hidden':'true'},parent);\n      }\n    }\n";
const surveyGround = "    // Later survey photographs. The published Lantau frame stays earlier, so it\n    // still wins where the frames meet. Tsing Yi is inserted ahead of the\n    // 10 m satellite, which remains the fallback around that island.\n    const surveyHillPhotos=/*survey-hill-photos*/[\n      {id:'repulse',src:'survey-repulse-hills.webp?v=af7994a11fb9',frame:[-3200,20000,5000,3200],clip:'land',before:''},\n      {id:'stanley',src:'survey-stanley-hills.webp?v=5bff74d63dcc',frame:[-400,23200,3800,3200],clip:'land',before:''},\n      {id:'shek-o',src:'survey-shek-o-hills.webp?v=1a33bc979681',frame:[3600,21800,4200,4600],clip:'land',before:''},\n      {id:'tsing-yi',src:'survey-tsing-yi-ground.webp?v=f825ffca8fc2',frame:[-12600,7200,4800,4200],clip:'land',before:'tsing-yi-satellite'},\n      {id:'tuen-mun',src:'survey-tuen-mun-hills.webp?v=edfa2a8d4d5b',frame:[-29000,2200,7000,5200],clip:'land',before:''},\n      {id:'shing-mun',src:'survey-shing-mun-hills.webp?v=2dd3ed8f3a9a',frame:[-9000,3200,5200,3400],clip:'land',before:''},\n      {id:'discovery-bay',src:'survey-discovery-bay-hills.webp?v=63e2fb4f3a33',frame:[-22400,13800,4600,4000],clip:'land',before:''},\n      {id:'wan-chai',src:'survey-wan-chai-hills.webp?v=05e53b009540',frame:[-4200,16800,3800,4600],clip:'land',before:''},\n      {id:'aberdeen',src:'survey-aberdeen-hills.webp?v=15243e953b80',frame:[-7600,19200,4000,3000],clip:'land',before:''},\n      {id:'lion-rock',src:'survey-lion-rock-hills.webp?v=9cf5013822da',frame:[-4600,7000,5200,3600],clip:'land',before:''},\n      {id:'boundary',src:'survey-boundary-shenzhen.webp?v=94b26fa20043',frame:[-15000,-13000,8000,5500],clip:'open',before:''},\n      {id:'baoan',src:'survey-baoan-ground.webp?v=f15a99bf6f6b',frame:[-46000,-26000,9000,7000],clip:'open',before:''},\n      {id:'macau',src:'survey-macau-ground.webp?v=26e328c2ead3',frame:[-67000,28500,8000,6000],clip:'open',before:''},\n      {id:'meisha',src:'survey-meisha-ground.webp?v=21078d1f9f69',frame:[3500,-20500,11000,6500],clip:'open',before:''},\n      {id:'lamma-north',src:'survey-lamma-north.webp?v=9636c6eddd0e',frame:[-11000,21400,3080,4800],clip:'land',before:''},\n      {id:'tai-o',src:'survey-tai-o.webp?v=aeda03244213',frame:[-38000,17200,6180,5600],clip:'land',before:''},\n      {id:'peng-chau',src:'survey-peng-chau.webp?v=17fff85e3162',frame:[-17480,15400,1880,2200],clip:'land',before:''},\n      {id:'waglan',src:'survey-waglan.webp?v=3f71ba7cd3bc',frame:[9600,27000,1600,1600],clip:'land',before:''},\n      {id:'po-toi',src:'survey-po-toi.webp?v=1e1fd37932be',frame:[4400,27600,3200,3800],clip:'land',before:''},\n      {id:'hei-ling-chau',src:'survey-hei-ling-chau.webp?v=737e84338555',frame:[-18800,19000,3000,2800],clip:'land',before:''},\n      {id:'kam-shan',src:'survey-kam-shan.webp?v=8ba74b95b962',frame:[-7000,6920,2080,3080],clip:'land',before:''},\n      {id:'peak-west',src:'survey-peak-west.webp?v=82f4b26a5d20',frame:[-7800,16600,3280,2280],clip:'land',before:''},\n      {id:'mai-po',src:'survey-mai-po.webp?v=e561e3eb47a6',frame:[-19200,-7180,3880,2980],clip:'land',before:''},\n      {id:'kiu-tsui',src:'survey-kiu-tsui.webp?v=aeecbb05fd9e',frame:[7800,5600,2200,3600],clip:'land',before:''},\n      {id:'tung-ping-chau',src:'survey-tung-ping-chau.webp?v=7bb33bfa46b1',frame:[22000,-13600,2800,2800],clip:'land',before:''}\n    ];\n    for(const photo of surveyHillPhotos){\n      const entry={src:photo.src,frame:photo.frame,retry:0,measured:true};\n      const at=photo.before?photos.findIndex(item=>String(item.src).includes(photo.before)):-1;\n      if(at>=0)photos.splice(at,0,entry);\n      else photos.push(entry);\n    }\n";

const extraCredit = "<p>North Lamma, Tai O, Peng Chau, Waglan Island, Po Toi, Hei Ling Chau, Mai Po, Kiu Tsui and Tung Ping Chau use the Lands Department Imagery Map on the ground above the sea. Kam Shan and the west side of The Peak use it on the rising ground. These frames stop short of the photographs already published. The service does not identify the capture date for these tiles. Imagery \u00a9 The Government of the Hong Kong SAR, Lands Department.</p>";
const extraTranslation = "  [\"North Lamma, Tai O, Peng Chau, Waglan Island, Po Toi, Hei Ling Chau, Mai Po, Kiu Tsui and Tung Ping Chau use the Lands Department Imagery Map on the ground above the sea. Kam Shan and the west side of The Peak use it on the rising ground. These frames stop short of the photographs already published. The service does not identify the capture date for these tiles. Imagery \u00a9 The Government of the Hong Kong SAR, Lands Department.\",\"\u5357\u4e2b\u5cf6\u5317\u9762\u3001\u5927\u6fb3\u3001\u576a\u6d32\u3001\u6a6b\u703e\u5cf6\u3001\u84b2\u53f0\u5cf6\u3001\u559c\u9748\u6d32\u3001\u7c73\u57d4\u3001\u6a4b\u5480\u548c\u6771\u5e73\u6d32\u5728\u6d77\u9762\u4ee5\u4e0a\u7684\u5730\u9762\u4f7f\u7528\u5730\u653f\u7e3d\u7f72\u5f71\u50cf\u5730\u5716\u3002\u91d1\u5c71\u548c\u592a\u5e73\u5c71\u4ee5\u897f\u5728\u5347\u8d77\u7684\u5730\u9762\u4f7f\u7528\u3002\u9019\u4e9b\u5716\u5e45\u4e0d\u8207\u5df2\u767c\u5e03\u7684\u5f71\u50cf\u76f8\u63a5\u3002\u8a72\u670d\u52d9\u6c92\u6709\u6a19\u660e\u9019\u4e9b\u5716\u78da\u7684\u62cd\u651d\u65e5\u671f\u3002\u5f71\u50cf \u00a9 \u9999\u6e2f\u7279\u5225\u884c\u653f\u5340\u653f\u5e9c\u5730\u653f\u7e3d\u7f72\u3002\",\"\u5357\u4e2b\u5c9b\u5317\u9762\u3001\u5927\u6fb3\u3001\u576a\u6d32\u3001\u6a2a\u6f9c\u5c9b\u3001\u84b2\u53f0\u5c9b\u3001\u559c\u7075\u6d32\u3001\u7c73\u57d4\u3001\u6865\u5480\u548c\u4e1c\u5e73\u6d32\u5728\u6d77\u9762\u4ee5\u4e0a\u7684\u5730\u9762\u4f7f\u7528\u5730\u653f\u603b\u7f72\u5f71\u50cf\u5730\u56fe\u3002\u91d1\u5c71\u548c\u592a\u5e73\u5c71\u4ee5\u897f\u5728\u5347\u8d77\u7684\u5730\u9762\u4f7f\u7528\u3002\u8fd9\u4e9b\u56fe\u5e45\u4e0d\u4e0e\u5df2\u53d1\u5e03\u7684\u5f71\u50cf\u76f8\u63a5\u3002\u8be5\u670d\u52a1\u6ca1\u6709\u6807\u660e\u8fd9\u4e9b\u56fe\u7816\u7684\u62cd\u6444\u65e5\u671f\u3002\u5f71\u50cf \u00a9 \u9999\u6e2f\u7279\u522b\u884c\u653f\u533a\u653f\u5e9c\u5730\u653f\u603b\u7f72\u3002\"],\n";

exports.strip = (file, input) => {
  let text = input.toString();
  const html = file === 'host' || file === 'standalone' || (typeof file === 'string' && file.endsWith('.html'));
  if (html) {
    text = require("./pre-explorer.cjs")(text);
    text = text.replaceAll('zh.js?v=8415335da6a4', 'zh.js?v=63f014f0f1e9');
    text = text.replaceAll('ground-detail.js?v=2c0c6511492f', 'ground-detail.js?v=061fcee51c1e');
    text = text.replaceAll('coast.js?v=bc95d8a4b7f2', 'coast.js?v=c9918cc77a3c');
    text = once(text, extraCredit, 'extra survey credit');
    text = once(text, surveyCredit, 'survey credit');
    text = text.replaceAll('zh.js?v=63f014f0f1e9', 'zh.js?v=46caae290a2c');
    text = text.replaceAll('ground-detail.js?v=916ba777ebcd', 'ground-detail.js?v=97ba9c7285c4');
    text = text.replaceAll('coast.js?v=f1721bd04d21', 'coast.js?v=ddbd48568782');
    text = text.replaceAll('ground-detail.js?v=97ba9c7285c4', 'ground-detail.js?v=4e2d4d3112f7');
    text = text.replaceAll('coast.js?v=ddbd48568782', 'coast.js?v=5b23251b024f');
    text = once(text, credit, 'credit');
    // The publisher rewrites these tags from the current file bytes.
    // Earlier snapshots were sealed against the previous tags.
    text = text.replaceAll('zh.js?v=46caae290a2c', 'zh.js?v=d0b659bea271');
    text = text.replaceAll('ground-detail.js?v=4e2d4d3112f7', 'ground-detail.js?v=061fcee51c1e');
    text = text.replaceAll('coast.js?v=5b23251b024f', 'coast.js?v=c9918cc77a3c');
    text = text.replaceAll('harbour-orbit.js?v=00558090c9bd', 'harbour-orbit.js?v=92c9d9d35739');
  }
  text = once(text, extraTranslation, 'extra survey translation');
  text = once(text, surveyTranslation, 'survey translation');
  if (file === 'dist/zh.js' || text.includes(translation)) text = once(text, translation, 'translation');
  text = once(text, surveyCoast, 'survey-coast');
  text = once(text, surveyGround, 'survey-ground');
  text = once(text, coastPhoto, 'coast');
  text = once(text, groundPhoto, 'ground');
  text = once(text, measuredLookup, 'measured-lookup');
  text = once(text, measuredUpload, 'measured-upload');
  if (file === 'dist/harbour-orbit.js' || text.includes(' uniform float measuredPhoto;') || text.includes(shaderNow)) {
    text = once(text, ' uniform float measuredPhoto;', 'uniform');
    text = text.replace(shaderNow, shaderThen);
    text = once(text, "    gl.uniform1f(gl.getUniformLocation(program,'measuredPhoto'),0);\n", 'init');
    text = text.replace(
      'color*=1.+cover*(1.-measuredCover)*((mix(crowns,groves,.30)-.5)*.80-.05);',
      'color*=1.+cover*((mix(crowns,groves,.30)-.5)*.80-.05);'
    );
  }
  return text;
};
