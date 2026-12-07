# Hong Kong tunnel guides

The map covers the Transport Department's 24 government road tunnels and the private Discovery Bay Tunnel. The Western Harbour Crossing uses its existing two portal models. The other 24 road guides add 55 close-ups. Shing Mun has four because an open valley separates its two tunnel sections. Central Kowloon Bypass follows the department's two named sections.

| Victoria Harbour passenger railway | Stations framing the mapped crossing |
| --- | --- |
| Tsuen Wan Line | Tsim Sha Tsui – Admiralty |
| Tseung Kwan O Line | Yau Tong – Quarry Bay |
| Tung Chung Line and Airport Express | Kowloon – Hong Kong |
| East Rail Line | Hung Hom – Exhibition Centre |

## Reading the map

Gold dashes follow covered road alignments. Rectangles mark clusters of public-facing road entrances. Blue dashes follow one mapped passenger track through each rail corridor, and circles mark its station ends. These annotations project onto the map surface in 2D and 3D. They describe the horizontal route. Tunnel depths, internal layouts, construction profiles and surveyed clearances are outside the model.

The portal centres and directions come from the mapped transition between road cover and the adjoining approach. Named sections which meet underground share a continuous alignment. There is no entrance at that join. The Central–Wan Chai Bypass meets the covered Island Eastern Corridor at its eastern portal. Its guide stops at the named bore mouth. The street-side reconstruction uses the registered carriageway widths, arches, daylight screens and retaining walls. Heights, finishes, terrain at the entrances and small fixtures are illustrative. A common front screen spans the carriageways at Hung Hom, and the Central Bypass portal has a planted hood. The roof geometry and ornament at an individual bore may differ from the actual location.

## Geometry and sources

Run `python bake_hk_tunnels.py` from the repository to regenerate `dist/tunnel-guide-data.js` using the shipped road and MTR packets. The bake selects connected covered roads and identifies daylight approaches. The railway paths use a continuous passenger track between the nearest mapped station positions. Coordinates use metres east and south in the shared map frame. The road model callbacks emit `[east, height above the local approach, south]` vertices to the existing park renderer.

- [Transport Department tunnel inventory](https://www.td.gov.hk/en/transport_in_hong_kong/tunnels_and_bridges_n/intro/index.html) and [official location maps and exterior photographs](https://www.td.gov.hk/en/transport_in_hong_kong/tunnels_and_bridges_n/location_map/index_t.html)
- [Highways Department road tunnel factsheet](https://www.hyd.gov.hk/en/information_corner/hyd_factsheets/doc/e_Road_Tunnels_of_HK.pdf) and [Central–Wan Chai Bypass factsheet](https://www.hyd.gov.hk/en/information_corner/hyd_factsheets/doc/e_bypass.pdf)
- [Transport Department commissioning notice for Route 6](https://www.info.gov.hk/gia/general/202611/27/P2026112700189.htm)
- [MTR system map](https://www.mtr.com.hk/en/customer/services/system_map.html) and [East Rail's fourth cross-harbour railway](https://www.mtr.com.hk/archive/corporate/en/press_release/PR-22-030-E.pdf)
- [Mapped roads and tracks © OpenStreetMap contributors, ODbL](https://www.openstreetmap.org/copyright). The geometry comes from the Explorer's existing OSM road and MTR map data.
