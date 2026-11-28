"""Genere de vrais modeles 3D de coraux et d'algues (Geometry Script) dans /Game/Meshes/Reef.

Aucun pack CC0 de coraux n'etant disponible, les formes sont modelisees ici de facon procedurale :
corail branchu (Acropora), corail cerveau (bosses + bruit), corail table, gorgone en eventail,
eponges tubes, anemone, kelp torsade. Deterministe (graine fixe).
"""
import math
import random
import unreal

V = unreal.Vector
R = unreal.Rotator
EAL = unreal.EditorAssetLibrary
GP = unreal.GeometryScript_Primitives
OPT = unreal.GeometryScriptPrimitiveOptions()
BASE = unreal.GeometryScriptPrimitiveOriginMode.BASE
CENTER = unreal.GeometryScriptPrimitiveOriginMode.CENTER
rng = random.Random(4242)


def T(loc=V(0, 0, 0), rot=R(0, 0, 0), s=V(1, 1, 1)):
    return unreal.Transform(loc, rot, s)


def dir_rot(d):
    """Rotator qui oriente l'axe Z local selon le vecteur d."""
    d = d.normal()
    pitch = math.degrees(math.acos(max(-1, min(1, d.z))))
    yaw = math.degrees(math.atan2(d.y, d.x))
    # Z -> d : on incline de 'pitch' autour d'Y puis on tourne de 'yaw' autour de Z
    return unreal.MathLibrary.compose_rotators(R(pitch=-pitch, yaw=0, roll=0), R(pitch=0, yaw=yaw, roll=0))


def branch(dm, start, d, length, radius, steps=8):
    GP.append_cone(dm, OPT, T(start, dir_rot(d)), radius, radius * 0.65, length, steps, 1, True, BASE)
    GP.append_sphere_lat_long(dm, OPT, T(start), radius * 1.02, 4, steps, CENTER)


def noise(dm, mag, freq):
    o = unreal.GeometryScriptPerlinNoiseOptions()
    layer = o.get_editor_property("base_layer")
    layer.set_editor_property("magnitude", mag)
    layer.set_editor_property("frequency", freq)
    layer.set_editor_property("random_seed", rng.randint(0, 9999))
    o.set_editor_property("base_layer", layer)
    MD = unreal.GeometryScript_MeshDeformers
    fn = [getattr(MD, n) for n in dir(MD) if "perlin" in n.lower()]
    fn[-1](dm, unreal.GeometryScriptMeshSelection(), o)


def finish(name, dm, collision=True):
    path = f"/Game/Meshes/Reef/SM_{name}"
    if EAL.does_asset_exist(path):
        EAL.delete_asset(path)
    unreal.GeometryScript_Normals.compute_split_normals(dm, unreal.GeometryScriptSplitNormalsOptions(), unreal.GeometryScriptCalculateNormalsOptions())
    unreal.GeometryScript_UVs.set_mesh_u_vs_from_box_projection(dm, 0, T(s=V(60, 60, 60)), unreal.GeometryScriptMeshSelection(), 2)
    opts = unreal.GeometryScriptCreateNewStaticMeshAssetOptions()
    opts.set_editor_property("enable_collision", False)
    mesh, outcome = unreal.GeometryScript_NewAssetUtils.create_new_static_mesh_asset_from_mesh(dm, path, opts)
    if collision:
        unreal.EditorStaticMeshLibrary.add_simple_collisions(mesh, unreal.ScriptCollisionShapeType.NDOP10_Z)
    EAL.save_loaded_asset(mesh)
    unreal.log(f"DS_REEF {name} : {outcome}")


# ---------------------------------------------------------------- Corail branchu (Acropora / corne de cerf)
def staghorn(dm, start, d, length, radius, depth):
    branch(dm, start, d, length, radius)
    end = start + d.normal() * length
    if depth == 0:
        GP.append_sphere_lat_long(dm, OPT, T(end), radius * 0.75, 4, 8, CENTER)
        return
    for _ in range(rng.randint(2, 3)):
        nd = d.normal() + V(rng.uniform(-0.8, 0.8), rng.uniform(-0.8, 0.8), rng.uniform(0.1, 0.6))
        staghorn(dm, end, nd, length * rng.uniform(0.62, 0.8), radius * 0.68, depth - 1)


