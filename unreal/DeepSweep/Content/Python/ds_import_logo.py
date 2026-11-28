"""Importe le logo du jeu (unreal/Installer/logo_1024.png) en texture UI /Game/UI/T_Logo."""
import os
import unreal

src = os.path.abspath(os.path.join(unreal.Paths.project_dir(), "..", "Installer", "logo_1024.png"))
t = unreal.AssetImportTask()
t.set_editor_property("filename", src)
t.set_editor_property("destination_path", "/Game/UI")
t.set_editor_property("destination_name", "T_Logo")
t.set_editor_property("automated", True)
t.set_editor_property("replace_existing", True)
t.set_editor_property("save", True)
unreal.AssetToolsHelpers.get_asset_tools().import_asset_tasks([t])
tex = unreal.load_asset("/Game/UI/T_Logo")
tex.set_editor_property("lod_group", unreal.TextureGroup.TEXTUREGROUP_UI)
tex.set_editor_property("mip_gen_settings", unreal.TextureMipGenSettings.TMGS_FROM_TEXTURE_GROUP)
unreal.EditorAssetLibrary.save_loaded_asset(tex)
unreal.log("DS_LOGO_OK")
