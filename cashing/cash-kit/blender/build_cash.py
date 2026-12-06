# Builds the new Cash character (stylised, soft proportions) with an armature and exports cash.glb
# Blender Z-up, front = -Y (exports to glTF +Z front).
import bpy, bmesh, math, sys, os
from mathutils import Vector, Matrix, noise
from mathutils.bvhtree import BVHTree

OUT = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else "cash.glb"
bpy.ops.wm.read_factory_settings(use_empty=True)
scn = bpy.context.scene
dg = lambda: bpy.context.evaluated_depsgraph_get()


def link(o):
    scn.collection.objects.link(o)
    return o


def mat(name):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    return m


def skin_obj(name, verts, edges, radii, root=0):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], edges, [])
    o = link(bpy.data.objects.new(name, me))
    sk = o.modifiers.new("skin", "SKIN")
    sk.use_smooth_shade = True
    sk.branch_smoothing = 1.0
    for i, r in enumerate(radii):
        d = o.data.skin_vertices[0].data[i]
        d.radius = r if isinstance(r, (tuple, list)) else (r, r)
        d.use_root = i == root
    return o


def bake(o, subd=2):
    if subd:
        s = o.modifiers.new("sub", "SUBSURF")
        s.levels = subd
        s.render_levels = subd
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg()))
    o.modifiers.clear()
    old = o.data
    o.data = me
    bpy.data.meshes.remove(old)
    me.shade_smooth() if hasattr(me, "shade_smooth") else None
    for p in me.polygons:
        p.use_smooth = True
    return o


def remesh(o, vs=0.0065, smooth_iters=6):
    # voxel remesh: fuses self-intersecting skin-modifier branches (shoulders, crotch) into one clean surface
    m = o.modifiers.new("rm", "REMESH")
    m.mode = "VOXEL"
    m.voxel_size = vs
    m.adaptivity = 0.0
    m.use_smooth_shade = True
    sm = o.modifiers.new("sm", "SMOOTH")
    sm.factor = 0.6
    sm.iterations = smooth_iters
    bake(o, 0)


def relax(o, centers, radius, iters):
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bm.verts.ensure_lookup_table()
    w = []
    for v in bm.verts:
        d = min((v.co - c).length for c in centers)
        w.append(max(0.0, 1 - d / radius) ** 1.5)
    for _ in range(iters):
        new = []
        for v in bm.verts:
            if w[v.index] <= 0 or not v.link_edges:
                new.append(None)
                continue
            avg = Vector()
            for e in v.link_edges:
                avg += e.other_vert(v).co
            avg /= len(v.link_edges)
            new.append(v.co.lerp(avg, 0.6 * w[v.index]))
        for v, n in zip(bm.verts, new):
            if n is not None:
                v.co = n
    bm.to_mesh(o.data)
    bm.free()


def seg_param(p, a, b):
    ab = b - a
    t = max(0.0, min(1.0, (p - a).dot(ab) / ab.length_squared))
    q = a + ab * t
    return t, (p - q).length, q


def displace(o, fn):
    me = o.data
    me.calc_normals_split() if hasattr(me, "calc_normals_split") else None
    for v in me.vertices:
        p = o.matrix_world @ v.co
        d = fn(p, v.normal)
        if d:
            v.co += v.normal * d


def assign(o, matname):
    o.data.materials.clear()
    o.data.materials.append(mat(matname))


# ---------------- skeleton points (A-pose arms, 45 deg) ----------------
SH = 0.185  # shoulder half width
HC, HX, HY, HZ = 1.572, 0.11, 0.119, 0.139  # head centre / radii
A45 = math.radians(48)
def arm_pts(side):
    sh = Vector((side * SH, 0.0, 1.385))
    d = Vector((side * math.sin(A45), 0, -math.cos(A45)))
    el = sh + d * 0.27
    wr = el + d * 0.245
    return sh, el, wr, d