for k in range(3):
    dm = unreal.DynamicMesh()
    for _ in range(rng.randint(3, 5)):
        staghorn(dm, V(rng.uniform(-20, 20), rng.uniform(-20, 20), 0), V(rng.uniform(-0.5, 0.5), rng.uniform(-0.5, 0.5), 1), rng.uniform(35, 50), 7, 3)
    finish(f"Staghorn{k}", dm)

# ---------------------------------------------------------------- Corail cerveau (bosselé)
for k in range(2):
    dm = unreal.DynamicMesh()
    GP.append_sphere_lat_long(dm, OPT, T(V(0, 0, 0), s=V(1, 1, 0.62)), 60, 48, 64, CENTER)
    noise(dm, 6.0, 0.09)
    noise(dm, 2.0, 0.35)
    finish(f"Brain{k}", dm)

# ---------------------------------------------------------------- Corail table (pied + plateau ondule)
dm = unreal.DynamicMesh()
GP.append_cone(dm, OPT, T(), 18, 10, 45, 10, 1, True, BASE)
GP.append_cylinder(dm, OPT, T(V(0, 0, 45)), 110, 9, 48, 6, True, BASE)
noise(dm, 7.0, 0.04)
finish("Table0", dm)

# ---------------------------------------------------------------- Gorgone en eventail (branches planes)
def fan(dm, start, ang, length, radius, depth):
    d = V(math.sin(ang), 0.04 * rng.uniform(-1, 1), math.cos(ang))
    branch(dm, start, d, length, radius, 5)
    end = start + d.normal() * length
    if depth == 0:
        return
    for s in (-1, 1):
        fan(dm, end, ang + s * rng.uniform(0.25, 0.5), length * 0.78, radius * 0.75, depth - 1)


for k in range(2):
    dm = unreal.DynamicMesh()
    fan(dm, V(0, 0, 0), 0, 40, 4.5, 5)
    finish(f"Fan{k}", dm, collision=False)

# ---------------------------------------------------------------- Eponges tubes (creuses)
dm = unreal.DynamicMesh()
for i in range(5):
    h = rng.uniform(60, 130)
    p = V(rng.uniform(-30, 30), rng.uniform(-30, 30), 0)
    GP.append_cylinder(dm, OPT, T(p, R(rng.uniform(-10, 10), 0, rng.uniform(-10, 10))), rng.uniform(13, 20), h, 14, 4, True, BASE)
noise(dm, 2.5, 0.12)
finish("Tubes0", dm)

# ---------------------------------------------------------------- Anemone (disque + tentacules)
dm = unreal.DynamicMesh()
GP.append_cylinder(dm, OPT, T(), 22, 18, 16, 1, True, BASE)
for i in range(40):
    a = i / 40 * math.tau
    r = 10 + (i % 3) * 5
    p = V(math.cos(a) * r, math.sin(a) * r, 16)
    branch(dm, p, V(math.cos(a) * 0.5, math.sin(a) * 0.5, 1), rng.uniform(22, 34), 2.6, 5)
finish("Anemone0", dm, collision=False)

# ---------------------------------------------------------------- Kelp (lanieres torsadees sur une tige)
for k in range(2):
    dm = unreal.DynamicMesh()
    z = 0.0
    for i in range(14):
        seg = 50.0
        GP.append_cylinder(dm, OPT, T(V(math.sin(i * 0.5) * 8, 0, z)), 2.0, seg, 6, 1, False, BASE)
        for s in (-1, 1):
            GP.append_box(dm, OPT, T(V(math.sin(i * 0.5) * 8 + s * 14, 0, z + 25), R(roll=0, pitch=s * 35, yaw=i * 40)), 26, 1.2, 9 + 3 * math.sin(i), 2, 0, 0, CENTER)
        z += seg
    noise(dm, 4.0, 0.05)
    finish(f"Kelp{k}", dm, collision=False)

unreal.log("DS_REEF_OK")
