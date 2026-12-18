# Hills behind Tung Chung

The close ground surface is a 5 m resampling of 10 m Sentinel-2 colour, with slope shading from the Lands Department 5 m terrain survey. At the Lantau Island camera (225% zoom, heading north, 50° tilt) those hills sit far enough from the eye that the close surface fades. The broad land-cover chart then shows through as a soft green and beige wash. The airport at the top of the same view stays sharper because its buildings and the separate terminal photograph are not that faded chart.

`bake_lantau_hills.py` reads the [Lands Department Imagery Map](https://portal.csdi.gov.hk/csdi-webpage/apidoc/ImageryMapAPI) at zoom 17 and reprojects it to a 2 m grid on the existing Explorer metres. The frame is 8 km by 6 km, from 31,500 m west and 15,600 m south of the chart origin: the slopes south of Tung Chung, south of the airport photograph and west of the Discovery Bay course photograph. Alpha follows the map's own terrain grid. Ground below about 50 m, including the town floor and the airport island, keeps the existing chart. The photograph fades in by about 110 m and feathers about 160 m inside the rectangle.

Dim forest is opened with the same kind of monotonic curve the close surface bake uses, so the existing slope lighting does not hide the photograph. The image does not draw roads, buildings, coastline or vegetation of its own. Mapped roads and paths stay on the OpenStreetMap layer already in the chart. Illustrative woodland texture is not applied on top of this photograph. The service does not identify the capture date for these tiles.

Imagery © The Government of the Hong Kong SAR, Lands Department. The chart already shows the Lands Department aerial-photograph credit. Terrain samples used for the mask are the map's existing relief grid.