# ---------------- hoodie ----------------
def build_hoodie():
    V, E, R = [], [], []
    def add(p, r):
        V.append(Vector(p)); R.append(r); return len(V) - 1
    hem = add((0, 0.004, 0.875), (0.176, 0.124))
    waist = add((0, 0.0, 1.02), (0.168, 0.118))
    chest = add((0, -0.004, 1.2), (0.182, 0.125))
    up = add((0, 0.004, 1.32), (0.178, 0.112))
    E += [(hem, waist), (waist, chest), (chest, up)]
    for side in (-1, 1):
        sh, el, wr, d = arm_pts(side)
        s0 = add((side * 0.12, 0.004, 1.325), (0.088, 0.085))
        s1 = add(sh, (0.074, 0.074))
        s2 = add(el, (0.064, 0.062))
        s3 = add(wr - d * 0.035, (0.054, 0.054))
        E += [(up, s0), (s0, s1), (s1, s2), (s2, s3)]
    o = skin_obj("Hoodie", V, E, R, root=chest)
    bake(o, 2)
    remesh(o)
    relax(o, [Vector((s * 0.16, 0, 1.33)) for s in (-1, 1)], 0.13, 12)
    relax(o, [Vector((s * 0.22, 0, 1.24)) for s in (-1, 1)], 0.09, 8)
    arms = {s: arm_pts(s) for s in (-1, 1)}

    def folds(p, n):
        dsp = 0.0
        # cloth irregularity
        dsp += noise.noise(p * 9.0) * 0.003 + noise.noise(p * 23.0) * 0.0006
        for s in (-1, 1):
            sh, el, wr, d = arms[s]
            if p.x * s < 0.08:
                continue
            armw = min(1.0, (p.x * s - 0.08) / 0.07)
            armw = armw * armw * (3 - 2 * armw)  # soft fade into the torso, no seam at the shoulder line
            # elbow: crumpled rings stronger on the inner side
            t1, r1, q1 = seg_param(p, sh, el)
            t2, r2, q2 = seg_param(p, el, wr)
            de = (p - el).dot(d)
            inner = max(0.0, -n.z * 0.6 + 0.6)
            w = math.exp(-((de / 0.055) ** 2))  # localized crumple at the elbow only
            dsp += armw * w * (0.0032 + 0.0035 * inner) * math.sin(de / 0.024 * math.pi * 2 + noise.noise(p * 14) * 2.5)
            # bunching above the cuff
            dw = (wr - p).dot(d)
            if 0.03 < dw < 0.14:
                dsp += armw * (1 - (dw - 0.03) / 0.11) * 0.006 * math.sin(dw / 0.022 * math.pi * 2 + p.x * 40)
            # armpit drape
            if t1 < 0.35:
                dsp -= armw * 0.004 * (1 - t1 / 0.35) * max(0.0, -n.z)
        # waist blouse above the waistband
        if 0.88 < p.z < 1.0:
            k = 1 - (p.z - 0.88) / 0.12
            dsp += k * 0.005 * math.sin(math.atan2(p.y, p.x) * 9 + noise.noise(p * 7) * 3) + k * 0.0015
        # soft diagonal folds on the chest/belly
        def sstep(a, b, x):
            u = min(1.0, max(0.0, (x - a) / (b - a)))
            return u * u * (3 - 2 * u)
        cw = sstep(0.9, 1.0, p.z) * (1 - sstep(1.2, 1.32, p.z)) * (1 - sstep(0.1, 0.18, abs(p.x)))
        if cw > 0:
            dsp += cw * 0.0013 * math.sin((p.z + abs(p.x) * 0.8) / 0.05 * math.pi * 2 + noise.noise(p * 5) * 3)
        return dsp

    displace(o, lambda p, n: 1.6 * folds(p, n))
    assign(o, "Hoodie")
    return o, arms


# ---------------- pants ----------------
def build_pants():
    V, E, R = [], [], []
    def add(p, r):
        V.append(Vector(p)); R.append(r); return len(V) - 1
    top = add((0, 0.005, 0.98), (0.15, 0.108))
    pel = add((0, 0.01, 0.9), (0.15, 0.11))
    E.append((top, pel))
    for s in (-1, 1):
        h = add((s * 0.088, 0.005, 0.84), (0.088, 0.09))
        k = add((s * 0.098, -0.008, 0.48), (0.07, 0.072))
        a = add((s * 0.102, 0.012, 0.1), (0.062, 0.064))
        E += [(pel, h), (h, k), (k, a)]
    o = skin_obj("Pants", V, E, R, root=pel)
    bake(o, 3)

    def folds(p, n):
        dsp = noise.noise(p * 8.0) * 0.003 + noise.noise(p * 21) * 0.001
        if abs(p.x) > 0.02:
            # knee folds
            dk = p.z - 0.48
            dsp += math.exp(-abs(dk) / 0.06) * 0.004 * math.sin(dk / 0.028 * math.pi * 2 + noise.noise(p * 12) * 2.5) * max(0.2, -n.y + 0.3)
            # bunching at the ankle
            if p.z < 0.3:
                k = 1 - (p.z - 0.1) / 0.2
                dsp += max(0, k) * min(1, (p.z - 0.06) / 0.05) * 0.005 * math.sin((p.z + 0.01 * math.sin(math.atan2(p.y, p.x - math.copysign(0.1, p.x)) * 3)) / 0.034 * math.pi * 2)
            # crotch drape
            if 0.72 < p.z < 0.86 and abs(p.x) < 0.07:
                dsp -= 0.004
        return dsp

    displace(o, lambda p, n: 1.5 * folds(p, n))
    assign(o, "Pants")
    return o


