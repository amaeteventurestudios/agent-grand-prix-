# Everything that moves is driven from one object, CONTROLS (Object properties > Custom properties):
#   steer -1..1 (drive leg and yoke) | prop turns | foil_left, foil_right -1..1 (foil angle) | canopy 0..1 |
#   cover 0..1 (tilts the spine back to show the drive) | lights 0..1 | explode 0..1
from kit import *
V = Vector
PROPS = {'steer': (0, -1, 1), 'prop': (0, -1000, 1000), 'foil_left': (0, -1, 1), 'foil_right': (0, -1, 1), 'canopy': (0, 0, 1), 'cover': (0, 0, 1), 'lights': (1, 0, 1), 'explode': (0, 0, 1)}
def drive(ob, path, i, expr, **vars):
    d = (ob.driver_add(path, i) if i is not None else ob.driver_add(path)).driver; d.type = 'SCRIPTED'
    for k, p in vars.items(): v = d.variables.new(); v.name = k; v.targets[0].id = C; v.targets[0].data_path = f'["{p}"]'
    d.expression = expr
def empty(name, loc, parent=None):
    e = bpy.data.objects.new(name, None); e.empty_display_size = .15; coll('Rig').objects.link(e); e.location = loc
    if parent: adopt(e, parent)
    return e
def adopt(ob, parent):
    if ob.parent: return
    bpy.context.view_layer.update(); ob.parent = parent; ob.matrix_parent_inverse = parent.matrix_world.inverted()
def build():
    global C
    root = empty('BOAT', (0, 0, 0)); C = empty('CONTROLS', (0, 0, 2.4)); C.empty_display_type = 'SPHERE'
    for k, (v, lo, hi) in PROPS.items(): C[k] = float(v); C.id_properties_ui(k).update(min=lo, max=hi, soft_min=lo, soft_max=hi)
    A = [o for o in bpy.data.objects if o.name not in ('BOAT', 'CONTROLS') and o.users_collection[0].name != 'Stand']
    # the two foils turn on their own, so each becomes its own mesh
    for o in [o for o in A if o.users_collection[0].name == 'Foils']:
        o.modifiers.remove(o.modifiers['Mirror']); q = o.copy(); q.data = o.data.copy(); q.data.transform(Matrix.Scale(-1, 4, (0, 1, 0))); q.data.flip_normals(); o.users_collection[0].objects.link(q); q.name = o.name + ' right'; o.name += ' left'; A.append(q)
    for o in A:
        for m in o.modifiers:
            if m.type == 'MIRROR': m.mirror_object = root
    can = empty('Canopy hinge', (1.38, 0, .98)); cov = empty('Spine hinge', (-3.72, 0, 1.08)); leg = empty('Leg pivot', (-3.05, 0, .42)); fl = empty('Foil pivot left', (.80, 1.2, .88)); fr = empty('Foil pivot right', (.80, -1.2, .88))
    drive(can, 'rotation_euler', 1, 'c*-.75', c='canopy'); drive(cov, 'rotation_euler', 1, 'c*-.80', c='cover'); drive(leg, 'rotation_euler', 2, 's*.45', s='steer'); drive(fl, 'rotation_euler', 1, 'f*.10', f='foil_left'); drive(fr, 'rotation_euler', 1, 'f*.10', f='foil_right')
    can.rotation_euler = (0, 0, 0); bpy.context.view_layer.update(); ex = {}
    def part(n, off, hinge=None): e = empty('Part: ' + n, (0, 0, 0), hinge); ex[n] = (e, off); return e
    P = {'bow': part('bow deck', (.35, 0, .80)), 'pon': part('pontoons', (.1, .95, .30)), 'can': part('canopy', (.15, 0, 1.55), can), 'spine': part('spine cover', (-.35, 0, 1.15), cov), 'fins': part('fins', (-.75, .35, .55)), 'hull': part('hull', (0, 0, -.55)), 'fl': part('foil left', (-.1, 1.0, -.10), fl), 'fr': part('foil right', (-.1, -1.0, -.10), fr), 'leg': part('drive leg', (-.75, 0, -.40), leg), 'in': part('cockpit', (0, 0, .42)), 'mech': part('drive and frames', (0, 0, 0))}
    has = lambda o, *n: any(o.name.startswith(x) for x in n)
    for o in A:
        c = o.users_collection[0].name
        if o.parent or c == 'Rig': continue
        k = 'can' if c == 'Canopy' else 'fins' if c == 'Fins' else 'in' if c == 'Interior' else 'leg' if c == 'Drive' and not has(o, 'Leg mount') else 'fl' if o.name.endswith(' left') else 'fr' if o.name.endswith(' right') else 'mech' if c == 'Mechanical' else 'spine' if has(o, 'Spine', 'Roof scoop', 'Scoop', 'Stern slat', 'Stern grille inner') else 'bow' if has(o, 'Bow deck', 'Deck', 'Bow fast') else 'hull' if c == 'Hull' or has(o, 'Hull', 'Leg mount', 'Leg fairing', 'Tail strip', 'Transom') else 'pon'
        adopt(o, P[k])
    for n, (e, off) in ex.items():
        for i, q in enumerate(off):
            if q: drive(e, 'location', i, f'e*{q}', e='explode')
    # pontoons and fins are mirrored pairs: in the exploded view their two halves part by a shape of their own
    for n in ('pontoons', 'fins'):
        e, off = ex[n]; e.driver_remove('location', 1); e.location[1] = 0
        for o in [o for o in A if o.parent == e and o.type == 'MESH' and any(m.type == 'MIRROR' for m in o.modifiers)]:
            for m in o.modifiers:
                if m.type == 'MIRROR': m.mirror_object = e
            drive(o, 'location', 1, f'e*{off[1]}', e='explode')
    p = bpy.data.objects['Propeller']; adopt(p, P['leg']); drive(p, 'rotation_euler', 0, 'r*6.2832', r='prop'); y = bpy.data.objects.get('Steering yoke')
    if y: drive(y, 'rotation_euler', 0, '-s*1.4', s='steer')
    for n in ('Lamp',):
        s = MAT[n].node_tree.nodes['Principled BSDF'].inputs['Emission Strength']; v = s.default_value; d = s.driver_add('default_value').driver; d.type = 'SCRIPTED'; q = d.variables.new(); q.name = 'l'; q.targets[0].id = C; q.targets[0].data_path = '["lights"]'; d.expression = f'l*{v}'
    return C
