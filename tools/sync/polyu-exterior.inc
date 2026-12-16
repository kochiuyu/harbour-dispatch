  // Survey packet centroids distinguish these structures from the shared campus podium.
  function polyuExterior(east,south,base,top,capIndices){
    const near=(x,z)=>Math.abs(east-x)<.05 && Math.abs(south-z)<.05;
    const tower=near(-2581.875,14393.9375), library=near(-2530.27,14590.73);
    if(!tower && !library && !near(-2471.67,14440.92))return false;
    const centreX=east*.022,centreZ=south*.022;
    function ring(level,scale,shift=0){
      return base.map(([x,y,z])=>[centreX+(x-centreX)*scale+shift*.022,
        y+(top-y)*level,centreZ+(z-centreZ)*scale]);
    }
    function strip(lower,upper,ink){
      lower.forEach((p,i)=>{
        const j=(i+1)%lower.length;
        face([p,lower[j],upper[j],upper[i]],ink);
      });
    }
    let lower=base;
    if(tower){
      // Inset glazing and projecting pale blades follow the asymmetric plan.
      for(let i=0;i<15;i++){
        const t=(i+1)/15,scale=.90+.11*Math.sin(t*Math.PI);
        const glass=ring(t-.014,scale,3*t);
        const lip=ring(t-.014,scale+.022,3*t);
        const upper=ring(t,scale+.022,3*t);
        strip(lower,glass,'#658491');strip(glass,lip,'#c6cdd0');strip(lip,upper,'#eff1ee');
        lower=upper;
      }
    }else if(library){
      for(let i=0;i<5;i++){
        const sill=ring((i+.62)*.16,1);
        const lintel=ring((i+1)*.16,1);
        strip(lower,sill,'#955946');strip(sill,lintel,'#554e4b');lower=lintel;
      }
      const inset=ring(.80,.94),glass=ring(.98,.94),cap=ring(1,.96);
      strip(lower,inset,'#c2b3a4');strip(inset,glass,'#9cbec8');strip(glass,cap,'#e7e7df');lower=cap;
    }else{
      // Low podium frontage, divided into individual foyer glazing bays.
      const sill=ring(.16,1),soffit=ring(.83,1),lip=ring(.83,1.045),cap=ring(1,1.045);
      strip(lower,sill,'#866454');
      sill.forEach((a,i)=>{
        const j=(i+1)%sill.length,b=sill[j],c=soffit[i],d=soffit[j];
        const bays=Math.max(1,Math.round(Math.hypot(a[0]-b[0],a[2]-b[2])/.065));
        const lerp=(p,q,t)=>p.map((v,k)=>v+(q[k]-v)*t);
        for(let k=0;k<bays;k++){
          const start=k/bays,end=(k+1)/bays,post=(k+.90)/bays;
          face([lerp(a,b,start),lerp(a,b,post),lerp(c,d,post),lerp(c,d,start)],'#627b80');
          face([lerp(a,b,post),lerp(a,b,end),lerp(c,d,end),lerp(c,d,post)],'#dbd5c7');
        }
      });
      strip(soffit,lip,'#bcb6a8');strip(lip,cap,'#ded8cb');lower=cap;
    }
    for(let i=0;i<capIndices.length;i+=3)face(capIndices.slice(i,i+3).map(k=>lower[k]),tower?'#dce1df':library?'#d1d6d4':'#bab6ab');
    return true;
  }
