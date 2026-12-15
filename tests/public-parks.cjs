const test=require('node:test'), assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path')
const read=n=>fs.readFileSync(path.join(__dirname,'..','dist',n),'utf8')
const guide=read('public-parks/Guide.html'), inventory=read('public-parks/Inventory.csv')
const source=read('campuses.js'), places=JSON.parse(source.split('const GreensTour=(()=>{const places=')[1].split(',sites=')[0])
test('Every district park card opens the approved view in three languages',()=>{
 assert.equal(guide.match(/<section id="d\d+">/g).length,18)
 assert.equal(guide.match(/<article id=/g).length,131)
 assert.equal(Object.keys(places).length,132)
 assert.equal(inventory.trim().split(/\r?\n/).length,165)
 assert.ok(read('Start.html').includes('public-parks/Guide.html'))
 assert.ok(source.includes("guideLink.href='public-parks/Guide.html#'+key"))
 for(const id of Object.keys(places)){
  if(id==='greens')continue
  const card=guide.split('<article id="'+id+'"')[1]?.split('</article>')[0]
  assert.ok(card,id)
  for(const lang of ['en','zh-HK','zh-CN'])assert.ok(card.includes('../explore.html?explore=1&amp;place='+id+'&amp;lang='+lang+'#scene'),id)
  assert.ok(inventory.includes('place='+id+'&lang=en#scene'),id)
 }
})
test('Park models, map controls and overlays use the same selection',()=>{
 assert.ok(read('play.js').includes('...GreensTour.places,'))
 assert.ok(read('harbour-orbit.js').includes('GreensTour.draw('))
 assert.ok(read('ui.css').includes('#greens-tour'))
 assert.ok(places['park'] && places['greens-cwp'])
})
