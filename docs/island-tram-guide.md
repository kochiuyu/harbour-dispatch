# Hong Kong Island street tram guide

The Explorer's **Hong Kong Island trams** Finder entry opens an official stop
guide. Choose a direction to step through its platform sequence or choose a
stop directly. The map pins are dated public survey points, not precise
boarding instructions. This is not the Peak Tram.

- [Transport Department stop coordinates](https://static.data.gov.hk/td/routes-fares-xml/STOP_TRAM.xml)
- [Transport Department directed route-stop sequences and trilingual names](https://static.data.gov.hk/td/routes-fares-xml/RSTOP_TRAM.xml)
- [Hong Kong Tramways' current map](https://www.hktramways.com/en/interactive-map)

The Transport Department snapshot used here reports data as of December 8,
2026: 117 distinct stop IDs and 427 stop visits across 12 directed sequences.
Some public operator codes are corroborated separately, and not all operator
points or temporary boarding changes are in the TD snapshot. Leave uncertain
codes blank. An illustrative vehicle does not imply a scheduled or live arrival.
The street mesh uses the existing mapped track geometry (OpenStreetMap
contributors); the guide does not alter terrain or assign TD stop points
to the simulation's differently sourced route order.

Coordinates are HK1980 Grid (EPSG:2326). The map offset is E minus
839111.8957254 m and 832867.4188260 m minus N. Distinct sides and stops with
matching names remain separate. Stops are not snapped to tracks or given
invented platforms, heights, entrances or timetable predictions.

Data sources SHA-256: STOP_TRAM.xml
581b8647c4d1a1bc9714dc9982c2b470f59288b6add32c66fcb02287d5ef5d4f;
RSTOP_TRAM.xml c6009927a77de9d682c69f167b559ca7458abe9c10d18d7676c3701748dfb518.