# ---------------- head / neck ----------------
def build_head():
    bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=40, radius=1)
    h = bpy.context.active_object
    h.name = "Head"
    me = h.data
    for v in me.vertices:
        x, y, z = v.co
        # stylised faceless head: wider cranium, softer narrower jaw, gentle chin
        sx = HX * (1 - 0.24 * max(0, -z) ** 1.6)
        sy = HY * (1 - 0.12 * max(0, -z) ** 1.6)
        sz = HZ
        nx, ny, nz = x * sx, y * sy, z * sz
        if y < 0 and z < -0.2:  # chin forward a touch
            ny -= 0.006 * (-y) * (-z)
        v.co = Vector((nx, ny, nz + HC))
    for p in me.polygons:
        p.use_smooth = True
    assign(h, "Skin")
    bpy.ops.mesh.primitive_cone_add(vertices=40, radius1=0.056, radius2=0.03, depth=0.15, location=(0, 0.008, 1.455))
    n = bpy.context.active_object
    n.name = "Neck"
    for p in n.data.polygons:
        p.use_smooth = True
    assign(n, "Skin")
    return h, n


# ---------------- hair ----------------
def build_hair():
    """Stylised clumped hair: a volume shell plus layered, flattened leaf-shaped locks."""
    import random
    rnd = random.Random(11)
    C = Vector((0, 0.0, HC))
    R = Vector((HX, HY, HZ))
    def ell(dv, off=0.0):
        return C + Vector((dv.x * (R.x + off), dv.y * (R.y + off), dv.z * (R.z + off)))
    def outward(p):
        rel = p - C
        return Vector((rel.x / R.x ** 2, rel.y / R.y ** 2, rel.z / R.z ** 2)).normalized()
    def push_out(p, off):
        rel = p - C
        k = Vector((rel.x / (R.x + off), rel.y / (R.y + off), rel.z / (R.z + off))).length
        return C + rel * (1 / k) if k < 1 else p
    verts, faces, cols, uvs = [], [], [], []
    def lock(root_dv, grow, L, W, T, shade, bend=0.25):
        # centre line hugging the head: each step re-projected to sit just above the shell
        NS, NR = 14, 10
        pts = []
        p = ell(root_dv, 0.002)
        d = grow.normalized()
        for i in range(NS + 1):
            t = i / NS
            pts.append(p.copy())
            n = outward(p)
            d = (d - n * d.dot(n) * (0.9 - 0.6 * t) + n * (0.04 + bend * t * 0.25)).normalized()
            p = p + d * (L / NS)
            p = push_out(p, 0.006 + 0.012 * t)
        base = len(verts)
        for i, c in enumerate(pts):
            t = i / NS
            tang = (pts[min(i + 1, NS)] - pts[max(i - 1, 0)]).normalized()
            n = outward(c)
            side = tang.cross(n).normalized()
            n = side.cross(tang).normalized()
            w = W * (math.sin(math.pi * (0.18 + 0.82 * t)) ** 0.7) * (1 - 0.25 * t)
            w = max(w, W * 0.16)
            th = T * (1 - t) ** 0.55 + 0.0012
            for j in range(NR):
                a = j / NR * math.tau
                q = c + side * (math.cos(a) * w) + n * (math.sin(a) * th + th * 0.6)
                verts.append(q)
                uvs.append((j / NR, t))
                cols.append(shade * (0.8 + 0.35 * t))
        for i in range(NS):
            for j in range(NR):
                a = base + i * NR + j
                b2 = base + i * NR + (j + 1) % NR
                faces.append((a, b2, b2 + NR, a + NR))
        tip = len(verts)
        verts.append(pts[-1] + (pts[-1] - pts[-2]).normalized() * 0.004)
        cols.append(shade * 1.15)
        uvs.append((0.5, 1.0))
        for j in range(NR):
            faces.append((base + NS * NR + j, base + NS * NR + (j + 1) % NR, tip))
    # layered locks: back/sides first, crown, then fringe on top
    layers = []
    for _ in range(70):  # back and sides
        th = rnd.uniform(0.15, 2.99) * (1 if rnd.random() < 0.5 else -1)
        el = rnd.uniform(0.02, 0.75)
        dv = Vector((math.sin(th) * math.cos(el), math.cos(th) * math.cos(el), math.sin(el)))
        if dv.y < -0.15:
            continue
        g = Vector((0, 0, -1)) + Vector((rnd.uniform(-0.3, 0.3), rnd.uniform(0, 0.3), 0))
        layers.append((0, dv, g, rnd.uniform(0.045, 0.072) * (1 if dv.z > 0.25 else 0.85), rnd.uniform(0.036, 0.05)))
    for _ in range(45):  # crown, messy
        th = rnd.uniform(-math.pi, math.pi)
        el = rnd.uniform(0.7, 1.45)
        dv = Vector((math.sin(th) * math.cos(el), math.cos(th) * math.cos(el), math.sin(el)))
        g = Vector((math.sin(th) * 0.6 + rnd.uniform(-0.5, 0.5), math.cos(th) * 0.4 - 0.5, rnd.uniform(-0.1, 0.4)))
        layers.append((1, dv, g, rnd.uniform(0.07, 0.105), rnd.uniform(0.038, 0.054)))
    for _ in range(22):  # fringe sweeping forward and to the right
        x = rnd.uniform(-0.85, 0.75)
        dv = Vector((x * 0.7, -0.45, 0.75)).normalized()
        dv = Vector((dv.x + rnd.uniform(-0.1, 0.1), dv.y, dv.z + rnd.uniform(-0.1, 0.08))).normalized()
        g = Vector((0.45 + rnd.uniform(-0.2, 0.2), -0.85, -0.35))
        layers.append((2, dv, g, rnd.uniform(0.075, 0.105), rnd.uniform(0.036, 0.05)))
    for lay, dv, g, L, W in layers:
        lock(dv, g, L, W, W * 0.55, rnd.uniform(0.75, 1.1), bend=0.3 if lay == 1 else 0.15)
    me = bpy.data.meshes.new("Hair")
    me.from_pydata([tuple(v) for v in verts], [], faces)
    uvl = me.uv_layers.new(name="UVMap")
    for poly in me.polygons:
        for li in poly.loop_indices:
            uvl.data[li].uv = uvs[me.loops[li].vertex_index]
    o = link(bpy.data.objects.new("Hair", me))
    # base volume shell under the locks
    bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=32, radius=1)
    cap = bpy.context.active_object
    for v in cap.data.vertices:
        x, y, z = v.co
        bump = 1 + 0.06 * max(0, noise.noise(Vector((x, y, z)) * 3.0))
        v.co = Vector((x * (HX + 0.008) * bump, y * (HY + 0.008) * bump, z * (HZ + 0.01) * bump + HC + 0.004))
    bm = bmesh.new()
    bm.from_mesh(cap.data)
    def hairline(v):
        # smooth hairline: high at the forehead, at the temples on the sides, low at the nape
        a = math.atan2(v.co.x, v.co.y)  # 0 = back (+y), pi = front
        k = (1 - math.cos(a)) / 2  # 0 back .. 1 front
        return HC - 0.045 + k * 0.125
    kill = [v for v in bm.verts if v.co.z < hairline(v)]
    bmesh.ops.delete(bm, geom=kill, context="VERTS")
    bm.to_mesh(cap.data)
    bm.free()
    capcol = [0.7] * len(cap.data.vertices)
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    cap.select_set(True)
    bpy.context.view_layer.objects.active = o
    allcols = cols + capcol
    bpy.ops.object.join()
    o.name = "Hair"
    me = o.data
    sm = o.modifiers.new("sub", "SUBSURF")
    sm.levels = 1
    col = me.color_attributes.new("Col", "BYTE_COLOR", "POINT")
    for i in range(len(me.vertices)):
        c = min(1.0, max(0.3, allcols[i] if i < len(allcols) else 0.7))
        col.data[i].color = (c, c, c, 1)
    bake(o, 0)
    for p in o.data.polygons:
        p.use_smooth = True
    assign(o, "Hair")
    return o


