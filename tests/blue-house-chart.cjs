'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.join(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f)),s=f=>read(f).toString(),sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const id='blue-house-wan-chai',site=require('../dist/recreation-sites'),messages=require('../dist/zh'),entry=site.heritageSites.filter(f=>f.id===id),ids=[180391,180386,144712,144933];
test('Blue House: a single trilingual 2D-only Finder entry; no mesh or invented access',()=>{
 assert.equal(entry.length,1);assert.deepEqual([entry[0].point,entry[0].zoom,entry[0].chartOnly],[[-3125.44,17861.33],40,true]);assert.ok(!Object.hasOwn(site.data,id)&&!Object.hasOwn(entry[0],'orbitView'));
 assert.deepEqual(messages.find(r=>r[0]===entry[0].name),['Blue House (Wan Chai)','灣仔藍屋','湾仔蓝屋']);assert.match(messages.find(r=>r[0]===entry[0].detail)[1],/不包括藍屋建築群的其他部分/);
});
test('both hosted map roots embed the same four original survey rings and credits',()=>{
 const outlines=f=>s(f).match(/<svg id="blue-house-survey"[^>]*>(.*?)<\/svg>/)[1];const p=outlines('dist/index.html');
 assert.deepEqual([...p.matchAll(/<path data-oid="(\d+)"/g)].map(m=>+m[1]),ids);assert.equal((p.match(/Z"\/>/g)||[]).length,4);
 const vertices=[...p.matchAll(/[ML](-?\d+\.\d+),(-?\d+\.\d+)/g)].map(m=>[+m[1],+m[2]]);assert.equal(vertices.length,32);const x=vertices.map(p=>p[0]),z=vertices.map(p=>p[1]);assert.deepEqual([Math.min(...x),Math.min(...z),Math.max(...x),Math.max(...z)],[-3135.55,17852.46,-3113.20,17872.45]);
 for(const f of ['dist/explore.html','dist/index.html']){assert.equal(outlines(f),p);assert.match(s(f),/Blue House building outlines: Hong Kong SAR Government, Lands Department, via the CSDI Portal/);}
});
// Check exact pairs: the original repository downloads and the verified
// classroom-ready editions. Never mix a pair. The sea-pad standalone uses the
// same classroom archive as the previous Blue House edition.
test('Blue House offline downloads match either the retained or generated release exactly',()=>{
 const stand='dist/Harbour-Dispatch-Split-Shift.html',archive='dist/Harbour-Dispatch-Classroom.zip';
 const standalone=sha(read(stand)), classroom=sha(read(archive));
 const legacy='2216658093d1baa2403a377726e8535cd50c84cfe30cdf5b16a8fcdaeecc1933';
 if(standalone===legacy){
  assert.equal(classroom,'9556225779e8f00b5eae69e7c5a0236148d0f7854fe7549da0448c988937144f');
  assert.doesNotMatch(s(stand), /blue-house-wan-chai/);
 }else{
  const previous='1cdedc23d293dec7cbd1becda8c45d5ae97ebddca3d112b18073d81244295446';
  const latest='c01b51feba02682f55e13050360efecc08d896c1589a0455fd327dcd6a2a9896';
  const classroomZip='733c094744c59b733f699819ca6c06c5a632b82b8f2a997c484f6b4a2ae8410f';
  const summitStandalone='5cb15192d7f192a8dc6b124b80c7a89a444e239b3fd4628b3ee67fefa654105f';
  const followStandalone='249fede3aac8179f425503816c465669a11d192e5e720ceed5deb47e923ed3e4';
  const southornStandalone='eeeafc61eae670866766ee7f665f9ffe50257f610e5da19c1608a1b5da2cb116';
  const waterlooStandalone='f8a2c2bc405601deb96a8112c7f8a41ea66b54b4a4185f745015fc6dbcc1eff1';
  const choreographyStandalone='8822df366775dfd5d19078f64fbad26ec63a954c517c53a44e3810bdfedbaac0';
  const corridorStandalone='961045b6eaa43c8b453d1f4fb74e704f0c9e6929e58bad8f085fbba4e30beb85';
  const tramStandalone='741b51cc40320d476636c940bc71d1571c15ad01447def5127ea68a1884a0d16';
  const nightLightsStandalone='0eaf80cdb12e215f90ace3e4e721a65c1952fad21aea47711474869c9d210332';
  const shoreStandalone='3653a39a2b8190c358fcc6a48abd0a2e65aeffea218d5372b6b9d0502ea4ff71';
  const schoolStandalone='64376d0bda84a53354a27d0b778d0d13075a12641a7aa3a892469811a59b2990';
  const observatoryStandalone='64622cf70cb91fdf25363636b9e773f6c0b10b872b48deeba6f29b18c720fa29';
  const churchStandalone='107e6741dae51d03f6e907d9afc0d4c8dd2e3a4c4f819403f0b6b192c9dbfdf2';
  const hoiHaStandalone='baa189468ab111d01f13c6c2d5e72c8b8d196352d2836175da1e1097303b56f6';
  const wanTsaiStandalone='7bdd3bbf412358893721296618056a56cc9969af0717946c5ad82736270f9a19';
  const compassStandalone='a302e41654b1037a8877fcdfa1483765ea99032cdb954000f085023da48bda57';
  const rescueStandalone='cdd730a4907be27f6c13f4f62289fe86d2b0a7ee2d7896fe0bab6d534548b909';
  const moonlitStandalone='4c62e3b63505b6b72f338ad25fcd13a082318cb38a58b0e3cb7d3ef44f53017b';
  const lowerParkStandalone='392c7c7d554e14a407cd52bb9aea5ada6797fd052e7fabdbaeda4783c79ebeed';
  const resizeStandalone='86b177a5041a62a4e76037e7e54fe9562d46b5af5fc381fcb75ec10ec8c281da';
  const hillsideStandalone='35b9eadf0be57ff4c8b2f39683bb7619b3914e63206e67525336990ad0387eed';
  const cuhkStandalone='65e64088e5c8778cdb2644bafc7172ebf43ad086bbcf1c89a06490e4e5a1b12e';
  const pendingStandalone='1fb681eddeb26790d2d8e1d52733ffa462d338a20836c580a154ed9063e0cffb';
  const memorialStandalone='3f03dff99e9a4cbbb2d62a12a0700b2c2309b6d9a9d99b511e431df3132a5fd5';
  const finderStandalone='a82356e95abb66b2bfb609d6726231ebc393454559ee91b8c13fd7b476750b8e';
  const bridesPoolStandalone='78cee6390870422be4d5fb98b612d02f97a2bca7e839fc7999303d8f8a17fbba';
  const labelsStandalone='5bd2ad39887b10400972ea0d46e4f069a2a09db5ffb7239abf8f6b81cf2a05d0';
  const guideStandalone='44446ea231ab66b1f1795cc5862a34416df4642f82d03912facf105a2531137d';
  const polyuStandalone='937db7a13e37c419f5a810c1ffb7833f71de1bd1d89312eb3a21bd1c5b79e3e7';
  const templeStandalone='0de3179274342546d0aba2c6705a515b11040818354fc6b0426e0706b84157b2';
  const housingStandalone='92fe70d70621db4f408ad150bf2dce0e79cba660f40ddbac65691438bf8e2c7e';
  const eastHousingStandalone='ae55734ab491e26e5ce5e3c268ece9455e986765d0aad1a64df0adecc4f3a71d';
  const taiPoHousingStandalone='9291c488139e17e2093ba659d0d9c51b9b231d08e622865c63c169c5d944e282';
  const lantauHillsStandalone='fbfc8213733d975d0e3fda4b6828ebf52b3f5720a677ee7cb7db8b6f4aa32640';
  const surveyHillsStandalone='9d3b7f53b7aeeeb3e0150e5c89a324d7339405e975edf775acf60b70b5860286';
  const yantianStandalone='7f921b9a38c1b75b7a07d2637f194551c91e4f081b68dc87520adbb45e51a7d1';
  const remainingShoresStandalone='7a2ae7908042c0ea687b2ca1780b0cc3fc5723b14a262900ca262caad329f5d3';
  const pairs={
   [remainingShoresStandalone]:'57bf2c58d0ff3d1861b601a3de15b8e1a678bdd4c249afee0ca6e0f653c75e8a',
   [yantianStandalone]:'1515f4fc063c3f48368d4e2df9d7c09e7730e586ce8f1221fa72408acdfdc794',
   [surveyHillsStandalone]:'4243a99cecc902fc6dcde3ccd27b980da3857ee7a3aeedd0247d6e9822362797',
   [lantauHillsStandalone]:'2d41b2e8efa26bc73d3d78ec5280200f2f387a048b5805a7310dc880d20cfc74',
   [taiPoHousingStandalone]:'9a2f1ce11ad00acd423c3146193c5c07e8d44c81faeee79ffad8b6baf8dcde95',
   [eastHousingStandalone]:'628d768d33767b515dba7b1e6dd793ce1e732cc373ebc8efe51ba0905dc8e352',
   [housingStandalone]:'6e8a20d1e85fbbb9a8132e755f2c76592da8fb5057aa0075ad455c1e9aa6ce11',
   [templeStandalone]:'384720c79e1e80b44f2dcfa050b73c53e6ecf843e8335ff6b10bfa47af4111f8',
   '246dee52c6f531c4f7c5ec0390f0dcb9b74b2bdc813c2e1a133877cec7832583':'d6b263a5eb314a9fba63897ced071b6876bc83ed99d8b11cd9902dac6fc868bd',
   '029db604e6ff7518ff7d2f7e9c6efc60f9d031ff8617d5caaadeecb5ecbfd9e6':'bfc8d1e4c02cc1345ab338253371a02d082cfab6b3ee205d107389af36c3b19f',
   'd1006f5e9f871fd8e0e8693998825d74b6886ff07e7b45fc9df0c68587182daa':'7d2641d454f97db616a2855cddc184ec3eab0e6b77295d719d3a6532795ec24f',
   '26c313c1e6809b61854e3d64d38fca3fbf5dcb986ec7af3ddfe20a20fc272ab2':'059f6da10ecf7156815e0cb6760d79926ad70e58484c1d21ff8dbe576044e9ba',
   '595fdc0cbbf6587e3225a53b33ca1c36b38941e23408d729f653b787aef0cd2d':'4d65c7f89688d8cdce7b2521ef18f42c931b17cc030277fce775591cf80003da',
   '89ea8f7af85b0a940f48e23cb5209437850e740ccbf76178cc5131047d56a24c':'e680a94e64eb580d4f73eebe512dfb1504d1e9a195af972728a29d7868bdc40b',
   [polyuStandalone]:'a172ab33b17de6612797533f3450ce9b2e24044e6573336fbacc57de11e562c6',
   [labelsStandalone]:'898ebed4e7f38e316c990d3fc1487cbecc9a65abc1f5854fb6fe4ec9fdddc01a',
   [guideStandalone]:'62124de85bfe6807b133f31ae710c7d4756037fde1757d7745e6bd1ce781d374',
   [bridesPoolStandalone]:'c5454e0399e6f95af727ccd85e2de508c87dd1f9129f1d37bce2612203023643',
   [finderStandalone]:'0f06e81ee902976b0b5f810b38ec4e3688e7dc087f50bd04aca715e5b5457766',
   [memorialStandalone]:'d6313356af6972527b9025f1086537d98b19424443d005e955b971504987e12f',
   [pendingStandalone]:'1464b4a44cdfb0bc505cf4731492022e4ac568e4cefd7308579a3bccb6f40ba9',
   [cuhkStandalone]:'2d40767085a3fb06bd6cf3f0e30e26cf3e38f06754db6bfcad19e40a724721cb',
   [hillsideStandalone]:'8f298ac20289d36294d3fcd7209f4f04900298c6dc7e84665dcd2c64f79f933c',
   [resizeStandalone]:'3f06cce23a0d0e123196a91ca37a78c83936dc38aca6dc1ada605dce7ff9a910',
   [lowerParkStandalone]:'6166d10272691cfb6544319a748abd79cbfc6dfda2af143c39441ccefaa81ee1',
   [moonlitStandalone]:'1bebab04dc1ddbcc75e7094574ed146457a808ee2756bcb3d53ebc5d57670ae3',
   [rescueStandalone]:'0e213927198b5ca4748a23ac915e3fa707beb1d6306e57e54ce6059f4b5c02c4',
   [compassStandalone]:'54d66c7bf752b92b8b7b1d8f18795112c31a4161b3f4a99b23fb342f50127820',
   [wanTsaiStandalone]:'d19e5eb0cc8e38791735d90ed58f19085a6139f535c247de3fe1d78baa29100e',
   [hoiHaStandalone]:'fec9ff6393b7303abf1fb4a6e1fb29040d1c64005b0f6b79926cccd5c8341593',
   [churchStandalone]:'9aa911e9cc0fdadb362b6306d9dd9499fcd9afd80a5d5e6ec1f95586c241fbc0',
   [observatoryStandalone]:'eee99d08c117c61f5a076f4dc6dd8b096bf46a45fe2c7dcf4bcc55c48716e4c0',
   [schoolStandalone]:'3d9c69d0cbbfa2eedb05fc5e1ebd9e757cbb387960014662b84d3d3b603fc1ec',
   [shoreStandalone]:'13a213e5ef320286658c0361969228e24683bd435adf1a374ae7a2c5d493a28a',
   [nightLightsStandalone]:'13a213e5ef320286658c0361969228e24683bd435adf1a374ae7a2c5d493a28a',
   [tramStandalone]:'75bd458fe497ca31e5efd4d0c0564d4f15c0487b2f741827df34a978bde3d393',
   [corridorStandalone]:'5abdc94eba0a4eb1c468069e5765f212a4e7843cb48becd92340ef48c59f41b3',
   [waterlooStandalone]:'455c62d687eecedcf9d2560777eb63f6265018f04cbc35d0b7a2f37a75d7122b',
   d6026912b8f1f5cff785c73a5c98345c3b54a963be6a4ffd131026ef3c713285:'6833fc13642bcc06c78fdd67856285156200b704bc8b3ebea2f1ee92a4e690e0',
   [previous]:classroomZip,
   [latest]:classroomZip,
   [summitStandalone]:classroomZip,
   [followStandalone]:classroomZip,
   [southornStandalone]:classroomZip,
   [choreographyStandalone]:'834e885e05692c0b44468e91bb6da151f6e96583a45d8593a4cf51447dbd58cf',
  };
  assert.ok(Object.hasOwn(pairs,standalone),'unexpected standalone SHA-256');
  assert.equal(classroom,pairs[standalone]);
  if(standalone===remainingShoresStandalone||standalone===yantianStandalone||standalone===surveyHillsStandalone||standalone===lantauHillsStandalone||standalone===taiPoHousingStandalone||standalone===eastHousingStandalone||standalone===housingStandalone||standalone===templeStandalone||standalone==='246dee52c6f531c4f7c5ec0390f0dcb9b74b2bdc813c2e1a133877cec7832583'||standalone==='029db604e6ff7518ff7d2f7e9c6efc60f9d031ff8617d5caaadeecb5ecbfd9e6'||standalone==='d1006f5e9f871fd8e0e8693998825d74b6886ff07e7b45fc9df0c68587182daa'||standalone==='26c313c1e6809b61854e3d64d38fca3fbf5dcb986ec7af3ddfe20a20fc272ab2'||standalone==='595fdc0cbbf6587e3225a53b33ca1c36b38941e23408d729f653b787aef0cd2d'||standalone===polyuStandalone||standalone==='89ea8f7af85b0a940f48e23cb5209437850e740ccbf76178cc5131047d56a24c'){
   const plain=require('./helpers/pre-polyu-guide.cjs').restore('standalone',s(stand));
   assert.equal(sha(plain),labelsStandalone,'Remove only PolyU edits to recover the prior standalone');
  }
  if(standalone===labelsStandalone){
   const history=require('./helpers/pre-cuhk-guide.cjs');
   const previous=history.beforeLabels('standalone',s(stand));
   assert.equal(sha(previous),guideStandalone);
   assert.equal(sha(history('standalone',previous)),bridesPoolStandalone);
  }
  if(standalone===guideStandalone){
   const plain=require('./helpers/pre-cuhk-guide.cjs')('standalone',s(stand));
   assert.equal(sha(plain),bridesPoolStandalone,'Recover the map before the campus guide');
  }
  if(standalone===bridesPoolStandalone){
   const plain=require('./helpers/pre-cuhk-water.cjs').beforeBridesPool('standalone',s(stand));
   assert.equal(sha(plain),finderStandalone,'Remove one exact Bride’s Pool change to recover the prior standalone');
  }
  if(standalone===labelsStandalone||standalone===guideStandalone||standalone===bridesPoolStandalone||standalone===finderStandalone||standalone===memorialStandalone||standalone===pendingStandalone||standalone===cuhkStandalone||standalone===hillsideStandalone||standalone===resizeStandalone||standalone===lowerParkStandalone||standalone===moonlitStandalone||standalone===rescueStandalone||standalone===compassStandalone||standalone===wanTsaiStandalone||standalone===hoiHaStandalone||standalone===churchStandalone||standalone===observatoryStandalone||standalone===schoolStandalone||standalone===shoreStandalone||standalone===nightLightsStandalone||standalone===tramStandalone||standalone===corridorStandalone||standalone===waterlooStandalone||standalone===latest||standalone===summitStandalone||standalone===followStandalone||standalone===southornStandalone||standalone===choreographyStandalone){
   const adapter='// Site-only inspection. The existing map owns place, camera, view preference and history.';
   assert.equal(s(stand).split(adapter).length,2,'exact inspected adapter present once');
   for(const page of ['dist/explore.html','dist/index.html'])
    assert.equal(s(page).split('blue-house-inspector.js?v=8ad6b1940bbc').length,2);
  }
  const outlines=f=>s(f).match(/<svg id="blue-house-survey"[^>]*>(.*?)<\/svg>/)[1];
  assert.equal(outlines(stand),outlines('dist/index.html'));
  assert.match(s(stand),/Blue House building outlines: Hong Kong SAR Government, Lands Department, via the CSDI Portal/);
 }
});
test('Blue House activation moves only its optional SVG; new geometry cannot appear on other bookmarks or in 3D',()=>{
 const css=s('dist/ui.css'),play=s('dist/play.js');assert.match(css,/#blue-house-survey \{ display:none/);assert.match(css,/\[data-north-place="blue-house-wan-chai"\]\[data-orbit="false"\] #blue-house-survey \{ display:inline/);
 assert.match(play,/if\(scene\.dataset\.northPlace==='blue-house-wan-chai'\)return;\s+if\(height<80\)\{requestAnimationFrame\(framePhoneCoast\)/);assert.ok(s('dist/index.html').indexOf('id="regional-traffic"')<s('dist/index.html').indexOf('id="blue-house-survey"'));assert.equal(sha(read('dist/terrain-data.json')),'5614bade31fa5f2b61baebf521fd5d6b1b1126ce68ba901a08fa29f1ec3e1e8c');
});
test('Blue House removes exactly its source changes before historical snapshots; asset versions are current',()=>{
 const hashes={'dist/play.js':'35275f4d445fe551afd238ac1826f04fd84402334250d8e3e223f7f00b50c521','dist/ui.css':'658d13c82e9eb67023460cd834c0ae8143ce3831bb461e1562faa64a516991c9','dist/zh.js':'eb0a79622104cd991d3159830b47a462260f5de165e3d864d790c65c4b9194e1','dist/recreation-sites.js':'d4c9afdcedcf927658960f798893c8dbe1e96007c1daade3024d298db0f36c17'};
 for(const [f,h] of Object.entries(hashes)){assert.equal(sha(require('./helpers/pre-blue-house.cjs').restore(f,s(f))),h);for(const page of ['dist/explore.html','dist/index.html'])assert.ok(s(page).includes(path.basename(f)+'?v='+sha(read(f)).slice(0,12)));}
});
