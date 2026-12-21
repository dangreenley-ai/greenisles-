"""Turn assets/models/*.glb into self-contained glTF JSON (assets/models/*.json).
The artifact host serves .json but not .glb, so the game loads the .json copies.
Run after blender/ashvale_export.py."""
import base64, json, pathlib, struct
D = pathlib.Path(__file__).resolve().parent.parent / "assets" / "models"
for p in sorted(D.glob("*.glb")):
    b = p.read_bytes()
    jl = struct.unpack("<I", b[12:16])[0]
    j = json.loads(b[20:20 + jl])
    off = 20 + jl
    bl = struct.unpack("<I", b[off:off + 4])[0]
    j["buffers"][0]["uri"] = "data:application/octet-stream;base64," + base64.b64encode(b[off + 8:off + 8 + bl]).decode()
    p.with_suffix(".json").write_text(json.dumps(j, separators=(",", ":")))
    print(p.stem, p.with_suffix(".json").stat().st_size)
