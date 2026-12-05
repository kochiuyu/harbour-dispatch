const {test}=require('node:test');
const assert=require('node:assert/strict');
const {buildings,neighbourhoods,campusPhotos,shaTin,northernBuildings}=require('../dist/terrain-data.json');

function checkBuildings(encoded,tile,visit,maxStyle=3){
  const bytes=Buffer.from(encoded,'base64');
  let offset=0,count=0;
  function next(){const value=bytes.readInt16LE(offset);offset+=2;return value}
  while(offset<bytes.length){
    const height=next(),style=next(),rings=next(),points=next(),indices=next();
    assert.ok(height>0&&style>=0&&style<=maxStyle&&rings>0&&points>=3);
    const lengths=Array.from({length:rings},next);
    assert.ok(lengths.every(n=>n>=3));
    assert.equal(lengths.reduce((sum,n)=>sum+n,0),points);
    const coords=Array.from({length:points},()=>[next(),next()]);
    if(visit)visit(coords,height/10,style,rings);
    if(tile){
      // The outer ring determines the tile. Courtyard vertices do not affect it.
      const firstRing=coords.slice(0,lengths[0]);
      const centre=firstRing.reduce(([x,z],p)=>[x+p[0]/firstRing.length,z+p[1]/firstRing.length],[0,0]);
      assert.ok(Math.abs(centre[0]-tile.x)<=375.001 && Math.abs(centre[1]-tile.z)<=375.001);
    }
    assert.ok(indices>0&&indices%3===0);
    for(let i=0;i<indices;i++){const index=next();assert.ok(index>=0&&index<points)}
    count++;
  }
  assert.equal(offset,bytes.length);
  return count;
}
test('both scales of mapped buildings have closed wall rings and valid roof triangles',()=>{
  // Tai Po, the Pak Shek Kok gap and Ma On Shan town now use surveyed tiles, so fewer coarse OSM roofs remain here.
  assert.ok(checkBuildings(buildings)>650);
  const count=neighbourhoods.reduce((n,tile)=>n+checkBuildings(tile.buildings,tile),0);
  assert.ok(neighbourhoods.length>50 && count>1500);
});

test('Sha Tin skyline and close-up footprints stay within their draw bounds and cover the landmark views',()=>{
  const targets=[[-113,5385,60],[-187,3779,95],[56,3780,25]];
  const hits=targets.map(()=>0);
  let skyline=0,detail=0;
  for(const tile of shaTin){
    const [left,top,right,bottom,maxY]=tile.bounds;
    for(const layer of ['skyline','detail']){
      const n=checkBuildings(tile[layer],tile,(points,height)=>{
        assert.ok(points.every(([x,z])=>x>=left&&x<=right&&z>=top&&z<=bottom));
        assert.ok(maxY>=height*.022);
        if(layer==='skyline')targets.forEach(([x,z,minHeight],i)=>{
          if(height>=minHeight && points.some(([px,pz])=>Math.hypot(x-px,z-pz)<240))hits[i]++;
        });
      });
      if(layer==='skyline')skyline+=n;else detail+=n;
    }
  }
  assert.ok(skyline>0 && detail>0);
  assert.ok(hits.every(n=>n>0),'surveyed buildings should appear at all three Sha Tin places');
});

test('campus photographs cover their landmarks in the projected scene coordinates',()=>{
  for(const [name,east,south] of [['science',694.3,961.6],['cuhk',191,1742]]){
    const [x,z,width,depth]=campusPhotos[name];
    const u=(.022*east-x)/width,v=(.022*south-z)/depth;
    assert.ok(u>.12 && u<.88 && v>.12 && v<.88);
  }
});

test('northern town meshes have valid roofs on both sides of the Sheung Shui to Sha Tau Kok corridor',()=>{
  const totals={west:0,east:0};
  for(const tile of northernBuildings){
    const group=tile.x<0?'west':'east';
    for(const name of ['detail','skyline'])totals[group]+=checkBuildings(tile[name],tile);
  }
  assert.ok(totals.west>0 && totals.east>0);
});

test('CBD chart and survey meshes include waterfront towers and the adjoining island landmarks',()=>{
  const {tiles,chart}=require('../dist/cbd-buildings.json');
  const targets=[[-4658,16600,350,4],[-4068,17297,90],[-3189,17182,300,6],[853,16349,180,14],
    [-3739,15299,90],[-4560,14598,400,12],[444,12768,95],[2136,13603,105],
    [-2131,17209,140,13],[-2456,18072,35]];
  const found=new Set();let rings=0,braced=0;
  for(const tile of tiles){
    for(const layer of ['skyline','detail'])checkBuildings(tile[layer],tile,(points,height,style,count)=>{
      rings+=count;
      if(style===5)braced++;
      const [left,top,right,bottom,maxY]=tile.bounds;
      assert.ok(points.every(([x,z])=>x>=left&&x<=right&&z>=top&&z<=bottom));
      assert.ok(height*.022<=maxY);
      targets.forEach(([x,z,min,material],i)=>{
        if(height>=min&&(material===undefined||style===material)&&points.some(([px,pz])=>Math.hypot(x-px,z-pz)<220))found.add(i);
      });
    },17);
  }
  assert.equal(found.size,targets.length);
  assert.ok(braced>0 && rings>6000);
  assert.equal(chart.reduce((n,[,d])=>n+(d.match(/M/g)||[]).length,0),rings);
});

test('airport, island and Kowloon landmarks retain their surveyed roofs in both maps',()=>{
  const regions=[
    ['airport',100,[[-27789,13252,7],[-27403,13118,7],[-29545,13834,7],[-26911,12589,null]]],
    ['kowloon',6000,[[-3708,12886,2],[-4606,11528,null],[-3636,13598,null],[-2312,14815,9],[-733,12511,8],[-1616,11738,null]]],
    ['island',4500,[[-1650,16906,null],[-7619,19285,10],[-477,15647,null],[-7520,16511,null],[-5568,20726,null]]]
  ];
  for(const [name,minimum,targets] of regions){
    const {tiles,chart}=require('../dist/'+name+'-buildings.json');
    let footprints=0,rings=0;const found=new Set();
    for(const tile of tiles)for(const layer of ['skyline','detail']){
      footprints+=checkBuildings(tile[layer],tile,(points,height,style,count)=>{
        rings+=count;
        const [l,t,r,b,maxY]=tile.bounds;
        assert.ok(height*.022<=maxY&&points.every(([x,z])=>x>=l&&x<=r&&z>=t&&z<=b));
        targets.forEach(([x,z,s],i)=>{
          if((s===null||s===style)&&points.some(([px,pz])=>Math.hypot(x-px,z-pz)<210))found.add(i);
        });
      },14);
    }
    assert.equal(found.size,targets.length,name);
    assert.ok(footprints>=minimum,name);
    assert.equal(rings,chart.reduce((n,[,d])=>n+(d.match(/M/g)||[]).length,0));
  }
});
