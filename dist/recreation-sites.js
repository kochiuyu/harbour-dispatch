/* Native map geometry for Tai Hang Tung Recreation Ground and Shek O Beach.
   Coordinates use the shared east/south metre grid. See docs/recreation-sites.md. */
const HarbourRecreation=(()=>{
  'use strict';
  const grounds=typeof module==='undefined'?HarbourRecreationData:require('./recreation-data.js');
  const sports=typeof module==='undefined'?HarbourWanChaiSportsArt:require('./wan-chai-sports-art.js');
  const venues=typeof module==='undefined'?HarbourWanChaiSportsData:require('./wan-chai-sports-data.js');
  const westK=typeof module==='undefined'?HarbourWestKVenues:require('./west-kowloon-venues.js');
  const kowloon=typeof module==='undefined'?HarbourKowloonGardens:require('./kowloon-gardens.js');
  const lantau=typeof module==='undefined'?HarbourLantauVenues:require('./lantau-venues.js');
  const airportPlaces=typeof module==='undefined'?HarbourAirportPlaces:require('./airport-places.js');
  const southern=typeof module==='undefined'?HarbourSouthernParks:require('./southern-parks.js');
  const laiChiWo=typeof module==='undefined'?HarbourLaiChiWo:require('./lai-chi-wo.js');
  const taiFuTai=typeof module==='undefined'?HarbourTaiFuTai:require('./tai-fu-tai.js');
  const greenHub=typeof module==='undefined'?HarbourGreenHub:require('./green-hub.js');
  const luiSengChun=typeof module==='undefined'?HarbourLuiSengChun:require('./lui-seng-chun.js');
  const riviera=typeof module==='undefined'?HarbourRivieraPark:require('./riviera-park.js');
  const tungEast=typeof module==='undefined'?HarbourTungEast:require('./tung-chung-east.js');
  const blake=typeof module==='undefined'?HarbourBlakePier:require('./blake-pier.js');
  const lakeside=typeof module==='undefined'?HarbourCuhkLakeside:require('./cuhk-lakeside.js');
  const filmArchive=typeof module==='undefined'?HarbourFilmArchive:require('./film-archive.js');
  const pagoda='ping-shan-tsui-sing-lau-pagoda';
  // Lands Department Building object 269296, 4.3 to 17.0 mPD. Surveyed
  // lower hexagon in local metres. Upper brickwork and eaves are illustrative.
  const pagodaRing=[[-20420.14,-1510.67],[-20417.76,-1511.98],[-20417.75,-1515.10],
    [-20420.27,-1516.29],[-20422.72,-1514.95],[-20422.71,-1511.88]];
  const pagodaPoint=[-20420.23,-1513.48];
  const pagodaTiers=[[.23,4.4,1,'door'],[4.98,8.26,.81,'arch'],[8.78,12.02,.65,'round']];
  const pagodaPlanRing=(scale)=>pagodaRing.map(([x,z])=>[
    pagodaPoint[0]+(x-pagodaPoint[0])*scale,pagodaPoint[1]+(z-pagodaPoint[1])*scale]);
  const heritageSites=[
    blake.site,
    // Chart bookmark only; retain both stock Stanley packet rings (LandsD 262132).
    // Building history: https://www.amo.gov.hk/en/historic-buildings/monuments/hong-kong-island/monuments_25/index.html
    {id:'old-stanley-police-station',name:'Old Stanley Police Station',point:[891.29,24020.14],
      zoom:40,detailZoom:4.6,bearing:175,tilt:48,chartOnly:true,
      detail:'Built in 1859, the former police station is a declared monument. This 2D close-up uses the existing mapped building outline and shows the gap inside it.'},
    filmArchive.site,
    // Existing LandsD island survey, OID 257064; the former clubhouse is not the whole arts venue.
    // Heritage assessment figure 3: https://www.amo.gov.hk/filemanager/amo/common/form/AAB_20_2011-12_v2.pdf#page=13
    {id:'oil-street-art-space',name:'Oi! Oil Street Art Space (Former Clubhouse)',point:[-1177.74,16208.57],
      zoom:40,detailZoom:4.6,bearing:175,tilt:48,chartOnly:true,
      detail:'This 2D view centres on the red-brick former yacht clubhouse at Oi! Oil Street Art Space. The neighbouring annexes and newer buildings are not part of the clubhouse.'},
    // Existing LandsD CBD survey, OID 212890: Central Pier No. 8, not a plan of the museum interior.
    // Museum location: https://www.hkmaritimemuseum.org/plan-your-visit
    {id:'hong-kong-maritime-museum',name:'Hong Kong Maritime Museum',point:[-4369,16441],
      zoom:24,detailZoom:7,bearing:12,tilt:50,chartOnly:true,
      detail:'The museum is at Central Pier No. 8, next to the Star Ferry pier (No. 7). This 2D view uses the existing mapped outline of Pier No. 8.'},
    // Original Block 41 only (LandsD Building OID 61207); the adjoining building is separate.
    // https://www.heritage.gov.hk/en/about-us/revitalisation-scheme/mei-ho-house/index.html
    {id:'mei-ho-house',name:'Mei Ho House',point:[-4202.6859845456975,11205.770183852917],
      zoom:40,detailZoom:5,bearing:15,tilt:47,chartOnly:true,
      detail:'Two parallel wings meet at a central link, giving Mei Ho House its H-shaped outline.'},
    // Modern exhibition hall only, not the tomb or its protective canopy. LandsD Building OID 252259.
    // https://hk.history.museum/en/web/mh/about-us/lei-cheng-uk-han-tomb-museum.html
    {id:'lei-cheng-uk-han-tomb-museum-exhibition-hall',name:'Lei Cheng Uk Han Tomb Museum (Exhibition Hall)',point:[-4579.5,10775.5],
      zoom:40,detailZoom:5,bearing:15,tilt:47,chartOnly:true,
      detail:'The notched outline at the centre is the museum’s modern exhibition hall. The ancient tomb and its protective canopy are separate from this building.'},
    // Existing Mei Foo station chart, two Low Zone exhibition halls only (P and Q).
    // Operator map: https://www.jtia.hk/_files/ugd/8fc01b_db9600aedd9b4e2f882c78b8bdba4fa6.pdf#page=1
    // Government GeoAddresses: The Gallery 3267122093T20050430; Heritage Hall 3268422098T20050430.
    {id:'jao-tsung-i-academy-low-zone',name:'Jao Tsung-I Academy (Low Zone)',point:[-6436,10770],
      zoom:40,detailZoom:5,bearing:15,tilt:47,chartOnly:true,
      detail:'The longer building on the Castle Peak Road side is The Gallery (Block P). Across the courtyard is the shorter Heritage Hall (Block Q).'},
    greenHub.place,
    luiSengChun.site,
    taiFuTai.site,
    // AMO plan KM 4, plan_45.pdf. LandsD Building 261017 in the CBD chart.
    {id:'former-kowloon-british-school',name:'Former Kowloon British School',point:[-3329,14798],
      zoom:40,detailZoom:5,bearing:15,tilt:47,chartOnly:true,
      detail:'The former school at 136 Nathan Road, Tsim Sha Tsui, was declared a monument in 1991. The pin marks the school building.'},
    // AMO plan KM 1, plan_24.pdf. LandsD Building 118248 in the CBD chart.
    {id:'hong-kong-observatory-1883-building',name:'Hong Kong Observatory (1883 Building)',point:[-3124,14731],
      zoom:40,detailZoom:5,bearing:15,tilt:47,chartOnly:true,
      detail:'The 1883 Building at 134A Nathan Road has arched windows and long verandas. Hong Kong Observatory was declared a monument in 1984.'},
    // AMO plan KM9818, plan_116.pdf. LandsD Building 223210 in the CBD chart.
    {id:'kowloon-union-church',name:'Kowloon Union Church',point:[-3281,14356],
      zoom:40,detailZoom:5,bearing:15,tilt:47,chartOnly:true,
      detail:'This red-brick church at 4 Jordan Road opened in 1931. It was declared a monument in 2017.'},
    // LandsD via CSDI landsd_rcd_1637211194312_35158, layer 0, Building 5160035449T20210324.
    // EPSG:2326 to chart metres [E-839111.8957254,832867.418826-N]. AFCD point E851596 N835445.
    {id:'hoi-ha-visitor-centre',name:'Hoi Ha Visitor Centre',point:[12484.10427,-2577.58117],
      zoom:40,detailZoom:5,bearing:15,tilt:47,chartOnly:true,
      chartOutline:'M12487.34273,-2591.03343L12492.19652,-2588.23985L12496.99691,-2585.47701L12489.41657,-2571.58636L12479.52262,-2577.08727L12484.56274,-2586.07568Z',
      detail:'The outline shows one surveyed building at 333 Hoi Ha Road. © Hong Kong SAR Government, Lands Department via CSDI.'},
    // AMO declared-monument polygon 23 (AM94-0563(02)); a point, not a footprint.
    // Interior point EPSG:2326 E840924.4777254467 N811587.4748125352. See docs/recreation-sites.md.
    {id:'tai-tam-tuk-memorial-stone',name:'Tai Tam Tuk Reservoir Memorial Stone',point:[1812.58,21279.94],
      zoom:24,detailZoom:24,chartOnly:true,
      detail:'The stone commemorates the completion of the Tai Tam Reservoir Scheme in 1918. The marker locates the stone, not the nearby valve house. Source: Antiquities and Monuments Office via CSDI.'},
    // AMO 119 (AM82-0297) and named LandsD Building 100000; a point on the existing chart.
    // Survey-ring centroid E834986.2571878142 N834390.8754511963 (EPSG:2326). See docs/recreation-sites.md.
    {id:'man-mo-temple-tai-po',name:'Man Mo Temple, Tai Po',point:[-4125.64,-1523.46],
      zoom:24,detailZoom:24,chartOnly:true,
      detail:"This temple on Fu Shin Street opened in 1892 for meetings, arbitration and worship in Tai Wo Market. It became a declared monument in 1984. The ring locates the temple, not its entrance."},
    // Law Uk: existing Chai Wan station survey; heritage plan identifies the historic house, not the whole site.
    // https://www.amo.gov.hk/filemanager/amo/common/form/plan/plan_38.pdf | LandsD Building OID 75346.
    {id:'law-uk-folk-museum',name:'Law Uk Folk Museum',point:[3190.46,18926.92],
      zoom:40,detailZoom:4.6,bearing:175,tilt:48,chartOnly:true,
      detail:'The building at the centre is Law Uk, a Hakka house in Chai Wan. Its indented outline is shown on the 2D map; the separate building to the south is not part of the historic house.'},
    // Four surveyed buildings fronting Stone Nullah Lane; see docs/blue-house-chart.md.
    {id:'blue-house-wan-chai',name:'Blue House (Wan Chai)',point:[-3125.44,17861.33],
      zoom:40,detailZoom:5,bearing:15,tilt:47,chartOnly:true,
      detail:'The four adjoining outlines mark the Blue House frontage on Stone Nullah Lane. The rest of the Blue House Cluster is not highlighted.'},
    // Wan Chai temple building only: LandsD Building 69040, checked against AMO AM86-0355(01).
    // https://www.amo.gov.hk/en/historic-buildings/monuments/hong-kong-island/monuments_122/index.html
    {id:'wan-chai-yuk-hui-temple',name:'Wan Chai Yuk Hui Temple (Pak Tai Temple)',point:[-3157,17972],
      zoom:40,detailZoom:5,bearing:15,tilt:47,chartOnly:true,
      detail:'This 2D close-up centres on the surveyed temple building on Lung On Street, not the full declared monument boundary.'},
    // Kom Tong Hall only: LandsD Building 116363. Use its surveyed stock outline.
    // https://www.amo.gov.hk/en/historic-buildings/monuments/hong-kong-island/monuments_98/index.html
    {id:'kom-tong-hall',name:'Kom Tong Hall (Dr Sun Yat-sen Museum)',point:[-5531,16966],
      zoom:40,detailZoom:5,bearing:15,tilt:47,chartOnly:true,
      detail:'Built in 1914 as a residence, Kom Tong Hall now houses the Dr Sun Yat-sen Museum. The outline at the centre is the museum building, not its grounds.'},
    // Ping Shan Tang Ancestral Hall only: LandsD Building 234683. Do not include the southern Yu Kiu hall.
    // https://www.amo.gov.hk/en/heritage-trails/ping-shan-heritage-trail/tang-ancestral-hall/index.html
    {id:'ping-shan-tang-ancestral-hall',name:'Tang Ancestral Hall (Ping Shan)',point:[-20195,-1096],
      zoom:40,detailZoom:5,bearing:15,tilt:47,chartOnly:true,
      detail:'This 2D close-up centres on Ping Shan Tang Ancestral Hall, not the separate Yu Kiu Ancestral Hall to the south.'},
    // Flagstaff House main block only: LandsD Building 178624. No new map geometry.
    // https://hk.art.museum/en/web/ma/tea-ware.html
    {id:'flagstaff-house-museum-of-tea-ware',name:'Flagstaff House Museum of Tea Ware',point:[-4327,17353],
      zoom:40,detailZoom:5,bearing:15,tilt:47,chartOnly:true,
      detail:'This 2D close-up centres on Flagstaff House, the main building of the Museum of Tea Ware, rather than the separate K.S. Lo Gallery.'},
    // Main block only: LandsD Building 181560, original CBD survey. No new map geometry.
    // https://www.amo.gov.hk/en/heritage-trails/cw-trails/sheungwan/section-b/b20/index.html | https://www.hkmms.org.hk/en/visit-us/hours-location/
    {id:'hong-kong-museum-of-medical-sciences',name:'Hong Kong Museum of Medical Sciences',point:[-5756.10,16802.68],
      zoom:40,detailZoom:5,bearing:15,tilt:47,chartOnly:true,
      detail:'The main building of the Old Pathological Institute at 2 Caine Lane now houses the museum. This 2D view centres on its surveyed outline, not the neighbouring buildings.'},
    {id:pagoda,name:'Tsui Sing Lau Pagoda',point:pagodaPoint,zoom:40,detailZoom:140,bearing:30,tilt:72,lookHeight:5,
      detail:'This three-storey grey-brick pagoda on the Ping Shan Heritage Trail stands about 13 metres high. Look for the hexagonal plan and zigzag brick eaves. The upper storeys are illustrative. Footprint and height © Hong Kong SAR Government, Lands Department, via the Common Spatial Data Infrastructure (CSDI) Portal.'}
  ];
  const data={...lakeside.data,...tungEast.data,...filmArchive.data,...riviera.data,...luiSengChun.data,...greenHub.data,...taiFuTai.data,...laiChiWo.data,...grounds,...venues,...kowloon.data,...lantau.data,...airportPlaces.data,...southern.data,
    [pagoda]:{bounds:[-20424,-1518,-20416,-1509],areas:[['pagoda-footprint',[[...pagodaRing,pagodaRing[0]]]]],lines:[],points:[],trees:[],chartRoof:true}};
  const neighbourhood=typeof module==='undefined'?HarbourNeighbourhoodParks:require('./neighbourhood-parks.js');
  const sites=[
    ...lakeside.sites,
    tungEast.site,tungEast.clc,riviera.site,...neighbourhood.sites,...westK.sites,...kowloon.sites,...lantau.golf,...southern.sites,...laiChiWo.sites,
    {id:'wan-chai-sports-ground',name:'Wan Chai Sports Ground',point:[-2730,17043],zoom:21,detailZoom:17,bearing:264,tilt:39,
      detail:'An eight-lane 400-metre track surrounds the grass infield. The covered stand faces the home straight, with field-event runways at the ends.'},
    {id:'southorn-playground',name:'Southorn Playground',point:[-3328,17521],zoom:31,detailZoom:24,bearing:174,tilt:39,
      detail:'Between Hennessy Road and Johnston Road, a seven-a-side football pitch shares the playground with four basketball courts and a spectator stand.'},
    {id:'statue-square-gardens',name:'Statue Square Gardens',point:[-4601,17062],zoom:52,detailZoom:35,bearing:167,tilt:34,lookHeight:2,
      detail:'Chater Road divides the gardens. The pools and shaded seats in the southern garden surround Sir Thomas Jackson’s statue, facing the Court of Final Appeal.'},
    {id:'sir-thomas-jackson-statue',name:'Sir Thomas Jackson Statue',point:[-4618.78,17075.077],zoom:85,detailZoom:100,bearing:262,tilt:68,lookHeight:2,
      detail:'The standing bronze figure faces the Court of Final Appeal from a stone pedestal in the southern garden.'},
    {id:'the-cenotaph',name:'The Cenotaph',point:[-4524,17006],zoom:75,detailZoom:65,bearing:19,tilt:57,lookHeight:5,
      detail:'The pale stone memorial stands among four lawns north of Chater Road, east of the square fountain. It was unveiled in 1923.'},
    {id:'hong-kong-central-library',name:'Hong Kong Central Library',point:[-1540,17178],zoom:36,detailZoom:28,bearing:143,tilt:63,lookHeight:25,
      detail:'The arched front of the library faces Victoria Park across Causeway Road. Steps lead up to the fountain terrace and its granite globe.'},
    {id:'causeway-bay-sports-ground',name:'Causeway Bay Sports Ground',point:[-1442,17145],zoom:24,detailZoom:23,bearing:33,tilt:42,lookHeight:1,
      detail:'The natural-grass pitch is used for football and rugby. A straight five-lane running track follows the sideline beside the library.'},
    {id:'central-harbourfront-event-space',name:'Central Harbourfront Event Space',point:[-4290,16770],zoom:13,detailZoom:10,bearing:157,tilt:47,
      detail:'The open event grounds lie between Lung Wo Road and the harbour promenade. The Observation Wheel stands at the western end.'},
    {id:'peninsula-hong-kong',name:'The Peninsula Hong Kong',point:[-3370,15501],zoom:32,detailZoom:13.4,bearing:12,tilt:62,lookHeight:53,
      detail:'The original hotel wings face the fountain on Salisbury Road. Behind them rises the 1994 tower, with two circular helipads on its roof.'},
    {id:'kwun-tong-music-fountains',name:'Kwun Tong music fountains',point:[1380,13728],zoom:39,detailZoom:32,bearing:56,tilt:39,
      detail:'Six fountain beds sit near the How Ming Street entrance, northwest of the tower on the former cargo quay.'},
    {id:'tsim-sha-tsui-waterfront',name:'Tsim Sha Tsui Promenade',point:[-3550,15699],zoom:24,detailZoom:18,bearing:14,tilt:42,
      detail:'The Clock Tower overlooks two pools beside the Cultural Centre. Follow the waterfront east to Salisbury Garden and the Avenue of Stars.'},
    {id:'east-coast-park-precinct',name:'East Coast Park Precinct',point:[-1563,16279],zoom:22,detailZoom:16,bearing:163,tilt:42,
      detail:'The lawn and shade shelters face the harbour at Fortress Hill. The shore path leads northeast to the East Coast Boardwalk.'},
    {id:'east-coast-boardwalk',name:'East Coast Boardwalk',point:[56,15620],zoom:26,detailZoom:17,bearing:159,tilt:48,
      detail:'Follow the deck along the Island Eastern Corridor. The opening spans cross the water, with the North Point promenade linking the two sections.'},
    {id:'quarry-bay-promenade',name:'Quarry Bay Promenade',point:[994,16004],zoom:21,detailZoom:15,bearing:158,tilt:41,
      detail:'Follow the timber walk from Hoi Yu Street toward Quarry Bay Park. Farther east, the retired fireboat Alexander Grantham stands in its exhibition gallery.'},
    {id:'kwun-tong-promenade',name:'Kwun Tong Promenade',point:[1537,13920],zoom:21,detailZoom:17,bearing:51,tilt:48,
      detail:'The open-frame tower recalls the former cargo working area. Walk northwest along the waterfront to the fountains and planted terraces.'},
    {id:'sheung-wan-promenade',name:'Central and Western District Promenade – Sheung Wan Section',point:[-5644,16176],zoom:27,detailZoom:21,bearing:155,tilt:44,
      detail:'The waterfront path passes the pet corner on Chung Kong Road, west of Shun Tak Centre.'},
    {id:'quarry-bay-fireboat',name:'Fireboat Alexander Grantham Exhibition Gallery',point:[1518,16161],zoom:47,detailZoom:38,bearing:195,tilt:53,
      detail:'The retired red fireboat is on permanent display on land in Quarry Bay Park. Look for its wheelhouse and water monitors above the deck.'},
    {id:'tai-hang-tung-recreation-ground',name:'Tai Hang Tung Recreation Ground',point:[-3436,11865],zoom:13,detailZoom:9,bearing:338,tilt:40,
      detail:'Three grass football pitches flank the rugby field. Find the two gateball courts beside the northern jogging loop.'},
    {id:'tai-hang-tung-rugby',name:'Tai Hang Tung rugby pitch',point:[-3431,11892],zoom:26,detailZoom:19,bearing:330,tilt:47,
      detail:'The H-shaped posts mark the rugby pitch. A stormwater storage tank lies beneath this pitch and the football pitch to its south.'},
    {id:'tai-hang-tung-gateball',name:'Tai Hang Tung gateball courts',point:[-3474,11754],zoom:36,detailZoom:27,bearing:334,tilt:42,
      detail:'Two small grass courts share the northwestern enclosure. Each court has three gates and a finishing peg.'},
    {id:'shek-o-beach',name:'Shek O Beach',point:[4832,22852],zoom:9,detailZoom:9,bearing:153,tilt:45,
      detail:'The main beach curves between the village and the rocky southern headland. Four lifeguard towers face the line of floats offshore.'},
    {id:'shek-o-lifeguard-towers',name:'Shek O lifeguard towers',point:[4825,22830],zoom:23,detailZoom:16,bearing:145,tilt:49,
      detail:'Follow the lifeguard towers along the sand. The beach office and village rooftops sit behind them.'},
    {id:'shek-o-barbecue',name:'Shek O barbecue area',point:[4680,22873],zoom:28,detailZoom:20,bearing:155,tilt:42,
      detail:'The barbecue area sits inland of the southern end of the beach, beside the paths to the sand.'},
    {id:'tamar-park',name:'Tamar Park',point:[-4004,17032],zoom:17,detailZoom:13,bearing:156,tilt:44,lookHeight:11.2,
      detail:'Follow the lawns from the amphitheatre past two narrow pools to the Central waterfront.'},
    {id:'tamar-amphitheatre',name:'Tamar Amphitheatre',point:[-3969,17184],zoom:48,detailZoom:46,bearing:350,tilt:23,lookHeight:11.2,
      detail:'Curved seating steps face the open stage at the southern end of Tamar Park.'},
    {id:'tamar-floating-platform',name:'Tamar floating platform',point:[-4027,17027],zoom:42,detailZoom:30,bearing:336,tilt:42,lookHeight:11.2,
      detail:'A timber platform sits between the two water features on the landscaped podium.'},
    {id:'central-promenade',name:'Central and Western District Promenade – Central Section',point:[-4032,16831],zoom:10,detailZoom:8.5,bearing:166,tilt:45,
      detail:'Follow the harbourfront past Culture Plaza, the viewing platforms and the pet garden.'},
    {id:'central-culture-plaza',name:'Central waterfront Culture Plaza',point:[-4063,16846],zoom:45,detailZoom:39,bearing:161,tilt:41,
      detail:'The oval performance space sits inside curved, planted seating terraces. Follow the waterfront east past Tamar toward Wan Chai.'},
    {id:'central-promenade-lookouts',name:'Central promenade viewing platforms',point:[-3909,16836],zoom:29,detailZoom:21,bearing:169,tilt:50,lookHeight:7.7,
      detail:'Four lookouts project toward Victoria Harbour. The enclosed pet garden lies just inland.'},
    {id:'wan-chai-promenade',name:'Wan Chai Promenade',point:[-3640,16888],zoom:12,detailZoom:10,bearing:157,tilt:42,
      detail:'The waterfront walk curves from Tamar toward the convention centre. The play lawns and shaded seats are on the landward side.'},
    {id:'wan-chai-funscape',name:'Wan Chai FunScape lawn',point:[-3805,16852],zoom:37,detailZoom:31,bearing:176,tilt:46,
      detail:'Colourful pipe openings are set into low grass mounds beside the cluster of white shade canopies.'},
    {id:'wan-chai-pier-promenade',name:'Wan Chai Ferry Pier promenade',point:[-3014,16869],zoom:22,detailZoom:16,bearing:162,tilt:45,
      detail:'Framed shelters and benches face the seawall on the approach to Wan Chai Ferry Pier.'},
    {id:'wan-chai-picture-frames',name:'Pierside picture-frame pavilions',point:[-3012,16877],zoom:42,detailZoom:36,bearing:167,tilt:46,
      detail:'Open-sided pavilions frame views of the harbour from two decks near the ferry pier.'},
    {id:'wan-chai-harbourchill',name:'HarbourChill',point:[-2855,16902],zoom:42,detailZoom:36,bearing:148,tilt:42,
      detail:'Pink seating, shaded tables and swings share an artificial lawn just east of the ferry pier’s covered walkway.'}
  ];
  const crossingSites=[
    {id:'western-harbour-crossing',name:'Western Harbour Crossing',point:[-5615,15505],zoom:2.5,detailZoom:2.15,bearing:335,tilt:28,
      detail:'The dashed line follows the two-kilometre road tunnel under Victoria Harbour. Three lanes in each direction link Sai Ying Pun and West Kowloon.'},
    {id:'western-crossing-kowloon-portal',name:'Western Harbour Crossing – West Kowloon portal',point:[-4927,14840.5],zoom:45,detailZoom:40,bearing:220,tilt:62,
      detail:'The West Kowloon approach runs beside the cultural district. Its two carriageways enter separate tunnel openings.'},
    {id:'western-crossing-island-portal',name:'Western Harbour Crossing – Sai Ying Pun portal',point:[-6303,16149],zoom:45,detailZoom:40,bearing:107,tilt:58,
      detail:'At Sai Ying Pun the two tunnel mouths meet the open approach on the Hong Kong Island shore.'}
  ];
  const kowloonGroups=[
    ['signal-hill-garden',['urban-council-centenary-garden-west','mody-road-garden','salisbury-road-garden','hong-tat-path-garden'],'https://www.museums.gov.hk/en/web/portal/tst.html'],
    ['hutchison-park',['tai-wan-shan-park-childrens-playground','ko-shan-road-park'],'https://fpf.ccidahk.gov.hk/en/location/detail.php?id=298'],
    ['ho-man-tin-park',['chung-yee-street-garden','ho-man-tin-east-service-reservoir-playground','sheung-shing-street-park'],'https://www.lcsd.gov.hk/clpss/en/webApp/Facility/Details.do?ftid=26'],
    ['kings-park-recreation-ground',['club-de-recreio','yau-ma-tei-service-reservoir-rest-garden','observatory-meteorological-station','yaumatei-tin-hau-temple','cherry-street-park'],'https://www.lcsd.gov.hk/clpss/en/webApp/Facility/Details.do?did=17&ftid=42'],
  ];
  const kowloonPages={
    'signal-hill-garden':'https://www.amo.gov.hk/en/historic-buildings/monuments/kowloon/monuments_109/index.html',
    'club-de-recreio':'https://www.clubderecreio.org/public/tennis',
    'ko-shan-road-park':'https://www.lcsd.gov.hk/en/kst/kstnw/interestpoints.html',
    'yau-ma-tei-service-reservoir-rest-garden':'https://fpf.ccidahk.gov.hk/en/location/detail.php?id=1793',
    'observatory-meteorological-station':'https://www.weather.gov.hk/en/wxinfo/aws/100_Upper_Air/kings-park-past-and-present.html',
    'yaumatei-tin-hau-temple':'https://www.amo.gov.hk/en/historic-buildings/monuments/kowloon/index.html',
    'cherry-street-park':'https://www.lcsd.gov.hk/en/facilities/facilitieslist/facilities.php?did=17&ftid=30'
  };
  const guides=[
    ...tungEast.guides,
    [blake.id,[],blake.source],
    [filmArchive.id,[],filmArchive.source],
    [riviera.id,[],riviera.source],
    ...southern.guides,
    [pagoda,[],'https://www.amo.gov.hk/en/heritage-trails/ping-shan-heritage-trail/tsui-sing-lau-pagoda/index.html'],
    ...laiChiWo.guides,
    [greenHub.id,[],greenHub.source],
    [luiSengChun.site.id,[],luiSengChun.source],
    [taiFuTai.site.id,[],taiFuTai.source],
    [lantau.golf[0].id,lantau.golf.slice(1).map(site=>site.id),lantau.scorecard],
    ...kowloonGroups.flatMap(([first,near,page])=>{
      const group=[first,...near];
      return group.map(id=>[id,group.filter(other=>other!==id),kowloonPages[id]||
        (id===first||first==='signal-hill-garden'?page:'https://www.lcsd.gov.hk/clpss/en/webApp/PhoneAddress.do')]);
    }),
    ['western-harbour-crossing',['western-crossing-kowloon-portal','western-crossing-island-portal'],'https://www.td.gov.hk/en/transport_in_hong_kong/tunnels_and_bridges_n/location_map/index.html'],
    ['west-kowloon-art-park',['west-kowloon-wonderland','west-kowloon-dog-park','western-harbour-crossing'],'https://www.westk.hk/en/art-park'],
    ['wan-chai-sports-ground',['southorn-playground'],'https://www.lcsd.gov.hk/clpss/en/webApp/Facility/Details.do?did=15&ftid=38'],
    ['chater-garden',['cheung-kong-park','statue-square-gardens'],'https://www.amo.gov.hk/en/heritage-trails/cw-trails/central/section-a/central-a6/index.html'],
    ['zoological-botanical-gardens',['cheung-kong-park'],'https://www.hkzbg.gov.hk/en/visitPage.html'],
    ['blake-gardens',['caine-road-garden','hollywood-road-park','king-george-v-memorial-park'],'https://www.info.gov.hk/gia/general/202307/04/P2023070300388p.htm'],
    ['sun-yat-sen-memorial-park',['fung-mat-road-promenade','cadogan-street-promenade'],'https://www.lcsd.gov.hk/en/parks/sysmp/index.html'],
    ['statue-square-gardens',['sir-thomas-jackson-statue','the-cenotaph','court-of-final-appeal','chater-garden'],'https://fpf.ccidahk.gov.hk/en/location/detail.php?id=1369'],
    ['hong-kong-central-library',['causeway-bay-sports-ground','outdoor-victoria-park'],'https://www.hkpl.gov.hk/en/about-us/HKCL/intro.html'],
    ['tsim-sha-tsui-waterfront',['outdoor-tsim-sha-tsui-clock-tower','outdoor-avenue-of-stars','peninsula-hong-kong'],'https://www.discoverhongkong.com/eng/place-to-go/travel.guide-tsim-sha-tsui-promenade.html'],
    ['east-coast-park-precinct',['east-coast-boardwalk','quarry-bay-promenade','quarry-bay-fireboat'],'https://www.hfc.org.hk/en/hss/east-coast-park-precinct-north-point'],
    ['kwun-tong-promenade',['kwun-tong-music-fountains'],'https://www.lcsd.gov.hk/en/parks/ktp/'],
    ['sheung-wan-promenade',['central-promenade'],'https://fpf.ccidahk.gov.hk/en/location/detail.php?id=1580'],
    ['tai-hang-tung-recreation-ground',['tai-hang-tung-rugby','tai-hang-tung-gateball'],
      'https://www.lcsd.gov.hk/ls/tender/en/list/forms/LCLSQLRKSSPTHTRG202001_EN.pdf#page=93'],
    ['shek-o-beach',['shek-o-lifeguard-towers','shek-o-barbecue'],
      'https://www.lcsd.gov.hk/en/beach/index/beach-location-hk/beach-address-south.html'],
    ['tamar-park',['tamar-amphitheatre','tamar-floating-platform'],'tp/layout_map.html'],
    ['central-promenade',['central-culture-plaza','central-promenade-lookouts','outdoor-hong-kong-observation-wheel','central-harbourfront-event-space'],'cwdpc/map.html'],
    ['wan-chai-promenade',['wan-chai-funscape','wan-chai-pier-promenade','wan-chai-picture-frames','wan-chai-harbourchill','wan-chai-temporary-promenade','central-culture-plaza'],
      'https://www.info.gov.hk/gia/general/202105/07/P2021050700254.htm']
  ];
  const styles={...filmArchive.styles,...riviera.styles,...luiSengChun.styles,...greenHub.styles,...taiFuTai.styles,...laiChiWo.styles,'pagoda-footprint':['#817f70',.01,0],'grass-tennis':['#80a360',.103,0],...westK.styles,...neighbourhood.styles,...sports.styles,
    'square-paving':['#cfc3b0',.081,0],'library-paving':['#c9baa5',.082,0],'sports-grass':['#93ad7b',.082,0],
    'square-lawn':['#83a66e',.093,0],'square-planting':['#719369',.094,0],
    'square-basin':['#77aeb3',.109,0],'pool-crossing':['#c8bba2',.127,0],
    'square-canopy':['#c3bdaa',.110,0],'memorial-base':['#c7c2ae',.109,0],'sprint-track':['#aa6856',.106,0],
    'event-paving':['#acaaa0',.098,0],forecourt:['#cbbb9f',.090,0],
    'pet-corner':['#9db77e',.100,0],'fountain-bed':['#94b6be',.101,0],
    'museum-fireboat':['#a7463c',.113,0],
    'park-paving':['#c9c6b8',.073,0],'lookout-terrace':['#d1bc9f',.087,0],
    'culture-plaza':['#c7c0b1',.083,0],'waterfront-lawn':['#86ad73',.093,60],
    'plaza-stage':['#a07866',.116,0],'pier-paving':['#c1b6a3',.073,0],
    'harbourchill-paving':['#d0bda5',.080,0],'pier-lawn':['#89a972',.094,0],
    'pier-grove':['#779170',.095,0],'shore-walk':['#d9c9b2',.106,0],
    'frame-deck':['#b99974',.113,0],'picture-frame':['#ad9176',.119,0],
    'pet-garden':['#91ae74',.099,0],'tamar-water':['#699e9c',.102,0],
    'floating-deck':['#b8936b',.108,0],amphitheatre:['#d3c4ac',.101,0],
    grounds:['#98aa81',.083,54],sand:['#e6d1a1',.052,0],'wet-sand':['#c8b68e',.061,0],
    rock:['#a79e91',.062,0],barbecue:['#c2ac88',.097,0],picnic:['#b5aa88',.096,0],
    'mini-golf':['#8faa77',.095,0],'car-park':['#92918a',.086,0],
    'grass-football':['#77a463',.103,0],rugby:['#78a267',.103,0],gateball:['#95ac75',.103,0]
  };
  const lineStyles={...laiChiWo.lineStyles,...kowloon.lineStyles,...neighbourhood.lineStyles,...sports.lineStyles,stream:['#83abb0',1.4,.07],floatline:['#c9b777',.38,.014],
    'boardwalk-deck':['#c6af8b',8,.016],'walking-lane':['#dcc7a4',3.2,.020],
    'opening-span':['#b7c6c5',8,.018],'board-edge':['#819590',.34,.023],'timber-walk':['#b59a78',5.5,.111],
    'waterside-path':['#dfd5c2',3.3,.119],'paving-joint':['#a79b8f',.28,.105],
    'deck-joint':['#947456',.1,.114],'stage-joint':['#956f61',.09,.118],
    'promenade-route':['#d7c5ae',5.6,.110],'play-path':['#d2c7ac',1.7,.114],
    'quay-rail':['#99aaa7',.26,.116],'square-walk':['#dfd4bf',1.7,.116],'square-steps':['#bcb6a7',1.7,.118]};
  const fields=new Set(['grass-football','rugby','gateball']);
  // Interpolate inside the actual four corners so stripes, touchlines and posts agree.
  function fieldFrame(ring){
    let [a,b,c,d]=ring;
    const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
    if(distance(a,b)<distance(b,c))[a,b,c,d]=[b,c,d,a];
    const length=(distance(a,b)+distance(d,c))/2,width=(distance(a,d)+distance(b,c))/2;
    const at=(s,t,h=0)=>{
      const u=s/length+.5,v=t/width+.5;
      return [(1-v)*((1-u)*a[0]+u*b[0])+v*((1-u)*d[0]+u*c[0]),h,
              (1-v)*((1-u)*a[1]+u*b[1])+v*((1-u)*d[1]+u*c[1])];
    };
    return {at,length,width};
  }
  function fieldSurface(kind,ring,emit){
    if(!fields.has(kind))return;
    const {at,length,width}=fieldFrame(ring),paint='#f3efdc';
    function quad(x,y,X,Y,h,ink){emit([at(x,y,h),at(X,y,h),at(X,Y,h),at(x,Y,h)],ink)}
    function line(x,y,X,Y,ink=paint,thickness=.32){
      const len=Math.hypot(X-x,Y-y),dx=-(Y-y)/len*thickness/2,dy=(X-x)/len*thickness/2;
      emit([at(x+dx,y+dy,.55),at(X+dx,Y+dy,.55),at(X-dx,Y-dy,.55),at(x-dx,y-dy,.55)],ink);
    }
    function box(x,y,X,Y){line(x,y,X,y);line(X,y,X,Y);line(X,Y,x,Y);line(x,Y,x,y)}
    const L=length/2-1,W=width/2-1;
    if(kind==='gateball'){
      for(const x of [-length/4,length/4])box(x-10,-7.5,x+10,7.5);
      return;
    }
    const stripe=2*L/10;
    for(let i=0;i<10;i+=2)quad(-L+i*stripe,-W,-L+(i+1)*stripe,W,.28,'#86ad71');
    box(-L,-W,L,W);line(0,-W,0,W);
    if(kind==='grass-football'){
      const radius=Math.min(9.15,W*.30);
      for(let i=0;i<40;i++){const a=i*Math.PI/20,b=(i+1)*Math.PI/20;line(radius*Math.cos(a),radius*Math.sin(a),radius*Math.cos(b),radius*Math.sin(b))}
      for(const side of [-1,1]){
        for(const [depth,w] of [[5.5,9.16],[Math.min(16.5,L*.35),Math.min(20.16,W*.75)]]){
          const x=side*L,X=x-side*depth;
          line(x,-w,X,-w);line(X,-w,X,w);line(X,w,x,w);
        }
      }
    }else{
      for(const s of [-1,1]){
        const tryX=s*(L-8);
        line(tryX,-W,tryX,W);line(tryX-s*22,-W,tryX-s*22,W);
        for(let t=-W+1;t<W;t+=8)line(s*10,t,s*10,Math.min(t+3,W));
      }
    }
  }
  // Match cityBlocks' level roof over sloping ground, including its minimum clearance.
  function roofFloor(roof,terrain){
    const elevations=roof.vertices.map(([x,z])=>terrain(x*.022,z*.022)),height=roof.height*.022;
    return Math.max(elevations.reduce((s,y)=>s+y,0)/elevations.length+height,
      Math.max(...elevations)+Math.min(height,.04));
  }
  function waterfrontFloor(site,terrain){
    if(Number.isFinite(site.deckHeight))return ()=>site.deckHeight*.022;
    if(!site.roof)return terrain;
    const top=roofFloor(site.roof,terrain);
    if(!site.ramp)return ()=>top;
    return (x,z)=>{
      const zTop=16942+(x/.022+4002)*9/63;
      const fraction=Math.min(1,Math.max(0,1-(zTop-z/.022)/92));
      const ground=terrain(x,z);
      return ground+(top-ground)*fraction;
    };
  }
  // The plaza's performance floor is the inner pedestrian way. Seating follows
  // its curved outline and leaves the south and north approaches open.
  function plazaSeats(ring,emit){
    const cx=-4062.5,cz=16846;
    const at=(p,r,h)=>[cx+(p[0]-cx)*r,h,cz+(p[1]-cz)*r];
    for(let i=1;i<ring.length;i++){
      const a=ring[i-1],b=ring[i],dx=(a[0]+b[0])/2-cx,dz=(a[1]+b[1])/2-cz;
      if((dz>6&&Math.abs(dx-1.5)<2.2)||(dz<-5&&Math.abs(dx+5)<2.2))continue;
      for(let tier=0;tier<3;tier++){
        const r=1.02+tier*.135,h=(tier+1)*.34;
        emit([at(a,r,h-.34),at(b,r,h-.34),at(b,r,h),at(a,r,h)],'#9c9789');
        emit([at(a,r,h),at(b,r,h),at(b,r+.057,h),at(a,r+.057,h)],'#c9c4af');
        emit([at(a,r+.057,h),at(b,r+.057,h),at(b,r+.133,h),at(a,r+.133,h)],'#85a064');
      }
    }
  }
  // Ring sections also let the cut pipe mouths remain visible from overhead.
  function playLawn(type,x,z,index,emit,prism){
    const count=16;
    const rim=(rx,rz,y,rise=0,offset=0,petals=0)=>Array.from({length:count},(_,i)=>{
      const a=2*Math.PI*i/count,s=Math.sin(a),c=Math.cos(a),lobe=1+petals*Math.cos(3*a);
      return [x+rx*c*lobe,y+rise*s,z+offset+rz*s*lobe];
    });
    function join(a,b,ink){
      for(let i=0;i<count;i++){const j=(i+1)%count;emit([a[i],a[j],b[j],b[i]],ink)}
    }
    if(type==='petal-canopy'){
      prism(x,z,.28,.28,0,2.9,'#e0ded2',emit);
      const throat=rim(.2,.2,2.7),edge=rim(2.28,1.95,3.26,.12,0,.13);
      join(throat,edge,'#dbd7c9');
      const top=rim(2.28,1.95,3.36,.12,0,.13),crown=rim(.05,.05,3.06);
      join(edge,top,'#c9c3b4');join(top,crown,'#f6f0dc');
      return;
    }
    const ink=['#dd8b45','#e7bd3f','#cf557c','#4d9fba'][index%4];
    const outer=rim(3,2.7,0),mound=rim(2.25,1.85,.65,-.27),lip=rim(.86,1.03,.94,-.41,.27);
    join(outer,mound,'#83a55e');join(mound,lip,'#90ac63');
    const mouth=rim(.75,.9,.92,-.36,.27),inside=rim(.61,.68,.29,-.15,.01);
    join(lip,mouth,ink);join(mouth,inside,ink);
    for(let i=0;i<count;i++)emit([inside[i],inside[(i+1)%count],[x,.21,z]],'#594e43');
  }
  function pictureFrame(ring,emit,prism){
    const points=ring.slice(0,-1);
    // Use the longest mapped edge for the direction of each separate roof.
    let max=0,ux=1,uz=0;
    for(let i=0;i<points.length;i++){
      const a=points[i],b=points[(i+1)%points.length];
      const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
      if(len>max){max=len;ux=dx/len;uz=dz/len}
    }
    const u=points.map(p=>p[0]*ux+p[1]*uz),v=points.map(p=>-p[0]*uz+p[1]*ux);
    const lo=Math.min(...u),hi=Math.max(...u),near=Math.min(...v),far=Math.max(...v);
    const w=hi-lo,d=far-near,mid=(lo+hi)/2,side=(far+near)/2;
    const model=(face,ink)=>emit(face.map(([a,h,b])=>[(mid+a)*ux-(side+b)*uz,h,(mid+a)*uz+(side+b)*ux]),ink);
    const block=(x,z,W,D,b,t,c)=>prism(x,z,W,D,b,t,c,model);
    const steel='#718082',liner='#bc956c',h=w>8?3.55:2.95;
    block(0,0,w,d,0,.22,'#b59674');
    if(w>8){
      for(const a of [-1,1])for(const b of [-1,1])block(a*(w/2-.18),b*(d/2-.18),.19,.19,.22,h,steel);
      for(const b of [-1,1])block(0,b*(d/2-.1),w,.18,h,h+.16,steel);
      const blades=Math.ceil(w/.47);
      for(let i=0;i<blades;i++)block(w*((i+.5)/blades-.5),0,.16,d,h+.14,h+.30,'#a2a9a5');
    }else{
      for(const a of [-1,1]){
        block(a*(w/2-.17),0,.34,d,.22,h,'#809096');
        block(a*(w/2-.37),0,.07,d-.09,.22,h-.22,liner);
      }
      block(0,0,w,d,h-.21,h,'#a6afac');
      block(0,0,w-.52,d-.06,h-.26,h-.21,liner);
    }
    block(0,d*.18,w*.72,.60,.43,.58,'#b68f68');
    for(const a of [-1,1])block(a*w*.24,d*.18,.22,.45,.20,.43,steel);
  }
  function waterfrontFixtures(site,put,prism,bar){
    function rail(a,b,height,colour,emit){
      const length=Math.hypot(a[0]-b[0],a[1]-b[1]);
      if(length<.3)return;
      const n=Math.ceil(length/3);
      for(let i=0;i<n;i++)prism(a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n,.15,.15,0,height,colour,emit);
      for(const h of [height*.42,height])bar([a[0],h,a[1]],[b[0],h,b[1]],.075,colour,emit);
    }
    for(const [kind,[ring]] of site.areas){
      if(kind==='plaza-stage'){
        plazaSeats(ring,(p,c)=>put(p,c,.116));
      }else if(kind==='picture-frame'){
        pictureFrame(ring,(p,c)=>put(p,c,.119),prism);
      }else if(kind==='amphitheatre'){
        const emit=(p,c)=>put(p,c,.101);
        const cx=-3968.5,cz=17184.3;
        const at=(p,r,h)=>[cx+(p[0]-cx)*r,h,cz+(p[1]-cz)*r];
        for(let i=1;i<ring.length;i++){
          const a=ring[i-1],b=ring[i];
          // Leave the harbour-facing opening and the accessible aisle clear.
          if((a[1]+b[1])/2<cz-2||Math.abs((a[0]+b[0])/2-cx)<1.4)continue;
          for(let row=0;row<5;row++){
            const inner=.47+row*.098,outer=inner+.095,h=.33*(row+1);
            emit([at(a,inner,h-.33),at(b,inner,h-.33),at(b,inner,h),at(a,inner,h)],'#a89c89');
            emit([at(a,inner,h),at(b,inner,h),at(b,outer,h),at(a,outer,h)],row%2?'#d2be9e':'#dfd0b5');
          }
        }
      }else if(kind==='pet-garden'){
        const emit=(p,c)=>put(p,c,.099);
        for(let i=1;i<ring.length;i++){
          const a=ring[i-1],b=ring[i];
          // Leave an opening at the southwestern approach.
          if(a[0]<-3920&&a[1]>16908)continue;
          rail(a,b,1.1,'#667766',emit);
        }
      }
    }
    for(const [kind,coords] of site.lines){
      if(kind==='quay-rail'){
        const emit=(p,c)=>put(p,c,.116);
        for(let i=1;i<coords.length;i++)rail(coords[i-1],coords[i],1.16,'#a5b5b1',emit);
      }
    }
    let berm=0;
    for(const [kind,[x,z]] of site.points){
      if(kind==='petal-canopy'||kind==='play-berm'){
        playLawn(kind,x,z,kind==='play-berm'?berm++:0,(p,c)=>put(p,c,.094),prism);
        continue;
      }
      if(kind!=='lookout')continue;
      const emit=(p,c)=>put(p,c,.098);
      const corner=(u,v)=>[x+u-.17*v,z+.17*u+v];
      const ends=[corner(-4,1.8),corner(-4,-3.4),corner(4,-3.4),corner(4,1.8)];
      for(let i=1;i<ends.length;i++)rail(ends[i-1],ends[i],1.25,'#8a9794',emit);
    }
  }
  const hotel=data['peninsula-hong-kong'].building;
  // Survey block centres and heights distinguish the hotel and exhibit from
  // neighbours. Both hotel parts also appear in the low-detail skyline tiles.
  function mappedBuilding(x,z,height){
    if(Math.abs(z-15482.58)<.7&&Math.abs(x+3371.33)<.7&&Math.abs(height-116.8)<.15)return 'tower';
    if(Math.abs(z-15495.68)<.7&&Math.abs(x+3370.68)<.7&&Math.abs(height-41.1)<.15)return 'heritage';
    if(Math.abs(z-16159.12)<.7&&Math.abs(x-1510.75)<.7&&Math.abs(height-6.8)<.15)return 'fireboat';
    return null;
  }
  function peninsulaBuilding(part,emit,strips){
    const roof=part==='tower'?115:40,ring=hotel[part];
    const level=(p,h)=>[p[0],h,p[1]];
    const orientation=Math.sign(ring.slice(1).reduce((sum,p,i)=>sum+ring[i][0]*p[1]-p[0]*ring[i][1],0));
    const cap=(outline,h,ink)=>strips([outline],q=>emit(q.map(p=>level(p,h)),ink));
    if(part==='tower'){
      // The podium already encloses the lower storeys of the 1994 addition.
      for(let i=1;i<ring.length;i++){
        const a=ring[i-1],b=ring[i],material=Math.abs(b[0]-a[0])>Math.abs(b[1]-a[1])?5:6;
        emit([level(a,40),level(b,40),level(b,roof),level(a,roof)],'#b9bab3',material);
        const length=Math.hypot(b[0]-a[0],b[1]-a[1]);
        if(length<20)continue;
        const at=(t,h)=>[a[0]+(b[0]-a[0])*t,h,a[1]+(b[1]-a[1])*t];
        const nx=orientation*(b[1]-a[1])/length*.18,nz=orientation*(a[0]-b[0])/length*.18;
        for(let j=1;j<6;j++){
          const t=j/6;
          emit([at(t-.009,40),at(t+.009,40),at(t+.009,roof),at(t-.009,roof)].map(([x,h,z])=>[x+nx,h,z+nz]),'#e0ddcd');
        }
      }
    }else{
      // Shared, projecting cornices follow the outer walls and both sides of
      // the open forecourt. All distances along a wall are in metres.

      for(let i=1;i<ring.length;i++){
        const a=ring[i-1],b=ring[i],dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);
        if(length<.1)continue;
        const nx=orientation*dz/length,nz=-orientation*dx/length;
        const at=(s,h,d=0)=>[a[0]+dx*s/length+nx*d,h,a[1]+dz*s/length+nz*d];
        const panel=(s,end,y,top,d,ink,material=0)=>emit([at(s,y,d),at(end,y,d),at(end,top,d),at(s,top,d)],ink,material);
        panel(0,length,0,roof,0,'#dfd5bb');
        for(const h of [8.3,13.2,33.8,38.3]){
          panel(0,length,h,h+.6,.25,'#b7a68d');
          emit([at(0,h+.6),at(length,h+.6),at(length,h+.6,.48),at(0,h+.6,.48)],'#f1e9d6');
        }
        const bays=Math.max(1,Math.round(length/4.1)),pitch=length/bays;
        for(let j=0;j<bays;j++){
          const c=(j+.5)*pitch,w=Math.min(1.13,pitch*.29);
          for(let h=10;h<36;h+=4.6)panel(c-w,c+w,h,h+2.45,.10,'#597178');
          const arch=[at(c-w,1.2,.12),at(c+w,1.2,.12)];
          for(let k=0;k<=8;k++){const ang=k*Math.PI/8;arch.push(at(c+w*Math.cos(ang),5.4+w*Math.sin(ang),.12))}
          emit(arch,'#626d6a');
        }
      }
      cap(hotel.porch,5.8,'#bfae88');
      const porch=hotel.porch;
      for(let i=1;i<porch.length;i++)emit([level(porch[i-1],5.15),level(porch[i],5.15),
        level(porch[i],5.8),level(porch[i-1],5.8)],'#b5a17d');
      for(const [x,z] of porch.slice(2,4)){
        const points=[[-.27,-.27],[.27,-.27],[.27,.27],[-.27,.27]].map(([u,v])=>[x+u,z+v]);
        for(let i=0;i<4;i++){const a=points[i],b=points[(i+1)%4];emit([level(a,0),level(b,0),level(b,5.15),level(a,5.15)],'#d7c6a5')}
      }
    }
    cap(ring,roof,part==='tower'?'#aaa99e':'#c6bfad');
    if(part!=='tower')return;
    for(const key of ['westPad','eastPad']){
      const outline=hotel[key],pts=outline.slice(0,-1);
      const cx=pts.reduce((s,p)=>s+p[0],0)/pts.length,cz=pts.reduce((s,p)=>s+p[1],0)/pts.length;
      for(let i=1;i<outline.length;i++)emit([level(outline[i-1],114.6),level(outline[i],114.6),
        level(outline[i],117.7),level(outline[i-1],117.7)],'#979e99');
      cap(outline,117.7,'#647976');
      for(let i=1;i<outline.length;i++){
        const a=outline[i-1],b=outline[i],at=(p,r)=>[cx+(p[0]-cx)*r,117.74,cz+(p[1]-cz)*r];
        emit([at(a,.82),at(b,.82),at(b,.77),at(a,.77)],'#ebe5cd');
      }
      const paint=(u,v,U,V)=>emit([[u,v],[U,v],[U,V],[u,V]].map(([x,z])=>[cx+x,117.75,cz+z]),'#efe8cc');
      paint(-2.8,-3.7,-1.8,3.7);paint(1.8,-3.7,2.8,3.7);paint(-1.8,-.5,1.8,.5);
    }
  }
  function hotelPlan(emit){
    for(const [key,ink] of [['heritage','#d6cdb9'],['porch','#baa780'],['tower','#bebeb2'],['westPad','#738c84'],['eastPad','#738c84'],['fountain','#6a9eaa']])
      emit(hotel[key],ink);
    for(const [cx,cz] of [[-3385,15484],[-3358,15482]]){
      for(const poly of [[[-3,-4],[-2,-4],[-2,4],[-3,4]],[[2,-4],[3,-4],[3,4],[2,4]],[[-2,-.5],[2,-.5],[2,.5],[-2,.5]]])
        emit(poly.map(([x,z])=>[cx+x,cz+z]),'#eee6cf');
    }
  }
  // Relative heights in metres; geometry uses the same grid as the park paths.
  function waterfrontObjects(site,put,prism,bar){
    const emit=(p,c)=>put(p,c,.111);
    for(const [type,[ring]] of site.areas){
      if(type==='event-paving'){
        // The event layout varies. Show the site margin with openings at the mapped gates.
        const gates=site.points.filter(([k])=>k==='event-gate').map(([,p])=>p);
        for(let i=1;i<ring.length;i++){
          const [x,z]=ring[i-1],[X,Z]=ring[i],length=Math.hypot(X-x,Z-z);
          const n=Math.ceil(length/4);
          for(let j=0;j<n;j++){
            const f=j/n,g=(j+1)/n,m=(f+g)/2,at=(t,h)=>[x+(X-x)*t,h,z+(Z-z)*t];
            if(gates.some(p=>Math.hypot(p[0]-at(m,0)[0],p[1]-at(m,0)[2])<5.2))continue;
            const [px,,pz]=at(f,0);
            prism(px,pz,.18,.18,0,1.24,'#89908b',emit);
            bar(at(f,1.2),at(g,1.2),.07,'#97a09a',emit);
          }
        }
      }
      if(type!=='museum-fireboat')continue;
      const cx=1518,cz=16161;
      const section=(p,y,s)=>[cx+(p[0]-cx)*s,y,cz+(p[1]-cz)*s];
      for(let i=1;i<ring.length;i++){
        const a=ring[i-1],b=ring[i];
        emit([section(a,.25,.70),section(b,.25,.70),section(b,2.3,.94),section(a,2.3,.94)],'#753f37');
        emit([section(a,2.3,.94),section(b,2.3,.94),section(b,4.5,1),section(a,4.5,1)],'#b7463a');
        emit([section(a,4.5,1),section(b,4.5,1),[cx,4.5,cz]],'#b7aba0');
      }
      const at=(u,h,v)=>[cx+.98*u-.20*v,h,cz+.20*u+.98*v];
      function cabin(l,w,y,h,along,ink){
        const base=[[-l,-w],[l,-w],[l,w],[-l,w]].map(([u,v])=>at(u+along,y,v));
        const top=base.map(([x,,z])=>[x,h,z]);
        for(let i=0;i<4;i++){const j=(i+1)%4;emit([base[i],base[j],top[j],top[i]],ink)}
        emit(top,'#d3c9bb');
      }
      cabin(8,2.85,4.5,6.6,-1,'#d3c7b4');cabin(4.7,2.35,6.6,8.3,3,'#667f85');
      for(const u of [-10,6]){
        const [x,,z]=at(u,0,0),h=u<0?5.8:9.2;
        prism(x,z,.65,.65,h-1.3,h,'#b44836',emit);
        bar([x,h,z],[x+1.5,h+.35,z],.20,'#ba523c',emit);
      }
    }
    for(const [kind,[x,z]] of site.points){
      if(kind==='event-gate'){
        for(const offset of [-3.2,3.2]){
          prism(x+offset,z,1.1,.9,0,.45,'#a7a396',emit);
          prism(x+offset,z,.24,.24,.45,2.2,'#6c7774',emit);
        }
      }else if(kind==='shade-canopy'){
        const pale='#d2d9cc',r=2.1;
        prism(x,z,.22,.22,0,2.8,'#829390',emit);
        for(let i=0;i<8;i++){
          const a=i*Math.PI/4,b=a+Math.PI/4;
          emit([[x,3.1,z],[x+r*Math.cos(a),2.5,z+r*Math.sin(a)],[x+r*Math.cos(b),2.5,z+r*Math.sin(b)]],pale);
        }
      }else if(kind==='cargo-art-tower'){
        // Stacked, open slatted frames recall the special landmark at the former cargo quay.
        for(let tier=0;tier<4;tier++){
          const y=tier*3.25,offset=(tier%2-.5)*1.4,w=3.6-tier*.23;
          prism(x+offset,z,2*w+.6,5.7,y,y+.32,'#856750',emit);
          for(const dx of [-w,w])for(const dz of [-2.55,2.55])
            prism(x+offset+dx,z+dz,.31,.31,y+.32,y+3.26,'#87654c',emit);
          for(const dz of [-2.55,2.55])for(let dx=-w+.5;dx<w;dx+=.67)
            bar([x+dx+offset,y+.32,z+dz],[x+dx+offset+.46,y+3.2,z+dz],.105,'#b18c65',emit);
          prism(x+offset,z,2*w+.65,5.8,y+3.16,y+3.38,'#946d4c',emit);
        }
      }
    }
    for(const [kind,path] of site.lines){
      if(kind==='timber-walk'){
        let next=0;
        for(let i=1;i<path.length;i++){
          const [x,z]=path[i-1],[X,Z]=path[i],length=Math.hypot(X-x,Z-z);
          if(length<.01)continue;
          const nx=(z-Z)/length*2.7,nz=(X-x)/length*2.7;
          for(;next<length;next+=2.4){
            const f=next/length,cx=x+(X-x)*f,cz=z+(Z-z)*f;
            bar([cx-nx,0,cz-nz],[cx+nx,0,cz+nz],.055,'#a28462',(p,c)=>put(p,c,.114));
          }
          next-=length;
        }
        continue;
      }
      if(kind!=='board-edge'&&kind!=='quay-rail')continue;
      const edge=(points,ink)=>put(points,ink,kind==='board-edge'?.018:.117);
      let nextPost=0;
      for(let i=1;i<path.length;i++){
        const [x,z]=path[i-1],[X,Z]=path[i],length=Math.hypot(X-x,Z-z);
        if(length<.01)continue;
        if(kind==='board-edge')edge([[x,-.60,z],[X,-.60,Z],[X,0,Z],[x,0,z]],'#85979a');
        for(const h of [.46,1.14])bar([x,h,z],[X,h,Z],.075,'#9bafae',edge);
        for(;nextPost<length;nextPost+=4){
          const f=nextPost/length;
          prism(x+(X-x)*f,z+(Z-z)*f,.15,.15,0,1.14,'#9bafae',edge);
        }
        nextPost-=length;
      }
    }
  }
  function squareFixtures(site,put,prism,bar){
    const emit=(points,ink)=>put(points,ink,.109);
    for(const [kind,[ring]] of site.areas){
      if(kind==='square-basin'){
        for(let i=1;i<ring.length;i++){
          const [a,b]=ring.slice(i-1,i+1);
          bar([a[0],.14,a[1]],[b[0],.14,b[1]],.25,'#aeaa95',emit);
        }
        // The rectangular northern fountain is separated from the southern pools by Chater Road.
        if(ring.every(([,z])=>z<17012)){
          const [x,z]=ring[0].map((_,k)=>ring.slice(0,4).reduce((s,p)=>s+p[k],0)/4);
          for(const offset of [-2.2,0,2.2])bar([x+offset,.06,z],[x+offset,offset===0?1.65:.92,z],.085,'#cce2df',emit);
        }
      }else if(kind==='square-canopy'){
        const {at,length,width}=fieldFrame(ring);
        const half=length/2,side=width/2;
        // Low concrete shade roofs with open sides and a bench underneath.
        for(const s of [-1,1]){
          for(const t of [-1,1]){
            const [x,,z]=at(s*(half-.6),t*(side-.45));
            prism(x,z,.32,.32,0,2.75,'#b0a99a',emit);
          }
          emit([at(-half,s*side,2.72),at(half,s*side,2.72),at(half,s*side,2.99),at(-half,s*side,2.99)],'#a39f94');
        }
        emit([at(-half,-side,2.99),at(half,-side,2.99),at(half,side,2.99),at(-half,side,2.99)],'#ded9ca');
        emit([at(-half+.9,-.26,.46),at(half-.9,-.26,.46),at(half-.9,.26,.46),at(-half+.9,.26,.46)],'#988970');
      }
    }
    const art=typeof module==='undefined'?HarbourStatueSquareArt:require('./statue-square-art.js');
    for(const [type] of site.points){
      const id=type==='jackson-statue'?'sir-thomas-jackson':type;
      if(!Object.hasOwn(art.sites,id))continue;
      const {anchor}=art.sites[id];
      art.draw(id,anchor,(points,ink)=>put(points,ink,.121,anchor));
    }
  }
  function drawPagoda(put){
    const emit=(face,ink)=>put(face,ink,.012,pagodaPoint);
    const ring=(height,scale)=>pagodaPlanRing(scale).map(([x,z])=>[x,height,z]);
    const band=(y0,y1,s0,s1,inks)=>{
      const a=ring(y0,s0),b=ring(y1,s1);
      for(let i=0;i<6;i++){
        const j=(i+1)%6;
        emit([a[i],a[j],b[j],b[i]],inks[i%inks.length]);
      }
    };
    const roof=['#667774','#4f6260','#576863'];
    const bricks=['#a8a394','#98988c','#b4ad9c'];
    band(0,.23,1,1,['#938b7f']);
    for(const [base,h,s,door] of pagodaTiers){
      band(base,h,s,s,bricks);
      band(h-.34,h-.18,s,s*1.12,['#b3b1a4']);
      band(h-.18,h,s*1.12,s*1.22,['#878a80']);
      // A short repeating brick tooth exposes the stepped eave in elevation.
      for(let edge=0;edge<6;edge++){
        const next=(edge+1)%6;
        const top=ring(h-.13,s*1.198),bottom=ring(h-.31,s*1.075);
        const at=(pts,t)=>pts[edge].map((p,k)=>p+(pts[next][k]-p)*t);
        for(let j=0;j<8;j++){
          const t=j/8;
          emit([at(top,t),at(top,t+.08),at(bottom,t+.055),at(bottom,t+.025)],'#d3c9b3');
        }
      }
      // Inclined roofs meet the next storey and remain readable in plan.
      band(h,h+.58,s*1.24,s*.79,roof);
      // Interpret the facade shown in the AMO photograph, not an interior.
      const front=(u,y,offset)=>{
        const [x,,z]=ring(y,s)[5], [a,,b]=ring(y,s)[0];
        const dx=a-x,dz=b-z,l=Math.hypot(dx,dz);
        return [x+dx*u-dz/l*offset,y,z+dz*u+dx/l*offset];
      };
      const rim=door==='door'?[[.27,base],[.73,base],[.73,base+2.32],[.27,base+2.32]]:
        door==='arch'?[[.28,base+.51],[.72,base+.51],[.72,base+1.6],[.66,base+1.91],[.5,base+2.05],[.34,base+1.91],[.28,base+1.6]]:
        Array.from({length:10},(_,i)=>[.5+.19*Math.cos(i*Math.PI/5),base+1.4+.42*Math.sin(i*Math.PI/5)]);
      const centerY=door==='door'?base+1.16:base+1.4;
      emit(rim.map(([u,y])=>front(u,y,.04)),door==='door'?'#c2ad85':'#9c4f41');
      emit(rim.map(([u,y])=>front(.5+(u-.5)*.72,centerY+(y-centerY)*.79,.05)),'#414a45');
    }
    emit(ring(12.60,.65*.79),'#526561');
    band(12.60,12.70,.33,.33,['#566660']);
    emit(ring(12.70,.33),'#667975');
  }

  function chartLandmark(key,emit){
    if(Object.hasOwn(lakeside.data,key))return true; // Drawn over the Tolo shore paths.
    if(key!==pagoda)return false;
    // Clean, nested rooflines at 2D finder scale; use the same surveyed hexagon.
    for(const [i,[,,size]] of pagodaTiers.entries()){
      emit(pagodaPlanRing(size*1.24),'#434e4a');
      emit(pagodaPlanRing(size*1.12),['#a6a69b','#74807a','#96a29a'][i]);
    }
    return true;
  }

  const neighbourhoodMeshes=new Set([...neighbourhood.sites.map(s=>s.id),'wan-chai-pierside']);
  function fixtures(key,site,put,prism,bar){
    if(Object.hasOwn(lakeside.data,key))return lakeside.fixtures(key,put);
    if(key===tungEast.clc.id)return tungEast.draw(put);
    if(key===filmArchive.id)return filmArchive.draw(put);
    if(key===pagoda)return drawPagoda(put);
    if(key===greenHub.id)return greenHub.draw(put);
    if(key===luiSengChun.site.id)return luiSengChun.fixtures(put);
    if(key===laiChiWo.village)return laiChiWo.fixtures(put);
    if(key===taiFuTai.site.id)return taiFuTai.fixtures(put);
    if(Object.hasOwn(airportPlaces.data,key))return airportPlaces.fixtures(key,put);
    if(Object.hasOwn(southern.data,key)){
      neighbourhood.fixtures(key,site,put,prism,bar,fieldFrame);
      kowloon.fixtures(key,site,put,prism,bar,fieldFrame);
      southern.fixtures(key,site,put,bar);
    }
    if(key===lantau.cargo.id)return lantau.terminal(put);
    if(Object.hasOwn(kowloon.data,key)){
      neighbourhood.fixtures(key,site,put,prism,bar,fieldFrame);
      kowloon.fixtures(key,site,put,prism,bar,fieldFrame);
      return;
    }
    if(key==='west-kowloon-wonderland'||key==='west-kowloon-dog-park')return westK.fixtures(key,site,put,prism,bar);
    if(Object.hasOwn(venues,key))return sports.fixtures(key,site,put,prism,bar);
    if(neighbourhoodMeshes.has(key))neighbourhood.fixtures(key,site,put,prism,bar,fieldFrame);
    if(key==='statue-square-gardens'||key==='the-cenotaph')squareFixtures(site,put,prism,bar);
    if(site.harbourWalk)waterfrontObjects(site,put,prism,bar);
    if(key.startsWith('tamar-')||key.startsWith('central-')||key.startsWith('wan-chai-'))waterfrontFixtures(site,put,prism,bar);
    let lift=.103;
    const emit=(p,c)=>put(p,c,lift);
    const pole=(p,h,r,colour)=>prism(p[0],p[2],r,r,0,h,colour,emit);
    for(const [kind,[ring]] of site.areas){
      if(!fields.has(kind))continue;
      const {at,length}=fieldFrame(ring),L=length/2-1;
      if(kind==='gateball'){
        for(const center of [-length/4,length/4]){
          for(const [u,v] of [[-7,-4],[6,4],[-5,3]]){
            const left=at(center+u,v-.16,.28),right=at(center+u,v+.16,.28);
            pole(left,.28,.08,'#b95341');pole(right,.28,.08,'#b95341');bar(left,right,.04,'#b95341',emit);
          }
          pole(at(center,0),.25,.09,'#e2bc52');
        }
        continue;
      }
      for(const side of [-1,1]){
        const rugby=kind==='rugby',x=side*(rugby?L-8:L);
        const half=rugby?2.8:3.66,h=rugby?3:2.44;
        for(const v of [-half,half]){
          pole(at(x,v),rugby?8:h,.19,'#f1ede0');
          if(!rugby)bar(at(x,v,h),at(x+side,v,.2),.07,'#d3d4c6',emit);
        }
        bar(at(x,-half,h),at(x,half,h),.11,'#f1ede0',emit);
      }
    }
    for(const [type,[x,z]] of site.points){
      lift=type==='lifeguard'?.052:.090;
      if(type==='lifeguard'){
        for(const dx of [-1.1,1.1])for(const dz of [-.9,.9])
          prism(x+dx,z+dz,.22,.22,0,3.9,'#d5cec1',emit);
        prism(x,z,2.8,2.35,2,2.28,'#d8d1bc',emit);
        prism(x,z+.9,2.6,.16,2.28,2.85,'#ede6cf',emit);
        for(const dx of [-1.4,1.4])
          bar([x+dx,3.92,z-1.22],[x+dx,4.46,z],.09,'#95483d',emit);
        for(const side of [-1,1])emit([[x-1.62,3.92,z+side*1.45],[x+1.62,3.92,z+side*1.45],
          [x+1.62,4.47,z],[x-1.62,4.47,z]],side<0?'#a95947':'#bc7160');
        for(const dx of [-.35,.35])bar([x+dx,0,z-2.15],[x+dx,2.25,z-1.0],.055,'#b4b4a4',emit);
        for(let i=1;i<=6;i++){
          const dz=-2.15+i*.16,h=i*.32;
          bar([x-.35,h,z+dz],[x+.35,h,z+dz],.045,'#a6a596',emit);
        }
      }else if(type==='bench'){
        prism(x,z,1.7,.45,.32,.48,'#af875d',emit);
        for(const dx of [-.56,.56])prism(x+dx,z,.17,.35,0,.32,'#797868',emit);
      }
    }
    if(key!=='shek-o-beach')return;
    lift=.097;
    // Illustrative grill stations within the mapped public barbecue enclosure.
    for(const [x,z] of [[4671,22854],[4675,22860],[4675,22868],[4677,22875],[4678,22884],[4686,22888]]){
      prism(x,z,1.5,1.25,0,.82,'#a48770',emit);
      prism(x,z,1.12,.85,.82,.89,'#4d4b43',emit);
      prism(x+2.1,z,1.55,.66,.64,.78,'#b29c7f',emit);
      for(const dz of [-.76,.76])prism(x+2.1,z+dz,1.45,.36,.26,.42,'#a28969',emit);
    }
  }
  function floats(site,emit){
    // One continuous spacing interval along the bent net. Heights are relative to water.
    const line=site.lines.find(([k])=>k==='floatline');
    if(!line)return;
    let carry=0,n=0;
    for(let i=1;i<line[1].length;i++){
      const a=line[1][i-1],b=line[1][i],dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);
      for(;carry<length;carry+=5.5){
        const x=a[0]+dx*carry/length,z=a[1]+dz*carry/length,large=n++%5===0,r=large?.6:.36;
        const ring=Array.from({length:8},(_,k)=>[x+r*Math.cos(k*Math.PI/4),.25,z+r*Math.sin(k*Math.PI/4)]);
        for(let k=0;k<8;k++)emit([ring[k],ring[(k+1)%8],[x,large?.94:.52,z]],large?'#db742f':'#e8bb5b');
      }
      carry-=length;
    }
  }
  return {sites,heritageSites,crossingSites,guides,data,chartLandmark,styles,lineStyles,fields,fieldFrame,fieldSurface,roofFloor,waterfrontFloor,fixtures,floats,
    mappedBuilding,peninsulaBuilding,hotelPlan};
})();
if(typeof module!=='undefined')module.exports=HarbourRecreation;