# ---------------- hands ----------------
def build_hand(side, wr, d):
    # built hanging straight down at the origin, palm facing the body (-x for right hand), then rotated into the arm
    V, E, R = [], [], []
    def add(p, r):
        V.append(Vector(p)); R.append(r); return len(V) - 1
    w = add((0, 0, 0.0), (0.024, 0.03))
    pc = add((0, 0, -0.045), (0.015, 0.04))
    E.append((w, pc))
    th0 = add((-side * 0.011, -0.022, -0.033), (0.017, 0.017))  # thenar pad
    E.append((pc, th0))
    fingers = [(-0.0235, 1.0), (-0.0078, 1.08), (0.0078, 1.02), (0.0225, 0.84)]  # y offset (front = -y), length scale
    tips = []
    for fy, ls in fingers:
        k = add((0.0, fy, -0.082), (0.0125, 0.0125))
        E.append((pc, k))
        prev = k
        z = -0.085
        for j, (seg, rr) in enumerate([(0.029, 0.0128), (0.021, 0.0118), (0.016, 0.0105)]):
            z -= seg * ls
            # slight natural curl towards the palm
            x = -side * (0.006 * (j + 1) ** 1.3)
            nv = add((x, fy * (1 + 0.04 * j), z), (rr, rr))
            E.append((prev, nv))
            prev = nv
        tips.append(prev)
    # thumb
    t1 = add((-side * 0.022, -0.043, -0.052), (0.0125, 0.0125))
    t2 = add((-side * 0.029, -0.049, -0.076), (0.0108, 0.0108))
    t3 = add((-side * 0.033, -0.051, -0.094), (0.0094, 0.0094))
    E += [(th0, t1), (t1, t2), (t2, t3)]
    o = skin_obj("Hand" + ("R" if side > 0 else "L"), V, E, R, root=w)
    bake(o, 2)
    # flatten the fingers front-to-back (palm normal = x) and add a slight fingertip pad
    for v in o.data.vertices:
        if v.co.z < -0.078:
            cx = -side * 0.006 * max(0.0, (-v.co.z - 0.085) / 0.023) ** 1.3
            v.co.x = cx + (v.co.x - cx) * 0.84
    o.data.transform(Matrix.Scale(1.22, 4))
    # rotate (0,0,-1) onto the arm direction, keep the palm facing the body
    rot = Vector((0, 0, -1)).rotation_difference(d).to_matrix().to_4x4()
    o.data.transform(Matrix.Translation(wr) @ rot)
    assign(o, "Skin")
    return o


