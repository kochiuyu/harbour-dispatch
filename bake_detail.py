"""Add the remaining surveyed map detail from Lands Department and OpenStreetMap.

Landmark hillsides, western roadside gaps, Lo Wu, Sai Kung, Tseung Kwan O, Stanley,
and the outlying shores already in this harbour model gain roofs, paths and piers.
Packets load only when the camera is near them.

Victoria Harbour and the airport are left as they are: they are already dense, and
more geometry would sit in always-loaded marine and airport data. A franchised bus
layer is not added. Road traffic already draws simulated buses on mapped roads, and
a route guide would be a new subsystem. No kaito crossing is invented for a pier
this model does not already berth.

Rebuild from the repository root:

    python bake_detail.py
    python build_offline.py
    node --test tests/*.cjs

The script refuses to run twice. Delete dist/territory-detail.js before a rebuild;
text patches are written so a repeated run does not duplicate them.
"""
import base64
import json
import math
import re
from pathlib import Path

from opencc import OpenCC
from shapely import transform as map_coords
from shapely.geometry import LineString, Point, Polygon, box, mapping, shape
from shapely.ops import nearest_points, split, unary_union
from shapely.strtree import STRtree

from bake_cbd import public_spaces
from bake_outdoors import DIST, EAST, NORTH, grid, metres, shatin_paths
from bake_shatin import bake
from bake_tolo import (
    as_polygon, element_geometry, fetch_buildings, iter_blocks, local_polygon, overlaps, overpass, patch_const,
)

LANDS = "Building layer © HKSAR Government, Lands Department, via the CSDI Portal. https://portal.csdi.gov.hk/csdi-webpage/dataset/landsd_rcd_1637211194312_35158"
OSM = "© OpenStreetMap contributors, ODbL 1.0"
WHERE = "Shape_Area >= 18 AND TopHeight > BaseHeight AND BaseHeight IS NOT NULL"
CHINESE = OpenCC("t2s")
TRADITIONAL = OpenCC("s2t")
# Town windows already baked by bake_west. Roadside packets stay outside them.
WEST = (
    "114.013,22.434,114.043,22.452",
    "113.992,22.445,114.012,22.470",
    "114.056,22.435,114.069,22.445",
    "113.963,22.381,113.985,22.412",
    "113.957,22.369,113.979,22.385",
    "114.103,22.363,114.125,22.378",
    "114.096,22.346,114.112,22.363",
)
# Same camera probes as tests/outdoors.cjs. A new packet must not load for them.
PROBES = (
    ("science-park", 759, 883, 1800),
    ("kowloon-bay", 2100, 13600, 300),
    ("airport", -29546, 13833, 1000),
    ("mong-kok", -3708, 12886, 1000),
    ("cyberport", -7619, 19285, 700),
    ("yuen-long", -18386, -1030, 800),
    ("tuen-mun", -23781, 4837, 800),
    ("tsing-yi", -10212, 8764, 800),
)
# 3D place cameras. The load radius is 5000/detailZoom, which is what
# loadDistrictsNear uses when that place is selected. A country-park window
# must stay outside the cameras named on that packet.
CAMERA_PROBES = (
    ("causeway-bay", -2131, 17209, 5000 / 3.7),
    ("victoria-park", -1622, 16906, 5000 / 5),
    ("north-point", -765, 15957, 5000 / 4.6),
    ("north-point-ferry", -425, 15635, 5000 / 5.4),
    ("happy-valley", -2330, 18001, 5000 / 3.5),
    ("quarry-bay", 853, 16349, 5000 / 3.5),
    ("stanley", 1181, 24451, 5000 / 4.6),
    ("shau-kei-wan", 2517, 17259, 5000 / 4.8),
    ("sai-wan-ho", 1755, 16915, 5000 / 4.8),
    ("chai-wan", 3452, 18779, 5000 / 4.8),
    ("siu-sai-wan", 4714, 18987, 5000 / 4.8),
    # New Territories cameras the Kowloon-belt parks must not load for.
    # Margins are 5000/detailZoom, the same radius loadDistrictsNear uses.
    ("sha-tin", -1444, 5941, 5000 / 4.2),
    ("sha-tin-park", -1551, 6131, 5000 / 5.2),
    ("tsuen-wan", -9460, 7360, 5000 / 4),
    # Western New Territories cameras. Margins are 5000/detailZoom.
    # Tai Lam must stay off Tuen Mun, Hung Shui Kiu, Sham Tseng and Tsing Yi.
    # Lam Tsuen must stay off Kam Tin.
    ("tuen-mun-town", -23447, 4715, 5000 / 4.2),
    ("tuen-mun-park", -23781, 4837, 5000 / 4.9),
    ("hung-shui-kiu", -21399, 203, 5000 / 4.6),
    ("sham-tseng", -14905, 7475, 5000 / 4.6),
    ("tsing-yi", -10212, 8764, 5000 / 4.2),
    ("kam-tin", -14710, -617, 5000 / 5.3),
    # Eastern New Territories town cameras. Margins are 5000/detailZoom.
    # Ma On Shan Country Park stays off the Sha Tin and Ma On Shan shore
    # cameras, and south of Sai Sha. Sai Kung West stays north of Sai Kung
    # town and east of Sai Sha. The ridge cameras are not in this list.
    ("sha-tin-racecourse", 182, 4030, 5000 / 3.75),
    ("ma-on-shan-town", 2795, 1150, 5000 / 4.4),
    ("ma-on-shan-park", (80.89 - 50) * 87, (65.84 - 50) * 58, 5000 / 5.6),
    ("ma-on-shan-promenade", (72.01 - 50) * 87, (83.31 - 50) * 58, 5000 / 6.2),
    ("ma-on-shan-sports", 2465, 1604, 5000 / 8),
    ("wu-kai-sha", 4052, 668, 5000 / 5),
    ("heng-on", 2188, 1959, 5000 / 5),
    ("tai-shui-hang", 1886, 2944, 5000 / 5),
    ("university-station", 577, 2395, 5000 / 5),
    ("ma-liu-shui", 1062, 1996, 5000 / 7),
    ("lingnan-stadium", 494, 2210, 5000 / 8),
    ("sai-sha", 6349, 974, 5000 / 4.6),
    ("nai-chung", 5359, 479, 5000 / 4.6),
    ("cheung-muk-tau", 4725, 600, 5000 / 4.6),
    ("go-park-sai-sha", 6390, 954, 5000 / 4.6),
    ("sai-kung", 7038, 5861, 5000 / 4.6),
    ("tseung-kwan-o", 5683, 13997, 5000 / 4.6),
    ("hebe-haven", 5912, 7836, 5000 / 8),
    ("hkust", 6304, 10793, 5000 / 6),
    # Tai Po town, the Tai Mei Tuk shore, Sha Tau Kok, and Tung Ping Chau.
    # Margins are 5000/detailZoom. Plover Cove stays east of Tai Mei Tuk,
    # which also clears Sha Tau Kok. Robin's Nest stays west of Sha Tau Kok.
    # The Plover Cove extension stays west of the Tung Ping Chau camera.
    ("tai-po", -3435, -1573, 5000 / 4.4),
    ("tai-mei-tuk", (85.607 - 50) * 87, (-24.311 - 50) * 58, 5000 / 5.4),
    ("sha-tau-kok", 1755, -12218, 5000 / 3.5),
    ("tung-ping-chau", 23238, -12003, 5000 / 5.6),
    # Lantau town and neighbouring-island cameras. A regional overview
    # (Tung Chung, Tai O, Peng Chau) uses zoom 1.25, so the load radius is
    # 5000/1.25. Detailed towns use 5000/detailZoom. Ngong Ping is the sight
    # at detailZoom 8. The country-park lazy windows stay outside these squares.
    ("tung-chung", -27215, 16375, 5000 / 1.25),
    ("yat-tung", -27592, 17021, 5000 / 5.2),
    ("discovery-bay", -19569, 15031, 5000 / 4.4),
    ("mui-wo", -20941, 18887, 5000 / 4.8),
    ("ngong-ping", -30703, 19958, 5000 / 8),
    ("tai-o", -35135, 20015, 5000 / 1.25),
    ("disneyland", -16754, 13651, 5000 / 7),
    ("peng-chau", -17034, 16597, 5000 / 1.25),
    ("cheung-chau", -18034, 25061, 5000 / 4.6),
    # Waterfront and town cameras a Mid-Levels slope window must not load for.
    # Margins are 5000/detailZoom, the same radius loadDistrictsNear uses.
    # Central and Admiralty are the harbour views that look up this slope, so
    # they are not in this list. Hong Kong Park sits on the same hillside.
    ("wan-chai", -3189, 17182, 5000 / 3.5),
    ("tst", -3739, 15299, 5000 / 3.5),
    ("avenue-of-stars", -2934, 15594, 5000 / 5.4),
    ("tst-clock-tower", -3602, 15681, 5000 / 6.2),
    ("cultural-centre", -3536, 15662, 5000 / 4.8),
    ("museum-of-art", -3334, 15687, 5000 / 5.2),
    ("salisbury-garden", -3254, 15622, 5000 / 5.6),
    ("tst-east-garden", -2947, 15369, 5000 / 5.6),
    ("sheung-wan-promenade", -5638, 16176, 5000 / 5.2),
    ("sai-ying-pun-harbourfront", -6487, 16032, 5000 / 5.2),
    ("western-wholesale-promenade", -7008, 16108, 5000 / 5.2),
    ("central-promenade-section", -4002, 16849, 5000 / 5),
    ("observation-wheel", -4404, 16586, 5000 / 8),
    ("kennedy-town", -7520, 16511, 5000 / 4),
)
SPORTS = {"soccer": "pitch", "basketball": "hardcourt", "tennis": "tennis", "athletics": "running-track"}
CIVIC = re.compile(r"\b(mall|plaza|shopping|market|library|theatre|theater|museum|town hall|sports cent|"
                   r"cultural cent|community (hall|cent)|stadium|hotel|concourse|pavilion|university)", re.I)
GENERIC = re.compile(r"substation|pump|ventilation|switch(room|gear)|plant room|plant building|"
                     r"toilet|car park|footbridge|^block\s|^tower\s*\d|^lift\b|kiosk|police|"
                     r"storage|\bdepot\b|administration building|railway house|market office", re.I)
