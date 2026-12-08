# Old Tai Po Police Station (Green Hub)

This is one exterior bookmark, not a visitor route or a reconstruction of the
interior. It presents three surveyed buildings around the open compound. The
[Antiquities and Monuments Office monument page](https://www.amo.gov.hk/en/historic-buildings/monuments/new-territories/monuments_128/index.html),
[monument plan](https://www.amo.gov.hk/filemanager/amo/common/form/plan/plan_128.pdf),
[heritage appraisal](https://www.amo.gov.hk/filemanager/amo/common/form/dminfo/DM128_Related_Information_En.pdf)
and [heritage assessment](https://www.amo.gov.hk/filemanager/amo/common/form/OTPPS-HIA.pdf)
inform the single-storey silhouette, pitched roof and external verandahs of
the main building. The two other buildings are not individually labelled.
The lawn is left open; no paths, access, or interiors have been inferred.

| LandsD Building OBJECTID | Building CSUID | Base and top (mPD) |
|---|---|---|
| 47501 | 3555734115T20050430 | 27.9, 35.0 |
| 47570 | 3551034128T20050430 | 28.7, 34.3 |
| 48229 | 3552434133T20050430 | 28.0, 32.9 |

Building footprints and heights © Hong Kong SAR Government, Lands Department,
via the [CSDI Portal](https://portal.csdi.gov.hk/csdi-webpage/doc/TNC).
[Download the three Building records as GeoJSON](https://portal.csdi.gov.hk/server/rest/services/common/landsd_rcd_1637211194312_35158/FeatureServer/0/query?objectIds=47501%2C47570%2C48229&outFields=OBJECTID%2CBuildingCSUID%2CBuildingNameEN%2CBaseHeight%2CTopHeight&outSR=4326&f=geojson)
and pass the result to `python bake_green_hub.py source.geojson` with Shapely
2.1.2. The Explorer's metre grid locates the outlines. The 3D roofs use
the surveyed height range over the local terrain; slopes, crests, eaves,
gallery posts, and materials are illustrative. No appraisal illustrations
are bundled or traced.

Two whole generalized roofs in the shipped `station-9-9` detail layer and
chart are exact matches for these locations. The map suppresses only those
old geometry records, matching their complete ring and encoded height. All
other station records and the original station asset remain unchanged.

The western block (47570) is not in the station packet. Its legacy backdrop
uses one Tai Po terrain-tile record (encoded height 171) and one matching
SVG path. All four rounded corners match 47570, with one collinear surveyed
point omitted. The old record is replaced only in that identified terrain
tile and exact backdrop subpath, while the original assets remain unchanged.
