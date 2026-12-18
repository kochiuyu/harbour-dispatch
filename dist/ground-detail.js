/* Georeferenced close-up terrain shared by the 2D chart and the WebGL atlas. */
const HarbourGroundDetail = (() => {
  'use strict';
  function windowAt(index,x,z){
    const col=Math.floor((x-index.origin[0])/index.span-.5);
    const row=Math.floor((z-index.origin[1])/index.span-.5);
    return {key:col+','+row,x:index.origin[0]+col*index.span,z:index.origin[1]+row*index.span,
      keys:[col+'-'+row,(col+1)+'-'+row,col+'-'+(row+1),(col+1)+'-'+(row+1)]};
  }
  // Both renderers use the same tile URLs and share in-flight decodes.
  let manifest,manifestRequest;
  const decoded=new Map(),loading=new Map();
  function indexData(){
    if(manifest)return manifest;
    const tag=document.getElementById('ground-detail-index');
    if(tag.textContent.trim())return manifest=JSON.parse(tag.textContent);
    if(!manifestRequest)manifestRequest=fetch(tag.dataset.src).then(response=>{
      if(!response.ok)throw Error('Surface index unavailable');
      return response.json();
    }).then(index=>manifest=index).finally(()=>{manifestRequest=null});
    return manifestRequest;
  }
  function image(index,key){
    if(!index.tiles[key])return null;
    if(loading.has(key))return loading.get(key);
    if(decoded.has(key)){
      const tile=decoded.get(key);
      decoded.delete(key);decoded.set(key,tile);
      return tile;
    }
    const tile=new Image(),embedded=document.getElementById('ground-tile-'+key);
    tile.src=embedded?'data:image/webp;base64,'+embedded.textContent:
      'ground-detail/'+key+'.webp?v='+index.tiles[key];
    const pending=tile.decode().then(()=>{
      decoded.set(key,tile);
      if(decoded.size>9)decoded.delete(decoded.keys().next().value);
      return tile;
    }).finally(()=>loading.delete(key));
    loading.set(key,pending);
    return pending;
  }
  function chartWindow(index,view){
    if(!view||view.halfEast>index.span||view.halfSouth>index.span)return null;
    const [ox,oz]=index.origin,span=index.span,east=(view.x-50)*87,south=(view.y-50)*58;
    const col=Math.floor((east-view.halfEast-ox)/span),row=Math.floor((south-view.halfSouth-oz)/span);
    const cols=Math.ceil((east+view.halfEast-ox)/span)-col,rows=Math.ceil((south+view.halfSouth-oz)/span)-row;
    return {col,row,cols,rows,key:[col,row,cols,rows].join(','),x:ox+col*span,z:oz+row*span};
  }
  function chart(layer){
    let view=null,busy=false,shown='',url=null,retry=0,lastOpacity;
    function clear(){
      if(url){layer.replaceChildren();URL.revokeObjectURL(url);url=null}
      shown='';
    }
    async function paint(){
      busy=true;
      try{
        const index=manifest||await indexData();
        while(view){
          const frame=chartWindow(index,view);
          if(!frame){clear();break}
          if(frame.key===shown)break;
          const {col,row,cols,rows}=frame,size=index.pixels;
          const images=await Promise.all(Array.from({length:cols*rows},(_,i)=>
            image(index,(col+i%cols)+'-'+(row+Math.floor(i/cols)))));
          if(frame.key!==chartWindow(index,view)?.key)continue;
          if(!images.some(Boolean)){clear();shown=frame.key;break}
          // Stitch at integer source pixels before SVG scales the image. Separate SVG
          // image edges can expose a hairline at fractional pan and zoom positions.
          const canvas=document.createElement('canvas');
          canvas.width=cols*size;canvas.height=rows*size;
          const ctx=canvas.getContext('2d');
          images.forEach((tile,i)=>{if(tile)ctx.drawImage(tile,i%cols*size,Math.floor(i/cols)*size)});
          const blob=await new Promise(resolve=>canvas.toBlob(resolve));
          if(frame.key!==chartWindow(index,view)?.key)continue;
          if(!blob)throw Error('Surface mosaic unavailable');
          const node=document.createElementNS('http://www.w3.org/2000/svg','image');
          const next=URL.createObjectURL(blob);
          for(const [k,v] of Object.entries({x:frame.x,y:frame.z,width:cols*index.span,height:rows*index.span,
            preserveAspectRatio:'none',href:next}))node.setAttribute(k,v);
          layer.replaceChildren(node);
          if(url)URL.revokeObjectURL(url);
          url=next;shown=frame.key;
          break;
        }
      }catch{
        if(view)retry=setTimeout(()=>{retry=0;if(view)paint()},10000);
      }finally{busy=false}
    }
    return nextView=>{
      const mpp=nextView?1/nextView.pixelsPerMetre:Infinity;
      // Back off at individual-building scale, where the 10 m colour samples enlarge.
      const opacity=.64*Math.max(0,Math.min(1,(14-mpp)/6,(mpp-.5)/3));
      view=opacity?nextView:null;
      const frame=manifest&&chartWindow(manifest,view);
      if(!view||(manifest&&!frame)){
        clearTimeout(retry);retry=0;clear();return;
      }
      if(lastOpacity!==opacity){layer.setAttribute('opacity',opacity);lastOpacity=opacity}
      if(!busy&&!retry&&shown!==frame?.key)paint();
    };
  }
  function create(gl,program,redraw){
    const frame=gl.getUniformLocation(program,'detailFrame');
    const texture=gl.createTexture();
    function bind(){
      gl.activeTexture(gl.TEXTURE7);
      gl.bindTexture(gl.TEXTURE_2D,texture);
    }
    bind();
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    const anisotropy=gl.getExtension('EXT_texture_filter_anisotropic');
    if(anisotropy)gl.texParameterf(gl.TEXTURE_2D,anisotropy.TEXTURE_MAX_ANISOTROPY_EXT,
      Math.min(8,gl.getParameter(anisotropy.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    gl.uniform1i(gl.getUniformLocation(program,'detailMap'),7);
    let index,size,blank,smaller,busy=false,wanted=null,shown=null,retryAfter=0;
    const clear=()=>gl.uniform4f(frame,0,0,0,0);
    async function update(){
      if(busy||!wanted||Date.now()<retryAfter)return;
      busy=true;
      try{
        if(!index){
          const data=indexData();
          index=manifest||await data;
          size=Math.min(index.pixels,gl.getParameter(gl.MAX_TEXTURE_SIZE)/2);
          if(size<index.pixels){
            smaller=document.createElement('canvas');smaller.width=smaller.height=size;
          }
        }
        while(wanted&&!gl.isContextLost()){
          const next=windowAt(index,...wanted);
          if(next.key===shown?.key)break;
          const tiles=await Promise.all(next.keys.map(key=>image(index,key)));
          if(!wanted||gl.isContextLost())break;
          if(next.key!==windowAt(index,...wanted).key)continue;
          if(tiles.some(Boolean)){
            bind();
            if(!blank){
              gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,size*2,size*2,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
              blank=new Uint8Array(size*size*4);
            }
            for(const [i,tile] of tiles.entries()){
              const x=(i%2)*size,y=Math.floor(i/2)*size;
              if(!tile){
                gl.texSubImage2D(gl.TEXTURE_2D,0,x,y,size,size,gl.RGBA,gl.UNSIGNED_BYTE,blank);
              }else{
                if(smaller){
                  const ctx=smaller.getContext('2d');
                  ctx.clearRect(0,0,size,size);ctx.drawImage(tile,0,0,size,size);
                }
                gl.texSubImage2D(gl.TEXTURE_2D,0,x,y,gl.RGBA,gl.UNSIGNED_BYTE,smaller||tile);
              }
            }
            gl.generateMipmap(gl.TEXTURE_2D);
            gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
          }
          shown={...next,visible:tiles.some(Boolean)};
          redraw();
          break;
        }
      }catch{
        retryAfter=Date.now()+10000;
      }finally{busy=false}
    }
    return (target,close)=>{
      if(!close){wanted=null;clear();return}
      wanted=[target[0]/.022,target[2]/.022];
      if(!index||windowAt(index,...wanted).key!==shown?.key)update();
      if(shown?.visible)gl.uniform4f(frame,shown.x*.022,shown.z*.022,2*index.span*.022,1);
      else clear();
    };
  }
  // These geographically separate images can share the campus atlas sampler on WebGL 1.
  function regionalPhoto(gl,program,campusTexture,upload,redraw){
    const ids=['airport-ground-photo','tsing-yi-satellite','discovery-bay-golf-photo'];
    // The Peak show asks for this photograph. The main map and dispatch do not.
    try { if(new URLSearchParams(location.search).get('peakShow')==='1') ids.push('peak-photo'); } catch {}
    const photos=ids.map(id=>document.getElementById(id))
      .filter(tag=>tag?.dataset.frame).map(tag=>({
        src:tag.dataset.src,frame:tag.dataset.frame.split(',').map(Number),retry:0
      }));
    // Hills behind Tung Chung. Lands Department Imagery Map, limited to rising ground.
    photos.push({src:'lantau-hills-ground.webp?v=b82b71f0468c',
      frame:[-31500,15600,8000,6000],retry:0,measured:true});
    // Later survey photographs. The published Lantau frame stays earlier, so it
    // still wins where the frames meet. Tsing Yi is inserted ahead of the
    // 10 m satellite, which remains the fallback around that island.
    const surveyHillPhotos=/*survey-hill-photos*/[
      {id:'repulse',src:'survey-repulse-hills.webp?v=af7994a11fb9',frame:[-3200,20000,5000,3200],clip:'land',before:''},
      {id:'stanley',src:'survey-stanley-hills.webp?v=5bff74d63dcc',frame:[-400,23200,3800,3200],clip:'land',before:''},
      {id:'shek-o',src:'survey-shek-o-hills.webp?v=1a33bc979681',frame:[3600,21800,4200,4600],clip:'land',before:''},
      {id:'tsing-yi',src:'survey-tsing-yi-ground.webp?v=f825ffca8fc2',frame:[-12600,7200,4800,4200],clip:'land',before:'tsing-yi-satellite'},
      {id:'tuen-mun',src:'survey-tuen-mun-hills.webp?v=edfa2a8d4d5b',frame:[-29000,2200,7000,5200],clip:'land',before:''},
      {id:'shing-mun',src:'survey-shing-mun-hills.webp?v=2dd3ed8f3a9a',frame:[-9000,3200,5200,3400],clip:'land',before:''},
      {id:'discovery-bay',src:'survey-discovery-bay-hills.webp?v=63e2fb4f3a33',frame:[-22400,13800,4600,4000],clip:'land',before:''},
      {id:'wan-chai',src:'survey-wan-chai-hills.webp?v=05e53b009540',frame:[-4200,16800,3800,4600],clip:'land',before:''},
      {id:'aberdeen',src:'survey-aberdeen-hills.webp?v=15243e953b80',frame:[-7600,19200,4000,3000],clip:'land',before:''},
      {id:'lion-rock',src:'survey-lion-rock-hills.webp?v=9cf5013822da',frame:[-4600,7000,5200,3600],clip:'land',before:''},
      {id:'boundary',src:'survey-boundary-shenzhen.webp?v=94b26fa20043',frame:[-15000,-13000,8000,5500],clip:'open',before:''},
      {id:'baoan',src:'survey-baoan-ground.webp?v=f15a99bf6f6b',frame:[-46000,-26000,9000,7000],clip:'open',before:''},
      {id:'macau',src:'survey-macau-ground.webp?v=26e328c2ead3',frame:[-67000,28500,8000,6000],clip:'open',before:''},
      {id:'meisha',src:'survey-meisha-ground.webp?v=21078d1f9f69',frame:[3500,-20500,11000,6500],clip:'open',before:''},
      {id:'lamma-north',src:'survey-lamma-north.webp?v=9636c6eddd0e',frame:[-11000,21400,3080,4800],clip:'land',before:''},
      {id:'tai-o',src:'survey-tai-o.webp?v=aeda03244213',frame:[-38000,17200,6180,5600],clip:'land',before:''},
      {id:'peng-chau',src:'survey-peng-chau.webp?v=17fff85e3162',frame:[-17480,15400,1880,2200],clip:'land',before:''},
      {id:'waglan',src:'survey-waglan.webp?v=3f71ba7cd3bc',frame:[9600,27000,1600,1600],clip:'land',before:''},
      {id:'po-toi',src:'survey-po-toi.webp?v=1e1fd37932be',frame:[4400,27600,3200,3800],clip:'land',before:''},
      {id:'hei-ling-chau',src:'survey-hei-ling-chau.webp?v=737e84338555',frame:[-18800,19000,3000,2800],clip:'land',before:''},
      {id:'kam-shan',src:'survey-kam-shan.webp?v=8ba74b95b962',frame:[-7000,6920,2080,3080],clip:'land',before:''},
      {id:'peak-west',src:'survey-peak-west.webp?v=82f4b26a5d20',frame:[-7800,16600,3280,2280],clip:'land',before:''},
      {id:'mai-po',src:'survey-mai-po.webp?v=e561e3eb47a6',frame:[-19200,-7180,3880,2980],clip:'land',before:''},
      {id:'kiu-tsui',src:'survey-kiu-tsui.webp?v=aeecbb05fd9e',frame:[7800,5600,2200,3600],clip:'land',before:''},
      {id:'tung-ping-chau',src:'survey-tung-ping-chau.webp?v=7bb33bfa46b1',frame:[22000,-13600,2800,2800],clip:'land',before:''}
    ];
    for(const photo of surveyHillPhotos){
      const entry={src:photo.src,frame:photo.frame,retry:0,measured:true};
      const at=photo.before?photos.findIndex(item=>String(item.src).includes(photo.before)):-1;
      if(at>=0)photos.splice(at,0,entry);
      else photos.push(entry);
    }
    const uniform=gl.getUniformLocation(program,'regionalPhotoFrame');
    const measured=gl.getUniformLocation(program,'measuredPhoto');
    let active=null;
    return (target,close)=>{
      const east=target[0]/.022,south=target[2]/.022;
      const next=close&&photos.find(({frame:[x,z,width,height]})=>
        east>=x-300&&east<=x+width+300&&south>=z-300&&south<=z+height+300);
      if(next&&!next.texture&&!next.image&&!next.loading&&Date.now()>=next.retry){
        next.loading=true;
        const image=new Image();
        image.src=next.src;
        image.decode().then(()=>{next.image=image;redraw()})
          .catch(()=>{next.retry=Date.now()+30000}).finally(()=>{next.loading=false});
      }
      if(next?.image){next.texture=upload(next.image);next.image=null}
      const show=next?.texture?next:null;
      if(active===show)return;
      active=show;
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D,show?show.texture:campusTexture);
      if(show)gl.uniform4fv(uniform,show.frame.map(v=>v*.022));
      else gl.uniform4f(uniform,0,0,0,0);
      gl.uniform1f?.(measured,show?.measured?1:0);
    };
  }
  return {create,chart,chartWindow,windowAt,regionalPhoto,airportPhoto:regionalPhoto};
})();
if(typeof module!=='undefined')module.exports=HarbourGroundDetail;
