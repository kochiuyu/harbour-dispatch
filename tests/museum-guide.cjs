const test=require('node:test'), assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const read=n=>fs.readFileSync(path.join(__dirname,'..','dist',n),'utf8')
const guide=read('museums/Guide.html'), inventory=read('museums/Inventory.csv')
const source=read('campuses.js'), places=JSON.parse(source.split('const MuseumTour=(()=>{const places=')[1].split(',sites=')[0])
test('Every district museum card opens the approved view in three languages',()=>{
 assert.equal(guide.match(/<section id="d\d+">/g).length,18)
 assert.equal(guide.match(/<article id=/g).length,138)
 assert.equal(Object.keys(places).length,139)
 assert.equal(inventory.trim().split(/\r?\n/).length,159)
 assert.ok(read('Start.html').includes('museums/Guide.html'))
 assert.ok(source.includes("guideLink.href='museums/Guide.html#'+key"))
 for(const id of Object.keys(places)){
  if(id==='museum')continue
  const card=guide.split('<article id="'+id+'"')[1]?.split('</article>')[0]
  assert.ok(card,id)
  for(const lang of ['en','zh-HK','zh-CN'])assert.ok(card.includes('../explore.html?explore=1&amp;place='+id+'&amp;lang='+lang+'#scene'),id)
  assert.ok(inventory.includes('place='+id+'&lang=en#scene'),id)
 }
})
test('Museum models, map controls and overlays use the same selection',()=>{
 assert.ok(read('play.js').includes('...MuseumTour.places,'))
 assert.ok(read('harbour-orbit.js').includes('MuseumTour.draw('))
 assert.ok(read('ui.css').includes('#museum-tour'))
 assert.equal(places['museum-space'].name,'Hong Kong Space Museum')
 assert.equal(places['museum-palace'].name,'Hong Kong Palace Museum')
 assert.ok(places['cuhk-art-museum']&&places['kom-tong-hall'])
})

