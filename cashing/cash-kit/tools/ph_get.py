import json, sys, os, urllib.request
op = urllib.request.build_opener(); op.addheaders = [("User-Agent", "Mozilla/5.0 (asset-fetch)")]; urllib.request.install_opener(op)
out = sys.argv[1]
for aid in sys.argv[2:]:
    f = json.load(urllib.request.urlopen(f"https://api.polyhaven.com/files/{aid}"))
    if "gltf" in f:
        g = f["gltf"].get("1k") or f["gltf"][sorted(f["gltf"])[0]]
        g = g["gltf"]; d = os.path.join(out, aid); os.makedirs(d, exist_ok=True)
        urllib.request.urlretrieve(g["url"], os.path.join(d, os.path.basename(g["url"])))
        for rel, info in g.get("include", {}).items():
            p = os.path.join(d, rel); os.makedirs(os.path.dirname(p), exist_ok=True)
            urllib.request.urlretrieve(info["url"], p)
        print("model", aid)
    else:  # texture: 1k jpg diff/nor_gl/rough/arm
        d = os.path.join(out, aid); os.makedirs(d, exist_ok=True)
        for m in ["Diffuse", "nor_gl", "Rough", "arm", "AO"]:
            if m in f and "2k" in f[m]:
                u = f[m]["2k"].get("jpg") or f[m]["2k"].get("png")
                if u: urllib.request.urlretrieve(u["url"], os.path.join(d, m + os.path.splitext(u["url"])[1]))
        print("tex", aid, os.listdir(d))
