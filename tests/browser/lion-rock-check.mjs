/* On a fresh locally served dist page (multi-file or standalone), run in its console:
   await (await import('../tests/browser/lion-rock-check.mjs')).checkLionRock()
   The standalone page must be in dist beside the multi-file entry for this import. */
export async function checkLionRock(){
  const el=id=>document.getElementById(id),canvas=el('harbour-orbit'),scene=el('scene');
  async function until(test,label){
    const deadline=performance.now()+30000;
    while(!test()){
      if(performance.now()>deadline)throw Error(label);
      await new Promise(resolve=>setTimeout(resolve,40));
    }
  }
  const check=(condition,label)=>{if(!condition)throw Error(label)};
  const tag=el('lion-rock-elevation'),offline=!tag.dataset.src;
  const nativeFetch=window.fetch,nativeText=Object.getOwnPropertyDescriptor(Node.prototype,'textContent').get;
  let reads=0,onlineFetches=0;
  if(offline){
    Object.defineProperty(tag,'textContent',{configurable:true,get(){reads++;return nativeText.call(this)}});
    window.fetch=async()=>{onlineFetches++;throw Error('Standalone attempted a network request')};
  }
  const step=()=>canvas.dataset.terrainStep;
  const count=()=>performance.getEntriesByType('resource').filter(r=>new URL(r.name).pathname.endsWith('/lion-rock-elevation.json')).length;
  function select(id,value){
    const input=el(id);input.value=value;input.dispatchEvent(new Event('change',{bubbles:true}));
    scene.scrollIntoView({block:'center'});
  }
  const park='outdoor-lion-rock-country-park';
  try{
    select('language','en');
    el('view-3d').click();scene.scrollIntoView({block:'center'});
    await until(()=>scene.dataset.orbit==='true'&&step()==='100','Science Park 3D startup');
    const gl=canvas.getContext('webgl');
    check(count()===0&&reads===0&&!gl.getParameter(gl.ELEMENT_ARRAY_BUFFER_BINDING),'fine terrain at startup');
    select('place-select',park);
    await until(()=>step()==='25'&&el('place-marker').textContent.includes('340 m'),'park marker');
    const indices=gl.getBufferParameter(gl.ELEMENT_ARRAY_BUFFER,gl.BUFFER_SIZE)/2;
    check(indices>0,'missing fine draw indices');
    select('place-select','study-trail-0');
    for(const [section,obstruction] of [[0,160],[1,104]]){
      if(section)select('study-variant',String(section));
      await until(()=>[...document.querySelectorAll('dl')].some(d=>d.textContent.includes('Terrain above sightline'+obstruction+' m')),'trail '+section);
    }
    select('place-select',park);el('map-north').click();el('map-overhead').click();
    const target=()=>{
      const p=gl.getParameter(gl.CURRENT_PROGRAM);
      return gl.getUniform(p,gl.getUniformLocation(p,'focus'))[0]/.022;
    };
    async function pan(key){
      const previous=target();
      scene.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true,cancelable:true}));
      await until(()=>Math.abs(target()-previous)>1,'pan frame');
    }
    for(let i=0;i<45&&step()==='25';i++)await pan('ArrowRight');
    check(step()==='100','failed to leave patch');
    for(let i=0;i<6&&step()==='100';i++)await pan('ArrowLeft');
    check(step()==='25','failed to return to patch');
    select('place-select','study-trail-0');el('view-2d').click();
    await until(()=>step()==='100'&&[...document.querySelectorAll('dl')].some(d=>d.textContent.includes('Terrain above sightline149 m')),'coarse chart profile');
    check(gl.getError()===gl.NO_ERROR,'WebGL error');
    check(count()===(offline?0:1)&&reads===(offline?1:0)&&onlineFetches===0,'unexpected elevation load');
    return {edition:offline?'standalone':'multi-file',indices,requests:count(),embeddedReads:reads,onlineFetches};
  }finally{
    if(offline){delete tag.textContent;window.fetch=nativeFetch}
  }
}
