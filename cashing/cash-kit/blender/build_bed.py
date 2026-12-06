# Bed with cloth-simulated duvet and soft pillows -> bed.glb (Blender Z-up, headboard at +Y, foot at -Y)
import bpy, bmesh, math, sys
from mathutils import Vector, noise

OUT = sys.argv[sys.argv.index("--") + 1]
bpy.ops.wm.read_factory_settings(use_empty=True)
scn = bpy.context.scene
W, L = 1.45, 2.1  # bed footprint
FT = 0.30  # frame top
MT = 0.24  # mattress thickness
TOP = FT + MT


def mat(o, name):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    o.data.materials.clear()
    o.data.materials.append(m)


def smooth(o):
    for p in o.data.polygons:
        p.use_smooth = True


def rbox(name, size, loc, bevel, seg=4, matname="Wood"):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    o = bpy.context.active_object
    o.name = name
    o.scale = size
    bpy.ops.object.transform_apply(scale=True)
    b = o.modifiers.new("b", "BEVEL")
    b.width = bevel
    b.segments = seg
    b.limit_method = "NONE"
    smooth(o)
    mat(o, matname)
    return o


def apply_mods(o):
    bpy.context.view_layer.objects.active = o
    for m in list(o.modifiers):
        bpy.ops.object.modifier_apply(modifier=m.name)


def uv(o, scale=1.0):
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.cube_project(cube_size=scale)
    bpy.ops.object.mode_set(mode="OBJECT")


# frame: oak base + legs + upholstered headboard
base = rbox("Frame", (W + 0.08, L + 0.06, 0.16), (0, 0, 0.2), 0.02)
legs = []
for sx in (-1, 1):
    for sy in (-1, 1):
        legs.append(rbox("Leg", (0.07, 0.07, 0.14), (sx * (W / 2 - 0.02), sy * (L / 2 - 0.02), 0.07), 0.012))
head = rbox("Headboard", (W + 0.12, 0.1, 0.62), (0, L / 2 + 0.05, FT + 0.36), 0.045, 6, "Upholstery")
# tufted panel: soft vertical channels on the front face
apply_mods(head)
sub = head.modifiers.new("s", "SUBSURF")
sub.levels = 3
apply_mods(head)
for v in head.data.vertices:
    if v.co.y < L / 2 + 0.01:
        ch = math.cos(v.co.x / ((W + 0.12) / 7) * math.pi * 2)
        v.co.y -= 0.012 * (0.5 + 0.5 * ch) * min(1, (v.co.z - FT - 0.07) / 0.08) * min(1, (FT + 0.66 - v.co.z) / 0.08)
smooth(head)
for o in [base] + legs:
    apply_mods(o)

# mattress with soft rounded edges
mt = rbox("Mattress", (W - 0.04, L - 0.06, MT), (0, -0.01, FT + MT / 2), 0.06, 6, "Sheet")
apply_mods(mt)
s = mt.modifiers.new("s", "SUBSURF")
s.levels = 2
apply_mods(mt)
for v in mt.data.vertices:  # gentle top sag
    if v.co.z > FT + MT - 0.03:
        v.co.z -= 0.012 * math.cos(v.co.x / W * math.pi) * math.cos(v.co.y / L * math.pi)

# pillows: plump with pinched corners
pillows = []
for i, px in enumerate((-0.34, 0.34)):
    bpy.ops.mesh.primitive_cube_add(size=1)
    p = bpy.context.active_object
    p.name = "Pillow"
    s = p.modifiers.new("s", "SUBSURF")
    s.levels = 4
    apply_mods(p)
    for v in p.data.vertices:
        x, y, z = v.co * 2  # -1..1
        r = max(abs(x), abs(y))
        puff = (1 - x * x) * (1 - y * y)
        nz = z * (0.03 + 0.1 * puff)
        v.co = Vector((x * 0.33, y * 0.22, nz))
        v.co += Vector((0, 0, noise.noise(Vector((x * 2, y * 2, i * 5))) * 0.008))
    p.location = (px, L / 2 - 0.3, TOP + 0.08)
    p.rotation_euler = (math.radians(-12), 0, math.radians(3 if i else -4))
    smooth(p)
    mat(p, "Pillow")
    pillows.append(p)

# duvet: cloth sim draped over mattress and pillow ends
bpy.ops.mesh.primitive_grid_add(x_subdivisions=90, y_subdivisions=90, size=1)
dv = bpy.context.active_object
dv.name = "Duvet"
dv.scale = (W + 0.36, 1.62, 1)
bpy.ops.object.transform_apply(scale=True)
dv.location = (0.05, -0.27, TOP + 0.12)
dv.rotation_euler = (0, 0, math.radians(2))
bpy.ops.object.transform_apply(location=True, rotation=True)
# fold the head end back over itself (turned-down duvet)
for v in dv.data.vertices:
    if v.co.y > 0.36:
        d = v.co.y - 0.36
        v.co.y = 0.36 - d * 0.9
        v.co.z += 0.05 + d * 0.02
    v.co.z += noise.noise(v.co * 3) * 0.02
cl = dv.modifiers.new("cloth", "CLOTH")
cs = cl.settings
cs.quality = 6
cs.mass = 0.6
cs.tension_stiffness = 12
cs.compression_stiffness = 12
cs.bending_stiffness = 1.2
cs.air_damping = 1.5
cl.collision_settings.distance_min = 0.012
cl.collision_settings.use_self_collision = True
cl.collision_settings.self_distance_min = 0.01
for o in (mt, base, *pillows):
    c = o.modifiers.new("col", "COLLISION")
    c.settings.thickness_outer = 0.01
    c.settings.cloth_friction = 8
scn.frame_start = 1
scn.frame_end = 45
for f in range(1, 46):
    scn.frame_set(f)
dg = bpy.context.evaluated_depsgraph_get()
me = bpy.data.meshes.new_from_object(dv.evaluated_get(dg))
dv.modifiers.clear()
dv.data = me
so = dv.modifiers.new("solid", "SOLIDIFY")
so.thickness = 0.035
so.offset = -1
sb = dv.modifiers.new("s", "SUBSURF")
sb.levels = 1
apply_mods(dv)
smooth(dv)
mat(dv, "Duvet")
for o in (mt, base, *pillows):
    for m in list(o.modifiers):
        if m.type == "COLLISION":
            o.modifiers.remove(m)

for o in (base, head, mt, dv, *legs, *pillows):
    uv(o, 0.5)
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_apply=True, export_yup=True)
print("bed exported")
