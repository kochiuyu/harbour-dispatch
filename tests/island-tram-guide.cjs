'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const G=require('../dist/transit-guide.js');
test('HK Island tram guide preserves all official platforms, direction order and deep links',()=>{
  const {stops,routes}=G.tramAtlas;
  assert.equal(Object.keys(stops).length,119);
  assert.equal(routes.length,12);
  assert.equal(routes.flatMap(p=>p[1]).length,427);
  assert.deepEqual(new Set(routes.flatMap(p=>p[1])),new Set(Object.keys(stops).filter(i=>!['D94','D97'].includes(i))));
  const links=new Set();
  for(const [route,order] of routes){
    assert.equal(order.length,new Set(order).size);
    for(const id of order){
      const link=G.tramId(route,id);
      assert.ok(!links.has(link));
      links.add(link);
      const [x,z]=G.tramPoint(id),p=G.places[link],s=stops[id];
      assert.equal(p.tramRoute,route);
      assert.equal(p.tramStop,id);
      assert.ok(p.tramGuide&&p.mode==='tram');
      assert.equal(p.x,50+x/87);
      assert.equal(p.y,50+z/58);
      assert.ok(/[一-龯]/.test(s[1])&&/[一-龯]/.test(s[2]));
    }
  }
  assert.equal(G.tramRouteLabel('4007/1',0),'Shau Kei Wan → Kennedy Town');
  assert.equal(G.tramRouteLabel('4007/2',1),'堅尼地城 → 筲箕灣');
  assert.deepEqual(routes.slice(-2).map(x=>x[1].length),[54,51]);
  assert.ok(Math.abs(G.tramPoint('99310')[0]-2653.1042746)<1e-6);
  assert.equal(G.tramStopLabel('99101',0),'Chai Wan Road · 02W');
  assert.notEqual(G.tramId(null,'99302'),G.tramId(null,'99309'));
  assert.match(G.tramStopLabel('99302',0),/ · 106$/);
  assert.equal(G.tramStopLabel('99309',0),'Morrison Hill Road · 111');
  for(const [id,code] of Object.entries({99306:'112',99311:'67E',99237:'69E',D94:'94W',D97:'97E'}))assert.ok(G.tramStopLabel(id,0).endsWith(' · '+code));
  assert.match(G.tramStopLabel('99252',0),/^Tai On Street/);
  assert.ok(G.places['transit-tram']);
});

test('Island Finder keeps stop, direction and trilingual names readable and turns rail stripes off',()=>{
  const nodes={},observers=[];
  class Element{
    constructor(tag,text='',value=''){
      Object.assign(this,{tag,textContent:text,value,children:[],attributes:{},dataset:{},style:{},hidden:false});
    }
    setAttribute(k,v){
      this.attributes[k]=String(v);
      if(k.startsWith('data-'))this.dataset[k.slice(5).replace(/-([a-z])/g,(_,s)=>s.toUpperCase())]=v;
    }
    removeAttribute(k){delete this.attributes[k]}
    append(...nodes){for(const n of nodes){n.parentElement=this;this.children.push(n)}}
    remove(){const root=this.parentElement;if(root)root.children=root.children.filter(n=>n!==this);this.parentElement=null}
    insertBefore(node){this.append(node)}
    replaceChildren(){this.children=[]}
    getComputedTextLength(){return this.textContent.length*7}
    focus(){this.focused=true}
    querySelector(s){
      const field=s.match(/data-tram-field="(\w+)"/)?.[1];
      for(const el of this.children){
        if(field===el.dataset?.tramField&&field||s===el.tag)return el;
        const child=el.querySelector?.(s);
        if(child)return child;
      }
      return null;
    }
  }
  for(const id of ['transit-guide','transit-overlay','scene','place-marker'])nodes[id]=new Element(id);
  nodes['place-marker'].append(new Element('span'));
  const finder=new Element('select'),html=new Element('html');
  html.lang='en';finder.parentNode=new Element('div');
  const save=Object.fromEntries(['document','Option','MutationObserver'].map(k=>[k,global[k]]));
  Object.assign(global,{
    document:{body:new Element("body"),documentElement:html,getElementById:id=>nodes[id],createElement:tag=>new Element(tag),
      createElementNS:(_ns,tag)=>new Element(tag),createTextNode:text=>new Element('#text',text)},
    Option:class extends Element{constructor(text,value){super('option',text,value)}},
    MutationObserver:class{constructor(f){observers.push(f)}observe(){}}
  });
  try{
    let view;
    function jump(id){nodes.scene.dataset.northPlace=id;view.show(G.places[id])}
    view=G.init(finder,jump);
    const route='4007/1',first=G.tramAtlas.routes.find(x=>x[0]===route)[1][0];
    jump(G.tramId(route,first));
    assert.equal(finder.value,G.tramId(route,first));
    assert.equal(nodes['transit-guide'].querySelector('[data-tram-field="route"]').children.length,13);
    assert.equal(nodes['transit-guide'].querySelector('[data-tram-field="stop"]').children.length,55);
    assert.equal(nodes['transit-guide'].children.find(x=>x.textContent==='Previous stop').disabled,true);
    assert.equal(nodes['transit-overlay'].children.filter(x=>x.attributes.class==='service-stop').length,54);
    assert.ok(!nodes['transit-overlay'].children.some(x=>/^service-track/.test(x.attributes.class||'')));
    assert.ok(!nodes['transit-overlay'].children.some(x=>x.attributes.class==='service-vehicle'));
    const next=nodes['transit-guide'].children.find(x=>x.textContent==='Next stop');
    next.onclick();
    assert.notEqual(finder.value,G.tramId(route,first));
    const pin=nodes['transit-overlay'].children.find(x=>x.dataset.tramStop===first);
    nodes['transit-overlay'].onclick({target:pin});
    assert.equal(finder.value,G.tramId(route,first));
    html.lang='zh-HK';observers.forEach(f=>f());
    assert.equal(nodes['transit-guide'].children[0].textContent,'筲箕灣總站 · SKT');
    assert.ok(nodes['transit-guide'].children.some(x=>x.textContent==='下一站'));
    jump('transit-east');
    assert.ok(finder.children.every(x=>x.children.every(o=>o.value!==G.tramId(route,first))));
  }finally{
    // Drain the queued selected-label update before restoring this shim.
    nodes.scene.dataset.northPlace='';
    const cleanup=()=>{for(const [k,v] of Object.entries(save))if(v===undefined)delete global[k];else global[k]=v};
    queueMicrotask(cleanup);
  }
});
