# Everything that moves is driven from one object, CONTROLS (Object properties > Custom properties):
#   steer -1..1 | roll metres driven | ride_front, ride_rear metres of wheel travel | canopy 0..1 |
#   rear_body 0..1 (tilts back to show the engine) | wing 0..1 | lights 0..1 | explode 0..1
from kit import *
from body import FW, RW
V = Vector
PROPS = {'steer': (0, -1, 1), 'roll': (0, -1000, 1000), 'ride_front': (0, -.04, .05), 'ride_rear': (0, -.04, .05), 'canopy': (0, 0, 1), 'rear_body': (0, 0, 1), 'wing': (0, 0, 1), 'lights': (1, 0, 1), 'explode': (0, 0, 1)}

def drive(ob, path, i, expr, **vars):
    d = (ob.driver_add(path, i) if i is not None else ob.driver_add(path)).driver; d.type = 'SCRIPTED'
    for k, p in vars.items(): v = d.variables.new(); v.name = k; v.targets[0].id = C; v.targets[0].data_path = f'["{p}"]'
    d.expression = expr

def empty(name, loc, parent=None, group='Rig'):
    e = bpy.data.objects.new(name, None); e.empty_display_size = .15; coll(group).objects.link(e); e.location = loc
    if parent: e.parent = parent
    return e
def adopt(ob, parent):
    if ob.parent: return
    ob.parent = parent; bpy.context.view_layer.update(); ob.matrix_parent_inverse = parent.matrix_world.inverted()

