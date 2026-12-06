/* Wan Chai waterfront. Coordinates are east/south in the shared metre grid.
 * Hall outline and height: Lands Department LoD1 building packet, CBD style 17.
 * Square, flagpoles, sculpture and promenade: © OpenStreetMap contributors.
 * Roof section and facade details interpret the SOM/Wong & Ouyang design.
 */
const HarbourExhibition=(()=>{
  'use strict';
  const hall=[[-3156,16762],[-3161,16743],[-3165,16738],[-3202,16722],[-3209,16714],[-3220,16709],[-3234,16694],[-3245,16686],[-3259,16685],[-3263,16687],[-3276,16700],[-3284,16715],[-3293,16719],[-3298,16724],[-3302,16734],[-3310,16743],[-3314,16744],[-3319,16774],[-3321,16815],[-3330,16842],[-3324,16860],[-3316,16875],[-3309,16942],[-3306,16953],[-3301,16995],[-3296,17017],[-3210,17010],[-3211,17006],[-3179,17003],[-3183,16956],[-3175,16941],[-3167,16919],[-3160,16884],[-3159,16882],[-3149,16879],[-3147,16853],[-3144,16852],[-3147,16810]];
  const square=[[-3186,16688],[-3185,16727],[-3169,16733],[-3156,16746],[-3151,16761],[-3140,16760],[-3139,16753],[-3141,16725],[-3146,16716],[-3151,16705],[-3151,16697],[-3147,16688],[-3160,16687],[-3170,16687]];
  const promenade=[[-3185,16727],[-3203,16711],[-3210,16703],[-3217,16690],[-3222,16685],[-3245,16681],[-3265,16682],[-3283,16688],[-3292,16701],[-3306,16730],[-3331,16721],[-3327,16708],[-3312,16691],[-3293,16679],[-3271,16671],[-3256,16669],[-3232,16670],[-3212,16675],[-3186,16688]];
  const flower=[-3166,16711.5],monument=[-3302.7,16691],poles=[[-3168.7,16696.1],[-3165.9,16695.8]];

  // Each transverse section follows the footprint. Three raised shells share a
  // silver skin. The central crown reaches the surveyed 66.7 m roof height.
  const crossSection=(z)=>{
    const xs=[];
    hall.forEach(([x,a],i)=>{
      const [y,b]=hall[(i+1)%hall.length];
      if((a>z)!==(b>z))xs.push(x+(y-x)*(z-a)/(b-a));
    });
    return [Math.min(...xs),Math.max(...xs)];
  };
  const sections=Array.from(new Set([16685.05,17016.95,...hall.map(p=>p[1]).filter(z=>z>16685&&z<17017),...Array.from({length:33},(_,i)=>16690+i*10)])).sort((a,b)=>a-b)
    .map(z=>[z,...crossSection(z)]);
  function roofVertex(section,u){
    const [z,l,r]=section,s=Math.abs(u);
    return [(l+r)/2+u*(r-l)/2,29+2*(1-s*s),z];
  }
  // Geometry is generated once per edition. Chart patches use the same vertices.
  function hallFaces(emit){
    const bands=16;
    const shellColours=['#dfdcd0','#e5e1d4','#e9e5d8','#e2dfd2'];
    for(let row=1;row<sections.length;row++){
      const a=sections[row-1],b=sections[row];
      for(let k=0;k<bands;k++){
        const u=-1+k*2/bands,v=u+2/bands,atrium=a[0]>=16935;
        const centre=Math.abs((u+v)/2);
        const colour=atrium?(centre<.28?'#83a1a6':centre<.42?'#c6c7bd':'#acb3b0'):'#9d9d94';
        emit([roofVertex(a,u),roofVertex(a,v),roofVertex(b,v),roofVertex(b,u)],colour,'roof');
      }
      for(const edge of [-1,1]){
        const p=roofVertex(a,edge),q=roofVertex(b,edge),low=v=>[v[0],0,v[2]],at=(v,h)=>[v[0],h,v[2]];
        emit([low(p),low(q),q,p],row%3?'#53808d':'#698d96','facade');
        emit([at(p,p[1]-2),at(q,q[1]-2),q,p],'#dbe3df','eave');
        emit([at(p,9),at(q,9),at(q,10),at(p,10)],'#b5c6c9','facade');
        const len=Math.hypot(q[0]-p[0],q[2]-p[2]),count=Math.max(1,Math.ceil(len/9));
        for(let i=0;i<count;i++){
          const t=i/count,v=Math.min(1,t+.55/Math.max(1,len));
          const mix=f=>p.map((n,j)=>n+(q[j]-n)*f),l=mix(t),r=mix(v);
          emit([low(l),low(r),r,l],'#c4d1d1','mullion');
        }
      }
    }
    // Loft overlapping metal shells in the order visible from above. Each tuple
    // gives relative north/south position, left/right edges, eave and crown (m).
    const loft=(name,sections,shade,spine=false)=>{
      const surface=(s,f)=>{
        const [z,l,r,eave,crown]=s,arch=Math.sin(Math.PI*f);
        return [-3253+.076*z+l+(r-l)*f,eave+(crown-eave)*arch,16685+z];
      };
      for(let row=1;row<sections.length;row++){
        const a=sections[row-1],b=sections[row];
        for(let k=0;k<12;k++){
          const f=k/12,g=(k+1)/12;
          emit([surface(a,f),surface(a,g),surface(b,g),surface(b,f)],shade,name);
        }
        for(const f of [0,1]){
          const p=surface(a,f),q=surface(b,f);
          emit([p,q,[q[0],30,q[2]],[p[0],30,p[2]]],'#a0a29c',name+'-edge');
        }
        if(spine){
          const width=s=>Math.min(.48,1.8/Math.max(1,s[2]-s[1]));
          const p=(s,f)=>{const pt=surface(s,f);pt[1]+=.22;return pt};
          emit([p(a,.5-width(a)),p(a,.5+width(a)),p(b,.5+width(b)),p(b,.5-width(b))],'#b7b6ab',name+'-spine');
        }
      }
      for(const s of [sections[0],sections.at(-1)]){
        for(let k=0;k<12;k++){
          const p=surface(s,k/12),q=surface(s,(k+1)/12);
          emit([p,q,[q[0],30,q[2]],[p[0],30,p[2]]],'#a8a89d',name+'-edge');
        }
      }
      return surface;
    };
    const wing=[[62,45,47,38,39],[76,36,58,37,45],[105,36,71,38,48],[145,42,78,37,49],[185,43,83,35,47],[206,42,76,34,44],[235,36,58,32,39],[250,34,41,31,33]];
    for(const sign of [-1,1])loft('side-shell',wing.map(([z,l,r,e,h])=>[z,sign<0?-r:l,sign<0?-l:r,e,h]),shellColours[0]);
    const main=[[57,-12,12,39,42],[78,-34,34,42,49],[106,-43,44,44,54],[136,-50,51,46,59],[166,-54,56,46,61],[192,-55,56,44,58],[216,-53,53,41,52],[233,-49,49,36,43],[237,-43,44,34,39]];
    const mainPt=loft('main-shell',main,shellColours[1],true);
    // Flush, paired ventilation strips are visible on the landward roof.
    for(const z of [138,151,164,177,190,203]){
      const i=main.findIndex(s=>s[0]>z),a=main[i-1],b=main[i],t=(z-a[0])/(b[0]-a[0]);
      const at=(f,dz)=>{const s=a.map((v,j)=>v+(b[j]-v)*(t+dz/(b[0]-a[0])));const p=mainPt(s,f);p[1]+=.32;return p};
      for(const f of [.12,.84])emit([at(f,0),at(f+.039,2),at(f+.039,3.3),at(f,1.3)],'#93958e','vent');
    }
    loft('harbour-shell',[[-12,-.65,.65,40,41],[-8,-11,11,42,47],[3,-22,22,44,54],[19,-29,29,46,60],[43,-35.5,36,48,65],[65,-36,36,49,66.7],[86,-32,32,50,65.4],[106,-24,24,52,63],[125,-17,17,54,62],[142,-7.5,7.5,57,61.7],[151,-1.2,1.2,60.4,61.4]],shellColours[2],true);
    for(let z=16938;z<17003;z+=12){
      const [l,r]=crossSection(z),mid=(l+r)/2,half=(r-l)*.146;
      const p=(x,dz)=>[x,31.65,z+dz];
      emit([p(mid-half,0),p(mid+half,0),p(mid+half,1.3),p(mid-half,1.3)],'#c2c9c4','atrium');
    }
    for(const s of [sections[0],sections.at(-1)]){
      for(let k=0;k<bands;k++){
        const p=roofVertex(s,-1+k*2/bands),q=roofVertex(s,-1+(k+1)*2/bands);
        emit([[p[0],0,p[2]],[q[0],0,q[2]],q,p],'#67909c','facade');
      }
    }
  }
  const circle=(x,z,r,n=24)=>Array.from({length:n},(_,i)=>[x+r*Math.cos(2*Math.PI*i/n),z+r*Math.sin(2*Math.PI*i/n)]);
  function plazaFaces(emit,strips){
    const plane=(poly,h,ink,kind)=>emit(poly.map(([x,z])=>[x,h,z]),ink,kind);
    for(const [ring,ink] of [[promenade,'#d2c6af'],[square,'#e8d9c5']])
      strips([[...ring,ring[0]]],part=>plane(part,.40,ink,'paving'));
    // Outer kerb of Expo Promenade from the west quay to the flag plaza.
    const quay=[[-3326,16708],[-3311,16692],[-3292,16680],[-3271,16673],[-3256,16671],[-3232,16672],[-3212,16677],[-3186,16690],[-3171,16689],[-3159,16689],[-3149,16690]];
    for(let i=1;i<quay.length;i++){
      const a=quay[i-1],b=quay[i],len=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.ceil(len/4);
      const pt=(t,h)=>[a[0]+t*(b[0]-a[0]),h,a[1]+t*(b[1]-a[1])];
      for(const h of [.98,1.51])emit([pt(0,h),pt(1,h),pt(1,h+.09),pt(0,h+.09)],'#899998','railing');
      for(let j=0;j<n;j++){
        const l=j/n,r=l+.18/len;
        emit([pt(l,.4),pt(r,.4),pt(r,1.64),pt(l,1.64)],'#697e7c','railing');
      }
    }
    const [x,z]=flower;
    for(const [r,h,ink] of [[10,.43,'#b8a38e'],[9.4,.46,'#e0ccb4'],[6.5,.49,'#b5a28b'],[6,.52,'#e7d6be']])
      plane(circle(x,z,r),h,ink,'paving');
    function column(cx,cz,r0,r1,base,top,ink,n=12){
      const a=circle(cx,cz,r0,n),b=circle(cx,cz,r1,n);
      for(let i=0;i<n;i++){
        const j=(i+1)%n;
        emit([[a[i][0],base,a[i][1]],[a[j][0],base,a[j][1]],[b[j][0],top,b[j][1]],[b[i][0],top,b[i][1]]],ink,'column');
      }
      plane(b,top,ink,'column');
    }
    // Planted pockets along the curved, harbour-facing promenade.
    for(const [tx,tz,r] of [[-3313,16701,2.9],[-3309,16698,2.4],[-3294,16686,2.5],[-3289,16684,2.7],[-3213,16683,2.9],[-3208,16686,2.7],[-3203,16689,2.5],[-3180,16693,2.6]]){
      column(tx,tz,r+.55,r+.55,.4,.83,'#acaa91',10);
      column(tx,tz,.25,.21,.83,2.7,'#685846',7);
      column(tx,tz,r*.55,r,2.35,3.55,'#5a7a59',10);
      column(tx,tz,r,r*.38,3.55,5.0,'#6a8764',10);
    }
    column(x,z,3.55,3.55,.52,.85,'#946654');
    column(x,z,2.6,2.18,.85,2.5,'#874c40',8);
    column(x,z,1.04,.62,2.5,3.15,'#c68a25');
    column(x,z,.62,1.0,3.15,3.85,'#e6b13e');
    column(x,z,1.0,.68,3.85,4.35,'#ffcf55');
    for(let i=0;i<5;i++){
      const angle=i*Math.PI*2/5-.3,cos=Math.cos(angle),sin=Math.sin(angle);
      const P=(r,w,h)=>[x+r*cos-w*sin,h,z+r*sin+w*cos];
      const root=P(.28,0,3.85),tip=P(2.36,0,6.45),ridge=P(1.48,0,5.15);
      const rim=[P(.83,-.57,4.42),P(1.78,-.81,5.78),P(2.28,-.42,6.36),tip,P(2.28,.42,6.36),P(1.78,.81,5.78),P(.83,.57,4.42),root];
      rim.forEach((p,j)=>emit([ridge,p,rim[(j+1)%rim.length]],j<3?'#edb73a':'#ffd75a','petal'));
    }
    poles.forEach(([px,pz],i)=>{
      const h=14-i*.45;
      column(px,pz,.16,.09,.4,h,'#bcc4c3',8);
      const cloth=(u,v)=>[px+3.2*u,h-.2-1.86*v-.38*u*u,pz+.48*Math.sin(5*u)];
      for(let j=0;j<6;j++)emit([cloth(j/6,0),cloth((j+1)/6,0),cloth((j+1)/6,1),cloth(j/6,1)],'#c93935','flag');
      const badge=(u,v,r,colour)=>{
        const star=Array.from({length:10},(_,k)=>{const a=k*Math.PI/5-Math.PI/2,s=k%2?.43:1;return cloth(u+.58*r*s*Math.cos(a),v+r*s*Math.sin(a))});
        for(let k=0;k<10;k++){const tri=[cloth(u,v),star[k],star[(k+1)%10]];for(const side of [-.04,.04])emit(tri.map(([x,y,z])=>[x,y,z+side]),colour,'flag')}
      };
      if(i===0){badge(.21,.28,.14,'#ffd75a');for(const [u,v] of [[.34,.12],[.40,.22],[.40,.35],[.34,.46]])badge(u,v,.045,'#ffd75a')}
      else for(let j=0;j<5;j++){const a=j*Math.PI*2/5;badge(.46+.059*Math.cos(a),.49+.102*Math.sin(a),.08,'#faf5e9')}
    });
    const [mx,mz]=monument;
    column(mx,mz,3.8,3.5,.4,1.25,'#a47d65',4);
    column(mx,mz,2.15,1.59,1.25,18.75,'#a96855',4);
    column(mx,mz,1.59,1.49,18.75,20.4,'#6b5b55',4);
  }
  function chart(parent,element,strips){
    const buckets=new Map();
    function append(points,fill,kind){
      const key=kind+' '+fill;
      if(!buckets.has(key))buckets.set(key,[]);
      buckets.get(key).push('M'+points.map(p=>p[0].toFixed(2)+','+p[2].toFixed(2)).join('L')+'Z');
    }
    hallFaces((pts,col,kind)=>{if(!['facade','mullion','eave'].includes(kind))append(pts,col,kind)});
    plazaFaces(append,strips);
    for(const [key,parts] of buckets){const [kind,fill]=key.split(' ');element('path',{'data-expo':kind,d:parts.join(''),fill},parent)}
    // Small-scale chart symbol centred on the surveyed statue.
    element('path',{'data-expo':'flower-symbol',d:'M0 -3Q-1.8 -8 0 -9Q2 -8 .8 -3Q4.5 -7 6 -4.8Q6 -2 2 -1Q7 0 6 2.4Q3 4 1 1Q2 6 -.2 6Q-3 5 -1.4 1Q-5 4 -6 1.7Q-7 -1 -2 -1Q-7 -3 -5 -5Q-3 -6 0 -3Z',fill:'#fac852',stroke:'#79521e','stroke-width':.8,transform:'translate('+flower.join(' ')+')'},parent);
  }
  return {hall,flower,monument,poles,hallFaces,plazaFaces,chart};
})();
if(typeof module!=='undefined')module.exports=HarbourExhibition;
