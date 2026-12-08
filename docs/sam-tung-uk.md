# Sam Tung Uk Museum exterior

In Map Explorer, choose Tsuen Wan on the Tsuen Wan Line, then **Sam Tung Uk
Museum** in **Nearby buildings**. This is the existing TSW entry, not a new
Finder, heritage, station or route record. The chart shows six surveyed
outline rings without interiors, room labels, inferred access or new paths.
The three-dimensional view models only the same six public exterior roof
blocks. No photographs, model textures or statutory/schematic lines are
distributed.

The [Antiquities and Monuments Office](https://www.amo.gov.hk/en/historic-buildings/monuments/new-territories/monuments_10/index.html)
describes the village and the historical parallel house rows; the
[Intangible Cultural Heritage Office](https://www.icho.hk/en/web/icho/audio_guide_3.html)
documents the dark-grey Hakka tiles. This
[official exterior reference](https://fpf.ccidahk.gov.hk/common/images/location/00436/00436a.jpg)
informs the stylised grey roof surfaces and pale walls. We draw neither the
designation perimeter nor the operator's schematic as measured geometry.

The [Lands Department Building source](https://portal.csdi.gov.hk/server/rest/services/common/landsd_rcd_1637211194312_35158/FeatureServer/0/query?objectIds=215965,216595,216802,216826,217179,217507,215521&outFields=OBJECTID%2CBuildingID%2CBuildingCSUID%2CBuildingNameEN%2CBaseHeight%2CTopHeight&outSR=4326&f=geojson)
supplies the chart rings. The matched public individualised models are from
[3D model catalogue row 1550](https://portal.csdi.gov.hk/server/rest/services/common/landsd_rcd_1671676915450_88604/FeatureServer/0/query?objectIds=1550&returnGeometry=false&outFields=SHEETNO,REVISIONDATE,Format_glTF&f=pjson),
sheet 7-SW-16A, revision 28 August 2026 HKT. The texture-free mesh keeps the
measured roof forms and uses a common local terrain reference (11.9 mPD in
the models, not surveyed ground for each room or an absolute elevation
claim in this map). This does not regrade the scene.

| 2D OID | 3D model | Model/outline plan IoU | Old height, dm |
| --- | --- | ---: | ---: |
| 215965 | B304372584501062A0 | .842 | 53 |
| 216595 | B304452586601062A0 | .749 | 58 |
| 216802 | B304252586201062A0 | .942 | 62 |
| 216826 | B304342586401062A0 | .793 | 64 |
| 217179 | B304282588501062A0 | .813 | 69 |
| 217507 | B304542587001062A0 | .962 | 75 |

Here plan IoU divides the shared projected area by the combined projected
area, sampled on a 0.15 m grid. The overlap with an incorrect row is at
most .001. OID 216595 and its model identifier match, but their extents do
not coincide: the western 3D limit is about 2.14 m inside the 2D ring's
westernmost point, and the eastern 3D limit is about 0.49 m beyond the
ring's easternmost point. This is a difference between the independent
survey representations, not permission to trace new eaves. The chart and
mesh each retain their source; neither is expanded to the other.

To rebuild, save the same Building query with both **outSR=4326** and
**outSR=2326** as selected-footprints-wgs84.geojson and
selected-footprints-hk1980.geojson. In the same directory put the six
listed .gltf and .bin pairs from the catalogue archive
(BUILDING/<model>/<model>.*; no texture files needed). Run
python bake_sam_tung_uk.py <source-directory> with NumPy.

The original regional and station packets stay byte-identical. The code
replaces only six exact 53/58/62/64/69/75 dm detail records and their exact
SVG subpaths in the Tsuen Wan packet. It does nothing if either side of
that match changes. The distinct 45 dm station-8-11 canopy, MTR station
(OID 215521), northwest objects and all other records remain in place.

Geometry © Hong Kong SAR Government, Lands Department, via the
[Common Spatial Data Infrastructure Portal](https://portal.csdi.gov.hk/csdi-webpage/doc/TNC).
