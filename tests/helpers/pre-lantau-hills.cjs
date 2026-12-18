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

exports.strip = (file, input) => {
  let text = input.toString();
  const html = file === 'host' || file === 'standalone' || (typeof file === 'string' && file.endsWith('.html'));
  if (html) {
    text = once(text, credit, 'credit');
    // The publisher rewrites these three tags from the current file bytes.
    // Earlier snapshots were sealed against the previous tags.
    text = text.replaceAll('zh.js?v=46caae290a2c', 'zh.js?v=d0b659bea271');
    text = text.replaceAll('ground-detail.js?v=4e2d4d3112f7', 'ground-detail.js?v=061fcee51c1e');
    text = text.replaceAll('coast.js?v=5b23251b024f', 'coast.js?v=c9918cc77a3c');
    text = text.replaceAll('harbour-orbit.js?v=00558090c9bd', 'harbour-orbit.js?v=92c9d9d35739');
  }
  if (file === 'dist/zh.js' || text.includes(translation)) text = once(text, translation, 'translation');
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
