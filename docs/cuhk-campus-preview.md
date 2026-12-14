# CUHK architecture guide

Open the [CUHK overview](https://kochiuyu.github.io/harbour-dispatch/dist/explore.html?place=cuhk#scene) or [Chung Chi Tang](https://kochiuyu.github.io/harbour-dispatch/dist/explore.html?place=cuhk-chung-chi-tang#scene). Use the CUHK selector below the map, then switch between 2D map and 3D terrain. The arrows cycle through 35 stops plus the overview.

Twelve new stops join the previous 24 views. The chapel, Wu Chung Library and Elisabeth Luce Moore Library keep their original selections and gain new exteriors. Both water towers, the previous lakeside views and Eastern Campus remain in place.

## Locations and references

The [university map](https://www.cuhk.edu.hk/english/images/campus/campus-map.pdf) and [location list](https://www.cuhk.edu.hk/english/js/campus/cuhk_location_db.js?20161006) identify the sites. Coordinates are metres east and south in the Explorer. Object numbers refer to the main [Lands Department building](https://portal.csdi.gov.hk/csdi-webpage/dataset/landsd_rcd_1637211194312_35158) at each stop. Open features use [aerial imagery](https://portal.csdi.gov.hk/csdi-webpage/apidoc/ImageryMapAPI) and campus context. Each place name links to a visual or campus reference.

| Place | Finder ID | Object | East, south | What to look for |
|---|---|---|---|---|
| [Chung Chi Tang Student Centre](https://www.mplus.org.hk/en/magazine/in-search-of-hong-kong-brutalism/) | `cuhk-chung-chi-tang` | 30164 | 542.5, 2053.5 | Sight down the exposed A-frames beside the lake. |
| [Lo Kwee Seong Pavilion](https://www.cdo.cuhk.edu.hk/portfolio/art-museum-of-the-chinese-university-of-hong-kong-lo-kwee-seong-pavilion/) | `cuhk-lo-kwee-seong` | 314805 | 189.3, 1805 | An angular roof covers the downhill side of the museum extension. |
| [Institute of Chinese Studies](https://www.iso.cuhk.edu.hk/english/publications/CUHKUPDates/article.aspx?articleid=2247) | `cuhk-chinese-studies` | 159638 | 139, 1771 | The curved opening looks into a pond courtyard with rocks. |
| [Chung Chi College Chapel](https://www.ccc.cuhk.edu.hk/en/publication_detail.php?cid=13&id=331) | `cuhk-chapel` | 257046 | 259, 2128.5 | Two bands of concrete screens filter light at the chapel. |
| [Wu Chung Library](https://cloud.itsc.cuhk.edu.hk/enewsasp/app/article-details.aspx/92E3F41E9089FFC38A2F69CFF65E8F5B/) | `cuhk-wu-chung` | 244601 | 32, 1585 | The upper volume overhangs a recessed base. Look for the college water tower beyond. |
| [Lee Shau Kee Architecture Building](https://www.cdo.cuhk.edu.hk/portfolio/lee-shau-kee-architecture-building/) | `cuhk-architecture` | 251330 | 751.5, 2099.7 | Planted roof terraces flank an atrium skylight at the architecture school in Chung Chi. |
| [University Science Centre](https://www.mplus.org.hk/en/magazine/in-search-of-hong-kong-brutalism/) | `cuhk-science-centre` | 82398 | 353, 1743 | Projecting concrete frames and recessed glazing distinguish this complex from Run Run Shaw Science Building. |
| [Morningside College residences](https://www.gravitypartnership.com/?page_id=13835) | `cuhk-morningside` | 246097 | 603.5, 1809.5 | A rectangular hostel and curved Greenberg wing form one group. |
| [Pavilion of Harmony](https://www.na.cuhk.edu.hk/college-life/campus-environment/) | `cuhk-harmony` | Aerial | 564, 1518 | Look across the bamboo and pond through the canopy toward Tolo Harbour. |
| [InnoPort](https://innoport.cuhk.edu.hk/single-cubiczine-eng/sarahmui/) | `cuhk-innoport` | 134580 | 521.5, 2446.5 | Stonework and balconies mark the former Inter-University Hall. |
| [Wu Yee Sun College](https://wys.cuhk.edu.hk/about-us/campus/) | `cuhk-wu-yee-sun` | 107850 | -190.5, 1445 | The buildings surround a courtyard with balconies and a fifth-floor sky garden. |
| [New Asia College Clock Tower](https://www.na.cuhk.edu.hk/college-life/campus-environment/) | `cuhk-new-asia-clock` | Aerial | 518, 1557 | Two triangular supports carry the round clock over a square base. The college water tower retains its own stop. |
| [Lee Woo Sing College](https://www.ws.cuhk.edu.hk/campus-introduction/) | `cuhk-lee-woo-sing` | 304764 | -17.5, 1411.5 | The buildings frame a green concert courtyard. |
| [New Asia Amphitheatre](https://www.na.cuhk.edu.hk/college-life/campus-environment/) | `cuhk-amphitheatre` | Aerial | 382, 1574 | Two curved walls surround the stepped seats near the water tower. |
| [Elisabeth Luce Moore Library](https://www.lib.cuhk.edu.hk/sc/about/events/ccl-50th-anniversary/) | `cuhk-moore` | 258882 | 438.5, 2065 | Stone walls and deep screens wrap the library near the student centre. |

## Reading the model

The map uses simplified outlines, estimated heights and illustrated details. Window spacing, stone patterns, screens and planting are approximate. The canopy uses open framing and highlights to suggest glass, the pond uses a fixed reflection and the clock has fixed hands. Panels stand in for the graduates’ inscriptions. The surrounding hillside, trees and paths can intersect at close range. The views are for exploration and do not establish walking access or building dimensions.

## Review of the standalone preview

- The terrain check matches all vertices and heights of 18 replaced blocks. A different vertex or height prevents a match.
- The browser check selected all 36 views in both modes in English, Traditional Chinese and Simplified Chinese. The two selectors agreed and no extra HTTP resources loaded. The 390 px layout was checked for all 15 details.
- The local suite passed 625 checks. It excludes the published download checksum and two browser suites run during deployment. The extracted HTML ran through a local web server. Direct file launch and physical phones were not tested.
- The release adds this guide to both classroom maps. The rest of the classroom ZIP keeps the previous lessons and navigation.
