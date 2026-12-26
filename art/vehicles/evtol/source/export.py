# Writes the versions for use outside this folder: python export.py OUT_DIR
#   detailed: evtol.blend (live modifiers, rig, studio), .glb, .fbx, .obj at full detail
#   game: evtol-game.glb with three levels of detail, one body mesh, its glass and six propellers that can turn
#   track: evtol-track.glb for the race: lighter still, painted with a livery mask so one file takes any team's colours
#   engineering: every part as its own closed-up mesh in millimetres (.obj) and a table of sizes and hard points
import sys, os, json, csv; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.abspath(sys.argv[1]); MODE = sys.argv[2]; sys.argv = sys.argv[:1]
from kit import *
import build as B0
os.makedirs(OUT, exist_ok=True); sc = bpy.context.scene
def view(level):
    for o in bpy.data.objects:
        for m in o.modifiers:
            if m.type == 'SUBSURF': m.levels = min(level, m.render_levels)
            if m.type == 'BEVEL' and level < 2: m.show_viewport = False
    bpy.context.view_layer.update()
def select(f):
    bpy.ops.object.select_all(action='DESELECT'); n = 0
    for o in bpy.data.objects:
        if o.name in bpy.context.view_layer.objects and f(o): o.select_set(True); n += 1
    return n
real = lambda o: o.type in ('MESH', 'EMPTY') and not o.hide_render and not any(c.name in ('Cutters', 'Studio', 'Stand') for c in o.users_collection)
def baked(name, obs, level_dec):
    """One plain mesh out of many finished parts, thinned to a share of its triangles."""
    dg = bpy.context.evaluated_depsgraph_get(); bm = bmesh.new(); mats = []
    for o in obs:
        e = o.evaluated_get(dg); me = bpy.data.meshes.new_from_object(e); me.transform(o.matrix_world)
        if o.matrix_world.determinant() < 0: me.flip_normals()
        k = []
        for m in me.materials: 
            if m not in mats: mats.append(m)
            k.append(mats.index(m))
        n = len(bm.faces); bm.from_mesh(me); bm.faces.ensure_lookup_table()
        for f in bm.faces[n:]: f.material_index = k[min(f.material_index, len(k) - 1)] if k else 0
        bpy.data.meshes.remove(me)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for m in mats: me.materials.append(m)
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); bpy.context.view_layer.objects.active = o
    if level_dec < 1:
        d = o.modifiers.new('d', 'DECIMATE'); d.ratio = level_dec; d.use_collapse_triangulate = True
        with bpy.context.temp_override(object=o, active_object=o): bpy.ops.object.modifier_apply(modifier='d')
    for p in o.data.polygons: p.use_smooth = True
    o.data.set_sharp_from_angle(angle=math.radians(35)); o.data.validate(); return o
MASK = {'Burgundy satin': (1, 0, 0, 1), 'Second': (0, 1, 0, 1), 'Lamp': (0, 0, 1, 1), 'Marker': (0, 0, 1, 1), 'Screen': (0, 0, 1, 1), 'Tail lamp': (0, 0, 1, .65), 'Copper': (0, 0, 0, .8), 'Cable orange': (0, 1, 0, 1), 'Dark glass': (0, 0, 0, .5), 'Red anodised': (0, 1, 0, 1), 'Steel': (0, 0, 0, .8), 'Disc': (0, 0, 0, .8), 'Dark metal': (0, 0, 0, .7 + .04), 'Rubber': (0, 0, 0, 0), 'Black': (0, 0, 0, 0), 'Seat': (0, 0, 0, .2), 'Hose': (0, 0, 0, .3)}
def masked(o, livery):
    """Swap a mesh's materials for one livery material and a colour per corner that says what each face is."""
    me = o.data; names = [m.name for m in me.materials]; ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
    for p in me.polygons:
        for l in p.loop_indices: ca.data[l].color = MASK.get(names[p.material_index], (0, 0, 0, .55))
    me.color_attributes.active_color = ca; me.materials.clear(); me.materials.append(livery)
    for p in me.polygons: p.material_index = 0
rep = {}
if MODE == 'detailed':
    view(2); bpy.ops.wm.save_as_mainfile(filepath=f'{OUT}/evtol.blend', compress=True)
    rep['parts'] = select(real); bpy.ops.export_scene.gltf(filepath=f'{OUT}/evtol-detailed.glb', export_format='GLB', use_selection=True, export_apply=True, export_animations=False)
    bpy.ops.export_scene.fbx(filepath=f'{OUT}/evtol-detailed.fbx', use_selection=True, use_mesh_modifiers=True, object_types={'MESH', 'EMPTY'}, bake_anim=False)
    bpy.ops.wm.obj_export(filepath=f'{OUT}/evtol-detailed.obj', export_selected_objects=True, apply_modifiers=True)
