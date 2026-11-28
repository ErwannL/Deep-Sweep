"""Genere la crique du Lagon (/Game/Maps/L_Cove), ~80 x 80 m, GDD 10.1 / 15.

Reperes (cm) : arene X,Y in [-4000, 4000], fond z=0, surface z=2000.
La base (comptoir, aspirateur...) sera au sud : X ~ -3200.
Relancer ce script regenere entierement la carte (deterministe, graine fixe).
"""
import math
import random
import unreal

MAP = "/Game/Maps/L_Cove"
ARENA = 4000.0
SURFACE_Z = 2000.0
BASE_X = -3200.0

les = unreal.get_editor_subsystem(unreal.LevelEditorSubsystem)
eas = unreal.get_editor_subsystem(unreal.EditorActorSubsystem)
EAL = unreal.EditorAssetLibrary
V = unreal.Vector
R = unreal.Rotator
rng = random.Random(1337)

if EAL.does_asset_exist(MAP):
    les.load_level(MAP)
else:
    les.new_level(MAP)
for a in eas.get_all_level_actors():
    eas.destroy_actor(a)

MESH = {n: unreal.load_asset(f"/Engine/BasicShapes/{n}") for n in ("Plane", "Cube", "Sphere", "Cylinder", "Cone")}
MAT = lambda n: unreal.load_asset(f"/Game/Materials/{n}")
MI = lambda n: unreal.load_asset(f"/Game/Materials/Instances/{n}")


def mesh(name, shape, loc, scale, mat=None, rot=R(0, 0, 0), collide=True, folder="Decor"):
    a = eas.spawn_actor_from_class(unreal.StaticMeshActor, loc, rot)
    smc = a.static_mesh_component
    smc.set_static_mesh(MESH[shape])
    if mat:
        smc.set_material(0, mat)
    a.set_actor_scale3d(scale)
    a.set_actor_label(name)
    a.set_folder_path(folder)
    if not collide:
        smc.set_collision_profile_name("NoCollision")
    return a


# ---------------------------------------------------------------- Sol & surface
mesh("SeaFloor", "Plane", V(0, 0, 0), V(120, 120, 1), MAT("M_DSSand"), folder="Terrain")
# Dunes douces (spheres tres aplaties, a moitie enterrees)
for i in range(14):
    x, y = rng.uniform(-3400, 3400), rng.uniform(-3400, 3400)
    if x < BASE_X + 1200 and abs(y) < 1500:
        continue
    s = rng.uniform(8, 18)
    mesh(f"Dune{i}", "Sphere", V(x, y, -s * 50 * 0.75), V(s, s * rng.uniform(0.7, 1.3), s * 0.22), MAT("M_DSSand"), R(0, 0, rng.uniform(0, 360)), folder="Terrain")
surf = mesh("WaterSurface", "Plane", V(0, 0, SURFACE_Z), V(160, 160, 1), MAT("M_DSSurface"), R(180, 0, 0), collide=False, folder="Terrain")
surf.static_mesh_component.set_cast_shadow(False)

# Limites invisibles (murs + plafond)
for i, (loc, sc) in enumerate([(V(ARENA + 50, 0, 1000), V(1, 84, 22)), (V(-ARENA - 50, 0, 1000), V(1, 84, 22)),
                               (V(0, ARENA + 50, 1000), V(84, 1, 22)), (V(0, -ARENA - 50, 1000), V(84, 1, 22)),
                               (V(0, 0, SURFACE_Z - 80), V(84, 84, 1))]):
    w = mesh(f"Bound{i}", "Cube", loc, sc, folder="Bounds")
    w.set_actor_hidden_in_game(True)
    w.static_mesh_component.set_cast_shadow(False)
    w.static_mesh_component.set_visibility(False)

# ---------------------------------------------------------------- Rochers (vrais modeles Poly Haven, CC0)
def model(mid):
    return unreal.load_asset(f"/Game/Models/{mid}/{mid}_1k")


def real(name, mid, loc, scale, rot=R(0, 0, 0), collide=True, folder="Decor"):
    m = model(mid)
    if not m:
        unreal.log_warning(f"modele manquant : {mid}")
        return None
    act = eas.spawn_actor_from_class(unreal.StaticMeshActor, loc, rot)
    act.static_mesh_component.set_static_mesh(m)
    act.set_actor_scale3d(V(scale, scale, scale) if isinstance(scale, (int, float)) else scale)
    act.set_actor_label(name)
    act.set_folder_path(folder)
    if not collide:
        act.static_mesh_component.set_collision_profile_name("NoCollision")
    return act