def build(W):
    global C
    root = empty('CAR', (0, 0, 0)); C = empty('CONTROLS', (0, 0, 1.7)); C.empty_display_type = 'SPHERE'
    for k, (v, lo, hi) in PROPS.items(): C[k] = float(v); C.id_properties_ui(k).update(min=lo, max=hi, soft_min=lo, soft_max=hi)
    A = [o for o in bpy.data.objects if o.name not in ('CAR', 'CONTROLS')]
    for o in A:
        for m in o.modifiers:
            if m.type == 'MIRROR': m.mirror_object = root
    has = lambda o, *n: any(o.name.startswith(x) for x in n)
    # hinges
    can = empty('Canopy hinge', (1.33, 0, .765)); tail = empty('Rear body hinge', (-2.02, 0, .24)); wing = empty('Wing pivot', (-2.0, 0, .985)); adopt(wing, tail); bpy.context.view_layer.update()
    drive(can, 'rotation_euler', 1, 'c*.85', c='canopy'); drive(tail, 'rotation_euler', 1, '-c*.80', c='rear_body'); drive(wing, 'rotation_euler', 1, '-c*.22', c='wing')
    ex = {}
    def part(name, off, hinge=None):
        e = empty('Part: ' + name, (0, 0, 0)); 
        if hinge: adopt(e, hinge)
        ex[name] = (e, off); return e
    front, side, door, cover, haunch, cn = part('front clip', (.95, 0, .45)), part('side panels', (0, .75, 0)), part('tub', (0, 0, .55)), part('engine cover', (-.25, 0, 1.05), tail), part('haunches', (-.45, .55, .45), tail), part('canopy', (0, 0, 1.15), can)
    nose, back, wg, inside, mech, pipes, floor = part('nose parts', (.75, 0, -.05)), part('tail parts', (-.95, 0, 0)), part('wing', (-.70, 0, .95), wing), part('cockpit', (0, 0, .22)), part('chassis', (0, 0, 0)), part('pipes', (0, .42, 0)), part('floor', (0, 0, -.42))
    for o in A:
        c = o.users_collection[0].name
        if o.parent or c in ('Wheels', 'Cutters', 'Rig', 'Studio') or o.name.endswith('upright') and o.type == 'EMPTY': continue
        if c == 'Canopy': p = cn
        elif has(o, 'Rear wing', 'Wing neck'): p = wg
        elif has(o, 'Wing blade', 'Rear haunch', 'Rear corner', 'Haunch', 'Corner'): p = haunch
        elif has(o, 'Engine cover', 'Deck triangle', 'Rear louvre', 'Shoulder intake', 'Engine louvre', 'Roof scoop', 'Scoop', 'Top grille', 'Aerial'): p = cover
        elif has(o, 'Front clip', 'Bonnet', 'Fender shut', 'Fender hatch', 'Fender louvre', 'Front fasteners', 'Nose plate', 'Screen cowl', 'Jaw', 'Side marker', 'Lamp', 'Front canard'): p = front
        elif has(o, 'Fender leg', 'Rear flank', 'Sill', 'Side winglet', 'Flank bolts', 'Flank lines', 'Flank gills'): p = side
        elif has(o, 'Tub', 'Deck shut', 'Deck latch', 'Door', 'Flank intake', 'Flank fasteners', 'Shoulder port', 'Mirror'): p = door
        elif has(o, 'Tail', 'Side mesh', 'Side honey', 'Centre', 'Exhaust shroud', 'Exhaust tip', 'Diffuser', 'Rain'): p = back
        elif has(o, 'Splitter', 'Mouth', 'Low lamp', 'Tow eye', 'Radiator', 'Charge pipe'): p = nose
        elif has(o, 'Side pipe', 'Pipe b', 'Intake elbow', 'Elbow', 'Segmented', 'Hose ring', 'Upper hose', 'Oil cooler', 'Pump', 'Throat'): p = pipes
        elif has(o, 'Floor', 'Brake duct', 'Battery'): p = floor
        elif c == 'Interior': p = inside
        else: p = mech
        adopt(o, p)
    for n, (e, off) in ex.items():
        for i, q in enumerate(off):
            if q: drive(e, 'location', i, f'{e.location[i]:.5f}+e*{q}', e='explode')
    # wheels: steer, roll, travel
    for k, (up, hub) in W.items():
        f = k.startswith('Front'); s = 1 if 'left' in k else -1; r = .340 if f else .360
        if f: drive(up, 'rotation_euler', 2, 's*.42', s='steer')
        drive(up, 'location', 2, f'{up.location.z:.5f}+r', r='ride_front' if f else 'ride_rear'); drive(up, 'location', 1, f'{up.location.y:.5f}+e*{.62 * s}', e='explode'); drive(hub, 'rotation_euler', 1, f'd/{r}', d='roll')
    # suspension arms swing about their inner ends
    for o in [o for o in A if ' wishbone ' in o.name or ' toe link' in o.name or ' drive shaft' in o.name]:
        f = o.name.startswith('Front'); y = .22 if 'shaft' in o.name else .40; z = sum(v.co.z for v in o.data.vertices if v.co.y < (.3 if 'shaft' in o.name else .5)) / max(1, sum(1 for v in o.data.vertices if v.co.y < (.3 if 'shaft' in o.name else .5)))
        m = o.matrix_world.copy(); o.data.transform(Matrix.Translation((0, -y, -z))); o.location = (0, y, z); drive(o, 'rotation_euler', 0, f'atan(r/{(FW if f else RW).y - .1 - y:.3f})', r='ride_front' if f else 'ride_rear')
    for o in [o for o in A if ' ball joint' in o.name or ' damper rod' in o.name or (o.type == 'MESH' and o.name in ('Front upright', 'Rear upright'))]: drive(o, 'location', 2, 'r', r='ride_front' if o.name.startswith('Front') else 'ride_rear')
    y = bpy.data.objects.get('Steering yoke')
    if y: drive(y, 'rotation_euler', 0, '-s*1.4', s='steer')
    for n in ('Lamp', 'Tail lamp', 'Marker'):
        s = MAT[n].node_tree.nodes['Principled BSDF'].inputs['Emission Strength']; v = s.default_value; d = s.driver_add('default_value').driver; d.type = 'SCRIPTED'; q = d.variables.new(); q.name = 'l'; q.targets[0].id = C; q.targets[0].data_path = '["lights"]'; d.expression = f'l*{v}'
    if 'Cutters' in COL: COL['Cutters'].hide_render = True
    return C
