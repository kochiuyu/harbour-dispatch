/* A close view keeps the four surrounding surface tiles in one WebGL texture. */
const HarbourGroundDetail = (() => {
  'use strict';
  function windowAt(index,x,z){
    const col=Math.floor((x-index.origin[0])/index.span-.5);
    const row=Math.floor((z-index.origin[1])/index.span-.5);
    return {key:col+','+row,x:index.origin[0]+col*index.span,z:index.origin[1]+row*index.span,
      keys:[col+'-'+row,(col+1)+'-'+row,col+'-'+(row+1),(col+1)+'-'+(row+1)]};
  }
  function create(gl,program,redraw){
    const tag=document.getElementById('ground-detail-index');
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
      Math.min(4,gl.getParameter(anisotropy.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    gl.uniform1i(gl.getUniformLocation(program,'detailMap'),7);
    const cache=new Map();
    let index,size,blank,smaller,busy=false,wanted=null,shown=null,retryAfter=0;
    const clear=()=>gl.uniform4f(frame,0,0,0,0);
    async function image(key){
      if(!index.tiles[key])return null;
      if(cache.has(key)){
        const tile=cache.get(key);
        cache.delete(key);cache.set(key,tile);
        return tile;
      }
      const tile=new Image();
      const embedded=document.getElementById('ground-tile-'+key);
      tile.src=embedded?'data:image/webp;base64,'+embedded.textContent:
        'ground-detail/'+key+'.webp?v='+index.tiles[key];
      await tile.decode();
      cache.set(key,tile);
      if(cache.size>4)cache.delete(cache.keys().next().value);
      return tile;
    }
    async function update(){
      if(busy||!wanted||Date.now()<retryAfter)return;
      busy=true;
      try{
        if(!index){
          if(tag.textContent.trim())index=JSON.parse(tag.textContent);
          else{
            const response=await fetch(tag.dataset.src);
            if(!response.ok)throw Error('Surface index unavailable');
            index=await response.json();
          }
          size=Math.min(index.pixels,gl.getParameter(gl.MAX_TEXTURE_SIZE)/2);
          if(size<index.pixels){
            smaller=document.createElement('canvas');smaller.width=smaller.height=size;
          }
        }
        while(wanted&&!gl.isContextLost()){
          const next=windowAt(index,...wanted);
          if(next.key===shown?.key)break;
          const tiles=await Promise.all(next.keys.map(image));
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
  // The airport and Tolo Harbour campuses cannot share a close camera view.
  // Switch their sampler locally to stay within WebGL 1's eight texture units.
  function airportPhoto(gl,program,campusTexture,upload,redraw){
    const tag=document.getElementById('airport-ground-photo');
    if(!tag)return ()=>{};
    const metres=tag.dataset.frame.split(',').map(Number);
    const [west,north,width,height]=metres;
    const uniform=gl.getUniformLocation(program,'airportPhotoFrame');
    let ready=null,pending=false,texture=null,active=false,retryAfter=0;
    return (target,close)=>{
      const x=target[0]/.022,z=target[2]/.022;
      const near=close&&x>=west-300&&x<=west+width+300&&z>=north-300&&z<=north+height+300;
      if(near&&!texture&&!ready&&!pending&&Date.now()>=retryAfter){
        pending=true;
        const photo=new Image();
        photo.src=tag.dataset.src;
        photo.decode().then(()=>{ready=photo;redraw()})
          .catch(()=>{retryAfter=Date.now()+30000}).finally(()=>{pending=false});
      }
      if(near&&ready&&!texture){texture=upload(ready);ready=null}
      const show=near&&!!texture;
      if(show===active)return;
      active=show;
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D,show?texture:campusTexture);
      if(show)gl.uniform4fv(uniform,metres.map(v=>v*.022));
      else gl.uniform4f(uniform,0,0,0,0);
    };
  }
  return {create,windowAt,airportPhoto};
})();
if(typeof module!=='undefined')module.exports=HarbourGroundDetail;