def build_cuff(side, wr, d):
    bpy.ops.mesh.primitive_torus_add(major_segments=48, minor_segments=16, major_radius=0.043, minor_radius=0.013)
    c = bpy.context.active_object
    c.name = "Cuff"
    for v in c.data.vertices:
        ang = math.atan2(v.co.y, v.co.x)
        v.co.z *= 2.4
        rr = Vector((v.co.x, v.co.y, 0))
        v.co += rr.normalized() * 0.0012 * math.sin(ang * 36) if rr.length > 0 else Vector()
    rot = Vector((0, 0, 1)).rotation_difference(d).to_matrix().to_4x4()
    c.data.transform(Matrix.Translation(wr - d * 0.03) @ rot)
    for p in c.data.polygons:
        p.use_smooth = True
    assign(c, "Rib")
    return c


def build_waistband():
    bpy.ops.mesh.primitive_torus_add(major_segments=96, minor_segments=16, major_radius=1.0, minor_radius=0.1)
    c = bpy.context.active_object
    c.name = "Waistband"
    for v in c.data.vertices:
        ang = math.atan2(v.co.y, v.co.x)
        rr = Vector((v.co.x, v.co.y, 0)).length
        rr += 0.012 * math.sin(ang * 90) * (1 if rr > 1 else 0)
        v.co = Vector((math.cos(ang) * rr * 0.165, math.sin(ang) * rr * 0.117 + 0.004, v.co.z * 0.32 + 0.872))
    for p in c.data.polygons:
        p.use_smooth = True
    assign(c, "Rib")
    return c


