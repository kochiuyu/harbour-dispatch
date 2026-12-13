# Teaching simulations on the shared Harbour Dispatch map

This is the durable brief for agents working on [kochiuyu/harbour-dispatch](https://github.com/kochiuyu/harbour-dispatch). It records the planned Low-Altitude Economy teaching suite for DOTE5891 (Business Analysis of Low-Altitude Economy) and the map work needed to support it.

Update status in this file when an item lands on `main` or when the plan itself changes. Do not invent a second brief.

Each simulation has its own webpage, URL, classroom question, controls and results. Keep the pages in one Harbour Dispatch repository and share the underlying geography and map renderer. One owner maintains the suite.

Live desk: https://kochiuyu.github.io/harbour-dispatch/

The seven original map improvements below are complete. Country-park relief and marker elevation are included from [PR #40](https://github.com/kochiuyu/harbour-dispatch/pull/40). The classroom map studies below build on that terrain.

## Standing rules

- Every flight path, pad, corridor, show box, drop, and landing site is a labelled illustrative what-if. It is not an official route, procedure, vertiport, helipad, fire break, water point, or regulation.
- Do not frame any mode as the Regulatory Sandbox, Sandbox X, Cap. 448G, or the Our Hong Kong Foundation 2050 projection.
- Hill-fire and mountain-rescue modes are not official FSD, AFCD, or Government Flying Service practice, and not a regulatory replica.
- Add no unsourced geography or invented place names. Prefer existing project sources: OpenStreetMap, [MTR open data](https://data.gov.hk/en-data/dataset/mtr-data-routes-fares-barrier-free-facilities), the Lands Department building survey on CSDI, and AFCD public names and areas as labels only.
- Do not invent official vertiports, helipads, fire breaks, water points, or new ferry berths.
- Leave Hong Kong–Shenzhen contrast (including the Yantian preview) and extras such as the Ngong Ping cable off this teaching-sim queue, for a later studio, so they are not read as official cross-boundary or tourism operations.
- The south-island 3D terrain mesh from Ocean Park to Stanley is fixed (pull request #28). Flight labs may use that coast because the mesh is trustworthy, but do not invent official pads. A roofs-and-beaches preview (pull request #21) does not replace that mesh fix and must not be merged unless the owner explicitly says yes to that preview.
- Traffic, aircraft, and vessel timings stay labelled as simulated.
- Use Hong Kong time (UTC+8) in notes and dates.
- Propose changes as previews first. Do not merge or update `gh-pages` until the owner explicitly says “commit” for that specific change. Rebase-merge when the pull request is rebaseable; squash-merge if a merge-up made it not rebaseable, so `main` stays linear. Fast-forward `gh-pages` only when compare `gh-pages...main` is ahead_by 1 and behind_by 0, with `force=false`. Never force-push `main` or `gh-pages`.
- Merging or updating this documentation does not approve merging any other preview.

## Planned simulations

The directory also links to the [Hong Kong Map Explorer](../dist/explore.html). It opens on the whole territory and supports free exploration in 2D, 3D and first person. It shares the lesson geography and runs independently of saved dispatch shifts. The Pearl River airports group includes [Shenzhen Bao’an](../dist/explore.html?place=airport-szx) and [Macau International](../dist/explore.html?place=airport-mfm), with mapped runways, taxiways and terminals in the hosted map and classroom download.

The homepage opens the [teaching directory](../dist/simulations/index.html). Three lessons are playable. Science Park drone dispatch keeps its existing desk and saved shifts. In Airport air taxi market, students use a route-specific booking forecast to set a fare before passenger demand is revealed. Their choice dispatches the flight. The three-morning challenge changes the forecast each day and gives the player one booking enquiry per route. The end-of-shift accounts compare the three chosen fares with charging the same price every day for those passengers. Single-flight practice still lets students test the other fare, compare realised and expected profit, or draw a new morning. The advanced timetable planner and Victoria Harbour dispatch tutorial are linked below the fare challenge. The Victoria Harbour light show opens with a festival booking of one to three nights. Students compare the weather odds for two show times, choose whether to run, delay or cancel, and compare expected and actual net earnings. Fixed-weather exercises are available from the exercise selector. Players can watch the same 80-drone performance from the Avenue of Stars and Central promenade, then try the optional ferry timing exercise. The other six lessons have interactive map previews. A lecturer can share any lesson directly in English, Traditional Chinese or Simplified Chinese using the language selector.

| Simulation | Page |
| --- | --- |
| Science Park drone dispatch | [Dispatch desk](../dist/index.html) |
| Harbour eVTOL network | [Air taxi](../dist/simulations/harbour-air-taxi/index.html) |
| Drone light show | [Victoria Harbour](../dist/simulations/harbour-light-show/index.html) |
| Shared low-altitude corridors | [Shared corridors](../dist/simulations/shared-corridors/index.html) |
| Waterfront siting studio | [Waterfront sites](../dist/simulations/waterfront-siting/index.html) |
| Time-critical delivery | [Delivery](../dist/simulations/time-critical-delivery/index.html) |
| Over-water versus over-land routing | [Route comparison](../dist/simulations/water-and-land-routing/index.html) |
| Hill-fire drones | [Hill-fire patrol](../dist/simulations/hill-fire/index.html) |
| Mountain rescue service management | [Mountain rescue](../dist/simulations/mountain-rescue/index.html) |

After that ask, start with the harbour light show and the harbour eVTOL network, which use the 3D view already on the live map. Then add either shared corridors (airspace scarcity) or hill fire / mountain rescue (public-service operations), depending on the next teaching need. Harbour eVTOL and mountain rescue can share a lot of the same aircraft and landing logic.

A later combined exercise can put several modes in the same sky — for example a fire or rescue that closes a corridor during a harbour show or eVTOL schedule — which is the airspace week in one scene.

### 1. Drone dispatch (live)

Science Park / Tolo Harbour lunch-shift desk, with Story mode and a Profit challenge. Students balance on-time service against profit. This is the commercial operations baseline. Keep Story mode and Follow drone as the first-session default.

### 2. Harbour eVTOL network (not built)

Teaches demand, fleet size, and schedule reliability on the short island–Kowloon crossing. Students place a few what-if vertiports (for example Central harbourfront, Tsim Sha Tsui, Kai Tak), set a timetable or fares, and watch 3D approaches, wait time, load factor, building-height constraints, and missed connections. Keep it labelled as a teaching simulation, not a live service.

### 3. Drone light show over Victoria Harbour

Teaches event planning and event economics. Students book a time window, a show box / formation altitude, and an aircraft count, then deconflict the show with harbour traffic and other low-altitude users, including cancellation risk from wind or visibility. The 3D view is for spectator sightlines and vertical separation, not just the lights. Keep clearance from the promenades, the Observation Wheel site, and the ferry path. The waterfront is the spectator edge.

### 4. Shared low-altitude corridors (not built)

Several operators (delivery, eVTOL, an event) compete for the same harbour air. Students allocate slots or corridors and see delay as a cost. This is a commons / scarcity problem, not an official ATC procedure.

### 5. Waterfront siting studio (not built)

Compare already-mapped parcels (West Kowloon, Kai Tak, Central harbourfront, Tsim Sha Tsui East) under catchment, land take, and obstacle height. Parks and promenades stay what-if sites only, clearly labelled. Parcel geometry for Kai Tak and West Kowloon was sharpened in pull request #30.

### 6. Time-critical delivery (not built)

For example a medical package across the harbour, against a clock, with a simple battery or weather constraint. Teaches reliability and rooftop-versus-pier landing limits in 3D.

### 7. Over-water versus over-land routing (map ready; mode not built)

A simple, labelled illustrative exposure or complaint score over Mid-Levels, Wan Chai, or Tsim Sha Tsui. Teaches social licence as a business constraint, not a noise-regulation replica. Students contrast an over-water harbour route with a fair 3D corridor over those neighbourhoods. A light Mid-Levels path-and-garden-corner strip is already live (pull request #36); it is not itself the scoring mode.

### 8. Hill-fire drones (not built)

Teaches scarce coverage over ridges and valleys on country-park terrain, and public-operations trade-offs (time to contain, area burned, cost) against the commercial profit desk. Students stage a small fleet from trailheads or catchments, split the fleet between patrol (spot the fire early) and attack (illustrative water or retardant), and decide when weather makes flying unsafe. The lesson is allocation and response time, not an official fire model. A fire-spread or vegetation layer may sit on top later as a clearly labelled simulation overlay, not as map fact. Do not invent official fire breaks or water points.

Country-park outlines and trails needed for this lab are live through Robin’s Nest and Lantau South, Lantau North, and Lantau North (Extension) (pull requests #27 and #31–#35). Pat Sin Leng was left out of that remaining-parks list on purpose. Shek O village, beach, and Big Wave Bay are not their own window yet; Shek O Country Park is live.

### 9. Mountain rescue service management (local preview)

#### Classroom pilot

Start with **Learning goals** and **Try one call**. **Guided mission · two calls** sets a 10-credit budget and a grounded forecast. Leave the forecast unchanged for the class comparison. Follow the on-screen prompts, replay with a second roster and discuss the standby cost. To compare missions, agree on one mission number first.

Open **Assessment & report** after a full single shift, annual plan or three-day run. It compares two automatic runs on the same draw so students can separate roster effects from their own dispatch choices. For a mission with fixed staffing, the alternative is an investment experiment, outside the fixed mission roster. The three questions assess missed targets, roster comparisons and standby costs. The first check per run stays visible. Use a team code and two figures to defend a decision. Export the readable HTML for printing and the JSON for the teacher. **Save & resume** stores the current activity in this browser or exports a separate progress file. Use a file on shared devices.

Open **Teacher dashboard** in any rescue activity. Set the expected number of teams and load their JSON reports together. Each team code has one entry per activity and scenario. For repeated reports the last import replaces the entry. Different budgets, random draws, missions and weather conditions stay separate. Select a service measure to rank teams. Discuss other measures alongside that ranking. The teacher can review the first quiz mark, question totals and written evidence, then download a class file to reopen later. Dashboard entries stay in the current page until exported. There is no login, upload or live tracking. Replaying the decisions checks consistency, but students can restart and files are unsigned. Use this for formative discussion.

#### Lion Rock · single shift

Students budget for coverage before calls arrive. Choose a ground team for 4 credits, a scout for 2 and a rescue aircraft for 4. Each unit is paid for the full 60-minute shift, including idle time and any weather closure. The service target is completion within 35 minutes of each call. These costs, times, weather, call locations and aircraft eligibility are classroom assumptions. They give no guidance on landing suitability or actual rescue procedures.

For a one-minute introduction, choose **Try one call**. Spend the last four credits, dispatch a unit after the scout reports back and check the total against 35 minutes. **Back to my plan** leaves the original draft intact. **Use this roster for two calls** opens the overlapping exercise with a fresh weather draw when you confirm the roster.

For the full simulation start with **Guided · single call**. In **Overlapping calls**, try both 10-credit rosters with **Auto-dispatch**. The scout searches for 10 minutes per call. Calls A and B arrive at minutes 0 and 15. A takes 30 minutes by ground or 10 by air. B needs 20 minutes by ground. Recovery starts after location and unit availability. Auto-dispatch assigns the fastest eligible unit free at that instant. In the clearing-cloud exercise, manual dispatch can hold A until minute 20. **Uncertain demand** draws one or two calls with equal probability, independently of the weather draw.

Use **Next event** to see the queue, then compare total time from each call with time to locate. The map marker illustrates progress along the existing sightline or trail study. It uses the same projection as the 2D chart and 3D terrain. The debrief divides each unit's cost across busy, standby and grounded minutes. The 14-credit replay buys a second ground team while retaining the aircraft. Replays reuse the exact same exercise draw. The separate 50/50 comparison always uses the two-call exercise with auto-dispatch.

#### [Annual budget · eight regions](../dist/simulations/mountain-rescue/year.html)

Plan for four independent 75-minute shifts, one per season. The forecast shows likely hotspots and flight availability before commitment. The four shifts illustrate 16 cases in total. They are a sample for comparing plans, with no extrapolation to annual demand. The same 100-credit ceiling applies throughout the year. The annual contract is paid once, including standby and weather holds.

| Capacity | Annual credits | Illustrative classroom assumptions |
| --- | ---: | --- |
| Ground team | 20 | Station by region. Recovery takes 23, 33 or 45 minutes. |
| Scout | 10 | Station separately. Search takes 8, 13 or 19 minutes. |
| Helicopter | 40 | Shared. A 14-minute recovery can start in open or restricted windows. |
| eVTOL | 30 | Shared. An 11-minute electric aircraft recovery can start only in open windows. |
| Mobile command | 10 | Shared support shortens cross-region searches by 4 minutes and cross-region ground recoveries by 8 minutes. |

The three time bands are local, another region within 12 km, and farther. Distance means a straight line between sample points. Quoted times include returning to readiness. Each plan needs at least one ground team and one scout. The oldest eligible call receives the fastest free scout, then the fastest free eligible recovery unit after location. Air eligibility belongs to a fictional case. Weather changes apply to new aircraft assignments only. A unit cannot start another assignment until the first ends.

Follow a call on the 2D or 3D map, pause, move to the next event or scrub back. Each shift starts with the same contracted roster free again. Compare completion within 45 minutes of each call, people still awaiting help at minute 75, and the longest combined search and recovery queue for any call. Regional means include only reached milestones. Active cost assigns busy time to the region served. For each unit, busy, standby and weather-hold minutes over the 300 sampled minutes allocate the same annual charge. Command support is separate.

**Try Year 1.** Choose Helicopter, then replay the same year moving only ground team 2 from Lantau Peak to Pat Sin Leng. On-time cases increase from 5 to 7 and unfinished cases fall from 5 to 3. Both cost 100. From the original plan, the separate 20-credit backup estimate at Pat Sin Leng gives 9 on time and 3 unfinished. Ask which regions benefited and which still had to wait. A new year changes the draw. A replay fixes calls, eligibility and weather.

Lion Rock uses the existing trail study. The seven other sample paths are Tai Mo Shan, Sai Kung East, Lantau Peak, Sunset Peak, Victoria Peak Garden, Dragon’s Back and Pat Sin Leng. See `regions.js` for source paths and vertex ranges. All incidents, station assignments, costs, availability, aircraft performance and targets are fictional. The map identifies no rescue facilities or landing sites.

#### [Three days on duty](../dist/simulations/mountain-rescue/days.html)

Use the annual planning page to bring a roster into the challenge, or choose one here. The three-day case is a separate workload using the same annual contract, travel bands, eight sample regions and 45-minute target. For a fair comparison, all teams should choose the same season and case number. Calls, eligibility, one unannounced surge and the timing of weather changes are fixed by these two choices. Winter has 10 calls, spring 11, summer 13 and autumn 12. These are fictional samples.

Each compressed day has two consecutive 45-minute shifts. Clock 0 to 270 runs continuously. A handover retains the same roster, current jobs, queued calls, power and crew availability. A case remains with the day it was received even if completed later. Only cases still awaiting help at the end of day 3 count as unfinished.

Select an open call, assign a scout, then choose an eligible unit after location. Wait for the next event to hold capacity for a different call. Playback stops at the next decision or handover. Auto-assign now fills free units once. Auto to handover fills jobs up to the next shift boundary. Auto-finish run handles the rest of the case. Automatic assignments follow the oldest eligible call first with the fastest available unit. A weather change blocks new flights but lets active assignments finish.

After every second assignment, a ground team rests for 12 minutes, a scout recharges for 8 and an aircraft receives a 16-minute check. A student can schedule this break after one job instead, resetting that unit’s count. Idle time alone does not reset it. The annual cost is charged once. Each unit’s cost is divided between busy time, rest or checks, weather holds and standby over the 270 sampled minutes. Mobile command remains a fixed support cost.

**Two-team exercise.** Use Spring case 1 with the Helicopter preset. Team A selects Auto-finish run. Select Next team. Team B keeps the same roster and selects Auto to handover. At minute 45 start an early recharge on scout 2. Then select Auto-finish run. Team A finishes 6 of 11 cases on time, leaves one unfinished and has a longest queue of 21 minutes. Team B finishes 5 on time, leaves none unfinished and has a longest queue of 9 minutes. Both cost 100 credits. Ask which result students would defend and whose wait changed.

**Investment exercise.** Compare the actual run with automatic dispatch on the same roster. Then test a ground team, scout, helicopter or eVTOL against a fully automatic baseline across the four seasons. The estimate may exceed the annual ceiling. It leaves the contracted roster unchanged. Review differences in on-time service, unfinished demand and waits. The number of regions with any on-time rescue is a coverage indicator. The regional table shows the distribution within it. Credits per completion divide committed cost by completed sample cases, with no extrapolation to actual annual performance.

The team comparison holds the latest result per letter on the current page. Print or record results before a reload or a change of season or case. Separate devices can use the same case settings independently. There is no shared online scoreboard.

#### Quick missions and decision replay

On **Missions · Three days**, use a short mission or scroll down to free play. Each mission uses the three-day model and acts on real events in that fictional case. The brief gives the service targets. Completion is assessed at minute 270. The mission menu remembers clears while this page stays loaded. It keeps the free-play roster and the comparison for each mission separate.

- **Recharge or wait?** Spring 1 starts at minute 45 with the helicopter roster. End with nobody waiting and a maximum combined queue of 10 minutes. The choice affects which ground crew rests later. Inspect calls 2C and 3C.
- **One helicopter.** Autumn 18 starts at minute 19 with the same roster. Finish every call with seven on time across at least five regions. The faster choice for 1A can delay 1D and 1E. Compare response times and explain the trade-off.
- **The budget cut.** Summer 1 starts with an editable roster and an enforced 90-credit ceiling. Finish every call with at least seven on time across five or more regions. The standard free-play ceiling remains 100.
- **Wait for the local team?** Autumn 20 starts at minute 28 with a four-team ground network. Finish all 12 calls, at least six on time, with a maximum combined queue of three minutes. For call 1C, compare an immediate assignment from Sai Kung East with reserving the returning Lion Rock team. Playback stops when 1C finishes. Select Try the other choice to return to the same moment.

Across the three-day mode, reserve one next job for a busy ground team or scout. Reservations cover the current phase only, and start after the existing job and any mandatory downtime. They can be cancelled before starting. A queued case still accumulates waiting time. Booked jobs take precedence over simultaneous automatic dispatch. Air units remain subject to changing availability and cannot be booked in advance. Time estimates use already committed jobs and breaks, without looking ahead at the next incident.

After a run, choose a dispatch or reservation in Replay a decision. When more than one unit was available immediately or later, the comparison shows the service result of each choice with the same earlier orders and automatic dispatch afterwards. Select Play this choice to try it. The comparison includes the entire sample, so compare the individual caller with the wider service. The alternative results can differ from a run involving later manual interventions.

In the first two missions a choice starts automatic playback. Pause to intervene, or choose Auto-finish run to skip ahead. On the review screen use Replay a decision to restore the same weather, demand and roster. The engine reapplies all orders strictly before that point in the original sequence, even when several share the same minute. The comparison uses the previous run or, on the first attempt, automatic dispatch on the current roster. Bars measure minutes after the call and stop at completion or the observation limit. Use the per-call results alongside the totals.

## Classroom map studies

Choose **Teaching overlays → Map study**, or select a study under **Find a place**. Each comparison is available in the downloadable game and in English, Traditional Chinese and Simplified Chinese.

| Study | What students can inspect | What the numbers mean |
| --- | --- | --- |
| Victoria Harbour light show | View the same formation from Central promenade and the Avenue of Stars. Move the height and time sliders to see a ferry pass under the footprint. | Formation height and exercise time are illustrative. The two Star Ferry crossings replay the same positions at the same exercise time. |
| Harbour aircraft approaches | Compare the profiles from Central pier to a Tsim Sha Tsui pier or rooftop. The dot identifies the closest crossed roof on the map and profile. | Heights are estimates above sea level. The profile uses mapped roof envelopes and assumed pier-deck and aircraft heights. |
| Waterfront site comparison | Select Green Plaza, Kai Tak Station Square, Tamar Park or the Tsim Sha Tsui East Waterfront Podium Garden. | The map shows parcel area, area outside mapped roofs, maximum building height within 150 m and straight-line distance to a mapped MTR exit. Establishing availability and pedestrian access requires a separate survey. |
| Water and land routes | Compare two paths between Central promenade and Wan Chai pier. | Each path gives total distance and its land and water portions. Sampling follows the terrain shoreline. |
| Lion Rock trail search | Compare the direct sightline with the ground team's walk along either of two mapped trail sections. Read the elevation profiles to see where the ridge hides the walker. | The relief uses a 100 m terrain grid. The model places a scout 25 m above the start and a walker 2 m above the far end. Small landing clearings are below the resolution of this grid. |

Build each simulation's decisions, scoring, results and tests for its own page in **kochiuyu/harbour-dispatch**. The directory provides navigation. The shared map supplies the relevant geography and comparisons to each page.

Rebuild the comparison data with `python bake_teaching_studies.py` from the existing Lands Department roof packets, terrain, mapped parcels and paths, MTR exits and ferry geometry. The browser and the offline game read the same baked data.

## Map improvement queue

The map work that unlocks these simulations is mostly trustworthy 3D geometry, not more decoration. It was done in this order, still as one shared map. All seven items are on `main` and were on the live desk as of 6 December 2026. Do not re-open them unless the owner asks for a fix.

1. **South-island 3D terrain mesh — done (pull request #28).** The stretch from Ocean Park to Stanley — Deep Water Bay, Repulse Bay, Middle Bay, and South Bay — had a wall in the water near Round Island and sharp spikes, including at Chung Hom Kok. That mesh is fixed. Flight labs may use this coast; do not invent official pads. Do not use or merge pull request #21 for this; that preview is roofs and beach only.

2. **Harbour building envelopes and heights — done (pull request #29).** Surveyed 3D envelopes in Central, Admiralty, Wan Chai, Tsim Sha Tsui, West Kowloon, and Kai Tak were audited and tightened for approaches, rooftop-versus-pier landings, siting obstacle height, and over-land routing. No invented official vertiports or helipads.

3. **Harbour waterfront edges — done (pull requests #25 and #26).** Central and Western promenade paths, Tamar Park, the original Observation Wheel ground survey, and the Tsim Sha Tsui waterfront around Avenue of Stars. The ferry path stays clear and labelled. The Explorer now adds the 60 m wheel and its 42 gondolas at the surveyed site.

4. **Kai Tak and West Kowloon as siting parcels — done (pull request #30).** Parcel shape, land take, and obstacle height are clear enough to compare what-if vertiports. Parks and promenades stay labelled what-if sites only.

5. **Country-park outlines and trails — done for the planned remaining list (pull requests #27 and #31–#35).** Aberdeen, Pok Fu Lam, Lung Fu Shan, Tai Tam, Tai Tam (Quarry Bay Extension), Shek O, the central New Territories belt (Lion Rock, Kam Shan, Shing Mun, Tai Mo Shan), Tai Lam, Lam Tsuen, Ma On Shan, Sai Kung East, Sai Kung West, Sai Kung West (Wan Tsai Extension), Clear Water Bay, Kiu Tsui, Plover Cove, Plover Cove (Extension), Robin’s Nest, Lantau South, Lantau North, and Lantau North (Extension) are live. No invented fire breaks, water points, or official pads. Use official OSM `boundary=national_park` relations (operator AFCD). Report shoelace area (inner rings subtracted) against AFCD areas as at 1 March 2024; an OSM-versus-AFCD hectare gap is acceptable and must not be “fixed” by inventing a tighter unsourced clip. Path cap 320. Country parks and Hong Kong Wetland Park are `reserve` fills, not ordinary parks, and have no forest mesh. Some OSM names still use 部份; labels must use 部分. Pat Sin Leng stays out unless the owner asks.

6. **Inland slope for over-land routing — done (pull request #36).** A light, sourced Mid-Levels corridor (120 m half-width path-and-garden-corner strip), not a new dense district packet. Mid-Levels was chosen over Wan Chai and Tsim Sha Tsui. Finder: Mid-Levels / 半山 / 半山. Named Lands roofs on the strip were already in the Central packet.

7. **Mode overlays and the three views on this one map — done (pull request #37).** 2D, 3D orbit, and first-person were already live. Show boxes, corridors, and pads are overlays in `dist/what-if.js` (`HarbourWhatIf`): three boxes (Water, Mid-Levels, South coast), two corridors, and four pads. Off by default; toggle beside Pause scenery; remembered in `localStorage` key `harbour.whatif.overlays`. Choosing a place under the finder group turns the layer on and moves the existing camera. On-map labels still start with “What-if” / 假設 / 假设. The note under the map says they are not official, approved, or planned sites. Story and profit dispatch are unchanged. Tests: `tests/what-if.cjs`.

The user-visible toggle and finder group are **Teaching overlays** (教學疊加 / 教学叠加). On-map item labels retain “What-if” / 假設 / 假设.

## Open previews — do not merge without an explicit yes

These stay off this teaching-sim queue. If the owner later says to commit one, merge current `main` into that branch first when it is behind or dirty, keep both sides’ assets, run tests, and only then publish as above.

| Preview | Pull request | Notes |
| --- | --- | --- |
| Ngong Ping 360 cable | [#20](https://github.com/kochiuyu/harbour-dispatch/pull/20) | Often behind `main`. Do not invent moving cabin behaviour unless asked. |
| Repulse Bay roofs and beach | [#21](https://github.com/kochiuyu/harbour-dispatch/pull/21) | Roofs and beach only. The 3D terrain in this area was already fixed by pull request #28. |
| Yantian and Meisha | [#24](https://github.com/kochiuyu/harbour-dispatch/pull/24) | After Ap Chau and Kat O roofs were dropped. Later studio, not official cross-boundary rules. |
| Shenzhen OSM roads and parks | none | Asked about, never drafted. Do not start until the owner explicitly says yes. |
| The Peak fleet and formation show | [#121](https://github.com/kochiuyu/harbour-dispatch/pull/121) | Draft only. A separate page beside the Victoria Harbour light show. Students choose programme length and fleet size, then watch formations drawn with the existing light-show shapes on the existing Peak place. No weather, delay, or cancellation. The Peak is labelled as an illustrative classroom site. Do not merge without an explicit yes. Do not treat it as a change to the harbour light show. |

## Deferred map notes

Do not start these unless the owner asks: Shek O village / beach / Big Wave Bay as their own window; Deep, Middle, and South Bay as their own windows; Tai Po leftover cleanup; residual Ma On Shan park chart blocks; unique Shenzhen landmarks and further Shenzhen inland detail; invented metro or bus routes; Airport Express trains only if the owner says yes; Explore UX or Story → Challenge flow; other scenery extras (second cargo ship, invented Avenue of Stars statue meshes, moving Ngong Ping cabins, Tai O, Wisdom Path, Pat Sin Leng).

## Build notes

- Playable assets live under `dist/`. The release workflow in `.github/workflows/harbour-pages.yml` builds the website and both downloads in a separate folder. Run `node --test --test-concurrency=2 tests/*.cjs` there so the tests check the generated downloads.
- Build a local draft using a new filename such as `python -B build_simulation_pages.py --rescue-preview .rescue-preview/Rescue-Draft.zip`. This rebuilds only the rescue pages and menu in the checkout and creates a separate offline preview. It is not the reviewed download.
- For release use the Pages build guide in `tools/pages/README.md` in the source checkout. The builder preserves the original map for earlier lessons, adds the dedicated rescue map and verifies the whole classroom archive. Extract the complete ZIP and open its top-level `index.html`. Choose **Mountain rescue** to reach Lion Rock, the annual budget and **Missions · Three days**. Keep both HTML maps in place.
- Edit page titles, prompts and initial views in `build_simulation_pages.py`. Keep the original tracked classroom ZIP intact. The preview and Pages build both use `rescue_members` for the menu and the lesson files.
- `bake_detail.py` refuses to run twice in the same tree: delete `dist/territory-detail.js` before a rebuild that needs that step.
- Coordinate origin: EPSG:2326 metres relative to (114.2045, 22.4352); *z* is south-positive. A simple equirectangular lon/lat conversion is only approximate for water/land probes.
- Lazy-load clearance is against camera squares (centre ± 5000/`detailZoom`), not merely overlapping survey boxes.
- Packet content hashes are sha256 hex of the file bytes, first 12 characters, not git blob SHAs.
- If Overpass is flaky, use the pinned extract `hong-kong-261203`.
- `HarbourOutdoors` is built at runtime from `territory-detail.js` then `outdoors.js` in the same VM.
- Feature branches that fall behind `main` should merge `main` in (a merge commit). Do not rebase already-pushed commits and do not force-push.

## Essential typography

Pair Traditional and Simplified forms in the finder and in overlay copy. A few locks that have already caused errors:

- Teaching overlays: 教學疊加 / 教学叠加 (not 迭 U+8FED).
- What-if pad: 假設起降點 / 假设起降点.
- Mid-Levels: 半山 / 半山 (區 is not this label).
- Tsim Sha Tsui and Kiu Tsui: 咀 U+5480, never 嘴 U+5634.
- Yat Tung: 逸東邨 / 逸东邨 (邨 U+90A8; never 邸, 邭, or 村 in this name).
- Discovery Bay: 愉景灣 / 愉景湾 (愉 U+6109; never 愈 or 愚).
- Ngong Ping: 昂坪 (never 強平 / 强平).
- Aberdeen Country Park: 香港仔, never 阿伯丁.
- Tai Tam (Quarry Bay Extension): 部分 not 部份; zh-CN 鲗 is U+9C97, not U+9C7F; no 鰂 in zh-CN.
- Tai Lam: 大欖 / 大榄 (欖 U+6B16 / 榄 U+6984; never 欗 U+6B17 or 檔 U+6A94).
- Lantau South / North: 嶼 U+5DBC / 屿 U+5C7F; Lantau North (Extension) uses 部分.
- Robin’s Nest: 紅花嶺 / 红花岭; English apostrophe is U+0027, not U+2019.
- Yantian scripts are not identical: 鹽田 / 盐田.
- Country-park finder names are the full official names, always paired with 郊野公園 / 郊野公园.
- University finder names are the full official names, always paired with 大學 / 大学 (no PolyU / 理大 short forms).

Pre-existing 彎 / 弯 in `zh.js` are Happy Valley / East Rail “bend” sentences, not park-name errors. Do not “fix” those.

## How to use this brief

- Follow this file when planning or implementing map work or teaching modes.
- Update status in place when an item lands on `main` or when the plan itself changes.
- Do not merge unrelated previews just because this file exists. Merge only what the user has approved for that specific item.

### Watching a mountain rescue

Choose **Missions · Three days** and open **One helicopter** or **Wait for the local team?**. The first decision starts a close view of the selected call. The scout sweeps the search area. A ground team follows the trail or an aircraft carries out the recovery. Switch between the 2D map and 3D terrain without restarting the call. The call number stays at the incident. The moving symbols and paths illustrate time spent on the job. They do not represent actual flight routes, facilities or landing sites.

The simulation clock pauses for a cold map during automatic playback. Choose **Play without map** to proceed immediately. If the map fails to start, the clock proceeds after one minute. A reduced-motion preference shows the position at each clock tick without the continuous movement. Playback speed, view and animation do not change the dispatch model or the scores.
