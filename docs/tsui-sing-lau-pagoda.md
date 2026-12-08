# Tsui Sing Lau Pagoda

A single heritage bookmark in the Explorer, not a walking route. The pagoda is
on the Ping Shan Heritage Trail in Yuen Long. The Antiquities and Monuments
Office confirms the three-storey hexagon, grey brick, stepped brick eaves and
approximately 13-metre height. Its [trail entry and photograph](https://www.amo.gov.hk/en/heritage-trails/ping-shan-heritage-trail/tsui-sing-lau-pagoda/index.html)
are the design references, not bundled assets.

The AI-assisted model uses the six surveyed vertices and 12.7 m height
(difference between 17.0 and 4.3 mPD) of Building feature 269296, CSUID
`1869234380T20050430`. © Hong Kong SAR Government, Lands Department, via the
[Common Spatial Data Infrastructure (CSDI) Portal](https://portal.csdi.gov.hk/csdi-webpage/doc/TNC).
Reproduce the source query with the Building layer's
[FeatureServer](https://portal.csdi.gov.hk/server/rest/services/common/landsd_rcd_1637211194312_35158/FeatureServer/0/query?objectIds=269296&outFields=OBJECTID%2CBuildingCSUID%2CBuildingNameEN%2CBaseHeight%2CTopHeight&outSR=4326&f=geojson)
and convert longitude/latitude using `bake_outdoors.grid`, subtracting the
existing Explorer origin. The transformed coordinates are rounded to 0.01 m
in the source; this is encoding precision, not a guarantee of survey accuracy.

The OSM way 114393168 is another mapped hexagon roughly 3–4 m to the north.
It was checked only for comparison and is not used in this model. Dimensions
of each upper storey, eave projection, relative platform height and facade
details including the entry orientation are schematic; the model does not
claim to survey the surrounding terrace, walls or paths. The 2D roof rings
are a plan symbol, not additional surveyed footprints.