# ---------------- hood, pocket, strings, decal ----------------
def project_patch(name, hoodie, w, h, cz, nx=40, nz=30, off=0.006, shape=None, matname="Hoodie"):
    bvh = BVHTree.FromObject(hoodie, dg())
    V, F, UV = [], [], []
    for j in range(nz + 1):
        for i in range(nx + 1):
            u, v = i / nx, j / nz
            x = (u - 0.5) * w
            z = cz + (v - 0.5) * h
            if shape:
                x = shape(u, v, x)
            hit = bvh.ray_cast(Vector((x, -0.5, z)), Vector((0, 1, 0)))
            p = hit[0] if hit[0] else Vector((x, -0.13, z))
            V.append(p + Vector((0, -off, 0)))
            UV.append((u, v))
    for j in range(nz):
        for i in range(nx):
            a = j * (nx + 1) + i
            F.append((a, a + 1, a + nx + 2, a + nx + 1))
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in V], [], F)
    uvl = me.uv_layers.new(name="UVMap")
    for poly in me.polygons:
        for li in poly.loop_indices:
            uvl.data[li].uv = UV[me.loops[li].vertex_index]
    o = link(bpy.data.objects.new(name, me))
    for p in me.polygons:
        p.use_smooth = True
    assign(o, matname)
    return o


def build_hood():
    # hood lying on the upper back + collar ring round the neck
    bpy.ops.mesh.primitive_torus_add(major_segments=64, minor_segments=20, major_radius=0.078, minor_radius=0.033)
    col = bpy.context.active_object
    col.name = "Collar"
    for v in col.data.vertices:
        ang = math.atan2(v.co.y, v.co.x)
        back = max(0, math.sin(ang))  # +y is back
        v.co.x *= 1.12
        v.co.y = v.co.y * (1.05 + 0.35 * back) + 0.012 + 0.03 * back
        v.co.z = v.co.z * (1.0 + 0.9 * back) + 1.442 - 0.05 * back
        v.co += Vector((noise.noise(v.co * 30) * 0.003, 0, noise.noise(v.co * 25 + Vector((3, 1, 2))) * 0.003))
    for p in col.data.polygons:
        p.use_smooth = True
    assign(col, "Hoodie")
    # hood bag on the back
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=1)
    hd = bpy.context.active_object
    hd.name = "Hood"
    for v in hd.data.vertices:
        x, y, z = v.co
        v.co = Vector((x * 0.13, y * 0.055 + 0.14, z * 0.11 + 1.33))
        v.co.y += 0.03 * (z + 1) * 0.5 + noise.noise(v.co * 18) * 0.004
        v.co.z += 0.004 * math.sin(x * 40)
    for p in hd.data.polygons:
        p.use_smooth = True
    assign(hd, "Hoodie")
    return col, hd


def build_strings():
    objs = []
    for s in (-1, 1):
        x0 = s * 0.045
        pts = [Vector((x0, -0.1, 1.405)), Vector((x0 + s * 0.006, -0.128, 1.36)), Vector((x0 + s * 0.012, -0.136, 1.28)), Vector((x0 + s * 0.014, -0.14, 1.215))]
        cu = bpy.data.curves.new("str", "CURVE")
        cu.dimensions = "3D"
        cu.bevel_depth = 0.0035
        cu.bevel_resolution = 2
        sp = cu.splines.new("NURBS")
        sp.points.add(3)
        for i, p in enumerate(pts):
            sp.points[i].co = (p.x, p.y, p.z, 1)
        sp.use_endpoint_u = True
        ob = link(bpy.data.objects.new("str", cu))
        me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg()))
        bpy.data.objects.remove(ob)
        so = link(bpy.data.objects.new("String", me))
        assign(so, "String")
        objs.append(so)
        bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.005, depth=0.026, location=(pts[-1].x, pts[-1].y, pts[-1].z - 0.012))
        ag = bpy.context.active_object
        ag.name = "Aglet"
        assign(ag, "String")
        objs.append(ag)
    return objs


