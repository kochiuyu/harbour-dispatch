# Recreation grounds, beaches and waterfronts

The Explorer has eighteen views along the Central and Wan Chai waterfronts and at Tai Hang Tung and Shek O. Each shares a plan between the chart and the 3D renderer. The names and place notes are available in English, Traditional Chinese and Simplified Chinese.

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

## Rebuilding

Run `python bake_recreation_sites.py <hk.osm.pbf> <WorldCover.tif> <buildings.gpkg>` with the project's spatial-data dependencies. It uses the December 2026 Hong Kong OpenStreetMap extract, ESA WorldCover 2021, the Lands Department Building layer, and the checked-in district and coastline packets. The map data archive includes geographic facility outlines under `tai-hang-tung-shek-o.geojson` and `tamar-central-waterfront.geojson`. Run `python build_offline.py` and `python build_simulation_pages.py` to regenerate the hosted and classroom editions.
