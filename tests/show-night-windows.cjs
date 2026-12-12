const test=require('node:test');
const assert=require('node:assert/strict');
const art=require('../dist/marine-art.js');
const {data}=require('../dist/marine.js');

test('only harbour hall walls receive night glazing, with panes following the long axis of each segment',()=>{
  for(const id of ['ocean','central','wan-chai','tst','kai-tak']){
    const walls=[];
    art.terminal(id,{
      terrainHeight:()=>.15,
      strips:(rings,emit)=>emit(rings[0].slice(0,4)),
      face(points,ink,tint=1,material=0,facade=false){
        assert.equal(tint,1);
        if(!facade){assert.equal(material,0);return}
        const [[x,y,z],[u,v,w],top,end]=points;
        assert.equal(y,0);assert.equal(v,0);
        assert.ok(top[1]>0&&end[1]===top[1]);
        assert.equal(ink,id==='ocean'?'#76939a':'#547778');
        walls.push([x,z,u,w,material]);
      }
    });
    const expected=[];
    for(const [kind,closed,ring,holes=[]] of data.facilities[id]){
      if(id==='kai-tak'||!closed||!['cruiseHall','hall'].includes(kind))continue;
      for(const loop of [ring,...holes])for(let i=1;i<loop.length;i++){
        // Resolve a diagonal in survey metres, before floating-point world scaling.
        const [x,z]=loop[i-1],[u,w]=loop[i];
        const axis=Math.abs(w-z)>Math.abs(u-x) ? .01 : 0;
        const material=(id==='ocean' ? .26 : .28)+axis;
        expected.push([x*.022,z*.022,u*.022,w*.022,material]);
      }
    }
    assert.deepEqual(walls,expected,id);
  }
});
