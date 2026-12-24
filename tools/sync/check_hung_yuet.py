"""Source-only Cinema regression against d1bc005. Run with python3 -B."""
import base64
import hashlib
import json
import re
import struct
import unittest
from pathlib import Path
from unittest.mock import patch

import bake_three_preview as cinema
from preview import inputs

DIST = Path(__file__).resolve().parents[2] / "dist"
NAME = "station-areas/station-5-9.json"
RECORDS = (
    ("358fff8947319e729fe9ed0c8753351a3136c7eddfce341f247ff47179d49787", (810, 2, 1, 74, 216)),  # Hung Yuet
    ("d9edbe10cc6df0c7d3a041a0e35ee66c30ca4292f7e1a8f33ff0c06da1989a98", (817, 2, 2, 97, 285)),  # Hung Cheong
    ("c46af1811cf4295684f1e710342dd0b9a7eaafad3271e6a79a0d4620d6ea4c7d", (822, 2, 1, 67, 195)),  # Hung Long
    ("e7d7f11a9038f6d014ca655404c97d98d39c04743fb3dc20282afcabfc1ee9f1", (815, 2, 2, 71, 207)),  # Hung Yat
    ("d007efbac1063a82253b59ea15a35aef8c58492af8e0ed9e8ceab249ca7d2e0b", (818, 2, 1, 96, 282)),  # Hung Lok
    ("237c30aaf579cc5edb8a271a15ee8bfbc7d360c5a269439b0c98c5b4f46e6a60", (736, 2, 2, 78, 228)),  # Hung Hei
)


HOI = "station-areas/station-8-12.json"
HOI_RECORDS = (
    ("0e8c77974a849925230a756fc1d23fe57f4f22f617a0fa4540165ea01ac3874a", (1172, 2, 1, 36, 102)),
    ("43729a0abf3c52f3aed7580b6a3c825f407e3b651ecff74dfdbf63e3a101f073", (1161, 2, 1, 43, 123)),
    ("6cbf83b3f60c91db6a214ace6177ecd2711439c475c19a20d2ff8a037964216b", (1142, 2, 1, 35, 99)),
    ("243cc33547373d6e02d092a9bf4505432c6c7405086967cb6e5e2ec647fe8219", (1142, 2, 1, 41, 117)),
    ("7a11f646fe99b88e404dea290ef2da8ee1bb9231e5bc6e2fb6d05729f51a1040", (1143, 2, 1, 56, 162)),
)


KWAI = "station-areas/station-8-11.json"
KWAI_RECORDS = (
    ("d29d6b4c77fd82ca028349d8ff624b0ad503ba5624980e3cbfb0a8c0f02941f4", (1149, 2, 1, 108, 318)),
    ("7232e62dc8289d8c55b80bdc175eafdbb973fd8344251fd5ade477b37f463421", (1194, 2, 1, 75, 219)),
    ("c28580bdac9a7bf8a32d551acddc90753750363d2158616f8125bc595e48c22c", (1245, 2, 1, 75, 219)),
    ("b9db1a3ae9455e1fc6f5e07cd6f445e49d3dc54629f14b71de1d26d4b55ec0a0", (1174, 2, 1, 76, 222)),
    ("ebe04487b89d9715decf3b2d56edf4a88e33a761bda9a0c8da1536405438ac0c", (1135, 2, 1, 109, 321)),
    ("e6be4be8fdca86f8bc8500d029e21a19f19327096bb5f941d6d9c0ee58d5b003", (661, 2, 1, 12, 30)),
    ("0c903551a6ae16e8b7b6e15015c850b505a0e74dbb4c49d2b9738828b0cc549e", (1093, 2, 1, 33, 93)),
    ("f8af1e12e561907c4ac8055a77b87cf2c0089996d1620bdfd0fb1148a0dbb965", (754, 2, 1, 12, 30)),
)


HOS = "station-areas/station-4-10.json"
HOS_RECORDS = (
    ("465ffcdee8067f9b886649ba290652ff7e6d3b081649fa67ae243f14f49dc4f9", (798, 2, 1, 26, 72)),
    ("e3f91dbe3da1af0764aa8690f8e611a4d6e934f735f3dcd40773535676adef32", (719, 2, 1, 24, 66)),
    ("6a2dc02763c52af8700d33ca52373a8eb5a649c6777f0b359c1015e1a323f5ab", (695, 2, 1, 26, 72)),
    ("1e1bc715a888626f907a982f9683056c98f93fd150e59166a40213543631c0bf", (957, 2, 1, 26, 72)),
    ("e48782e1b8e50bd95202e26b9b8cdc3f9a164231fbf367908d177d84ed887d73", (955, 2, 1, 26, 72)),
    ("236323ef202418da13f2ca4c649c6576cc9766bc93f2302b55f0f029d0c3b595", (792, 2, 1, 24, 66)),
    ("851b344f611a4004e53bad5c012d19854e996f5b011a54ae44624dad5f701664", (953, 2, 1, 30, 84)),
)