ring_models = ["boulder_01", "namaqualand_boulder_02", "boulder_01", "rock_moss_set_01"]
for i in range(40):  # anneau de gros rochers autour de l'arene
    a_ = i / 40 * math.tau + rng.uniform(-0.05, 0.05)
    d = ARENA + rng.uniform(150, 700)
    mid = ring_models[i % len(ring_models)]
    sc = rng.uniform(0.5, 0.9) if mid == "rock_moss_set_01" else rng.uniform(2.2, 4.5)
    real(f"RockRing{i}", mid, V(math.cos(a_) * d, math.sin(a_) * d, -40), sc, R(0, rng.uniform(0, 360), 0), folder="Decor/Rocks")
for i, (x, y, yaw) in enumerate([(4400, 0, 90), (0, 4500, 0), (0, -4500, 180)]):  # dalles rocheuses au-dela des bords
    real(f"RockShelf{i}", "coast_rocks_01" if i % 2 == 0 else "coast_rocks_02", V(x, y, -120), 0.55, R(0, yaw, 0), folder="Decor/Rocks")
for i in range(22):  # rochers isoles a l'interieur
    x, y = rng.uniform(-3600, 3600), rng.uniform(-3600, 3600)
    if x < BASE_X + 1000 and abs(y) < 1800:
        continue
    if rng.random() < 0.6:
        real(f"Rock{i}", "rock_07", V(x, y, 0), rng.uniform(7, 15), R(rng.uniform(-10, 10), rng.uniform(0, 360), 0), folder="Decor/Rocks")
    else:
        real(f"Rock{i}", "boulder_01", V(x, y, -20), rng.uniform(0.7, 1.4), R(0, rng.uniform(0, 360), 0), folder="Decor/Rocks")

# ---------------------------------------------------------------- Coraux & algues (modeles 3D generes par ds_corals.py)
corals = [MI(f"MI_Coral{i}") for i in range(6)]
REEF = lambda n: unreal.load_asset(f"/Game/Meshes/Reef/SM_{n}")


def reef(name, kind, loc, sc, mat, rot=None, collide=True, folder="Decor/Coral"):
    act = eas.spawn_actor_from_class(unreal.StaticMeshActor, loc, rot or R(0, rng.uniform(0, 360), 0))
    act.static_mesh_component.set_static_mesh(REEF(kind))
    act.static_mesh_component.set_material(0, mat)
    act.set_actor_scale3d(V(sc, sc, sc))
    act.set_actor_label(name)
    act.set_folder_path(folder)
    if not collide:
        act.static_mesh_component.set_collision_profile_name("NoCollision")
    return act


KINDS = [("Staghorn0", 1.6, 2.6, True), ("Staghorn1", 1.6, 2.6, True), ("Staghorn2", 1.6, 2.6, True),
         ("Brain0", 0.8, 1.6, True), ("Brain1", 0.8, 1.6, True), ("Table0", 0.8, 1.4, True),
         ("Fan0", 2.0, 3.2, False), ("Fan1", 2.0, 3.2, False), ("Tubes0", 0.9, 1.5, True), ("Anemone0", 1.4, 2.4, False)]
for i in range(26):  # massifs coralliens
    x, y = rng.uniform(-3600, 3600), rng.uniform(-3600, 3600)
    if x < BASE_X + 1000 and abs(y) < 1800:
        continue
    for j in range(rng.randint(3, 6)):
        kind, lo, hi, col = rng.choice(KINDS)
        reef(f"Coral{i}_{j}", kind, V(x + rng.uniform(-160, 160), y + rng.uniform(-160, 160), -4), rng.uniform(lo, hi), rng.choice(corals), collide=col)
kelp = MI("MI_Kelp")
for i in range(55):  # forets d'algues pres des bords
    a = rng.uniform(0, math.tau)
    d = rng.uniform(2700, 3900)
    x, y = math.cos(a) * d, math.sin(a) * d
    if x < BASE_X + 600:
        continue
    reef(f"Kelp{i}", f"Kelp{i % 2}", V(x, y, -5), rng.uniform(1.0, 2.2), kelp, collide=False, folder="Decor/Kelp")

# ---------------------------------------------------------------- Base (emplacement)
mesh("BasePad", "Cube", V(BASE_X, 0, 10), V(14, 34, 0.3), MI("MI_RockDark"), folder="Base")

