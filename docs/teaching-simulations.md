# Teaching simulations on the shared Harbour Dispatch map

This is the durable brief for agents working on [kochiuyu/harbour-dispatch](https://github.com/kochiuyu/harbour-dispatch). It records the planned Low-Altitude Economy teaching suite for DOTE5891 (Business Analysis of Low-Altitude Economy) and the map work needed to support it.

Simulations are to be built only after the shared map and 3D view are good enough for honest geometry. Keep one base map; add short modes on top. Do not fork the map for each simulation. One owner (the Harbour-Dispatch agent) keeps the map and the suite; do not create one bot per simulation unless a single mode becomes a long, separate build, and even then it must consume this map rather than copy it.

Live desk: https://kochiuyu.github.io/harbour-dispatch/

## Standing rules

- Every flight path, pad, corridor, show box, drop, and landing site is a labelled illustrative what-if. It is not an official route, procedure, vertiport, helipad, fire break, water point, or regulation.
- Do not frame any mode as the Regulatory Sandbox, Sandbox X, Cap. 448G, or the Our Hong Kong Foundation 2050 projection.
- Hill-fire and mountain-rescue modes are not official FSD, AFCD, or Government Flying Service practice, and not a regulatory replica.
- Add no unsourced geography or invented place names. Prefer existing project sources: Lands Department CSDI building survey and OpenStreetMap.
- Do not invent official vertiports, helipads, fire breaks, water points, new ferry berths, or a 3D Observation Wheel mesh. The wheel site is a ground outline only.
- Leave Hong Kong–Shenzhen contrast (including the Yantian preview) and extras such as the Ngong Ping cable off this queue, for a later studio, so they are not read as official cross-boundary or tourism operations.
- Keep flight labs off the south-island coast from Ocean Park to Stanley (Deep Water Bay, Repulse Bay, Middle Bay, South Bay), including near Shek O, until the 3D terrain mesh there is fixed. A roofs-and-beaches preview will not fix that mesh.
- Traffic, aircraft, and vessel timings stay labelled as simulated.

## Planned simulations

Build these as modes on the shared map, not as separate apps. The existing drone-dispatch desk is the commercial baseline. After the map is ready, start with the harbour light show and the harbour eVTOL network, which use the 3D view already being perfected. Then add either shared corridors (airspace scarcity) or hill fire / mountain rescue (public-service operations), depending on the next teaching need. Harbour eVTOL and mountain rescue can share a lot of the same aircraft and landing logic.

A later combined exercise can put several modes in the same sky — for example a fire or rescue that closes a corridor during a harbour show or eVTOL schedule — which is the airspace week in one scene.

### 1. Drone dispatch (already nearly done)

Science Park / Tolo Harbour lunch-shift desk, with Story mode and a Profit challenge. Students balance on-time service against profit. This is the commercial operations baseline. Keep Story mode and Follow drone as the first-session default.

### 2. Harbour eVTOL network

Teaches demand, fleet size, and schedule reliability on the short island–Kowloon crossing. Students place a few what-if vertiports (for example Central harbourfront, Tsim Sha Tsui, Kai Tak), set a timetable or fares, and watch 3D approaches, wait time, load factor, building-height constraints, and missed connections. Keep it labelled as a teaching simulation, not a live service.

### 3. Drone light show over Victoria Harbour

Teaches event planning and event economics. Students book a time window, a show box / formation altitude, and an aircraft count, then deconflict the show with harbour traffic and other low-altitude users, including cancellation risk from wind or visibility. The 3D view is for spectator sightlines and vertical separation, not just the lights. Keep clearance from the promenades, the Observation Wheel site, and the ferry path. The waterfront is the spectator edge.

### 4. Shared low-altitude corridors

Several operators (delivery, eVTOL, an event) compete for the same harbour air. Students allocate slots or corridors and see delay as a cost. This is a commons / scarcity problem, not an official ATC procedure.

### 5. Waterfront siting studio

Compare already-mapped parcels (West Kowloon, Kai Tak, Central harbourfront, Tsim Sha Tsui East) under catchment, land take, and obstacle height. Parks and promenades stay what-if sites only, clearly labelled.

### 6. Time-critical delivery

For example a medical package across the harbour, against a clock, with a simple battery or weather constraint. Teaches reliability and rooftop-versus-pier landing limits in 3D.

### 7. Over-water versus over-land routing

A simple, labelled illustrative exposure or complaint score over Mid-Levels, Wan Chai, or Tsim Sha Tsui. Teaches social licence as a business constraint, not a noise-regulation replica. Students contrast an over-water harbour route with a fair 3D corridor over those neighbourhoods.

### 8. Hill-fire drones

Teaches scarce coverage over ridges and valleys on country-park terrain, and public-operations trade-offs (time to contain, area burned, cost) against the commercial profit desk. Students stage a small fleet from trailheads or catchments, split the fleet between patrol (spot the fire early) and attack (illustrative water or retardant), and decide when weather makes flying unsafe. The lesson is allocation and response time, not an official fire model. A fire-spread or vegetation layer may sit on top later as a clearly labelled simulation overlay, not as map fact. Do not invent official fire breaks or water points.

Natural parks: Aberdeen, Pok Fu Lam, and Lung Fu Shan were already on the live map as of 6 December 2026; Tai Tam, the Quarry Bay Extension, and Shek O were the next parks. South-coast 3D ridges still depend on the terrain-mesh fix. Remaining New Territories, Lantau, and other island parks come after.

### 9. Mountain-rescue eVTOL with a scout drone

A hiker is lost on a trail or ridge. Students search first with a drone, then decide whether an eVTOL can land, must hover, or should leave the extraction to a ground team. Score on time to locate and extract, under weather and darkness. The hard teaching moment is when the eVTOL cannot put down and a trail evacuation is better. Teaches sparse demand, high social value, standby cost, and landing-site scarcity — why profit is the wrong sole metric. Do not invent official helipads on the reserves.

## Map improvement queue

The map work that unlocks these simulations is mostly trustworthy 3D geometry, not more decoration. Do it in this order, still as one shared map. Status notes below were recorded on 6 December 2026 (Hong Kong time) from the Harbour-Dispatch build queue; agents should verify against the current `main` branch, open pull requests, and the live desk before starting work, because several items were already in progress.

1. **Fix the south-island 3D terrain mesh.** The stretch from Ocean Park to Stanley — Deep Water Bay, Repulse Bay, Middle Bay, and South Bay — looks fine in 2D but has been broken in 3D: a wall in the water near Round Island, and sharp spikes, including at Chung Hom Kok. A roofs-and-beaches preview (do not use or merge PR #21 for this) will not fix the mesh. Keep flight labs off that coast, including near Shek O, until it is fixed. As of 6 December 2026 early morning, a dedicated mesh-fix preview was underway, with user permission in the Harbour-Dispatch chat to merge that mesh fix once the wall and spikes were confirmed gone. Unrelated previews (Repulse Bay roofs, Ngong Ping, Yantian) stay unmerged under this queue.

2. **Make harbour building envelopes and heights reliable.** Audit and tighten surveyed 3D envelopes in Central, Admiralty, Wan Chai, Tsim Sha Tsui, West Kowloon, and Kai Tak. Needed for eVTOL approaches, rooftop-versus-pier landings, siting obstacle height, and over-land routing. Do not invent official vertiports or helipads.

3. **Finish the harbour waterfront edges.** A continuous, sourced spectator and landing edge: Central and Western promenade paths, Tamar Park, the Observation Wheel site as a ground outline, and the Tsim Sha Tsui waterfront around Avenue of Stars. Keep the ferry path clear and labelled; do not invent new berths or a 3D wheel. As of 6 December 2026, Harbour-Dispatch reported this item as already live.

4. **Sharpen Kai Tak and West Kowloon as siting parcels.** Enough parcel shape, land take, and obstacle height to compare what-if vertiports. Parks and promenades stay labelled what-if sites only. As of 6 December 2026 this was partly live; further sharpening was still to do.

5. **Make country-park terrain, outlines, and trails trustworthy.** Ridges, valleys, and slope you can trust in 3D, plus sourced park outlines, paths, and trailheads. Aberdeen, Pok Fu Lam, and Lung Fu Shan were live; Tai Tam, the Quarry Bay Extension, and Shek O were in a preview. No invented fire breaks, water points, or official pads. Remaining NT, Lantau, and other island parks come after. South-coast 3D ridges still depend on item 1.

6. **Fill just enough inland slope for over-land routing.** A fair, sourced, light 3D corridor over Mid-Levels, Wan Chai, or Tsim Sha Tsui to contrast with an over-water harbour route. Mid-Levels was left out of the earlier promenade work. Not a new dense district packet.

7. **Support mode overlays and the three views on this one map.** Use 2D for planning, 3D orbit for conflicts, and a first-person view for the passenger or operator. As of 6 December 2026 those three views were already live; show boxes, corridors, and what-if pads as overlays were still unstarted. No forked map.

## How to use this brief

- Follow this file when planning or implementing map work or teaching modes.
- Update status in place when an item lands on `main` or when the plan itself changes, rather than inventing a second brief.
- Do not merge unrelated previews just because this file exists. Merge only what the user has approved, or what they have already authorized for a specific item (for example the south-island mesh fix once verified).