SUN_TIN_WAI = "station-areas/station-9-11.json"
TUNG_YUK = "station-areas/station-10-13.json"
SINGLE_RECORDS = (
    ("0271fdcd2d005f589ddfbf111a6e55ab783a433584536397a2b3adf2a66b5d64", (1149, 2, 1, 40, 114)),
    ("0dc726f7e22beb00ebabd88913d2505b12cacea6ebb670934ab207b9c340e0cd", (526, 2, 1, 16, 42)),
    ("341b01790efca9901bfe5f8ccfdd936af2d3cc988ef09982502c6404b8fa883b", (1094, 2, 1, 21, 57)),
    ("84e4923c3865a326f6c86959419c3f59373b85ecd193ea3d61bb4dd25f154bb4", (973, 2, 1, 9, 21)),
    ("e815b7821c5de94fadd858b52c4bc0ff9bc6b37ed09b95c6db391b0e5b9424eb", (980, 2, 1, 13, 33)),
)
TSUI_WAN = "station-areas/station-10-14.json"
TSUI_RECORDS = (
    ("f8ce8cd91977e9e2cd9cc0a5f26f911e411996f996d8db94590e13395d9fc7a4", (872, 2, 1, 10, 24)),
    ("3f5e516d831cb36748e8c32048d75debd75bf162b7d6cb2db0d3dcca7bfe2ebc", (768, 2, 1, 10, 24)),
)
RICHLAND = "station-areas/station-10-12.json"
PSPS_RECORDS = (
    ("bfd055989ad0503ee26976d20943f4e1ba2b4de0e3a9b7852e273bbb950efd69", (942, 2, 1, 28, 78)),
    ("e8d6ac2af4b69143c982429fe9a7cfe9f3456d1b63bccb0353ef9605a8492f1e", (942, 2, 1, 27, 75)),
    ("c48a8ddaa118b5b303a4c5ea81ba02b65c3ea470496e0a1318090f0cfb1e38a2", (949, 2, 1, 28, 78)),
    ("4fcb23820a165e5e7d753b911a9dd8cb25704704a9e5b210af23629cdb6d7715", (977, 2, 1, 27, 75)),
    ("7785647f7ab87e13be7830cc8eb9cd5bfd96f18f6ed61e5d602b2d0671802277", (972, 2, 1, 27, 75)),
    ("79634b264f968364947c0a7a87ed537a5564892a6dba1fbedbc5669cfae5cee8", (975, 2, 1, 26, 72)),
    ("0ba4b799dba6d9fc161cf475b2534e132c6e5fb7dfe05c26d40a9125fd8977f4", (970, 2, 1, 28, 78)),
    ("519dca25378ae34d5044bd56380175f6f338c2a4c2745bd9e0434289a0fce95e", (970, 2, 1, 26, 72)),
    ("92ea641389d0445e79c762a9a69e211e8b56fcc8755aca15bd31ac6beda4487f", (969, 2, 1, 26, 72)),
    ("6b05e8fade14e529f34bda60df164934f8ce37e7eacb692fbfad0cf12499cf0a", (942, 2, 1, 28, 78)),
    ("6887a14e611eefff2e5b4739ce60549d37e3ddf035e1548aa65082630a76eed0", (942, 2, 1, 28, 78)),
)


def digest(value):
    return hashlib.sha256(json.dumps(value, separators=(",", ":")).encode()).hexdigest()


def footprints(packets):
    for packet in packets:
        data = base64.b64decode(packet, validate=True)
        offset = 0
        while offset < len(data):
            _, _, rings, points, indices = struct.unpack_from("<5h", data, offset)
            start = offset + 10 + 2 * rings
            end = start + points * 4
            yield list(struct.iter_unpack("<hh", data[start:end]))
            offset = end + 2 * indices


