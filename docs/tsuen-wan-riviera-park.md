# Tsuen Wan Riviera Park

This is one waterfront bookmark distinct from adjoining Tsuen Wan Park, not a
route or access guide. LCSD records a 4.26-hectare park, one natural-turf pitch,
four tennis courts and basketball facilities. See the
[LCSD introduction](https://www.lcsd.gov.hk/en/parks/twrp/index.html),
[Traditional Chinese](https://www.lcsd.gov.hk/tc/parks/twrp/index.html) and
[Simplified Chinese](https://www.lcsd.gov.hk/sc/parks/twrp/index.html) names,
[LCSD location diagram](https://www.lcsd.gov.hk/tc/parks/twrp/layout.html), and
[Development Bureau overview](https://www.greening.gov.hk/en/greening-landscape/landscape-corner/index_id_56.html).
No government diagram is embedded or traced.

Geometry uses dated [OpenStreetMap](https://www.openstreetmap.org/copyright)
outlines (© OpenStreetMap contributors, ODbL 1.0), not a field survey:

| Visible feature | OSM ways |
| --- | --- |
| Park boundary | [184729694](https://www.openstreetmap.org/way/184729694) |
| Natural-turf pitch | [184718099](https://www.openstreetmap.org/way/184718099) |
| Four tennis courts | [184729695](https://www.openstreetmap.org/way/184729695), [264721573](https://www.openstreetmap.org/way/264721573), [264721574](https://www.openstreetmap.org/way/264721574), [264721575](https://www.openstreetmap.org/way/264721575) |
| Mapped full-size basketball court | [300687040](https://www.openstreetmap.org/way/300687040) |

Way versions and edit dates are in `dist/riviera-park-data.js`. Rebuild local
metre rings with `python bake_riviera_park.py <osm-dir>` using corresponding
OpenStreetMap `way/<id>/full.json` extracts.

The 2D chart shows land-supported segments of a dashed park boundary, with
no closing shortcut across water. The 3D view does not draw that boundary;
it drapes the six sports outlines on the existing terrain mesh. Colours are
illustrative, and the 3D ground is not a measured sports-surface profile.
Practice courts, routes, access restrictions, elevations and structures
are not inferred. The coastline, terrain, adjoining park and surface
tiles remain unchanged.
