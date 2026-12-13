"""Second stage of the reviewed classroom build. Keep the old map and other lessons intact."""
from hashlib import sha256
from io import BytesIO
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

from zip_member import change_one

MENU = "simulations/index.html"
LESSON = "simulations/mountain-rescue/index.html"
NEW_MAP = "Mountain-Rescue-Map.html"


def check(ok, message):
    if not ok:
        raise ValueError(message)


def digest(data):
    return sha256(data).hexdigest()


def records(z, raw):
    entries = sorted(z.infolist(), key=lambda v: v.header_offset)
    limits = [v.header_offset for v in entries[1:]] + [z.start_dir]
    return {v.filename: raw[v.header_offset:end] for v, end in zip(entries, limits, strict=True)}


def migrate(original, changes, recipe):
    """Require the exact 38-member release, two replacements, and 21 named additions."""
    check(digest(original) == recipe["base_sha256"], "Unexpected pre-migration ZIP")
    check({name: digest(data) for name, data in changes.items()} == recipe["files"],
          "Rescue member list or contents differ from review")
    replace = {MENU, LESSON}
    with ZipFile(BytesIO(original)) as old:
        names = old.namelist()
        check(len(set(names)) == len(names) == 38 and old.testzip() is None, "Invalid classroom base")
        check(set(changes).intersection(names) == replace, "Unexpected replacement")
        additions = sorted(set(changes).difference(names))
        check(len(additions) == 21 and NEW_MAP in additions, "Unexpected rescue additions")
        for name in additions:
            check(name in {NEW_MAP, "study-data.js", "simulations/covers/lion-rock.svg"} or
                  (name.startswith("simulations/mountain-rescue/") and name.count("/") == 2
                   and name.endswith((".html", ".js", ".css")) and "\\" not in name and ":" not in name),
                  f"Unexpected ZIP path {name}")
        before = records(old, original)
        comment = old.comment
    # Reuse the locked 38-member transform twice. Each pass still proves that 37 records did not move
    # within their own local header and payload. Preserve their order before appending the new files.
    revised = change_one(original, MENU, changes[MENU])
    revised = change_one(revised, LESSON, changes[LESSON])
    output = BytesIO(revised)
    with ZipFile(output, "a") as archive:
        for name in additions:
            info = ZipInfo(name, (1980, 1, 1, 0, 0, 0))
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            archive.writestr(info, changes[name], compress_type=ZIP_DEFLATED, compresslevel=9)
    data = output.getvalue()
    with ZipFile(BytesIO(data)) as new:
        check(new.namelist() == names + additions and new.comment == comment, "ZIP layout changed")
        check(new.testzip() is None, "Invalid classroom CRC")
        after = records(new, data)
        check({n for n in names if before[n] != after[n]} == replace, "Unrelated classroom change")
        for name in changes:
            check(new.read(name) == changes[name], f"Incorrect member {name}")
    return data