class HungFuk(unittest.TestCase):
    def test_export(self):
        data = cinema.convert(DIST)
        self.assertEqual(data, cinema.convert(DIST))
        self.assertEqual(data["sourceHashes"][NAME], inputs(DIST, DIST)[NAME])
        self.assertEqual(data["sourceHashes"][TSUI_WAN], inputs(DIST, DIST)[TSUI_WAN])
        self.assertEqual(data["sourceHashes"][TUNG_YUK], inputs(DIST, DIST)[TUNG_YUK])
        self.assertEqual(data["sourceHashes"][SUN_TIN_WAI], inputs(DIST, DIST)[SUN_TIN_WAI])
        for packet, (expected, header) in zip(data["blocks"][-len(SINGLE_RECORDS):], SINGLE_RECORDS, strict=True):
            raw = base64.b64decode(packet, validate=True)
            self.assertEqual(hashlib.sha256(raw).hexdigest(), expected)
            self.assertEqual(struct.unpack_from("<5h", raw), header)
        data["blocks"] = data["blocks"][:-len(SINGLE_RECORDS)]
        for packet, (expected, header) in zip(data["blocks"][-len(TSUI_RECORDS):], TSUI_RECORDS, strict=True):
            raw = base64.b64decode(packet, validate=True)
            self.assertEqual(hashlib.sha256(raw).hexdigest(), expected)
            self.assertEqual(struct.unpack_from("<5h", raw), header)
        data["blocks"] = data["blocks"][:-len(TSUI_RECORDS)]
        self.assertEqual(data["sourceHashes"][RICHLAND], inputs(DIST, DIST)[RICHLAND])
        for packet, (expected, header) in zip(data["blocks"][-len(PSPS_RECORDS):], PSPS_RECORDS, strict=True):
            raw = base64.b64decode(packet, validate=True)
            self.assertEqual(hashlib.sha256(raw).hexdigest(), expected)
            self.assertEqual(struct.unpack_from("<5h", raw), header)
        data["blocks"] = data["blocks"][:-len(PSPS_RECORDS)]
        self.assertEqual(data["sourceHashes"][HOS], inputs(DIST, DIST)[HOS])
        for packet, (expected, header) in zip(data["blocks"][-7:], HOS_RECORDS, strict=True):
            raw = base64.b64decode(packet, validate=True)
            self.assertEqual(hashlib.sha256(raw).hexdigest(), expected)
            self.assertEqual(struct.unpack_from("<5h", raw), header)
        data["blocks"] = data["blocks"][:-7]
        self.assertEqual(data["sourceHashes"][KWAI], inputs(DIST, DIST)[KWAI])
        for packet, (expected, header) in zip(data["blocks"][-len(KWAI_RECORDS):], KWAI_RECORDS, strict=True):
            raw = base64.b64decode(packet, validate=True)
            self.assertEqual(hashlib.sha256(raw).hexdigest(), expected)
            self.assertEqual(struct.unpack_from("<5h", raw), header)
        data["blocks"] = data["blocks"][:-len(KWAI_RECORDS)]
        self.assertEqual(data["sourceHashes"][HOI], inputs(DIST, DIST)[HOI])
        for packet, (expected, header) in zip(data["blocks"][-5:], HOI_RECORDS, strict=True):
            raw = base64.b64decode(packet, validate=True)
            self.assertEqual(hashlib.sha256(raw).hexdigest(), expected)
            self.assertEqual(struct.unpack_from("<5h", raw), header)
        data["blocks"] = data["blocks"][:-5]
        original, added = data["blocks"][:-len(RECORDS)], data["blocks"][-len(RECORDS):]
        self.assertEqual(digest(original), "7455167c5891ca4c8afafe8334fb5eba8a78843dcd84c9f07c2e439428aff1d2")
        self.assertEqual(len(data["rentals"]), 14)
        self.assertEqual(digest(data["rentals"]), "743c48d9ad6d2edcb6ec3bd425dd214ad9134d0a33d9d2cef2b2b54130a4acc2")
        self.assertEqual(digest(data["grid"]), "543d5b58d464974fa3502d52e37d2ad6d07e0231be7a30e62c633426eec3c221")
        checked = []
        for packet, (expected, header) in zip(added, RECORDS, strict=True):
            raw = base64.b64decode(packet, validate=True)
            self.assertEqual(hashlib.sha256(raw).hexdigest(), expected)
            self.assertEqual(struct.unpack_from("<5h", raw), header)
            [points] = footprints([packet])
            checked.extend(points)
        # The renderer selects just this six-record district by content.
        combined = b"".join(base64.b64decode(packet) for packet in added)
        self.assertEqual(hashlib.sha256(combined).hexdigest()[:13], "3fbedbb671623")
        x, z = zip(*checked)
        left, right, top, bottom = min(x), max(x), min(z), max(z)

        def check_clear(points):
            xs, zs = zip(*points)
            self.assertTrue(max(xs) < left or min(xs) > right or max(zs) < top or min(zs) > bottom)

        count = 0
        for points in footprints(original):
            check_clear(points)
            count += 1
        self.assertEqual(count, 56400)
        for shell in data["rentals"]:
            check_clear(shell["ring"])

    def test_source_guards(self):
        with self.assertRaises(FileNotFoundError):
            list(cinema.station_packets(DIST / "missing", Path.read_bytes))
        with self.assertRaisesRegex(ValueError, "Changed station packet"):
            list(cinema.station_packets(DIST, lambda path: path.read_bytes() + b" "))
        for name in (NAME, HOI, KWAI, HOS, RICHLAND, TSUI_WAN, TUNG_YUK, SUN_TIN_WAI):
            self.check_guards(name)

    def check_guards(self, name):
        spec = cinema.STATION_INCLUSIONS[name]
        for i, record in enumerate(spec[-1]):
            records = list(spec[-1])
            records[i] = (*record[:-1], "0" * 64)
            with self.subTest(house=record[0]), patch.dict(cinema.STATION_INCLUSIONS, {name: (*spec[:-1], records)}):
                with self.assertRaisesRegex(ValueError, "Changed station record: .*" + re.escape(record[0])):
                    list(cinema.station_packets(DIST, Path.read_bytes))


if __name__ == "__main__":
    unittest.main()
