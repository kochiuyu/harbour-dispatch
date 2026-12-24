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


# Hung Fuk, Hoi Lai and Kwai Chung estates. Byte offsets in the decoded skyline layer. Keep the
# original ring and triangle data in source order within this inclusion list.
STATION_INCLUSIONS = {
    "station-areas/station-5-9.json": (
        "327611c535015abf3bad390f7e2bf46a10ba552b3027aa27e85a306460759722",
        (-21375, -375), "skyline", (
            ("Hung Yuet", 180, 740, "358fff8947319e729fe9ed0c8753351a3136c7eddfce341f247ff47179d49787"),
            ("Hung Cheong", 920, 972, "d9edbe10cc6df0c7d3a041a0e35ee66c30ca4292f7e1a8f33ff0c06da1989a98"),
            ("Hung Long", 2852, 670, "c46af1811cf4295684f1e710342dd0b9a7eaafad3271e6a79a0d4620d6ea4c7d"),
            ("Hung Yat", 3522, 712, "e7d7f11a9038f6d014ca655404c97d98d39c04743fb3dc20282afcabfc1ee9f1"),
            ("Hung Lok", 1892, 960, "d007efbac1063a82253b59ea15a35aef8c58492af8e0ed9e8ceab249ca7d2e0b"),
            ("Hung Hei", 4234, 782, "237c30aaf579cc5edb8a271a15ee8bfbc7d360c5a269439b0c98c5b4f46e6a60"),
        ),
    ),
    "station-areas/station-8-12.json": (
        "b6882812e742b8f4e797d828788dc54f114fd303fcb46b1e4cd5efd8bd2874a2",
        (-6375, 11625), "skyline", (
            ("Hoi Lai PRH Hoi Fai House (Block 3)", 40, 360, "0e8c77974a849925230a756fc1d23fe57f4f22f617a0fa4540165ea01ac3874a"),
            ("Hoi Lai PRH Hoi Yin House (Block 4)", 1170, 430, "43729a0abf3c52f3aed7580b6a3c825f407e3b651ecff74dfdbf63e3a101f073"),
            ("Hoi Lai PRH Hoi Wai House (Block 7)", 1500, 350, (-5625, 11625), "6cbf83b3f60c91db6a214ace6177ecd2711439c475c19a20d2ff8a037964216b"),
            ("Hoi Lai PRH Hoi Chi House (Block 8)", 530, 410, (-5625, 11625), "243cc33547373d6e02d092a9bf4505432c6c7405086967cb6e5e2ec647fe8219"),
            ("Hoi Lai PRH Hoi Shui House (Block 9)", 940, 560, (-5625, 11625), "7a11f646fe99b88e404dea290ef2da8ee1bb9231e5bc6e2fb6d05729f51a1040"),
        ),
    ),
    # Kwai Chung Estate PRH. Each paired block label is one principal ring.
    "station-areas/station-8-11.json": (
        "d3dab96021b95c1c865ad71181ec3c2e3a8b1cdb6cb95da87e4a1a8cdf791a0b",
        (-7875, 7125), "skyline", (
            ("Hiu Kwai House (Blocks 13–14)", 610, 1080, "d29d6b4c77fd82ca028349d8ff624b0ad503ba5624980e3cbfb0a8c0f02941f4"),
            ("Ying Kwai House (Block 15)", 4580, 750, "7232e62dc8289d8c55b80bdc175eafdbb973fd8344251fd5ade477b37f463421"),
            ("Yuk Kwai House (Block 16)", 3710, 750, "c28580bdac9a7bf8a32d551acddc90753750363d2158616f8125bc595e48c22c"),
            ("Nga Kwai House (Block 17)", 2950, 760, "b9db1a3ae9455e1fc6f5e07cd6f445e49d3dc54629f14b71de1d26d4b55ec0a0"),
            ("Yat Kwai House (Blocks 18–19)", 1690, 1090, "ebe04487b89d9715decf3b2d56edf4a88e33a761bda9a0c8da1536405438ac0c"),
            # Southern tile. Yan Kwai's phase is unconfirmed.
            ("Yan Kwai House", 2880, 120, (-7875, 7875), "e6be4be8fdca86f8bc8500d029e21a19f19327096bb5f941d6d9c0ee58d5b003"),
            ("Chau Kwai House (Block 3)", 4030, 330, (-7875, 7875), "0c903551a6ae16e8b7b6e15015c850b505a0e74dbb4c49d2b9738828b0cc549e"),
            ("Kwai Fong Estate PRH Kwai Chi House", 9534, 120, (-7875, 8625), "f8af1e12e561907c4ac8055a77b87cf2c0089996d1620bdfd0fb1148a0dbb965"),
        ),
    ),
    # Siu Hong Court, Home Ownership Scheme (R/S/T, then O/P/Q and M).
    "station-areas/station-4-10.json": (
        "290e0002398b05a5c5570be5e84da775bac792f86411e3848727bf9751191f55",
        (-23625, 2625), "skyline", (
            ("Siu Kei", 1890, 260, "465ffcdee8067f9b886649ba290652ff7e6d3b081649fa67ae243f14f49dc4f9"),
            ("Siu Ning", 0, 240, "e3f91dbe3da1af0764aa8690f8e611a4d6e934f735f3dcd40773535676adef32"),
            ("Siu Tai", 1630, 260, "6a2dc02763c52af8700d33ca52373a8eb5a649c6777f0b359c1015e1a323f5ab"),
            ("Siu Fai", 3230, 260, "1e1bc715a888626f907a982f9683056c98f93fd150e59166a40213543631c0bf"),
            ("Siu Lok", 2390, 260, "e48782e1b8e50bd95202e26b9b8cdc3f9a164231fbf367908d177d84ed887d73"),
            ("Siu Lai", 2150, 240, "236323ef202418da13f2ca4c649c6576cc9766bc93f2302b55f0f029d0c3b595"),
            ("Siu Ho", 2930, 300, "851b344f611a4004e53bad5c012d19854e996f5b011a54ae44624dad5f701664"),
        ),
    ),
    # Richland Gardens, Private Sector Participation Scheme.
    "station-areas/station-10-12.json": (
        "df7301774ed5c9ef9dedeed39d6df6bed22cdc7c883be4cfdd4e7c9c351e58fb",
        (375, 11625), "skyline", (
            ("Richland Gardens PSPS Block 7", 1880, 280, "bfd055989ad0503ee26976d20943f4e1ba2b4de0e3a9b7852e273bbb950efd69"),
            ("Richland Gardens PSPS Block 8", 2430, 270, "e8d6ac2af4b69143c982429fe9a7cfe9f3456d1b63bccb0353ef9605a8492f1e"),
            ("Richland Gardens PSPS Block 11", 2700, 280, "c48a8ddaa118b5b303a4c5ea81ba02b65c3ea470496e0a1318090f0cfb1e38a2"),
            ("Richland Gardens PSPS Block 12", 2160, 270, "4fcb23820a165e5e7d753b911a9dd8cb25704704a9e5b210af23629cdb6d7715"),
            ("Richland Gardens PSPS Block 13", 3800, 270, "7785647f7ab87e13be7830cc8eb9cd5bfd96f18f6ed61e5d602b2d0671802277"),
            ("Richland Gardens PSPS Block 3", 1182, 260, "79634b264f968364947c0a7a87ed537a5564892a6dba1fbedbc5669cfae5cee8"),
            ("Richland Gardens PSPS Block 4", 3240, 280, "0ba4b799dba6d9fc161cf475b2534e132c6e5fb7dfe05c26d40a9125fd8977f4"),
            ("Richland Gardens PSPS Block 5", 2980, 260, "519dca25378ae34d5044bd56380175f6f338c2a4c2745bd9e0434289a0fce95e"),
            ("Richland Gardens PSPS Block 6", 708, 260, "92ea641389d0445e79c762a9a69e211e8b56fcc8755aca15bd31ac6beda4487f"),
            ("Richland Gardens PSPS Block 9", 3520, 280, "6b05e8fade14e529f34bda60df164934f8ce37e7eacb692fbfad0cf12499cf0a"),
            ("Richland Gardens PSPS Block 10", 0, 280, "6887a14e611eefff2e5b4739ce60549d37e3ddf035e1548aa65082630a76eed0"),
        ),
    ),
    "station-areas/station-10-14.json": (
        "9e91016c32e8099598fcc6d3ffcc8e8ce39fe29a56fd7bb394296fe7357b30f3",
        (4125, 18375), "skyline", (
            ("Tsui Wan TPS Tsui Fuk House (Block A)", 0, 100, "f8ce8cd91977e9e2cd9cc0a5f26f911e411996f996d8db94590e13395d9fc7a4"),
            ("Tsui Wan TPS Tsui Shou House (Block B)", 220, 100, (3375, 18375), "3f5e516d831cb36748e8c32048d75debd75bf162b7d6cb2db0d3dcca7bfe2ebc"),
        ),
    ),
    # Tung Yuk Court HOS, Block E only.
    "station-areas/station-10-13.json": (
        "27ae18d2f281897b3a533a42da0e9cba91bb1f02cf70399c406ecbe4668735bc",
        (2625, 16875), "skyline", (
            ("Tung Yuk Court HOS Tung Ning House (Block E)", 2060, 400, "0271fdcd2d005f589ddfbf111a6e55ab783a433584536397a2b3adf2a66b5d64"),
        ),
    ),
    "station-areas/station-9-11.json": (
        "2577690e436695c10bd06254570189ee52de7da23af83c570c4c875e4057ca24",
        (-1875, 7125), "skyline", (
            ("Sun Tin Wai PRH Yu Wai House", 680, 160, "0dc726f7e22beb00ebabd88913d2505b12cacea6ebb670934ab207b9c340e0cd"),
            ("Hin Yiu PRH Hin Yiu House", 1080, 210, (-3375, 7875), "341b01790efca9901bfe5f8ccfdd936af2d3cc988ef09982502c6404b8fa883b"),
            ("Hin Keng TPS Hin Tak House (Block 2)", 3274, 90, (-3375, 7875), "84e4923c3865a326f6c86959419c3f59373b85ecd193ea3d61bb4dd25f154bb4"),
            ("Hin Keng TPS Hin Pui House (Block 1)", 1760, 130, (-3375, 7875), "e815b7821c5de94fadd858b52c4bc0ff9bc6b37ed09b95c6db391b0e5b9424eb"),
        ),
    ),
}


def station_packets(source, read):
    for name, (packet_hash, coords, layer, records) in STATION_INCLUSIONS.items():
        raw = read(source / name)
        if hashlib.sha256(raw).hexdigest() != packet_hash:
            raise ValueError(f"Changed station packet: {name}")
        tiles = json.loads(raw)["tiles"]
        decoded = {}
        for house, start, size, *override, record_hash in records:
            location = coords
            if override:
                [location] = override
            if location not in decoded:
                matches = [t for t in tiles if (t["x"], t["z"]) == location]
                if len(matches) != 1:
                    raise ValueError(f"Expected one station tile: {name} {location}")
                decoded[location] = base64.b64decode(matches[0][layer], validate=True)
            data = decoded[location]
            record = data[start:start + size]
            if len(record) != size or hashlib.sha256(record).hexdigest() != record_hash:
                raise ValueError(f"Changed station record: {name} {location} {house}")
            yield base64.b64encode(record).decode()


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
        yield from station_packets(source, read)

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