# ---------------------------------------------------------------- Courant & colonne de bulles
cur = eas.spawn_actor_from_class(unreal.DSWaterVolume, V(800, 0, 900), R(0, 0, 0))
cur.set_actor_label("Current_East")
cur.set_folder_path("Water")
cur.set_editor_property("kind", unreal.DSWaterVolumeKind.CURRENT)
cur.set_editor_property("acceleration", V(0, 350, 0))
cur.get_component_by_class(unreal.BoxComponent).set_box_extent(V(300, 3900, 900))

col = eas.spawn_actor_from_class(unreal.DSWaterVolume, V(2000, -2000, 1000), R(0, 0, 0))
col.set_actor_label("BubbleColumn")
col.set_folder_path("Water")
col.set_editor_property("kind", unreal.DSWaterVolumeKind.BUBBLE_COLUMN)
col.set_editor_property("acceleration", V(0, 0, 1100))
col.get_component_by_class(unreal.BoxComponent).set_box_extent(V(220, 220, 1000))
mesh("BubbleVent", "Sphere", V(2000, -2000, 30), V(3, 3, 0.9), MI("MI_RockDark"), folder="Water")

# ---------------------------------------------------------------- Rayons de lumiere (stylises)
ray_mat = MAT("M_DSLightRay")
for i in range(16):
    x, y = rng.uniform(-3200, 3600), rng.uniform(-3500, 3500)
    w = rng.uniform(2.5, 6)
    r = mesh(f"LightRay{i}", "Cone", V(x, y, SURFACE_Z - 1000), V(w, w * rng.uniform(0.6, 1), 20), ray_mat,
             R(rng.uniform(-14, -8), 0, 35), collide=False, folder="Decor/LightRays")
    r.static_mesh_component.set_cast_shadow(False)

# ---------------------------------------------------------------- Decor reel : epave, bouees, coquillages, caisses
wreck = eas.spawn_actor_from_class(unreal.SkeletalMeshActor, V(3300, 3000, -150), R(-8, 35, 18))
wreck.skeletal_mesh_component.set_skinned_asset_and_update(unreal.load_asset("/Game/Models/ship_pinnace/ship_pinnace_1k"))
wreck.set_actor_scale3d(V(0.32, 0.32, 0.32))
wreck.set_actor_label("Wreck_Pinnace")
wreck.set_folder_path("Decor/Wreck")
for i in range(16):
    x, y = rng.uniform(-3500, 3600), rng.uniform(-3500, 3500)
    real(f"Shell{i}", "lambis_shell", V(x, y, 8), rng.uniform(4, 7), R(rng.uniform(-20, 20), rng.uniform(0, 360), 0), collide=False, folder="Decor/Shells")
for i, (x, y) in enumerate([(BASE_X - 300, 1900), (BASE_X - 450, 2050), (BASE_X + 500, -2300)]):
    real(f"Crate{i}", "plastic_crate_01", V(x, y, 13), 2.2, R(0, rng.uniform(0, 360), 0), folder="Decor/Base")
for i, (x, y) in enumerate([(BASE_X - 150, 2200), (BASE_X + 650, 2000)]):
    real(f"TrashBag{i}", "trashbag", V(x, y, 0), 1.8, R(0, rng.uniform(0, 360), 0), folder="Decor/Base")
real("MilitaryCrate", "old_military_crate", V(BASE_X - 700, 2300, 15), 1.6, R(0, 20, 0), folder="Decor/Base")
real("Lifebuoy0", "lifebuoy", V(BASE_X + 300, 1900, 300), 2.0, R(0, 0, 70), collide=False, folder="Decor/Base")
for i, (x, y) in enumerate([(-1500, 3200), (1800, -3400), (2600, 600)]):
    real(f"Buoy{i}", "ocean_buoy", V(x, y, SURFACE_Z - 260), 1.4, R(rng.uniform(-8, 8), 0, rng.uniform(-8, 8)), collide=False, folder="Decor/Buoys")

# ---------------------------------------------------------------- Lumiere & atmosphere sous-marine
sun = eas.spawn_actor_from_class(unreal.DirectionalLight, V(0, 0, 3000), R(0, -62, 35))
sun.set_actor_label("Sun")
lc = sun.light_component
lc.set_editor_property("intensity", 7.0)
lc.set_editor_property("light_color", unreal.Color(r=200, g=240, b=255, a=255))
lc.set_editor_property("atmosphere_sun_light", True)
lc.set_editor_property("enable_light_shaft_bloom", True)
lc.set_editor_property("bloom_scale", 0.35)
lc.set_editor_property("bloom_threshold", 0.05)
lc.set_editor_property("volumetric_scattering_intensity", 4.0)

