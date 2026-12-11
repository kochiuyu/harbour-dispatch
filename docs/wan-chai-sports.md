# Wan Chai Sports Ground and Southorn Playground

## Wan Chai Sports Ground

The mapped 400 m running track has eight lanes and extended sprint markings along the stand. Inside the oval are a grass throwing field, two long-jump runways and sand pits, hammer and discus cages, pole vault and high jump. The separate warm-up lanes follow Hung Hing Road and turn along Marsh Road. The electronic scoreboard sits beside the southeastern bend. [LCSD facilities](https://www.lcsd.gov.hk/clpss/en/webApp/Facility/Details.do?did=15&ftid=38) · [Hong Kong Athletics Championships venue plan, page 27](https://www.hkaaa.com/uploadfile/refid_13780.pdf#page=27) · [Government stand plan, page 2](https://theme.gov.hk/en/theme/wifi/images/coverage/LCSD-WanChai-3-WanChaiSportsGround.pdf#page=2)

OpenStreetMap way 27058787 gives the site boundary. The track uses both rings of relation 15569265. The nine painted boundaries follow the inner kerb, narrowed locally to fit the surveyed band. The inner kerb measures about 397 m in the simplified map. Its lane-one measurement line, 0.30 m out from the kerb, measures about 399 m. [Mapped track](https://www.openstreetmap.org/relation/15569265)

The stand faces the field from the Tonnochy Road side. Its model uses the 12.5 m Lands Department building record. The eight seating sections, stair aisles and cantilever canopy are simplified. Warm-up lane alignments, roof profile, scoreboard and equipment dimensions are approximate. The north and east warm-up paths are drawn to the LCSD lengths of 90 m and 250 m. [School seating layout, page 10](https://www.stlouis.edu.hk/sites/default/files/files/2425_annual_sports_day_booklet.pdf#page=10)

## Southorn Playground

Between Hennessy Road and Johnston Road, the seven-a-side hard court sits west of four separate basketball courts. Each basketball court has its own keys, three-point arcs, backboards and two hoops. The spectator stand faces the football pitch from Luard Road. The play area sits along the Johnston Road side, south of the basketball courts. [LCSD facilities](https://www.lcsd.gov.hk/clpss/en/webApp/Facility/Details.do?did=15&ftid=11) · [Government site plan](https://theme.gov.hk/en/theme/wifi/images/coverage/LCSD-WanChai-5-SouthornPlayground.pdf)

OpenStreetMap way 5020555 gives the venue boundary. Ways 148859009, 148859012, 148859018 and 148859035 give the four basketball court outlines. Way 148859026 gives the concrete football pitch. The four covered portions of the west stand follow separate Lands Department outlines with heights of 7.6–7.8 m. Seats, court paint, goals, floodlights and play equipment are illustrative. [Mapped grounds](https://www.openstreetmap.org/way/5020555)

## Geometry and integration

Building geometry and orthophoto references © Hong Kong SAR Government, Lands Department. The two venues use the building and station packets already shipped with the map. Tree crowns represent approximate positions seen in aerial imagery. Facility geometry © OpenStreetMap contributors, available under the Open Database Licence. Each site's source way IDs are recorded in its data packet. [Lands Department Building layer](https://portal.csdi.gov.hk/csdi-webpage/dataset/landsd_rcd_1637211194312_35158) · [Hong Kong GeoData Store](https://geodata.gov.hk/) · [Geofabrik Hong Kong extract](https://download.geofabrik.de/asia/china/hong-kong.html) · [OpenStreetMap attribution and licence](https://www.openstreetmap.org/copyright)

The regional height grid includes rooftops around these playing fields. At the southern bend of the Wan Chai track a regional sample of 24 m obscured part of the grandstand. The 5 m bare-earth terrain survey gives 5 m there. The bake samples the 19 regional grid vertices belonging to terrain triangles that intersect the two grounds. Heights between those vertices use the same interpolation as the adjacent map. [Lands Department 5 m digital terrain model](https://www.landsd.gov.hk/landsd_psi_data/SMO/data/Whole_HK_DTM_5m.zip)

Run `python bake_wan_chai_sports.py hk.osm.pbf hk-ground-5m.tif` with osmium, Shapely, pyproj and rasterio installed. Pass the Lands Department HK1980 DTM as a GeoTIFF or the original ASCII raster. The default output is `dist/wan-chai-sports-data.js`. The bake reads the two checked-in building packets and fails if the registered track relation, way IDs or stand records no longer match.

Load `wan-chai-sports-data.js` and `wan-chai-sports-art.js` before `recreation-sites.js`. Both scripts expose their named constants in the browser and their corresponding objects through CommonJS.

- Merge `HarbourWanChaiSportsData` into the recreation site data. Keys are `wan-chai-sports-ground` and `southorn-playground`. Areas and lines use absolute east/south metre coordinates on the shared map grid.
- Merge `HarbourWanChaiSportsArt.styles` and `.lineStyles` into the matching recreation style dictionaries. Their insertion order determines the chart paint order.
- From the recreation fixtures dispatcher, return `HarbourWanChaiSportsArt.fixtures(key, site, put, prism, bar)` for these two keys. It emits `put(points, colour, worldLift, anchor)`. Each vertex is `[east, heightAboveGround, south]` in metres. The anchor is `[east, south]` in metres.
- Send the two sites’ projected fixture paths to the chart’s `rooftops` group when available. The survey roof polygons otherwise cover the seating and canopy detail. Keep the ground and court paint in their existing chart group.
- Skip the existing solid survey extrusion when `HarbourWanChaiSportsArt.replaces(east, south, heightMetres)` is true. It matches the five modeled stand records by centroid and height.
- Call `HarbourWanChaiSportsArt.applyGrade(data, heights, coast)` alongside the existing terrain corrections in the orbit renderer, before building or caching terrain meshes.

## Southorn Playground: opt-in ground comparison

Southorn’s ordinary bookmark is unchanged. “Compare playground terrain in 3D”
opens a separate, fixed-view model of the playground, not replacement terrain
for Wan Chai. Both layers show the same four simplified spectator-stand roof
blocks. The cut edge does not depict a wall, a connection to surrounding
streets, or pedestrian access.

- The measured layer uses 2020 CEDD bare-earth elevations, averaged on a 5 m
  grid in EPSG:2326 with elevations in metres above Hong Kong Principal Datum.
  Its 1,665 ground triangles are clipped to the mapped 8,657.65 m² venue. No
  missing cells are filled. Court and pitch boundaries come from the existing
  map’s OpenStreetMap-derived facility geometry.
- “Previous map ground” samples the existing rendered elevation surface on
  that same mesh. It does not recreate the full original artwork. All 193
  stand faces and their absolute roof heights are shared between modes.
- The [Lands Department Building dataset](https://portal.csdi.gov.hk/csdi-webpage/dataset/landsd_rcd_1637211194312_35158)
  identifies the four stand blocks: OIDs 179061, 180347, 181182 and 243230.
  Their approximate roof elevations are 11.5, 11.5, 11.6 and 11.4 mHKPD.
  The simplified panels are not measurements of individual seats or
  foundations. The comparison does not move any road, bridge or tram track.
- Government data © Hong Kong SAR Government / CEDD and Lands Department, via
  the CSDI Portal; intellectual property remains with the Government and the
  relevant rights holders. Court outlines © OpenStreetMap contributors.

The two web entry points and the standalone can open this view without
fetching the survey again. The older classroom archive is unchanged.
