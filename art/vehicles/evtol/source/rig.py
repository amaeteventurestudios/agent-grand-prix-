# Everything that moves is driven from one object, CONTROLS (Object properties > Custom properties):
#   rotor turns (every pair turns opposite ways) | tilt 0..1 (tips the two rear rotors forward for fast flight) |
#   canopy 0..1 | cover 0..1 (lifts the rear cover) | lights 0..1 | explode 0..1
from kit import *
import parts
V = Vector
PROPS = {'rotor': (0, -1000, 1000), 'tilt': (0, 0, 1), 'canopy': (0, 0, 1), 'cover': (0, 0, 1), 'lights': (1, 0, 1), 'explode': (0, 0, 1)}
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
def other_side():
    """The right rotor is a true mirror image of the left, turning the other way."""
    F = Matrix.Scale(-1, 4, (0, 1, 0)); new = {}
    for o in list(COL['Rotor left'].objects):
        q = o.copy(); q.name = o.name.replace('left', 'right'); coll('Rotor right').objects.link(q); new[o] = q
        if o.type == 'MESH': q.data = o.data.copy(); q.data.transform(F); q.data.flip_normals()
        q.location = (o.location.x, -o.location.y, o.location.z)
    for o, q in new.items(): q.parent = new.get(o.parent)
def build():
    global C
    other_side(); root = empty('EVTOL', (0, 0, 0)); C = empty('CONTROLS', (0, 0, 2.7)); C.empty_display_type = 'SPHERE'
    for k, (v, lo, hi) in PROPS.items(): C[k] = float(v); C.id_properties_ui(k).update(min=lo, max=hi, soft_min=lo, soft_max=hi)
    A = [o for o in bpy.data.objects if o.name not in ('EVTOL', 'CONTROLS')]
    for o in A:
        for m in o.modifiers:
            if m.type == 'MIRROR': m.mirror_object = root
    x, y, z = parts.ROT['left']; can = empty('Canopy hinge', tuple(warp((-1.52, 0, 1.90)))); cov = empty('Cover hinge', tuple(warp((-2.12, 0, 1.55)))); tl = empty('Rotor pivot left', (x, y, z)); tr = empty('Rotor pivot right', (x, -y, z))
    drive(can, 'rotation_euler', 1, 'c*-1.05', c='canopy'); drive(cov, 'rotation_euler', 1, 'c*-.80', c='cover'); drive(tl, 'rotation_euler', 1, 't*1.45', t='tilt'); drive(tr, 'rotation_euler', 1, 't*1.45', t='tilt'); bpy.context.view_layer.update(); ex = {}
    def part(n, off, hinge=None): e = empty('Part: ' + n, (0, 0, 0), hinge); ex[n] = (e, off); return e
    P = {'Shell': part('body shell', (0, 0, .55)), 'Details': None, 'Canopy': part('canopy', (-.1, 0, 1.45), can), 'Cover': part('rear cover', (-.75, 0, 1.0), cov), 'Frame': part('rail liners', (0, 0, .25)), 'Wings': part('wings', (0, .55, 0)), 'Arms': part('arms', (0, .25, 0)), 'Rotor left': part('rotor left', (0, .75, .35), tl), 'Rotor right': part('rotor right', (0, -.75, .35), tr), 'Rotor nose': part('nose rotor', (.95, 0, .10)), 'Mechanical': part('drive and cooling', (0, 0, -.12)), 'Skids': part('skids', (0, 0, -.45)), 'Interior': part('cockpit', (0, 0, .95))}
    for o in A:
        c = o.users_collection[0].name
        if o.parent or c == 'Rig': continue
        k = 'Shell' if c == 'Details' else c
        if o.name.startswith(('Cover shut', 'Mast', 'Rear window')): k = 'Cover'
        adopt(o, P[k])
    for n, (e, off) in ex.items():
        for i, q in enumerate(off):
            if q: drive(e, 'location', i, f'e*{q}', e='explode')
    for n in ('wings', 'arms'):      # mirrored pairs part by a shape of their own
        e, off = ex[n]; e.driver_remove('location', 1); e.location[1] = 0
        for o in [o for o in A if o.parent == e and o.type == 'MESH' and any(m.type == 'MIRROR' for m in o.modifiers) and not o.name.startswith('Nose')]:
            for m in o.modifiers:
                if m.type == 'MIRROR': m.mirror_object = e
            drive(o, 'location', 1, f'e*{off[1]}', e='explode')
    for s, d in (('left', 1), ('right', -1), ('nose', 1)):
        for n, k in (('upper', 1), ('lower', -1)): drive(bpy.data.objects[f'Prop {s} {n}'], 'rotation_euler', 2, f'r*{6.2832 * d * k}', r='rotor')
    for n in ('Lamp', 'Tail lamp'):
        s = MAT[n].node_tree.nodes['Principled BSDF'].inputs['Emission Strength']; v = s.default_value; d = s.driver_add('default_value').driver; d.type = 'SCRIPTED'; q = d.variables.new(); q.name = 'l'; q.targets[0].id = C; q.targets[0].data_path = '["lights"]'; d.expression = f'l*{v}'
    return C
