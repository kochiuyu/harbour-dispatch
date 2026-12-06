const test=require('node:test');
const assert=require('node:assert/strict');
const view=require('../dist/flight-view.js');

test('equal ground distances have equal lengths on wide and tall charts, with reversible pan and zoom',()=>{
  const pose={x:50,y:50,lift:0,zoom:1};
  for(const [w,h] of [[1273,418],[345,473],[870,580],[760,240]]){
    for(const angle of [0,30,90]){
      const map={...pose,zoom:4,angle},frame=view.mapCamera(pose,0,map,w,h);
      const [cx,cy]=frame.project(0,0),e=frame.project(100,0),s=frame.project(0,100);
      assert.deepEqual([cx,cy],[w/2,h/2]);
      const length=p=>Math.hypot(p[0]-cx,p[1]-cy);
      assert.ok(Math.abs(length(e)-length(s))<1e-9);
      assert.ok(Math.abs(length(e)-100*frame.pixelsPerMetre)<1e-9);
      const ground=view.panBy(frame,-23,17);
      const point=[(ground.x-50)*87,(ground.y-50)*58];
      const pixel=frame.project(...point);
      assert.ok(Math.abs(pixel[0]-.73*w)<1e-8 && Math.abs(pixel[1]-.33*h)<1e-8);
      const next=view.mapCamera(pose,0,{...map,zoom:6},w,h),offset=view.panBy(next,23,-17);
      const zoomed=view.mapCamera(pose,0,{...map,zoom:6,x:ground.x+offset.x-next.x,y:ground.y+offset.y-next.y},w,h);
      assert.ok(Math.hypot(...zoomed.project(...point).map((n,i)=>n-pixel[i]))<1e-8);
    }
    const overview=view.mapCamera(pose,0,{...pose,zoom:view.overviewZoom,angle:0},w,h);
    for(const x of [view.bounds.west,view.bounds.east])for(const y of [view.bounds.north,view.bounds.south]){
      const [px,py]=overview.project((x-50)*87,(y-50)*58);
      assert.ok(px>=-1e-8&&px<=w+1e-8&&py>=-1e-8&&py<=h+1e-8);
    }
  }
});
