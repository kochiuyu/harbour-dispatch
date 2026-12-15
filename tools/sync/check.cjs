const fs=require('fs'),assert=require('node:assert/strict'),vm=require('vm'),path=require('path');
const root=process.argv[2]||'preview',read=n=>fs.readFileSync(path.join(root,n),'utf8');
global.window=global;
global.THREE=require(path.resolve(root,'vendor/three.min.js'));
for(const n of ['models','landmarks'])vm.runInThisContext(read(n+'.js'));
const scene=new THREE.Scene(), models=HarbourLandmarks.add(scene,()=>6);
assert.equal(models.children.length,13);
for(const m of models.children){
 const g=m.geometry;g.computeBoundingBox();
 assert(g.attributes.position.count%3===0&&g.attributes.position.count===g.attributes.color.count);
 assert(g.boundingBox.max.y>30&&g.boundingBox.max.y<500);
 assert(Array.from(g.attributes.position.array).every(Number.isFinite));
 assert(HarbourLandmarks.replaces(m.position.x,m.position.z,g.boundingBox.max.y));
}
for(const f of ['Harbour-Dispatch-Split-Shift.html','Mountain-Rescue-Map.html']){
 const s=read(f);assert(s.includes('window.lensPose'));assert(s.includes('lampPosition,showStations'));assert(s.includes('src="studio.js"'));if(f.startsWith('Mountain'))assert(s.includes('window.lensLeg'));
}
for(const f of ['Launch.html','simulations/the-peak-show/index.html','simulations/harbour-light-show/index.html','simulations/mountain-rescue/index.html']){
 for(const [,link] of read(f).matchAll(/(?:src|href)="([^"?#]+)/g))if(!link.includes(':'))assert(fs.existsSync(path.resolve(root,path.dirname(f),link)),link)
}
console.log('Verified 13 Blender meshes, both map adapters, lesson links and height bounds');
