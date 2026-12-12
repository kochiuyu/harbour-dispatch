const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const source=file=>fs.readFileSync(path.join(__dirname,'../dist',file),'utf8');
const parent=source('simulations/harbour-light-show/performance.js');
const child=source('play.js');

function section(text,start,end){
  const a=text.indexOf(start),b=text.indexOf(end,a);
  assert.ok(a>=0&&b>a,start);
  return text.slice(a,b);
}
function connect(protocol,origin,stageOrigin){
  const outer={},inner={},map={contentWindow:inner};
  const page=vm.runInNewContext(section(parent,'    const localFile =','    function cameraCommand(')+
    '({accept:fromMap,target:origin})',{location:{protocol,origin},map});
  const stage=vm.runInNewContext(section(child,'  const parentOrigin=','  function reportStage(')+
    '({accept:fromShowParent,target:stageOrigin})',{window:{parent:outer,origin:stageOrigin},showStage:true});
  return {outer,inner,map,page,stage};
}
test('local files and embedded maps exchange readiness and camera commands across file origin formats',()=>{
  for(const parentOrigin of ['file://','null'])for(const childOrigin of ['file://','null']){
    const {outer,inner,map,page,stage}=connect('file:',parentOrigin,childOrigin);
    assert.equal(page.target,'*');
    assert.equal(stage.target,'*');
    for(const origin of ['file://','null']){
      assert.equal(page.accept({source:inner,origin}),true);
      assert.equal(stage.accept({source:outer,origin}),true);
      assert.equal(stage.accept({source:{},origin}),false);
    }
    assert.equal(page.accept({source:inner,origin:'https://other.example'}),false);
    assert.equal(stage.accept({source:outer,origin:'https://other.example'}),false);
    map.contentWindow={};
    assert.equal(page.accept({source:inner,origin:childOrigin}),false);
  }
});
test('served previews and the public show still use the exact origin and source window',()=>{
  const url='https://classroom.example';
  const {outer,inner,page,stage}=connect('https:',url,url);
  for(const [receiver,source] of [[page,inner],[stage,outer]]){
    assert.equal(receiver.target,url);
    assert.equal(receiver.accept({source,origin:url}),true);
    assert.equal(receiver.accept({source:{},origin:url}),false);
    for(const origin of ['file://','null','https://other.example'])
      assert.equal(receiver.accept({source,origin}),false);
  }
});
test('a slow stage can become ready after the timer and a stale frame cannot switch it back',()=>{
  const messages=[],modes=[],first={},second={};
  let onMessage,timer;
  const map={contentWindow:first};
  const context={map,location:{origin:'file://',protocol:'file:'},
    document:{getElementById:()=>({textContent:'"offline stage"'})},
    window:{addEventListener:(name,handler)=>{onMessage=handler}},
    retry:{addEventListener(){}},clearTimeout(){},setTimeout(fn){timer=fn},
    extraViews:['yacht'],viewpoint:'avenue',dragMode:'orbit',display:'loading',
    setDisplay:mode=>{context.display=mode;modes.push(mode)},cameraCommand:c=>messages.push(c)};
  vm.runInNewContext(section(parent,'    const localFile =','    function cameraCommand(')+
    section(parent,'    let timeout;','    function selectNight()')+'loadMap()',context);
  assert.equal(map.srcdoc,'offline stage');
  timer();
  assert.deepEqual(modes,['slow']);
  const report=(source,available)=>onMessage({origin:'null',source,
    data:{type:'harbour-show-display',available,viewpoints:['yacht']}});
  report(first,true);
  assert.deepEqual(messages,['preset','orbit']);
  map.contentWindow=second;
  report(first,false);
  assert.deepEqual(modes,['slow','3d']);
  report(second,false);
  assert.deepEqual(modes,['slow','3d','diagram']);
});
