/* Registered architectural exteriors for the tallest ten skyline ranks. */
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
    ['south','cullinan-south','The Cullinan South Tower',6.8,75]
  ];
  // Material numbers match the existing exterior shaders; the three new slots
  // carry the coloured upper-floor bands, clock lamps and residential glass.
  const finishes={
    icc:['#96b2be',41],ifc:['#839eab',12],plaza:['#a39d87',16],
    center:['#758d9a',61],nina:['#85969c',41],east:['#8aa6b5',12],
    dock:['#918578',45],ck:['#8a9ba1',12],cullinan:['#859cac',63],
    louvre:['#586971',4],roof:['#a1aeb4',4],steel:['#adbbbf',4],
    silver:['#ccd5d7',57],stone:['#c5b8a3',4],
    'clock-red':['#e65b64',65],'clock-green':['#5fcd92',65],
    'clock-blue':['#69a8ed',65],'clock-white':['#dde8e9',65]
  };
  const lookup=new Map(Object.values(models).map(m=>[m.centre.join(','),m]));
  function match(x,z,wall){
    const m=lookup.get(Math.round(x)+','+Math.round(z));
    return m&&Math.abs(m.survey-wall)<.06?m:null;
  }
  function draw(model,emit){
    const [cx,cz]=model.centre;
    const points=model.points.map(([x,y,z])=>[cx+x/10,y/10,cz+z/10]);
    for(const [finish,...indices] of model.faces){
      const p=indices.map(i=>points[i]),[ink,base]=finishes[finish];
      const glass=base!==4&&base!==57&&base!==65;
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
  return {models,guide,match,draw,chart};
})();
if(typeof module!=='undefined')module.exports=HarbourRankedTowers;
