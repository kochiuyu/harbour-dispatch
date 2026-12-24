'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const read=f=>fs.readFileSync(__dirname+'/../dist/simulations/mountain-rescue/'+f+'.js','utf8');
for(const lang of ['en','zh-HK','zh-CN'])test('Protect shared saves in '+lang,()=>{
  let slot=null,dialog;
  const status={focus(){}};
  const document={documentElement:{lang},body:{append(el){dialog=el}},
    getElementById:()=>status,createElement:()=>({setAttribute(){},showModal(){this.open=true},
      addEventListener(name,fn){this[name]=fn}})};
  const context={window:{},document,localStorage:{getItem:()=>slot,setItem:(k,v)=>{slot=v}},
    RescueClassModel:{format:1,replay(){}},LionCopy:{},RescueYearCopy:{},RescueDaysCopy:{},RescueMissionCopy:{}};
  vm.runInNewContext(read('class-copy')+'\n'+read('classroom'),context);
  context.window.RescueClass.mount({kind:'lion',root:{before(){}},pause(){},save:()=>({log:{}})});
  const click=id=>{
    if(id!=='save')assert.ok(dialog.innerHTML.includes('data-class="'+id+'"'));
    dialog.click({target:{closest:()=>({dataset:{class:id}})}});
    assert.doesNotMatch(dialog.innerHTML,/undefined/);
  };
  click('save');click('slot');
  assert.ok(JSON.parse(slot).savedAt>0);
  const first=slot;
  click('slot');assert.equal(slot,first);
  click('save');assert.equal(slot,first);
  click('slot');slot='{"old":true}';click('replace');
  assert.equal(slot,'{"old":true}');
  click('slot');click('replace');
  assert.equal(JSON.parse(slot).kind,'lion');
});
