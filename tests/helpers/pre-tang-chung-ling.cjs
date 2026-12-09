// Undo just the exact Tang Chung Ling hooks before older byte-for-byte guards.
// Missing/duplicate/edited hooks fail closed instead of hiding unrelated changes.
const assert=require('node:assert/strict');
function without(bytes,additions){
  let src=bytes.toString();
  for(const addition of additions){
    assert.equal(src.split(addition).length,2);
    src=src.replace(addition,'');
  }
  return src;
}
module.exports={
  outdoors:bytes=>without(bytes,["      if(typeof HarbourTangChungLing!=='undefined')regional.push(HarbourTangChungLing.place);\n","    if(typeof HarbourTangChungLing!=='undefined')HarbourTangChungLing.draw(blocks,element);\n"]),
  ui:bytes=>without(bytes,["/* The Tang Chung Ling name is optional and sits clear of both footprints. */\n[data-page=\"explorer\"] .scene[data-north-place=\"tang-chung-ling-ancestral-hall\"][data-orbit=\"false\"] #place-marker i { display:none }\n[data-page=\"explorer\"] .scene[data-north-place=\"tang-chung-ling-ancestral-hall\"][data-orbit=\"false\"] #place-marker span { bottom:clamp(82px,9.5vw,108px) }\n"]),
  zh:bytes=>without(bytes,["  [\"Tang Chung Ling Ancestral Hall\",\"松嶺鄧公祠\",\"松岭邓公祠\"],\n  [\"The 2D map shows two building footprints surveyed at the ancestral hall in Lung Yeuk Tau, Fanling. They do not show how the halls, courtyards and annex are laid out. Outline © Hong Kong SAR Government, Lands Department, via the Common Spatial Data Infrastructure (CSDI) Portal.\",\"2D 地圖標出粉嶺龍躍頭松嶺鄧公祠的兩個實測建築輪廓，並非祠堂各進、庭院及附屬建築的平面圖。輪廓資料 © 香港特別行政區政府地政總署，經空間數據共享平台提供。\",\"2D 地图标出粉岭龙跃头松岭邓公祠的两个实测建筑轮廓，并非祠堂各进、庭院及附属建筑的平面图。轮廓数据 © 香港特别行政区政府地政总署，经空间数据共享平台提供。\"],\n"])
};
