"""Import des modeles 3D CC0 : Poly Haven (statiques), poissons Quaternius (squelette + nage),
personnage Quaternius (Universal Base Characters) + bibliotheque d'animations (Universal Animation Library).
Les fichiers sources sont dans unreal/SourceAssets (non versionnes, CC0)."""
import glob
import os
import unreal

SRC = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..", "SourceAssets"))
tools = unreal.AssetToolsHelpers.get_asset_tools()
EAL = unreal.EditorAssetLibrary


def fbx_task(path, dest, skeletal=False, anims=False):
    ui = unreal.FbxImportUI()
    ui.set_editor_property("import_mesh", True)
    ui.set_editor_property("import_materials", True)
    ui.set_editor_property("import_textures", True)
    ui.set_editor_property("import_as_skeletal", skeletal)
    ui.set_editor_property("import_animations", anims)
    ui.set_editor_property("mesh_type_to_import", unreal.FBXImportType.FBXIT_SKELETAL_MESH if skeletal else unreal.FBXImportType.FBXIT_STATIC_MESH)
    if not skeletal:
        sd = ui.static_mesh_import_data
        sd.set_editor_property("combine_meshes", True)
        sd.set_editor_property("auto_generate_collision", True)
        sd.set_editor_property("generate_lightmap_u_vs", False)
    t = unreal.AssetImportTask()
    t.filename = path
    t.destination_path = dest
    t.automated = True
    t.replace_existing = True
    t.save = True
    t.options = ui
    return t


def plain_task(path, dest):
    t = unreal.AssetImportTask()
    t.filename = path
    t.destination_path = dest
    t.automated = True
    t.replace_existing = True
    t.save = True
    return t


tasks = []
# Poly Haven : un dossier par modele
SKIP = {"portable_generator", "cannon_01"}  # modeles rigges (pieces animees) : import FBX instable
for d in sorted(glob.glob(os.path.join(SRC, "polyhaven_models", "*"))):
    if os.path.basename(d) in SKIP:
        continue
    f = glob.glob(os.path.join(d, "*.fbx"))
    if f:
        tasks.append(fbx_task(f[0], "/Game/Models/" + os.path.basename(d)))
# Poissons
for f in sorted(glob.glob(os.path.join(SRC, "quaternius_characters", "fish", "**", "*.fbx"), recursive=True)):
    name = os.path.splitext(os.path.basename(f))[0].replace(" ", "")
    tasks.append(fbx_task(f, "/Game/Models/Fish/" + name, skeletal=True, anims=True))
# Personnage + animations (glTF recommande par l'auteur pour Unreal)
ubc = glob.glob(os.path.join(SRC, "quaternius_characters", "ubc", "**", "Godot - UE", "Superhero_Male_FullBody.gltf"), recursive=True)
ual = glob.glob(os.path.join(SRC, "quaternius_characters", "ual", "**", "Unreal-Godot", "UAL1_Standard.glb"), recursive=True)
if ubc:
    tasks.append(plain_task(ubc[0], "/Game/Models/Characters/Diver"))
if ual:
    tasks.append(plain_task(ual[0], "/Game/Models/Characters/Anims"))

tools.import_asset_tasks(tasks)
for t in tasks:
    unreal.log(f"DS_MODEL {os.path.basename(t.filename)} -> {len(t.imported_object_paths)} objets")

# Inventaire : maillages statiques (taille), squelettes, animations
for p in sorted(EAL.list_assets("/Game/Models", recursive=True, include_folder=False)):
    a = EAL.find_asset_data(p)
    cls = str(a.asset_class_path.asset_name)
    if cls == "StaticMesh":
        m = unreal.load_asset(p)
        b = m.get_bounding_box()
        size = b.max - b.min
        unreal.log(f"DS_INV SM {p} taille={size.x:.0f}x{size.y:.0f}x{size.z:.0f}")
    elif cls in ("SkeletalMesh", "Skeleton"):
        unreal.log(f"DS_INV {cls} {p}")
    elif cls == "AnimSequence":
        unreal.log(f"DS_INV ANIM {p}")
unreal.log("DS_IMPORT_MODELS_OK")
