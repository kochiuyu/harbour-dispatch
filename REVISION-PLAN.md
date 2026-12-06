# Harbour Dispatch revision plan

Hand-off notes for later map and teaching-simulation work on [kochiuyu/harbour-dispatch](https://github.com/kochiuyu/harbour-dispatch). The live site is [Harbour Dispatch](https://kochiuyu.github.io/harbour-dispatch/).

Written 6 December 2026, Hong Kong time (UTC+8), after the planned teaching-sim map queue landed. This file is the revision plan. The [README](README.md) describes what the live simulator already does; it is not a backlog.

## Status at the time of writing

Live desk cache-bust: `dist/?v=20c534082ec1`. `main` and `gh-pages` were both at `f75c45d8dcc3aac08620948cc4432dbef295835e`.

The seven-item teaching-sim map queue is done and live (pull requests #28–#37). Teaching overlays exist on the map but stay off until a lecturer turns them on. They are not used by Story or profit play. Full teaching modules (vertiport network, light show, shared corridor, siting studio, time-critical delivery, over-land routing score, hill-fire drones, mountain-rescue eVTOL) are not built.

Agreed, not yet on `main` when this file was first drafted: rename the user-visible toggle and finder group from “What-if overlays” to **Teaching overlays** (Traditional Chinese 教學疊加, Simplified Chinese 教学叠加). Keep on-map item labels as “What-if …” / 假設… / 假设… so the marks stay clearly illustrative.

## Hard rules

- This repository is the simulation itself, not the DOTE5891 companion site. Do not edit `kochiuyu/lae-companion`, evidence pages, or the glossary from here.
- Add no unsourced geography, infrastructure, or operational claims. Prefer the project’s existing cited sources: OpenStreetMap, [MTR open data](https://data.gov.hk/en-data/dataset/mtr-data-routes-fares-barrier-free-facilities), the Lands Department building survey on CSDI, and AFCD public names and areas as labels only.
- Simulated traffic, aircraft movements, and timings that the site already marks as illustrative must stay labelled that way.
- Do not treat Harbour Dispatch as official facts. Do not conflate it with the Regulatory Sandbox, Sandbox X, Cap. 448G, or the HK$350 billion Our Hong Kong Foundation 2050 projection.
- Every show box, corridor, pad, and landing site stays a labelled illustration: not an official, approved, or planned site, and not official FSD, AFCD, or Government Flying Service practice.
- Use Hong Kong time (UTC+8) in notes and dates.
- Propose changes as previews or diffs first. Do not push to GitHub, change repository settings, or touch publish workflows until the owner explicitly says “commit” for that specific change.
- Teaching work stays on the one existing map (mode overlays only). Do not fork the map.

## How the live site is published

GitHub Pages is served from the `gh-pages` branch (site root `/`), not automatically from `main`. This repository has no `.github/workflows` of its own. Tests are `node --test tests/*.cjs`. After code changes, run `python build_offline.py` and mint a fresh root `dist/?v=` cache-bust (sha256 hex of the relevant bytes, first 12 characters). Packet content hashes in the manifest are sha256 hex of the file bytes, first 12 characters, not git blob SHAs. The root cache-bust need not appear as a string inside `dist/index.html`; asset `?v=` hashes there must match those file hashes.

When a preview is approved to publish:

1. Rebase-merge the named pull request with the head SHA pinned when GitHub reports it rebaseable. If it is not rebaseable after a merge-up commit, squash-merge instead so `main` stays linear. Do not force-push `main`.
2. Fast-forward `gh-pages` only when `gh api repos/kochiuyu/harbour-dispatch/compare/gh-pages...main` shows `ahead_by` 1 and `behind_by` 0. Update the ref with `force=false`. Do not force-push `gh-pages`.
3. Confirm the Pages deployment on `gh-pages` and that the live desk serves the new `dist/?v=` value.

Feature branches that fall behind `main` should merge `main` in (a merge commit). Do not rebase already-pushed commits and do not force-push. Keep both sides’ assets, mint a fresh root cache-bust, run tests, and stop. Do not merge or touch `gh-pages` until the owner says to publish that change.

## Repository layout (short)

- Playable assets live under `dist/`. Local preview: `python -m http.server 8000` from the repository root, then open `http://localhost:8000/dist/`.
- Internationalization is in `dist/zh.js` (Traditional Chinese for Hong Kong and Simplified Chinese). Keep the three languages consistent.
- Lazy district packets are `dist/*-buildings.json`, listed in `dist/territory-detail.js` (`HarbourTerritoryDetail`).
- `bake_detail.py` refuses to run twice in the same tree: delete `dist/territory-detail.js` before a rebuild that needs that step.
- Coordinate origin: EPSG:2326 metres relative to (114.2045, 22.4352); *z* is south-positive. A simple equirectangular lon/lat conversion is only approximate for water/land probes. Use area totals and multi-part patterns, not a single borderline probe.
- Cameras: 2D, external 3D (WebGL orbit), and first person. Lazy-load clearance is against camera squares (centre ± 5000/`detailZoom`, the same radius `loadDistrictsNear` uses), not merely overlapping town or park survey boxes.
- `HarbourOutdoors` is built at runtime by loading `territory-detail.js` then `outdoors.js` in the same VM, so a new park or place can appear in `outdoors.places` without editing `outdoors.js` if the place is in `territory-detail.js`.
- If Overpass is flaky, use the repository’s pinned extract `hong-kong-261203` (Geofabrik Hong Kong extract dated 3 December 2026) rather than inventing geometry.
- Lands Department footprints do not cover Shenzhen. Shenzhen roofs are OpenStreetMap `building=*` only. Roof vertices for far-west Shenzhen are int16 metres.
- Country parks and Hong Kong Wetland Park must not be ingested as ordinary parks: they are `reserve` fills, with no forest mesh. The stored outline may be the full OSM relation while the lazy window is smaller. Labels and official areas follow AFCD as at 1 March 2024. Report the shoelace area (inner rings subtracted) against that figure. An OSM-versus-AFCD hectare gap is acceptable and must be reported, not “fixed” by inventing a tighter unsourced clip. Path cap is 320. Roofs only if Lands footprints sit on a named OSM building inside the park (or, for the Mid-Levels strip, on a named OSM building not already drawn). Finder names are the full official country-park names, always paired with 郊野公園 / 郊野公园.
- OSM `boundary=national_park` relations (operator AFCD) are the sourced country-park outlines. Some OSM names still use 部份; `country_labels()` must correct that to 部分.
- Outside the harbour core, the terrain grid is Mapzen terrarium (SRTM). South-coast DEM needle repair is already live (`terrain_spikes.py` / `repair_dem_spikes`, also called from `bake_north.py` before the reservoir rule).

## Completed teaching-sim map queue (live)

All seven items are on the live site as of 6 December 2026, Hong Kong time. Do not re-open them unless the owner asks for a fix.

1. South-island 3D terrain mesh — pull request #28. Ocean Park to Stanley, including the former wall near Round Island and spikes such as Chung Hom Kok. Flight labs may use this coast because the mesh is fixed, but do not invent official pads.
2. Harbour building envelopes and heights — pull request #29. Central, Admiralty, Wan Chai, Tsim Sha Tsui, West Kowloon, and Kai Tak envelopes; no invented vertiports.
3. Harbour waterfront edges — already live before the queue (pull requests #25 and #26). Central and Western Promenade and the Tsim Sha Tsui waterfront around Avenue of Stars. Skip unless a defect appears.
4. Kai Tak and West Kowloon as siting parcels — pull request #30. Clearer parcel shape, land take, and obstacle height for illustrative siting comparisons.
5. Remaining country-park outlines and trails — pull requests #27 and #31–#35. Hong Kong Island and New Territories parks in the planned remaining list are live through Robin’s Nest, plus Lantau South, Lantau North, and Lantau North (Extension). Pat Sin Leng was correctly left out. No invented fire breaks, water points, or official pads. OSM-versus-AFCD area gaps were reported and the official OSM relations were kept (see the table below).
6. Light inland slope corridor — pull request #36. Mid-Levels (chosen over Wan Chai and Tsim Sha Tsui): a 120 m half-width path-and-garden-corner strip, not a new dense district packet. Named Lands roofs on the strip were already in the Central packet. Packet `mid-levels-buildings.json`, window `[-5546, 17150, -5030, 17610]`. Finder: Mid-Levels / 半山 / 半山.
7. Mode overlays on the one map — pull request #37. Implementation lives in `dist/what-if.js` (`HarbourWhatIf`): three show boxes, two corridors, four pads; off by default (`data-what-if="false"`); toggle beside Pause scenery; remembered in `localStorage` key `harbour.whatif.overlays`. Choosing a place under the finder group turns the layer on and moves the existing camera. 2D draws SVG `#what-if-layer`; 3D and first-person use `HarbourWhatIf.drawRelief` and `layoutLabels` from `harbour-orbit.js`. `build_offline.py` inlines `what-if.js` before `harbour-orbit.js` and `play.js`. Tests: `tests/what-if.cjs`.

Overlay geography (all labelled illustrations):

- **Water** frames the existing illustrative Science Park–Ma On Shan Promenade crossing (corridor clipped from flight `ma` samples; home / ma / tai pads stay outside the box).
- **Mid-Levels** uses the published window and a corridor clipped from the published centerline, plus harbour-side and inland pads on the clipped ends.
- **South coast** is a flight-lab box around Ocean Park and Stanley (margin 220 m). Pads sit on the mapped Waterfront Cable Car Station `[-2897, 20891]` and a mapped Stanley pier centroid nearest the Stanley place, about `[1017, 24718]`. Do not invent official pads.

The note under the map states that these overlays are what-if illustrations and are not official, approved, or planned sites. Story and profit dispatch boards are unchanged.

## Agreed next change: Teaching overlays rename

The name “What-if overlays” was easy to misread as a future feature. The owner agreed to rename the toggle and the Find a place group to **Teaching overlays**.

- English: Teaching overlays.
- Traditional Chinese: 教學疊加 (教 U+6559, 學 U+5B78, 疊 U+758A, 加 U+52A0).
- Simplified Chinese: 教学叠加 (学 U+5B66, 叠 U+53E0).
- Keep each on-map item label starting with “What-if” / 假設 / 假设, and keep details that say this is not an approved, planned, or landing site (這不是降落點 / 这不是降落点).
- Keep the JavaScript module filename `dist/what-if.js` and the `localStorage` key `harbour.whatif.overlays` unless a rename is needed for correctness; if the key changes, migrate the old value.
- Do not change Story or profit play. The layer stays off by default.
- Update tests, `zh.js`, visible UI copy, and the offline HTML, then mint a new root cache-bust. Do not overwrite unrelated packets.

## Open previews — do not merge without an explicit yes

These are off the teaching-sim map queue. A later “continue the planned work” instruction does not include them. If the owner later says to commit one, merge current `main` into that branch first when it is behind or dirty, keep both sides’ assets, run tests, and only then publish as above.

| Preview | Pull request | Branch | Notes |
| --- | --- | --- | --- |
| Ngong Ping 360 cable | [#20](https://github.com/kochiuyu/harbour-dispatch/pull/20) | `cursor/ngong-ping-cable-09bf` | Open preview. Often behind `main`. Do not invent moving cabin behaviour unless asked. |
| Repulse Bay roofs and beach | [#21](https://github.com/kochiuyu/harbour-dispatch/pull/21) | `cursor/repulse-bay-detail-bcc4` | Open preview. Publishing this would add roofs and beach detail only. The 3D terrain mesh in this area was already fixed by pull request #28. |
| Yantian and Meisha | [#24](https://github.com/kochiuyu/harbour-dispatch/pull/24) | (Yantian preview branch) | Open preview after Ap Chau and Kat O roofs were dropped. Hong Kong–Shenzhen work is a later studio, not official cross-boundary rules. |
| Shenzhen OSM roads and parks | none | — | Asked about, never drafted. Do not start until the owner explicitly says yes. |

## Further teaching-simulation work (not built)

Keep one shared map. Every path, drop, and landing site stays a labelled illustration. These were the planned teaching modes; only the overlay layer in the previous section exists today.

Already sketched as classroom modules:

1. **eVTOL network** — Demand, fleet size, and schedule reliability on a short island–Kowloon crossing. Students place a few illustrative vertiports (for example Central harbourfront, Tsim Sha Tsui, Kai Tak), set a timetable, and watch approaches and missed connections in 3D among the buildings.
2. **Drone light show** — Event planning: book a show box over the harbour, trade off aircraft count and duration, and keep clearance from the promenades, the Observation Wheel site, and the ferry path.
3. **Shared corridor** — Several operators compete for the same low-altitude harbour air; students allocate slots and see delay as a cost.
4. **Waterfront siting studio** — Compare already-mapped parcels (West Kowloon, Kai Tak, Central harbourfront, Tsim Sha Tsui East) under catchment, land take, and obstacle height.
5. **Time-critical delivery** — For example a medical package across the harbour, on a clock, with rooftop versus pier landing limits visible in 3D.
6. **Over-water versus over-land routing** — A simple labelled exposure score over Mid-Levels (the live strip) or Tsim Sha Tsui, teaching why social licence, not the shortest path, often drives the business.
7. **Hill-fire drones** — Scarce coverage over ridges and valleys on the country-park terrain. Students stage a small fleet from trailheads or catchments and choose where to watch or illustratively drop water. Lesson is allocation and response time, not an official fire model. Do not invent official fire breaks or water points, and do not present this as FSD or AFCD practice.
8. **Mountain-rescue eVTOL with a scout drone** — Search a park such as Tai Tam or Shek O, then decide whether a clearing or ridge is actually landable in 3D. The hard moment is when the eVTOL cannot put down and a trail evacuation is better. Teaches standby cost and landing-site scarcity. Do not invent official helipads on the reserves.

Hong Kong–Shenzhen contrast, including the Yantian preview, stays a later studio so it is not mistaken for official cross-boundary rules.

## Deferred map and scenery work

Do not start these unless the owner asks. This is a checklist, not a promise of official or complete coverage.

- Shek O village, beach, and Big Wave Bay as their own window (Shek O Country Park is already live).
- Deep Bay, Middle Bay, and South Bay as their own windows.
- Tai Po leftover cleanup; residual Ma On Shan park chart blocks.
- Unique Shenzhen landmarks; inland Luohu–Yantian; Wutong; Yantian cargo yards; Dapeng / Kuichong.
- Invented metro; bus routes; Airport Express trains (only if the owner says yes); dashed 3D tunnel stroke.
- Explore UX; Story → Challenge flow.
- Airport densify; CityU aerial; Mun Tung / Tung Chung West / Tung Chung North; Tai O; Wisdom Path; other campuses not already coloured.
- Cargo: second ship; Lands port roofs; mid-stream / NYMT / Stonecutters PCWA; Cotai / China Ferry Terminal extra berths; catamaran mesh.
- Moving Ngong Ping cabins; invented 3D Observation Wheel or Avenue of Stars statue meshes.
- Pat Sin Leng Country Park (left out of the completed remaining-parks list on purpose).

## Country-park area notes (OSM outline versus AFCD, 1 March 2024)

Shoelace of the stored official OSM `national_park` relation, inner rings subtracted. Gaps were reported and not trimmed.

| Park | Packet / notes | OSM ha (approx.) | AFCD ha |
| --- | --- | --- | --- |
| Clear Water Bay | `clear-water-bay-buildings.json` | 616.09 | 615 |
| Kiu Tsui | `kiu-tsui-buildings.json` | 98.91 | 100 |
| Plover Cove | `plover-cove-buildings.json` | 4,713.75 | 4,600 |
| Plover Cove (Extension) | `plover-cove-extension-buildings.json` | 654.86 | 630 |
| Robin’s Nest | `robins-nest-buildings.json` | 503.17 | 530 |
| Lantau South | `lantau-south-buildings.json` | 5,189.81 | 5,646 |
| Lantau North | `lantau-north-buildings.json` | 2,132.63 | 2,200 |
| Lantau North (Extension) | `lantau-north-extension-buildings.json` | 2,360.74 | 2,360 |
| Sai Kung East and West | larger gaps; official OSM relations with detailed coastlines and holes, not sea-filled blobs | report in the earlier pull requests | keep official relations |
| Lion Rock, Tai Lam, Lam Tsuen | modest over-counts after holes | report, do not invent a tighter clip | keep official relations |

Plover Cove and Lantau South / Extension had small reported coastline slivers outside a coarse island polygon; the official relations were kept.

## Typography locks

Use these exact characters in finder labels, overlay copy, and tests. Pair Traditional and Simplified forms. Reject the listed lookalikes in tests where a new string is added.

| English | Traditional | Simplified | Notes |
| --- | --- | --- | --- |
| Teaching overlays | 教學疊加 | 教学叠加 | 學 U+5B78 / 学 U+5B66; 疊 U+758A / 叠 U+53E0. Do not use 迭 U+8FED. |
| What-if pad (on-map label) | 假設起降點 | 假设起降点 | 假 U+5047; 設 U+8A2D / 设 U+8BBE. |
| Mid-Levels | 半山 | 半山 | 半 U+534A, 山 U+5C71. 區 is not this label. |
| Hong Kong Zoological and Botanical Garden | 香港動植物公園 | 香港动植物公园 | 動 U+52D5 / 动 U+52A8; 園 U+5712 / 园 U+56ED. |
| South coast | 南岸 | 南岸 | |
| Stanley | 赤柱 | 赤柱 | |
| Ocean Park | 海洋公園 | 海洋公园 | Use the existing desk names. |
| Waterfront Cable Car Station | 海濱樂園纜車站 | 海滨乐园缆车站 | Existing desk names. |
| Yat Tung | 逸東邨 | 逸东邨 | 邨 = U+90A8. Never 邸, 邭 U+90AD, or 村 in this name. |
| Discovery Bay | 愉景灣 | 愉景湾 | 愉 U+6109. Never 愈 or 愚. |
| Ngong Ping | 昂坪 | 昂坪 | Never 強平 / 强平. |
| Aberdeen Country Park | 香港仔郊野公園 | 香港仔郊野公园 | Never 阿伯丁. |
| Hong Kong Wetland Park | 香港濕地公園 | 香港湿地公园 | |
| Tsim Sha Tsui | 尖沙咀 | 尖沙咀 | 咀 U+5480 in both. Never 嘴 U+5634. |
| Clock Tower | 尖沙咀鐘樓 | 尖沙咀钟楼 | |
| Museum of Art | 香港藝術館 | 香港艺术馆 | |
| Avenue of Stars | 星光大道 | 星光大道 | Same in both. |
| Salisbury Garden Phase II | 梳士巴利花園二期 | 梳士巴利花园二期 | |
| TST East Waterfront Podium Garden | 尖沙咀東海濱平台花園 | 尖沙咀东海滨平台花园 | |
| Central and Western District Promenade | 中西區海濱長廊 | 中西区海滨长廊 | |
| Sai Ying Pun Harbourfront Park | 西營盤海濱公園 | 西营盘海滨公园 | |
| Observation Wheel | 香港摩天輪 | 香港摩天轮 | |
| Shek O | 石澳 | 石澳 | |
| Tai Tam Country Park | 大潭郊野公園 | 大潭郊野公园 | |
| Tai Tam (Quarry Bay Extension) | 大潭郊野公園（鰂魚涌擴建部分） | 大潭郊野公园（鲗鱼涌扩建部分） | AFCD 部分 not 部份. zh-CN 鲗 is U+9C97 (same as the live Quarry Bay finder). U+9C7F is 鱿 and must not be used. No 鰂 in zh-CN. |
| Robin’s Nest | 紅花嶺郊野公園 | 红花岭郊野公园 | 紅 U+7D05 / 红 U+7EA2; 嶺 U+5DBA / 岭 U+5CAD. English apostrophe is U+0027, not U+2019. |
| Lion Rock | 獅子山郊野公園 | 狮子山郊野公园 | |
| Kam Shan | 金山郊野公園 | 金山郊野公园 | |
| Shing Mun Country Park | 城門郊野公園 | 城门郊野公园 | Do not overwrite existing 城門河 / 城门河. |
| Tai Mo Shan Country Park | 大帽山郊野公園 | 大帽山郊野公园 | Do not overwrite the short peak name 大帽山. |
| Tai Lam Country Park | 大欖郊野公園 | 大榄郊野公园 | Traditional 欖 is U+6B16; Simplified 榄 is U+6984. Never 欗 U+6B17 or 檔 U+6A94. |
| Lam Tsuen Country Park | 林村郊野公園 | 林村郊野公园 | 村 is correct here. |
| Ma On Shan Country Park | 馬鞍山郊野公園 | 马鞍山郊野公园 | 馬 U+99AC / 马 U+9A6C. Do not overwrite the existing town name 馬鞍山 / 马鞍山. |
| Sai Kung East | 西貢東郊野公園 | 西贡东郊野公园 | 貢 U+8CA2 / 贡 U+8D21; 東 U+6771 / 东 U+4E1C. Reject 柬 U+67EC. |
| Sai Kung West | 西貢西郊野公園 | 西贡西郊野公园 | |
| Sai Kung West (Wan Tsai Extension) | 西貢西郊野公園（灣仔擴建部分） | 西贡西郊野公园（湾仔扩建部分） | 灣 U+7063 / 湾 U+6E7E; 擴 U+64F4 / 扩 U+6269; 部分 not 部份. Reject 彎 U+5F4E / 弯 U+5F2F. |
| Clear Water Bay | 清水灣郊野公園 | 清水湾郊野公园 | Same 灣 / 湾 lock. |
| Plover Cove | 船灣郊野公園 | 船湾郊野公园 | |
| Plover Cove (Extension) | 船灣郊野公園（擴建部分） | 船湾郊野公园（扩建部分） | |
| Kiu Tsui | 橋咀郊野公園 | 桥咀郊野公园 | 橋 U+6A4B / 桥 U+6865; 咀 U+5480 in both. Reject 嘴 U+5634. |
| Lantau South | 南大嶼郊野公園 | 南大屿郊野公园 | 嶼 U+5DBC / 屿 U+5C7F. Reject script swaps and 島 / 岛 in these names. |
| Lantau North | 北大嶼郊野公園 | 北大屿郊野公园 | Same 嶼 / 屿 lock. |
| Lantau North (Extension) | 北大嶼郊野公園（擴建部分） | 北大屿郊野公园（扩建部分） | On the AFCD 1 March 2024 list (designated 7 November 2008). 部分 not 部份. |
| Yantian | 鹽田 | 盐田 | Scripts are not identical. |
| Shatoujiao | 沙頭角 | 沙头角 | |
| HKBU | 香港浸會大學 | 香港浸会大学 | Always pair 大學 / 大学. Finder is the full name only (no PolyU / 理大 style short forms). |
| PolyU | 香港理工大學 | 香港理工大学 | |
| Lingnan | 嶺南大學 | 岭南大学 | |
| EduHK | 香港教育大學 | 香港教育大学 | |

Pre-existing 彎 / 弯 in `zh.js` are Happy Valley / East Rail “bend” sentences, not park-name errors. 檔 appears in 壓縮檔. Do not “fix” those.

The map note, once translated, should keep this meaning:

- English: “These overlays are what-if illustrations. They are not official, approved or planned sites…”
- Traditional: 「這些疊加是假設示意。它們並非官方、已核准或已規劃的地點…」
- Simplified: 「这些叠加是假设示意。它们并非官方、已核准或已规划的地点…」

## Suggested work order for a later assistant

1. Land the Teaching overlays rename (this preview) only after the owner says to commit it, then publish `gh-pages` as above.
2. Do not merge pull requests #20, #21, or #24, and do not draft Shenzhen OSM roads, unless the owner names that item and says yes.
3. If asked to extend teaching play, start from the unbuilt modules listed above, on this same map, with every site still labelled as an illustration. The Mid-Levels strip, harbour parcels, country-park outlines, and south-coast mesh are already in place for those labs.
4. Leave Hong Kong–Shenzhen contrast for a later studio.