SUFFIX = re.compile(r"\s*\(?\s*(tower|block)\s+[\w-]+\s*\)?$", re.I)
PATH_EN, PATH_HK, PATH_CN = (
    " Mapped paths cross the same ground.",
    "地圖上的小徑穿過同一帶地面。",
    "地图上的小路穿过同一带地面。",
)
PIER_EN, PIER_HK, PIER_CN = (
    " A mapped pier meets the shore.",
    "地圖上的碼頭連接岸邊。",
    "地图上的码头连接岸边。",
)
# Town and neighbouring-island cameras the Lantau country parks must not load for.
LANTAU_CAMERAS = (
    "tung-chung", "yat-tung", "discovery-bay", "mui-wo", "ngong-ping", "tai-o",
    "disneyland", "peng-chau", "cheung-chau",
)
AREAS = (
    dict(id="peak", bboxes=("114.143,22.264,114.158,22.276",), min_area=48, sight="the-peak"),
    dict(id="ocean-park", bboxes=("114.164,22.232,114.180,22.250",), min_area=55, sight="ocean-park"),
    dict(id="ngong-ping", bboxes=("113.899,22.251,113.914,22.259",), min_area=28, sight="ngong-ping"),
    dict(id="lo-wu", bboxes=("114.105,22.520,114.130,22.538",), min_area=28, named=True),
    dict(id="sai-kung", bboxes=("114.262,22.375,114.286,22.392",), min_area=75,
         place="Sai Kung", group="New Territories", bearing=125),
    dict(id="tseung-kwan-o", bboxes=("114.248,22.300,114.272,22.328",), min_area=100,
         place="Tseung Kwan O", group="New Territories", bearing=40),
    dict(id="stanley", bboxes=("114.205,22.208,114.230,22.226",), min_area=65,
         place="Stanley", group="Hong Kong Island", bearing=175),
    dict(id="lamma", bboxes=("114.108,22.220,114.128,22.232", "114.128,22.200,114.145,22.214"), min_area=40,
         place="Lamma Island", group="Outlying islands", bearing=190, detail_zoom=4.8),
    dict(id="cheung-chau", bboxes=("114.020,22.200,114.042,22.218",), min_area=75,
         place="Cheung Chau", group="Outlying islands", bearing=15),
    dict(id="tung-ping-chau", bboxes=("114.422,22.540,114.440,22.549",), min_area=18,
         place="Tung Ping Chau", group="Outlying islands", bearing=240, detail_zoom=5.6,
         anchor=(-1, "tung-ping-chau")),
    dict(id="hebe-haven", bboxes=("114.258,22.360,114.282,22.376",), min_area=50,
         anchor=(5865, 7763)),
    dict(id="gold-coast", bboxes=("113.985,22.365,114.000,22.385",), min_area=70,
         anchor=(-21871, 7228), exclude=True),
    dict(id="hung-shui-kiu", bboxes=("113.990,22.418,114.040,22.433",), min_area=70,
         osm_place="Hung Shui Kiu", group="New Territories", bearing=75, exclude=True),
    dict(id="sham-tseng", bboxes=("114.002,22.364,114.095,22.382",), min_area=42,
         osm_place="Sham Tseng", group="New Territories", bearing=155, exclude=True),
    # East of Quarry Bay the island and cbd packets stop. These two windows
    # continue the shore through Shau Kei Wan and Heng Fa Chuen into Chai Wan and Siu Sai Wan.
    dict(id="shau-kei-wan", bboxes=("114.217,22.272,114.242,22.290",), min_area=70,
         osm_places=("Shau Kei Wan", "Sai Wan Ho", "Aldrich Bay"), bearings=(150, 160, 25),
         group="Hong Kong Island", detail_zoom=4.8),
    dict(id="siu-sai-wan", bboxes=("114.230,22.250,114.265,22.285",), min_area=70,
         osm_places=("Chai Wan", "Siu Sai Wan"), bearings=(175, 165),
         group="Hong Kong Island", detail_zoom=4.8),
    # OpenStreetMap outlines only, north of the mapped boundary. Lands Department does not cover Shenzhen.
    # Each stretch is its own lazy window. Clipping keeps Futian and Lo Wu roofs from being copied.
    dict(id="shenzhen-lo-wu", bboxes=("114.108,22.530,114.128,22.545",), min_area=36,
         osm_buildings=True, north_of_boundary=True),
    dict(id="shenzhen-futian", bboxes=("114.045,22.530,114.065,22.548",), min_area=36,
         osm_buildings=True, north_of_boundary=True, frame="futian"),
    # Between the Futian and Lo Wu windows, at the same north depth. Edges meet those packets.
    dict(id="shenzhen-luohu", bboxes=("114.065,22.530,114.108,22.548",), min_area=36,
         osm_buildings=True, north_of_boundary=True, frame="futian"),
    # West of Futian along the bay. The south edge stays north of the mapped boundary.
    # The north edge stops at 22.545 so inland fabric beyond this band is not pulled in.
    dict(id="shenzhen-nanshan", bboxes=("113.930,22.510,114.045,22.545",), min_area=36,
         osm_buildings=True, north_of_boundary=True, frame="futian"),
    # West of the Nanshan window. 113.88 sits near local x=-33400, and roof vertices are
    # int16 metres, so the west edge is 113.887 (about x=-32670) to stay inside that mesh.
    dict(id="shenzhen-qianhai", bboxes=("113.887,22.510,113.930,22.550",), min_area=36,
         osm_buildings=True, north_of_boundary=True, frame="futian"),
    # Coastal strip east of Luohu: Shatoujiao, Haishan and Yantian Port.
    # 114.210 is about 10 km east of the Luohu packet (east edge 114.108), so the
    # two windows do not meet. The box stops at 114.295 / 22.595: the inland gap,
    # Mount Wutong and Dapeng stay out. Cargo yards and quays are not drawn.
    # north_of_boundary drops Chung Ying Street and Hong Kong Sha Tau Kok.
    # East of Starling Inlet the same mask also drops bay islands the drawn
    # boundary does not reach. Ap Chau and Kat O are detached from the Shenzhen shore.
    dict(id="shenzhen-yantian", bboxes=("114.210,22.548,114.295,22.595",), min_area=36,
         osm_buildings=True, north_of_boundary=True, frame="futian", drop_floating_piers=True,
         group="Shenzhen", detail_zoom=4.8,
         label_specs=(
             ("Yantian", "鹽田", "盐田", 20),
             ("Yantian Port", "鹽田港", "盐田港", 160),
             ("Shatoujiao", "沙頭角", "沙头角", 200),
             ("Haishan", "海山", "海山", 40),
         )),
    # Thin west seam over the Yantian window (114.290–114.295). Roofs already kept
    # there drop through the occupied index. Beaches are Dameisha and Xiaomeisha.
    # The Hong Kong terrain raster ends near local z=-18480; Xiaomeisha is just
    # north of that edge, so a cell outside the raster is not treated as water.
    # Floating marina berths are not ordinary piers. The east edge stops at 114.340,
    # short of Dapeng and Kuichong.
    dict(id="shenzhen-meisha", bboxes=("114.290,22.585,114.340,22.615",), min_area=36,
         osm_buildings=True, north_of_boundary=True, frame="futian", beaches=True,
         beach_cap=160_000, drop_floating_piers=True, keep_outside_raster=True,
         group="Shenzhen", detail_zoom=5.0,
         label_specs=(
             ("Dameisha", "大梅沙", "大梅沙", 170),
             ("Xiaomeisha", "小梅沙", "小梅沙", 150),
         )),
    # West of Tung Chung station, outside its 500 m circle. Not an airport window
    # and not a new station. The east edge stops at 113.9394 so North Lantau
    # Hospital's tower stays with the podium already inside the estate, without
    # the Fu Tung gap. South of 22.2792 (Mun Tung, Sheung Ling Pei) stays out.
    dict(id="yat-tung", bboxes=("113.9342,22.2793,113.9394,22.2841",), min_area=40,
         named=True, hk_extract=True, tight=True,
         place="Yat Tung Estate", group="Outlying islands", bearing=150, detail_zoom=5.2,
         estate_char="\u90a8"),
    # South shore gap between ocean-park (east edge 114.180) and stanley (west edge 114.205).
    # Lazy window, not an always-loaded island extension. Stock scenery omits natural=beach,
    # so this packet opts in to the swimming beach. The box stays east of Deep Water Bay golf.
    dict(id="repulse-bay", bboxes=("114.190,22.233,114.201,22.242",), min_area=55,
         place="Repulse Bay", group="Hong Kong Island", bearing=175,
         hk_extract=True, include_grounds=False, tight=True, beaches=True,
         place_node=2364363587),
    # East of the Ma On Shan town bake (roofs roughly west of 114.255) and east of
    # the Wu Kai Sha station circle (about 114.249). A lazy packet, not terrain.saiSha.
    # The west edge is a thin seam; roofs already drawn there drop out through the
    # occupied index. The east and south edges stop short of Kei Ling Ha Lo Wai,
    # Yung Shue O, and Shap Sze Heung south of 22.415.
    dict(id="sai-sha", bboxes=("114.252,22.415,114.276,22.438",), min_area=40,
         hk_extract=True, sports_centres=True,
         osm_places=("Sai Sha", "Nai Chung", "Cheung Muk Tau", "GO PARK Sai Sha"),
         bearings=(70, 30, 250, 110), group="New Territories", detail_zoom=4.6,
         label_relations=(21109028, 21109027)),
    # Two separate lazy windows. Discovery Bay follows admin relation 19805924,
    # not a shared Lantau box. Mui Wo is the tight town box, south of that edge.
    # min_area 40 matches the Lamma village cutoff (Cheung Chau uses 75). Mui Wo's
    # village houses mostly sit between 40 and 75 square metres.
    dict(id="discovery-bay", bboxes=("113.99157,22.27863,114.02783,22.31447",), min_area=40,
         park_min=50, hk_extract=True, shore_kinds=True, admin_relation=19805924,
         osm_place="Discovery Bay", group="Outlying islands", bearing=140, detail_zoom=4.4),
    dict(id="mui-wo", bboxes=("113.988,22.256,114.007,22.2755",), min_area=40,
         park_min=50, hk_extract=True, shore_kinds=True,
         osm_place="Mui Wo", group="Outlying islands", bearing=100, detail_zoom=4.8),
    # Reserve core only. The 3.7 km² outline is not a stock park, and Fairview Park
    # houses inside the south of this box are not civic roofs.
    dict(id="mai-po", bboxes=("114.024,22.477,114.052,22.501",), min_area=28, min_roofs=3,
         way_place=121115691, group="New Territories", bearing=15, detail_zoom=5.2,
         scenery="reserve", clip_south=True, sparse_civic=True,
         corners=((114.024, 22.477), (114.052, 22.477), (114.024, 22.501), (114.052, 22.501))),
    # Hong Kong Wetland Park is OSM way 100134959 (leisure=park). The AFCD
    # special-area label is 61 ha. The way's shoelace on the pinned extract is
    # 52.47 ha, cited as about 52.7 ha. Those are the only two area labels.
    # Hard-clip to the way so Tin Shui Wai housing stays out. Occupied roofs
    # already in the yuen-long packet, including the visitor centre, are not copied.
    dict(id="wetland-park", bboxes=("113.9995,22.4633,114.0140,22.4735",), min_area=40, min_roofs=1,
         named=True, way_place=100134959, outline_way=100134959,
         group="New Territories", bearing=18, detail_zoom=5.2,
         scenery="reserve", hard_clip=True, civic_profile="wetland", afcd_ha=61),
    # Light country-park fills. AFCD labels: Lung Fu Shan 47 ha, Pok Fu Lam 270 ha,
    # Aberdeen 423 ha. Drawn from the OSM relations, never as stock parks.
    dict(id="lung-fu-shan", bboxes=("114.1309,22.2721,114.1392,22.2825",), min_area=40, min_roofs=0,
         named=True, relation_place=7742351, outline_relation=7742351,
         group="Hong Kong Island", bearing=135, detail_zoom=5.0,
         scenery="reserve", hard_clip=True, civic_profile="country", light_reserve=True, afcd_ha=47),
    dict(id="pok-fu-lam", bboxes=("114.1326,22.2522,114.1541,22.2812",), min_area=40, min_roofs=0,
         named=True, relation_place=7932862, outline_relation=7932862,
         group="Hong Kong Island", bearing=60, detail_zoom=4.4,
         scenery="reserve", hard_clip=True, civic_profile="country", light_reserve=True,
         clip_paths=("peak",), avoid_label=("peak",), avoid_probe="cyberport", afcd_ha=270),
    dict(id="aberdeen-country-park", bboxes=("114.1500,22.2504,114.1888,22.2695",), min_area=40, min_roofs=0,
         named=True, relation_place=7932947, outline_relation=7932947,
         group="Hong Kong Island", bearing=345, detail_zoom=4.3,
         # External 3D composition only: keep Mount Cameron and Tin Wan Shan in view.
         orbit_view=dict(point=[-3810, 19860], zoom=4.3, bearing=345, tilt=73),
         scenery="reserve", hard_clip=True, civic_profile="country", light_reserve=True,
         clip_paths=("peak",), avoid_label=("peak",), exclude_ground=("ocean-park",), afcd_ha=423),
    # Remaining Hong Kong Island country parks. AFCD hectares (1 March 2024) are
    # labels only: Tai Tam 1,315, Quarry Bay Extension 270, Shek O 701. The mesh
    # is the OSM boundary=national_park relation. light_reserve adds no water,
    # so the Tai Tam reservoirs are not a new mesh. The stored outline is the
    # full relation. window_clamp only shrinks the lazy-load box, the same way
    # Pok Fu Lam stops short of the Cyberport camera.
    # Quarry Bay extension is baked first so a shared boundary path is kept once.
    dict(id="tai-tam-quarry-bay", bboxes=("114.2020,22.2630,114.2315,22.2870",), min_area=40, min_roofs=0,
         named=True, relation_place=7932731, outline_relation=7932731,
         group="Hong Kong Island", bearing=270, detail_zoom=4.8,
         scenery="reserve", hard_clip=True, civic_profile="country", light_reserve=True,
         clip_paths=("shau-kei-wan", "siu-sai-wan", "cbd", "island"),
         window_clamp={"min_z": 18302, "max_x": 2409},
         avoid_cameras=("north-point", "north-point-ferry", "quarry-bay", "sai-wan-ho",
                        "shau-kei-wan", "chai-wan", "causeway-bay"),
         afcd_ha=270),
    dict(id="tai-tam", bboxes=("114.1910,22.2230,114.2290,22.2740",), min_area=40, min_roofs=0,
         named=True, relation_place=7935391, outline_relation=7935391,
         group="Hong Kong Island", bearing=315, detail_zoom=4.2,
         scenery="reserve", hard_clip=True, civic_profile="country", light_reserve=True,
         clip_paths=("stanley", "cbd", "island"),
         window_clamp={"min_z": 19431, "max_z": 23363, "max_x": 2409},
         avoid_cameras=("causeway-bay", "victoria-park", "happy-valley", "quarry-bay",
                        "north-point", "sai-wan-ho", "shau-kei-wan", "chai-wan", "stanley"),
         afcd_ha=1315),
    dict(id="shek-o", bboxes=("114.2200,22.2090,114.2560,22.2630",), min_area=40, min_roofs=0,
         named=True, relation_place=7932568, outline_relation=7932568,
         group="Hong Kong Island", bearing=195, detail_zoom=4.4,
         # External teaching view along the side of Dragon’s Back. Keep stock 2D and first-person.
         orbit_view=dict(point=[3700, 21800], zoom=7, bearing=70, tilt=66),
         scenery="reserve", hard_clip=True, civic_profile="country", light_reserve=True,
         clip_paths=("siu-sai-wan", "stanley"),
         window_clamp={"min_x": 2269, "min_z": 20030},
         avoid_cameras=("stanley", "chai-wan", "siu-sai-wan", "shau-kei-wan"),
         civic_deny=r"beach|big wave|village|country club|泳灘|大浪灣",
         afcd_ha=701),
    # Country-park belt behind Kowloon. AFCD hectares as at 1 March 2024:
    # Lion Rock 557, Kam Shan 339, Shing Mun 1,400, Tai Mo Shan 1,440.
    # The mesh is the OSM boundary=national_park relation, including inner
    # rings. light_reserve adds no water, fire breaks, or stock parks.
    # window_clamp only shrinks the lazy-load box. Lion Rock's north edge
    # stays south of the Sha Tin cameras. Shing Mun's west edge stays east
    # of the Tsuen Wan camera. The Tai Mo Shan summit camera stays inside
    # that park: it is the peak, not a town.
    dict(id="lion-rock", bboxes=("114.1512,22.3453,114.2002,22.3738",), min_area=40, min_roofs=0,
         named=True, relation_place=7732741, outline_relation=7732741,
         group="Kowloon", bearing=105, detail_zoom=4.4,
         scenery="reserve", hard_clip=True, civic_profile="country", light_reserve=True,
         cut_inners=True, require_supporter=True, clip_paths=("kowloon",),
         window_clamp={"min_z": 7132},
         avoid_cameras=("sha-tin", "sha-tin-park"),
         afcd_ha=557),
    dict(id="kam-shan", bboxes=("114.1412,22.3472,114.1600,22.3765",), min_area=40, min_roofs=0,
         named=True, relation_place=7751765, outline_relation=7751765,
         group="Kowloon", bearing=120, detail_zoom=4.6,
         scenery="reserve", hard_clip=True, civic_profile="country", light_reserve=True,
         cut_inners=True, require_supporter=True, clip_paths=("kowloon",),
         afcd_ha=339),
    dict(id="shing-mun", bboxes=("114.1245,22.3756,114.1685,22.4173",), min_area=40, min_roofs=0,
         named=True, relation_place=7927905, outline_relation=7927905,
         group="New Territories", bearing=330, detail_zoom=4.2, camera_tilt=80,
         scenery="reserve", hard_clip=True, civic_profile="country", light_reserve=True,
         cut_inners=True, require_supporter=True, clip_paths=("tsuen-wan",),
         window_clamp={"min_x": -8209},
         avoid_cameras=("tsuen-wan",),
         afcd_ha=1400),
    dict(id="tai-mo-shan", bboxes=("114.1036,22.3805,114.1715,22.4415",), min_area=40, min_roofs=0,
         named=True, relation_place=7929049, outline_relation=7929049,
         group="New Territories", bearing=60, detail_zoom=4.2, camera_tilt=76,
         orbit_view=dict(point=[-10180, 3395], zoom=8, bearing=34, tilt=56),
         scenery="reserve", hard_clip=True, civic_profile="country", light_reserve=True,
         cut_inners=True, require_supporter=True, clip_paths=("tsuen-wan",),
         afcd_ha=1440),
    # Country parks west and north of that belt. AFCD hectares as at
    # 1 March 2024: Tai Lam 5,412, Lam Tsuen 1,520. The mesh is the OSM
    # boundary=national_park relation, with inner rings subtracted.
    # light_reserve adds no water, fire breaks, or stock parks.
    # window_clamp only shrinks the lazy-load box. The stored outline is
    # the full relation. Tai Lam stays east of the Tuen Mun cameras, south
    # of Hung Shui Kiu, and north of Tsuen Wan, Sham Tseng and Tsing Yi.
    # Lam Tsuen stays east of the Kam Tin camera.
    dict(id="tai-lam", bboxes=("113.9812,22.3570,114.1187,22.4279",), min_area=40, min_roofs=0,
         named=True, relation_place=7935329, outline_relation=7935329,
         group="New Territories", bearing=180, detail_zoom=4.2,
         scenery="reserve", hard_clip=True, civic_profile="country", light_reserve=True,
         cut_inners=True, require_supporter=True,
         clip_paths=("tuen-mun", "hung-shui-kiu", "sham-tseng", "gold-coast", "tsuen-wan",
                     "yuen-long", "tai-mo-shan", "shing-mun"),
         window_clamp={"min_x": -22256, "min_z": 1290, "max_z": 6109},
         avoid_cameras=("tuen-mun-town", "tuen-mun-park", "hung-shui-kiu", "sham-tseng",
                        "tsing-yi", "tsuen-wan"),
         # Roofs sit at both ends of this long park. The coordinate median
         # lands on the Tai Mo Shan boundary, so the finder uses the roof
         # nearest the outline label instead.
         label_nearest_roof=True,
         afcd_ha=5412),
    dict(id="lam-tsuen", bboxes=("114.0556,22.4334,114.1369,22.4766",), min_area=40, min_roofs=0,
         named=True, relation_place=7929883, outline_relation=7929883,
         group="New Territories", bearing=270, detail_zoom=4.2,
         orbit_view=dict(point=[-8370, -2610], zoom=2.8, bearing=300, tilt=55),
         scenery="reserve", hard_clip=True, civic_profile="country", light_reserve=True,
         cut_inners=True, require_supporter=True,
         clip_paths=("yuen-long", "tai-mo-shan", "hung-shui-kiu"),
         window_clamp={"min_x": -13766},
         avoid_cameras=("kam-tin",),
         afcd_ha=1520),
    # Eastern New Territories hiking belt. AFCD hectares as at 1 March 2024:
    # Ma On Shan 2,880, Sai Kung East 4,494, Sai Kung West 3,000, and
    # Sai Kung West (Wan Tsai Extension) 123. The extension is its own
    # country park on that list. AFCD writes 部分; the OSM relation still
    # says 部份, and country_labels() corrects it. The mesh is the OSM
    # boundary=national_park relation, with inner rings subtracted.
    # light_reserve adds no water, fire breaks, forest, or stock parks.
    # The stored outline is the full relation. window_clamp only shrinks
    # the lazy-load box. Wan Tsai is baked first so a shared boundary
    # path is kept once. Ma On Shan stays east of Sha Tin and the Ma On
    # Shan shore cameras, and south of Sai Sha; the ridge stays inside.
    # Sai Kung West stays north of Sai Kung town and east of Sai Sha.
    # The existing Sai Kung, Hebe Haven, Tseung Kwan O, and Sai Sha
    # packets are not rewritten.
    dict(id="sai-kung-west-wan-tsai", bboxes=("114.3305,22.4605,114.3473,22.4809",), min_area=40, min_roofs=0,
         named=True, relation_place=7930807, outline_relation=7930807,
         group="New Territories", bearing=210, detail_zoom=5.0,
         orbit_view=dict(point=[14000, -3800], zoom=2.7, bearing=90, tilt=41),
         scenery="reserve", hard_clip=True, civic_profile="country", light_reserve=True,
         cut_inners=True, require_supporter=True,
         clip_paths=("sai-kung", "sai-sha"),
         avoid_cameras=("sai-kung", "sai-sha", "go-park-sai-sha", "nai-chung", "cheung-muk-tau",
                        "tseung-kwan-o", "hebe-haven"),
         afcd_ha=123),
    dict(id="ma-on-shan", bboxes=("114.1977,22.3338,114.2822,22.4301",), min_area=40, min_roofs=0,
         named=True, relation_place=7929853, outline_relation=7929853,
         group="New Territories", bearing=30, detail_zoom=4.2,
         # External 3D composition only; keep the chart point and survey limits.
         # AFCD MOS/VW/101 is 昂平, not the Lantau spot 昂坪. Frame it with Pyramid Hill and the saddle.
         orbit_view=dict(point=[4900, 4500], zoom=2.35, bearing=351, tilt=64),
         scenery="reserve", hard_clip=True, civic_profile="country", light_reserve=True,
         cut_inners=True, require_supporter=True,
         clip_paths=("lion-rock", "sai-sha", "sai-kung", "hebe-haven", "tseung-kwan-o"),
         window_clamp={"min_x": 3932, "min_z": 2061, "max_z": 4773},
         avoid_cameras=("sha-tin", "sha-tin-park", "sha-tin-racecourse", "ma-on-shan-town",
                        "ma-on-shan-park", "ma-on-shan-promenade", "ma-on-shan-sports",
                        "wu-kai-sha", "heng-on", "tai-shui-hang", "university-station",
                        "ma-liu-shui", "lingnan-stadium", "sai-sha", "nai-chung",
                        "cheung-muk-tau", "go-park-sai-sha", "sai-kung", "hebe-haven",
                        "hkust", "tseung-kwan-o"),
         afcd_ha=2880),
    dict(id="sai-kung-east", bboxes=("114.3172,22.3353,114.4057,22.4591",), min_area=40, min_roofs=0,
         named=True, relation_place=7935659, outline_relation=7935659,
         group="New Territories", bearing=150, detail_zoom=4.2,
         scenery="reserve", hard_clip=True, civic_profile="country", light_reserve=True,
         cut_inners=True, require_supporter=True,
         clip_paths=("sai-kung", "tseung-kwan-o", "hebe-haven"),
         # The full relation box overlaps Sai Kung West's finder point, which
         # sits on roofs beside the shared boundary. The lazy window starts
         # east of that point. The stored outline is still the full relation.
         window_clamp={"min_x": 11946},
         avoid_cameras=("sai-kung", "tseung-kwan-o", "hebe-haven", "hkust", "sai-sha",
                        "go-park-sai-sha", "ma-on-shan-town"),
         afcd_ha=4494),
    dict(id="sai-kung-west", bboxes=("114.2750,22.3840,114.3417,22.4807",), min_area=40, min_roofs=0,
         named=True, relation_place=8365245, outline_relation=8365245,
         group="New Territories", bearing=60, detail_zoom=4.2,
         scenery="reserve", hard_clip=True, civic_profile="country", light_reserve=True,
         cut_inners=True, require_supporter=True,
         clip_paths=("sai-kung", "sai-sha", "hebe-haven"),
         window_clamp={"min_x": 7477, "max_z": 4773},
         avoid_cameras=("sai-kung", "sai-sha", "go-park-sai-sha", "nai-chung", "cheung-muk-tau",
                        "hebe-haven", "tseung-kwan-o", "ma-on-shan-town"),
         afcd_ha=3000),
    # Remaining non-Lantau country parks. AFCD hectares as at 1 March 2024:
    # Clear Water Bay 615, Kiu Tsui 100, Plover Cove (Extension) 630,
    # Plover Cove 4,600, Robin's Nest 530. The extension is its own country
    # park on that list. AFCD writes 部分; the OSM relation still says 部份,
    # and country_labels() corrects it. The mesh is the OSM
    # boundary=national_park relation, with inner rings subtracted.
    # These relations already follow the land outline: the bays (清水灣,
    # 船灣海) are separate OSM polygons and are not filled. light_reserve
    # adds no water, fire breaks, forest, or stock parks. The stored
    # outline is the full relation. window_clamp only shrinks the lazy-load
    # box. The extension is baked first so a shared boundary path is kept
    # once. Plover Cove stays east of Tai Mei Tuk. The extension stays west
    # of Tung Ping Chau. Robin's Nest stays west of Sha Tau Kok. Existing
    # Sai Kung, Tseung Kwan O, Hebe Haven, Sai Sha, Tai Po, and Tung Ping
    # Chau packets are not rewritten.
    dict(id="clear-water-bay", bboxes=("114.2740,22.2615,114.3165,22.3145",), min_area=40, min_roofs=0,
         named=True, relation_place=9527962, outline_relation=9527962,
         group="New Territories", bearing=15, detail_zoom=4.4,
         # External 3D only: frame High Junk Peak and Tai Leng Tung together.
         orbit_view=dict(point=[9200, 15750], zoom=3.3, bearing=15, tilt=73),
         scenery="reserve", hard_clip=True, civic_profile="country", light_reserve=True,
         cut_inners=True, require_supporter=True,
         clip_paths=("tseung-kwan-o",),
         avoid_cameras=("tseung-kwan-o", "hkust", "sai-kung"),
         afcd_ha=615),
    dict(id="kiu-tsui", bboxes=("114.2835,22.3525,114.2990,22.3815",), min_area=40, min_roofs=0,
         named=True, relation_place=7748837, outline_relation=7748837,
         group="New Territories", bearing=165, detail_zoom=5.2,
         scenery="reserve", hard_clip=True, civic_profile="country", light_reserve=True,
         cut_inners=True, require_supporter=True,
         clip_paths=("sai-kung", "hebe-haven"),
         avoid_cameras=("sai-kung", "hebe-haven", "tseung-kwan-o"),
         afcd_ha=100),
    dict(id="plover-cove-extension", bboxes=("114.2840,22.4945,114.4430,22.5545",), min_area=40, min_roofs=0,
         named=True, relation_place=7935215, outline_relation=7935215,
         group="New Territories", bearing=105, detail_zoom=4.2,
         scenery="reserve", hard_clip=True, civic_profile="country", light_reserve=True,
         cut_inners=True, require_supporter=True,
         clip_paths=("tung-ping-chau", "sai-kung-east", "sai-kung-west"),
         window_clamp={"max_x": 22345},
         avoid_cameras=("tung-ping-chau", "sai-kung", "sai-sha", "hebe-haven"),
         afcd_ha=630),
    dict(id="plover-cove", bboxes=("114.2180,22.4485,114.3380,22.5515",), min_area=40, min_roofs=0,
         named=True, relation_place=7929974, outline_relation=7929974,
         group="New Territories", bearing=225, detail_zoom=4.2,
         scenery="reserve", hard_clip=True, civic_profile="country", light_reserve=True,
         cut_inners=True, require_supporter=True,
         clip_paths=("sai-kung-west", "sai-kung-east", "sai-sha"),
         window_clamp={"min_x": 4024},
         avoid_cameras=("tai-mei-tuk", "sha-tau-kok", "tai-po", "sai-kung", "sai-sha", "hebe-haven"),
         afcd_ha=4600),
    dict(id="robins-nest", bboxes=("114.1835,22.5295,114.2170,22.5580",), min_area=40, min_roofs=0,
         named=True, relation_place=17303732, outline_relation=17303732,
         group="New Territories", bearing=315, detail_zoom=4.6,
         scenery="reserve", hard_clip=True, civic_profile="country", light_reserve=True,
         cut_inners=True, require_supporter=True,
         window_clamp={"max_x": 326},
         avoid_cameras=("sha-tau-kok", "tai-po"),
         afcd_ha=530),
    # Lantau country parks. AFCD hectares as at 1 March 2024: Lantau South
    # 5,646, Lantau North 2,200, Lantau North (Ext.) 2,360. The extension is
    # its own country park on that list. AFCD writes 部分; the OSM relation
    # still says 部份, and country_labels() corrects it. The list's
    # parenthetical matches Plover Cove (Extension), so the finder name is
    # Lantau North Country Park (Extension). The mesh is the OSM
    # boundary=national_park relation, with inner rings subtracted. These
    # relations already follow the Lantau land outline: the bays and the
    # airport approach are not part of the fill. light_reserve adds no
    # water, fire breaks, forest, or stock parks. The stored outline is
    # the full relation. window_clamp only shrinks the lazy-load box so
    # Tung Chung, Yat Tung, Discovery Bay, Mui Wo, Ngong Ping, Tai O,
    # Disneyland, Peng Chau, and Cheung Chau do not load the packets.
    # The extension is baked first so a shared boundary path is kept once.
    # Existing yat-tung, discovery-bay, mui-wo, and ngong-ping packets are
    # not rewritten.
    dict(id="lantau-north-extension", bboxes=("113.887,22.257,114.035,22.328",), min_area=40, min_roofs=0,
         named=True, relation_place=12587294, outline_relation=12587294,
         group="Outlying islands", bearing=60, detail_zoom=4.2,
         scenery="reserve", hard_clip=True, civic_profile="country", light_reserve=True,
         cut_inners=True, require_supporter=True,
         clip_paths=("discovery-bay", "mui-wo", "yat-tung", "ngong-ping"),
         window_clamp={"min_x": -23175, "max_x": -21074, "max_z": 17805},
         avoid_cameras=LANTAU_CAMERAS,
         afcd_ha=2360),
    dict(id="lantau-north", bboxes=("113.849,22.229,113.992,22.283",), min_area=40, min_roofs=0,
         named=True, relation_place=12585175, outline_relation=12585175,
         group="Outlying islands", bearing=255, detail_zoom=4.2,
         scenery="reserve", hard_clip=True, civic_profile="country", light_reserve=True,
         cut_inners=True, require_supporter=True,
         clip_paths=("ngong-ping", "yat-tung", "mui-wo"),
         window_clamp={"min_x": -23175, "max_x": -22127},
         avoid_cameras=LANTAU_CAMERAS,
         afcd_ha=2200),
    dict(id="lantau-south", bboxes=("113.838,22.194,114.022,22.263",), min_area=40, min_roofs=0,
         named=True, relation_place=12822245, outline_relation=12822245,
         group="Outlying islands", bearing=345, detail_zoom=4.2,
         scenery="reserve", hard_clip=True, civic_profile="country", light_reserve=True,
         cut_inners=True, require_supporter=True,
         clip_paths=("ngong-ping", "mui-wo"),
         window_clamp={"min_x": -31095, "min_z": 20640, "max_x": -19161},
         avoid_cameras=LANTAU_CAMERAS,
         afcd_ha=5646),
    # Inland slope above the harbour. The terrain already climbs from about
    # 3 m at the Central piers to above 200 m on Robinson Road and Conduit
    # Road. Wan Chai stays near 40–60 m until Bowen Road, and Tsim Sha Tsui
    # has no sustained rise, so this is the light contrast. Not a new town:
    # a 120 m strip of OSM paths and open space. A Lands roof is kept only
    # when it sits on a named OSM building and is not already drawn.
    # window_clamp only shrinks the lazy-load box, off the waterfront
    # close-ups, Wan Chai, and Tsim Sha Tsui. The stored paths stay on the strip.
    dict(id="mid-levels", bboxes=("114.1485,22.2745,114.1575,22.2828",), min_area=40, min_roofs=0,
         named=True, slope_corridor=True,
         centerline=((-5060, 16974), (-5254, 17258), (-5447, 17543)),
         half_width=120,
         group="Hong Kong Island", bearing=185, detail_zoom=5.2,
         clip_paths=("peak", "island", "cbd", "lung-fu-shan", "pok-fu-lam"),
         window_clamp={"min_z": 17150, "max_z": 17610, "max_x": -5030},
         avoid_cameras=("wan-chai", "tst", "avenue-of-stars", "tst-clock-tower",
                        "cultural-centre", "museum-of-art", "salisbury-garden",
                        "tst-east-garden", "sheung-wan-promenade", "sai-ying-pun-harbourfront",
                        "western-wholesale-promenade", "central-promenade-section",
                        "observation-wheel", "kennedy-town", "happy-valley",
                        "causeway-bay", "victoria-park", "north-point", "north-point-ferry",
                        "quarry-bay")),
)
BLURBS = {
    "the-peak": (
        "The curved roof of the Peak Tower marks the upper tram terminus. Peak Galleria and the Lions Viewpoint stand nearby.",
        " Surveyed roofs and mapped paths cover the hillside around the terminus.",
        "總站四周的山坡有測量所得的屋頂和地圖上的小徑。",
        "总站四周的山坡有测绘屋顶和地图上的小路。",
    ),
    "ocean-park": (
        "Trace the cable cars from the Grand Aquarium at the Waterfront to the Ocean Theatre at the Summit.",
        " Surveyed roofs and mapped paths fill the hillside between the two stations.",
        "兩個纜車站之間的山坡有測量所得的屋頂和地圖上的小徑。",
        "两座缆车站之间的山坡有测绘屋顶和地图上的小路。",
    ),
    "ngong-ping": (
        "The seated Tian Tan Buddha looks across the stairway and piazza towards Po Lin Monastery.",
        " Surveyed village roofs and mapped paths surround the piazza.",
        "廣場四周有測量所得的村落屋頂和地圖上的小徑。",
        "广场四周有测绘所得的村落屋顶和地图上的小路。",
    ),
}
LO_WU_NOTE = (
    "The Shenzhen River curves past Lo Wu, north of Sheung Shui.",
    " Surveyed roofs stand beside Lo Wu Station, on the Hong Kong side of the river.",
    "測量所得的屋頂位於羅湖站旁，在深圳河的香港一側。",
    "测绘屋顶位于罗湖站旁，在深圳河的香港一侧。",
)
# Appended only when the Shenzhen outlines are baked. No checkpoint or crossing is named.
SHENZHEN_NOTE = (
    "The Shenzhen River curves past Lo Wu, north of Sheung Shui. Surveyed roofs stand beside Lo Wu Station, on the Hong Kong side of the river.",
    " North of the mapped boundary, OpenStreetMap building outlines fill a short stretch of this illustrative frame. They are not an official Shenzhen or border product.",
    "已繪邊界以北，OpenStreetMap 的建築物輪廓填上這個示意範圍的一小段，並非官方的深圳或邊界產品。",
    "已绘边界以北，OpenStreetMap 的建筑轮廓填上这个示意范围的一小段，并非官方的深圳或边界产品。",
)
OSM_FRAME = ("OpenStreetMap building outlines (ODbL) in the existing illustrative frame, north of Lo Wu. "
             "Not an official Shenzhen or border product. Where a building has no height or building:levels tag, "
             "the roof uses a low illustrative extrusion.")