eas.spawn_actor_from_class(unreal.SkyAtmosphere, V(0, 0, 0)).set_actor_label("SkyAtmosphere")
sky = eas.spawn_actor_from_class(unreal.SkyLight, V(0, 0, 500))
sky.set_actor_label("SkyLight")
sky.light_component.set_editor_property("mobility", unreal.ComponentMobility.MOVABLE)
sky.light_component.set_editor_property("real_time_capture", True)
sky.light_component.set_editor_property("intensity", 1.0)
sky.light_component.set_editor_property("light_color", unreal.Color(r=90, g=190, b=255, a=255))

fog = eas.spawn_actor_from_class(unreal.ExponentialHeightFog, V(0, 0, 0))
fog.set_actor_label("UnderwaterFog")
fc = fog.component
fc.set_editor_property("fog_density", 0.25)
fc.set_editor_property("fog_height_falloff", 0.0002)
fc.set_editor_property("fog_inscattering_luminance", unreal.LinearColor(0.01, 0.10, 0.18, 1))
fc.set_editor_property("fog_max_opacity", 1.0)
fc.set_editor_property("start_distance", 0.0)
fc.set_editor_property("enable_volumetric_fog", True)
fc.set_editor_property("volumetric_fog_albedo", unreal.Color(r=40, g=140, b=210, a=255))
fc.set_editor_property("volumetric_fog_extinction_scale", 2.5)
fc.set_editor_property("volumetric_fog_distance", 6000.0)

pp = eas.spawn_actor_from_class(unreal.PostProcessVolume, V(0, 0, 0))
pp.set_actor_label("UnderwaterPost")
pp.set_editor_property("unbound", True)
s = pp.settings
s.set_editor_property("override_auto_exposure_method", True)
s.set_editor_property("auto_exposure_method", unreal.AutoExposureMethod.AEM_MANUAL)
s.set_editor_property("override_auto_exposure_bias", True)
s.set_editor_property("auto_exposure_bias", 8.5)
s.set_editor_property("override_color_saturation", True)
s.set_editor_property("color_saturation", unreal.Vector4(1.15, 1.15, 1.15, 1))
s.set_editor_property("override_color_gain", True)
s.set_editor_property("color_gain", unreal.Vector4(0.92, 1.0, 1.08, 1))
s.set_editor_property("override_bloom_intensity", True)
s.set_editor_property("bloom_intensity", 0.8)
s.set_editor_property("override_vignette_intensity", True)
s.set_editor_property("vignette_intensity", 0.45)
pp.set_editor_property("settings", s)

# ---------------------------------------------------------------- Objets (150, 6 types) : manager dormant/actif
# Tas repris du prototype (x,z three.js -> X=-z, Y=x, en cm).
pm = eas.spawn_actor_from_class(unreal.DSPickupManager, V(0, 0, 0))
pm.set_actor_label("PickupManager")
pm.set_folder_path("Gameplay")
pm.set_editor_property("types", [unreal.load_asset(f"/Game/Data/Pickups/DA_{n}") for n in
                                 ("Canette", "Bouteille", "Ferraille", "Pneu", "Caddie", "Vase")])
pm.set_editor_property("pile_centers", [V(2200, -2200, 0), V(1800, 2000, 0), V(2500, -500, 0),
                                        V(-800, 2500, 0), V(-800, -2500, 0), V(-500, 500, 0)])
pm.set_editor_property("pile_radius", 700.0)
pm.set_editor_property("surface_z", SURFACE_Z - 100)

# ---------------------------------------------------------------- Base : comptoir (prototype : x=+14, z=30)
counter = eas.spawn_actor_from_class(unreal.DSCounter, V(BASE_X + 200, 1400, 0), R(0, 180, 0))
counter.set_actor_label("Counter")
counter.set_editor_property("hide_base_visual", True)
real("Counter_Model", "metal_tool_chest", V(BASE_X + 200, 1400, 0), V(5.6, 9.4, 3.6), R(0, 90, 0), folder="Base")
counter.set_folder_path("Base")

