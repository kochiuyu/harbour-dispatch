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

A later pass adds the places that were still soft at close range. North Lamma,
Tai O, Peng Chau, Waglan Island, Po Toi, Hei Ling Chau, Mai Po, Kiu Tsui and
Tung Ping Chau use the Imagery Map on ground above the sea, including flat
reclamation the coarse height grid leaves near zero. Kam Shan and the west side
of The Peak use it only on rising ground. Each new frame stops at least 320
metres short of a published photograph, so the two do not swap when the camera
is near both. Open water, classed as such on the terrain grid, stays on the
chart.

Beacon Hill is already inside the Lion Rock photograph. The Lantau North
country park sits against the published Tung Chung hillside, and the Hong Kong
hills at Lo Wu sit inside the published boundary frame, so those stay as they
are. Tai Lam was baked and then left off: at the country-park camera the
photograph broke the town at the north-west into coarse blocks. Shatoujiao,
Haishan, the Shenzhen side of Sha Tau Kok, and the shore south of the published
Bao'an photograph were tried with the credited 10 m Sentinel colour. That colour
is no sharper than the chart at these cameras, and the Sha Tau Kok frame left a
straight coverage edge, so those views stay on the existing chart.

`bake_survey_hills.py` reads a tile cache and writes the WebP files.
`bake_survey_hills.py --extend` writes only these later frames and leaves the
published WebP files unchanged. `wire_survey_photos.py` records their hashes in
the 2D chart and the 3D terrain. `bake_survey_hills.py --retouch-yantian`
repeats the Yantian grade from the charts already in `dist`, without fetching
tiles.
