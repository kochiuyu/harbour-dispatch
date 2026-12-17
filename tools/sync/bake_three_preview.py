"""Convert a master dist snapshot into a standalone regional Three.js data packet."""
import argparse
import base64
import hashlib
import io
import json
import os
import struct
import tempfile
from pathlib import Path

from PIL import Image


# Nam Shan, Hing Man and Wan Tau Tong: lock complete original tower records including the roof triangles.
# The five station-area towers are absent from the regional packet source.
RENTAL_RECORDS = {
    "3515533602T20050430": "346ffa8e2dc96caa2afbfa49385ed6c53232812bde4be8962aa515c429362dfb",
    "3537533647T20050430": "592d7019dad6d5c88710cbff587c1ac30c835a88e45c2dfb1d3b356fe97ae285",
    "3543033701T20050430": "175e12f35fe37c6c61a67ef045d4700f884042f0e478568c3bfb9ab80b4e7d4d",
    "4200314296T20050430": "48b06093ae67b23542711df1e84cc1b0629ae8e62c3be90db992a6e35604a680",
    "3563021675T20050430": "8233e35cc4c731f6710bffd89b3167474665356eda755d3ecee47a1550584b0a",
    "3569221741T20050430": "7d7082f7fdfd2b8695f620e2c0f02a4fe11f0df6117b4ee1565ed1e14982fccb",
    "3571921777T20050430": "de89d9e3af51ecb02203185dc7254b5256a79878bed7cf5a4f5395271419f6b9",
    "3562621569T20050430": "159148c1a77d45aeb01a10efb0eb922b4ff6278ee13615b7896d1ace3d77dff7",
    "3565821525T20050430": "0518fb789725f9a370aa76df04c0fc86b4da506489867ea86f3523baa811ff06",
}


def unique_packets(packets, replaced):
    """Different master tiles may carry the same building in a different batch."""
    seen = set()
    for packet in packets:
        buf = base64.b64decode(packet, validate=True)
        keep = bytearray()
        offset = 0
        while offset < len(buf):
            height, style, rings, points, indices = struct.unpack_from("<5h", buf, offset)
            end = offset + 2 * (5 + rings + 2 * points + indices)
            if rings < 1 or points < 3 or indices < 0 or indices % 3 or end > len(buf):
                raise ValueError(f"Invalid footprint at byte {offset}")
            record = buf[offset:end]
            if record not in seen:
                if rings == 1 and ((style == 0 and height in (260, 262, 266, 295)) or (style == 2 and height in (980, 982, 987, 1172))):
                    digest = hashlib.sha256(record).hexdigest()
                    if digest in RENTAL_RECORDS.values():
                        replaced.add(digest)
                        offset = end
                        continue
                keep.extend(record)
                seen.add(record)
            offset = end
        if keep:
            yield base64.b64encode(keep).decode()


def convert(source):
    hashes = {}

    def read(path):
        content = path.read_bytes()
        hashes[path.relative_to(source).as_posix()] = hashlib.sha256(content).hexdigest()
        return content

    terrain = json.loads(read(source / "terrain-data.json"))
    cells = base64.b64decode(terrain["cells"], validate=True)
    photo = Image.open(io.BytesIO(read(source / "northern-chart.webp"))).convert("RGB")
    cols, rows = terrain["cols"], terrain["rows"]
    if len(cells) != cols * rows * 4 or min(cols, rows) < 2:
        raise ValueError("Invalid regional terrain grid")
    grid = bytearray()
    for j in range(rows):
        py = round(j / (rows - 1) * (photo.height - 1))
        for i in range(cols):
            height, coast, _ = struct.unpack_from("<HBB", cells, 4 * (j * cols + i))
            signed = (coast - 128) * 2
            h = max(2, round(height * min(1, signed / 32))) if signed >= 0 else max(-55, signed)
            rgb = photo.getpixel((round(i / (cols - 1) * (photo.width - 1)), py))
            grid.extend(struct.pack("<hBBB", h, *rgb))

    def packets():
        yield terrain["buildings"]
        def tiled(items):
            for tile in items:
                if isinstance(tile, dict):
                    for key in ("skyline", "detail", "buildings"):
                        if tile.get(key):
                            yield tile[key]
        for group in terrain.values():
            if isinstance(group, list):
                yield from tiled(group)
        for path in sorted(source.rglob("*-buildings.json")):
            yield from tiled(json.loads(read(path))["tiles"])

    replaced = set()
    blocks = list(unique_packets(packets(), replaced))
    if replaced != set(RENTAL_RECORDS.values()):
        raise ValueError("Rental source records changed")
    source_js = read(source / "outdoors.js").decode()
    housing, _ = json.JSONDecoder().raw_decode(source_js.split("const rentalBlocks=", 1)[1])
    if len(housing) != 14 or {b["csuid"] for b in housing} != set(RENTAL_RECORDS) | {
        "4200814183T20050430", "4200614088T20050430",
        "3576321712T20050430", "3580321792T20050430", "3569921628T20050430"
    }:
        raise ValueError("Expected fourteen distinct rental blocks")
    rentals = [{k: b[k] for k in ("csuid", "old", "height", "ring", "faces")} for b in housing]
    highway = read(source / "highway-data.js").decode("utf-8-sig")
    segments = json.loads(highway[highway.index("{"):highway.rindex("}") + 1])["segments"]
    roads = list(terrain["roads"]["major"])
    for segment in segments:
        if not segment["pending"] and segment["kind"] != "tunnel":
            roads.extend([max(6, segment["lanes"] * 3.2), path] for path in segment["paths"])
    return dict(cols=cols, rows=rows, x0=terrain["x0"]/.022, z0=terrain["z0"]/.022,
                step=terrain["step"]/.022, grid=base64.b64encode(grid).decode(),
                blocks=blocks, rentals=rentals, roads=roads, sourceHashes=hashes)


def main():
    dist = Path(__file__).resolve().parent / "dist"
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source-dir", type=Path, default=dist)
    parser.add_argument("--output", type=Path, default=dist / "harbour-three-data.js")
    parser.add_argument("--check", action="store_true", help="Exit 1 if output differs; never write")
    args = parser.parse_args()
    data = convert(args.source_dir)
    content = ("window.HarbourThreeData=" + json.dumps(data, separators=(",", ":")) + ";\n").encode()
    output = args.output
    if output.is_file() and output.read_bytes() == content:
        print("Current:", output)
        return 0
    if args.check:
        print("Stale or missing:", output)
        return 1
    output.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=output.parent, delete=False) as temp:
        name = Path(temp.name)
        try:
            temp.write(content)
        finally:
            temp.close()
    try:
        os.replace(name, output)
    finally:
        name.unlink(missing_ok=True)
    print(f"{output}: {len(data['sourceHashes'])} inputs, {len(data['blocks'])} packets, {len(data['roads'])} paths")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
