/* Browse simulated passenger services and the stops served by each direction. */
const HarbourTransitGuide=(()=>{
  'use strict';
  const R=typeof module==='undefined'?HarbourRail:require('./rail.js');
  const places={},modes=Object.keys(R.lines);
  // HKSAR Transport Department, STOP_TRAM and RSTOP_TRAM, snapshot 2026-12-08.
  // Directional stop IDs, not names or the repeated public terminal code T, identify a platform.
  const tramAtlas={"stops":{"99101":["Chai Wan Road","柴灣道","柴湾道",841630,815323],"99102":["Sun Sing Street","新成街","新成街",841309,815633],"99103":["Hoi Foo Street","海富街","海富街",841163,815726],"99104":["Holy Cross Path","聖十字徑","圣十字径",840988,815812],"99105":["Tai Hong Street","太康街","太康街",840820,816032],"99106":["Tai Koo Shing Road","太古城道","太古城道",840745,816135],"99107":["Kornhill","康山","康山",840301,816191],"99108":["Shipyard Lane","船塢里","船坞里",840072,816195],"99109":["Mount Parker Road","柏架山道","柏架山道",839896,816217],"99110":["Finnie Street","芬尼街","芬尼街",839663,816632],"99111":["Java Road","渣華道","渣华道",839587,816871],"99112":["Healthy Street East","健康東街","健康东街",839417,816980],"99113":["Healthy Street West","健康西街","健康西街",839175,817017],"99114":["Tin Chiu Street","電照街","电照街",839029,816993],"99115":["Shu Kuk Street","書局街","书局街",838720,816926],"99116":["North Point Road","北角道","北角道",838350,816844],"99117":["Fortress Hill","炮台山","炮台山",838067,816694],"99118":["Jupiter Street","木星街","木星街",837922,816415],"99119":["Lau Li Street","琉璃街","琉璃街",837905,816177],"99120":["Lau Sin Street","留仙街","留仙街",837846,815976],"99121":["Victoria Park","維多利亞公園","维多利亚公园",837580,815755],"99122":["Shelter Street","信德街","信德街",837424,815643],"99123":["Pennington Street","邊寧頓街","边宁顿街",837269,815626],"99124":["Paterson Street","百德新街","百德新街",837152,815666],"99125":["Canal Road West","堅拿道西","坚拿道西",836719,815609],"99126":["Tonnochy Road","杜老誌道","杜老志道",836350,815478],"99127":["Burrows Street","巴路士街","巴路士街",836169,815377],"99128":["O'Brien Road","柯布連道","柯布连道",835911,815298],"99129":["Swatow Street","汕頭街","汕头街",835772,815282],"99130":["Gresson Street","機利臣街","机利臣街",835576,815362],"99131":["Fenwick Street","分域街","分域街",835568,815377],"99132":["Arsenal Street","軍器廠街","军器厂街",835406,815434],"99133":["Admiralty MTR Station","金鐘港鐵站","金钟港铁站",834997,815490],"99134":["Cotton Tree Drive","紅棉道","红棉道",834825,815594],"99135":["Bank Street","銀行街","银行街",834493,815750],"99136":["Pedder Street","畢打街","毕打街",834319,815876],"99137":["Pottinger Street","砵甸乍街","砵甸乍街",834176,816068],"99138":["Gilman Street","機利文街","机利文街",834008,816262],"99139":["Man Wah Lane","文華里","文华里",833804,816378],"99140":["Western Market Terminus","上環 (西港城) 總站","上环 (西港城) 总站",833569,816441],"99141":["Macau Ferry Terminal","港澳碼頭","港澳码头",833487,816539],"99142":["Connaught Road West","干諾道西","干诺道西",833374,816569],"99143":["Sutherland Street","修打蘭街","修打兰街",833095,816536],"99144":["Eastern Street","東邊街","东边街",832889,816550],"99145":["Western Street","西邊街","西边街",832581,816560],"99146":["Water Street","水街","水街",832368,816510],"99147":["Whitty Street","屈地街","屈地街",832136,816442],"99148":["Hill Road","山道","山道",831904,816459],"99149":["Queen's Road West","皇后大道西","皇后大道西",831655,816360],"99150":["Kennedy Town Praya","堅尼地城海傍","坚尼地城海傍",831475,816159],"99151":["Sands Street","山市街","山市街",831370,816068],"99152":["Smithfield","士美菲路","士美菲路",831201,816033],"99153":["Davis Street","爹核士街","爹核士街",831132,816020],"99201":["Kennedy Town Terminus","堅尼地城總站","坚尼地城总站",831057,816014],"99202":["North Street","北街","北街",831312,816059],"99203":["Holland Street","荷蘭街","荷兰街",831495,816189],"99204":["Queen's Road West","皇后大道西","皇后大道西",831670,816411],"99205":["Hill Road","山道","山道",831876,816474],"99206":["Whitty Street","屈地街","屈地街",832101,816437],"99207":["Water Street","水街","水街",832322,816504],"99208":["Western Street","西邊街","西边街",832535,816566],"99209":["Eastern Street","東邊街","东边街",832843,816557],"99210":["Queen Street","皇后街","皇后街",833198,816534],"99211":["Macau Ferry Terminal","港澳碼頭","港澳码头",833510,816541],"99212":["Western Market Terminus","上環 (西港城) 總站","上环 (西港城) 总站",833570,816445],"99213":["Hillier Street","禧利街","禧利街",833695,816415],"99214":["Gilman Street","機利文街","机利文街",833979,816288],"99215":["Jubilee Street","租庇利街","租庇利街",834082,816202],"99216":["Pedder Street","畢打街","毕打街",834285,815927],"99217":["Ice House Street","雪廠街","雪厂街",834386,815796],"99218":["Bank Street","銀行街","银行街",834555,815740],"99219":["Murray Road","美利道","美利道",834735,815651],"99220":["Admiralty MTR Station","金鐘港鐵站","金钟港铁站",834981,815505],"99221":["Arsenal Street","軍器廠街","军器厂街",835371,815444],"99222":["Luard Road","盧押道","卢押道",835766,815289],"99223":["O'Brien Road","柯布連道","柯布连道",835889,815303],"99224":["Fleming Road","菲林明道","菲林明道",836118,815355],"99225":["Causeway Bay Terminus","銅鑼灣總站","铜锣湾总站",837314,815601],"99226":["Tonnochy Road","杜老誌道","杜老志道",836358,815488],"99227":["Canal Road West","堅拿道西","坚拿道西",836690,815605],"99228":["Percival Street","波斯富街","波斯富街",836899,815689],"99230":["Paterson Street","百德新街","百德新街",837222,815649],"99231":["Shelter Street","信德街","信德街",837404,815639],"99232":["Victoria Park","維多利亞公園","维多利亚公园",837555,815745],"99233":["Hing Fat Street","興發街","兴发街",837745,815883],"99234":["Wing Hing Street","永興街","永兴街",837914,816250],"99235":["Jupiter Street","木星街","木星街",837917,816393],"99236":["Fortress Hill","炮台山","炮台山",838063,816701],"99237":["North Point Road","北角道","北角道",838350,816851],"99238":["Shu Kuk Street","書局街","书局街",838718,816932],"99239":["Tin Chiu Street","電照街","电照街",839027,817000],"99240":["Healthy Street West","健康西街","健康西街",839185,817024],"99241":["Healthy Street East","健康東街","健康东街",839432,816981],"99242":["Java Road","渣華道","渣华道",839586,816884],"99243":["Finnie Street","芬尼街","芬尼街",839670,816634],"99244":["Mount Parker Road","柏架山道","柏架山道",839798,816319],"99245":["Shipyard Lane","船塢里","船坞里",840077,816202],"99246":["Kornhill","康山","康山",840305,816198],"99247":["Tai Koo Shing Road","太古城道","太古城道",840756,816130],"99248":["Tai Hong Street","太康街","太康街",840831,816028],"99249":["Hoi Foo Street","海富街","海富街",841174,815730],"99250":["Nam Hong Street","南康街","南康街",841368,815548],"99251":["Chai Wan Road","柴灣道","柴湾道",841672,815324],"99252":["Tai On Street","太安街","太安街",840896,815939],"99301":["Foo Ming Street","富明街","富明街",836896,815609],"99302":["Leighton Road","禮頓道","礼顿道",836838,815349],"99303":["Broadwood Road","樂活道","乐活道",836968,815010],"99304":["Happy Valley Terminus","跑馬地總站","跑马地总站",837018,814554],"99305":["Queen's Road East","皇后大道東","皇后大道东",836531,815063],"99306":["Tin Lok Lane","天樂里","天乐里",836552,815516],"99307":["Wong Nai Chung Road","黃泥涌道","黄泥涌道",837076,814771],"99308":["Hong Kong Cemetery","香港墳場","香港坟场",836628,814749],"99309":["Morrison Hill Road","摩利臣山道","摩利臣山道",836651,815228],"99310":["Shau Kei Wan Terminus","筲箕灣總站","筲箕湾总站",841765,815450],"99311":["Chun Yeung Street","春秧街","春秧街",838313,816911],"99312":["North Point Terminus","北角總站","北角总站",838524,816918],"99313":["Shek Tong Tsui Terminus","石塘咀總站","石塘咀总站",831961,816467],"D94":["Whitty Street Depot","屈地街電車廠","屈地街电车厂",831970,816507],"D97":["Sai Wan Ho Depot","西灣河電車廠","西湾河电车厂",841297,815689]},"routes":[["4001/1",["99310","99101","99102","99103","99104","99105","99106","99107","99108","99109","99110","99111","99112","99113","99114","99115","99116","99117","99118","99119","99120","99121","99122","99123","99124","99125","99126","99127","99128","99129","99130","99132","99133","99134","99135","99136","99137","99138","99139","99140"]],["4001/2",["99212","99213","99214","99215","99216","99217","99218","99219","99220","99221","99131","99222","99223","99224","99226","99227","99228","99230","99231","99232","99233","99234","99235","99236","99237","99238","99239","99240","99241","99242","99243","99244","99245","99246","99247","99248","99252","99249","99250","99251","99310"]],["4002/1",["99310","99101","99102","99103","99104","99105","99106","99107","99108","99109","99110","99111","99112","99113","99114","99115","99116","99117","99118","99119","99120","99121","99122","99123","99124","99301","99302","99303","99307","99304"]],["4002/2",["99304","99308","99305","99309","99306","99227","99228","99230","99231","99232","99233","99234","99235","99236","99237","99238","99239","99240","99241","99242","99243","99244","99245","99246","99247","99248","99252","99249","99250","99251","99310"]],["4003/1",["99201","99202","99203","99204","99205","99206","99207","99208","99209","99210","99211","99213","99214","99215","99216","99217","99218","99219","99220","99221","99131","99222","99223","99224","99226","99227","99301","99302","99303","99307","99304"]],["4003/2",["99304","99308","99305","99309","99306","99126","99127","99128","99129","99130","99132","99133","99134","99135","99136","99137","99138","99139","99140","99141","99142","99143","99144","99145","99146","99147","99148","99149","99150","99151","99152","99153","99201"]],["4004/1",["99313","99206","99207","99208","99209","99210","99211","99213","99214","99215","99216","99217","99218","99219","99220","99221","99131","99222","99223","99224","99226","99227","99228","99230","99225"]],["4004/2",["99225","99123","99124","99125","99126","99127","99128","99129","99130","99132","99133","99134","99135","99136","99137","99138","99139","99140","99141","99142","99143","99144","99145","99146","99147","99313"]],["4005/1",["99312","99116","99117","99118","99119","99120","99121","99122","99123","99124","99125","99126","99127","99128","99129","99130","99132","99133","99134","99135","99136","99137","99138","99139","99140","99141","99142","99143","99144","99145","99146","99147","99313"]],["4005/2",["99313","99206","99207","99208","99209","99210","99211","99213","99214","99215","99216","99217","99218","99219","99220","99221","99131","99222","99223","99224","99226","99227","99228","99230","99231","99232","99233","99234","99235","99236","99311","99312"]],["4007/1",["99310","99101","99102","99103","99104","99105","99106","99107","99108","99109","99110","99111","99112","99113","99114","99115","99116","99117","99118","99119","99120","99121","99122","99123","99124","99125","99126","99127","99128","99129","99130","99132","99133","99134","99135","99136","99137","99138","99139","99140","99141","99142","99143","99144","99145","99146","99147","99148","99149","99150","99151","99152","99153","99201"]],["4007/2",["99201","99202","99203","99204","99205","99206","99207","99208","99209","99210","99211","99213","99214","99215","99216","99217","99218","99219","99220","99221","99131","99222","99223","99224","99226","99227","99228","99230","99231","99232","99233","99234","99235","99236","99237","99238","99239","99240","99241","99242","99243","99244","99245","99246","99247","99248","99252","99249","99250","99251","99310"]]]};
  const tramCodes={"99101":"02W","99102":"04W","99103":"06W","99104":"08W","99105":"10W","99106":"12W","99107":"14W","99108":"16W","99109":"18W","99110":"20W","99111":"22W","99112":"24W","99113":"26W","99114":"28W","99115":"30W","99116":"32W","99117":"34W","99118":"36W","99119":"38W","99120":"40W","99121":"42W","99122":"44W","99123":"46W","99124":"48W","99125":"50W","99126":"52W","99127":"54W","99128":"56W","99129":"58W","99130":"60W","99131":"39E","99132":"62W","99133":"64W","99134":"66W","99135":"68W","99136":"70W","99137":"72W","99138":"74W","99139":"76W","99140":"WMT","99141":"78W","99142":"80W","99143":"82W","99144":"84W","99145":"86W","99146":"88W","99147":"90W","99148":"92W","99149":"96W","99150":"98W","99151":"100W","99152":"102W","99153":"104W","99201":"KTT","99202":"01E","99203":"03E","99204":"05E","99205":"07E","99206":"09E","99207":"11E","99208":"13E","99209":"15E","99210":"17E","99211":"19E","99212":"WMT","99213":"21E","99214":"23E","99215":"25E","99216":"27E","99217":"29E","99218":"31E","99219":"33E","99220":"35E","99221":"37E","99222":"41E","99223":"43E","99224":"45E","99225":"CBT","99226":"47E","99227":"49E","99228":"51E","99230":"53E","99231":"55E","99232":"57E","99233":"59E","99234":"61E","99235":"63E","99236":"65E","99238":"71E","99239":"73E","99240":"75E","99241":"77E","99242":"79E","99243":"81E","99244":"83E","99245":"85E","99246":"87E","99247":"89E","99248":"91E","99249":"95E","99250":"99E","99251":"101E","99252":"93E","99301":"105","99302":"106","99303":"107","99304":"HVT","99305":"110","99307":"108","99308":"109","99310":"SKT","99312":"NPT","99313":"WST","99237":"69E","99306":"112","99309":"111","99311":"67E","D94":"94W","D97":"97E"};
  const tramHints={"01E":["Kennedy Town MTR","堅尼地城站","坚尼地城站"],"102W":["Kennedy Town MTR","堅尼地城站","坚尼地城站"],"09E":["HKU MTR","香港大學站","香港大学站"],"90W":["HKU MTR","香港大學站","香港大学站"],"15E":["Sai Ying Pun MTR","西營盤站","西营盘站"],"84W":["Sai Ying Pun MTR","西營盤站","西营盘站"],"21E":["Sheung Wan MTR","上環站","上环站"],"76W":["Sheung Wan MTR","上環站","上环站"],"27E":["Central MTR","中環站","中环站"],"70W":["Central MTR","中環站","中环站"],"43E":["Wan Chai MTR","灣仔站","湾仔站"],"56W":["Wan Chai MTR","灣仔站","湾仔站"],"53E":["Causeway Bay MTR","銅鑼灣站","铜锣湾站"],"48W":["Causeway Bay MTR","銅鑼灣站","铜锣湾站"],"59E":["Tin Hau MTR","天后站","天后站"],"40W":["Tin Hau MTR","天后站","天后站"],"65E":["Fortress Hill MTR","炮台山站","炮台山站"],"34W":["Fortress Hill MTR","炮台山站","炮台山站"],"71E":["North Point MTR","北角站","北角站"],"30W":["North Point MTR","北角站","北角站"],"81E":["Quarry Bay MTR","鰂魚涌站","鲗鱼涌站"],"20W":["Quarry Bay MTR","鰂魚涌站","鲗鱼涌站"],"87E":["Tai Koo MTR","太古站","太古站"],"14W":["Tai Koo MTR","太古站","太古站"],"93E":["Sai Wan Ho MTR","西灣河站","西湾河站"],"08W":["Sai Wan Ho MTR","西灣河站","西湾河站"],"SKT":["Shau Kei Wan MTR","筲箕灣站","筲箕湾站"],"HVT":["Happy Valley Racecourse","跑馬地馬場","跑马地马场"],"108":["Happy Valley Racecourse","跑馬地馬場","跑马地马场"],"109":["Happy Valley Racecourse","跑馬地馬場","跑马地马场"],"105":["Times Square","時代廣場","时代广场"],"106":["Times Square","時代廣場","时代广场"],"WMT":["Western Market","西港城","西港城"]},tramOffsets={"99110":36,"99113":45,"99114":38,"99120":43,"99133":84,"99142":36,"99144":42,"99149":82,"99150":54,"99152":44,"99218":41,"99219":84,"99220":102,"99222":39,"99224":43,"99239":38,"99240":83,"99244":101,"99250":59,"99301":77,"99308":58,"99309":37},tramIndex=["99202","99203","99204","99205","99206","99207","99208","99209","99210","99211","99213","99214","99215","99216","99217","99218","99219","99220","99221","99131","99222","99223","99224","99226","99227","99228","99230","99231","99232","99233","99234","99235","99236","99311","99237","99238","99239","99240","99241","99242","99243","99244","99245","99246","99247","99248","99252","99249","D97","99250","99251","99101","99102","99103","99104","99105","99106","99107","99108","99109","99110","99111","99112","99113","99114","99115","99116","99117","99118","99119","99120","99121","99122","99123","99124","99125","99126","99127","99128","99129","99130","99132","99133","99134","99135","99136","99137","99138","99139","99141","99142","99143","99144","99145","99146","99147","99148","D94","99149","99150","99151","99152","99153","99225","99304","99201","99312","99310","99212","99313","99301","99302","99303","99307","99308","99305","99309","99306"];
  const tramSource='https://data.gov.hk/en-data/dataset/hk-td-tis_23-routes-fares-geojson/resource/c0710429-a89c-406f-889b-87d6e4b739b6';
  const tramRouteSource='https://data.gov.hk/en-data/dataset/hk-td-tis_14-routes-fares-xml/resource/f632104e-81d1-4282-b779-6c8b2f10f65c';
  const tramHome='hong-kong-island-tram';
  const tramId=(route,stop)=>tramHome+(route?'-'+route.replace('/','-'):'')+(stop?'-stop-'+stop:'');
  const tramPoint=id=>{const s=tramAtlas.stops[id];return [s[3]-839111.8957254,832867.4188260-s[4]]};
  const tramRouteById=new Map(tramAtlas.routes);
  const tramLanguage=()=>typeof document==='undefined'?0:({'zh-HK':1,'zh-CN':2}[document.documentElement.lang]||0);
  const tramName=(id,lang)=>tramAtlas.stops[id][lang];
  const tramStopLabel=(id,lang)=>tramName(id,lang)+(tramCodes[id]&&tramCodes[id]!=='T'?' · '+tramCodes[id]:'');
  const tramTitle=['Hong Kong Island trams','香港島電車','香港岛电车'];
  const tramCopy={
    route:['Route and direction','路線及方向','路线及方向'],
    network:['Whole network','全線網絡','全线网络'],
    stop:['Tram stop','電車站','电车站'],
    prev:['Previous stop','上一站','上一站'],
    next:['Next stop','下一站','下一站'],
    overview:['Route overview','路線概覽','路线概览'],
    source:['Transport Department stop locations','運輸署電車站位置','运输署电车站位置'],
    order:['Official stop order','官方車站次序','官方车站顺序'],
    operator:['Hong Kong Tramways (current service)','香港電車（最新服務）','香港电车（最新服务）'],
    note:['Double-deck trams are animated for this map. Stops and directions are official; this is not a live arrivals board.','地圖內的雙層電車是模擬動畫。車站和行車方向採用官方資料，不提供實時到站資訊。','地图内的双层电车是模拟动画。车站和行车方向采用官方资料，不提供实时到站信息。']
  };
  const tramTerminal=(id,lang)=>tramName(id,lang).replace(/ Terminus$|總站$|总站$/u,'');
  const tramRouteLabel=(route,lang)=>{const ids=tramRouteById.get(route);return tramTerminal(ids[0],lang)+' → '+tramTerminal(ids.at(-1),lang)};
  function addTramPlaces(route,ids){
    const points=ids.map(tramPoint),xs=points.map(p=>p[0]),zs=points.map(p=>p[1]);
    const mid=(arr)=>[Math.min(...arr),Math.max(...arr)];
    const [l,r]=mid(xs),[t,b]=mid(zs),zoom=Math.min(3,6500/(r-l||1),3900/(b-t||1));
    const base={transit:true,mode:'tram',tramGuide:true,tramRoute:route,detail:''};
    const key=tramId(route);
    places[key]={...base,name:route?tramRouteLabel(route,0):tramTitle[0],x:50+(l+r)/174,y:50+(t+b)/116,zoom,detailZoom:zoom,overview:true};
    for(const id of ids){
      const [x,z]=tramPoint(id);
      places[tramId(route,id)]={...base,tramStop:id,name:tramStopLabel(id,0),x:50+x/87,y:50+z/58,
        zoom:27,detailZoom:32,bearing:14,tilt:52};
    }
  }
  addTramPlaces(null,Object.keys(tramAtlas.stops));
  for(const [route,ids] of tramAtlas.routes)addTramPlaces(route,ids);
  const id=(mode,key,stop)=>'transit-'+mode+(key?'-'+R.slug(key):'')+(stop?'-stop-'+stop.toLowerCase():'');
  const forMode=mode=>R.services.filter(s=>s.mode===mode);
  const keys=mode=>[...new Set(forMode(mode).map(s=>s.key))].sort((a,b)=>a.localeCompare(b,'en',{numeric:true}));
  const stopIds=ss=>[...new Set(ss.flatMap(s=>s.stops.map(([c])=>c)))];
  const stopLabel=c=>R.stops[c][0]+(R.stops[c][4]?' · '+R.stops[c][4]:'');
  for(const mode of modes){
    for(const key of [null,...keys(mode)]){
      const services=forMode(mode).filter(s=>!key||s.key===key),ids=stopIds(services);
      const points=ids.map(c=>R.stops[c][3]),xs=points.map(p=>p[0]),zs=points.map(p=>p[1]);
      const l=Math.min(...xs),r=Math.max(...xs),t=Math.min(...zs),b=Math.max(...zs);
      const base={transit:true,mode,serviceKey:key,detail:''},zoom=Math.min(2.5,6500/(r-l||1),3900/(b-t||1));
      const name=key?(mode==='light'?'Light Rail '+key:key):R.lines[mode].name;
      places[id(mode,key)]={...base,name,x:50+(l+r)/174,y:50+(t+b)/116,zoom,detailZoom:zoom,overview:true};
      for(const code of ids){
        const [x,z]=R.stops[code][3];
        places[id(mode,key,code)]={...base,name:stopLabel(code),transitStop:code,x:50+x/87,y:50+z/58,
          zoom:8,detailZoom:9,bearing:12,tilt:43};
      }
    }
  }
  const trainIds={tung:'tung-chung-train',express:'airport-express-train'};
  for(const [mode,key] of Object.entries(trainIds)){
    const common=places[id(mode)];
    places[key]={trainMode:mode,x:common.x,y:common.y,zoom:28,detailZoom:28,bearing:0,tilt:62,
      name:mode==='tung'?'Tung Chung Line train':'Airport Express train',
      detail:mode==='tung'?'Eight silver cars with five pairs of doors on each side.':'Seven blue passenger cars and a baggage car at the Hong Kong end.'};
  }
  function init(finder,jump){
    const root=document.getElementById('transit-guide'),overlay=document.getElementById('transit-overlay');
    const main=document.createElement('optgroup');main.label='Moving rail services';
    for(const key of Object.values(trainIds))main.append(new Option(places[key].name,key));
    for(const mode of modes)if(mode!=='tram')main.append(new Option(R.lines[mode].name,id(mode)));
    const island=document.createElement('optgroup'),islandOption=new Option(tramTitle[tramLanguage()],tramHome);
    island.setAttribute('translate','no');island.append(islandOption);island.label=tramTitle[tramLanguage()];
    finder.insertBefore(island,finder.querySelector('optgroup[label="Rail stations"]'));
    const activeTramOption=new Option('','');
    finder.insertBefore(main,finder.querySelector('optgroup[label="Rail stations"]'));
    const svg=(tag,attrs)=>{
      const el=document.createElementNS('http://www.w3.org/2000/svg',tag);
      for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);
      overlay.append(el);return el;
    };
    let active=null,staticPaths=[],stops=[],vehicles=[],project=null,width=0,height=0,signature='',lastTime=-1,board=null;
    function show(place){
      active=place?.transit?place:null;caption();project=null;signature='';lastTime=-1;
      if(!active?.tramGuide){
        activeTramOption.remove();
        document.getElementById('place-marker')?.querySelector('span')?.removeAttribute('translate');
      }
      root.replaceChildren();overlay.replaceChildren();staticPaths=[];stops=[];vehicles=[];board=null;root.hidden=!active;
      document.getElementById('scene').dataset.transit=String(!!active);
      if(!active)return;
      if(active.tramGuide){showTram();return}
      const {mode,serviceKey,transitStop}=active,colour=mode==='tram'?'#56636a':R.lines[mode].stripe;
      const services=forMode(mode).filter(s=>(!serviceKey||s.key===serviceKey)&&(!s.race||serviceKey===s.key||transitStop==='RAC'));
      const title=document.createElement('strong');title.textContent=active.name;root.append(title);
      function picker(label,options,value){
        const wrap=document.createElement('label'),select=document.createElement('select');
        wrap.append(document.createTextNode(label),select);select.dataset.field=label;
        for(const [text,key] of options)select.append(new Option(text,key));
        select.value=value;select.onchange=()=>{jump(select.value);root.querySelector('[data-field="'+label+'"]')?.focus({preventScroll:true})};
        root.append(wrap);
      }
      if(trainIds[mode]){
        const key=trainIds[mode],link=document.createElement('button');
        link.type='button';link.textContent=places[key].name;link.onclick=()=>jump(key);root.append(link);
      }
      picker('Rail system',modes.map(m=>[R.lines[m].name,m==='tram'&&mode!=='tram'?tramHome:id(m)]),id(mode));
      picker('Service',[['All services',id(mode)],...keys(mode).map(k=>[k,id(mode,k)])],id(mode,serviceKey));
      const ids=stopIds(serviceKey?services:forMode(mode));
      picker('Stop',[['Whole route',id(mode,serviceKey)],...ids.map(c=>[stopLabel(c),id(mode,serviceKey,c)])],id(mode,serviceKey,transitStop));
      const note=document.createElement('small');
      note.textContent='Moving dots show simulated vehicles. Dashed rings mark underground trains.';root.append(note);
      if(serviceKey==='Race-day branch'||serviceKey==='751P'){
        const special=document.createElement('small');special.textContent=serviceKey==='751P'?'Peak-hour service demonstration.':'Race-day service demonstration.';root.append(special);
      }
      if(transitStop&&(serviceKey||mode==='light'||mode==='tram')){board=document.createElement('span');root.append(board)}
      const ways=new Set(services.flatMap(s=>s.ways.map(Math.abs)));
      for(const kind of mode==='tram'?[]:[0,1,2]){
        const paths=[...ways].map(w=>R.paths[w-1]).filter(p=>p.kind===kind).map(p=>p.points);
        if(paths.length)staticPaths.push({paths,node:svg('path',{class:'service-track'+(kind===2?' tunnel':''),stroke:colour})});
      }
      const terminals=new Set(services.flatMap(s=>[s.stops[0][0],s.stops.at(-1)[0]]));
      const interchanges=new Set(['TAW','HUH','KAT','NAC','SHS','YUL','lr-SHL','lr-YLL','lr-TSL']);
      for(const c of ids){
        const node=svg('circle',{r:transitStop===c?4:2.5,class:'service-stop',stroke:colour,'data-stop':c});
        const title=document.createElementNS(node.namespaceURI,'title');title.textContent=stopLabel(c);node.append(title);
        const label=svg('text',{class:'service-label'});
        label.textContent=R.stops[c][0].replace(/ Terminus$/,'');
        stops.push({node,label,id:c,point:R.stops[c][3],priority:terminals.has(c)?2:interchanges.has(c)?1:0});
      }
      stops.sort((a,b)=>b.priority-a.priority);
      for(const train of R.trains){
        if(mode==='tram'||train.plan.key!==mode||serviceKey&&train.plan.legs[0].key!==serviceKey||!R.operating(train))continue;
        vehicles.push({train,node:svg('circle',{class:'service-vehicle',r:transitStop?4.5:3.4,stroke:colour})});
      }
    }
        const tr=(...v)=>v[tramLanguage()];
    const guide=document.createElement('dialog');
    guide.id='ding-guide';guide.translate=false;guide.setAttribute('aria-labelledby','ding-title');
    document.body.append(guide);
    const launch=document.createElement('button');
    launch.id='ding-open';launch.type='button';launch.translate=false;
    finder.parentNode.append(launch);
    const heading=()=>tr('Tram stops','電車站指南','电车站指南');
    function caption(){
      launch.textContent=heading()+(active?.tramStop?' · '+tramCodes[active.tramStop]:'');
    }
    const direction=i=>{
      const k=tramCodes[i];
      if(['94W','97E'].includes(k))return tr('Depot · no regular route listed','電車廠 · 未列常規班次','电车厂 · 未列常规班次');
      if(k.endsWith('T'))return tr('Terminus','總站','总站');
      return k.endsWith('E')?tr('Eastbound','東行','东行'):k.endsWith('W')?tr('Westbound','西行','西行'):tr('Happy Valley loop','跑馬地環線','跑马地环线');
    };
    const stopText=i=>tramCodes[i]+' · '+tramName(i,tramLanguage())+' / '+tramName(i,tramLanguage()?0:1);
    const nearby=i=>tramHints[tramCodes[i]]?.[tramLanguage()];
    const note=i=>[
      direction(i),nearby(i)&&tr('Near ','鄰近','邻近')+nearby(i),
      tramOffsets[i]&&tr('Approximate pin · operator map differs by about '+tramOffsets[i]+' m','概略位置 · 與電車公司地圖相差約 '+tramOffsets[i]+' 米','概略位置 · 与电车公司地图相差约 '+tramOffsets[i]+' 米'),
      ['94W','97E'].includes(tramCodes[i])&&tr('Approximate operator pin','電車公司概略位置','电车公司概略位置')
    ].filter(Boolean).join(' · ');
    let filterRoute='',queryText='';
    function openGuide(current,service){
      guide.replaceChildren();
      const make=(parent,tag,value,fn)=>{
        const el=document.createElement(tag);el.textContent=value||'';parent.append(el);
        if(fn){el.type='button';el.onclick=fn}
        return el;
      };
      const head=make(guide,'header');
      make(head,'b',heading()).id='ding-title';
      make(head,'button',tr('Close','關閉','关闭'),()=>guide.close());
      const main=make(guide,'div');
      const locate=(i,r)=>{
        guide.close();jump(tramId(r,i));
        document.getElementById('scene').scrollIntoView({block:'nearest'});
      };
      if(current){
        make(main,'button',tr('‹ All stops','‹ 所有車站','‹ 所有车站'),()=>{queryText='';filterRoute='';openGuide()});
        make(main,'h3',stopText(current));
        make(main,'p',note(current));
        make(main,'button',tr('Show on map','在地圖顯示','在地图显示'),()=>locate(current,service)).className='ding-primary';
        const choices=tramAtlas.routes.filter(([,ids])=>ids.includes(current)||tramCodes[current]==='WMT'&&ids.some(i=>tramCodes[i]==='WMT')).sort(([a],[b])=>Number(b===service)-Number(a===service));
        for(const [r,ids] of choices){
          const platform=ids.includes(current)?current:ids.find(i=>tramCodes[i]==='WMT'),at=ids.indexOf(platform),row=make(main,'section');
          make(row,'button',tramRouteLabel(r,tramLanguage())+' · '+(at+1)+'/'+ids.length+' ↗',()=>locate(platform,r)).className='ding-line';
          for(const [delta,key] of [[-1,'prev'],[1,'next']]){
            const i=ids[at+delta];
            if(i)make(row,'button',tramCopy[key][tramLanguage()]+' · '+tramCodes[i]+' '+tramName(i,tramLanguage()),()=>openGuide(i,r));
          }
        }
      }else{
        const search=make(main,'input');search.type='search';search.value=queryText;
        search.placeholder=tr('Name or code · 01E, 104W, 109','站名或編號 · 01E、104W、109','站名或编号 · 01E、104W、109');
        search.setAttribute('aria-label',search.placeholder);
        const lines=make(main,'select');lines.setAttribute('aria-label',tramCopy.route[tramLanguage()]);
        lines.append(new Option(tramCopy.network[tramLanguage()],''));
        for(const [r] of tramAtlas.routes)lines.append(new Option(tramRouteLabel(r,tramLanguage()),r));
        lines.value=filterRoute;
        const count=make(main,'small'),list=make(main,'div');count.setAttribute('aria-live','polite');
        function renderList(){
          queryText=search.value;filterRoute=lines.value;
          const norm=v=>v.toLowerCase().replace(/[ ’'().-]/g,'').replace(/^0([1-9][ew]$)/,'$1');
          const q=norm(queryText);
          const all=tramRouteById.get(filterRoute)||tramIndex;
          const exact=all.filter(i=>norm(tramCodes[i])===q);
          const hits=exact.length?exact:all.filter(i=>[tramCodes[i],...tramAtlas.stops[i].slice(0,3),...(tramHints[tramCodes[i]]||[]),...(tramCodes[i]==='HVT'?['HVT_B','HVT_K']:[])].some(v=>norm(v).includes(q)));
          count.textContent=hits.length+' / '+all.length+' · '+tr('Includes depot pins in network view','全線圖包括車廠','全线图包括车厂');
          list.replaceChildren();
          for(const i of hits){
            const b=make(list,'button',stopText(i),()=>openGuide(i,filterRoute));
            b.className='ding-result';make(b,'small',direction(i));
          }
        }
        search.oninput=lines.onchange=renderList;renderList();
        search.onkeydown=e=>{if(e.key==='Enter')list.firstChild?.click()};
      }
      make(main,'small',tr('Hong Kong Tramways · T codes are map references. Positions are approximate. Routes follow Transport Department stop lists.','香港電車 · 以 T 結尾的代號供地圖索引。位置僅供參考。路線按運輸署站序排列。','香港电车 · 以 T 结尾的代号供地图索引。位置仅供参考。路线按运输署站序排列。'));
      if(!guide.open)guide.showModal();
      (main.querySelector('input')||main.querySelector('button')).focus({preventScroll:true});
      guide.scrollTop=0;
    }
    launch.onclick=()=>openGuide(active?.tramStop,active?.tramRoute);
    caption();

    function showTram(){
      const lang=tramLanguage(),{tramRoute:route,tramStop:stop}=active;
      const selected=tramId(route,stop);
      if(selected===tramHome)activeTramOption.remove();
      else{
        activeTramOption.value=selected;
        activeTramOption.textContent=stop?tramStopLabel(stop,lang):tramRouteLabel(route,lang);
        if(!activeTramOption.parentElement)island.append(activeTramOption);
      }
      finder.value=selected;
      const marker=document.getElementById('place-marker')?.querySelector('span');
      if(marker){
        if(stop){
          marker.setAttribute('translate','no');
          queueMicrotask(()=>{
            if(document.getElementById('scene').dataset.northPlace===selected)marker.textContent=tramStopLabel(stop,lang);
          });
        }else marker.removeAttribute('translate');
      }
      const ordered=route?tramRouteById.get(route):Object.keys(tramAtlas.stops).sort((a,b)=>tramName(a,lang).localeCompare(tramName(b,lang),lang?'zh-HK':'en',{numeric:true}));
      const adorn=(tag,text)=>{const node=document.createElement(tag);node.textContent=text;node.setAttribute('translate','no');root.append(node);return node};
      const select=(field,rows,value)=>{
        const wrap=adorn('label',tramCopy[field][lang]),picker=document.createElement('select');
        picker.setAttribute('aria-label',tramCopy[field][lang]);picker.dataset.tramField=field;wrap.append(picker);
        for(const [label,key] of rows)picker.append(new Option(label,key));
        picker.value=value;picker.onchange=()=>{jump(picker.value);root.querySelector('[data-tram-field="'+field+'"]')?.focus({preventScroll:true})};
      };
      adorn('strong',stop?tramStopLabel(stop,lang):tramTitle[lang]);
      select('route',[[tramCopy.network[lang],tramHome],...tramAtlas.routes.map(([r])=>[tramRouteLabel(r,lang),tramId(r)])],tramId(route));
      select('stop',[[tramCopy.overview[lang],tramId(route)],...ordered.map(c=>[tramStopLabel(c,lang),tramId(route,c)])],tramId(route,stop));
      if(route&&stop){
        const at=ordered.indexOf(stop);
        for(const [delta,field] of [[-1,'prev'],[1,'next']]){
          const button=adorn('button',tramCopy[field][lang]);button.type='button';button.disabled=!ordered[at+delta];
          button.onclick=()=>{jump(tramId(route,ordered[at+delta]));root.querySelector('[data-tram-field="stop"]')?.focus({preventScroll:true})};
        }
        adorn('span',(at+1)+' / '+ordered.length);
      }
      if(stop)adorn('span',note(stop));
      const guideLink=adorn('button',heading());guideLink.type='button';guideLink.onclick=launch.onclick;
      adorn('small',tramCopy.note[lang]);
      const source=adorn('a',tramCopy.source[lang]);source.href=tramSource;
      const routeSource=adorn('a',tramCopy.order[lang]);routeSource.href=tramRouteSource;
      const operator=adorn('a',tramCopy.operator[lang]);operator.href='https://www.hktramways.com/en/interactive-map';
      for(const code of ordered){
        const node=svg('circle',{r:stop===code?5.5:3,class:'service-stop',stroke:'#56636a','data-tram-stop':code});
        const title=document.createElementNS(node.namespaceURI,'title');title.textContent=tramStopLabel(code,lang);title.setAttribute('translate','no');node.append(title);
        const label=svg('text',{class:'service-label',translate:'no'});label.textContent=tramTerminal(code,lang);
        stops.push({id:code,node,label,point:tramPoint(code),priority:ordered[0]===code||ordered.at(-1)===code?2:0});
      }
      stops.sort((a,b)=>b.priority-a.priority);
      // The map's traffic renderers draw trams; the guide overlays stops only.
    }
    new MutationObserver(()=>{
      caption();islandOption.textContent=tramTitle[tramLanguage()];island.label=tramTitle[tramLanguage()];
      if(active?.tramGuide){
        const last=project,w=width,h=height;
        show(active);
        if(last)draw('tram-language',w,h,last);
      }
    }).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
    overlay.onclick=e=>{
      const tram=e.target.dataset.tramStop,code=e.target.dataset.stop;
      if(tram&&active?.tramGuide)jump(tramId(active.tramRoute,tram));
      else if(code&&active)jump(id(active.mode,active.serviceKey,code));
    };
    function locate(node,p){
      const visible=p&&p[0]>=-5&&p[0]<=width+5&&p[1]>=-5&&p[1]<=height+5;
      node.style.display=visible?'':'none';
      if(visible){node.setAttribute('cx',p[0].toFixed(1));node.setAttribute('cy',p[1].toFixed(1))}
      return visible;
    }
    function draw(token,w,h,projection){
      if(!active||!w||!h||token===signature)return;
      signature=token;project=projection;width=w;height=h;lastTime=-1;
      overlay.setAttribute('viewBox','0 0 '+w+' '+h);
      for(const {paths,node} of staticPaths){
        let d='';
        for(const path of paths){
          let prev=null,joined=false;
          for(const point of path){
            const p=project(point);
            if(prev&&p&&!(prev[0]<-8&&p[0]<-8||prev[0]>w+8&&p[0]>w+8||prev[1]<-8&&p[1]<-8||prev[1]>h+8&&p[1]>h+8)){
              if(!joined)d+='M'+prev[0].toFixed(1)+','+prev[1].toFixed(1);
              d+='L'+p[0].toFixed(1)+','+p[1].toFixed(1);joined=true;
            }else joined=false;
            prev=p;
          }
        }
        node.setAttribute('d',d);
      }
      const boxes=[],names=new Set(),budget=w<500?6:12;
      for(const {node,label,id,point} of stops){
        const p=project(point);
        label.style.visibility='hidden';
        if(!locate(node,p)||id===(active.tramStop||active.transitStop)||boxes.length>=budget||names.has(label.textContent))continue;
        const x=p[0]+5,y=p[1]-5,len=label.getComputedTextLength()||Array.from(label.textContent).length*7;
        if(x<2||x+len+3>w||y<15||y>h-2)continue;
        if(boxes.some(b=>x<b[1]+6&&x+len>b[0]-6&&Math.abs(y-b[2])<16))continue;
        label.setAttribute('x',x.toFixed(1));label.setAttribute('y',y.toFixed(1));
        label.style.visibility='visible';boxes.push([x,x+len,y]);names.add(label.textContent);
      }
    }
    function tick(time){
      if(!active||!project||lastTime>=0&&Math.abs(time-lastTime)<.075)return;
      lastTime=time;
      for(const {train,node} of vehicles){
        const state=R.state(train,time),p=R.point(state.phase.track,state.d),q=project([p.x,p.z,p.lift]);
        if(locate(node,q)){
          node.setAttribute('fill',p.kind===2||active.transitStop?'none':R.lines[active.mode].stripe);
          node.setAttribute('stroke-dasharray',p.kind===2?'2 2':'none');
        }
      }
      if(board){
        const next=R.nextAt(active.transitStop,time,active.mode,active.serviceKey);
        const direction=next&&(next.circular?'Circular service':next.terminates?'Terminates here':'towards '+next.dest);
        const message=next?(next.at?'At the platform':'Next vehicle in '+next.seconds+' s')+' · '+direction:'';
        if(board.dataset.message!==message){board.dataset.message=message;board.textContent=message}
      }
    }
    return {show,draw,tick};
  }
  return {places,init,id,keys,trainIds,tramAtlas,tramId,tramPoint,tramRouteLabel,tramStopLabel};
})();
if(typeof module!=='undefined')module.exports=HarbourTransitGuide;
