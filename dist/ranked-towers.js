/* Architectural exteriors registered to the building survey. */
const HarbourRankedTowers=(()=>{
  const models=typeof module==='undefined'?HarbourRankedTowerData:require('./ranked-tower-data.js');
  const guide=[
    ['icc','international-commerce-centre','International Commerce Centre',5.1,42],
    ['ifc','two-international-finance-centre','Two International Finance Centre',6.2,150],
    ['plaza','wan-chai-central-plaza','Central Plaza',6.5,160],
    ['center','the-center','The Center',7.0,150],
    ['nina','nina-tower','Nina Tower (Teddy Tower)',6.5,285],
    ['east','one-island-east','One Island East',7.2,145],
    ['dock','victoria-dockside-tower','Victoria Dockside (Rosewood Tower)',7.3,352],
    ['ck','cheung-kong-center','Cheung Kong Center',7.4,165],
    ['north','cullinan-north','The Cullinan North Tower',6.8,68],
    ['south','cullinan-south','The Cullinan South Tower',6.8,75],
    ['masterpiece','the-masterpiece','The Masterpiece',8,225],
    ['sorrento1','sorrento-1','Sorrento 1',8,160],
    ['langham','langham-place-office-tower','Langham Place Office Tower',8,120],
    ['highcliff','highcliff','Highcliff',8.1,225],
    ['harbourside','the-harbourside','The Harbourside',7.4,15],
    ['leeGarden','lee-garden-one','Lee Garden One (Manulife Plaza)',8.2,160],
    ['sorrento2','sorrento-2','Sorrento 2',8,160],
    ['hermitage','the-hermitage-1-3','The Hermitage 1–3',7.4,185],
    ['harbourfront','harbourfront-landmark','Harbourfront Landmark',7.6,275]
  ];
  // Material numbers match the existing exterior shaders; 61/62 are the two facade axes.
  // Slot 63 is the clock lamp; 64 is reserved for the roof-height flag.
  const finishes={
    icc:['#96b2be',41],ifc:['#839eab',12],plaza:['#a39d87',16],
    center:['#758d9a',61],nina:['#85969c',41],east:['#8aa6b5',12],
    dock:['#918578',45],ck:['#8a9ba1',12],cullinan:['#859cac',61],
    masterpiece:['#979e9c',61],sorrento:['#a9a199',61],langham:['#819fac',12],
    highcliff:['#83a8b0',61],lee:['#7896a3',12],harbourside:['#b2bdba',61],
    hermitage:['#bba89b',61],harbourfront:['#a1b5b3',61],dome:['#b2beba',4],
    louvre:['#586971',4],roof:['#a1aeb4',4],steel:['#adbbbf',4],
    silver:['#ccd5d7',57],stone:['#c5b8a3',4],
    aqua:['#88aca8',61],slate:['#849298',61],umber:['#a39382',61],
    ivory:['#c7c7bc',61],mist:['#a1b3bb',61],terra:['#ba9887',61],
    sage:['#a0b6a7',61],sandglass:['#b1aa96',61],blueglass:['#849fab',12],
    silverglass:['#a6b4bb',12],roseglass:['#b8a29b',12],bronze:['#958f84',12],
    copperglass:['#a18b80',61],rosepiers:['#bc9283',4],
    porthole:['#d9d9d2',61.25],
    cream:['#d6d0bc',4],charcoal:['#656f72',4],sand:['#c6b696',4],
    ochre:['#b9987d',4],gold:['#c5aa70',4],pool:['#72adb5',4],garden:['#719274',4],
    'clock-red':['#e65b64',63],'clock-green':['#5fcd92',63],
    'clock-blue':['#69a8ed',63],'clock-white':['#dde8e9',63]
  };
  const lookup=new Map(),registrations=new Map(),extended=[];
  function registration(x,z,height){
    // Packet centroids pass through a world-space scale before lookup.
    // The offset keeps exact half-metre centroids in a stable bucket.
    return Math.round(x+.00001)+','+Math.round(z+.00001)+','+Math.round(height*10);
  }
  for(const [key,model] of Object.entries(models)){
    if(model.district!=='ranked'){
      lookup.set(model.centre.join(','),model);
      continue;
    }
    extended.push(model);
    if(model.guide)guide.push([key,...model.guide]);
    for(const location of model.registration){
      const key=registration(...location);
      if(!registrations.has(key))registrations.set(key,[]);
      registrations.get(key).push(location);
    }
  }
  function replaces(x,z,height){
    const candidates=registrations.get(registration(x,z,height));
    return !!candidates&&candidates.some(([east,south])=>Math.abs(east-x)<.00051&&Math.abs(south-z)<.00051);
  }
  function match(x,z,wall){
    const m=lookup.get(Math.round(x)+','+Math.round(z));
    return m&&Math.abs(m.survey-wall)<.06?m:null;
  }
  function draw(model,emit){
    const [cx,cz]=model.centre;
    const points=model.points.map(([x,y,z])=>[cx+x/10,y/10,cz+z/10]);
    for(const [finish,...indices] of model.faces){
      const p=indices.map(i=>points[i]),[ink,base]=finishes[finish];
      const glass=base!==4&&base!==57&&base!==63;
      const alongZ=Math.abs(p[0][2]-p[1][2])>Math.abs(p[0][0]-p[1][0]);
      emit(p,ink,base+(glass&&alongZ?1:0),glass);
    }
  }
  function chart(district){
    return Object.values(models).filter(m=>m.district===district).map(m=>{
      const [cx,cz]=m.centre;
      return m.chart.map(line=>line.map(([x,z],i)=>(i?'L':'M')+(cx+x).toFixed(1)+' '+(cz+z).toFixed(1)).join('')).join('');
    });
  }
  return {models,guide,extended,match,replaces,draw,chart};
})();
if(typeof module!=='undefined')module.exports=HarbourRankedTowers;
