# PolyU · Hung Hom campus guide

Open [PolyU in Map Explorer](https://kochiuyu.github.io/harbour-dispatch/dist/explore.html?place=polyu#scene). Start at the campus overview, choose a landmark from the picker or Finder, and use the arrows to compare neighbours. The 35 stops are organized into buildings and facilities, academic wings, and open spaces. English, Traditional Chinese and Simplified Chinese use the same links. The campus controls also work offline.

**Reading the map.** Dots are PolyU’s public map pins, not entrances, safe routes or access advice. A selected outline, when available, is an existing surveyed roof. Map pins do not always fall inside the roof. For the other stops the locator and the surrounding 3D scene are provided without attributing adjacent buildings to the stop. Squares have no new roof geometry. No heights, terrain, paths, campus boundaries, facades or flight routes have been changed.

**Sources.** [PolyU Campus Map](https://www.polyu.edu.hk/campus-map/) / [public POI feed](https://www.polyu.edu.hk/public-data/POIs?channel=campus-map&category=Building,CoreLocation,LectureTheatre,PublicTransport). Retrieved 15 December 2026 (Hong Kong); feed SHA-256 `9f0e782db0864ae3b642620bfcd1b0b8fc4767261305f6fb6b618ba81adb8884`. Names use the EN / HK / CN fields. Latitude and longitude use `mapmarker`, not a routing `waypoint`. Converted to chart metres using the same grid and origin as `bake_outdoors.py`. Map placements are approximate. Descriptions compare these anchors, not street access. Other campuses, accommodation and indoor rooms are excluded. Duplicate aliases of the same location are not stops.

**Footprint selection.** Existing ring indices below refer to `CampusGeometry.polyu.buildings` as baked at `5f7cb594`. Survey: [Lands Department Building (CSDI)](https://portal.csdi.gov.hk/csdi-webpage/dataset/landsd_rcd_1637211194312_35158). Library polygon OBJECTID 305884 overlaps ring 54; Lee Shau Kee Building OBJECTID 305655 overlaps ring 46. Both official pins lie outside those individual rings, demonstrating why a nearest-roof algorithm is unsafe. The shared podium (ring 52) is never selected. The last columns below identify the named source polygon and fraction of its interior metre-grid samples covered by that ring. Matching requires both name agreement and spatial agreement. A matched stop offsets its external 3D camera towards the polygon interior, with a vertical aim at approximately half the survey height; this is a viewpoint, not a mesh edit. Other stops retain their map points in the existing 3D campus context. The [PolyU School of Design](https://www.polyu.edu.hk/sd/school/jockey-club-innovation-tower/) identifies Innovation Tower as the design school and names its architect; it is not given a name-based roof join without a corresponding named survey record.

| Place link key | PolyU POI ID | latitude | longitude | chart east | chart south | roof ring | LandsD OBJECTID | sampled overlap |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| polyu-innovation-tower | 5bcd3715520471ab6eaf58b3 | 22.304989 | 114.179231 | -2602 | 14419 | — | — | — |
| polyu-library | 5bcd3715520471ab6eaf5913 | 22.303575 | 114.179693 | -2554 | 14576 | 54 | 305884 | 0.988 |
| polyu-li-ka-shing | 5bcd3715520471ab6eaf591c | 22.303974 | 114.17962 | -2561 | 14532 | 13 | 256669 | 0.996 |
| polyu-jockey-club-auditorium | 5caaea7612c19a9560809376 | 22.304846 | 114.180466 | -2474 | 14435 | 31 | 258066 | 0.988 |
| polyu-lee-shau-kee | 5bcd3715520471ab6eaf5885 | 22.305766 | 114.180702 | -2450 | 14333 | 46 | 305655 | 0.976 |
| polyu-shaw-amenities | 5bcd3715520471ab6eaf5931 | 22.304505 | 114.179041 | -2621 | 14473 | 10 | 213632 | 1.0 |
| polyu-shaw-sports | 5bcd3715520471ab6eaf592a | 22.304455 | 114.178568 | -2670 | 14479 | 27 | 257922 | 1.0 |
| polyu-anita-chan | 5bcd3714520471ab6eaf5862 | 22.303939 | 114.180509 | -2470 | 14536 | — | — | — |
| polyu-shirley-chan | 5bcd3715520471ab6eaf58bf | 22.304797 | 114.180183 | -2503 | 14441 | 57 | 336021 | 0.998 |
| polyu-communal-building | 5bcd3715520471ab6eaf58a9 | 22.304864 | 114.179966 | -2526 | 14433 | 37 | 258236 | 0.997 |
| polyu-realink | 5bcd3715520471ab6eaf58bd | 22.305440 | 114.181032 | -2416 | 14369 | 49 | 305698 | 0.99 |
| polyu-ho-iu-kwong | 5bcd3715520471ab6eaf5872 | 22.305430 | 114.180500 | -2471 | 14371 | 47 | 305681 | 1.0 |
| polyu-block-x-sports | 5bcd3715520471ab6eaf58e9 | 22.30532 | 114.180026 | -2520 | 14383 | — | — | — |
| polyu-wing-ag | 5bcd3715520471ab6eaf586b | 22.303275 | 114.178257 | -2702 | 14609 | — | — | — |
| polyu-wing-bc | 5bcd3715520471ab6eaf58c6 | 22.302885 | 114.178510 | -2676 | 14652 | — | — | — |
| polyu-wing-cd | 5bcd3715520471ab6eaf58ab | 22.302790 | 114.179173 | -2608 | 14663 | — | — | — |
| polyu-wing-cf | 5bcd3715520471ab6eaf5895 | 22.303166 | 114.178924 | -2633 | 14621 | — | — | — |
| polyu-wing-de | 5bcd3715520471ab6eaf588a | 22.303034 | 114.179541 | -2570 | 14636 | — | — | — |
| polyu-wing-ef | 5bcd3715520471ab6eaf58a3 | 22.303313 | 114.179314 | -2593 | 14605 | 61 | 336175 | 0.992 |
| polyu-wing-fg | 5bcd3715520471ab6eaf58ad | 22.303402 | 114.178696 | -2657 | 14595 | — | — | — |
| polyu-wing-fj | 5bcd3715520471ab6eaf58a5 | 22.303727 | 114.179128 | -2612 | 14559 | 12 | 256467 | 0.992 |
| polyu-wing-gh | 5bcd3715520471ab6eaf58c7 | 22.303791 | 114.178485 | -2678 | 14552 | 11 | 245949 | 0.997 |
| polyu-wing-hj | 5bcd3715520471ab6eaf58b5 | 22.303938 | 114.178901 | -2636 | 14536 | 58 | 336022 | 0.995 |
| polyu-wing-pq | 5bcd3715520471ab6eaf58bb | 22.304406 | 114.180711 | -2449 | 14484 | — | — | — |
| polyu-wing-qr | 5bcd3714520471ab6eaf5867 | 22.304653 | 114.180341 | -2487 | 14457 | 56 | 336019 | 1.0 |
| polyu-wing-qt | 5bcd3715520471ab6eaf58a7 | 22.304794 | 114.180811 | -2439 | 14441 | 53 | 305880 | 0.991 |
| polyu-wing-st | 5bcd3715520471ab6eaf58b1 | 22.305017 | 114.180491 | -2472 | 14416 | 22 | 257765 | 0.996 |
| polyu-wing-tu | 5bcd3715520471ab6eaf5899 | 22.305158 | 114.180903 | -2429 | 14401 | 28 | 258063 | 0.984 |
| polyu-chan-sui-kau-square | 5bcd3715520471ab6eaf58d4 | 22.304595 | 114.179563 | -2567 | 14463 | — | — | — |
| polyu-bamboo-court | 62e771d333467f24b83a9513 | 22.30364 | 114.178821 | -2644 | 14569 | — | — | — |
| polyu-ho-iu-kwong-square | 5bcd3715520471ab6eaf58d8 | 22.305227 | 114.180492 | -2472 | 14393 | — | — | — |
| polyu-lam-tai-fai | 5bcd3715520471ab6eaf58df | 22.304788 | 114.180286 | -2493 | 14442 | — | — | — |
| polyu-stephen-cheong-plaza | 5bcd3715520471ab6eaf58e5 | 22.30358 | 114.179465 | -2577 | 14575 | — | — | — |
| polyu-suen-chi-sun-square | 5bcd3715520471ab6eaf58f1 | 22.304369 | 114.179455 | -2578 | 14488 | — | — | — |
| polyu-tang-ping-yuan-square | 5bcd3715520471ab6eaf58f5 | 22.303121 | 114.178635 | -2663 | 14626 | — | — | — |
