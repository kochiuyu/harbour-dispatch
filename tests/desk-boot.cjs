const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');

const dist=path.join(__dirname,'../dist');
const page=fs.readFileSync(path.join(dist,'index.html'),'utf8');
const scripts=[...page.matchAll(/<script src="([^"?]+)/g)].map(match=>match[1]);

function bootDesk(storage, query=''){
  const byId=new Map();
  const voidTags=new Set('area base br col embed hr img input link meta param source track wbr'.split(' '));
  function element(tag){
    const node={
      tagName:String(tag||'div').toUpperCase(),
      nodeType:1,
      namespaceURI:tag==='svg'||tag==='path'||tag==='g'||tag==='use'||tag==='circle'||tag==='text'||tag==='defs'?'http://www.w3.org/2000/svg':'http://www.w3.org/1999/xhtml',
      children:[],
      style:{setProperty(name,value){this[name]=value},removeProperty(name){delete this[name]}},
      dataset:{},
      attributes:{},
      parentElement:null,
      textContent:'',
      innerHTML:'',
      value:'',
      hidden:false,
      disabled:false,
      open:false,
      lang:'',
      tabIndex:0,
      classList:null,
      setAttribute(name,value){
        this.attributes[name]=String(value);
        if(name==='id'){this.id=String(value);byId.set(this.id,this)}
        if(name==='class')this.className=String(value);
        if(name.startsWith('data-')){
          const key=name.slice(5).replace(/-([a-z])/g,(_,letter)=>letter.toUpperCase());
          this.dataset[key]=String(value);
        }
      },
      getAttribute(name){return Object.hasOwn(this.attributes,name)?this.attributes[name]:null},
      hasAttribute(name){return Object.hasOwn(this.attributes,name)},
      removeAttribute(name){delete this.attributes[name]},
      cloneNode(deep=false){
        const copy=element(tag);
        for(const [key,value] of Object.entries(this.attributes))copy.attributes[key]=value;
        Object.assign(copy.style,this.style);
        Object.assign(copy.dataset,this.dataset);
        if(deep)for(const child of this.children)copy.appendChild(child.cloneNode(true));
        return copy;
      },
      appendChild(child){return this.insertBefore(child,null)},
      prepend(child){this.insertBefore(child,this.children[0]||null);return child},
      append(...nodes){for(const child of nodes)if(child&&typeof child==='object')this.appendChild(child)},
      insertBefore(child,ref){
        if(child?.nodeType===11){
          for(const item of [...child.children])this.insertBefore(item,ref);
          child.children.length=0;
          return child;
        }
        if(child.parentElement){
          const old=child.parentElement.children,at=old.indexOf(child);
          if(at>=0)old.splice(at,1);
        }
        const at=ref?this.children.indexOf(ref):this.children.length;
        this.children.splice(at<0?this.children.length:at,0,child);
        child.parentElement=this;
        return child;
      },
      replaceChildren(...nodes){this.children.length=0;this.append(...nodes)},
      replaceWith(...nodes){
        const parent=this.parentElement;
        if(!parent)return;
        const at=parent.children.indexOf(this);
        const flat=nodes.flatMap(item=>item?.nodeType===11?[...item.children]:[item]);
        parent.children.splice(at,1,...flat);
        for(const item of flat)item.parentElement=parent;
      },
      after(...nodes){
        const parent=this.parentElement;
        if(!parent)return;
        for(const child of nodes.reverse()){
          const next=parent.children[parent.children.indexOf(this)+1]||null;
          if(next!==child)parent.insertBefore(child,next);
          if(child.id)byId.set(child.id,child);
        }
      },
      get selectedOptions(){return this.querySelectorAll('option').filter(o=>o.value===this.value)},
      before(...nodes){
        const parent=this.parentElement;
        if(!parent)return;
        const at=parent.children.indexOf(this);
        const flat=nodes.flatMap(item=>item?.nodeType===11?[...item.children]:[item]);
        parent.children.splice(at,0,...flat);
        for(const item of flat)item.parentElement=parent;
      },
      remove(){const parent=this.parentElement;if(parent)parent.children.splice(parent.children.indexOf(this),1);this.parentElement=null},
      addEventListener(){},
      removeEventListener(){},
      dispatchEvent(){return true},
      focus(){},
      scrollIntoView(){},
      animate(){return {cancel(){}}},
      getContext(kind){
        if(kind==='webgl'||kind==='webgl2')return null;
        return {font:'',measureText:()=>({width:48})};
      },
      getBoundingClientRect(){return {x:0,y:0,width:900,height:600,top:0,left:0,right:900,bottom:600}},
      querySelector(selector){return queryAll(this,selector)[0]||null},
      querySelectorAll(selector){return queryAll(this,selector)},
      matches(selector){return selector.split(',').some(part=>matchOne(this,part.trim()))},
      closest(selector){let current=this;while(current){if(current.matches?.(selector))return current;current=current.parentElement}return null},
      contains(other){let current=other;while(current){if(current===this)return true;current=current.parentElement}return false}
    };
    node.childNodes=node.children;
    Object.defineProperty(node,'parentNode',{get(){return node.parentElement}});
    Object.defineProperty(node,'firstElementChild',{get(){return node.children.find(child=>child.nodeType===1)||null}});
    Object.defineProperty(node,'childElementCount',{get(){return node.children.length}});
    Object.defineProperty(node,'label',{get(){return node.getAttribute('label')},set(value){node.setAttribute('label',value)}});
    node.classList={
      contains(name){return (node.getAttribute('class')||'').split(/\s+/).includes(name)},
      add(name){const names=new Set((node.getAttribute('class')||'').split(/\s+/).filter(Boolean));names.add(name);node.setAttribute('class',[...names].join(' '))},
      remove(name){node.setAttribute('class',(node.getAttribute('class')||'').split(/\s+/).filter(item=>item&&item!==name).join(' '))},
      toggle(){}
    };
    return node;
  }
  function matchOne(node,selector){
    if(!selector||!node?.tagName)return false;
    if(selector.startsWith('.'))return selector.slice(1).split('.').every(name=>node.classList.contains(name));
    if(selector.startsWith('#'))return node.id===selector.slice(1);
    const attribute=/^([a-zA-Z0-9:-]+)?\[([\w:-]+)(?:="([^"]*)")?\]$/.exec(selector);
    if(attribute){
      const [,tag,name,value]=attribute;
      if(tag&&node.tagName!==tag.toUpperCase())return false;
      if(!node.hasAttribute(name))return false;
      return value===undefined||node.getAttribute(name)===value;
    }
    return /^\w+$/.test(selector)&&node.tagName===selector.toUpperCase();
  }
  function queryAll(root,selector){
    const found=[];
    (function walk(node){
      for(const child of node.children||[]){
        if(child.matches?.(selector))found.push(child);
        walk(child);
      }
    })(root);
    return found;
  }
  function parseAttributes(source){
    const values=[];
    const pattern=/([^\s=\/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
    let found;
    while((found=pattern.exec(source)))values.push([found[1],found[2]??found[3]??found[4]??'']);
    return values;
  }
  const root=element('html');
  const stack=[root];
  let cursor=0;
  while(cursor<page.length){
    if(page.startsWith('<!--',cursor)){
      const end=page.indexOf('-->',cursor);
      cursor=end<0?page.length:end+3;
      continue;
    }
    if(page[cursor]!=='<'){
      const next=page.indexOf('<',cursor);
      cursor=next<0?page.length:next;
      continue;
    }
    if(page.startsWith('</',cursor)){
      const found=/^<\/([a-zA-Z0-9:-]+)\s*>/.exec(page.slice(cursor));
      if(!found){cursor++;continue}
      cursor+=found[0].length;
      const tag=found[1].toUpperCase();
      for(let index=stack.length-1;index>0;index--)if(stack[index].tagName===tag){stack.length=index;break}
      continue;
    }
    const found=/^<([a-zA-Z0-9:-]+)([^>]*?)(\/?)>/.exec(page.slice(cursor));
    if(!found){cursor++;continue}
    cursor+=found[0].length;
    const tag=found[1].toLowerCase();
    const node=element(tag);
    for(const [name,value] of parseAttributes(found[2]))node.setAttribute(name,value);
    if(node.hasAttribute('lang'))node.lang=node.getAttribute('lang');
    stack.at(-1).appendChild(node);
    const closed=found[3]==='/'||voidTags.has(tag);
    if(closed)continue;
    stack.push(node);
    if(tag==='script'||tag==='style'){
      const rest=page.slice(cursor);
      const close=new RegExp('</'+tag+'\\s*>','i').exec(rest);
      if(close){
        node.textContent=rest.slice(0,close.index);
        cursor+=close.index+close[0].length;
        stack.pop();
      }
    }
  }
  const document={
    documentElement:root,
    body:root.querySelector('body'),
    head:root.querySelector('head'),
    hidden:false,
    activeElement:null,
    getElementById:id=>byId.get(id)||null,
    createElement:tag=>element(tag),
    createElementNS:(ns,tag)=>{const node=element(tag);node.namespaceURI=ns;return node},
    createDocumentFragment(){const fragment=element('#fragment');fragment.nodeType=11;return fragment},
    querySelector:selector=>root.querySelector(selector),
    querySelectorAll:selector=>root.querySelectorAll(selector),
    addEventListener(){},
    removeEventListener(){}
  };
  const store=new Map(Object.entries(storage||{}));
  const shiftAccess=[];
  const sandbox={
    document,
    localStorage:{
      getItem(key){
        if(key==='harbour.dispatch.network.v1')shiftAccess.push('read');
        return store.has(key)?store.get(key):null;
      },
      setItem(key,value){
        if(key==='harbour.dispatch.network.v1')shiftAccess.push('write');
        store.set(key,String(value));
      },
      removeItem:key=>store.delete(key)
    },
    navigator:{language:'en',languages:['en'],userAgent:'node'},
    performance:{now:()=>0},
    location:new URL('https://example.test/harbour-dispatch/dist/'+query),
    history:{replaceState(){}},
    matchMedia:query=>({matches:String(query).includes('reduce'),addEventListener(){},removeEventListener(){}}),
    Option:function Option(text,value){
      const option=document.createElement('option');
      option.textContent=text==null?'':String(text);
      option.value=value==null?'':String(value);
      option.setAttribute('value',option.value);
      return option;
    },
    Event:class Event{constructor(type){this.type=type}},
    Node:{ELEMENT_NODE:1,TEXT_NODE:3,DOCUMENT_FRAGMENT_NODE:11},
    MutationObserver:class{observe(){}disconnect(){}},
    requestAnimationFrame:()=>0,
    cancelAnimationFrame(){},
    setTimeout:()=>0,
    clearTimeout(){},
    fetch:async()=>({ok:false,json:async()=>({})}),
    atob:value=>Buffer.from(value,'base64').toString('binary'),
    btoa:value=>Buffer.from(value,'binary').toString('base64'),
    console,
    URL,
    URLSearchParams
  };
  sandbox.window=sandbox;
  sandbox.globalThis=sandbox;
  const context=vm.createContext(sandbox);
  for(const name of scripts){
    try{
      vm.runInContext(fs.readFileSync(path.join(dist,name),'utf8'),context,{filename:name});
    }catch(error){
      error.message=name+': '+error.message;
      throw error;
    }
  }
  const read=id=>document.getElementById(id);
  if(root.dataset.page==='explorer'){
    const initial=read('scene').dataset.northPlace;
    const day=read('map-day'),night=read('map-night');
    assert.equal(read('explorer-lighting').hidden,false);
    const chartView=read('flight-world').style.transform;
    const labels=read('map-labels'),scene=read('scene');
    assert.equal(scene.dataset.placeLabels,'off');
    assert.equal(read('explorer-views').hidden,false);
    labels.onclick();
    assert.equal(labels.getAttribute('aria-pressed'),'true');
    assert.equal(scene.dataset.placeLabels,'on');
    assert.equal(read('flight-world').style.transform,chartView);
    assert.equal(scene.dataset.northPlace,initial);
    labels.onclick();
    assert.equal(labels.getAttribute('aria-pressed'),'false');
    night.onclick();
    assert.equal(night.getAttribute('aria-pressed'),'true');
    assert.equal(day.getAttribute('aria-pressed'),'false');
    assert.equal(read('scene').dataset.northPlace,initial);
    assert.equal(read('flight-world').style.transform,chartView);
    day.onclick();
    assert.equal(night.getAttribute('aria-pressed'),'false');
    assert.equal(day.getAttribute('aria-pressed'),'true');
    assert.equal(read('scene').dataset.northPlace,initial);
    read('peak-panorama').onclick();
    assert.equal(scene.dataset.northPlace,'peak-harbour-panorama');
    assert.equal(night.getAttribute('aria-pressed'),'true');
    assert.equal(scene.dataset.placeLabels,'off');
    read('map-reset').onclick();
    return {initial,reset:read('scene').dataset.northPlace,shiftAccess,exploreOpen:read('explore-hong-kong').open};
  }
  return {
    clock:read('clock').textContent,
    served:read('served').textContent,
    ontime:read('ontime').textContent,
    profit:read('profit').textContent,
    title:read('desk-title').textContent,
    radio:read('radio').textContent,
    orders:read('orders').innerHTML,
    choices:read('routes').innerHTML,
    packing:read('packing-board').innerHTML,
    receipt:read('delivery-slip').hidden?'':read('delivery-slip').innerHTML,
    exploreOpen:read('explore-hong-kong').open
  };
}

test('a fresh desk fills the clock, title and order book',()=>{
  const desk=bootDesk();
  assert.equal(desk.clock,'12:00');
  assert.equal(desk.served,'0 / 4');
  assert.equal(desk.ontime,'—');
  assert.equal(desk.profit,'HK$0');
  assert.equal(desk.title,'Choose your move');
  assert.match(desk.radio,/One lunch is ready now/);
  assert.match(desk.orders,/Char siu rice/);
  assert.match(desk.orders,/Ma On Shan/);
  assert.match(desk.orders,/Ready/);
  assert.equal(desk.exploreOpen,false);
});

test('Map Explorer opens a deep link and resets to all Hong Kong without accessing dispatch progress',()=>{
  const storage={'harbour.dispatch.network.v1':'saved dispatch progress'};
  for(const [place,initial] of [['outdoor-lion-rock-country-park','outdoor-lion-rock-country-park'],['missing','hong-kong'],['peak-harbour-panorama','peak-harbour-panorama'],['bank-of-china-tower','bank-of-china-tower'],['hsbc-main-building','hsbc-main-building']]){
    assert.deepEqual(bootDesk(storage,'?explore=1&place='+place),{initial,reset:'hong-kong',shiftAccess:[],exploreOpen:true});
  }
  assert.match(fs.readFileSync(path.join(dist,'simulations/index.html'),'utf8'), /href="\.\.\/explore\.html"/);
  const explorer=fs.readFileSync(path.join(dist,'explore.html'),'utf8');
  assert.match(explorer, /data-page="explorer"/);
  assert.doesNotMatch(explorer, /id="desk-title"|id="challenge-mode"|id="order-book"/);
});

test('a saved story book still reaches the dispatch board',()=>{
  const saved=JSON.stringify({
    mode:'split',
    story:'split',
    actions:{split:['wait']},
    best:{practice:{stars:3,profit:90}},
    camera:'follow'
  });
  const desk=bootDesk({'harbour.dispatch.network.v1':saved});
  assert.equal(desk.clock,'12:02');
  assert.equal(desk.title,'Choose your move');
  assert.match(desk.orders,/Char siu rice/);
  assert.match(desk.orders,/Picnic for two/);
  assert.equal(desk.exploreOpen,false);
});

test('the wait forecast prices a later flight and matches its delivery receipt',()=>{
  const opening=bootDesk();
  const [send,wait]=opening.choices.split('data-route="wait"');
  assert.match(send,/HK\$11/);
  assert.match(wait,/If you dispatch at 12:02/);
  assert.match(wait,/HK\$39/);
  assert.match(opening.packing,/Ready now.*Char siu rice.*12:02.*Egg tart box/);
  const after=bootDesk({'harbour.dispatch.network.v1':JSON.stringify({
    mode:'practice',actions:{practice:['wait','ma']}
  })});
  assert.match(after.receipt,/HK\$39/);
  assert.match(after.receipt,/2 \/ 2/);
  assert.equal(after.clock,'12:14');
});
