'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f)),s=f=>read(f).toString();
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');

test('Southorn reuses the ordinary site and the measured venue-only ground and stand vertices',()=>{
  const p=require('../dist/recreation-sites').sites.filter(f=>f.id==='southorn-playground');
  assert.equal(p.length,1);assert.equal(p[0].name,'Southorn Playground');assert.deepEqual(p[0].point,[-3328,17521]);
  const code=s('dist/southorn-terrain-dialog.js');
  const payload=code.match(/const surveyed=(.*);/)[1],data=JSON.parse(payload);
  assert.equal(sha(payload+'\n'),'f1458528823d322c7b294ba46874b91b4e5e7dfeebf2075d74353bcc5df045ac');
  assert.equal(data.mesh.length,1665*21);assert.equal(data.mass.length,193*21);
  assert.equal(data.proof.coveredPlanM2,8657.6534092);assert.equal(data.proof.noRoadOrRailMesh,true);
  assert.equal(data.proof.noDataPolicy,'hold; no generated fill');
  assert.deepEqual(data.proof.roofChecks.map(r=>[r.oid,r.topHKPD]),[[179061,11.5],[180347,11.5],[181182,11.6],[243230,11.4]]);
  for(let i=0;i<data.mass.length;i+=7)assert.equal(data.mass[i+2],data.mass[i+3],'Stand vertices use exactly the same elevations');
  assert.match(code,/e\.source!==frame\.contentWindow\|\|e\.origin!=='null'/);
  assert.doesNotMatch(code,/allow-same-origin|allow-popups|window\.opener|window\.history|location\.(href|hash|search)/);
  assert.match(code,/scope\.before\(frame\)/);
});

test('Southorn host inclusion changes only the new adapter and release cache tag',()=>{
  const data=read('dist/southorn-terrain-dialog.js'),tag='<script src="southorn-terrain-dialog.js?v='+sha(data).slice(0,12)+'"></script>';
  for(const [file,prior] of Object.entries({
    'dist/index.html':'0ed9e9e74a26fadec164be55a184812214db3ab881dc9ab67627fd45584a1b96',
    'dist/explore.html':'c400fd739883f01ce871bd36115123f787b3615e6102286a3fcf22ed2e68bab7'
  })){
    const src=s(file);assert.equal(src.split(tag).length,2);assert.equal(sha(src.replace(tag,'')),prior);
  }
  const stand=s('dist/Harbour-Dispatch-Split-Shift.html'),marker='<script>\n'+data.toString()+'\n</script>';
  assert.equal(stand.split(marker).length,2);
  assert.equal(sha(stand.replace(marker,'')),'249fede3aac8179f425503816c465669a11d192e5e720ceed5deb47e923ed3e4');
  assert.equal(sha(read('dist/terrain-data.json')),'5614bade31fa5f2b61baebf521fd5d6b1b1126ce68ba901a08fa29f1ec3e1e8c');
});