# ---------------- sneakers ----------------
def build_shoe(side):
    x0 = side * 0.102
    # sneaker upper from a side profile: rows along the foot (heel +y .. toe -y), super-elliptic cross sections
    NY, NA = 48, 40
    y0, y1 = 0.085, -0.215
    def top(y):  # height of the upper at y
        t = (y0 - y) / (y0 - y1)
        if t < 0.3:  # heel collar with a soft dip at the ankle
            return 0.118 - 0.01 * math.sin(t / 0.3 * math.pi)
        if t < 0.5:
            return 0.116
        return 0.116 - ((t - 0.5) / 0.5) ** 1.5 * 0.05
    def width(y):
        t = (y0 - y) / (y0 - y1)
        return 0.047 + 0.016 * math.sin(min(1, t * 1.25) * math.pi * 0.85)
    V, F = [], []
    for i in range(NY + 1):
        t = i / NY
        y = y0 + (y1 - y0) * t
        end = min(1.0, math.sin(math.pi * t) ** 0.3 * 1.5)  # round the ends
        h0, h1 = 0.028, top(y)
        hh = (h1 - h0) / 2 * (0.55 + 0.45 * end)
        hc = h0 + hh
        w = width(y) * (0.35 + 0.65 * end)
        for j in range(NA):
            a = j / NA * math.tau
            ca, sa = math.cos(a), math.sin(a)
            px = math.copysign(abs(ca) ** (2 / 2.6), ca) * w
            pz = math.copysign(abs(sa) ** (2 / 2.6), sa) * hh + hc
            V.append(Vector((x0 + px, y - 0.04, pz)))
    for i in range(NY):
        for j in range(NA):
            a = i * NA + j
            b2 = i * NA + (j + 1) % NA
            F.append((a, b2, b2 + NA, a + NA))
    me = bpy.data.meshes.new("Shoe")
    me.from_pydata([tuple(v) for v in V], [], F)
    up = link(bpy.data.objects.new("Shoe", me))
    bake(up, 1)
    assign(up, "Shoe")
    # sole: same footprint as the upper, slightly wider, flat rounded slab
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=1)
    so = bpy.context.active_object
    so.name = "Sole"
    for v in so.data.vertices:
        x, y, z = v.co
        L = 0.143 if y < 0 else 0.142
        nx = x * (0.067 - 0.012 * max(0, -y) ** 3)
        zs = math.copysign(abs(z) ** 0.35, z)  # boxy, rounded slab
        v.co = Vector((x0 + nx, y * L - 0.105, zs * 0.019 + 0.019))
    for p in so.data.polygons:
        p.use_smooth = True
    assign(so, "Sole")
    # laces
    lc = []
    for i in range(4):
        bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.0042, depth=0.05, location=(x0, -0.115 - i * 0.022, top(-0.075 - i * 0.022) + 0.002), rotation=(0, math.pi / 2, 0))
        l = bpy.context.active_object
        l.name = "Lace"
        assign(l, "String")
        lc.append(l)
    return [up, so] + lc


# ---------------- armature ----------------
def build_armature(arms):
    arm = bpy.data.armatures.new("CashRig")
    ao = link(bpy.data.objects.new("CashRig", arm))
    bpy.context.view_layer.objects.active = ao
    bpy.ops.object.mode_set(mode="EDIT")
    eb = arm.edit_bones
    def bone(name, h, t, parent=None, connect=False):
        b = eb.new(name)
        b.head = Vector(h)
        b.tail = Vector(t)
        if parent:
            b.parent = eb[parent]
            b.use_connect = connect
        return b
    bone("hips", (0, 0, 0.93), (0, 0, 1.03))
    bone("spine", (0, 0, 1.03), (0, 0, 1.18), "hips", True)
    bone("chest", (0, 0, 1.18), (0, 0, 1.40), "spine", True)
    bone("neck", (0, 0.005, 1.40), (0, 0.005, 1.46), "chest", True)
    bone("head", (0, 0.005, 1.46), (0, 0.005, 1.72), "neck", True)
    for s in (-1, 1):
        S = "R" if s > 0 else "L"
        sh, el, wr, d = arms[s]
        bone("shoulder." + S, (s * 0.04, 0, 1.37), tuple(sh), "chest")
        bone("upper_arm." + S, tuple(sh), tuple(el), "shoulder." + S, True)
        bone("forearm." + S, tuple(el), tuple(wr), "upper_arm." + S, True)
        bone("hand." + S, tuple(wr), tuple(wr + d * 0.07), "forearm." + S, True)
        rot = Vector((0, 0, -1)).rotation_difference(d).to_matrix()
        for fi, (fy, ls) in enumerate([(-0.0235, 1.0), (-0.0078, 1.08), (0.0078, 1.02), (0.0225, 0.84)]):
            z = -0.085
            prev = "hand." + S
            p0 = Vector((0, fy, z))
            for j, seg in enumerate([0.029, 0.021, 0.016]):
                z2 = z - seg * ls
                p1 = Vector((-s * (0.006 * (j + 1) ** 1.3), fy * (1 + 0.04 * j), z2))
                nm = f"f{fi}{j}.{S}"
                bone(nm, tuple(wr + rot @ p0), tuple(wr + rot @ p1), prev, j > 0)
                prev = nm
                p0, z = p1, z2
        tp = [Vector((-s * 0.012, -0.03, -0.022)), Vector((-s * 0.022, -0.045, -0.05)), Vector((-s * 0.03, -0.05, -0.075)), Vector((-s * 0.034, -0.051, -0.095))]
        prev = "hand." + S
        for j in range(3):
            nm = f"th{j}.{S}"
            bone(nm, tuple(wr + rot @ tp[j]), tuple(wr + rot @ tp[j + 1]), prev, j > 0)
            prev = nm
        bone("thigh." + S, (s * 0.09, 0, 0.88), (s * 0.098, -0.008, 0.48), "hips")
        bone("shin." + S, (s * 0.098, -0.008, 0.48), (s * 0.102, 0.012, 0.09), "thigh." + S, True)
        bone("foot." + S, (s * 0.102, 0.012, 0.09), (s * 0.102, -0.1, 0.04), "shin." + S, True)
        bone("toe." + S, (s * 0.102, -0.1, 0.04), (s * 0.102, -0.17, 0.035), "foot." + S, True)
    bpy.ops.object.mode_set(mode="OBJECT")
    return ao


