const central=require(process.argv[2]+'/central-towers'),ranked=require(process.argv[2]+'/ranked-towers'),clock=require(process.argv[2]+'/tst-clock-tower');
const rows=[];
function add(id,name,centre,draw){
 const faces=[];draw((points,tint)=>faces.push([tint,points]));
 rows.push({id,name,centre,faces})
}
for(const id of ['boc','hsbc'])add(id,id==='boc'?'Bank of China Tower':'HSBC Main Building',central.sites[id].centre,fn=>central.draw(id,fn));
add('clock','Tsim Sha Tsui Clock Tower',clock.centre,clock.draw);
for(const [id,,name] of ranked.guide.filter(([k])=>['icc','ifc','plaza','center','dock','ck','north','south','masterpiece','east'].includes(k)))add(id,name,ranked.models[id].centre,fn=>ranked.draw(ranked.models[id],fn));
require('fs').writeFileSync('survey.json',JSON.stringify(rows));
console.log(rows.map(r=>[r.id,r.faces.length,r.faces[0][0]]))
