const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const assets = path.join(__dirname, '../dist/simulations/harbour-air-taxi');
const {priceFlight} = require(path.join(assets, 'market.js'));
const {sceneAt, boardingMinutes, playback} = require(path.join(assets, 'flight-window.js'));
const {flightProfile,journeyCamera,pointOnLeg} = require(path.join(assets, 'airport-map.js'));

const close = (a,b) => assert.ok(Math.abs(a-b)<1e-7,`${a} vs ${b}`);
for (const route of ['SZX','MFM']) {
  test(route+' has a continuous reversible animation clock for both fares and every draw', () => {
    for(const fare of [800,1000]) for(let draw=0;draw<10;draw++){
      const result = priceFlight(route,fare,draw);
      const original = JSON.stringify(result);
      const [out,back] = result.legs;
      const {timeAt,offsetAt,duration} = playback(result.legs);
      const start = out.departure-boardingMinutes;
      assert.equal(duration,30);
      assert.equal(timeAt(-1),start);
      assert.equal(timeAt(duration+1),back.arrival);
      assert.equal(offsetAt(start-1),0);
      assert.equal(offsetAt(back.arrival+1),duration);
      for (const m of [start,out.departure,out.arrival,back.departure,back.arrival]){
        close(timeAt(offsetAt(m)),m);
        const s=offsetAt(m),h=.00001;
        if(s>0 && s<duration){
          const before=(m-timeAt(s-h))/h,after=(timeAt(s+h)-m)/h;
          assert.ok(Math.abs(before-after)<.002, 'no sudden change of clock rate');
        }
      }
      let previous=start;
      for(let i=1;i<=duration*30;i++){
        const s=i/30,minute=timeAt(s);
        assert.ok(Number.isFinite(minute) && minute>previous && minute<=back.arrival);
        if(i%11===0)close(offsetAt(minute),s);
        previous=minute;
      }
      const frame = seconds=>sceneAt(timeAt(seconds),result.legs,flightProfile);
      const touchdown = playback(result.legs).touchdown;
      close(offsetAt(touchdown),28.7);
      assert.equal(frame(28.75).phase,'parked');
      assert.equal(frame(28.65).phase,'landing');
      const moments = [1.7,2.83,5.1,8,13.72,14.25,15.8,18,23,29.8].map(frame);
      for(let j=moments.length-1;j>=0;j--){
        const s=[1.7,2.83,5.1,8,13.72,14.25,15.8,18,23,29.8][j];
        assert.deepEqual(frame(s),moments[j]);
      }
      assert.equal(JSON.stringify(result),original,'seeking must not change the booking or profit');
    }
  });
  for(const draw of [0,9]) {
    test(route+' passengers, rotor spin and cabin door stay in sequence for draw '+draw,()=>{
      const result=priceFlight(route,1000,draw),legs=result.legs;
      const timeline=playback(legs);
      const sample=t=>sceneAt(timeline.timeAt(t),legs,flightProfile);
      let previous=sample(0);
      const phases=[previous.phase];
      assert.equal(previous.power,0);
      assert.equal(previous.onboard,0);
      for(let i=1;i<=timeline.duration*120;i++){
        const f=sample(i/120);
        for(const field of ['door','power','lift','position']){
          if(field==='door' && f.door===undefined)continue;
          assert.ok(f[field]>=0&&f[field]<=1,field);
          assert.ok(Math.abs((f[field]||0)-(previous[field]||0))<.25,field+' jumps');
        }
        assert.ok(f.rotorTime>=previous.rotorTime-1e-8);
        assert.ok(f.rotorTime-previous.rotorTime<.06);
        if(f.door>0){
          assert.equal(f.power,0,'no rotor motion with open door');
          assert.equal(f.lift,0);
        }
        if(f.power>0 && f.walkers.some(p=>p>0&&p<1))assert.fail('rotor motion during boarding');
        if(f.returning)assert.equal(f.onboard,0);
        else if(f.phase==='cruise')assert.equal(f.onboard,result.sold);
        if(phases.at(-1)!==f.phase)phases.push(f.phase);
        previous=f;
      }
      assert.deepEqual(phases,['boardingNow','liftOff','cruise','landing','disembarking',
        'liftOff','cruise','landing','parked']);
      assert.equal(sample(29.45).lift,0);
      assert.equal(sample(29.45).phase,'parked');
      assert.equal(sample(29.45).at,'HKG');
      assert.ok(sample(29.45).power>0&&sample(29.45).power<1);
      assert.equal(previous.onboard,0); assert.equal(previous.power,0);
      assert.equal(previous.at,'HKG');
    });
  }

  test(route+' keeps both tracks and the full aircraft clear of the map controls',()=>{
    const legs=priceFlight(route,800,0).legs;
    const layouts=[[320,214,101],[390,354,90],[667,96,101],[684,214,0],
      [430,390,0],[207,96,0],[260,123,0],[390,140,101],[1100,238,0]];
    for(const [w,h,gutter] of layouts){
      for(const mode of ['2d','3d'])for(let angle=0;angle<360;angle+=30){
        const cam=journeyCamera(w,h,{mode,angle},legs,null,gutter);
        assert.ok(cam.scale>0);
        assert.equal(cam.paths.length,2);
        for (const [j,leg] of legs.entries()){
          for(let i=0;i<=256;i++){
            const p=pointOnLeg(leg,i/256);
            const [x,y]=cam.project(p.x,p.z,p.h);
            const r=mode==='3d'?cam.radius:22;
            const cy=y-cam.offset;
            if(i%8===0){
              close(x,cam.paths[j][i/8][0]);
              close(y,cam.paths[j][i/8][1]);
            }
            if(x-r<gutter||x+r>w-45||cy-r<0||cy+r>h)
              assert.fail([route,mode,w,h,gutter,angle,x,cy,r].join(' '));
          }
        }
      }
    }
  });
}
