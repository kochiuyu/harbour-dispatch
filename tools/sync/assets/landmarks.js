window.HarbourLandmarks=(()=>{
 const models=window.HarbourModelData;
 function add(scene,grade=()=>0){
  const T=window.THREE,group=new T.Group();group.name='Harbour landmarks';
  for(const [id,name,x,z,height,pack] of models){
   const arr=Uint8Array.from(atob(pack),c=>c.charCodeAt(0)),d=new DataView(arr.buffer);
   const positions=[],colors=[],c=new T.Color();
   for(let k=0;k<arr.length;){
    c.set((arr[k]<<16)|(arr[k+1]<<8)|arr[k+2]);k+=3;
    for(let j=0;j<3;j++){colors.push(c.r,c.g,c.b);for(let l=0;l<3;l++){positions.push(d.getInt16(k,true)/50);k+=2}}
   }
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
   g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();
   const mesh=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.51,metalness:.12}));
   mesh.position.set(x,Math.max(1,grade(x,z)),z);mesh.name=name;mesh.castShadow=mesh.receiveShadow=true;mesh.userData.key=id;
   group.add(mesh);
  }
  scene.add(group);return group;
 }
 function replaces(x,z,h){return models.some(([id,name,e,s,H])=>Math.hypot(e-x,s-z)<(id==='clock'?5:27)&&h>H*.48)}
 return {add,replaces,models};
})();
