# Survey hill and ground photographs

The hills behind Tung Chung stay on the published Lands Department photograph.
These additional frames use the same Imagery Map service inside Hong Kong, and
the ESA WorldCover 2021 Sentinel-2 colour already credited for the close ground
surface outside Hong Kong. Neither image is generated. The broad colour is
graded toward the live green-and-beige chart. Gullies, canopy and streets in
the source stay.

Hong Kong frames are limited to rising ground, except Tsing Yi, which covers
the island above the sea. The 10 m satellite frames clear open water with the
near-infrared band and, at Lok Ma Chau and Lo Wu, stay on the Shenzhen side of
the mapped boundary. Ngong Ping is already inside the published Lantau frame,
so it is not given a second photograph.

The Meisha frame's south edge is a straight line through Yantian. That part of
the frame is graded to the chart colour already drawn there, and the photograph
fades out over about a kilometre so the cut is not a hard band. Dameisha and
Xiaomeisha keep the published grade. Open water stays clear.

`bake_survey_hills.py` reads a tile cache and writes the WebP files.
`wire_survey_photos.py` records their hashes in the 2D chart and the 3D terrain.
`bake_survey_hills.py --retouch-yantian` repeats the Yantian grade from the
charts already in `dist`, without fetching tiles.