if MODE in ('game', 'track'):
    track = MODE == 'track'; second = bpy.data.materials.new('Second')
    if track:
        for o in bpy.data.objects:
            if o.type == 'MESH' and any(k in o.name for k in ('Upper wing tip', 'Lower wing tip', 'Nose wing tip', 'Rear cover')): o.data.materials[0] = second
    keep = []; inner = ('Interior',); small = ('fasteners', 'bolts', 'Bolts', 'Hose ring', 'button', 'disc holes', 'sipes')
    for lod, (lv, ratio) in enumerate(((1, .30), (1, .10), (0, .10)) if track else ((1, .60), (1, .20), (0, .20))):
        view(lv); root = bpy.data.objects.new(f'evtol_LOD{lod}', None); sc.collection.objects.link(root); keep.append(root); tot = 0
        src = [o for o in bpy.data.objects if o.type == 'MESH' and real(o) and o not in keep and o.name not in [k.name for k in keep]]
        if lod or track: src = [o for o in src if not any(x in o.name for x in small)]
        hidden = ('Battery', 'Inverter', 'Frame ', 'Upper rail liner', 'Lower rail liner')
        if track or lod: src = [o for o in src if not any(o.name.startswith(x) for x in hidden)]
        if lod == 2: src = [o for o in src if o.users_collection[0].name not in inner]
        glass = [o for o in src if o.name.startswith('Canopy glass')]; prop = [o for o in src if o.name.startswith('Prop ')]
        made = [baked(f'glass_L{lod}', glass, 1), baked(f'body_L{lod}', [o for o in src if o not in glass and o not in prop], ratio)]
        for n in ('left upper', 'left lower', 'right upper', 'right lower', 'nose upper', 'nose lower'):
            w = baked(f"prop_{n.replace(' ', '_')}_L{lod}", [o for o in prop if o.name.startswith('Prop ' + n)], (.45, .22, .16)[lod] if track else (1, .5, .25)[lod]); c = bpy.data.objects['Prop ' + n].matrix_world.translation.copy(); w.data.transform(Matrix.Translation(-c)); w.location = c; made.append(w)
        if track:
            lv_ = bpy.data.materials.get('livery') or bpy.data.materials.new('livery')
            for o in made[1:]: masked(o, lv_)
            made[0].data.materials[0].name = 'glass'
        for o in made: o.parent = root; keep.append(o); tot += sum(len(p.vertices) - 2 for p in o.data.polygons)
        rep[f'LOD{lod}'] = tot
    names = {k.name for k in keep}; select(lambda o: o.name in names); bpy.ops.export_scene.gltf(filepath=f'{OUT}/evtol-{MODE}.glb', export_vertex_color='ACTIVE' if track else 'MATERIAL', export_format='GLB', use_selection=True, export_animations=False)
if MODE == 'engineering':
    view(2); dg = bpy.context.evaluated_depsgraph_get(); rows = []; lo = Vector((9, 9, 9)); hi = -lo
    for o in sorted(bpy.data.objects, key=lambda o: o.name):
        if o.type != 'MESH' or not real(o): continue
        me = o.evaluated_get(dg).to_mesh(); P = [o.matrix_world @ v.co for v in me.vertices]
        if not P: continue
        a = [min(p[i] for p in P) for i in range(3)]; b = [max(p[i] for p in P) for i in range(3)]; lo = Vector(map(min, lo, a)); hi = Vector(map(max, hi, b))
        rows.append([o.name, o.users_collection[0].name, me.materials[0].name if me.materials else ''] + [round((b[i] - a[i]) * 1000, 1) for i in range(3)] + [round((a[i] + b[i]) * 500, 1) for i in range(3)])
    with open(f'{OUT}/evtol-parts.csv', 'w', newline='') as f: w = csv.writer(f); w.writerow(['part', 'group', 'material', 'length_mm', 'width_mm', 'height_mm', 'centre_x_mm', 'centre_y_mm', 'centre_z_mm']); w.writerows(rows)
    rep = {'overall_mm': [round((hi[i] - lo[i]) * 1000) for i in range(3)], 'lowest_mm': round(lo.z * 1000), 'parts': len(rows)}
    json.dump(rep, open(f'{OUT}/evtol-dimensions.json', 'w'), indent=1); select(real); bpy.ops.wm.obj_export(filepath=f'{OUT}/evtol-engineering-mm.obj', export_selected_objects=True, apply_modifiers=True, global_scale=1000, forward_axis='Y', up_axis='Z')
print('EXPORT', MODE, json.dumps(rep))
