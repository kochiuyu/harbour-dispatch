const test=require('node:test');
const assert=require('node:assert/strict');
const {stations,lines,routes,served,neighbours,id,places}=require('../dist/mtr-guide.js');
const {phrase}=require('../dist/language.js');

test('the passenger guide includes every published line, station and branch',()=>{
  const roster={
    EAL:'ADM EXC HUH MKK KOT TAW SHT FOT UNI TAP TWO FAN SHS LOW LMC RAC',
    TML:'WKS MOS HEO TSH SHM CIO STW CKT TAW HIK DIH KAT SUW TKW HOM HUH ETS AUS NAC MEF TWW KSR YUL LOP TIS SIH TUM',
    KTL:'WHA HOM YMT MOK PRE SKM KOT LOF WTS DIH CHH KOB NTK KWT LAT YAT TIK',
    TWL:'CEN ADM TST JOR YMT MOK PRE SSP CSW LCK MEF LAK KWF KWH TWH TSW',
    ISL:'KET HKU SYP SHW CEN ADM WAC CAB TIH FOH NOP QUB TAK SWH SKW HFC CHW',
    SIL:'ADM OCP WCH LET SOH',TKL:'NOP QUB YAT TIK TKO HAH POA LHP',
    TCL:'HOK KOW OLY NAC LAK TSY SUN TUC',AEL:'HOK KOW TSY AIR AWE',DRL:'DIS SUN'
  };
  assert.deepEqual(new Set(Object.keys(routes)),new Set(Object.keys(roster)));
  for(const [key,raw] of Object.entries(roster)){
    const codes=raw.split(' ');
    assert.deepEqual(new Set(lines[key].branches.flat()),new Set(codes));
    for(const code of codes){
      const station=stations[code], place=places[id(key,code)];
      assert.equal(place.railStop,code);
      assert.ok(station.point.every(Number.isFinite));
      assert.ok(served[code].includes(key));
      for(const lang of ['zh-HK','zh-CN']){
        assert.notEqual(phrase(station.en,lang),station.en);
        assert.notEqual(phrase(routes[key][0],lang),routes[key][0]);
      }
    }
  }
  assert.equal(Object.keys(stations).length,98);
  assert.deepEqual(new Set(neighbours.EAL.SHS),new Set(['FAN','LOW','LMC']));
  assert.deepEqual(new Set(neighbours.EAL.RAC),new Set(['SHT','UNI']));
  assert.deepEqual(new Set(neighbours.TKL.TKO),new Set(['TIK','HAH','LHP']));
  assert.deepEqual(new Set(served.ADM),new Set(['TWL','ISL','SIL','EAL']));
  assert.equal(id('EAL','UNI'),'university');assert.equal(id('TML','WKS'),'wks');
});

test('mapped entrances, track types and station outlines are valid for the rail overlay',()=>{
  let exits=0,footprints=0;
  for(const station of Object.values(stations)){
    for(const [ref,x,z] of station.exits){
      assert.match(ref,/^[A-Z]\d{0,2}$/);
      assert.ok(Math.hypot(x-station.point[0],z-station.point[1])<1400,station.en+' '+ref);
      exits++;
    }
    if(station.outline){
      for(const ring of station.outline){assert.deepEqual(ring[0],ring.at(-1));assert.ok(ring.length>=4)}
      footprints++;
    }
  }
  assert.ok(exits>=500);assert.ok(footprints>=40);
  for(const [key,line] of Object.entries(lines)){
    assert.ok(line.paths.length);
    for(const [kind,path] of line.paths){
      assert.ok(['tunnel','surface','viaduct'].includes(kind));assert.ok(path.length>=2);
      assert.ok(path.every(p=>p.length===2&&p.every(Number.isFinite)),key);
    }
  }
});
