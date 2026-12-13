// Classroom incident markers and short mapped trail segments, in metres east/south
// of the Explorer origin. Source indices below are zero-based and inclusive.
// Geometry © OpenStreetMap contributors, ODbL 1.0 (https://www.openstreetmap.org/copyright).
// The outdoor-data.js paths derive from outdoor-trails.geojson in harbour-map-data.zip.
// Its SOURCES.txt credits https://github.com/nicholas-fong/Hong-Kong-Trails-GPX-KML.
// A classic script exposes this array without fetching the original map packets.
var RescueRegions = [
  {
    id: 'tai-mo-shan',
    names: {en: 'Tai Mo Shan (MacLehose Trail)', 'zh-HK': '大帽山（麥理浩徑）', 'zh-CN': '大帽山（麦理浩径）'},
    point: [-8132, 2812],
    line: [
      [-8191, 2576], [-8185, 2635], [-8152, 2639], [-8145, 2644],
      [-8112, 2689], [-8116, 2720], [-8105, 2773], [-8107, 2796],
      [-8108, 2801], [-8132, 2812], [-8134, 2826], [-8126, 2861],
      [-8153, 2920], [-8155, 2966], [-8160, 2972]
    ],
    // https://www.afcd.gov.hk/english/country/cou_vis/cou_vis_cou/cou_vis_cou_tms/cou_vis_cou_tms.html
    source: 'Section 8 skirts the summit. dist/outdoor-data.js, MacLehose Trail, paths[2], vertices 263–277. © OpenStreetMap contributors (ODbL 1.0).'
  },
  {
    id: 'sai-kung',
    names: {en: 'Sai Kung East (Sai Wan Shan)', 'zh-HK': '西貢東（西灣山）', 'zh-CN': '西贡东（西湾山）'},
    point: [17835, 5299],
    line: [
      [17876, 5533], [17879, 5525], [17892, 5508], [17894, 5474],
      [17877, 5449], [17869, 5382], [17850, 5350], [17853, 5331],
      [17835, 5299], [17819, 5281], [17813, 5250], [17796, 5231],
      [17782, 5189], [17780, 5174], [17771, 5165], [17766, 5154],
      [17769, 5143], [17769, 5115]
    ],
    // https://www.hiking.gov.hk/console/public/uploads/others/file/5f698e5436c751c1ee74256aaaa8ac6890119598.pdf
    source: 'Mapped path across Sai Wan Shan in Sai Kung East Country Park. dist/sai-kung-east-buildings.json, spaces.paths[0][1], vertices 128–145. © OpenStreetMap contributors (ODbL 1.0).'
  },
  {
    id: 'lantau-peak',
    names: {en: 'Lantau Peak (Fung Wong Shan)', 'zh-HK': '鳳凰山', 'zh-CN': '凤凰山'},
    point: [-29195, 20509],
    line: [
      [-29144, 20503], [-29154, 20501], [-29159, 20504], [-29166, 20503],
      [-29177, 20495], [-29185, 20496], [-29195, 20509], [-29199, 20511],
      [-29198, 20518], [-29207, 20522], [-29210, 20526], [-29215, 20526],
      [-29217, 20531], [-29223, 20534], [-29227, 20551], [-29237, 20556],
      [-29237, 20559], [-29241, 20562], [-29242, 20576], [-29245, 20580]
    ],
    // https://www.landsd.gov.hk/doc/en/mapping/ehkg/MapPages/GeoPDF/SS09_LantauIsland.pdf
    source: 'Mapped summit path on Lantau Peak. dist/lantau-south-buildings.json, spaces.paths[203][1], vertices 0–19. © OpenStreetMap contributors (ODbL 1.0).'
  },
  {
    id: 'sunset-peak',
    names: {en: 'Sunset Peak (Tai Tung Shan)', 'zh-HK': '大東山', 'zh-CN': '大东山'},
    point: [-25905, 19743],
    line: [
      [-25932, 19696], [-25920, 19704], [-25919, 19714], [-25910, 19724],
      [-25903, 19737], [-25905, 19743], [-25887, 19754], [-25883, 19760],
      [-25874, 19763], [-25868, 19768], [-25852, 19770], [-25846, 19776],
      [-25828, 19784], [-25814, 19784], [-25811, 19786], [-25799, 19785],
      [-25792, 19782], [-25785, 19790], [-25779, 19786], [-25749, 19779],
      [-25740, 19780], [-25738, 19782], [-25734, 19779], [-25722, 19782],
      [-25710, 19781]
    ],
    // https://www.geodetic.gov.hk/summarysheet/256.pdf
    source: 'Mapped path near the Sunset Peak survey station. dist/lantau-south-buildings.json, spaces.paths[95][1], vertices 2–26. © OpenStreetMap contributors (ODbL 1.0).'
  },
  {
    id: 'victoria-peak',
    names: {en: 'Victoria Peak Garden', 'zh-HK': '山頂公園', 'zh-CN': '山顶公园'},
    point: [-6112, 17893],
    line: [
      [-6144, 17929], [-6132, 17932], [-6150, 17912], [-6149, 17910],
      [-6122, 17916], [-6105, 17924], [-6101, 17919], [-6099, 17910],
      [-6112, 17893], [-6143, 17877], [-6196, 17874], [-6206, 17866]
    ],
    // https://www.discoverhongkong.com/eng/place-to-go/travel.guide-victoria-peak-garden.html
    source: 'Garden path on Victoria Peak, near Mount Austin Road. dist/peak-buildings.json, spaces.paths[38][1], vertices 0–11. © OpenStreetMap contributors (ODbL 1.0).'
  },
  {
    id: 'dragons-back',
    names: {en: 'Dragon’s Back (Shek O)', 'zh-HK': '龍脊（石澳）', 'zh-CN': '龙脊（石澳）'},
    point: [4002, 22005],
    line: [
      [3930, 21834], [3932, 21840], [3931, 21867], [3933, 21884],
      [3930, 21910], [3951, 21939], [3976, 21967], [3988, 21989],
      [4002, 22005], [4008, 22037], [4014, 22050], [4018, 22050],
      [4020, 22060], [4043, 22073]
    ],
    // https://www.afcd.gov.hk/english/country/cou_vis/cou_vis_cou/cou_vis_cou_so/cou_vis_cou_so.html
    source: 'Ridge path approaching Shek O Peak from the north. dist/shek-o-buildings.json, spaces.paths[4][1], vertices 16–29. © OpenStreetMap contributors (ODbL 1.0).'
  },
  {
    id: 'pat-sin-leng',
    names: {en: 'Pat Sin Leng (Wilson Trail)', 'zh-HK': '八仙嶺（衛奕信徑）', 'zh-CN': '八仙岭（卫奕信径）'},
    point: [2929, -5526],
    line: [
      [2582, -5621], [2637, -5612], [2715, -5583], [2759, -5558],
      [2780, -5555], [2829, -5566], [2845, -5563], [2871, -5547],
      [2877, -5531], [2882, -5529], [2894, -5532], [2908, -5523],
      [2929, -5526], [2938, -5537], [2959, -5540], [2999, -5521],
      [3038, -5517]
    ],
    // https://www.geodetic.gov.hk/summarysheet/65.pdf
    source: 'Section 9 approaches Hsien Ku Fung from the west. Its last included vertex is near survey station 65. dist/outdoor-data.js, Wilson Trail, paths[1], vertices 25–41. © OpenStreetMap contributors (ODbL 1.0).'
  }
];

if (typeof module === 'object' && module.exports) module.exports = RescueRegions;
