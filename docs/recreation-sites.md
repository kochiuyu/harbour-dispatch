# Recreation grounds, beaches and waterfronts

The Explorer includes waterfront walks, recreation grounds, beaches and nearby landmarks. Each shares a plan between the chart and the 3D renderer. The names and place notes are available in English, Traditional Chinese and Simplified Chinese.

| Place | Model and sources |
| --- | --- |
| Tai Hang Tung Recreation Ground | The three grass football pitches, rugby pitch, two gateball courts and running path follow mapped outlines and the [LCSD venue layout, page 93](https://www.lcsd.gov.hk/ls/tender/en/list/forms/LCLSQLRKSSPTHTRG202001_EN.pdf#page=93). The [Drainage Services Department](https://www.dsd.gov.hk/EN/HTML/20522.html) identifies the underground flood-storage tank. |
| Shek O Beach | The main beach, barbecue enclosure, stream, four lifeguard towers and offshore float line follow OpenStreetMap. The wet-sand band follows the shared coastline. Nearby roofs use the Lands Department building survey. [LCSD Southern District beaches](https://www.lcsd.gov.hk/en/beach/index/beach-location-hk/beach-address-south.html) |
| Tamar Park | The grass lawns, amphitheatre, pools, floating platform and paths follow mapped outlines. The upper surfaces use the same survey vertices as the existing podium. The descending lawn over the Lung Wo Road tunnel follows the mapped approaches. [LCSD park layout](https://www.lcsd.gov.hk/en/parks/tp/layout_map.html) |
| Central and Western District Promenade – Central Section | Culture Plaza, the pet garden and the lookout terrace use their mapped outlines. Four lookout points and mapped trees are shown separately. The former pump-room roof sets the terrace elevation. [LCSD promenade layout](https://www.lcsd.gov.hk/en/parks/cwdpc/map.html) |

The survey supplies footprints and roof heights. Smaller structures, pitch markings, terrace rails, finishes, seating tiers, trees derived from canopy cover, the descent grade and the beach's wet-sand width are illustrative. The float line represents mapped equipment and carries no information about current swimming conditions.

## Wan Chai and Culture Plaza

The western promenade follows two connected OpenStreetMap walking ways from Tamar to the convention centre. Its footprint, lawns and meandering play path are registered to the Hong Kong Lands Department imagery. The colours and forms of the FunScape pipes and white shade canopies follow the [Development Bureau's site photographs](https://www.info.gov.hk/gia/general/202105/07/P2021050700254.htm). Individual mound heights, furniture, canopy dimensions and tree crowns are illustrative.

The ferry-pier section uses six mapped shelter roofs on two deck footprints. Timber-lined frames, slatted shade roofs and the light quay railing follow the [Architectural Services Department's photographs](https://www.archsd.gov.hk/archsd/html/report2021/en/case-study-8-wan-chai.html). HarbourChill uses its mapped lawn and paths. The two promenades have separate ground meshes. The chart follows the existing harbour between them.

Culture Plaza (文化廣場) is on the Central Section west of Tamar. Its small performance floor uses pedestrian way 311799390 inside square 326374430. Grass, curved seating terraces and separate paved approaches follow the [LCSD facility photograph](https://www.lcsd.gov.hk/en/parks/cwdpc/facilities.html). Its timber tones and seat dimensions are approximate.

The Hong Kong Observation Wheel is another stop in the Central promenade guide. Its original finder link opens a close view of the wheel beside Central Pier No. 9. The model uses the mapped foundation, a 60 m overall height and 42 gondolas. The support details, lighting and rotation speed are illustrative. [Government attraction guide](https://www.gohk.gov.hk/en/spots/spot_detail.php?spot=Hong+Kong+Observation+Wheel) · [Design drawings, page 9](https://www.districtcouncils.gov.hk/central/doc/2012_2015/en/working_groups_doc/harbourfront/969/20140514-WGCWDH-Paper-5-2014.pdf#page=9)

## Harbourfront walks

The six finder destinations share their mapped paths and grounds between the chart, 3D and the offline Explorer. The [downloadable map data](../dist/harbour-map-data.zip) includes the clipped OpenStreetMap ways and nodes in `six-harbourfront-walks.geojson`. The open-frame tower at Kwun Tong uses the [published object location](https://commons.wikimedia.org/wiki/Category:Special_tower_landmark_at_Kwun_Tong_Promenade). Furniture, tower and vessel fittings, deck widths, railings and deck elevation are illustrative.

| Waterfront | Mapped details and references |
| --- | --- |
| Tsim Sha Tsui Promenade (尖沙咀海濱花園) | The two pools and plantings sit beside the Clock Tower. The waterfront continues east past Salisbury Garden along the mapped Avenue of Stars. [Hong Kong Tourism Board](https://www.discoverhongkong.com/eng/place-to-go/travel.guide-tsim-sha-tsui-promenade.html) |
| East Coast Park Precinct | The grass and play areas, eight shade shelters and northeastern walking approach follow the Fortress Hill park. [Harbourfront Commission](https://www.hfc.org.hk/en/hss/east-coast-park-precinct-north-point) |
| East Coast Boardwalk | The separately mapped walking lanes and two opening spans are drawn on a deck above the water. The existing ground-level North Point waterfront links the sections. Both opening spans are shown closed to form a walking surface. [Civil Engineering and Development Department](https://sslo.cedd.gov.hk/en/our-projects/liveability-improvement-projects/east-coast-boardwalk/index.html) |
| Quarry Bay Promenade | The timber walk follows the Hoi Yu Street promenade. The fireboat is a separate stop farther east in Quarry Bay Park, fitted to its mapped outline inside the museum grounds. [Promenade description](https://www.devb.gov.hk/en/publications_and_press_releases/press/index_id_7765.html) · [Hong Kong Museum of History exhibit](https://www.gohk.gov.hk/en/spots/spot_detail.php?spot=Fireboat+Alexander+Grantham+Exhibition+Gallery) |
| Kwun Tong Promenade | The paths, six fountain beds, play areas, planted strips and open tower follow the former cargo waterfront. [LCSD facilities](https://www.lcsd.gov.hk/en/parks/ktp/fac.html) |
| Central and Western District Promenade – Sheung Wan Section | Paths, benches and the pet corner sit beside Chung Kong Road, west of Shun Tak Centre. Its original finder bookmark still opens the site. [Government location guide](https://fpf.ccidahk.gov.hk/en/location/detail.php?id=1580) |

Tree crowns inside the mapped Kwun Tong groves are illustrative. Run `python bake_waterfront_walks.py <hk.osm.pbf>` to update just these grounds and their source archive.

## Central event grounds and The Peninsula

The Central Harbourfront Event Space uses OSM way 304385597 (3.70 ha) and two mapped access gates. Its neutral paved layout leaves the site clear between events. The government identifies the wheel, Tamar and Lung Wo Road as its neighbours. Perimeter fittings are illustrative. [Government site plan](https://www.hfc.org.hk/filemanager/files/TFHK_02_2025.pdf#page=8)

The Peninsula’s historic wings, tower, entrance canopy, fountain and both rooftop helipads use separate mapped outlines. The 1928 wings open toward Salisbury Road and the 1994 tower stands behind them. The tower's architectural top is 117.7 m. Window bays, cornices and roof markings are simplified. [Hotel factsheet](https://www.peninsula.com/-/media/news-room/2025/phk/hotel-factsheet_en.pdf) · [Skyscraper Center](https://www.skyscrapercenter.com/building/the-peninsula/35525)

## Statue Square and Causeway Road

The two halves of Statue Square follow OSM relation 6970394. Chater Road separates the north fountain from the southern pools, footbridge, shade structures and Sir Thomas Jackson's statue. The Cenotaph occupies its own four-lawn enclosure to the east. The monument and the bronze figure use mapped positions. Stone courses, bronze details, shelter furniture and fountain jets are illustrative. [Statue Square location guide](https://fpf.ccidahk.gov.hk/en/location/detail.php?id=1369) · [Cenotaph monument record](https://www.amo.gov.hk/en/historic-buildings/monuments/hong-kong-island/monuments_102/index.html)

Hong Kong Central Library uses separate Lands Department outlines for its main hall and podium, including the podium cutout. The northwestern façade faces Victoria Park. The arch, glazing, steps and granite globe are schematic. Next door, the Causeway Bay Sports Ground pitch and five-lane straight use OSM ways 563655047 and 563655049. The map depicts the football configuration of the shared grass pitch. [Library introduction](https://www.hkpl.gov.hk/en/about-us/HKCL/intro.html) · [LCSD sports grounds](https://www.lcsd.gov.hk/clpss/en/webApp/Facility/Details.do?ftid=38)

Run `python bake_statue_square.py <hk.osm.pbf>` with the checked-in Island district packet to rebuild these four destinations and the geographic source layer in the map archive.


## Central, Sheung Wan and Sai Ying Pun

Chater Garden uses the surveyed pond outline and ground-level paths on the former cricket ground. The planted beds follow the outline visible in Lands Department imagery. The plaza stays open on the Jackson Road side. Fountain streams, benches and planting edges are illustrative. At Cheung Kong Park, paths and the small rock cascade sit on the surveyed 11.4 m podium. The shape and drop of the cascade are approximate. [Chater Garden site plan, page 7](https://www.lcsd.gov.hk/en/common/pdf/eoiApp_en1.pdf#page=7) · [Former cricket ground](https://www.amo.gov.hk/en/heritage-trails/cw-trails/central/section-a/central-a6/index.html) · [Cheung Kong Park photographs and description](https://www.timeout.com/hong-kong/attractions/cheung-kong-park)

Both sections of the Hong Kong Zoological and Botanical Gardens follow relation 12955557. The mesh includes the fountain basin and aviaries in the Old Garden and the enclosure footprints in the New Garden. Individual surveyed trees use the LCSD public inventory. The fences, aviary frames and fountain jets are schematic. [Gardens and heritage trail](https://www.hkzbg.gov.hk/en/visitPage.html)

Blake Gardens uses the six mapped court footprints. The small southern court follows LCSD’s volleyball designation. Caine Road Garden has two mapped shelters and play areas on the slope south of Caine Road. Hollywood Road Park has the mapped pond, pavilion location and paths. The King George V Memorial Park in this release is the Hong Kong Island venue on Hospital Road in Sai Ying Pun. [Blake Gardens refurbishment](https://www.info.gov.hk/gia/general/202307/04/P2023070300388.htm) · [Caine Road Garden facilities](https://www.districtcouncils.gov.hk/central/doc/2020_2023/en/committee_meetings_doc/dwfmc/23620/20230112_DWFMC_Paper_1_2023_En.pdf#page=6) · [Hollywood Road Park heritage site](https://www.amo.gov.hk/en/heritage-trails/cw-trails/sheungwan/section-b/b29/index.html) · [King George V Memorial Park](https://fpf.ccidahk.gov.hk/en/location/detail.php?id=622)

## Harbourfront additions

| Destination | Geometry and reference |
| --- | --- |
| Wan Chai Temporary Promenade | The camera follows the curved waterfront in front of the convention centre. The mesh uses the seaward part of OSM relation 12910298 and meets the existing Expo Promenade and Golden Bauhinia Square. [Government location guide](https://fpf.ccidahk.gov.hk/en/location/detail.php?id=1151) |
| HarbourChill | The original ferry-pier bookmark now centres on the lawn. The pink swings and sheltered tables illustrate the site’s furniture. Positions and colours are approximate. [Harbourfront Commission](https://www.hfc.org.hk/en/hss/harbourchill-wan-chai) |
| Cadogan Street Promenade | Way 1193058435 follows the existing walk from Cadogan Street towards Sai Ning Street. Four mapped shelter points mark its length. [District Council project description, page 35](https://www.districtcouncils.gov.hk/central/doc/2020_2023/en/committee_meetings_minutes/dwfmc/20210610_DWFMC_9_Mins_En.pdf#page=35) |
| Sun Yat Sen Memorial Park | The circular perimeter, pond, statue position, courts and paths follow OpenStreetMap. The statue is a simplified figure. [LCSD layout, page 10](https://www.lcsd.gov.hk/en/common/pdf/eoiApp_en1.pdf#page=10) |
| Fung Mat Road Promenade | The waterfront is now part of Sai Ying Pun Harbourfront Park, between Sun Yat Sen Memorial Park and the Western Wholesale Food Market. The mapped park follows way 821891844. The cloud-shaped play surface and furniture show the character of the play area, with approximate positions. [Development Bureau](https://www.devb.gov.hk/en/home/my_blog/index_id_1596.html) |
| West Kowloon Art Park | The boundary, paths, lawns, groves and small bridges follow way 567801791 and features within it, around Freespace and the waterfront. [West Kowloon Cultural District Authority, page 22](https://webmedia-uat.westk.hk/documents/WKCDA-Annual-Report-2020-21-English_%20The%20Year%20in%20Review.pdf#page=22) |

Rebuild the neighbourhood geometry with `python bake_harbour_gardens.py <hong-kong.osm.pbf> <LCSD-trees.geojson> <WorldCover.tif>`. The tree inventory uses WGS84 coordinates and the LCSD field `Scientific_Name`. In areas with sparse individual records, tree positions represent canopy patches from ESA WorldCover 2021. The source archive includes the clipped geometry in `neighbourhood-gardens.geojson`. [LCSD tree inventory](https://portal.csdi.gov.hk/server/rest/services/common/lcsd_rcd_1730101435734_98947/FeatureServer/0) · [Wan Chai sports venues](wan-chai-sports.md)


## Wonderland, WestK Pet Club and Tsing Yi oil terminals

Wonderland’s event ground uses OpenStreetMap way 1058420040. The roofed stage, screens, trusses and seating blocks illustrate one concert setup. Their placement and dimensions can change between events. The venue is beside the Hong Kong Palace Museum. [Operator’s venue page](https://yiuwing.odoo.com/en/appointment/1) · [WestK annual report, page 97](https://webmedia.westkowloon.hk/documents/wkcda-2023-24-annual-report-business-review_en.pdf#page=97)

WestK Pet Club occupies two enclosures near West Gate. Way 640754024 marks the Lawn Zone and way 1262589444 marks the narrower Runway Zone. The two areas and the gap between them follow the mapped boundaries. Agility equipment and painted markings are illustrative. Tree positions along the pedestrian approach are approximate and refer to the Lands Department aerial imagery. To regenerate the outlines, run `python bake_west_kowloon_venues.py <hong-kong.osm.pbf>`. The source archive includes `west-kowloon-venues.geojson`. [Harbourfront Commission, page 14](https://www.hfc.org.hk/filemanager/files/TFK_20251208_item4_ppt.pdf#page=14) · [WestK access guide, page 22](https://webmedia.westkowloon.hk/documents/Art-Park-Access-Guide-202601-SC-tagged.pdf#page=22)

The Tsing Yi finder groups Sinopec Hong Kong Oil Terminal, Shell Tsing Yi Oil Terminal, Chevron Tsing Yi Oil Terminal and the East and West ExxonMobil terminals. The five coastal viewpoints share a true-colour Sentinel-2B image acquired on 14 March 2026. In the chart and on the 3D terrain, the pale circular roofs are part of the image. Tank heights and operator boundaries cannot be read from this layer. The 10-metre observations are projected onto a 10-metre map grid and clipped to the existing Tsing Yi shoreline. Run `python bake_tsing_yi_satellite.py` to regenerate the image. Contains modified Copernicus Sentinel data (2026). [Satellite scene record](https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2B_49QHE_20260314_0_L2A) · [Lands Department Tsing Yi map](https://www.landsd.gov.hk/doc/en/mapping/ehkg/digital_map_files/GEOPDF/NTW422_TsingYi.pdf) · [Government west-coast study, pages 13 and 19](https://www.hkmpdb.gov.hk/document/AS01.pdf) · [Marine Department port facilities](https://marsec.mardep.gov.hk/en/portfac.html)

The Western Harbour Crossing overview traces the mapped alignment below the harbour and links to each portal. [Transport Department tunnel guide](https://www.td.gov.hk/en/transport_in_hong_kong/tunnels_and_bridges_n/location_map/index.html)

## Rebuilding

Run `python bake_recreation_sites.py <hk.osm.pbf> <WorldCover.tif> <buildings.gpkg>` with the project's spatial-data dependencies. It uses the December 2026 Hong Kong OpenStreetMap extract, ESA WorldCover 2021, the Lands Department Building layer, and the checked-in district and coastline packets. The map data archive includes geographic facility outlines under `tai-hang-tung-shek-o.geojson` and `tamar-central-waterfront.geojson`. Run `python build_offline.py` and `python build_simulation_pages.py` to regenerate the hosted and classroom editions.

## Tai Tam Tuk Reservoir Memorial Stone (chart only)

This single 2D bookmark marks the 1918 stone commemorating completion of the Tai Tam Reservoir Scheme. The [Antiquities and Monuments Office plan](https://www.amo.gov.hk/filemanager/amo/common/form/plan/Plan-18-19.jpg) and [Water Supplies Department trail guide, p. 8](https://www.wsd.gov.hk/filemanager/common/pdf/monuments/tai_tam.pdf#page=8) give the identity and context. The point comes from [AMO’s Declared Monuments record 23, AM94-0563(02), via CSDI](https://portal.csdi.gov.hk/server/rest/services/common/devb_wb_rcd_1639040299687_46105/FeatureServer/0/query?objectIds=23&outFields=FILE_REF%2CNAME%2CNAME_TC%2COBJECTID&returnGeometry=true&outSR=2326&f=pjson), © Hong Kong SAR Government. An interior point from that polygon (HK1980 grid E840924.4777254467, N811587.4748125352) is shown as a hollow ring. The ring does not show the monument boundary and does not represent the neighbouring valve house or dam. This is an educational chart bookmark, not a route, access statement, or 3D reconstruction.

## Bride’s Pool Nature Trail (chart only)

One hollow 2D ring marks the same starting and finishing point named by AFCD on its [official Bride’s Pool Nature Trail page](https://www.hiking.gov.hk/trail/info/id/T2lic3MxTlFSUnVjZUQ2dGxOb25iQT09). The chart location uses the first vertex of [AFCD CSDI record 84, trail nat_5](https://portal.csdi.gov.hk/server/rest/services/common/afcd_rcd_1665568199103_4360/FeatureServer/0/query?objectIds=84&outFields=OBJECTID%2CTRAIL_ID%2CTRAIL_NAME_EN%2CTRAIL_NAME_TC%2CSTARTpt_EN%2CFINISHpt_EN&returnGeometry=true&outSR=2326&f=pjson) in the Hong Kong 1980 Grid (EPSG:2326): E842406.0674, N840400.3933000006. The official website agrees with that location, and the dataset’s final vertex is within five centimetres of its first. These are two presentations of AFCD data, not separate field surveys. Using the chart transform `[E-839111.8957254,832867.418826-N]` gives `[3294.17,-7532.97]` metres.

Source: Hong Kong SAR Government, Agriculture, Fisheries and Conservation Department, via CSDI. This ring identifies the common endpoint, not the waterfall. The two broader Plover Cove country-park bookmarks are unchanged. No trail geometry, survey height, visit conditions or photography is imported.

## Man Mo Temple, Tai Po (chart only)

This is the declared monument on Fu Shin Street in Tai Po, not the Man Mo Temple Compound on Hollywood Road in Sheung Wan. See the [Antiquities and Monuments Office account](https://www.amo.gov.hk/en/historic-buildings/monuments/new-territories/monuments_23/index.html) and [location plan](https://www.amo.gov.hk/filemanager/amo/common/form/plan/plan_23.pdf). The temple opened in 1892 and was declared a monument in 1984.

The centre of its named [Lands Department Building record 100000](https://portal.csdi.gov.hk/server/rest/services/common/landsd_rcd_1637211194312_35158/FeatureServer/0/query?objectIds=100000&outFields=OBJECTID%2CBuildingNameEN%2CBuildingNameTC%2CBuildingCSUID%2CShape__Area&returnGeometry=true&outSR=2326&f=pjson) (CSUID 3498734390T20050430) is E834986.2571878142, N834390.8754511963 in the Hong Kong 1980 Grid (EPSG:2326). This point is about 6.59 m inside both that surveyed building boundary and [AMO Declared Monument record 119, AM82-0297](https://portal.csdi.gov.hk/server/rest/services/common/devb_wb_rcd_1639040299687_46105/FeatureServer/0/query?objectIds=119&outFields=OBJECTID%2CNAME%2CNAME_TC%2CFILE_REF&returnGeometry=true&outSR=2326&f=pjson), two separate official records. The chart transform `[E-839111.8957254,832867.418826-N]` gives `[-4125.64,-1523.46]` metres. The previously drawn ordinary chart outline is retained; the hollow point identifies the building, not an entrance, legal boundary or new survey outline. Nearby Tai Po Market, the Old Tai Po Market Railway Station and Old Tai Po Police Station (Green Hub) stay separate. No path, elevation, overlay, or 3D geometry is added.

Source: Hong Kong SAR Government, Lands Department and Antiquities and Monuments Office, via the [CSDI Portal](https://portal.csdi.gov.hk/csdi-webpage/doc/TNC).
