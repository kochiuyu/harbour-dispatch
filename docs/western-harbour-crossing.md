# Western Harbour Crossing

The public Route 3 road tunnel connects Sai Ying Pun and West Kowloon. The official portal-to-portal length is about 2 km. The immersed-tube section accounts for 1,363 metres of that distance. The guide traces the whole covered road, including the bend near the Island shore. Its dashes indicate the horizontal alignment. [Highways Department](https://www.hyd.gov.hk/en/road_and_railway/road_network/airport.html) · [Transport Department location map](https://www.td.gov.hk/filemanager/en/content_5011/newlocamap_en/whc_eng.png) · [Government location library](https://fpf.ccidahk.gov.hk/en/location/detail.php?id=127)

## Map registration and appearance

The highway packet already carries the surface approaches, branch roads and two directed tunnel centrelines. The six © OpenStreetMap contributors source ways are preserved in the classroom map-data archive, in `hong-kong-highways.geojson`. Their IDs are 30343323, 492202660, 681882521, 681882530, 1195057122 and 1195057123. The simplified local centrelines measure 1,961 m and 1,977 m. The module joins pieces across lane-count changes, preserving driving direction. The diagram averages the two alignments by distance along them. The end of each covered way meets its existing surface approach. [OSM attribution and ODbL](https://www.openstreetmap.org/copyright)

The centres of the paired mouths and the approach directions were checked against Lands Department aerial imagery. Exterior photographs show a common concrete headwall, two rectangular openings, retaining walls, lane signals and yellow transverse markings. Sai Ying Pun has a projecting pale gantry in front of the headwall. The façades, heights, verge slopes, visible recesses and paint follow photo proportions on the existing terrain grid. The rendering uses a schematic three-lane bore mouth on each side, in line with the official dual three-lane designation. The digital road layer retains its own approach lane tags. Photos and imagery were used as visual references. [Lands Department basemaps](https://api.portal.hkmapservice.gov.hk/) · [Photographs of both entrances](https://www.poad.com/western-harbour-crossing/) · [West Kowloon entrance photographs](https://commons.wikimedia.org/wiki/Category:Western_Harbour_Tunnel_portal_(Kowloon_West))

The bus interchange and former toll plaza are farther along the Kowloon approach. Free-flow electronic tolling replaced the manual booths in 2023. The finder stops are at the mouths, with their public road approaches. [Transport Department announcement](https://www.news.gov.hk/eng/2023/08/20230804/20230804_113422_966.html)

## Explorer integration

Load `western-harbour-crossing.js` after `highway-data.js` and before `recreation-sites.js`. The same API is available through CommonJS. The module has no asset requests.

| API | Use |
| --- | --- |
| `HarbourWesternCrossing.scenery` | Two portal records keyed by the IDs below. Merge with the terrain scenery records. Bounds and centrelines use east/south metres. |
| `fixtures(key,site,put)` | Use the existing park landmark callback `put(points,ink,lift,anchor?)`. Points are east, height above ground and south in metres. The anchor levels the headwall. Approach paint follows the existing ground at each vertex. |
| `chart(layer)` | Call at the end of the initial `HarbourHighways.drawChart()` after the street strokes. It adds both plans once, beneath the independent traffic layer. Skip these two keys when drawing ordinary park charts. |
| `overlay(svg)` | Returns a function `draw(active,signature,width,height,project)` for a separate pointer-transparent SVG over the map. Call it in chart and orbital views with the highway projection convention. Pass false on leaving the crossing or entering first person. The signature must include the display mode and camera or viewport changes. |
| `bores`, `route` | The two original directed paths and the sampled diagram centreline. Only the visible portal approaches receive new road faces. |

## Camera positions

| Finder ID | East, south (m) | Chart zoom | Terrain zoom | Bearing | Tilt |
| --- | --- | ---: | ---: | ---: | ---: |
| western-harbour-crossing | −5615, 15505 | 2.5 | 2.15 | 335° | 28° |
| western-crossing-kowloon-portal | −4927, 14840.5 | 45 | 40 | 220° | 62° |
| western-crossing-island-portal | −6303, 16149 | 45 | 40 | 107° | 58° |

The overview frames both shores on desktop and on a 375-pixel phone viewport. The close-ups look into the mouths from their public approaches. The glyphs give way to the native models as the camera closes in.
