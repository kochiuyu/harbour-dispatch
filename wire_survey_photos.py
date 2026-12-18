"""Point the 2D chart and the 3D terrain at the baked survey photographs."""
import json
from hashlib import sha256
from pathlib import Path

DIST = Path(__file__).resolve().parent / "dist"
MARKER = "const surveyHillPhotos=/*survey-hill-photos*/["


def source():
    photos = json.loads((DIST / "survey-hill-photos.json").read_text())
    lines = []
    for photo in photos:
        image = (DIST / photo["file"]).read_bytes()
        digest = sha256(image).hexdigest()[:12]
        frame = ",".join(str(int(v)) if float(v).is_integer() else str(v) for v in photo["frame"])
        before = photo.get("before") or ""
        lines.append(
            "      {id:'%s',src:'%s?v=%s',frame:[%s],clip:'%s',before:'%s'}"
            % (photo["id"], photo["file"], digest, frame, photo["clip"], before)
        )
    return MARKER + "\n" + ",\n".join(lines) + "\n    ];"


def replace(path, body):
    text = path.read_text()
    start = text.index(MARKER)
    end = text.index("];", start)
    path.write_text(text[:start] + body + text[end + 2:])
    print(path.name, "wired")


if __name__ == "__main__":
    body = source()
    replace(DIST / "ground-detail.js", body)
    replace(DIST / "coast.js", body)
