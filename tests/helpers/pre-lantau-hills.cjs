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

function once(text, added, label) {
  if (!text.includes(added)) return text;
  assert.equal(text.split(added).length, 2, 'One exact hillside edit: ' + label);
  return text.replace(added, '');
}

const surveyCredit = '<p>Repulse Bay, Stanley, Shek O, Tsing Yi, Tuen Mun, Shing Mun, Discovery Bay, Wan Chai, Aberdeen and Lion Rock use the Lands Department Imagery Map. The hills keep that photograph on the rising ground, and Tsing Yi keeps it on the island above the sea. The service does not identify the capture date for these tiles. Imagery © The Government of the Hong Kong SAR, Lands Department.</p><p>The Shenzhen side of the boundary at Lok Ma Chau and Lo Wu, the land around Shenzhen Bao\'an Airport and Macau Airport, and Dameisha, Xiaomeisha and Yantian use ESA WorldCover 2021 Sentinel-2 colour, the same 10 m source as the close ground surface. Open water stays on the existing chart. Contains modified Copernicus Sentinel data (2021).</p>';
const surveyTranslation = '  ["Repulse Bay, Stanley, Shek O, Tsing Yi, Tuen Mun, Shing Mun, Discovery Bay, Wan Chai, Aberdeen and Lion Rock use the Lands Department Imagery Map. The hills keep that photograph on the rising ground, and Tsing Yi keeps it on the island above the sea. The service does not identify the capture date for these tiles. Imagery © The Government of the Hong Kong SAR, Lands Department.","淺水灣、赤柱、石澳、青衣、屯門、城門、愉景灣、灣仔、香港仔和獅子山使用地政總署影像地圖。山坡只在升起的地面使用這幅影像，青衣則在海面以上的島嶼使用。該服務沒有標明這些圖磚的拍攝日期。影像 © 香港特別行政區政府地政總署。","浅水湾、赤柱、石澳、青衣、屯门、城门、愉景湾、湾仔、香港仔和狮子山使用地政总署影像地图。山坡只在升起的地面使用这幅影像，青衣则在海面以上的岛屿使用。该服务没有标明这些图砖的拍摄日期。影像 © 香港特别行政区政府地政总署。"],\n  ["The Shenzhen side of the boundary at Lok Ma Chau and Lo Wu, the land around Shenzhen Bao\'an Airport and Macau Airport, and Dameisha, Xiaomeisha and Yantian use ESA WorldCover 2021 Sentinel-2 colour, the same 10 m source as the close ground surface. Open water stays on the existing chart. Contains modified Copernicus Sentinel data (2021).","落馬洲和羅湖邊界的深圳一側、深圳寶安機場和澳門機場一帶的陸地，以及大梅沙、小梅沙和鹽田，使用 ESA WorldCover 2021 Sentinel-2 色彩，與近地表面相同的 10 米來源。開闊水面仍用原來的地圖。包含經修改的哥白尼哨兵數據（2021）。","落马洲和罗湖边界的深圳一侧、深圳宝安机场和澳门机场一带的陆地，以及大梅沙、小梅沙和盐田，使用 ESA WorldCover 2021 Sentinel-2 色彩，与近地表面相同的 10 米来源。开阔水面仍用原来的地图。包含经修改的哥白尼哨兵数据（2021）。"],\n';

exports.strip = (file, input) => {
  let text = input.toString();
  if (file === 'host' || (typeof file === 'string' && file.endsWith('.html'))) {
    text = once(text, surveyCredit, 'survey credit');
    text = text.replaceAll('zh.js?v=63f014f0f1e9', 'zh.js?v=46caae290a2c');
    text = once(text, credit, 'credit');
    text = text.replaceAll('zh.js?v=46caae290a2c', 'zh.js?v=d0b659bea271');
  }
  if (file === 'dist/zh.js') {
    text = once(text, surveyTranslation, 'survey translation');
    text = once(text, translation, 'translation');
  }
  if (file === 'dist/harbour-orbit.js') {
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
