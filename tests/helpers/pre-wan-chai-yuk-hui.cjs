'use strict';
const assert=require('node:assert/strict');
const scopes={
  "dist/ui.css": [
    "/* Kom Tong Hall: keep the optional label clear of the surveyed roof. */",
    "/* Wan Chai Yuk Hui Temple: keep the optional label clear of the surveyed roof. */\n.scene[data-north-place=\"wan-chai-yuk-hui-temple\"][data-orbit=\"false\"] #place-marker i { display:none }\n.scene[data-north-place=\"wan-chai-yuk-hui-temple\"][data-orbit=\"false\"] #place-marker span { bottom:calc(20px + 17px / var(--outdoor-unit,1)) }\n/* Kom Tong Hall: keep the optional label clear of the surveyed roof. */"
  ],
  "dist/zh.js": [
    "  [\"Kom Tong Hall (Dr Sun Yat-sen Museum)\",\"甘棠第（孫中山紀念館）\",\"甘棠第（孙中山纪念馆）\"],",
    "  [\"Wan Chai Yuk Hui Temple (Pak Tai Temple)\",\"灣仔玉虛宮（北帝廟）\",\"湾仔玉虚宫（北帝庙）\"],\n  [\"This 2D close-up centres on the surveyed temple building on Lung On Street, not the full declared monument boundary.\",\"這個 2D 近景以隆安街的廟宇輪廓為中心，並非整個法定古蹟範圍。\",\"这个 2D 近景以隆安街的庙宇轮廓为中心，并非整个法定古迹范围。\"],\n  [\"Kom Tong Hall (Dr Sun Yat-sen Museum)\",\"甘棠第（孫中山紀念館）\",\"甘棠第（孙中山纪念馆）\"],"
  ],
  "dist/recreation-sites.js": [
    "    // Kom Tong Hall only: LandsD Building 116363. Use its surveyed stock outline.",
    "    // Wan Chai temple building only: LandsD Building 69040, checked against AMO AM86-0355(01).\n    // https://www.amo.gov.hk/en/historic-buildings/monuments/hong-kong-island/monuments_122/index.html\n    {id:'wan-chai-yuk-hui-temple',name:'Wan Chai Yuk Hui Temple (Pak Tai Temple)',point:[-3157,17972],\n      zoom:40,detailZoom:5,bearing:15,tilt:47,chartOnly:true,\n      detail:'This 2D close-up centres on the surveyed temple building on Lung On Street, not the full declared monument boundary.'},\n    // Kom Tong Hall only: LandsD Building 116363. Use its surveyed stock outline."
  ],
  "dist/play.js": [
    "    const width=Math.max(1,scene.clientWidth),height=scene.clientHeight;\n    if(height<80){requestAnimationFrame(framePhoneCoast);return}",
    "    // Do not replace the selected surveyed temple with the default phone coast frame.\n    if(scene.dataset.northPlace==='wan-chai-yuk-hui-temple')return;\n    const width=Math.max(1,scene.clientWidth),height=scene.clientHeight;\n    if(height<80){requestAnimationFrame(framePhoneCoast);return}"
  ]
};
exports.restore=(file, source)=>{
 const s=source.toString();
 if(!Object.hasOwn(scopes,file))return s;
 const [before,after]=scopes[file];
 assert.equal(s.split(after).length,2,'Only restore the one scoped Wan Chai temple edit in '+file);
 return s.replace(after,before);
};