# Same disclaimer as the Lo Wu frame. This window is north of the mapped boundary, not a Lo Wu extension.
FUTIAN_FRAME = ("OpenStreetMap building outlines (ODbL) in the existing illustrative frame, north of the mapped boundary. "
                "Not an official Shenzhen or border product. Where a building has no height or building:levels tag, "
                "the roof uses a low illustrative extrusion.")
FRAMES = {"futian": FUTIAN_FRAME}
# ODbL extract used only when Overpass does not answer. Not a Shenzhen government product.
GUANGDONG_PBF = "https://download.geofabrik.de/asia/china/guangdong/guangdong-261204.osm.pbf"
# Pinned Geofabrik Hong Kong extract (2026-12-03). Yat Tung, Sai Sha, and the two
# Lantau town windows read this file rather than live Overpass.
HK_PBF = "https://download.geofabrik.de/asia/china/hong-kong/hong-kong-261203.osm.pbf"
YAT_TUNG_WAY = 26321564
# Discovery Bay Golf Club (way 39805814) is about 989,000 m² in that extract.
GROUNDS_CAP = 1_200_000
BEACH_CAP = 80_000
PLACE_RANKS = {"town", "village", "suburb", "quarter", "neighbourhood"}
PATH_WAYS = {"footway", "path", "pedestrian", "steps"}
SKIPPED_HARBOUR = ("Victoria Harbour tower footprints and the airport are already comparatively dense. "
                   "This building pass does not add footprints or airport stands. Colours, fins and window bands on the "
                   "existing surveyed towers and podiums are illustrative.")


def parse_box(text):
    west, south, east, north = (float(part) for part in text.split(","))
    return west, south, east, north


def local_box(text):
    west, south, east, north = parse_box(text)
    points = [metres((west, south)), metres((east, south)), metres((west, north)), metres((east, north))]
    xs, zs = [point[0] for point in points], [point[1] for point in points]
    return box(min(xs), min(zs), max(xs), max(zs))


def unmetres(x, z):
    lon, lat = 114.2, 22.35
    for _ in range(14):
        east, north = grid(lon, lat)
        lon += (x - (east - EAST)) / 95000
        lat -= (z - (NORTH - north)) / 110000
    return [round(lon, 7), round(lat, 7)]


def has_cjk(text):
    return any("\u3400" <= char <= "\u9fff" for char in text)


def chinese_name(tags):
    for key in ("name:zh-Hant-HK", "name:zh-Hant", "name:zh", "name"):
        value = (tags.get(key) or "").strip()
        if value and has_cjk(value):
            return value
    return ""


def simplified_name(tags, traditional):
    hans = (tags.get("name:zh-Hans") or "").strip()
    if hans and has_cjk(hans):
        return hans
    return CHINESE.convert(traditional)


def load_messages():
    text = (DIST / "zh.js").read_text(encoding="utf-8")
    rows = []
    for line in text.splitlines():
        stripped = line.strip().rstrip(",")
        if not stripped.startswith("["):
            continue
        try:
            row = json.loads(stripped)
        except json.JSONDecodeError:
            continue
        if len(row) == 3 and isinstance(row[0], str):
            rows.append(row)
    return rows


def glossary(rows, english):
    for source, hk, cn in rows:
        if source == english:
            return hk, cn
    raise KeyError(english)


def message_keys(rows):
    return {source.casefold() for source, _, _ in rows}


def append_messages(rows):
    path = DIST / "zh.js"
    text = path.read_text(encoding="utf-8")
    existing = message_keys(load_messages())
    lines = []
    for english, hk, cn in rows:
        if english.casefold() in existing:
            continue
        if any(token in english for token in ("{", "}", "[s]")):
            raise ValueError("placeholder in new copy: " + english)
        lines.append("  " + json.dumps([english, hk, cn], ensure_ascii=False) + ",\n")
        existing.add(english.casefold())
    if not lines:
        return
    marker = "\n];\nif(typeof module"
    if marker not in text:
        raise ValueError("zh.js closer missing")
    path.write_text(text.replace(marker, "\n" + "".join(lines) + "];\nif(typeof module", 1), encoding="utf-8")


def replace_message(old, new_triple):
    path = DIST / "zh.js"
    text = path.read_text(encoding="utf-8")
    new_en = json.dumps(new_triple[0], ensure_ascii=False)
    if new_en in text:
        return
    needle = json.dumps(old, ensure_ascii=False)
    lines = text.splitlines(keepends=True)
    for index, line in enumerate(lines):
        if needle not in line:
            continue
        indent = line[:len(line) - len(line.lstrip())]
        lines[index] = indent + json.dumps(list(new_triple), ensure_ascii=False) + ",\n"
        path.write_text("".join(lines), encoding="utf-8")
        return
    raise ValueError("missing message " + old)


def extend_text(path, old, addition):
    text = path.read_text(encoding="utf-8")
    if old + addition in text:
        return
    if old not in text:
        raise ValueError(f"{path.name} is missing the expected sentence")
    path.write_text(text.replace(old, old + addition, 1), encoding="utf-8")


def published_points():
    text = (DIST / "north-data.js").read_text(encoding="utf-8")
    data = json.JSONDecoder().raw_decode(text.split("const HarbourNorth=", 1)[1])[0]
    found = {}
    for places in data["regions"].values():
        for place in places:
            found[place["name"]] = place["point"]
    for place in data["places"]:
        found[place["name"]] = place["point"]
    return found


def sight_points():
    text = (DIST / "sights-data.js").read_text(encoding="utf-8")
    data = json.JSONDecoder().raw_decode(text.split("const HarbourSightData=", 1)[1])[0]
    return {site: {stop["id"]: stop["point"] for stop in packet["stops"]} for site, packet in data.items()}


def land_sign(terrain, cells):
    cols, step, x0, z0 = terrain["cols"], terrain["step"], terrain["x0"], terrain["z0"]

    def signed(x, z):
        column = (x * .022 - x0) / step
        row = (z * .022 - z0) / step
        i, j = math.floor(column), math.floor(row)
        if i < 0 or j < 0 or i >= cols - 1 or j >= terrain["rows"] - 1:
            # Outside the Hong Kong raster. Callers decide whether that is water.
            return None
        return cells[4 * (j * cols + i) + 2] - 128

    return signed


def park_marker_metres(terrain, cells, point):
    """Interpolate the unscaled elevation on the same triangle as the 3D marker."""
    col = (point[0] * .022 - terrain["x0"]) / terrain["step"]
    row = (point[1] * .022 - terrain["z0"]) / terrain["step"]
    i, j = math.floor(col), math.floor(row)
    if not (0 <= i < terrain["cols"] - 1 and 0 <= j < terrain["rows"] - 1):
        raise ValueError(f"Park marker outside the elevation grid: {point}")
    u, v = col - i, row - j

    def height(x, z):
        offset = 4 * (z * terrain["cols"] + x)
        return int.from_bytes(cells[offset:offset + 2], "little")

    b, c = height(i + 1, j), height(i, j + 1)
    if u + v <= 1:
        metres = (1 - u - v) * height(i, j) + u * b + v * c
    else:
        metres = (u + v - 1) * height(i + 1, j + 1) + (1 - u) * c + (1 - v) * b
    return round(metres / 10) * 10


def encoded_shapes(encoded, targets):
    shapes = []
    for vertices, lengths, _height, _raw in iter_blocks(encoded or ""):
        poly = as_polygon(vertices, lengths)
        if poly is None or poly.is_empty or not targets.intersects(poly):
            continue
        shapes.append(poly)
    return shapes


def tile_hits(tile, targets):
    bounds = tile.get("bounds")
    if not bounds:
        return True
    return targets.intersects(box(*bounds[:4]))


def existing_shapes(terrain, targets):
    shapes = []
    for name in ("shaTin", "northernBuildings", "taiPo", "taiMeiTuk", "pakShekKok", "maOnShan"):
        for tile in terrain.get(name) or []:
            if not tile_hits(tile, targets):
                continue
            for layer in ("skyline", "detail"):
                shapes.extend(encoded_shapes(tile.get(layer), targets))
    shapes.extend(encoded_shapes(terrain.get("buildings"), targets))
    for tile in terrain.get("neighbourhoods") or []:
        centre = Point(tile.get("x", 0), tile.get("z", 0))
        if targets.distance(centre) > 1800:
            continue
        shapes.extend(encoded_shapes(tile.get("buildings"), targets))
    for path in sorted(DIST.glob("*-buildings.json")):
        packet = json.loads(path.read_text(encoding="utf-8"))
        for tile in packet.get("tiles") or []:
            if not tile_hits(tile, targets):
                continue
            for layer in ("skyline", "detail"):
                shapes.extend(encoded_shapes(tile.get(layer), targets))
    for path in sorted((DIST / "station-areas").glob("station-*.json")):
        packet = json.loads(path.read_text(encoding="utf-8"))
        for tile in packet.get("tiles") or []:
            if not tile_hits(tile, targets):
                continue
            for layer in ("skyline", "detail"):
                shapes.extend(encoded_shapes(tile.get(layer), targets))
    sight = json.JSONDecoder().raw_decode((DIST / "sights-data.js").read_text(encoding="utf-8").split("const HarbourSightData=", 1)[1])[0]
    for site in ("the-peak", "ocean-park", "ngong-ping"):
        for tile in sight[site]["tiles"]:
            for layer in ("skyline", "detail"):
                shapes.extend(encoded_shapes(tile.get(layer), targets))
    return shapes


def hits_probe(bounds):
    left, top, right, bottom = bounds
    found = []
    for name, x, z, margin in PROBES:
        if x + margin >= left and x - margin <= right and z + margin >= top and z - margin <= bottom:
            found.append(name)
    return found


def hits_cameras(bounds, names):
    """True when a published lazy window meets one of the named place cameras."""
    left, top, right, bottom = bounds
    probes = {name: (x, z, margin) for name, x, z, margin in CAMERA_PROBES}
    found = []
    for name in names:
        x, z, margin = probes[name]
        if x + margin >= left and x - margin <= right and z + margin >= top and z - margin <= bottom:
            found.append(name)
    return found


def clamp_window(bounds, clamp):
    """Push a published load box off urban cameras. The stored outline is unchanged."""
    minx, miny, maxx, maxy = bounds
    if "min_x" in clamp:
        minx = max(minx, clamp["min_x"])
    if "min_z" in clamp:
        miny = max(miny, clamp["min_z"])
    if "max_x" in clamp:
        maxx = min(maxx, clamp["max_x"])
    if "max_z" in clamp:
        maxy = min(maxy, clamp["max_z"])
    if minx >= maxx or miny >= maxy:
        raise RuntimeError("lazy window collapsed under window_clamp")
    return minx, miny, maxx, maxy


def fetch_area(cache, area):
    rows, seen = [], set()
    for index, bbox in enumerate(area["bboxes"]):
        name = f"{area['id']}-{index}"
        if area.get("named"):
            name += "-named"
        batch = fetch_buildings(cache, name, bbox, WHERE, named=bool(area.get("named")))
        for feature in batch:
            identity = feature["properties"]["OBJECTID"]
            if identity in seen:
                continue
            seen.add(identity)
            rows.append(feature)
    return rows


def choose(features, area, tree, signed, windows):
    def pick(limit):
        kept, shore_drops, overlap_drops = [], 0, 0
        for feature in features:
            poly = local_polygon(feature)
            if poly is None or poly.area < area["min_area"]:
                continue
            if any(window.covers(poly.centroid) for window in windows):
                overlap_drops += 1
                continue
            sample = signed(poly.centroid.x, poly.centroid.y)
            # None means the centroid is outside the Hong Kong terrain raster.
            # Xiaomeisha sits just north of that raster, so the miss is not water.
            if sample is None:
                if not area.get("keep_outside_raster"):
                    shore_drops += 1
                    continue
            elif sample < limit:
                shore_drops += 1
                continue
            if overlaps(tree, None, poly):
                overlap_drops += 1
                continue
            kept.append((feature, poly))
        return kept, shore_drops, overlap_drops

    kept, shore_drops, overlap_drops = pick(-4)
    if len(kept) < 8:
        kept, shore_drops, overlap_drops = pick(-20)
    return kept, shore_drops, overlap_drops


def osm_for(cache, area):
    boxes = [parse_box(text) for text in area["bboxes"]]
    west, south = min(box_[0] for box_ in boxes), min(box_[1] for box_ in boxes)
    east, north = max(box_[2] for box_ in boxes), max(box_[3] for box_ in boxes)
    if area.get("hk_extract"):
        # Parks, footways, sitting-out areas, and school or hospital grounds from the Hong Kong extract.
        elements = read_guangdong_elements(
            hong_kong_pbf(cache), (west, south, east, north), "scenery",
            include_sports=bool(area.get("sports_centres")), include_grounds=area.get("include_grounds", True),
            include_beaches=bool(area.get("beaches")))
        if area.get("label_relations"):
            elements.extend(relation_label_nodes(hong_kong_pbf(cache), area["label_relations"]))
        return elements
    # Place nodes can sit just outside the roof window. Scenery is clipped back to the roofs.
    west, south, east, north = west - 0.012, south - 0.012, east + 0.012, north + 0.012
    extra = ""
    # Stock windows omit natural=beach. A window turns beaches on explicitly.
    if area.get("beaches") or area.get("shore_kinds"):
        extra += f"""
  way["natural"="beach"]({south},{west},{north},{east});
  relation["natural"="beach"]({south},{west},{north},{east});"""
    label_names = tuple(spec[0] for spec in area.get("label_specs") or ())
    if label_names:
        # Exact English names only. Longer admin names such as 盐田街道 stay out.
        pattern = "|".join(re.escape(name) for name in label_names)
        extra += f"""
  nwr["name:en"~"^({pattern})$"]({south},{west},{north},{east});"""
    query = f"""
[out:json][timeout:120];
(
  way["leisure"~"^(park|pitch|playground|garden|track)$"]({south},{west},{north},{east});
  relation["leisure"~"^(park|garden)$"]({south},{west},{north},{east});
  way["landuse"="recreation_ground"]({south},{west},{north},{east});
  way["man_made"="pier"]({south},{west},{north},{east});
  relation["man_made"="pier"]({south},{west},{north},{east});
  way["highway"~"^(footway|path|pedestrian|steps)$"]({south},{west},{north},{east});
  node["place"~"^(town|village|suburb|quarter|neighbourhood)$"]({south},{west},{north},{east});
  way["railway"="light_rail"]({south},{west},{north},{east});
  way["name:en"~"Castle Peak Road"]({south},{west},{north},{east});{extra}
);
out geom;
"""
    return overpass_elements(
        query, cache / f"osm-{area['id']}.json",
        lambda: guangdong_elements(
            cache, (west, south, east, north), "scenery",
            include_beaches=bool(area.get("beaches") or area.get("shore_kinds")),
            label_names=label_names))


def explode(geom):
    if geom is None or geom.is_empty:
        return
    if geom.geom_type == "GeometryCollection":
        for part in geom.geoms:
            yield from explode(part)
    elif geom.geom_type.startswith("Multi"):
        for part in geom.geoms:
            yield from explode(part)
    else:
        yield geom


def scenery_kind(tags, shore_kinds, beaches=False):
    """Kind for one OSM element. Beaches stay off unless a window asks for them."""
    if tags.get("man_made") == "pier" or (shore_kinds and tags.get("amenity") == "ferry_terminal"):
        return "pier"
    if (shore_kinds or beaches) and tags.get("natural") == "beach":
        return "beach"
    if shore_kinds and tags.get("leisure") == "golf_course":
        return "grounds"
    if tags.get("leisure") in ("pitch", "playground", "track"):
        if tags.get("leisure") == "track":
            return "running-track"
        return SPORTS.get((tags.get("sport") or "").split(";")[0], "pitch")
    if tags.get("leisure") == "sports_centre":
        # Mapped sports halls use the same park fill as other grounds.
        return "park"
    if tags.get("leisure") in ("park", "garden") or tags.get("landuse") == "recreation_ground":
        return "park"
    if tags.get("amenity") in ("school", "kindergarten", "college", "hospital") or tags.get("healthcare") == "hospital":
        # School and hospital grounds use the same park fill as other mapped grounds.
        return "park"
    if tags.get("highway") in PATH_WAYS:
        return "path"
    return None


def clip_parts(part, kind, clip, trim):
    if kind == "path" and part.geom_type == "Polygon":
        part = LineString(part.exterior.coords)
    if kind == "path" and part.geom_type != "LineString":
        return
    if kind != "path" and part.geom_type != "Polygon":
        if kind == "pier" and part.geom_type == "LineString" and part.length > 0.00002:
            local = LineString([metres(point) for point in part.coords]).buffer(3.2, cap_style=2)
            if local.geom_type == "Polygon" and not local.is_empty:
                part = Polygon([unmetres(x, z) for x, z in local.exterior.coords])
            else:
                return
        else:
            return
    # Pier slabs are mapped in the water, just outside an admin shoreline.
    # Keep the whole slab when it meets the window. About 45 m at this latitude.
    if kind == "pier" and trim:
        if part.distance(clip) <= 45 / 102000:
            yield part
        return
    pieces = list(explode(part.intersection(clip))) if trim else [part]
    for piece in pieces:
        if piece is None or piece.is_empty:
            continue
        if kind == "path" and piece.geom_type != "LineString":
            continue
        if kind != "path" and piece.geom_type != "Polygon":
            continue
        yield piece


def map_features(elements, clip, shore_kinds=False, trim=False, beaches=False, drop_floating_piers=False):
    parks, pitches, piers, paths = [], [], [], []
    places, roads, light_rail = [], [], False
    floating_piers_dropped = 0
    for element in elements:
        tags = element.get("tags") or {}
        if drop_floating_piers and tags.get("man_made") == "pier" and tags.get("floating") == "yes":
            # Dameisha marina berths are floating=yes. They are not fixed piers.
            floating_piers_dropped += 1
            continue
        if element["type"] == "node" and (tags.get("place") or element.get("labelSource")):
            english = (tags.get("name:en") or "").strip()
            traditional = chinese_name(tags)
            if english and traditional and "{" not in english and clip.buffer(0.012).covers(Point(element["lon"], element["lat"])):
                places.append((english, traditional, simplified_name(tags, traditional), element["lon"], element["lat"]))
            continue
        geom = element_geometry(element)
        if geom is None or not clip.intersects(geom):
            continue
        if tags.get("railway") == "light_rail":
            light_rail = True
        if "Castle Peak Road" in (tags.get("name:en") or "") and chinese_name(tags):
            roads.append((tags["name:en"].strip(), chinese_name(tags), simplified_name(tags, chinese_name(tags))))
        if tags.get("tunnel") == "yes" or tags.get("indoor") == "yes" or tags.get("access") in ("no", "private"):
            continue
        kind = scenery_kind(tags, shore_kinds, beaches)
        if kind is None:
            continue
        for part in explode(geom):
            for piece in clip_parts(part, kind, clip, trim):
                if kind == "path":
                    paths.append((kind, piece))
                elif kind == "pier":
                    piers.append((kind, piece))
                elif kind in ("pitch", "hardcourt", "tennis", "running-track"):
                    pitches.append((kind, piece))
                else:
                    parks.append((kind, piece))
    return dict(parks=parks, pitches=pitches, piers=piers, paths=paths, places=places, roads=roads,
                light_rail=light_rail, floating_piers_dropped=floating_piers_dropped)


def spaces_from(mapped, park_min=200, grounds_max=250_000, beach_max=BEACH_CAP):
    prepared = []
    for kind, geom in mapped["parks"] + mapped["pitches"] + mapped["piers"]:
        feature = {"type": "Feature", "properties": {}, "geometry": {"type": "Polygon", "coordinates": [list(geom.exterior.coords), *[list(ring.coords) for ring in geom.interiors]]}}
        poly = local_polygon(feature)
        if poly is None:
            continue
        if kind == "park" and not park_min <= poly.area <= 250000:
            continue
        if kind == "grounds" and not park_min <= poly.area <= grounds_max:
            continue
        if kind == "beach" and not 200 <= poly.area <= beach_max:
            continue
        if kind not in ("park", "pier", "grounds", "beach") and not 120 <= poly.area <= 80000:
            continue
        if kind == "pier" and poly.area < 12:
            continue
        prepared.append({"type": "Feature", "properties": {"kind": kind}, "geometry": feature["geometry"]})
    path_rows = []
    for _kind, geom in mapped["paths"]:
        local = LineString([metres(point) for point in geom.coords])
        if local.length < 18:
            continue
        path_rows.append((local.length, geom.simplify(0.000012)))
    path_rows.sort(key=lambda item: item[0], reverse=True)
    for _length, geom in path_rows[:320]:
        prepared.append({"type": "Feature", "properties": {"kind": "path"},
                         "geometry": {"type": "LineString", "coordinates": [list(point) for point in geom.coords]}})
    order = {"grounds": 0, "beach": 1, "park": 2, "pitch": 3, "hardcourt": 4, "tennis": 5, "running-track": 6, "pier": 7, "path": 8}
    prepared.sort(key=lambda feature: order[feature["properties"]["kind"]])
    spaces = public_spaces(prepared)
    return spaces, prepared


def count_spaces(spaces):
    return {
        "paths": sum(1 for kind, _ in spaces["paths"] if kind == "path"),
        "piers": sum(1 for kind, _rings in spaces["areas"] if kind == "pier"),
        "parks": sum(1 for kind, _rings in spaces["areas"] if kind == "park"),
        "grounds": sum(1 for kind, _rings in spaces["areas"] if kind == "grounds"),
        "beaches": sum(1 for kind, _rings in spaces["areas"] if kind == "beach"),
    }


def roof_centroids(kept):
    return [poly.centroid for _feature, poly in kept]


def closest(point, centroids):
    return min(math.hypot(point[0] - centre.x, point[1] - centre.y) for centre in centroids)


