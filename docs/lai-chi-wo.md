# Lai Chi Wo and East Gate

This pilot shows 26 surveyed roof blocks and one gateway immediately inside
the eastern wall. It is an exterior landmark and landscape view, not a visit
planner. The gaps between building outlines depict the village fabric, not
authorised walking directions. The rest of the village is intentionally
not modelled in this pilot.

- **Buildings.** Lands Department Building layer, © Hong Kong SAR Government,
  Lands Department, via the [Common Spatial Data Infrastructure (CSDI) Portal](https://portal.csdi.gov.hk/csdi-webpage/doc/TNC).
  The [dataset record](https://data.gov.hk/en-data/dataset/hk-landsd-openmap-landsd-building)
  describes the source. Building object 334424 (7.2 to 11.8 mPD) overlaps the
  separately mapped [East Gate](https://www.openstreetmap.org/way/1213533374);
  the CSDI “Temporary Structure” class is not used as a heritage designation.
- **Gate and context.** The Countryside Conservation Office documents the
  [tiled, blue-brick gate](https://cco.gov.hk/en/project-stories/history-of-east-gate)
  and the [fung shui wall and woodland](https://cco.gov.hk/en/countrysidetrails/ct1/ct1-poi5).
  The [HKU landscape study](https://ccsg.hku.hk/ruralsd/en/pages/cultural-landscape_lai-chi-wo/)
  and [AFCD Yan Chau Tong Marine Park](https://www.afcd.gov.hk/english/country/cou_vis/cou_vis_mar/cou_vis_mar_des/cou_vis_mar_des_yan.html)
  informed the landscape framing. No educational drawings, images, or
  photographs are copied into the map. Roof slopes and ridge orientations,
  colours, and gate openings/details are schematic.
- **Wall.** Two short lengths are clipped from OpenStreetMap ways
  [1213533375](https://www.openstreetmap.org/way/1213533375) and
  [1213533376](https://www.openstreetmap.org/way/1213533376).
  © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright),
  under the [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/).
  Width and height are illustrative. The wall sections stop on either side
  of the surveyed gate, not across the opening.
- **Local relief.** Lands Department [5 m DTM](https://data.gov.hk/en-data/dataset/hk-landsd-openmap-5m-grid-dtm),
  © Hong Kong SAR Government, Lands Department. Sampled into exactly 16
  existing 100 m grid vertices (columns 501–504, rows 82–85 of the matching
  Explorer grid). The old terrain was too high in this valley and intersected
  the smaller roofs. Building heights are the surveyed top-minus-base
  differences placed over the improved local ground, with illustrative
  subsurface foundations. Ground is still interpolated on the 100 m grid;
  this is not a high-resolution terrain survey or a measurement of each
  lane or building's absolute height in the rendered scene.

To regenerate the roof packet, query the LandsD Building
`common/landsd_rcd_1637211194312_35158/FeatureServer/0` with envelope
`114.2579,22.5264,114.261,22.5283`, `inSR=4326`, `outSR=4326`,
`f=geojson` and `OBJECTID,BaseHeight,TopHeight`. Run
`python bake_lai_chi_wo.py landsd.geojson` with Shapely 2.1+ then
`python build_offline.py`. The bake checks the selected IDs so later
survey revisions do not silently add buildings.
