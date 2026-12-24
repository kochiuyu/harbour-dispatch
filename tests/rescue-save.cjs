'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const read=f=>fs.readFileSync(__dirname+'/../dist/simulations/mountain-rescue/'+f+'.js','utf8');
for(const lang of ['en','zh-HK','zh-CN'])test('Protect shared saves in '+lang,async()=>{
  let slot=null,dialog,restored;
  const status={focus(){}};
  const document={documentElement:{lang},body:{append(el){dialog=el}},
    getElementById:()=>status,createElement:()=>({setAttribute(){},close(){this.open=false},showModal(){this.open=true},
      addEventListener(name,fn){if(name!=='close')this[name]=fn}})};
  const context={window:{},document,localStorage:{getItem:()=>slot,setItem:(k,v)=>{slot=v}},
    RescueClassModel:{check:assert.ok,format:1,replay(){}},LionCopy:{},RescueYearCopy:{},RescueDaysCopy:{},RescueMissionCopy:{}};
  vm.runInNewContext(read('class-copy')+'\n'+read('classroom'),context);
  context.window.RescueClass.mount({kind:'lion',root:{before(){}},pause(){},restore:(_,state)=>{restored=state},save:()=>({log:{}})});
  const click=id=>{
    if(id!=='save')assert.ok(dialog.innerHTML.includes('data-class="'+id+'"'));
    dialog.click({target:{closest:()=>({dataset:{class:id}})}});
    assert.doesNotMatch(dialog.innerHTML,/undefined/);
  };
  click('save');
  const copy=vm.runInNewContext('RescueClassCopy',context);
  for(const [type,kind,key] of [['save','days','openDaysSave'],['save','annual','openAnnualSave'],['report',null,'reportAsSave'],['save','constructor','bad']]){
    const target={id:'class-restore',value:'input',files:[{size:100,text:async()=>JSON.stringify({type,kind,format:1})}]};
    await dialog.change({target});
    assert.equal(target.value,'');
    assert.equal(status.textContent,copy[key][['en','zh-HK','zh-CN'].indexOf(lang)]);
    assert.equal(restored,undefined);
    assert.equal(slot,null);
  }
  const delayed=()=>{
    let resolve;
    const pending=new Promise(done=>{resolve=done});
    const target={id:'class-restore',value:'input',files:[{size:100,text:()=>pending}]};
    const finished=dialog.change({target});
    return async raw=>{resolve(raw);await finished};
  };
  const valid=JSON.stringify({format:1,type:'save',kind:'lion',code:'',state:{log:{shift:3}}});
  const closed=delayed();
  dialog.close();await closed(valid);assert.equal(restored,undefined);
  click('save');
  const old=delayed(),newer=delayed();
  await newer('invalid');await old(valid);
  assert.equal(restored,undefined);
  assert.equal(status.textContent,copy.bad[['en','zh-HK','zh-CN'].indexOf(lang)]);
  const stale=delayed();
  click('slot');
  const savedMessage=status.textContent;
  await stale('invalid');
  assert.equal(status.textContent,savedMessage);
  assert.ok(JSON.parse(slot).savedAt>0);
  const first=slot;
  click('slot');assert.equal(slot,first);
  click('save');assert.equal(slot,first);
  click('slot');slot='{"old":true}';click('replace');
  assert.equal(slot,'{"old":true}');
  click('slot');click('replace');
  assert.equal(JSON.parse(slot).kind,'lion');
  slot=JSON.stringify({...JSON.parse(slot),state:{log:{shift:2}}});
  click('resume');
  assert.equal(restored,undefined);
  assert.ok(dialog.open);
  assert.ok(status.textContent.includes(['untouched','未受影響','未受影响'][['en','zh-HK','zh-CN'].indexOf(lang)]));
  click('resume');
  assert.equal(restored.log.shift,2);
  assert.equal(dialog.open,false);
  click('save');slot=null;click('resume');
  assert.doesNotMatch(dialog.innerHTML,/data-class="resume"/);
  await delayed()(valid);
  assert.equal(restored.log.shift,3);
});
