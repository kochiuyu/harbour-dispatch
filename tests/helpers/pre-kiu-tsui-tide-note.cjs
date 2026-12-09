'use strict';
const assert=require('node:assert/strict');
// Remove only the exact park caption or exact translation row for older byte locks.
const registryOld="\"detail\":\"Mapped paths cross Kiu Tsui Country Park.\",\"hk\":\"地圖上的小徑穿過橋咀郊野公園。\",\"cn\":\"地图上的小路穿过桥咀郊野公园。\"", registryNew="\"detail\":\"The tombolo between Sharp Island and Kiu Tau is exposed only at low tide. This map does not show live tide or crossing conditions.\",\"hk\":\"連接橋咀洲與橋頭的連島沙洲只在低潮時露出水面。本地圖不顯示即時潮汐或通行情況。\",\"cn\":\"连接桥咀洲与桥头的连岛沙洲只在低潮时露出水面。本地图不显示实时潮汐或通行情况。\"";
const translationOld="  [\"Mapped paths cross Kiu Tsui Country Park.\", \"地圖上的小徑穿過橋咀郊野公園。\", \"地图上的小路穿过桥咀郊野公园。\"],\n", translationNew="  [\"The tombolo between Sharp Island and Kiu Tau is exposed only at low tide.\", \"連接橋咀洲與橋頭的連島沙洲只在低潮時露出水面。\", \"连接桥咀洲与桥头的连岛沙洲只在低潮时露出水面。\"],\n  [\"This map does not show live tide or crossing conditions.\", \"本地圖不顯示即時潮汐或通行情況。\", \"本地图不显示实时潮汐或通行情况。\"],\n";
function restore(source,added,original){
  const text=source.toString();
  assert.equal(text.split(added).length,2,'Expected the exact single Kiu Tsui caption addition');
  return text.replace(added,original);
}
exports.registry=source=>restore(source,registryNew,registryOld);
exports.zh=source=>restore(source,translationNew,translationOld);
