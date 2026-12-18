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

exports.strip = (file, input) => {
  let text = input.toString();
  if (file === 'host' || (typeof file === 'string' && file.endsWith('.html'))) {
    text = once(text, credit, 'credit');
    text = text.replaceAll('zh.js?v=46caae290a2c', 'zh.js?v=d0b659bea271');
  }
  if (file === 'dist/zh.js') text = once(text, translation, 'translation');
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
