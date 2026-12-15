/* Browse simulated passenger services and the stops served by each direction. */
const HarbourTransitGuide=(()=>{
  'use strict';
  const R=typeof module==='undefined'?HarbourRail:require('./rail.js');
  const places={},modes=Object.keys(R.lines);
  // HKSAR Transport Department, STOP_TRAM and RSTOP_TRAM, snapshot 2026-12-08.
  // Directional stop IDs, not names or the repeated public terminal code T, identify a platform.
  const tramAtlas={"stops":{"99101":["Chai Wan Road (West bound)","柴灣道 (西行方向)","柴湾道 (西行方向)",841630,815323],"99102":["Sun Sing Street (West bound)","新成街 (西行方向)","新成街 (西行方向)",841309,815633],"99103":["Hoi Foo Street (West bound)","海富街 (西行方向)","海富街 (西行方向)",841163,815726],"99104":["Holy Cross Path (West bound)","聖十字徑 (西行方向)","圣十字径 (西行方向)",840988,815812],"99105":["Tai Hong Street (West bound)","太康街 (西行方向)","太康街 (西行方向)",840820,816032],"99106":["Tai Koo Shing Road (West bound)","太古城道 (西行方向)","太古城道 (西行方向)",840745,816135],"99107":["Kornhill (West bound)","康山 (西行方向)","康山 (西行方向)",840301,816191],"99108":["Shipyard Lane (West bound)","船塢里 (西行方向)","船坞里 (西行方向)",840072,816195],"99109":["Mount Parker Road (West bound)","柏架山道 (西行方向)","柏架山道 (西行方向)",839896,816217],"99110":["Finnie Street (West bound)","芬尼街 (西行方向)","芬尼街 (西行方向)",839663,816632],"99111":["Java Road (West bound)","渣華道 (西行方向)","渣华道 (西行方向)",839587,816871],"99112":["Healthy Street East (West bound)","健康東街 (西行方向)","健康东街 (西行方向)",839417,816980],"99113":["Healthy Street West (West bound)","健康西街 (西行方向)","健康西街 (西行方向)",839175,817017],"99114":["Tin Chiu Street (West bound)","電照街 (西行方向)","电照街 (西行方向)",839029,816993],"99115":["Shu Kuk Street (West bound)","書局街 (西行方向)","书局街 (西行方向)",838720,816926],"99116":["North Point Road (West bound)","北角道 (西行方向)","北角道 (西行方向)",838350,816844],"99117":["Fortress Hill (West bound)","炮台山 (西行方向)","炮台山 (西行方向)",838067,816694],"99118":["Jupiter Street (West bound)","木星街 (西行方向)","木星街 (西行方向)",837922,816415],"99119":["Lau Li Street (West bound)","琉璃街 (西行方向)","琉璃街 (西行方向)",837905,816177],"99120":["Lau Sin Street (West bound)","留仙街 (西行方向)","留仙街 (西行方向)",837846,815976],"99121":["Victoria Park (West bound)","維多利亞公園 (西行方向)","维多利亚公园 (西行方向)",837580,815755],"99122":["Shelter Street (West bound)","信德街 (西行方向)","信德街 (西行方向)",837424,815643],"99123":["Pennington Street (West bound)","邊寧頓街 (西行方向)","边宁顿街 (西行方向)",837269,815626],"99124":["Paterson Street (West bound)","百德新街 (西行方向)","百德新街 (西行方向)",837152,815666],"99125":["Canal Road West (West bound)","堅拿道西 (西行方向)","坚拿道西 (西行方向)",836719,815609],"99126":["Tonnochy Road (West bound)","杜老誌道 (西行方向)","杜老志道 (西行方向)",836350,815478],"99127":["Burrows Street (West bound)","巴路士街 (西行方向)","巴路士街 (西行方向)",836169,815377],"99128":["O'Brien Road (West bound)","柯布連道 (西行方向)","柯布连道 (西行方向)",835911,815298],"99129":["Swatow Street (West bound)","汕頭街 (西行方向)","汕头街 (西行方向)",835772,815282],"99130":["Gresson Street (West bound)","機利臣街 (西行方向)","机利臣街 (西行方向)",835576,815362],"99131":["Fenwick Street (East bound)","分域街 (東行方向)","分域街 (东行方向)",835568,815377],"99132":["Arsenal Street (West bound)","軍器廠街 (西行方向)","军器厂街 (西行方向)",835406,815434],"99133":["Admiralty MTR Station (West bound)","金鐘港鐵站 (西行方向)","金钟港铁站 (西行方向)",834997,815490],"99134":["Cotton Tree Drive (West bound)","紅棉道 (西行方向)","红棉道 (西行方向)",834825,815594],"99135":["Bank Street (West bound)","銀行街 (西行方向)","银行街 (西行方向)",834493,815750],"99136":["Pedder Street (West bound)","畢打街 (西行方向)","毕打街 (西行方向)",834319,815876],"99137":["Pottinger Street (West bound)","砵甸乍街 (西行方向)","砵甸乍街 (西行方向)",834176,816068],"99138":["Gilman Street (West bound)","機利文街 (西行方向)","机利文街 (西行方向)",834008,816262],"99139":["Man Wah Lane (West bound)","文華里 (西行方向)","文华里 (西行方向)",833804,816378],"99140":["Western Market Terminus","上環街市(西港城)總站","上环街市(西港城)总站",833569,816441],"99141":["Macau Ferry Terminal (West bound)","港澳碼頭 (西行方向)","港澳码头 (西行方向)",833487,816539],"99142":["Connaught Road West (West bound)","干諾道西 (西行方向)","干诺道西 (西行方向)",833374,816569],"99143":["Sutherland Street (West bound)","修打蘭街 (西行方向)","修打兰街 (西行方向)",833095,816536],"99144":["Eastern Street (West bound)","東邊街 (西行方向)","东边街 (西行方向)",832889,816550],"99145":["Western Street (West bound)","西邊街 (西行方向)","西边街 (西行方向)",832581,816560],"99146":["Water Street (West bound)","水街 (西行方向)","水街 (西行方向)",832368,816510],"99147":["Whitty Street (West bound)","屈地街 (西行方向)","屈地街 (西行方向)",832136,816442],"99148":["Hill Road (West bound)","山道 (西行方向)","山道 (西行方向)",831904,816459],"99149":["Queen's Road West (West bound)","皇后大道西 (西行方向)","皇后大道西 (西行方向)",831655,816360],"99150":["Kennedy Town Praya (West bound)","堅尼地城海傍 (西行方向)","坚尼地城海傍 (西行方向)",831475,816159],"99151":["Sands Street (West bound)","山市街 (西行方向)","山市街 (西行方向)",831370,816068],"99152":["Smithfield (West bound)","士美菲路 (西行方向)","士美菲路 (西行方向)",831201,816033],"99153":["Davis Street (West bound)","爹核士街 (西行方向)","爹核士街 (西行方向)",831132,816020],"99201":["Kennedy Town Terminus","堅尼地城總站","坚尼地城总站",831057,816014],"99202":["North Street (East bound)","北街 (東行方向)","北街 (东行方向)",831312,816059],"99203":["Holland Street (East bound)","荷蘭街 (東行方向)","荷兰街 (东行方向)",831495,816189],"99204":["Queen's Road West (East bound)","皇后大道西 (東行方向)","皇后大道西 (东行方向)",831670,816411],"99205":["Hill Road (East bound)","山道 (東行方向)","山道 (东行方向)",831876,816474],"99206":["Whitty Street (East bound)","屈地街 (東行方向)","屈地街 (东行方向)",832101,816437],"99207":["Water Street (East bound)","水街 (東行方向)","水街 (东行方向)",832322,816504],"99208":["Western Street (East bound)","西邊街 (東行方向)","西边街 (东行方向)",832535,816566],"99209":["Eastern Street (East bound)","東邊街 (東行方向)","东边街 (东行方向)",832843,816557],"99210":["Queen Street (East bound)","皇后街 (東行方向)","皇后街 (东行方向)",833198,816534],"99211":["Macau Ferry Terminal (East bound)","港澳碼頭 (東行方向)","港澳码头 (东行方向)",833510,816541],"99212":["Western Market Terminus","上環街市(西港城)總站","上环街市(西港城)总站",833570,816445],"99213":["Hillier Street (East bound)","禧利街 (東行方向)","禧利街 (东行方向)",833695,816415],"99214":["Gilman Street (East bound)","機利文街 (東行方向)","机利文街 (东行方向)",833979,816288],"99215":["Jubilee Street (East bound)","租庇利街 (東行方向)","租庇利街 (东行方向)",834082,816202],"99216":["Pedder Street (East bound)","畢打街 (東行方向)","毕打街 (东行方向)",834285,815927],"99217":["Ice House Street (East bound)","雪廠街 (東行方向)","雪厂街 (东行方向)",834386,815796],"99218":["Bank Street (East bound)","銀行街 (東行方向)","银行街 (东行方向)",834555,815740],"99219":["Murray Road (East bound)","美利道 (東行方向)","美利道 (东行方向)",834735,815651],"99220":["Admiralty MTR Station (East bound)","金鐘港鐵站 (東行方向)","金钟港铁站 (东行方向)",834981,815505],"99221":["Arsenal Street (East bound)","軍器廠街 (東行方向)","军器厂街 (东行方向)",835371,815444],"99222":["Luard Road (East bound)","盧押道 (東行方向)","卢押道 (东行方向)",835766,815289],"99223":["O'Brien Road (East bound)","柯布連道 (東行方向)","柯布连道 (东行方向)",835889,815303],"99224":["Fleming Road (East bound)","菲林明道 (東行方向)","菲林明道 (东行方向)",836118,815355],"99225":["Causeway Bay Terminus","銅鑼灣總站","铜锣湾总站",837314,815601],"99226":["Tonnochy Road (East bound)","杜老誌道 (東行方向)","杜老志道 (东行方向)",836358,815488],"99227":["Canal Road West (East bound)","堅拿道西 (東行方向)","坚拿道西 (东行方向)",836690,815605],"99228":["Percival Street (East bound)","波斯富街 (東行方向)","波斯富街 (东行方向)",836899,815689],"99230":["Paterson Street (East bound)","百德新街 (東行方向)","百德新街 (东行方向)",837222,815649],"99231":["Shelter Street (East bound)","信德街 (東行方向)","信德街 (东行方向)",837404,815639],"99232":["Victoria Park (East bound)","維多利亞公園 (東行方向)","维多利亚公园 (东行方向)",837555,815745],"99233":["Hing Fat Street (East bound)","興發街 (東行方向)","兴发街 (东行方向)",837745,815883],"99234":["Wing Hing Street (East bound)","永興街 (東行方向)","永兴街 (东行方向)",837914,816250],"99235":["Jupiter Street (East bound)","木星街 (東行方向)","木星街 (东行方向)",837917,816393],"99236":["Fortress Hill (East bound)","炮台山 (東行方向)","炮台山 (东行方向)",838063,816701],"99237":["North Point Road (East bound)","北角道 (東行方向)","北角道 (东行方向)",838350,816851],"99238":["Shu Kuk Street (East bound)","書局街 (東行方向)","书局街 (东行方向)",838718,816932],"99239":["Tin Chiu Street (East bound)","電照街 (東行方向)","电照街 (东行方向)",839027,817000],"99240":["Healthy Street West (East bound)","健康西街 (東行方向)","健康西街 (东行方向)",839185,817024],"99241":["Healthy Street East (East bound)","健康東街 (東行方向)","健康东街 (东行方向)",839432,816981],"99242":["Java Road (East bound)","渣華道 (東行方向)","渣华道 (东行方向)",839586,816884],"99243":["Finnie Street (East bound)","芬尼街 (東行方向)","芬尼街 (东行方向)",839670,816634],"99244":["Mount Parker Road (East bound)","柏架山道 (東行方向)","柏架山道 (东行方向)",839798,816319],"99245":["Shipyard Lane (East bound)","船塢里 (東行方向)","船坞里 (东行方向)",840077,816202],"99246":["Kornhill (East bound)","康山 (東行方向)","康山 (东行方向)",840305,816198],"99247":["Tai Koo Shing Road (East bound)","太古城道 (東行方向)","太古城道 (东行方向)",840756,816130],"99248":["Tai Hong Street (East bound)","太康街 (東行方向)","太康街 (东行方向)",840831,816028],"99249":["Hoi Foo Street (East bound)","海富街 (東行方向)","海富街 (东行方向)",841174,815730],"99250":["Nam Hong Street (East bound)","南康街 (東行方向)","南康街 (东行方向)",841368,815548],"99251":["Chai Wan Road (East bound)","柴灣道 (東行方向)","柴湾道 (东行方向)",841672,815324],"99252":["Tai On Street (East bound)","太安街 (東行方向)","太安街 (东行方向)",840896,815939],"99301":["Foo Ming Street","富明街","富明街",836896,815609],"99302":["Leighton Road","禮頓道","礼顿道",836838,815349],"99303":["Broadwood Road","樂活道","乐活道",836968,815010],"99304":["Happy Valley Terminus","跑馬地總站","跑马地总站",837018,814554],"99305":["Queen's Road East","皇后大道東","皇后大道东",836531,815063],"99306":["Hennessy Road","軒尼詩道","轩尼诗道",836552,815516],"99307":["Wong Nai Chung Road","黃泥涌道","黄泥涌道",837076,814771],"99308":["Colonial Cemetery","天主教墳場","天主教坟场",836628,814749],"99309":["Leighton Road","禮頓道","礼顿道",836651,815228],"99310":["Shau Kei Wan Terminus","筲箕灣總站","筲箕湾总站",841765,815450],"99311":["North Point Road (East bound)","北角道 (東行方向)","北角道 (东行方向)",838313,816911],"99312":["North Point Terminus","北角總站","北角总站",838524,816918],"99313":["Shek Tong Tsui Terminus","石塘咀總站","石塘咀总站",831961,816467]},"routes":[["4001/1",["99310","99101","99102","99103","99104","99105","99106","99107","99108","99109","99110","99111","99112","99113","99114","99115","99116","99117","99118","99119","99120","99121","99122","99123","99124","99125","99126","99127","99128","99129","99130","99132","99133","99134","99135","99136","99137","99138","99139","99140"]],["4001/2",["99212","99213","99214","99215","99216","99217","99218","99219","99220","99221","99131","99222","99223","99224","99226","99227","99228","99230","99231","99232","99233","99234","99235","99236","99237","99238","99239","99240","99241","99242","99243","99244","99245","99246","99247","99248","99252","99249","99250","99251","99310"]],["4002/1",["99310","99101","99102","99103","99104","99105","99106","99107","99108","99109","99110","99111","99112","99113","99114","99115","99116","99117","99118","99119","99120","99121","99122","99123","99124","99301","99302","99303","99307","99304"]],["4002/2",["99304","99308","99305","99309","99306","99227","99228","99230","99231","99232","99233","99234","99235","99236","99237","99238","99239","99240","99241","99242","99243","99244","99245","99246","99247","99248","99252","99249","99250","99251","99310"]],["4003/1",["99201","99202","99203","99204","99205","99206","99207","99208","99209","99210","99211","99213","99214","99215","99216","99217","99218","99219","99220","99221","99131","99222","99223","99224","99226","99227","99301","99302","99303","99307","99304"]],["4003/2",["99304","99308","99305","99309","99306","99126","99127","99128","99129","99130","99132","99133","99134","99135","99136","99137","99138","99139","99140","99141","99142","99143","99144","99145","99146","99147","99148","99149","99150","99151","99152","99153","99201"]],["4004/1",["99313","99206","99207","99208","99209","99210","99211","99213","99214","99215","99216","99217","99218","99219","99220","99221","99131","99222","99223","99224","99226","99227","99228","99230","99225"]],["4004/2",["99225","99123","99124","99125","99126","99127","99128","99129","99130","99132","99133","99134","99135","99136","99137","99138","99139","99140","99141","99142","99143","99144","99145","99146","99147","99313"]],["4005/1",["99312","99116","99117","99118","99119","99120","99121","99122","99123","99124","99125","99126","99127","99128","99129","99130","99132","99133","99134","99135","99136","99137","99138","99139","99140","99141","99142","99143","99144","99145","99146","99147","99313"]],["4005/2",["99313","99206","99207","99208","99209","99210","99211","99213","99214","99215","99216","99217","99218","99219","99220","99221","99131","99222","99223","99224","99226","99227","99228","99230","99231","99232","99233","99234","99235","99236","99311","99312"]],["4007/1",["99310","99101","99102","99103","99104","99105","99106","99107","99108","99109","99110","99111","99112","99113","99114","99115","99116","99117","99118","99119","99120","99121","99122","99123","99124","99125","99126","99127","99128","99129","99130","99132","99133","99134","99135","99136","99137","99138","99139","99140","99141","99142","99143","99144","99145","99146","99147","99148","99149","99150","99151","99152","99153","99201"]],["4007/2",["99201","99202","99203","99204","99205","99206","99207","99208","99209","99210","99211","99213","99214","99215","99216","99217","99218","99219","99220","99221","99131","99222","99223","99224","99226","99227","99228","99230","99231","99232","99233","99234","99235","99236","99237","99238","99239","99240","99241","99242","99243","99244","99245","99246","99247","99248","99252","99249","99250","99251","99310"]]]};
  const tramCodes={"99101":"02W","99102":"04W","99103":"06W","99104":"08W","99105":"10W","99106":"12W","99107":"14W","99108":"16W","99109":"18W","99110":"20W","99111":"22W","99112":"24W","99113":"26W","99114":"28W","99115":"30W","99116":"32W","99117":"34W","99118":"36W","99119":"38W","99120":"40W","99121":"42W","99122":"44W","99123":"46W","99124":"48W","99125":"50W","99126":"52W","99127":"54W","99128":"56W","99129":"58W","99130":"60W","99131":"39E","99132":"62W","99133":"64W","99134":"66W","99135":"68W","99136":"70W","99137":"72W","99138":"74W","99139":"76W","99140":"T","99141":"78W","99142":"80W","99143":"82W","99144":"84W","99145":"86W","99146":"88W","99147":"90W","99148":"92W","99149":"96W","99150":"98W","99151":"100W","99152":"102W","99153":"104W","99201":"T","99202":"01E","99203":"03E","99204":"05E","99205":"07E","99206":"09E","99207":"11E","99208":"13E","99209":"15E","99210":"17E","99211":"19E","99212":"T","99213":"21E","99214":"23E","99215":"25E","99216":"27E","99217":"29E","99218":"31E","99219":"33E","99220":"35E","99221":"37E","99222":"41E","99223":"43E","99224":"45E","99225":"T","99226":"47E","99227":"49E","99228":"51E","99230":"53E","99231":"55E","99232":"57E","99233":"59E","99234":"61E","99235":"63E","99236":"65E","99238":"71E","99239":"73E","99240":"75E","99241":"77E","99242":"79E","99243":"81E","99244":"83E","99245":"85E","99246":"87E","99247":"89E","99248":"91E","99249":"95E","99250":"99E","99251":"101E","99252":"93E","99301":"105","99302":"106","99303":"107","99304":"T","99305":"110","99307":"108","99308":"109","99310":"T","99312":"T","99313":"T"};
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
      active=place?.transit?place:null;project=null;signature='';lastTime=-1;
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
        if(train.plan.key!==mode||serviceKey&&train.plan.legs[0].key!==serviceKey||!R.operating(train))continue;
        vehicles.push({train,node:svg('circle',{class:'service-vehicle',r:transitStop?4.5:3.4,stroke:colour})});
      }
    }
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
      // Use the street model's vehicles, not timetable/API data; the selected direction filters guides, not scenery.
      for(const train of R.trains){
        if(train.plan.key!=='tram'||!R.operating(train))continue;
        const node=svg('path',{class:'service-vehicle',d:'M-7,4v-7h1v-3q6,-2 12,0v3h1v7z M-4,-5h3v2h-3z M1,-5h3v2h-3z M-4,-1h3v2h-3z M1,-1h3v2h-3z','fill-rule':'evenodd',fill:'#354d56',stroke:'#fff','stroke-width':'.55'});
        vehicles.push({train,node,tram:true});
      }
    }
    new MutationObserver(()=>{
      islandOption.textContent=tramTitle[tramLanguage()];island.label=tramTitle[tramLanguage()];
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
      for(const {train,node,tram} of vehicles){
        const state=R.state(train,time),p=R.point(state.phase.track,state.d),q=project([p.x,p.z,p.lift]);
        if(tram){
          if(locate(node,q))node.setAttribute('transform','translate('+q[0].toFixed(1)+' '+q[1].toFixed(1)+')');
        }else if(locate(node,q)){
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
