# Peak Tram in Map Explorer

Search for **Peak Tram** or **山頂纜車**. The route menu contains the overview,
the passing loop and all six station views. **Watch pass** takes the camera
to the loop and cues the two cars about five seconds before they meet.
It resumes scenery if paused. The play/pause button controls the existing
scenery clock, including other map traffic. No dispatch time is consumed.

The track and station coordinates in `dist/explorer-peak.js` are derived
from [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright)
under the [ODbL](https://opendatacommons.org/licenses/odbl/1-0/). The source
[map extract](https://api.openstreetmap.org/api/0.6/map?bbox=114.148,22.269,114.161,22.279)
was converted with `bake_outdoors.metres`, retaining integer east/south metres.

- Lower line ways 85404150, 1308940441, 1308940440, 1046739317, 1046739316, 85404052 and 265943515.
- Loop ways 265943512 and 265943513.
- Upper line ways 1165024097, 622565242, 4338940 and 1117280223.
- Station nodes 2525250101, 526904599, 988059698, 988059498, 988059821 and 26412045 in uphill order. Garden Road uses the stop position on the rails.

The vehicles, platforms and track beds are original illustrations. The rails
follow the map terrain with simplified clearances and a short illustrated
extension beneath the downhill car at Garden Road. The overview pauses at all
stations, with accelerated journeys and a slower loop crossing. It does not
model the real timetable, live traffic, individual bridge spans or the
engineering gradient of the line.

Run `node --test tests/peak-tram.cjs` to check both paths, the full cable
cycle and 3D meshes. With dist served on port 8037, run
`node tests/browser/explorer-peak.cjs` and repeat with `ORBIT=1` for WebGL.
Set CHROME_BIN when using system Chromium.

## Passenger window

Choose **Ride** on any Peak Tram map, or open the Explorer with
`?place=peak-tram&ride=up#scene` or `?place=peak-tram&ride=down#scene`.
WebGL is required. The two direction buttons start new trips at the
corresponding terminus. Drag or use the arrow keys to look around.
**Harbour** faces the Central waterfront as the track bends. **Look ahead**
returns to the track. Buildings and hills can obscure the view.

The ride follows the same stops and passing loop as the overview.
At **1×**, a trip takes about 4 minutes 54 seconds including stops, with
a nominal cruising speed of 6 horizontal metres per second. Select **½×**,
**1×**, **2×** or **4×** beside Exit ride. Playback eases into each change
and keeps the selected speed when starting a trip in the other direction.
The camera follows the leading window and stops short of the solid model
of Peak Tower. Exit or press Escape to restore the previous scenery playback
state.

The rails, haul rope, bridge railings, platforms and window frame are
illustrated. Four mapped bridge sections guide railing placement. Tree
clusters use the woodland outlines of OpenStreetMap ways 1324995555,
312387057, 863591117 and 863760073. Individual tree positions and station
furnishings are approximate.

Run `node tests/browser/explorer-peak-ride.cjs` with the same server to
check boarding, playback controls, direction changes and exit.

## Inside the carriage

Use the edge arrows for side windows and **↶** for the aisle. **Look ahead**
returns to the track. The cabin uses a separate perspective projection with
transparent windows over the live map. The seating, roof and partition draw
on [sixth-generation reference photographs](https://commons.wikimedia.org/wiki/Category:Peak_Tram_rolling_stock_(6th_generation)).

- [September 2022 aisle view](https://commons.wikimedia.org/wiki/File:Peak_Tram_compartment_10-09-2022.jpg) shows timber benches, metal handles, central duct and roof glass.
- [March 2023 bench detail](https://commons.wikimedia.org/wiki/File:Peak_tram_compartment_03-03-2023%283%29.jpg) shows the wood slats, steel straps and window surrounds.
- [August 2022 bell panel](https://commons.wikimedia.org/wiki/File:Peak_Tram_alighting_bell_27-08-2022.jpg) shows the four stop buttons.

The carriage is an illustration adapted to screen proportions. The diagram
on the overhead display is original. The four illustrated buttons are
decorative. The simulation automatically serves all six stations.

## Sound

The speaker button enables Web Audio and loads the audio files on demand.
Audio pauses with the ride or when the page is hidden. Leaving closes the
audio context. The standalone build embeds these files.

By default the speaker plays sixth-generation field audio alone. Enable
**Add simulated calls and effects** for procedural sounds and synthetic
station calls. Unchecking it silences those layers, including queued calls.
The current set contains no verified operator announcements.
Each normal departure plays Cantonese followed by English, or Mandarin for
the Simplified Chinese interface. At 4× only the interface language plays
to keep the announcement clear of the next stop. Calls do not change pitch
with playback speed. The cable can stop for the opposite car without a
station call on this car.

The 45-second mono MP3 stores 18 clips in 2.5-second slots, ordered by
language and then by uphill station order. The clips were rendered locally
with sherpa-onnx using [Cantonese VITS](https://huggingface.co/xiaomaiiwn/vits-cantonese),
[Piper Alba](https://huggingface.co/rhasspy/piper-voices/tree/main/en/en_GB/alba/medium)
and [Piper Huayan](https://huggingface.co/rhasspy/piper-voices/tree/main/zh/zh_CN/huayan/medium).
The Alba training dataset is credited to the University of Edinburgh
[under CC BY 4.0](https://datashare.ed.ac.uk/handle/10283/3270).
The generated calls are for private evaluation. Confirm voice usage terms
and review the pronunciations with native listeners before public release.

Run `node tests/browser/explorer-peak-audio.cjs` to check decoding, clip
selection, pause, resume and clean-up in Chromium.

The rolling layer in `explorer-peak-rail.mp3` combines two exterior recordings
by LN9267, both under [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).

- [山頂纜車駛過麥當勞道站](https://commons.wikimedia.org/wiki/File:山頂纜車駛過麥當勞道站.webm), 0.20–5.16 seconds, a sixth-generation passenger service passing MacDonnell Road.
- [第六代山頂纜車進行試車](https://commons.wikimedia.org/wiki/File:第六代山頂纜車進行試車.webm), 12.20–23.60 seconds, a sixth-generation test run.

The excerpts were downmixed to mono, filtered, levelled and joined using
650 ms equal-power crossfades to form a 15.06-second loop. In recordings-only
mode the original pitch is retained and volume follows the car's speed.
