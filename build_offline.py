"""Build a self-contained offline copy of the three-level game."""
from base64 import b64encode
from pathlib import Path

dist = Path(__file__).resolve().parent / "dist"
html = (dist / "index.html").read_text(encoding="utf-8")
for name in ("zh.js", "language.js", "model.js", "flight-view.js", "highway-paths.js", "rail-paths.js", "rail.js", "rail-view.js", "traffic.js", "landmark-data.js", "campuses.js", "outdoor-data.js", "north-data.js", "outdoors.js", "road-mesh.js", "harbour-orbit.js", "play.js"):
    code = (dist / name).read_text(encoding="utf-8")
    html = html.replace(f'<script src="{name}"></script>', f"<script>\n{code}\n</script>")
# The hosted chart loads terrain only when 3D is selected. Embed the same
# packet in the offline edition so both views work without a connection.
html = html.replace('id="offline-terrain"></script>', 'id="offline-terrain">' +
                    (dist / "terrain-data.json").read_text(encoding="utf-8") + "</script>")
html = html.replace('id="offline-districts"></script>', 'id="offline-districts">' +
                    (dist / "cbd-buildings.json").read_text(encoding="utf-8") + "</script>")
css = (dist / "ui.css").read_text(encoding="utf-8")
sky = b64encode((dist / "harbour-sky.webp").read_bytes()).decode("ascii")
html = html.replace("imageFrom('harbour-sky.webp')", f"imageFrom('data:image/webp;base64,{sky}')")
html = html.replace('<link rel="stylesheet" href="ui.css">', f"<style>\n{css}\n</style>")
for campus in ("cuhk", "science"):
    filename = f"{campus}-landmark.webp"
    encoded = b64encode((dist / filename).read_bytes()).decode("ascii")
    html = html.replace(f'data-src="{filename}"', f'data-src="data:image/webp;base64,{encoded}"')
for filename in ("tolo-chart.webp", "northern-chart.webp"):
    image = b64encode((dist / filename).read_bytes()).decode("ascii")
    html = html.replace(f'src="{filename}"', f'src="data:image/webp;base64,{image}"')
map_data = b64encode((dist / "harbour-map-data.zip").read_bytes()).decode("ascii")
html = html.replace('href="harbour-map-data.zip" download',
                    f'href="data:application/zip;base64,{map_data}" download="harbour-map-data.zip"')
(dist / "Harbour-Dispatch-Split-Shift.html").write_bytes(html.encode("utf-8"))
