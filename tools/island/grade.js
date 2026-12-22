  function gradeTramCorridor(){
    const {cols,rows,step,x0,z0}=data, nodes=new Set();
    for(const {mode,points} of HarbourRail.surfacePaths){
      if(mode!=='tram')continue;
      for(let i=1;i<points.length;i++){
        const [x,z]=points[i-1],dx=points[i][0]-x,dz=points[i][1]-z;
        const n=Math.ceil(Math.hypot(dx,dz)/4)||1;
        for(let j=0;j<=n;j++){
          const u=((x+dx*j/n)*.022-x0)/step,v=((z+dz*j/n)*.022-z0)/step;
          for(let b=Math.floor(v-.17);b<=Math.ceil(v+.17);b++)
            for(let a=Math.floor(u-.17);a<=Math.ceil(u+.17);a++) nodes.add(b*cols+a);
        }
      }
    }
    // Western Market waterfront: remove the isolated high relief between
    // the turning tracks and the ferry terminal, leaving water untouched.
    for(let row=0;row<rows;row++){
      const south=(z0+row*step)/.022;
      if(south<16100||south>16400)continue;
      for(let col=0;col<cols;col++){
        const east=(x0+col*step)/.022,k=row*cols+col;
        if(east>=-5700&&east<=-5240&&coast[k]>0)nodes.add(k);
      }
    }
    const raw=heights.slice();
    for(const k of nodes){
      let sum=0,total=0;
      for(let j=-2;j<=2;j++)for(let i=-2;i<=2;i++){
        const t=k+j*cols+i,w=(3-Math.abs(i))*(3-Math.abs(j));
        sum+=w*clamp((raw[t]-.12)/.029,3,9);total+=w;
      }
      heights[k]=.12+.022*sum/total;
    }
  }