def rigid(o, ao, bone):
    vg = o.vertex_groups.new(name=bone)
    vg.add(list(range(len(o.data.vertices))), 1.0, "REPLACE")
    o.parent = ao
    m = o.modifiers.new("arm", "ARMATURE")
    m.object = ao


def auto(objs, ao):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    ao.select_set(True)
    bpy.context.view_layer.objects.active = ao
    bpy.ops.object.parent_set(type="ARMATURE_AUTO")


# ---------------- build ----------------
hoodie, arms = build_hoodie()
pants = build_pants()
head, neck = build_head()
hair = build_hair()
hands = [build_hand(s, arms[s][2], arms[s][3]) for s in (-1, 1)]
cuffs = [build_cuff(s, arms[s][2], arms[s][3]) for s in (-1, 1)]
waist = build_waistband()
collar, hood = build_hood()
strings = build_strings()
pocket = project_patch("Pocket", hoodie, 0.25, 0.13, 0.965, off=0.004, shape=lambda u, v, x: x * (0.78 + 0.22 * v))
qmark = project_patch("QMark", hoodie, 0.14, 0.175, 1.2, nx=24, nz=30, off=0.006, matname="QMark")
shoes = {s: build_shoe(s) for s in (-1, 1)}

ao = build_armature(arms)
auto([hoodie, pants, waist, collar, hood, pocket, qmark] + hands + cuffs + strings, ao)
# smooth the automatic weights on the cloth so bending the spine gives soft folds, not hard weight seams
for o in [hoodie, pants, collar, hood, waist]:
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.mode_set(mode="WEIGHT_PAINT")
    bpy.ops.object.vertex_group_smooth(group_select_mode="ALL", factor=0.6, repeat=12)
    bpy.ops.object.vertex_group_normalize_all(lock_active=False)
    bpy.ops.object.mode_set(mode="OBJECT")
# decals take their weights from the hoodie surface underneath, so they move exactly with it
for d in (pocket, qmark):
    d.vertex_groups.clear()
    bpy.ops.object.select_all(action="DESELECT")
    d.select_set(True)
    bpy.context.view_layer.objects.active = d
    m = d.modifiers.new("dt", "DATA_TRANSFER")
    m.object = hoodie
    m.use_vert_data = True
    m.data_types_verts = {"VGROUP_WEIGHTS"}
    m.vert_mapping = "POLYINTERP_NEAREST"
    m.layers_vgroup_select_src = "ALL"
    m.layers_vgroup_select_dst = "NAME"
    bpy.ops.object.datalayout_transfer(modifier="dt")
    bpy.ops.object.modifier_move_to_index(modifier="dt", index=0)
    bpy.ops.object.modifier_apply(modifier="dt")
for o in (head, hair):
    rigid(o, ao, "head")
rigid(neck, ao, "neck")
for s in (-1, 1):
    for o in shoes[s]:
        rigid(o, ao, "foot." + ("R" if s > 0 else "L"))

# UVs for fabric detail textures
for o in (hoodie, pants, collar, hood, pocket):
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    if o is not pocket:
        bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=0.01)
    bpy.ops.object.mode_set(mode="OBJECT")

tri = sum(len(o.data.polygons) for o in scn.objects if o.type == "MESH")
print("faces", tri)
bpy.ops.wm.save_as_mainfile(filepath=os.path.splitext(OUT)[0] + ".blend")
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_skins=True, export_animations=False, export_apply=False, export_yup=True, export_attributes=True, export_vertex_color="ACTIVE")
print("exported", OUT)
