/* Six exterior roof blocks at the existing Tsuen Wan Nearby Buildings entry. */
const HarbourSamTungUk=(()=>{
  'use strict';
  const survey=typeof module==='undefined'?HarbourSamTungUkData:require('./sam-tung-uk-data.js');
  const name='Sam Tung Uk Museum', point=[-8678,7003], bounds=[-8699,6971,-8647,7031];
  // No Finder/heritage bookmark, new map label or new station/route.
  const viewFor=(code,building)=>code==='TSW'&&building?.en===name&&building.point?.join(',')===point.join(',')
    ?{zoom:26,detailZoom:34,bearing:18,tilt:38,lookHeight:3.3,museumExterior:true}:null;
  // Exact closed, simplified rings and decimetre heights from the supplied
  // Tsuen Wan detail tile. Never use spatial proximity as permission to hide.
  const signatures=new Map([
    ['M-8686,7030l27,-7 -2,-9 -27,6z',53],
    ['M-8674,6999l3,0 1,3 -4,1 3,10 9,-3 -6,-23 -9,2z',58],
    ['M-8683,7017l-6,-25 -6,2 5,13 -2,0 3,11z',62],
    ['M-8687,6992l2,10 3,-1 1,3 -3,1 3,11 9,-2 -6,-24z',64],
    ['M-8671,6975l-27,7 2,9 27,-6z',69],
    ['M-8648,7021l-12,-49 -9,3 12,48z',75]
  ]);
  function replaceGeneric(packet){
    const index=packet.tiles.findIndex(t=>t.bounds.slice(0,4).join(',')==='-9041,6703,-8206,7523');
    if(index<0||!packet.tiles[index].detail)return packet;
    const tile=packet.tiles[index], before=atob(tile.detail);
    const d=new DataView(Uint8Array.from(before,c=>c.charCodeAt(0)).buffer);
    const left=[],removed=new Set();
    for(let i=0;i<before.length;){
      const h=d.getUint16(i,true), style=d.getUint16(i+2,true), rings=d.getUint16(i+4,true),
        count=d.getUint16(i+6,true), k=d.getUint16(i+8,true);
      const p=i+10+rings*2, end=p+count*4+k*2;
      let key;
      if(style===0&&rings===1&&[4,6,8].includes(count)&&[53,58,62,64,69,75].includes(h)){
        const ring=Array.from({length:count},(_,n)=>[d.getInt16(p+n*4,true),d.getInt16(p+n*4+2,true)]);
        const path='M'+ring[0].join(',')+'l'+ring.slice(1).map(([x,z],n)=>[x-ring[n][0],z-ring[n][1]].join(',')).join(' ')+'z';
        if(signatures.get(path)===h)key=path;
      }
      if(key){
        if(removed.has(key))return packet;
        removed.add(key);
      }else left.push(before.slice(i,end));
      i=end;
    }
    if(removed.size!==signatures.size)return packet;
    const chartCount=new Map();
    const chart=packet.chart.map(([style,d])=>{
      if(style!=='shatin-low')return [style,d];
      return [style,d.replace(/M[^M]+/g,path=>{
        if(!removed.has(path))return path;
        chartCount.set(path,(chartCount.get(path)||0)+1);
        return '';
      })];
    });
    if(chartCount.size!==removed.size||Array.from(chartCount.values()).some(n=>n!==1))return packet;
    return {...packet,samTungUk:true,chart,tiles:packet.tiles.map((t,i)=>i===index?{...t,detail:btoa(left.join(''))}:t)};
  }
  function chart(layer,element){
    for(const {oid,ring} of survey.groups)
      element('path',{d:'M'+ring.map(p=>p.join(',')).join('L')+'Z',fill:'#a4aeaa',stroke:'#56615c',
        'stroke-width':.88,'stroke-linejoin':'round','pointer-events':'none','data-museum-roof':oid},layer);
  }
  function draw(emit){
    for(const {vertices,faces} of survey.groups)
      for(const [a,b,c,kind] of faces)
        emit([vertices[a],vertices[b],vertices[c]],kind?'#626964':'#dbd9cf');
  }
  return {name,point,bounds,survey,viewFor,replaceGeneric,chart,draw};
})();
if(typeof module!=='undefined')module.exports=HarbourSamTungUk;