# ---------------------------------------------------------------- Base : aspirateur a 2 postes (prototype : cuve x=-14)
noz = eas.spawn_actor_from_class(unreal.DSVacuumNozzle, V(BASE_X + 600, -1200, 45), R(0, 0, 0))
noz.set_actor_label("VacuumNozzle")
noz.set_folder_path("Base/Vacuum")
vac = eas.spawn_actor_from_class(unreal.DSVacuum, V(BASE_X + 200, -1400, 0), R(0, 0, 0))
vac.set_actor_label("Vacuum")
vac.set_editor_property("hide_base_visual", True)
real("Vacuum_Tank", "propane_tank", V(BASE_X + 200, -1400, 0), V(11, 11, 7.5), folder="Base/Vacuum")
real("Vacuum_Compressor", "old_military_compressor", V(BASE_X - 80, -1800, 0), 1.6, R(0, 90, 0), folder="Base/Vacuum")
vac.set_folder_path("Base/Vacuum")
vac.set_editor_property("nozzle", noz)
lever = eas.spawn_actor_from_class(unreal.DSVacuumLever, V(BASE_X - 50, -1050, 0), R(0, 0, 0))
lever.set_actor_label("VacuumLever")
lever.set_folder_path("Base/Vacuum")
lever.set_editor_property("vacuum", vac)
cons = eas.spawn_actor_from_class(unreal.DSVacuumConsole, V(BASE_X - 200, -1750, 0), R(0, 0, 0))
cons.set_actor_label("VacuumConsole")
cons.set_editor_property("hide_base_visual", True)
real("Console_Model", "metal_tool_chest", V(BASE_X - 200, -1750, 0), 1.7, R(0, 0, 0), folder="Base/Vacuum")
cons.set_folder_path("Base/Vacuum")
cons.set_editor_property("vacuum", vac)
vac.set_editor_property("lever_actor", lever)
vac.set_editor_property("console_actor", cons)

# ---------------------------------------------------------------- Base : convoyeur cuve -> comptoir (rampe vers la tremie)
belt = eas.spawn_actor_from_class(unreal.DSConveyor, V(BASE_X + 200, -1050, 60), R(0, 0, 0))
belt.set_actor_label("Conveyor")
belt.set_folder_path("Base")
belt.set_editor_property("counter", counter)
spl = belt.get_component_by_class(unreal.SplineComponent)
spl.clear_spline_points(False)
for p in (V(BASE_X + 200, -1080, 60), V(BASE_X + 200, 400, 60), V(BASE_X + 200, 1000, 230), V(BASE_X + 200, 1250, 330)):
    spl.add_spline_point(p, unreal.SplineCoordinateSpace.WORLD, False)
spl.update_spline()

# ---------------------------------------------------------------- Objets geants coop
chest = eas.spawn_actor_from_class(unreal.DSGiantPickup, V(2800, 1800, 90), R(0, 20, 0))
chest.set_actor_label("Giant_Chest")
chest.set_folder_path("Gameplay/Giants")
chest.set_editor_property("display_name", "Coffre")
chest.set_editor_property("shape", unreal.DSGiantShape.CHEST)
chest.set_editor_property("value", 300)
chest.set_editor_property("color", unreal.LinearColor(0.55, 0.32, 0.12, 1))
chest.set_editor_property("display_mesh", model("treasure_chest"))
chest.set_editor_property("display_scale", V(3.1, 3.1, 3.1))
statue = eas.spawn_actor_from_class(unreal.DSGiantPickup, V(3000, -2800, 225), R(0, 0, 0))
statue.set_actor_label("Giant_Statue")
statue.set_folder_path("Gameplay/Giants")
statue.set_editor_property("display_name", "Statue")
statue.set_editor_property("shape", unreal.DSGiantShape.STATUE)
statue.set_editor_property("value", 600)
statue.set_editor_property("color", unreal.LinearColor(0.85, 0.83, 0.77, 1))
statue.set_editor_property("display_mesh", model("bronze_whale_statue"))
statue.set_editor_property("display_scale", V(3.0, 3.0, 3.0))

