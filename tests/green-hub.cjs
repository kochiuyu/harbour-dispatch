const test=require('node:test');
const assert=require('node:assert/strict');
const hub=require('../dist/green-hub.js');
const recreation=require('../dist/recreation-sites.js');
const art=require('../dist/urban-parks.js');
const {phrase}=require('../dist/language.js');
const station=require('../dist/station-areas/station-9-9.json');

test('Green Hub has one multilingual exterior bookmark, with no guessed route',()=>{
  assert.deepEqual(recreation.heritageSites.filter(p=>p.id===hub.id),[hub.place]);
  assert.equal(phrase(hub.place.name,'zh-HK'),'舊大埔警署（綠匯學苑）');
  assert.equal(phrase(hub.place.name,'zh-CN'),'旧大埔警署（绿汇学苑）');
  assert.match(phrase(hub.place.detail,'zh-HK'),/示意/);
  assert.match(phrase(hub.place.detail,'zh-CN'),/示意/);
  const [,,source]=recreation.guides.find(g=>g[0]===hub.id);
  assert.match(source,/amo\.gov\.hk/);
  assert.deepEqual(recreation.guides.find(g=>g[0]===hub.id)[1],[]);
  assert.deepEqual(hub.data[hub.id].lines,[]);
});
test('three surveyed roofs draw as seam-free outlines; illustrative 3D heights stay within bounds',()=>{
  assert.deepEqual(hub.buildings.map(({oid,base,top})=>[oid,base,top]),[[47501,27.9,35],[47570,28.7,34.3],[48229,28,32.9]]);
  const seen=[],roof={};
  art.chart({},(tag,attrs,parent)=>{
    if(attrs['data-roof-plan']===hub.id)seen.push({attrs,parent});
    return {};
  },roof);
  assert.equal(seen.length,3);
  for(const {attrs,parent} of seen){
    assert.equal(parent,roof);
    const {outline}=hub.buildings.find(b=>b.oid===attrs['data-roof-id']);
    assert.equal(attrs.d,'M'+outline.map(([x,z])=>[x.toFixed(1),z.toFixed(1)].join(',')).join('L')+'Z');
  }
  const high=new Map();
  art.parkLandmarks(hub.id,hub.data[hub.id],(points,ink,offset,anchor)=>{
    assert.ok(points.flat().every(Number.isFinite));
    high.set(anchor,Math.max(high.get(anchor)||0,...points.map(p=>p[1])));
  });
  assert.equal(high.size,3);
  for(const b of hub.buildings)assert.ok(Math.abs(high.get(b.anchor)-(b.top-b.base))<.1);
});
test('exactly two matched records are removed and all neighbouring station records stay byte-identical',()=>{
  const actual=hub.withoutGeneric(station);
  const records=s=>{
    const buf=Buffer.from(s,'base64'), rows=[];
    for(let at=0;at<buf.length;){
      const next=at+10+2*buf.readUInt16LE(at+4)+4*buf.readUInt16LE(at+6)+2*buf.readUInt16LE(at+8);
      rows.push(buf.subarray(at,next).toString('hex'));at=next;
    }
    return rows;
  };
  const original=records(station.tiles[4].detail);
  const remaining=records(actual.tiles[4].detail);
  assert.deepEqual(actual.tiles.map((tile,i)=>[tile.bounds,tile.skyline,i===4?null:tile.detail]),station.tiles.map((tile,i)=>[tile.bounds,tile.skyline,i===4?null:tile.detail]));
  const dropped=original.filter(record=>!remaining.includes(record));
  assert.deepEqual(dropped.map(v=>Buffer.from(v,'hex').readUInt16LE(0)).sort((a,b)=>a-b),[151,162]);
  assert.deepEqual(original.filter(record=>!dropped.includes(record)),remaining);
  const paths=p=>p.chart.flatMap(([style,d])=>[...(d.match(/M[^M]+/g)||[])].map(path=>style+' '+path));
  const a=paths(station),b=paths(actual),removed=a.filter(path=>!b.includes(path));
  assert.equal(removed.length,2);
  assert.ok(removed.every(d=>/^shatin-low M-(3586,-1273|3591,-1272)/.test(d)));
  assert.deepEqual(a.filter(path=>!removed.includes(path)),b);
});
test('the third roof replaces only the matching legacy Tai Po terrain record and backdrop subpath',()=>{
  const terrain=require('../dist/terrain-data.json');
  const source=terrain.taiPo[14], updated=hub.withoutLegacyTile(source);
  assert.equal(updated.skyline,source.skyline);
  assert.deepEqual(updated.bounds,source.bounds);
  for(const tile of terrain.taiPo.filter(t=>t!==source))assert.equal(hub.withoutLegacyTile(tile),tile);
  const parse=encoded=>{
    const buf=Buffer.from(encoded,'base64'),out=[];
    for(let at=0;at<buf.length;){
      const h=buf.readUInt16LE(at),rings=buf.readUInt16LE(at+4),n=buf.readUInt16LE(at+6),k=buf.readUInt16LE(at+8);
      const p=at+10+2*rings;
      const points=Array.from({length:n},(_,i)=>[buf.readInt16LE(p+4*i),buf.readInt16LE(p+4*i+2)]);
      const end=p+4*n+2*k;
      out.push({h,points,raw:buf.subarray(at,end).toString('hex')});at=end;
    }
    return out;
  };
  const original=parse(source.detail),after=parse(updated.detail),keys=new Set(after.map(r=>r.raw));
  const removed=original.filter(row=>!keys.has(row.raw));
  assert.equal(removed.length,1);
  assert.equal(removed[0].h,171);
  assert.deepEqual(removed[0].points,[[-3594,-1268],[-3612,-1262],[-3609,-1253],[-3591,-1258]]);
  const surveyed=hub.buildings.find(p=>p.oid===47570).outline.map(p=>p.map(Math.round).join(','));
  assert.ok(removed[0].points.every(p=>surveyed.includes(p.join(','))));
  assert.deepEqual(after,original.filter(row=>row.raw!==removed[0].raw));
  const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
  const input=fs.readFileSync(path.join(__dirname,'../dist/outdoor-data.js'),'utf8');
  const data=vm.runInNewContext(input+';HarbourOutdoorData');
  const subpath='M-3594,-1268l-18,6 3,9 18,-5z';
  assert.equal(data.buildings.filter(([style,d])=>style==='shatin-low'&&d.includes(subpath)).length,1);
  for(const [style,d] of data.buildings)
    assert.equal(hub.withoutLegacyChart(style,d),style==='shatin-low'?d.replace(subpath,''):d);
});
