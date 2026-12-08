# Hong Kong Film Archive

This Explorer bookmark depicts the exterior only. The
[Hong Kong Film Archive](https://www.filmarchive.gov.hk/en/web/hkfa/about-us.html)
describes its five-storey building on the Sai Wan Ho waterfront.
[Traditional Chinese](https://www.filmarchive.gov.hk/tc/web/hkfa/about-us.html)
and [Simplified Chinese](https://www.filmarchive.gov.hk/sc/web/hkfa/about-us.html)
provide the official names. The [Archive exterior reference](https://www.filmarchive.gov.hk/image/journal/article-30478132.jpeg)
informs the warm cladding, blue-grey angular street-side glazing and a
schematic rooftop setback. The photograph is not copied into this project.
These are visual hints, not surveyed façade divisions, floors, interiors,
public entrances or access directions.

The [Lands Department Building source](https://portal.csdi.gov.hk/server/rest/services/common/landsd_rcd_1637211194312_35158/FeatureServer/0/query?objectIds=83873&outFields=OBJECTID%2CBuildingID%2CBuildingCSUID%2CBuildingNameEN%2CBaseHeight%2CTopHeight&outSR=4326&f=geojson)
supplies the 15 distinct outline corners (16 coordinates with closure) and
the height envelope: OID 83873, BuildingID 1103123037, CSUID 4092316245T20050430,
base 4.3 mPD, top 37.6 mPD. The model extends 33.3 m over the shared local
terrain without altering that terrain. Run `python bake_film_archive.py source.geojson`
with the downloaded records to derive the metre grid and roof triangles.
© Hong Kong SAR Government, Lands Department, via the
[CSDI Portal](https://portal.csdi.gov.hk/csdi-webpage/doc/TNC).

The existing station-10-13 asset contains exactly one generalized record at
encoded height 333 in the detail layer for the matching tile. Its 11 vertices
match rounded survey vertices. Both renderers replace just that old record and
its exact SVG subpath from the loaded data; the original packet is unchanged.
The two adjoining Island East Sports Centre records (survey OIDs 45609 and
255637) and all other surrounding buildings stay as before. No connections
between buildings are proposed.