# ---------------------------------------------------------------- Boutique : 5 ameliorations
UPGRADES = [
    (unreal.DSUpgrade.BAG, "Sac plus grand", "porter 3 objets", 30),
    (unreal.DSUpgrade.CLAW, "Pince telescopique", "portee x1,6", 45),
    (unreal.DSUpgrade.TURBO, "Turbo aspirateur", "puissance max 5", 80),
    (unreal.DSUpgrade.FAST_BELT, "Tapis rapide", "convoyeur x2", 60),
    (unreal.DSUpgrade.BALLOONS, "Ballons", "objets geants plus legers", 100),
]
for i, (up, title, desc, cost) in enumerate(UPGRADES):
    pad = eas.spawn_actor_from_class(unreal.DSUpgradePad, V(BASE_X - 500, -800 + i * 400, 0), R(0, 0, 0))
    pad.set_actor_label(f"UpgradePad_{i}")
    pad.set_folder_path("Base/Shop")
    pad.set_editor_property("upgrade", up)
    pad.set_editor_property("title", title)
    pad.set_editor_property("description", desc)
    pad.set_editor_property("cost", cost)
    icon, isc = [("trashbag", 1.6), ("metal_jerrycan", 2.2), ("propane_tank", 2.2), ("plastic_crate_01", 2.6), ("lifebuoy", 1.4)][i]
    pad.set_editor_property("icon_mesh", model(icon))
    pad.set_editor_property("icon_scale", isc)

# ---------------------------------------------------------------- Evenement : poulpe voleur + Bob le robot
octo = eas.spawn_actor_from_class(unreal.DSOctopus, V(3900, 0, 180), R(0, 180, 0))
octo.set_actor_label("OctopusThief")
octo.set_folder_path("Gameplay/Events")
bob = eas.spawn_actor_from_class(unreal.DSBobRobot, V(BASE_X - 50, -1250, 0), R(0, 90, 0))
bob.set_actor_label("BobRobot")
bob.set_folder_path("Base/Vacuum")
bob.set_editor_property("vacuum", vac)

# ---------------------------------------------------------------- Poissons animes (Quaternius, CC0)
def fish(name, folder, mesh_name, anim_name, center, count, scale, radius, speed, spread, yaw=-90.0):
    f = eas.spawn_actor_from_class(unreal.DSFishSchool, center)
    f.set_actor_label(name)
    f.set_folder_path("Life")
    f.set_editor_property("fish_mesh", unreal.load_asset(f"/Game/Models/Fish/{folder}/{mesh_name}"))
    f.set_editor_property("swim_anim", unreal.load_asset(f"/Game/Models/Fish/{folder}/{anim_name}"))
    f.set_editor_property("count", count)
    f.set_editor_property("fish_scale", scale)
    f.set_editor_property("radius", unreal.Vector2D(*radius))
    f.set_editor_property("speed", speed)
    f.set_editor_property("spread", spread)
    f.set_editor_property("yaw_offset", yaw)


fish("School_Fish1", "Fish1", "Fish1", "Fish1_Anim", V(800, -600, 700), 10, 0.16, (1800, 1300), 380, 260)
fish("School_Fish2", "Fish2", "Fish2", "Fish2_Anim", V(-200, 1800, 450), 12, 0.2, (1200, 900), 320, 220)
fish("School_Fish3", "Fish3", "Fish3", "Fish3_Anim", V(1800, -1800, 1100), 14, 0.22, (900, 1400), 300, 300)
fish("Manta", "Mantaray", "Manta_ray", "Manta_ray_Anim", V(0, 0, 1400), 1, 0.3, (2600, 2200), 260, 0)
fish("Shark", "Shark", "Shark", "Shark_Anim", V(500, 500, 1700), 1, 0.28, (5200, 4800), 420, 0)
fish("Whale", "Whale", "Whale", "Whale_Anim", V(0, 0, 2600), 1, 0.45, (9000, 8000), 300, 0)

# ---------------------------------------------------------------- Ambiance sale -> coloree (proprete)
amb = eas.spawn_actor_from_class(unreal.DSAmbienceController, V(0, 0, 0))
amb.set_actor_label("AmbienceController")
amb.set_folder_path("Gameplay")
amb.set_editor_property("fog", fog)
amb.set_editor_property("post_process", pp)
amb.set_editor_property("sun", sun)
amb.set_editor_property("collection", unreal.load_asset("/Game/Materials/MPC_DS"))

# ---------------------------------------------------------------- Departs joueurs (4)
for i in range(4):
    ps = eas.spawn_actor_from_class(unreal.PlayerStart, V(BASE_X + 800, -450 + i * 300, 250), R(0, 0, 0))
    ps.set_actor_label(f"PlayerStart{i}")
    ps.set_folder_path("Base")

les.save_current_level()
unreal.log("DS_MAP_COVE_OK")