def median_point(centroids):
    xs, zs = sorted(centre.x for centre in centroids), sorted(centre.y for centre in centroids)
    return [round(xs[len(xs) // 2]), round(zs[len(zs) // 2])]


def with_extras(base, paths, piers):
    english, hk, cn = base
    if paths >= 8 and "mapped paths" not in english.lower():
        english, hk, cn = english + PATH_EN, hk + PATH_HK, cn + PATH_CN
    if piers >= 1 and "pier" not in english.lower():
        english, hk, cn = english + PIER_EN, hk + PIER_HK, cn + PIER_CN
    return english, hk, cn


def fill_sentence(english, hk, cn):
    return (f"Surveyed roofs fill {english}.", f"測量所得的屋頂覆蓋{hk}。", f"测绘屋顶覆盖{cn}。")


def find_named(mapped, english):
    found = [row for row in mapped["places"] if row[0].casefold() == english.casefold()]
    if not found:
        sample = sorted({row[0] for row in mapped["places"]})[:12]
        raise ValueError(f"OpenStreetMap has no place named {english}. Nearby names: {sample}")
    return found


def lo_wu_names(kept, messages):
    centre = Point(-9380, -10298)
    text = (DIST / "zh.js").read_text(encoding="utf-8")
    candidates = []
    for feature, poly in kept:
        props = feature["properties"]
        english, hk = (props.get("BuildingNameEN") or "").strip(), (props.get("BuildingNameTC") or "").strip()
        if not english or not hk or GENERIC.search(english):
            continue
        if poly.area < 180 or centre.distance(poly.representative_point()) > 500:
            continue
        if json.dumps(english, ensure_ascii=False) in text and json.dumps(hk, ensure_ascii=False) not in text:
            continue
        rank = 0 if CIVIC.search(english) and not SUFFIX.search(english) else 1
        pin = poly.representative_point()
        height = max(round(props["TopHeight"] - props["BaseHeight"]), 0)
        candidates.append((rank, centre.distance(pin), english, hk, [round(pin.x), round(pin.y)], height))
    picks, families = [], set()
    for _rank, _distance, english, hk, point, height in sorted(candidates):
        family = SUFFIX.sub("", english.casefold().removeprefix("mtr ")).strip()
        if family in families or any(item["hk"] == hk or Point(item["point"]).distance(Point(point)) < 55 for item in picks):
            continue
        families.add(family)
        picks.append(dict(en=english, hk=hk, cn=CHINESE.convert(hk), point=point, height=height))
        if len(picks) == 8:
            break
    return picks


def bounds_of(tiles, points):
    xs, zs = [], []
    for tile in tiles:
        left, top, right, bottom = tile["bounds"][:4]
        xs.extend((left, right))
        zs.extend((top, bottom))
    for x, z in points:
        xs.append(x)
        zs.append(z)
    if not xs:
        raise RuntimeError("A packet with no roofs still needs outline corners for its lazy window")
    return [min(xs), min(zs), max(xs), max(zs)]


def boundary_line():
    text = (DIST / "north-data.js").read_text(encoding="utf-8")
    data = json.JSONDecoder().raw_decode(text.split("const HarbourNorth=", 1)[1])[0]
    return LineString(data["boundary"])


def north_mask(bbox_text, line):
    """The part of a window that sits north of the mapped boundary (smaller z)."""
    window = local_box(bbox_text)
    parts = split(window, line)
    geoms = list(parts.geoms) if parts.geom_type == "GeometryCollection" else [parts]
    kept = []
    for part in geoms:
        if part.is_empty:
            continue
        point = part.representative_point()
        nearest = line.interpolate(line.project(point))
        if point.y < nearest.y - 5:
            kept.append(part)
    if not kept:
        raise RuntimeError("No ground north of the mapped boundary in " + bbox_text)
    return unary_union(kept)


def exclude_detached_bay_islands(mask, line, signed, terrain):
    """Remove Hong Kong islets in the bay east of Starling Inlet.

    The mapped boundary stops at the inlet. Ap Chau, Kat O, and any similar
    islet further east still fall inside a rectangular window and sit just
    north of that endpoint, so the boundary test keeps them. The terrain
    raster shows open water between those islets and the Shenzhen shore.
    Land that does not connect to the shore, or to the inlet end of the
    boundary, is taken back out of the mask.
    """
    east_x = max(point[0] for point in line.coords)
    minx, miny, maxx, maxy = mask.bounds
    if maxx <= east_x + 50:
        return mask
    step, x0, z0 = terrain["step"], terrain["x0"], terrain["z0"]
    cols, rows = terrain["cols"], terrain["rows"]

    def centre(i, j):
        return ((i + 0.5) * step + x0) / 0.022, ((j + 0.5) * step + z0) / 0.022

    def index(x, z):
        return int((x * 0.022 - x0) / step), int((z * 0.022 - z0) / step)

    i0, j_north = index(minx, miny)
    i1, j_south = index(maxx, maxy)
    i0, i1 = max(0, min(i0, i1) - 1), min(cols - 2, max(i0, i1) + 1)
    j0, j1 = max(0, min(j_north, j_south) - 1), min(rows - 2, max(j_north, j_south) + 1)
    land = {}
    for i in range(i0, i1 + 1):
        for j in range(j0, j1 + 1):
            x, z = centre(i, j)
            if x < minx - 80 or x > maxx + 80 or z < miny - 80 or z > maxy + 80:
                continue
            sample = signed(x, z)
            if sample is not None and sample >= -4:
                land[(i, j)] = (x, z)
    if not land:
        return mask
    # The Shenzhen shore touches the inlet and the north edge of the window.
    # A window that reaches neither, such as Meisha north of the raster edge,
    # has no shore to connect to. Leave that mask unchanged.
    seeds = [key for key, (x, z) in land.items() if x <= east_x + 200 or z <= miny + 150]
    if not seeds:
        return mask
    seen = set()
    stack = list(seeds)
    while stack:
        key = stack.pop()
        if key in seen or key not in land:
            continue
        seen.add(key)
        i, j = key
        for di in (-1, 0, 1):
            for dj in (-1, 0, 1):
                nxt = (i + di, j + dj)
                if nxt in land and nxt not in seen:
                    stack.append(nxt)
    detached = [land[key] for key in land if key not in seen]
    if not detached:
        return mask
    half = step / 0.022 / 2
    # One extra cell catches a roof that sits just beside its land sample.
    islands = unary_union([box(x - half, z - half, x + half, z + half) for x, z in detached]).buffer(step / 0.022)
    cut = mask.difference(islands)
    if not cut.is_valid:
        cut = cut.buffer(0)
    if cut.is_empty:
        raise RuntimeError("Bay-island mask removed the whole window")
    xs = [x for x, _z in detached]
    zs = [z for _x, z in detached]
    print("bay islands excluded", len(detached), "cells",
          [round(min(xs)), round(min(zs)), round(max(xs)), round(max(zs))], flush=True)
    return cut


def parse_height(tags):
    """Use a mapped height or level count. Otherwise a low illustrative extrusion."""
    for key in ("height", "building:height"):
        match = re.search(r"\d+(?:\.\d+)?", (tags.get(key) or "").replace(",", "."))
        if not match:
            continue
        value = float(match.group())
        if 2.5 <= value <= 400:
            return max(value, 6), True
    match = re.search(r"\d+(?:\.\d+)?", (tags.get("building:levels") or "").replace(",", "."))
    if match:
        levels = float(match.group())
        if 1 <= levels <= 120:
            return max(3.15 * levels, 6), True
    return 12, False


def to_local_feature(poly):
    def ring(coords):
        points = [unmetres(x, z) for x, z in coords]
        if points[0] != points[-1]:
            points.append(points[0])
        return points

    parts = [poly] if poly.geom_type == "Polygon" else [part for part in poly.geoms if part.geom_type == "Polygon"]
    coordinates = []
    for part in parts:
        if part.is_empty or part.area < 12:
            continue
        coordinates.append([ring(part.exterior.coords), *[ring(hole.coords) for hole in part.interiors]])
    if not coordinates:
        return None
    if len(coordinates) == 1:
        geometry = {"type": "Polygon", "coordinates": coordinates[0]}
    else:
        geometry = {"type": "MultiPolygon", "coordinates": coordinates}
    return geometry


def packet_source(area):
    if area.get("frame"):
        return FRAMES[area["frame"]]
    if area.get("osm_buildings"):
        return OSM_FRAME
    return LANDS


def download_pbf(cache, name, url):
    path = cache / name
    if path.exists() and path.stat().st_size > 1_000_000:
        return path
    from urllib.request import Request, urlopen
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_name(path.name + ".part")
    request = Request(url, headers={"User-Agent": "harbour-dispatch-bake"})
    with urlopen(request, timeout=180) as response, tmp.open("wb") as handle:
        while True:
            chunk = response.read(1 << 20)
            if not chunk:
                break
            handle.write(chunk)
    if tmp.stat().st_size < 1_000_000:
        tmp.unlink(missing_ok=True)
        raise RuntimeError(name + " download was incomplete")
    tmp.replace(path)
    return path


def guangdong_pbf(cache):
    """Download the pinned Guangdong Geofabrik extract once. ODbL, same as Overpass."""
    return download_pbf(cache, "guangdong-261204.osm.pbf", GUANGDONG_PBF)


def hong_kong_pbf(cache):
    """Pinned Geofabrik Hong Kong extract. Same file bake_north downloads."""
    return download_pbf(cache, "hong-kong-261203.osm.pbf", HK_PBF)


def tag_dict(tags):
    return {tag.k: tag.v for tag in tags}


def ring_geometry(ring):
    points = [{"lon": node.lon, "lat": node.lat} for node in ring]
    if points and points[0] != points[-1]:
        points.append(points[0])
    return points


def ring_hits(points, frame):
    if len(points) < 2:
        return False
    west, south, east, north = frame
    lons = [point["lon"] for point in points]
    lats = [point["lat"] for point in points]
    return not (max(lons) < west or min(lons) > east or max(lats) < south or min(lats) > north)


def overpass_elements(query, cache_file, fallback):
    try:
        return overpass(query, cache_file)["elements"]
    except RuntimeError as error:
        print(f"Overpass unavailable ({error}). Using the Geofabrik Guangdong extract.", flush=True)
        return fallback()


def read_guangdong_elements(path, box_, wanted, include_sports=False, include_grounds=False,
                            include_beaches=False, label_names=()):
    """OSM elements inside one WGS84 box from a Guangdong extract.

    wanted is "buildings" or "scenery". Outlines are clipped later by the same
    north-of-boundary mask as an Overpass bake. This is not an official Shenzhen product.
    """
    import osmium
    west, south, east, north = box_
    pad = 0.004 if wanted == "buildings" else 0.02
    frame = (west - pad, south - pad, east + pad, north + pad)
    elements = []
    labels = set(label_names)
    for obj in osmium.FileProcessor(str(path)).with_areas():
        if obj.is_node() and wanted == "scenery":
            tags = tag_dict(obj.tags)
            named = (tags.get("name:en") or "") in labels
            if not tags.get("place") and not named:
                continue
            location = obj.location
            if not location.valid():
                continue
            if not (frame[0] <= location.lon <= frame[2] and frame[1] <= location.lat <= frame[3]):
                continue
            elements.append({"type": "node", "id": int(obj.id), "lon": location.lon, "lat": location.lat, "tags": tags})
            continue
        if obj.is_way() and wanted == "scenery":
            tags = tag_dict(obj.tags)
            highway = tags.get("highway") or ""
            named = (tags.get("name:en") or "") in labels
            if highway not in ("footway", "path", "pedestrian", "steps") and tags.get("railway") != "light_rail" \
                    and "Castle Peak Road" not in (tags.get("name:en") or "") and not named:
                continue
            coords = [{"lon": node.lon, "lat": node.lat} for node in obj.nodes if node.location.valid()]
            if len(coords) >= 2 and ring_hits(coords, frame):
                elements.append({"type": "way", "id": int(obj.id), "tags": tags, "geometry": coords})
            continue
        if not obj.is_area():
            continue
        tags = tag_dict(obj.tags)
        if include_grounds and obj.from_way() and int(obj.orig_id()) == YAT_TUNG_WAY:
            outers = list(obj.outer_rings())
            if outers:
                ring = ring_geometry(outers[0])
                body = ring[:-1] if len(ring) > 1 and ring[0] == ring[-1] else ring
                if body:
                    elements.append({
                        "type": "node",
                        "id": YAT_TUNG_WAY,
                        "lon": sum(point["lon"] for point in body) / len(body),
                        "lat": sum(point["lat"] for point in body) / len(body),
                        "tags": tags,
                        "labelSource": True,
                    })
        if wanted == "buildings":
            if not tags.get("building") or tags.get("building") in ("no", "roof"):
                continue
            if tags.get("location") in ("underground", "underwater"):
                continue
        else:
            leisure = tags.get("leisure") or ""
            amenity = tags.get("amenity") or ""
            sports = include_sports and leisure == "sports_centre"
            grounds = include_grounds and (
                amenity in ("school", "kindergarten", "college", "hospital")
                or tags.get("healthcare") == "hospital")
            named = (tags.get("name:en") or "") in labels
            beach = include_beaches and tags.get("natural") == "beach"
            if leisure not in ("park", "pitch", "playground", "garden", "track") \
                    and tags.get("landuse") != "recreation_ground" and tags.get("man_made") != "pier" \
                    and not sports and not grounds and not beach and not named:
                continue
        members, useful = [], False
        for outer in obj.outer_rings():
            geom = ring_geometry(outer)
            if ring_hits(geom, frame):
                useful = True
            members.append({"type": "way", "role": "outer", "geometry": geom})
            for inner in obj.inner_rings(outer):
                members.append({"type": "way", "role": "inner", "geometry": ring_geometry(inner)})
        if not useful:
            continue
        kind = "way" if obj.from_way() else "relation"
        elements.append({"type": "relation", "id": int(obj.orig_id()), "tags": tags, "members": members,
                         "sourceType": kind})
    return elements


def guangdong_elements(cache, box_, wanted, include_beaches=False, label_names=()):
    return read_guangdong_elements(
        guangdong_pbf(cache), box_, wanted, include_beaches=include_beaches, label_names=label_names)


def lonlat_to_local(geom):
    def project(coords):
        projected = coords.copy()
        for index, point in enumerate(coords):
            east, north = metres((float(point[0]), float(point[1])))
            projected[index, 0] = east
            projected[index, 1] = north
        return projected

    local = map_coords(geom, project)
    if not local.is_valid:
        local = local.buffer(0)
    return local


def area_members(obj):
    members, useful = [], False
    for outer in obj.outer_rings():
        geom = ring_geometry(outer)
        if len(geom) >= 4:
            useful = True
        members.append({"type": "way", "role": "outer", "geometry": geom})
        for inner in obj.inner_rings(outer):
            members.append({"type": "way", "role": "inner", "geometry": ring_geometry(inner)})
    return members if useful else []


def read_hong_kong(cache, area):
    """Scenery and, for Discovery Bay, the admin polygon, from the pinned extract.

    Place nodes keep the same ranks as the Overpass query. Hamlet labels are not read.
    """
    import osmium
    cache_file = cache / f"osm-hk-{area['id']}.json"
    admin_file = cache / f"osm-hk-{area['id']}-admin.json"
    want_admin = area.get("admin_relation")
    if cache_file.exists() and (not want_admin or admin_file.exists()):
        elements = json.loads(cache_file.read_text(encoding="utf-8"))
        admin = shape(json.loads(admin_file.read_text(encoding="utf-8"))) if want_admin else None
        return elements, admin
    boxes = [parse_box(text) for text in area["bboxes"]]
    west, south = min(box_[0] for box_ in boxes), min(box_[1] for box_ in boxes)
    east, north = max(box_[2] for box_ in boxes), max(box_[3] for box_ in boxes)
    frame = (west - 0.004, south - 0.004, east + 0.004, north + 0.004)
    place_frame = (west - 0.012, south - 0.012, east + 0.012, north + 0.012)
    shore = bool(area.get("shore_kinds"))
    elements = []
    admin = None
    for obj in osmium.FileProcessor(str(hong_kong_pbf(cache))).with_areas().with_locations():
        if obj.is_node():
            tags = tag_dict(obj.tags)
            if tags.get("place") not in PLACE_RANKS:
                continue
            location = obj.location
            if not location.valid():
                continue
            if not (place_frame[0] <= location.lon <= place_frame[2] and place_frame[1] <= location.lat <= place_frame[3]):
                continue
            elements.append({"type": "node", "id": int(obj.id), "lon": location.lon, "lat": location.lat, "tags": tags})
            continue
        if obj.is_way():
            tags = tag_dict(obj.tags)
            highway = tags.get("highway") or ""
            pier_line = tags.get("man_made") == "pier" or (shore and tags.get("amenity") == "ferry_terminal")
            if highway not in PATH_WAYS and not pier_line:
                continue
            coords = [{"lon": node.lon, "lat": node.lat} for node in obj.nodes if node.location.valid()]
            if len(coords) < 2 or not ring_hits(coords, frame):
                continue
            closed = coords[0] == coords[-1] and len(coords) >= 4
            # Closed piers and ferry terminals are emitted as areas, not twice.
            if pier_line and (closed or highway in PATH_WAYS):
                if highway not in PATH_WAYS:
                    continue
            elements.append({"type": "way", "id": int(obj.id), "tags": tags, "geometry": coords})
            continue
        if not obj.is_area():
            continue
        tags = tag_dict(obj.tags)
        if want_admin and not obj.from_way() and obj.orig_id() == want_admin:
            members = area_members(obj)
            if members:
                geom = element_geometry({"type": "relation", "members": members, "tags": tags})
                if geom is not None and not geom.is_empty:
                    admin = geom
        if scenery_kind(tags, shore) is None or scenery_kind(tags, shore) == "path":
            continue
        members = area_members(obj)
        if not members or not any(ring_hits(member["geometry"], frame) for member in members if member["role"] == "outer"):
            continue
        elements.append({"type": "relation", "id": int(obj.orig_id()), "tags": tags, "members": members,
                         "sourceType": "way" if obj.from_way() else "relation"})
    if want_admin and (admin is None or admin.is_empty):
        raise RuntimeError(f"OpenStreetMap extract has no admin relation {want_admin}")
    cache_file.write_text(json.dumps(elements), encoding="utf-8")
    if want_admin:
        admin_file.write_text(json.dumps(mapping(admin)), encoding="utf-8")
    return elements, admin


def osm_buildings(cache, area, mask):
    boxes = [parse_box(text) for text in area["bboxes"]]
    west, south = min(box_[0] for box_ in boxes), min(box_[1] for box_ in boxes)
    east, north = max(box_[2] for box_ in boxes), max(box_[3] for box_ in boxes)
    query = f"""
[out:json][timeout:120];
(
  way["building"]({south},{west},{north},{east});
  relation["building"]({south},{west},{north},{east});
);
out geom;
"""
    elements = overpass_elements(
        query, cache / f"osm-buildings-{area['id']}.json",
        lambda: guangdong_elements(cache, (west, south, east, north), "buildings"))
    candidates = []
    for element in elements:
        tags = element.get("tags") or {}
        if tags.get("building") in ("no", "roof") or tags.get("location") in ("underground", "underwater"):
            continue
        geom = element_geometry(element)
        if geom is None or geom.is_empty:
            continue
        feature = {"type": "Feature", "properties": {}, "geometry": geom.__geo_interface__}
        poly = local_polygon(feature)
        if poly is None or poly.is_empty:
            continue
        if mask is not None:
            poly = poly.intersection(mask)
            if poly.geom_type == "GeometryCollection":
                poly = unary_union([part for part in poly.geoms if part.geom_type in ("Polygon", "MultiPolygon")])
        if poly is None or poly.is_empty or poly.area < area["min_area"]:
            continue
        geometry = to_local_feature(poly)
        if geometry is None:
            continue
        height, tagged = parse_height(tags)
        props = {
            "TopHeight": height,
            "BaseHeight": 0,
            "BuildingBlockType": "Tower" if height >= 40 else "Low",
            "BuildingNameEN": (tags.get("name:en") or "").strip(),
            "OBJECTID": f"{element['type']}/{element['id']}",
            # Not written into the packet. Counts roofs that use the 12 m illustrative extrusion.
            "IllustrativeExtrusion": not tagged,
        }
        candidates.append((poly.area, {"properties": props, "geometry": geometry}, poly))
    candidates.sort(key=lambda item: item[0], reverse=True)
    kept, shapes = [], []
    tree = None
    for _area, feature, poly in candidates:
        if overlaps(tree, None, poly):
            continue
        kept.append(feature)
        shapes.append(poly)
        tree = STRtree(shapes)
    return kept


def clip_spaces(spaces, mask):
    if mask is None:
        return spaces
    areas = []
    for kind, rings in spaces["areas"]:
        if not rings or len(rings[0]) < 3:
            continue
        poly = Polygon(rings[0], rings[1:])
        if not poly.is_valid:
            poly = poly.buffer(0)
        if poly.is_empty or not mask.contains(poly.centroid):
            continue
        areas.append([kind, rings])
    paths = []
    for kind, points in spaces["paths"]:
        if points and mask.contains(Point(points[len(points) // 2])):
            paths.append([kind, points])
    return {"source": spaces["source"], "areas": areas, "paths": paths}


def place_entries(area, mapped, centroids, counts):
    places, points, name_rows = [], [], []
    bearings = area.get("bearings") or ()
    for index, english in enumerate(area["osm_places"]):
        choices = [row for row in mapped["places"] if row[0].casefold() == english.casefold()]
        if not choices:
            if index == 0:
                sample = sorted({row[0] for row in mapped["places"]})[:12]
                raise ValueError(f"OpenStreetMap has no place named {english}. Nearby names: {sample}")
            print("skip missing place", english, flush=True)
            continue
        centre = Point(*median_point(centroids))
        row = min(choices, key=lambda item: centre.distance(Point(metres((item[3], item[4])))))
        point = metres((row[3], row[4]))
        # Stay inside the distance the place test allows.
        if closest(point, centroids) > 800:
            if index == 0:
                raise ValueError(english + " is too far from the surveyed roofs")
            print("skip distant place", english, round(closest(point, centroids)), flush=True)
            continue
        detail = with_extras(fill_sentence(row[0], row[1], row[2]), counts["paths"], counts["piers"])
        bearing = bearings[index] if index < len(bearings) else area.get("bearing", 160)
        places.append(dict(name=row[0], group=area["group"], point=point, bearing=bearing, tilt=48,
                           detailZoom=area.get("detail_zoom", 4.6), detail=detail[0], hk=detail[1], cn=detail[2]))
        name_rows.append(row[:3])
        points.append(point)
    return places, points, name_rows


def hans_name(tags):
    for key in ("name:zh-Hans", "name:zh", "name"):
        value = (tags.get(key) or "").strip()
        if value and has_cjk(value):
            return value
    return ""


def label_rank(tags):
    """Prefer the geographic feature over a stop that carries the same short name."""
    if tags.get("natural") == "beach":
        return 0
    if tags.get("landuse") or tags.get("industrial") or tags.get("harbour"):
        return 1
    if tags.get("place"):
        return 2
    if tags.get("railway") or tags.get("public_transport") or tags.get("subway"):
        return 4
    return 3


def element_local(element):
    if element.get("type") == "node" and "lon" in element and "lat" in element:
        return Point(*metres((element["lon"], element["lat"])))
    geom = element_geometry(element)
    if geom is None or geom.is_empty:
        return None
    return lonlat_to_local(geom)


def nearest_on_feature(local, centroids):
    """A point on the named feature, as close as possible to a kept roof."""
    if local.geom_type == "Point":
        dist = min(local.distance(centre) for centre in centroids)
        if dist > 800:
            return None
        return dist, local
    best = None
    for centre in centroids:
        if local.covers(centre):
            dist, anchor = 0.0, centre
        else:
            target = local.boundary
            if target is None or target.is_empty:
                target = local
            anchor = target.interpolate(target.project(centre))
            dist = anchor.distance(centre)
        if best is None or dist < best[0]:
            best = (dist, anchor)
    if best is None or best[0] > 800:
        return None
    return best


def shenzhen_fill(english, traditional, simplified, beaches):
    """OSM outlines, not a Lands Department survey. Chinese stays free of Latin brands."""
    english_text = (
        f"OpenStreetMap building outlines fill {english}, north of the mapped boundary. "
        "They are not an official Shenzhen or border product."
    )
    hk = f"地圖上的建築物輪廓覆蓋{traditional}，位於已繪邊界以北，並非官方的深圳或邊界產品。"
    cn = f"地图上的建筑轮廓覆盖{simplified}，位于已绘边界以北，并非官方的深圳或边界产品。"
    if beaches:
        english_text += " Mapped beaches line this shore."
        hk += "地圖上的沙灘沿著這段岸邊。"
        cn += "地图上的沙滩沿着这段岸边。"
    return english_text, hk, cn


def exact_place_entries(area, elements, centroids, counts, mask):
    """Finder labels whose OSM name:en and simplified name match the window exactly.

    name:zh on these Shenzhen features is simplified. zh-HK uses name:zh-Hant when
    that tag is the short traditional form, otherwise the OpenCC traditional reading
    of the tagged simplified name. 盐田街道 and 大梅沙社区 are different names and are
    not shortened. No metro geometry is read from a stop that happens to carry a name.
    """
    if not centroids:
        raise RuntimeError(area["id"] + " has no roofs to anchor a label")
    specs = list(area["label_specs"])
    wanted = {english: (hant, hans) for english, hant, hans, _bearing in specs}
    grouped = {english: [] for english in wanted}
    for element in elements:
        tags = element.get("tags") or {}
        english = (tags.get("name:en") or "").strip()
        if english not in wanted:
            continue
        hant, hans = wanted[english]
        raw = hans_name(tags)
        if raw != hans:
            continue
        tagged = (tags.get("name:zh-Hant") or tags.get("name:zh-Hant-HK") or "").strip()
        if tagged == hant:
            traditional, how = tagged, "name:zh-Hant"
        else:
            traditional, how = TRADITIONAL.convert(hans), "s2t"
        if traditional != hant:
            raise RuntimeError(f"{english} traditional form became {traditional}, expected {hant}")
        if any(char in traditional for char in "盐头") or any(char in hans for char in "鹽頭"):
            raise RuntimeError(f"{english} mixes scripts: {traditional} / {hans}")
        local = element_local(element)
        if local is None or local.is_empty:
            continue
        found = nearest_on_feature(local, centroids)
        if found is None:
            continue
        dist, anchor = found
        point = [round(anchor.x), round(anchor.y)]
        if mask is not None and mask.distance(Point(point)) > 3:
            continue
        grouped[english].append((label_rank(tags), dist, point, traditional, hans, how,
                                 element.get("type"), element.get("id")))
    places, points, name_rows = [], [], []
    beaches = counts.get("beaches", 0) >= 1
    for english, hant, hans, bearing in specs:
        choices = grouped[english]
        if not choices:
            raise ValueError(f"OpenStreetMap has no in-window feature named {english} / {hans}")
        rank, dist, point, traditional, simplified, how, kind, ident = min(choices, key=lambda item: (item[0], item[1]))
        if traditional != hant or simplified != hans:
            raise RuntimeError(f"{english} labels {traditional}/{simplified} do not match {hant}/{hans}")
        print(area["id"], "label", english, traditional, simplified, how, kind, ident,
              "rank", rank, "metres", round(dist), "at", point, flush=True)
        detail = with_extras(shenzhen_fill(english, traditional, simplified, beaches), counts["paths"], counts["piers"])
        places.append(dict(name=english, group=area["group"], point=point, bearing=bearing, tilt=48,
                           detailZoom=area.get("detail_zoom", 4.6), detail=detail[0], hk=detail[1], cn=detail[2]))
        name_rows.append([english, traditional, simplified])
        points.append(point)
    return places, points, name_rows


def hong_kong_mask(bbox_text, line):
    """The part of a window on the Hong Kong side of the mapped boundary (larger z)."""
    window = local_box(bbox_text)
    parts = split(window, line)
    geoms = list(parts.geoms) if parts.geom_type == "GeometryCollection" else [parts]
    kept = []
    for part in geoms:
        if part.is_empty:
            continue
        point = part.representative_point()
        nearest = line.interpolate(line.project(point))
        if point.y > nearest.y - 5:
            kept.append(part)
    if not kept:
        raise RuntimeError("No Hong Kong ground in " + bbox_text)
    return unary_union(kept)


CIVIC_NAME = re.compile(r"education centre|world wide fund|nature reserve", re.I)
CIVIC_DENY = re.compile(r"fairview|hong chi|morninglight|alliance church|town centre|fire station|^block\b", re.I)


def civic_roofs(kept):
    """Education and field-centre roofs, plus a small shed on the same footprint. Not Fairview."""
    named, rest = [], []
    for feature, poly in kept:
        name = feature["properties"].get("BuildingNameEN") or ""
        if CIVIC_DENY.search(name):
            continue
        if CIVIC_NAME.search(name):
            named.append((feature, poly))
        else:
            rest.append((feature, poly))
    seeds = [poly.centroid for _feature, poly in named]
    extra = []
    for feature, poly in rest:
        if poly.area > 80:
            continue
        pin = poly.centroid
        if any(pin.distance(seed) <= 40 for seed in seeds):
            extra.append((feature, poly))
    chosen = named + extra
    print("civic roofs", [(round(poly.area, 1), feature["properties"].get("BuildingNameEN") or "")
                          for feature, poly in chosen], flush=True)
    return chosen


def _xy(convert, coords):
    import numpy as np
    out = np.empty(coords.shape, dtype=float)
    for index, point in enumerate(coords[:, :2]):
        out[index, 0], out[index, 1] = convert(float(point[0]), float(point[1]))
    if coords.shape[1] > 2:
        out[:, 2:] = coords[:, 2:]
    return out


def to_local(geom):
    from shapely import transform
    return transform(geom, lambda coords: _xy(lambda lon, lat: metres((lon, lat)), coords))


def to_wgs(geom):
    from shapely import transform
    return transform(geom, lambda coords: _xy(lambda x, z: unmetres(x, z), coords))


def clip_wgs(geom, frame, mask):
    if not geom.is_valid:
        geom = geom.buffer(0)
    geom = geom.intersection(frame)
    if geom.is_empty or mask is None:
        return geom
    local = to_local(geom)
    if not local.is_valid:
        local = local.buffer(0)
    region = mask if mask.is_valid else mask.buffer(0)
    try:
        local = local.intersection(region)
    except Exception:
        local = local.buffer(0).intersection(region.buffer(0))
    if local.is_empty:
        return local
    return to_wgs(local)


RESERVE_LIMITS = {
    # Tai Tam's OSM outline is about 1,256 ha. Aberdeen and Pok Fu Lam sat under 800 ha.
    # Tai Lam's outline is about 5,435 ha after inner rings, so the cap sits above that.
    "reserve": (500, 80_000_000),
    "wetland": (80, 2_000_000),
    "mud": (80, 2_000_000),
    "water": (80, 2_000_000),
    "hide": (8, 5_000),
}
WATER_SKIP = {"wastewater", "river", "stream", "ditch", "canal", "drain"}


def reserve_kind(tags, ident):
    leisure = tags.get("leisure") or ""
    natural = tags.get("natural") or ""
    water = tags.get("water") or ""
    if leisure == "nature_reserve":
        return "reserve" if ident == 121115691 else None
    if leisure == "bird_hide" or tags.get("man_made") in ("wildlife_hide", "bird_hide"):
        return "hide"
    if natural == "wetland":
        return "wetland"
    if natural == "mud":
        return "mud"
    if water == "pond" or (natural == "water" and water not in WATER_SKIP):
        return "water"
    if tags.get("highway") in ("footway", "path", "pedestrian", "steps"):
        return "path"
    return None


def map_reserve(pbf, area, mask):
    """Ponds, wetland, hides, paths and the reserve outline. Not a stock park, and not the SSSI."""
    import osmium
    window = unary_union([box(*parse_box(text)) for text in area["bboxes"]])
    pad = window.buffer(0.003)
    west, south, east, north = pad.bounds
    seen = {"sssi": [], "mud": 0, "wildlife_hide": 0, "water_skipped": 0}
    raw_areas, raw_paths = [], []
    way_tags, label, reserve = None, None, None

    def hits(coords):
        return any(west <= lon <= east and south <= lat <= north for lon, lat in coords)

    for obj in osmium.FileProcessor(str(pbf)).with_locations().with_areas().with_filter(
            osmium.filter.EntityFilter(osmium.osm.AREA | osmium.osm.WAY)):
        tags = {tag.k: tag.v for tag in obj.tags}
        if obj.is_area():
            ident = int(obj.orig_id())
            kind = reserve_kind(tags, ident)
            watched = kind not in (None, "path") or tags.get("leisure") == "nature_reserve" or tags.get("natural") == "mud" \
                or tags.get("man_made") in ("wildlife_hide", "bird_hide") or (tags.get("water") or "") in WATER_SKIP
            if not watched:
                continue
            pieces = []
            useful = False
            for outer in obj.outer_rings():
                coords = [(node.lon, node.lat) for node in outer if node.location.valid()]
                if len(coords) < 4:
                    continue
                if coords[0] != coords[-1]:
                    coords.append(coords[0])
                if hits(coords):
                    useful = True
                holes = []
                for inner in obj.inner_rings(outer):
                    hole = [(node.lon, node.lat) for node in inner if node.location.valid()]
                    if len(hole) >= 4:
                        if hole[0] != hole[-1]:
                            hole.append(hole[0])
                        holes.append(hole)
                piece = Polygon(coords, holes)
                if not piece.is_valid:
                    piece = piece.buffer(0)
                pieces.append(piece)
            if not useful or not pieces:
                continue
            shape = unary_union(pieces)
            if tags.get("leisure") == "nature_reserve" and ident != 121115691 and window.intersects(shape):
                seen["sssi"].append(tags.get("name:en") or tags.get("name") or str(ident))
            if tags.get("natural") == "mud" and window.intersects(shape):
                seen["mud"] += 1
            if tags.get("man_made") in ("wildlife_hide", "bird_hide") and window.intersects(shape):
                seen["wildlife_hide"] += 1
            if (tags.get("water") or "") in WATER_SKIP and window.intersects(shape):
                seen["water_skipped"] += 1
            if kind in (None, "path") or shape.is_empty:
                continue
            if ident == 121115691:
                way_tags = tags
                reserve = shape
                label = (shape.centroid.x, shape.centroid.y)
            raw_areas.append((kind, shape))
            continue
        if not obj.is_way():
            continue
        if reserve_kind(tags, int(obj.id)) != "path":
            continue
        if tags.get("tunnel") == "yes" or tags.get("indoor") == "yes" or tags.get("access") in ("no", "private"):
            continue
        coords = [(node.lon, node.lat) for node in obj.nodes if node.location.valid()]
        if len(coords) >= 2 and hits(coords):
            raw_paths.append(LineString(coords))
    if way_tags is None or reserve is None or label is None:
        raise RuntimeError("OSM way 121115691 was not in the Geofabrik extract")
    # Fairview Park housing is inside the south of the roof window. Grounds stay on the
    # reserve outline, plus the field-studies centre just east of that outline.
    frame = reserve.intersection(window).union(box(114.0482, 22.4946, 114.0499, 22.4965))
    # Cathy Hide and the two hides beside it sit in the window, just outside the reserve ring.
    hides = [shape for kind, shape in raw_areas if kind == "hide" and window.intersects(shape)]
    if hides:
        frame = frame.union(unary_union(hides).buffer(0.0003))
    frame = frame.intersection(window)
    if not frame.is_valid:
        frame = frame.buffer(0)
    polygons, paths = [], []
    for kind, shape in raw_areas:
        clipped = clip_wgs(shape, frame, mask)
        for part in explode(clipped):
            if part.geom_type == "Polygon" and not part.is_empty:
                polygons.append((kind, part))
    for line in raw_paths:
        clipped = clip_wgs(line, frame, mask)
        for part in explode(clipped):
            if part.geom_type == "LineString" and not part.is_empty:
                paths.append(("path", part))
    return dict(polygons=polygons, paths=paths, way_tags=way_tags, label=label, seen=seen)


def reserve_spaces(mapped):
    prepared = []
    for kind, geom in mapped["polygons"]:
        feature = {"type": "Feature", "properties": {}, "geometry": {"type": "Polygon", "coordinates": [
            list(geom.exterior.coords), *[list(ring.coords) for ring in geom.interiors]]}}
        poly = local_polygon(feature)
        if poly is None:
            continue
        low, high = RESERVE_LIMITS[kind]
        if not low <= poly.area <= high:
            continue
        prepared.append({"type": "Feature", "properties": {"kind": kind}, "geometry": feature["geometry"]})
    path_rows = []
    for _kind, geom in mapped["paths"]:
        local = LineString([metres(point) for point in geom.coords])
        if local.length < 18:
            continue
        path_rows.append((local.length, geom.simplify(0.000012)))
    path_rows.sort(key=lambda item: item[0], reverse=True)
    for _length, geom in path_rows[:320]:
        prepared.append({"type": "Feature", "properties": {"kind": "path"},
                         "geometry": {"type": "LineString", "coordinates": [list(point) for point in geom.coords]}})
    order = {"reserve": 0, "wetland": 1, "mud": 2, "water": 3, "hide": 4, "path": 5}
    prepared.sort(key=lambda feature: order[feature["properties"]["kind"]])
    return public_spaces(prepared), prepared


def relation_label_nodes(path, relation_ids):
    """A place node at the centroid of each named relation the extract actually carries.

    Sai Sha is a cluster relation and GO PARK Sai Sha is a multipolygon. Neither is a
    place=* node, so the ordinary place query would drop the name.
    """
    import osmium
    wanted = {int(item) for item in relation_ids}
    relations = {}
    for obj in osmium.FileProcessor(str(path)).with_filter(osmium.filter.EntityFilter(osmium.osm.RELATION)):
        if int(obj.id) not in wanted:
            continue
        relations[int(obj.id)] = {
            "tags": tag_dict(obj.tags),
            "ways": [member.ref for member in obj.members if member.type == "w"],
        }
    missing = sorted(wanted - set(relations))
    if missing:
        print("skip relations missing from the Hong Kong extract", missing, flush=True)
    way_ids = {ref for rel in relations.values() for ref in rel["ways"]}
    coords = {ref: [] for ref in way_ids}
    if way_ids:
        for obj in osmium.FileProcessor(str(path)).with_locations().with_filter(osmium.filter.EntityFilter(osmium.osm.WAY)):
            if int(obj.id) not in coords:
                continue
            coords[int(obj.id)] = [(node.lon, node.lat) for node in obj.nodes if node.location.valid()]
    elements = []
    for rel_id, rel in relations.items():
        points = [point for ref in rel["ways"] for point in coords.get(ref) or []]
        tags = rel["tags"]
        english = (tags.get("name:en") or "").strip()
        if not points or not english or not chinese_name(tags):
            print("skip relation label without a name or outline", rel_id, english, flush=True)
            continue
        elements.append({
            "type": "node",
            "id": rel_id,
            "lon": sum(point[0] for point in points) / len(points),
            "lat": sum(point[1] for point in points) / len(points),
            "tags": tags,
            "labelSource": True,
        })
    return elements


def clip_mapped(mapped, clip):
    """Keep only the part of each ground or path that sits inside the packet box."""
    def pieces(geom):
        cut = geom.intersection(clip)
        if cut.is_empty:
            return
        yield from explode(cut)

    clipped = dict(parks=[], pitches=[], piers=[], paths=[], places=mapped["places"],
                   roads=mapped["roads"], light_rail=mapped["light_rail"])
    for key in ("parks", "pitches", "piers"):
        for kind, geom in mapped[key]:
            for part in pieces(geom):
                if part.geom_type == "Polygon" and not part.is_empty:
                    clipped[key].append((kind, part))
    for kind, geom in mapped["paths"]:
        for part in pieces(geom):
            if part.geom_type == "LineString" and part.length > 0:
                clipped["paths"].append((kind, part))
    return clipped


def suburb_from_extract(elements, node_id, english_name):
    """Finder label from one place node in the Hong Kong extract. No invented names."""
    found = [element for element in elements
             if element.get("type") == "node" and not element.get("labelSource") and int(element.get("id") or -1) == int(node_id)]
    if len(found) != 1:
        raise ValueError(f"Hong Kong extract is missing place node {node_id} ({len(found)})")
    tags = found[0].get("tags") or {}
    if tags.get("place") != "suburb":
        raise ValueError(f"Place node {node_id} is {tags.get('place')!r}, not suburb")
    english = (tags.get("name:en") or "").strip()
    traditional = chinese_name(tags)
    simplified = simplified_name(tags, traditional) if traditional else ""
    if english != english_name or not traditional or not simplified:
        raise ValueError(f"Unexpected place label {english!r} {traditional!r} {simplified!r}")
    return english, traditional, simplified, found[0]["lon"], found[0]["lat"]


def estate_from_extract(elements, estate_char):
    """English name from OSM way 26321564. Both Chinese scripts keep 邨 (U+90A8).

    The extract's name:zh-Hans is 逸东村. The finder shows 逸东邨 instead, with the
    same estate character as name:zh-Hant. U+90AD and U+90B8 are not used.
    """
    found = [element for element in elements if element.get("labelSource")]
    if len(found) != 1:
        raise ValueError(f"Hong Kong extract is missing Yat Tung Estate way {YAT_TUNG_WAY} ({len(found)})")
    tags = found[0].get("tags") or {}
    english = (tags.get("name:en") or "").strip()
    traditional = chinese_name(tags)
    if english != "Yat Tung Estate" or not traditional.startswith("逸東"):
        raise ValueError(f"Unexpected Yat Tung label {english!r} {traditional!r}")
    if "\u90a8" not in traditional:
        raise ValueError("Extract estate name has no 邨: " + traditional)
    hk = "逸東" + estate_char
    cn = "逸东" + estate_char
    if hk != "逸東邨" or cn != "逸东邨" or "\u90ad" in hk + cn or "村" in cn:
        raise ValueError(f"Yat Tung label must be 逸東邨 / 逸东邨, got {hk!r} {cn!r}")
    return english, hk, cn, found[0]["lon"], found[0]["lat"]


# Finder labels. zh-CN is OpenCC from OSM name:zh. Aberdeen is 香港仔, never 阿伯丁.
EXPECTED_LABELS = {
    "wetland-park": ("Hong Kong Wetland Park", "香港濕地公園", "香港湿地公园"),
    "lung-fu-shan": ("Lung Fu Shan Country Park", "龍虎山郊野公園", "龙虎山郊野公园"),
    "pok-fu-lam": ("Pok Fu Lam Country Park", "薄扶林郊野公園", "薄扶林郊野公园"),
    "aberdeen-country-park": ("Aberdeen Country Park", "香港仔郊野公園", "香港仔郊野公园"),
    "tai-tam": ("Tai Tam Country Park", "大潭郊野公園", "大潭郊野公园"),
    # AFCD writes 部分. The OSM relation still says 部份; country_labels() corrects it.
    # zh-CN uses 鲗 (U+9C97), the same character as the live Quarry Bay finder.
    # U+9C7F is 鱿 and must not be substituted. 鰂 must not remain.
    "tai-tam-quarry-bay": (
        "Tai Tam Country Park (Quarry Bay Extension)",
        "大潭郊野公園（鰂魚涌擴建部分）",
        "大潭郊野公园（鲗鱼涌扩建部分）",
    ),
    "shek-o": ("Shek O Country Park", "石澳郊野公園", "石澳郊野公园"),
    # Full country-park names. The peak "Tai Mo Shan" and "Shing Mun River"
    # stay as they are; these keys are the longer official names.
    "lion-rock": ("Lion Rock Country Park", "獅子山郊野公園", "狮子山郊野公园"),
    "kam-shan": ("Kam Shan Country Park", "金山郊野公園", "金山郊野公园"),
    "shing-mun": ("Shing Mun Country Park", "城門郊野公園", "城门郊野公园"),
    "tai-mo-shan": ("Tai Mo Shan Country Park", "大帽山郊野公園", "大帽山郊野公园"),
    # AFCD: 大欖 U+6B16 / 榄 U+6984. 欗 U+6B17 and 檔 are not this park.
    "tai-lam": ("Tai Lam Country Park", "大欖郊野公園", "大榄郊野公园"),
    # 村 is the AFCD character. Do not rewrite it.
    "lam-tsuen": ("Lam Tsuen Country Park", "林村郊野公園", "林村郊野公园"),
    # AFCD 1 March 2024. 馬 U+99AC / 马 U+9A6C. Do not swap the scripts.
    "ma-on-shan": ("Ma On Shan Country Park", "馬鞍山郊野公園", "马鞍山郊野公园"),
    # 貢 U+8CA2 / 贡 U+8D21. 東 U+6771 / 东 U+4E1C. 柬 is not this name.
    "sai-kung-east": ("Sai Kung East Country Park", "西貢東郊野公園", "西贡东郊野公园"),
    "sai-kung-west": ("Sai Kung West Country Park", "西貢西郊野公園", "西贡西郊野公园"),
    # AFCD writes 部分. OSM still says 部份. 灣 U+7063 / 湾 U+6E7E. 擴 U+64F4 / 扩 U+6269.
    # 彎 and 弯 are not this extension.
    "sai-kung-west-wan-tsai": (
        "Sai Kung West Country Park (Wan Tsai Extension)",
        "西貢西郊野公園（灣仔擴建部分）",
        "西贡西郊野公园（湾仔扩建部分）",
    ),
    # AFCD 1 March 2024. 灣 U+7063 / 湾 U+6E7E. 彎 and 弯 are not this bay.
    "clear-water-bay": ("Clear Water Bay Country Park", "清水灣郊野公園", "清水湾郊野公园"),
    # 船灣. Same 灣 / 湾 lock.
    "plover-cove": ("Plover Cove Country Park", "船灣郊野公園", "船湾郊野公园"),
    # AFCD writes 部分. OSM still says 部份. Fullwidth parentheses, as Wan Tsai.
    "plover-cove-extension": (
        "Plover Cove Country Park (Extension)",
        "船灣郊野公園（擴建部分）",
        "船湾郊野公园（扩建部分）",
    ),
    # 橋 U+6A4B / 桥 U+6865. 咀 U+5480 in both scripts. 嘴 is not this park.
    "kiu-tsui": ("Kiu Tsui Country Park", "橋咀郊野公園", "桥咀郊野公园"),
    # Apostrophe stays. 紅 U+7D05 / 红 U+7EA2. 嶺 U+5DBA / 岭 U+5CAD.
    "robins-nest": ("Robin's Nest Country Park", "紅花嶺郊野公園", "红花岭郊野公园"),
    # AFCD 1 March 2024. 嶼 U+5DBC / 屿 U+5C7F. 島 and 岛 are not these parks.
    "lantau-south": ("Lantau South Country Park", "南大嶼郊野公園", "南大屿郊野公园"),
    "lantau-north": ("Lantau North Country Park", "北大嶼郊野公園", "北大屿郊野公园"),
    # AFCD writes 部分, in the same parenthetical place as Plover Cove (Extension).
    # OSM still says "Lantau North (Extension) Country Park" and 部份.
    "lantau-north-extension": (
        "Lantau North Country Park (Extension)",
        "北大嶼郊野公園（擴建部分）",
        "北大屿郊野公园（扩建部分）",
    ),
}


def country_labels(area_id, english, traditional, simplified):
    """Publish AFCD spellings. The Quarry Bay extension is still relation 7932731.

    OSM writes 擴建部份. AFCD's list uses 部分. OpenCC turns 鰂 (U+9C02) into 鲗
    (U+9C97), matching the live Quarry Bay finder. U+9C7F is 鱿 and is not used.
    """
    if area_id == "tai-tam-quarry-bay":
        if english != "Tai Tam Country Park (Quarry Bay Extension)":
            raise RuntimeError("Quarry Bay extension English name changed: " + english)
        if "鰂魚涌" not in traditional or "擴建" not in traditional:
            raise RuntimeError("Quarry Bay extension Chinese name is not the AFCD place: " + traditional)
        traditional = traditional.replace("部份", "部分")
        simplified = CHINESE.convert(traditional).replace("\u9c02", "\u9c97").replace("\u9c7f", "\u9c97")
    if area_id == "sai-kung-west-wan-tsai":
        if english != "Sai Kung West Country Park (Wan Tsai Extension)":
            raise RuntimeError("Wan Tsai extension English name changed: " + english)
        if "灣仔" not in traditional or "擴建" not in traditional:
            raise RuntimeError("Wan Tsai extension Chinese name is not the AFCD place: " + traditional)
        # 彎 U+5F4E / 弯 U+5F2F are the wrong bay. 灣 U+7063 / 湾 U+6E7E are the place.
        traditional = traditional.replace("\u5f4e", "\u7063").replace("部份", "部分")
        simplified = CHINESE.convert(traditional).replace("\u5f2f", "\u6e7e")
        if "\u7063" not in traditional or "\u64f4" not in traditional or "部分" not in traditional:
            raise RuntimeError("Wan Tsai must be 西貢西郊野公園（灣仔擴建部分）: " + traditional)
        if "\u6e7e" not in simplified or "\u6269" not in simplified or "部分" not in simplified:
            raise RuntimeError("Wan Tsai zh-CN must be 西贡西郊野公园（湾仔扩建部分）: " + simplified)
        if any(token in traditional + simplified for token in ("\u5f4e", "\u5f2f", "部份")):
            raise RuntimeError("Wan Tsai label used 彎, 弯, or 部份: " + traditional + " / " + simplified)
    if area_id == "plover-cove-extension":
        if english != "Plover Cove Country Park (Extension)":
            raise RuntimeError("Plover Cove extension English name changed: " + english)
        if "船灣" not in traditional or "擴建" not in traditional:
            raise RuntimeError("Plover Cove extension Chinese name is not the AFCD place: " + traditional)
        # 彎 U+5F4E / 弯 U+5F2F are the wrong bay. 灣 U+7063 / 湾 U+6E7E are the place.
        traditional = traditional.replace("\u5f4e", "\u7063").replace("部份", "部分")
        simplified = CHINESE.convert(traditional).replace("\u5f2f", "\u6e7e")
        if traditional != "船灣郊野公園（擴建部分）" or "\u7063" not in traditional or "部分" not in traditional:
            raise RuntimeError("Plover Cove extension must be 船灣郊野公園（擴建部分）: " + traditional)
        if simplified != "船湾郊野公园（扩建部分）" or "\u6e7e" not in simplified or "\u6269" not in simplified:
            raise RuntimeError("Plover Cove extension zh-CN must be 船湾郊野公园（扩建部分）: " + simplified)
        if any(token in traditional + simplified for token in ("\u5f4e", "\u5f2f", "部份")):
            raise RuntimeError("Plover Cove extension used 彎, 弯, or 部份: " + traditional + " / " + simplified)
    if area_id in ("lantau-south", "lantau-north", "lantau-north-extension"):
        # 嶼 U+5DBC is the AFCD character. 島 U+5CF6 / 岛 U+5C9B are the wrong island.
        # 屿 U+5C7F is simplified only. Do not swap the scripts.
        if "\u5dbc" not in traditional:
            raise RuntimeError(area_id + " must keep 嶼 U+5DBC: " + traditional)
        if any(token in traditional for token in ("\u5c7f", "\u5cf6", "\u5c9b")):
            raise RuntimeError(area_id + " traditional used 屿, 島, or 岛: " + traditional)
        if area_id == "lantau-north-extension":
            if "Lantau North" not in english or "Extension" not in english:
                raise RuntimeError("Lantau North extension English name changed: " + english)
            if "擴建" not in traditional:
                raise RuntimeError("Lantau North extension Chinese name is not the AFCD place: " + traditional)
            # AFCD list (1 March 2024) writes 部分. OSM still says 部份, with a
            # space and halfwidth parentheses. The finder follows Plover Cove:
            # Country Park, then （擴建部分）.
            english = "Lantau North Country Park (Extension)"
            traditional = "北大嶼郊野公園（擴建部分）"
            simplified = "北大屿郊野公园（扩建部分）"
        simplified = CHINESE.convert(traditional) if area_id != "lantau-north-extension" else simplified
        if "\u5c7f" not in simplified or "\u5dbc" in simplified:
            raise RuntimeError(area_id + " zh-CN must use 屿 U+5C7F, not 嶼: " + simplified)
        if any(token in simplified for token in ("\u5cf6", "\u5c9b", "部份")):
            raise RuntimeError(area_id + " zh-CN used 島, 岛, or 部份: " + simplified)
        if area_id == "lantau-south" and (traditional != "南大嶼郊野公園" or simplified != "南大屿郊野公园"):
            raise RuntimeError("Lantau South must be 南大嶼郊野公園 / 南大屿郊野公园: " + traditional + " / " + simplified)
        if area_id == "lantau-north" and (traditional != "北大嶼郊野公園" or simplified != "北大屿郊野公园"):
            raise RuntimeError("Lantau North must be 北大嶼郊野公園 / 北大屿郊野公园: " + traditional + " / " + simplified)
        if area_id == "lantau-north-extension" and (
                traditional != "北大嶼郊野公園（擴建部分）" or simplified != "北大屿郊野公园（扩建部分）" or "部分" not in traditional):
            raise RuntimeError(
                "Lantau North extension must be 北大嶼郊野公園（擴建部分）: " + traditional + " / " + simplified)
    if "\u9c02" in simplified or "\u9c7f" in simplified or "部份" in simplified:
        raise RuntimeError(f"{area_id} zh-CN label still has 鰂, 鱿, or 部份: {simplified}")
    if area_id == "tai-tam-quarry-bay" and "\u9c97" not in simplified:
        raise RuntimeError("Quarry Bay extension zh-CN is missing 鲗 U+9C97: " + simplified)
    if area_id == "tai-lam":
        # OSM is already 欖. Rewrite the look-alikes if a later extract drifts.
        traditional = traditional.replace("\u6b17", "\u6b16").replace("\u6a94", "\u6b16")
        simplified = CHINESE.convert(traditional)
        if "\u6b16" not in traditional or "\u6984" not in simplified:
            raise RuntimeError(
                "Tai Lam must be 大欖郊野公園 / 大榄郊野公园 (U+6B16 / U+6984): "
                + traditional + " / " + simplified)
        if any(token in traditional + simplified for token in ("\u6b17", "\u6a94", "\u6863")):
            raise RuntimeError("Tai Lam label used 欗, 檔, or 档: " + traditional + " / " + simplified)
    if area_id == "lam-tsuen" and ("林村郊野公園" not in traditional or "林村郊野公园" not in simplified):
        raise RuntimeError("Lam Tsuen must keep 林村: " + traditional + " / " + simplified)
    if area_id == "ma-on-shan":
        if "鞍山" not in traditional:
            raise RuntimeError("Ma On Shan Chinese name is not the AFCD place: " + traditional)
        if "\u99ac" not in traditional or "\u9a6c" not in simplified:
            raise RuntimeError(
                "Ma On Shan must be 馬鞍山郊野公園 / 马鞍山郊野公园 (U+99AC / U+9A6C): "
                + traditional + " / " + simplified)
    if area_id == "sai-kung-east":
        if "\u8ca2" not in traditional or "\u6771" not in traditional:
            raise RuntimeError("Sai Kung East must keep 貢 U+8CA2 and 東 U+6771: " + traditional)
        if "\u8d21" not in simplified or "\u4e1c" not in simplified:
            raise RuntimeError("Sai Kung East zh-CN must keep 贡 U+8D21 and 东 U+4E1C: " + simplified)
        if "\u67ec" in traditional + simplified:
            raise RuntimeError("Sai Kung East used 柬 instead of 東: " + traditional + " / " + simplified)
    if area_id == "sai-kung-west":
        if "\u8ca2" not in traditional or "西貢西郊野公園" not in traditional:
            raise RuntimeError("Sai Kung West must be 西貢西郊野公園: " + traditional)
        if "\u8d21" not in simplified or "西贡西郊野公园" not in simplified:
            raise RuntimeError("Sai Kung West zh-CN must be 西贡西郊野公园: " + simplified)
    if area_id == "clear-water-bay":
        traditional = traditional.replace("\u5f4e", "\u7063")
        simplified = CHINESE.convert(traditional).replace("\u5f2f", "\u6e7e")
        if traditional != "清水灣郊野公園" or simplified != "清水湾郊野公园":
            raise RuntimeError(
                "Clear Water Bay must be 清水灣郊野公園 / 清水湾郊野公园 (灣 U+7063 / 湾 U+6E7E): "
                + traditional + " / " + simplified)
        if any(token in traditional + simplified for token in ("\u5f4e", "\u5f2f")):
            raise RuntimeError("Clear Water Bay used 彎 or 弯: " + traditional + " / " + simplified)
    if area_id == "plover-cove":
        traditional = traditional.replace("\u5f4e", "\u7063")
        simplified = CHINESE.convert(traditional).replace("\u5f2f", "\u6e7e")
        if traditional != "船灣郊野公園" or simplified != "船湾郊野公园":
            raise RuntimeError(
                "Plover Cove must be 船灣郊野公園 / 船湾郊野公园 (灣 U+7063 / 湾 U+6E7E): "
                + traditional + " / " + simplified)
        if any(token in traditional + simplified for token in ("\u5f4e", "\u5f2f")):
            raise RuntimeError("Plover Cove used 彎 or 弯: " + traditional + " / " + simplified)
    if area_id == "kiu-tsui":
        # 嘴 U+5634 is the look-alike. 咀 U+5480 stays in both scripts.
        traditional = traditional.replace("\u5634", "\u5480")
        simplified = CHINESE.convert(traditional).replace("\u5634", "\u5480")
        if traditional != "橋咀郊野公園" or simplified != "桥咀郊野公园":
            raise RuntimeError(
                "Kiu Tsui must be 橋咀郊野公園 / 桥咀郊野公园 (橋 U+6A4B / 桥 U+6865, 咀 U+5480): "
                + traditional + " / " + simplified)
        if "\u6a4b" not in traditional or "\u5480" not in traditional:
            raise RuntimeError("Kiu Tsui must keep 橋 U+6A4B and 咀 U+5480: " + traditional)
        if "\u6865" not in simplified or "\u5480" not in simplified:
            raise RuntimeError("Kiu Tsui zh-CN must keep 桥 U+6865 and 咀 U+5480: " + simplified)
        if "\u5634" in traditional + simplified:
            raise RuntimeError("Kiu Tsui used 嘴: " + traditional + " / " + simplified)
    if area_id == "robins-nest":
        english = english.replace("\u2019", "'").replace("\u2018", "'")
        if english != "Robin's Nest Country Park" or "'" not in english:
            raise RuntimeError("Robin's Nest must keep the apostrophe: " + english)
        if "\u7d05" not in traditional or "\u5dba" not in traditional:
            raise RuntimeError("Robin's Nest must keep 紅 U+7D05 and 嶺 U+5DBA: " + traditional)
        simplified = CHINESE.convert(traditional)
        if traditional != "紅花嶺郊野公園" or simplified != "红花岭郊野公园":
            raise RuntimeError(
                "Robin's Nest must be 紅花嶺郊野公園 / 红花岭郊野公园: "
                + traditional + " / " + simplified)
        if "\u7ea2" not in simplified or "\u5cad" not in simplified:
            raise RuntimeError("Robin's Nest zh-CN must keep 红 U+7EA2 and 岭 U+5CAD: " + simplified)
    return english, traditional, simplified


# Existing packet boxes the new windows must not rewrite. Peak paths are clipped
# out of Pok Fu Lam. Ocean Park's box is subtracted from Aberdeen as a safety cut.
PACKET_BOXES = {
    "peak": box(-6340.0, 17628.0, -4754.0, 19043.0),
    "ocean-park": box(-4140.0, 20559.0, -2486.0, 22414.0),
}
# Cyberport camera probe (±700 m). Pok Fu Lam's full box meets this square, so the
# published lazy window stops at x=-6918. The outline itself is still stored.
CYBERPORT_PROBE = box(-8319, 18585, -6919, 19985)
CYBER_SAFE_X = -6918
WETLAND_CIVIC = re.compile(
    r"visitor centre|discovery centre|ticket office|viewing pavilion|\bhide\b|pui pui|觀鳥|涼亭|售票|訪客中心|探索中心|貝貝",
    re.I)
WETLAND_DENY = re.compile(
    r"fairview|wetland seasons|vianni|grandeur|tin yat|tin heng|tin fu|hotel|mall|estate|\bhouse\b|block\b|school|college|kindergarten",
    re.I)
COUNTRY_CIVIC = re.compile(
    r"tree centre|management centre|visitor centre|toilet|barbecue|\bbbq\b|pavilion|ranger|country park",
    re.I)
COUNTRY_DENY = re.compile(
    r"school|pumping|treatment|tunnel|quarters|reservoir|german swiss",
    re.I)
HIDE_NAME = re.compile(r"\bhide\b|觀鳥|pavilion|涼亭", re.I)


def _ring_coords(nodes):
    coords = [(node.lon, node.lat) for node in nodes if node.location.valid()]
    return coords


def _bbox_hits(coords, frame):
    lons = [point[0] for point in coords]
    lats = [point[1] for point in coords]
    west, south, east, north = frame
    return not (max(lons) < west or min(lons) > east or max(lats) < south or min(lats) > north)


def assemble_outers(ways, member_ids):
    """Join outer ways of a boundary relation into one polygon."""
    missing = [ref for ref in member_ids if ref not in ways]
    if missing:
        raise RuntimeError("Outline ways missing from the extract: " + ", ".join(map(str, missing)))
    lines = [LineString(ways[ref]) for ref in member_ids]
    # linemerge joins the shared country-park boundary into closed rings.
    from shapely.ops import linemerge, polygonize
    merged = linemerge(lines)
    geoms = list(merged.geoms) if merged.geom_type == "MultiLineString" else [merged]
    polygons = []
    for part in geoms:
        if len(part.coords) >= 4 and part.coords[0] == part.coords[-1]:
            polygons.append(Polygon(part.coords))
    if not polygons:
        polygons = [poly for poly in polygonize(merged) if poly.geom_type == "Polygon"]
    if not polygons:
        raise RuntimeError("Could not assemble an outline ring")
    shape = unary_union(polygons)
    if not shape.is_valid:
        shape = shape.buffer(0)
    if shape.is_empty:
        raise RuntimeError("Outline assembly was empty")
    return shape


def local_polygon_from_wgs(geom):
    parts = []
    geoms = [geom] if geom.geom_type == "Polygon" else [part for part in geom.geoms if part.geom_type == "Polygon"]
    for part in geoms:
        exterior = [metres(point) for point in part.exterior.coords]
        holes = [[metres(point) for point in ring.coords] for ring in part.interiors]
        poly = Polygon(exterior, holes)
        if not poly.is_valid:
            poly = poly.buffer(0)
        if not poly.is_empty:
            parts.append(poly)
    if not parts:
        return None
    shape = unary_union(parts)
    return shape if shape.is_valid else shape.buffer(0)


def packet_path_mask(names, buffer_m=6):
    """Local buffer around paths already drawn in other packets."""
    lines = []
    for name in names:
        path = DIST / f"{name}-buildings.json"
        if not path.exists():
            continue
        packet = json.loads(path.read_text(encoding="utf-8"))
        for kind, points in (packet.get("spaces") or {}).get("paths") or []:
            if kind == "path" and len(points) >= 2:
                lines.append(LineString(points))
    if not lines:
        return None
    mask = unary_union(lines).buffer(buffer_m)
    return mask if mask.is_valid else mask.buffer(0)


def prepare_window(pbf, area):
    """Outline, civic supporters, ponds and paths for one reserve window.

    Country parks stay a light fill: the relation outline and the paths that
    fall inside it. Wetland Park also keeps wetland, ponds and named hides.
    Stock leisure=park polygons, including Tin Shui Wai Park, are not copied.
    """
    import osmium
    outline_way = area.get("outline_way")
    outline_relation = area.get("outline_relation")
    boxes = [parse_box(text) for text in area["bboxes"]]
    west, south = min(item[0] for item in boxes), min(item[1] for item in boxes)
    east, north = max(item[2] for item in boxes), max(item[3] for item in boxes)
    frame = (west - 0.004, south - 0.004, east + 0.004, north + 0.004)
    relation_tags, member_ids, inner_ids = None, [], []
    if outline_relation:
        for obj in osmium.FileProcessor(str(pbf)).with_filter(osmium.filter.EntityFilter(osmium.osm.RELATION)):
            if int(obj.id) != int(outline_relation):
                continue
            relation_tags = tag_dict(obj.tags)
            member_ids = [int(member.ref) for member in obj.members if member.type == "w" and member.role == "outer"]
            inner_ids = [int(member.ref) for member in obj.members if member.type == "w" and member.role == "inner"]
            break
        if relation_tags is None or not member_ids:
            raise RuntimeError(f"OSM relation {outline_relation} was not in the Geofabrik extract")
    wanted_ways = set(member_ids) | set(inner_ids)
    if outline_way:
        wanted_ways.add(int(outline_way))
    stored = {}
    for obj in osmium.FileProcessor(str(pbf)).with_locations().with_filter(osmium.filter.EntityFilter(osmium.osm.WAY)):
        coords = _ring_coords(obj.nodes)
        if len(coords) < 2:
            continue
        if int(obj.id) not in wanted_ways and not _bbox_hits(coords, frame):
            continue
        stored[int(obj.id)] = (tag_dict(obj.tags), coords)
    if outline_way:
        if int(outline_way) not in stored:
            raise RuntimeError(f"OSM way {outline_way} was not in the Geofabrik extract")
        tags, coords = stored[int(outline_way)]
        if coords[0] != coords[-1]:
            coords = coords + [coords[0]]
        outline = Polygon(coords)
    else:
        tags = relation_tags
        outline = assemble_outers({ref: stored[ref][1] for ref in member_ids if ref in stored}, member_ids)
    if not outline.is_valid:
        outline = outline.buffer(0)
    # Inner rings are part of the mapped relation. Only the Kowloon-belt parks
    # cut them, so an earlier country-park rebuild keeps its published outline.
    if area.get("cut_inners") and inner_ids:
        missing = [ref for ref in inner_ids if ref not in stored]
        if missing:
            raise RuntimeError("Inner ways missing from the extract: " + ", ".join(map(str, missing)))
        holes = []
        for ref in inner_ids:
            coords = list(stored[ref][1])
            if len(coords) < 4:
                continue
            if coords[0] != coords[-1]:
                coords.append(coords[0])
            hole = Polygon(coords)
            if not hole.is_valid:
                hole = hole.buffer(0)
            if not hole.is_empty:
                holes.append(hole)
        if holes:
            outline = outline.difference(unary_union(holes))
            if not outline.is_valid:
                outline = outline.buffer(0)
            if outline.is_empty:
                raise RuntimeError(area["id"] + " outline was removed by inner rings")
    english = (tags.get("name:en") or "").strip()
    traditional = chinese_name(tags)
    simplified = simplified_name(tags, traditional)
    english, traditional, simplified = country_labels(area["id"], english, traditional, simplified)
    tags = dict(tags)
    tags["name:en"] = english
    tags["name:zh"] = traditional
    tags.pop("name:zh-Hans", None)
    expected = EXPECTED_LABELS[area["id"]]
    if (english, traditional, simplified) != expected:
        raise RuntimeError(f"{area['id']} labels {english!r} / {traditional!r} / {simplified!r} != {expected}")
    if "阿伯丁" in traditional + simplified:
        raise RuntimeError("Aberdeen must stay 香港仔")
    local = local_polygon_from_wgs(outline)
    if local is None or local.is_empty:
        raise RuntimeError(area["id"] + " outline did not project")
    for name in area.get("exclude_ground") or ():
        blocked = PACKET_BOXES[name]
        local = local.difference(blocked)
        if not local.is_valid:
            local = local.buffer(0)
    if local.is_empty:
        raise RuntimeError(area["id"] + " outline was removed by an exclude box")
    # Keep the WGS outline in step with the local cut (Ocean Park safety box).
    outline = to_wgs(local)
    if not outline.is_valid:
        outline = outline.buffer(0)
    profile = area.get("civic_profile")
    civic_re = WETLAND_CIVIC if profile == "wetland" else COUNTRY_CIVIC
    supporters, raw_areas, raw_paths = [], [], []
    seen = {"water": 0, "wetland": 0, "hide": 0, "paths": 0}
    for ident, (way_tags, coords) in stored.items():
        if ident == outline_way or ident in member_ids or ident == 25637587:
            # The outline is the reserve. Tin Shui Wai Park (way 25637587) stays
            # in the yuen-long packet and is not copied here.
            if way_tags.get("highway") not in PATH_WAYS:
                continue
        highway = way_tags.get("highway") or ""
        if highway in PATH_WAYS:
            if way_tags.get("tunnel") == "yes" or way_tags.get("indoor") == "yes" or way_tags.get("access") in ("no", "private"):
                continue
            if way_tags.get("area") == "yes" or len(coords) < 2:
                continue
            line = LineString(coords)
            if line.intersects(outline):
                raw_paths.append(line)
                seen["paths"] += 1
            continue
        closed = len(coords) >= 4 and coords[0] == coords[-1]
        if not closed:
            continue
        poly = Polygon(coords)
        if not poly.is_valid:
            poly = poly.buffer(0)
        if poly.is_empty or not outline.intersects(poly):
            continue
        overlap = outline.intersection(poly)
        if overlap.is_empty or overlap.area < poly.area * 0.4:
            continue
        name = way_tags.get("name:en") or way_tags.get("name") or ""
        amenity = way_tags.get("amenity") or ""
        # A named visitor building supports a Lands roof on a light fill too.
        # It is not drawn as extra ground unless this window keeps wetland and hides.
        if civic_re.search(name) or amenity in ("toilets", "ranger_station") or HIDE_NAME.search(name):
            local_support = local_polygon_from_wgs(overlap)
            if local_support is not None and not local_support.is_empty:
                supporters.append(local_support.buffer(4))
        if area.get("light_reserve"):
            continue
        kind = None
        if way_tags.get("natural") == "wetland":
            kind = "wetland"
        elif (way_tags.get("water") or "") == "pond" or (
                way_tags.get("natural") == "water" and (way_tags.get("water") or "") not in WATER_SKIP):
            kind = "water"
        elif HIDE_NAME.search(name):
            kind = "hide"
        if kind in ("wetland", "water", "hide"):
            raw_areas.append((kind, overlap))
            seen[kind] += 1
    avoid = [PACKET_BOXES[name] for name in area.get("avoid_label") or ()]
    if area.get("avoid_probe") == "cyberport":
        avoid.append(box(-1e9, -1e9, CYBER_SAFE_X, 1e9))
    label_geom = local
    for blocked in avoid:
        label_geom = label_geom.difference(blocked)
        if not label_geom.is_valid:
            label_geom = label_geom.buffer(0)
    if label_geom.is_empty:
        label_geom = local
    label_point = label_geom.representative_point()
    minx, miny, maxx, maxy = local.bounds
    if area.get("avoid_probe") == "cyberport":
        minx = max(minx, CYBER_SAFE_X)
    safe = None
    if area.get("window_clamp"):
        minx, miny, maxx, maxy = clamp_window(local.bounds, area["window_clamp"])
        safe = box(minx, miny, maxx, maxy)
        label_geom = local.intersection(safe)
        if not label_geom.is_valid:
            label_geom = label_geom.buffer(0)
        if label_geom.is_empty:
            raise RuntimeError(area["id"] + " label fell outside the lazy window")
        label_point = label_geom.representative_point()
    label = tuple(unmetres(label_point.x, label_point.y))
    corners = [[minx, miny], [maxx, miny], [minx, maxy], [maxx, maxy]]
    print(area["id"], "outline ha", round(local.area / 10000, 2),
          "afcd label", area.get("afcd_ha"), "supporters", len(supporters), seen,
          "window", [round(minx), round(miny), round(maxx), round(maxy)], flush=True)
    return dict(wgs=outline, local=local, tags=tags, label=label, corners=corners, safe=safe,
                supporters=supporters, raw_areas=raw_areas, raw_paths=raw_paths, seen=seen)


def clip_lines_local(lines, outline_local, mask):
    kept = []
    for line in lines:
        local = LineString([metres(point) for point in line.coords])
        if local.length < 18 or not outline_local.intersects(local):
            continue
        cut = local.intersection(outline_local)
        if mask is not None and not mask.is_empty and not cut.is_empty:
            try:
                cut = cut.difference(mask)
            except Exception:
                cut = cut.buffer(0).difference(mask.buffer(0))
        for part in explode(cut):
            if part.geom_type == "LineString" and part.length >= 18:
                kept.append(LineString([unmetres(x, z) for x, z in part.coords]))
    return kept


def scenery_from_window(pack, path_mask):
    frame = pack["wgs"]
    polygons = []
    for part in explode(frame):
        if part.geom_type == "Polygon" and not part.is_empty:
            polygons.append(("reserve", part))
    for kind, geom in pack["raw_areas"]:
        clipped = geom.intersection(frame) if not frame.covers(geom) else geom
        for part in explode(clipped):
            if part.geom_type == "Polygon" and not part.is_empty:
                polygons.append((kind, part))
    paths = [("path", line) for line in clip_lines_local(pack["raw_paths"], pack["local"], path_mask)]
    return dict(polygons=polygons, paths=paths, way_tags=pack["tags"], label=pack["label"],
                seen=pack["seen"], corners=pack["corners"])


def roofs_inside_outline(kept, outline):
    chosen = []
    for feature, poly in kept:
        if outline.covers(poly.centroid) or (
                outline.intersects(poly) and outline.intersection(poly).area >= poly.area * 0.5):
            chosen.append((feature, poly))
    return chosen


def supported_civic_roofs(kept, supporters, profile, extra_deny="", require_supporter=False):
    """Lands roofs whose own name, or a matching OSM name, is a visitor building.

    require_supporter keeps a roof only when it sits on a named OSM building.
    A Lands name that merely contains "country park" is not enough.
    """
    pattern = WETLAND_CIVIC if profile == "wetland" else COUNTRY_CIVIC
    deny = WETLAND_DENY if profile == "wetland" else COUNTRY_DENY
    if extra_deny:
        deny = re.compile(deny.pattern + "|" + extra_deny, re.I)
    chosen = []
    for feature, poly in kept:
        props = feature["properties"]
        blob = " ".join((
            props.get("BuildingNameEN") or "",
            props.get("BuildingNameTC") or "",
        ))
        if deny.search(blob):
            continue
        named = bool(pattern.search(blob))
        near_named = False
        if (not named) or require_supporter:
            for supporter in supporters:
                if not poly.intersects(supporter):
                    continue
                shared = poly.intersection(supporter).area
                if shared >= min(poly.area, max(supporter.area, 1)) * 0.35:
                    near_named = True
                    break
        if require_supporter:
            if near_named:
                chosen.append((feature, poly))
        elif named or near_named:
            chosen.append((feature, poly))
    print("civic roofs", [(round(poly.area, 1), (feature["properties"].get("BuildingNameEN") or "").strip())
                          for feature, poly in chosen], flush=True)
    return chosen


# Utility structures are not the slope. A service reservoir is not a water point.
SLOPE_DENY = re.compile(
    r"reservoir|配水庫|pump|substation|refuse|垃圾|toilet|ventilation|\btank\b|sewage",
    re.I)
# OSM suburb node. 半 U+534A, 山 U+5C71 in both scripts. 區 is not this label.
MID_LEVELS_LABEL = ("Mid-Levels", "\u534a\u5c71", "\u534a\u5c71")
# The garden only where the mapped polygon meets the strip. 動 U+52D5 / 动 U+52A8.
SLOPE_GARDEN = (
    "Hong Kong Zoological & Botanical Garden",
    "\u9999\u6e2f\u52d5\u690d\u7269\u516c\u5712",
    "\u9999\u6e2f\u52a8\u690d\u7269\u516c\u56ed",
)
SLOPE_PATHS = PATH_WAYS | {"elevator"}


def slope_clip(area):
    """Local strip along the centreline, then the published lazy-window clamp."""
    line = LineString(area["centerline"])
    if line.length < 80:
        raise RuntimeError(area["id"] + " centreline is too short")
    strip = line.buffer(area["half_width"], cap_style=2)
    clamp = area["window_clamp"]
    minx, miny, maxx, maxy = strip.bounds
    if "min_x" in clamp:
        minx = max(minx, clamp["min_x"])
    if "min_z" in clamp:
        miny = max(miny, clamp["min_z"])
    if "max_x" in clamp:
        maxx = min(maxx, clamp["max_x"])
    if "max_z" in clamp:
        maxy = min(maxy, clamp["max_z"])
    # Publish an integer lazy box that only shrinks the strip.
    minx, miny = math.ceil(minx), math.ceil(miny)
    maxx, maxy = math.floor(maxx), math.floor(maxy)
    window = box(minx, miny, maxx, maxy)
    clip = strip.intersection(window)
    if not clip.is_valid:
        clip = clip.buffer(0)
    if clip.is_empty or clip.area < 8000:
        raise RuntimeError(area["id"] + " slope corridor collapsed under window_clamp")
    return clip, (minx, miny, maxx, maxy)


def _local_polygon_from_outer(outer):
    coords = [(node.lon, node.lat) for node in outer if node.location.valid()]
    if len(coords) < 4:
        return None
    if coords[0] != coords[-1]:
        coords.append(coords[0])
    poly = Polygon([metres(point) for point in coords])
    if not poly.is_valid:
        poly = poly.buffer(0)
    if poly.is_empty or poly.geom_type != "Polygon":
        return None
    return poly


def prepare_slope(pbf, area):
    """Paths, parks and named-building footprints for the Mid-Levels strip.

    The place name is the OSM suburb. Roofs later have to sit on one of these
    named footprints. Paths already drawn in the harbour and Peak packets are
    not copied.
    """
    import osmium
    clip, window = slope_clip(area)
    minx, miny, maxx, maxy = window
    pad = 0.002
    # unmetres returns [lon, lat]. maxy is the south edge because z is south-positive.
    southwest = unmetres(minx, maxy)
    northeast = unmetres(maxx, miny)
    frame = (min(southwest[0], northeast[0]) - pad, min(southwest[1], northeast[1]) - pad,
             max(southwest[0], northeast[0]) + pad, max(southwest[1], northeast[1]) + pad)
    path_mask = packet_path_mask(area.get("clip_paths") or ())
    raw_paths, parks, supporters = [], [], []
    place = None
    for obj in osmium.FileProcessor(str(pbf)).with_areas().with_locations():
        tags = tag_dict(obj.tags)
        if obj.is_node():
            if tags.get("place") == "suburb" and (tags.get("name:en") or "").strip() == MID_LEVELS_LABEL[0]:
                location = obj.location
                if location.valid():
                    place = (tags, metres((location.lon, location.lat)))
            continue
        if obj.is_way():
            highway = tags.get("highway") or ""
            if highway not in SLOPE_PATHS:
                continue
            if tags.get("tunnel") == "yes" or tags.get("indoor") == "yes" or tags.get("access") in ("no", "private"):
                continue
            coords = [(node.lon, node.lat) for node in obj.nodes if node.location.valid()]
            if len(coords) < 2:
                continue
            if max(point[0] for point in coords) < frame[0] or min(point[0] for point in coords) > frame[2]:
                continue
            if max(point[1] for point in coords) < frame[1] or min(point[1] for point in coords) > frame[3]:
                continue
            local = LineString([metres(point) for point in coords])
            if local.length < 18 or not clip.intersects(local):
                continue
            cut = local.intersection(clip)
            if path_mask is not None and not cut.is_empty:
                try:
                    cut = cut.difference(path_mask)
                except Exception:
                    cut = cut.buffer(0).difference(path_mask.buffer(0))
            for part in explode(cut):
                if part.geom_type == "LineString" and part.length >= 18:
                    raw_paths.append((part.length, part.simplify(1.2), tags))
            continue
        if not obj.is_area():
            continue
        outers = list(obj.outer_rings())
        if not outers:
            continue
        sample = [(node.lon, node.lat) for node in outers[0] if node.location.valid()]
        if len(sample) < 4:
            continue
        if max(point[0] for point in sample) < frame[0] or min(point[0] for point in sample) > frame[2]:
            continue
        if max(point[1] for point in sample) < frame[1] or min(point[1] for point in sample) > frame[3]:
            continue
        local = _local_polygon_from_outer(outers[0])
        if local is None or not clip.intersects(local):
            continue
        building = tags.get("building") or ""
        named = (tags.get("name:en") or tags.get("name") or tags.get("name:zh") or "").strip()
        if building and building not in ("no", "roof") and named:
            blob = " ".join((
                tags.get("name:en") or "",
                tags.get("name") or "",
                tags.get("name:zh") or "",
                tags.get("name:zh-Hant") or "",
            ))
            if not SLOPE_DENY.search(blob):
                shared = clip.intersection(local)
                if not shared.is_empty and (
                        clip.covers(local.centroid) or shared.area >= local.area * 0.35):
                    supporters.append((local, blob))
        leisure = tags.get("leisure") or ""
        if leisure not in ("park", "garden"):
            continue
        shared = clip.intersection(local)
        for part in explode(shared):
            if part.geom_type != "Polygon" or part.is_empty:
                continue
            if not 200 <= part.area <= 250_000:
                continue
            parks.append((part, tags))
    if place is None:
        raise RuntimeError("OpenStreetMap has no Mid-Levels suburb node")
    tags, node = place
    english = (tags.get("name:en") or "").strip()
    traditional = chinese_name(tags)
    simplified = simplified_name(tags, traditional)
    if (english, traditional, simplified) != MID_LEVELS_LABEL:
        raise RuntimeError(
            "Mid-Levels labels %r / %r / %r != %r" % (english, traditional, simplified, MID_LEVELS_LABEL))
    for text in (traditional, simplified):
        if "\u5634" in text or "\u5f4e" in text or "\u5f2f" in text or "\u5340" in text:
            raise RuntimeError("Mid-Levels label used 嘴, 彎, 弯, or 區: " + text)
    if traditional != "\u534a\u5c71" or simplified != "\u534a\u5c71":
        raise RuntimeError("Mid-Levels must be 半山 in both scripts")
    raw_paths.sort(key=lambda item: item[0], reverse=True)
    if len(raw_paths) > 320:
        raw_paths = raw_paths[:320]
    if not raw_paths:
        raise RuntimeError("Mid-Levels strip kept no paths")
    node_point = Point(node)
    anchor = nearest_points(clip, node_point)[0]
    path_lines = [geom for _length, geom, _tags in raw_paths]
    nearest = min(path_lines, key=lambda geom: geom.distance(anchor))
    snapped = nearest.interpolate(nearest.project(anchor))
    if clip.buffer(2).covers(snapped):
        anchor = snapped
    label = [round(anchor.x), round(anchor.y)]
    corners = [(minx, miny), (maxx, miny), (minx, maxy), (maxx, maxy)]
    print(area["id"], "strip", [round(value) for value in window],
          "paths", len(raw_paths), "parks", len(parks), "named footprints", len(supporters),
          "label", label, "suburb", node, flush=True)
    return dict(clip=clip, window=window, paths=raw_paths, parks=parks, supporters=supporters,
                tags=tags, label=label, corners=corners, node=node)


def roofs_on_named(kept, supporters):
    """Lands roofs that sit on a named OSM building. Utilities stay out."""
    chosen = []
    for feature, poly in kept:
        props = feature["properties"]
        blob = " ".join((props.get("BuildingNameEN") or "", props.get("BuildingNameTC") or ""))
        if SLOPE_DENY.search(blob):
            continue
        for supporter, name in supporters:
            if not poly.intersects(supporter):
                continue
            shared = poly.intersection(supporter).area
            if shared >= min(poly.area, max(supporter.area, 1)) * 0.35:
                chosen.append((feature, poly))
                break
    print("slope roofs on named buildings",
          [(round(poly.area, 1), (feature["properties"].get("BuildingNameEN") or "").strip())
           for feature, poly in chosen], flush=True)
    return chosen


def _wgs_line(geom):
    return [unmetres(x, z) for x, z in geom.coords]


def _wgs_polygon(geom):
    return {
        "type": "Polygon",
        "coordinates": [
            _wgs_line(geom.exterior),
            *[_wgs_line(ring) for ring in geom.interiors],
        ],
    }


def slope_spaces(pack):
    prepared = []
    garden = None
    for geom, tags in pack["parks"]:
        english = (tags.get("name:en") or "").strip()
        traditional = chinese_name(tags)
        simplified = simplified_name(tags, traditional) if traditional else ""
        if english == SLOPE_GARDEN[0]:
            if (traditional, simplified) != SLOPE_GARDEN[1:]:
                raise RuntimeError(
                    "Botanical garden labels %r / %r != %r" % (traditional, simplified, SLOPE_GARDEN[1:]))
            if "\u52d5" not in traditional or "\u5712" not in traditional:
                raise RuntimeError("Botanical garden must keep 動 U+52D5 and 園 U+5712: " + traditional)
            if "\u52a8" not in simplified or "\u56ed" not in simplified:
                raise RuntimeError("Botanical garden zh-CN must keep 动 and 园: " + simplified)
            garden = (english, traditional, simplified)
        prepared.append({"type": "Feature", "properties": {"kind": "park"}, "geometry": _wgs_polygon(geom)})
    for _length, geom, _tags in pack["paths"]:
        prepared.append({"type": "Feature", "properties": {"kind": "path"},
                         "geometry": {"type": "LineString", "coordinates": _wgs_line(geom)}})
    order = {"park": 0, "path": 1}
    prepared.sort(key=lambda feature: order[feature["properties"]["kind"]])
    return public_spaces(prepared), garden


def slope_detail(place_hk, place_cn, garden, paths, roofs):
    """Finder copy. Paths and open space are mapped. Roofs are named survey footprints."""
    if paths < 1:
        raise RuntimeError("Mid-Levels detail needs a mapped path")
    if garden:
        english = ("Mapped paths cross the Mid-Levels slope above the harbour. "
                   "The Hong Kong Zoological and Botanical Garden meets this slope.")
        hk = "地圖上的小徑穿過海港以上的半山坡。香港動植物公園連接這段山坡。"
        cn = "地图上的小路穿过海港以上的半山坡。香港动植物公园连接这段山坡。"
        if place_hk not in hk or place_cn not in cn or garden[1] not in hk or garden[2] not in cn:
            raise RuntimeError("Mid-Levels detail dropped the sourced place or garden name")
    else:
        english = "Mapped paths cross the Mid-Levels slope above the harbour."
        hk = "地圖上的小徑穿過海港以上的半山坡。"
        cn = "地图上的小路穿过海港以上的半山坡。"
    if roofs:
        english = "Surveyed roofs stand on named buildings along this slope. " + english
        hk = "測量所得的屋頂位於這段山坡上有名稱的建築物。" + hk
        cn = "测绘屋顶位于这段山坡上有名称的建筑物。" + cn
    for text in (hk, cn):
        if "\u5634" in text or "\u5f4e" in text or "\u5f2f" in text:
            raise RuntimeError("Mid-Levels detail used 嘴, 彎, or 弯")
    if "\u534a\u5c71" not in hk or "\u534a\u5c71" not in cn:
        raise RuntimeError("Mid-Levels detail must say 半山 in both scripts")
    return english, hk, cn


def build(cache, only=None, pbf=None):
    cache.mkdir(parents=True, exist_ok=True)
    selected = [area for area in AREAS if not only or area["id"] in only]
    if only and len(selected) != len(set(only)):
        found = {area["id"] for area in selected}
        raise SystemExit("Unknown area id: " + ", ".join(sorted(set(only) - found)))
    marker = DIST / "territory-detail.js"
    merging = marker.exists() and bool(only)
    if marker.exists() and not only:
        raise SystemExit("Territory detail is already baked. Delete dist/territory-detail.js before running again.")
    for area in (selected if merging else AREAS):
        stale = DIST / f"{area['id']}-buildings.json"
        if stale.exists():
            stale.unlink()
    check = unmetres(*metres((114.2, 22.35)))
    if abs(check[0] - 114.2) > 1e-4 or abs(check[1] - 22.35) > 1e-4:
        raise RuntimeError("local grid inverse drifted")
    terrain = json.loads((DIST / "terrain-data.json").read_text(encoding="utf-8"))
    targets = unary_union([local_box(bbox).buffer(80) for area in selected for bbox in area["bboxes"]])
    print("indexing roofs already on the map", flush=True)
    shapes = existing_shapes(terrain, targets)
    tree = STRtree(shapes) if shapes else None
    fresh = []
    elevation_cells = base64.b64decode(terrain["cells"])
    signed = land_sign(terrain, elevation_cells)
    windows = [local_box(text) for text in WEST]
    published = published_points()
    stops = sight_points()
    messages = load_messages()
    ready, blurbs, notes, anchors, names = [], [], {}, [], []
    boundary = boundary_line()
    # Paths accepted by an earlier reserve in this run. Stops a shared country-park
    # boundary from being drawn twice. Existing packets are not rewritten.
    running_paths = None
    for area in selected:
        print("fetch", area["id"], flush=True)
        if area.get("north_of_boundary"):
            mask = unary_union([north_mask(bbox, boundary) for bbox in area["bboxes"]])
            mask = exclude_detached_bay_islands(mask, boundary, signed, terrain)
        elif area.get("clip_south"):
            mask = unary_union([hong_kong_mask(bbox, boundary) for bbox in area["bboxes"]])
        else:
            mask = None
        if area.get("osm_buildings"):
            features = osm_buildings(cache, area, mask)
        else:
            features = fetch_area(cache, area)
        active = STRtree(shapes + fresh) if shapes or fresh else None
        # A hard-clipped outline already keeps the sea and the housing out.
        shore_signed = (lambda x, z: 0) if area.get("hard_clip") else signed
        kept, shore_drops, overlap_drops = choose(features, area, active, shore_signed, windows if area.get("exclude") else [])
        if mask is not None:
            # choose() does not know the boundary. Drop anything still on the Hong Kong side.
            filtered = []
            for feature, poly in kept:
                if mask.contains(poly.centroid) or (mask.intersects(poly) and mask.intersection(poly).area >= poly.area * 0.5):
                    filtered.append((feature, poly))
            kept = filtered
        window_pack = None
        if area.get("hard_clip"):
            if pbf is None:
                raise RuntimeError(area["id"] + " needs the Geofabrik Hong Kong extract (--pbf)")
            window_pack = prepare_window(pbf, area)
            before = len(kept)
            kept = roofs_inside_outline(kept, window_pack["local"])
            kept = supported_civic_roofs(
                kept, window_pack["supporters"], area["civic_profile"], area.get("civic_deny") or "",
                require_supporter=bool(area.get("require_supporter")))
            safe = window_pack.get("safe")
            if safe is not None and kept:
                inside = [(feature, poly) for feature, poly in kept if safe.covers(poly)]
                print(area["id"], "roofs outside lazy window", len(kept) - len(inside), flush=True)
                kept = inside
            print(area["id"], "roofs outside outline or unnamed", before - len(kept), flush=True)
        elif area.get("sparse_civic"):
            kept = civic_roofs(kept)
        admin = None
        elements = None
        if area.get("shore_kinds"):
            elements, admin = read_hong_kong(cache, area)
        if admin is not None:
            # The admin polygon sits inside its bbox. Corners such as Siu Ho Wan are not Discovery Bay.
            roof_mask = lonlat_to_local(admin).buffer(3)
            before = len(kept)
            kept = [(feature, poly) for feature, poly in kept if roof_mask.covers(poly.centroid)]
            print(area["id"], "outside admin", before - len(kept), flush=True)
        slope_pack = None
        if area.get("slope_corridor"):
            if pbf is None:
                raise RuntimeError(area["id"] + " needs the Geofabrik Hong Kong extract (--pbf)")
            slope_pack = prepare_slope(pbf, area)
            before = len(kept)
            kept = roofs_on_named(kept, slope_pack["supporters"])
            window_box = box(*slope_pack["window"])
            kept = [(feature, poly) for feature, poly in kept if window_box.covers(poly)]
            print(area["id"], "roofs not on a named building or outside the strip", before - len(kept), flush=True)
        if len(kept) < area.get("min_roofs", 8):
            raise RuntimeError(f"{area['id']} kept {len(kept)} of {len(features)} (shore {shore_drops}, overlap {overlap_drops})")
        if area["id"] == "sai-sha":
            below = sum(1 for feature in features if (local_polygon(feature) is None or local_polygon(feature).area < area["min_area"]))
            east = sum(1 for _feature, poly in kept if unmetres(poly.centroid.x, poly.centroid.y)[0] > 114.255)
            needles = ("symphony bay", "sai sha villa", "zessa", "sai sha residences")
            estate_names = sorted({
                (feature["properties"].get("BuildingNameEN") or "").strip()
                for feature in features
                if any(needle in (feature["properties"].get("BuildingNameEN") or "").casefold() for needle in needles)
            })
            print("sai-sha lands", "fetched", len(features), "below_min_area", below,
                  "shore_drops", shore_drops, "overlap_drops", overlap_drops,
                  "kept", len(kept), "meshed_later", "east_of_114.255", east,
                  "min_area", area["min_area"], "optional_estate_names", estate_names, flush=True)
        if kept:
            tiles, count = bake([feature for feature, _poly in kept], terrain, min_south=None, minimum_area=area["min_area"] - 1)
        else:
            tiles, count = [], 0
        if admin is not None:
            clip = admin
        elif area.get("tight") or area.get("shore_kinds"):
            clip = unary_union([box(*parse_box(text)) for text in area["bboxes"]])
        else:
            clip = unary_union([box(*parse_box(text)).buffer(0.0004) for text in area["bboxes"]])
        if area.get("hard_clip"):
            masks = []
            occupied_paths = packet_path_mask(area.get("clip_paths") or ())
            if occupied_paths is not None:
                masks.append(occupied_paths)
            if running_paths is not None:
                masks.append(running_paths)
            path_mask = unary_union(masks) if masks else None
            mapped = scenery_from_window(window_pack, path_mask)
            spaces, prepared = reserve_spaces(mapped)
            accepted = [LineString([metres(point) for point in geom.coords]) for _kind, geom in mapped["paths"]]
            if accepted:
                added = unary_union(accepted).buffer(3)
                running_paths = added if running_paths is None else running_paths.union(added)
        elif area.get("scenery") == "reserve":
            if pbf is None:
                raise RuntimeError("Mai Po scenery needs the Geofabrik Hong Kong extract (--pbf)")
            mapped = map_reserve(pbf, area, mask)
            spaces, prepared = reserve_spaces(mapped)
            scenery_counts = {}
            for feature in prepared:
                kind = feature["properties"]["kind"]
                scenery_counts[kind] = scenery_counts.get(kind, 0) + 1
            print(area["id"], "scenery", scenery_counts, mapped["seen"], flush=True)
        elif area.get("slope_corridor"):
            spaces, slope_garden = slope_spaces(slope_pack)
            slope_pack["garden"] = slope_garden
            mapped = {"corners": slope_pack["corners"]}
        else:
            if elements is None:
                elements = osm_for(cache, area)
            osm_elements = elements
            if area["id"] == "sai-sha":
                present = {element.get("id") for element in osm_elements}
                watched = (
                    (21109028, "Sai Sha relation"),
                    (21109027, "GO PARK Sai Sha relation"),
                    (1288601416, "GO PARK Sports"),
                    (1375142912, "GO PARK AQUA"),
                    (207475606, "Nai Chung Pier"),
                    (1187194540, "Nai Chung Sitting-out Area"),
                    (1375449025, "Tseng Tau Village Sitting-out Area"),
                )
                for ident, label in watched:
                    print("extract", label, ident, "carried" if ident in present else "ABSENT", flush=True)
            mapped = map_features(
                elements, clip, shore_kinds=bool(area.get("shore_kinds")),
                trim=bool(area.get("shore_kinds") or area.get("beaches")),
                beaches=bool(area.get("beaches") or area.get("shore_kinds")),
                drop_floating_piers=bool(area.get("drop_floating_piers")))
            if area.get("tight"):
                mapped = clip_mapped(mapped, clip)
            spaces, _prepared = spaces_from(mapped, park_min=area.get("park_min", 200),
                                            grounds_max=GROUNDS_CAP if area.get("shore_kinds") else 250_000,
                                            beach_max=area.get("beach_cap", BEACH_CAP))
            spaces = clip_spaces(spaces, mask)
        counts = count_spaces(spaces)
        if area.get("hard_clip"):
            for key, kind in (("reserves", "reserve"), ("wetland", "wetland"), ("water", "water"), ("hides", "hide")):
                counts[key] = sum(1 for got, _rings in spaces["areas"] if got == kind)
        centroids = roof_centroids(kept)
        fresh.extend(poly for _feature, poly in kept)
        extra_points = []
        if area.get("sight"):
            extra_points.extend(stops[area["sight"]].values())
        if area.get("anchor") and area["anchor"][0] != -1:
            extra_points.append(area["anchor"])
        if area["id"] == "tung-ping-chau":
            extra_points.append([23525, -12158])
        places = []
        if area.get("slope_corridor"):
            english, traditional, simplified = MID_LEVELS_LABEL
            names.append([english, traditional, simplified])
            detail = slope_detail(traditional, simplified, slope_pack.get("garden"), counts["paths"], count)
            point = slope_pack["label"]
            places.append(dict(name=english, group=area["group"], point=point, bearing=area["bearing"], tilt=48,
                               detailZoom=area["detail_zoom"], detail=detail[0], hk=detail[1], cn=detail[2]))
            extra_points.append(point)
            extra_points.extend(slope_pack["corners"])
        elif area.get("way_place") or area.get("relation_place"):
            tags = mapped["way_tags"]
            english = (tags.get("name:en") or "").strip()
            traditional = chinese_name(tags)
            source_id = area.get("way_place") or area.get("relation_place")
            if not english or not traditional:
                raise ValueError("OpenStreetMap feature %s is missing a sourced name" % source_id)
            simplified = simplified_name(tags, traditional)
            english, traditional, simplified = country_labels(area["id"], english, traditional, simplified)
            expected = EXPECTED_LABELS.get(area["id"])
            if expected and (english, traditional, simplified) != expected:
                raise RuntimeError(f"{area['id']} labels changed after the outline check")
            names.append([english, traditional, simplified])
            node_point = metres(mapped["label"])
            if centroids and closest(node_point, centroids) > 850:
                if area.get("label_nearest_roof"):
                    centre = min(centroids, key=lambda item: math.hypot(node_point[0] - item.x, node_point[1] - item.y))
                    node_point = [round(centre.x), round(centre.y)]
                else:
                    node_point = median_point(centroids)
            if area["id"] == "wetland-park":
                # Two labels only: OSM outline about 52.7 ha, AFCD special-area label 61 ha.
                base = (f"Surveyed roofs stand beside the wetland and ponds of {english}. The mapped outline is about 52.7 ha. The AFCD special-area label is 61 ha.",
                        f"測量所得的屋頂位於{traditional}的濕地和池塘旁。地圖輪廓約 52.7 公頃。漁農自然護理署的特別地區標示為 61 公頃。",
                        f"测绘屋顶位于{simplified}的湿地和池塘旁。地图轮廓约 52.7 公顷。渔农自然护理署的特别地区标示为 61 公顷。")
            elif area["id"] == "kiu-tsui":
                # AFCD: the tombolo connects Sharp Island and Kiu Tau only at low tide.
                # https://www.afcd.gov.hk/english/country/cou_vis/cou_vis_cou/cou_vis_cou_kt/cou_vis_cou_kt.html
                # Educational context only; no tide forecast or route status from this dataset.
                base = ("The tombolo between Sharp Island and Kiu Tau is exposed only at low tide. This map does not show live tide or crossing conditions.",
                        "連接橋咀洲與橋頭的連島沙洲只在低潮時露出水面。本地圖不顯示即時潮汐或通行情況。",
                        "连接桥咀洲与桥头的连岛沙洲只在低潮时露出水面。本地图不显示实时潮汐或通行情况。")
            elif area.get("light_reserve") and count == 0:
                base = (f"Mapped paths cross {english}.",
                        f"地圖上的小徑穿過{traditional}。",
                        f"地图上的小路穿过{simplified}。")
            elif area.get("light_reserve"):
                base = (f"Surveyed roofs stand inside {english}.",
                        f"測量所得的屋頂位於{traditional}內。",
                        f"测绘屋顶位于{simplified}内。")
            else:
                base = (f"Surveyed roofs stand beside the ponds and wetland of {english}.",
                        f"測量所得的屋頂位於{traditional}的池塘和濕地旁。",
                        f"测绘屋顶位于{simplified}的池塘和湿地旁。")
            detail = with_extras(base, counts["paths"], counts["piers"])
            places.append(dict(name=english, group=area["group"], point=node_point, bearing=area.get("bearing", 20),
                               tilt=48, detailZoom=area.get("detail_zoom", 5.2), detail=detail[0],
                               hk=detail[1], cn=detail[2]))
            if area.get("civic_profile") == "country":
                places[-1].update(tilt=area.get("camera_tilt", 73),
                                  groundMetres=park_marker_metres(terrain, elevation_cells, node_point))
            if "orbit_view" in area:
                places[-1]["orbitView"] = area["orbit_view"]
            extra_points.append(node_point)
            if mapped.get("corners"):
                extra_points.extend(mapped["corners"])
            else:
                extra_points.extend(metres(tuple(corner)) for corner in area.get("corners") or [])
        elif area.get("label_specs"):
            places, place_points, place_names = exact_place_entries(area, elements, centroids, counts, mask)
            extra_points.extend(place_points)
            names.extend(place_names)
        elif area.get("osm_places"):
            places, place_points, place_names = place_entries(area, mapped, centroids, counts)
            extra_points.extend(place_points)
            names.extend(place_names)
        elif area.get("place") or area.get("osm_place"):
            node_point = None
            if area.get("estate_char"):
                english, hk, cn, lon, lat = estate_from_extract(osm_elements, area["estate_char"])
                if english != area["place"]:
                    raise ValueError(english + " does not match the packet place name")
                node_point = metres((lon, lat))
                if closest(node_point, centroids) > 850:
                    raise ValueError(english + " is too far from the surveyed roofs")
                names.append([english, hk, cn])
            elif area.get("place_node"):
                english, hk, cn, lon, lat = suburb_from_extract(osm_elements, area["place_node"], area["place"])
                node_point = metres((lon, lat))
                if closest(node_point, centroids) > 850:
                    raise ValueError(english + " is too far from the surveyed roofs")
                names.append([english, hk, cn])
            elif area.get("osm_place"):
                choices = find_named(mapped, area["osm_place"])
                centre = Point(*median_point(centroids))
                english, hk, cn, lon, lat = min(choices, key=lambda row: centre.distance(Point(metres((row[3], row[4])))))
                node_point = metres((lon, lat))
                # The named place can sit at the edge of a long roadside window. Judge it from the nearest roof.
                if closest(node_point, centroids) > 900:
                    raise ValueError(area["osm_place"] + " is too far from the surveyed roofs")
                if area["id"] == "discovery-bay" and (hk != "愉景灣" or cn != "愉景湾"):
                    raise RuntimeError(f"Discovery Bay names must be 愉景灣 / 愉景湾, got {hk} / {cn}")
                if area["id"] == "mui-wo" and (hk != "梅窩" or cn != "梅窝"):
                    raise RuntimeError(f"Mui Wo names must be 梅窩 / 梅窝, got {hk} / {cn}")
                names.append([english, hk, cn])
            else:
                english = area["place"]
                hk, cn = glossary(messages, english)
            base = None
            if area["id"] == "hung-shui-kiu" and mapped["light_rail"]:
                base = (f"Surveyed roofs stand beside the Light Rail and the mapped roads in {english}.",
                        f"測量所得的屋頂位於{hk}的輕鐵和地圖上的道路旁。",
                        f"测绘屋顶位于{cn}的轻铁和地图上的道路旁。")
            if area["id"] == "sham-tseng" and mapped["roads"]:
                road_en, road_hk, road_cn = min(mapped["roads"], key=lambda row: (0 if "Sham Tseng" in row[0] or "深井" in row[1] else 1, len(row[0])))
                base = (f"Surveyed roofs stand beside {road_en}.", f"測量所得的屋頂位於{road_hk}旁。", f"测绘屋顶位于{road_cn}旁。")
            if area["id"] == "lamma":
                villages = []
                for village in ("Yung Shue Wan", "Sok Kwu Wan"):
                    rows = [row for row in mapped["places"] if row[0].casefold() == village.casefold()]
                    if rows:
                        villages.append(min(rows, key=lambda row: Point(*median_point(centroids)).distance(Point(metres((row[3], row[4]))))))
                if len(villages) == 2:
                    base = (f"Surveyed roofs and mapped paths fill {villages[0][0]} and {villages[1][0]}.",
                            f"測量所得的屋頂和地圖上的小徑覆蓋{villages[0][1]}和{villages[1][1]}。",
                            f"测绘屋顶和地图上的小路覆盖{villages[0][2]}和{villages[1][2]}。")
                    for village in villages:
                        if village[0] != "Lamma Island":
                            names.append(village[:3])
                elif len(villages) == 1:
                    base = (f"Surveyed roofs and mapped paths fill {villages[0][0]}.",
                            f"測量所得的屋頂和地圖上的小徑覆蓋{villages[0][1]}。",
                            f"测绘屋顶和地图上的小路覆盖{villages[0][2]}。")
            if base is None:
                base = fill_sentence(english, hk, cn)
            detail = with_extras(base, counts["paths"], counts["piers"])
            published_point = published.get(english)
            if node_point is not None:
                point = node_point
            elif published_point and closest(published_point, centroids) <= 850:
                point = published_point
            else:
                point = median_point(centroids)
            places.append(dict(name=english, group=area["group"], point=point, bearing=area["bearing"], tilt=48,
                               detailZoom=area.get("detail_zoom", 4.6), detail=detail[0], hk=detail[1], cn=detail[2]))
            extra_points.append(point)
            if area["id"] == "lamma":
                for village in ("Sok Kwu Wan",):
                    rows = [row for row in mapped["places"] if row[0].casefold() == village.casefold()]
                    if not rows:
                        continue
                    row = rows[0]
                    village_point = metres((row[3], row[4]))
                    if closest(village_point, centroids) > 500:
                        continue
                    village_detail = with_extras(fill_sentence(row[0], row[1], row[2]), counts["paths"], 0)
                    places.append(dict(name=row[0], group="Outlying islands", point=village_point, bearing=30, tilt=48,
                                       detailZoom=5.4, detail=village_detail[0], hk=village_detail[1], cn=village_detail[2]))
                    names.append(row[:3])
                    extra_points.append(village_point)
        survey_bounds = bounds_of(tiles, extra_points)
        blocked = hits_probe(survey_bounds)
        if blocked:
            raise RuntimeError(f"{area['id']} bounds collide with existing district probes: {blocked}")
        urban = hits_cameras(survey_bounds, area.get("avoid_cameras") or ())
        if urban:
            raise RuntimeError(f"{area['id']} lazy window meets urban cameras: {urban}")
        anchor_point = None
        anchor_radius = 800
        if area.get("sight") == "the-peak":
            anchor_point, anchor_radius = stops["the-peak"]["tower"], 420
        elif area.get("sight") == "ocean-park":
            a, b = stops["ocean-park"]["waterfront"], stops["ocean-park"]["summit"]
            anchor_point, anchor_radius = [round((a[0] + b[0]) / 2), round((a[1] + b[1]) / 2)], 900
        elif area.get("sight") == "ngong-ping":
            anchor_point, anchor_radius = stops["ngong-ping"]["buddha"], 450
        elif area["id"] == "lo-wu":
            anchor_point, anchor_radius = [-9380, -10298], 1100
        elif area.get("anchor") and area["anchor"][0] != -1:
            anchor_point = list(area["anchor"])
        elif area["id"] == "tung-ping-chau":
            anchor_point = [23525, -12158]
        if anchor_point:
            anchors.append(dict(survey=area["id"], point=anchor_point, radius=anchor_radius))
        if area.get("sight") and counts["paths"] >= 3 and count >= 15:
            blurbs.append(area["sight"])
        fallback = sum(1 for feature, _poly in kept if feature["properties"].get("IllustrativeExtrusion"))
        ready.append(dict(area=area, tiles=tiles, count=count, spaces=spaces, counts=counts, bounds=survey_bounds,
                          places=places, kept=kept, mapped=mapped, fallback=fallback))
        if centroids:
            xs = [centre.x for centre in centroids]
            zs = [centre.y for centre in centroids]
            print(area["id"], "coords", round(min(xs)), round(max(xs)), round(min(zs)), round(max(zs)), flush=True)
        print(area["id"], count, "roofs", "fallback", fallback, "kept", len(kept),
              "shore_drops", shore_drops, "overlap_drops", overlap_drops,
              "floating_piers_dropped", mapped.get("floating_piers_dropped", 0),
              counts, "places", [place["name"] for place in places], "bounds", survey_bounds, flush=True)

    append_rows = []
    for item in ready:
        for place in item["places"]:
            append_rows.append([place["detail"], place["hk"], place["cn"]])
    for english, hk, cn in names:
        if english.casefold() not in message_keys(messages):
            append_rows.append([english, hk, cn])
    if any(item["area"]["id"] == "lo-wu" and item["count"] >= 15 for item in ready):
        old, addition, hk_add, cn_add = LO_WU_NOTE
        hk, cn = glossary(messages, old)
        notes["Lo Wu"] = old + addition
        replace_message(old, (notes["Lo Wu"], hk + hk_add, cn + cn_add))
        extend_text(DIST / "outdoors.js", old, addition)
    if any(item["area"]["id"] == "shenzhen-lo-wu" and item["count"] >= 8 for item in ready):
        old, addition, hk_add, cn_add = SHENZHEN_NOTE
        hk, cn = glossary(load_messages(), old)
        notes["Lo Wu"] = old + addition
        replace_message(old, (notes["Lo Wu"], hk + hk_add, cn + cn_add))
        extend_text(DIST / "outdoors.js", old, addition)
    for sight in blurbs:
        old, addition, hk_add, cn_add = BLURBS[sight]
        hk, cn = glossary(load_messages(), old)
        replace_message(old, (old + addition, hk + hk_add, cn + cn_add))
        extend_text(DIST / "sights.js", old, addition)
    append_messages(append_rows)
    for item in ready:
        area = item["area"]
        packet = {"source": packet_source(area), "spacesSource": OSM,
                  "tiles": item["tiles"], "chart": shatin_paths(item["tiles"], max_south=None), "spaces": item["spaces"]}
        if area["id"] == "shenzhen-meisha":
            from bake_meisha_ground import ground_packet
            packet["ground"] = ground_packet(cache, terrain)
            item["counts"]["groundBounds"] = packet["ground"]["frame"]
        (DIST / f"{area['id']}-buildings.json").write_text(
            json.dumps(packet, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    lo_wu = next((item for item in ready if item["area"]["id"] == "lo-wu"), None)
    picks = lo_wu_names(lo_wu["kept"], load_messages()) if lo_wu else []

    def merge_names(payload):
        current = list(payload["landmarks"].get("LOW") or [])
        for pick in picks:
            if any(item["hk"] == pick["hk"] or item["en"].casefold() == pick["en"].casefold() for item in current):
                continue
            if math.hypot(pick["point"][0] + 9380, pick["point"][1] + 10298) > 502:
                continue
            current.append(pick)
        payload["landmarks"]["LOW"] = current[:8]

    if picks:
        patch_const(DIST / "station-areas.js", "HarbourStationAreas", merge_names)
    new_surveys = [dict(name=item["area"]["id"], bounds=item["bounds"], roofs=item["count"], **item["counts"]) for item in ready]
    new_places = [place for item in ready for place in item["places"]]
    if merging:
        payload = json.JSONDecoder().raw_decode(marker.read_text(encoding="utf-8").split("const HarbourTerritoryDetail=", 1)[1])[0]
        ids = {item["area"]["id"] for item in ready}
        place_names = {place["name"] for place in new_places}
        # Some entries (such as EdUHK) come from a separate baker. Retain their positions.
        replacements = {row["name"]: row for row in new_surveys}
        payload["surveys"] = [replacements.pop(row["name"], row) for row in payload["surveys"]]
        payload["surveys"].extend(replacements.values())
        payload["places"] = [row for row in payload["places"] if row["name"] not in place_names] + new_places
        payload["anchors"] = [row for row in payload.get("anchors") or [] if row["survey"] not in ids] + anchors
        payload["notes"] = {**(payload.get("notes") or {}), **notes}
        payload["skipped"]["victoriaHarbour"] = SKIPPED_HARBOUR
    else:
        payload = {
            "surveys": new_surveys,
            "places": new_places,
            "notes": notes,
            "blurbs": blurbs,
            "anchors": anchors,
            "loWuNames": len(picks),
            "skipped": {
                "victoriaHarbour": SKIPPED_HARBOUR,
                "bus": "Franchised bus routes are not baked. A route guide would be a new subsystem, and no route list is invented. Simulated buses already follow OpenStreetMap roads.",
                "unmodelledKaito": "Kaito crossings are not added unless both ends are already berths in this harbour model.",
            },
        }
    marker.write_text("const HarbourTerritoryDetail=" + json.dumps(payload, ensure_ascii=False, separators=(",", ":"))
                      + ";\nif(typeof module!=='undefined')module.exports=HarbourTerritoryDetail;\n", encoding="utf-8")
    print(json.dumps({"roofs": {item["area"]["id"]: item["count"] for item in ready},
                      "fallback": {item["area"]["id"]: item["fallback"] for item in ready},
                      "bounds": {item["area"]["id"]: item["bounds"] for item in ready},
                      "places": [place["name"] for place in payload["places"]],
                      "blurbs": blurbs, "loWuNames": payload["loWuNames"]}, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, default=Path("/tmp/harbour-detail-cache"))
    parser.add_argument("--only", default="", help="Comma-separated area ids. Keeps packets that are already baked.")
    parser.add_argument("--pbf", type=Path, default=None, help="Geofabrik Hong Kong extract for reserve scenery")
    args = parser.parse_args()
    only = [part.strip() for part in args.only.split(",") if part.strip()]
    build(args.cache, only or None, args.pbf)
