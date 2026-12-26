# The hangar and the camera positions that match the six reference pictures.
from kit import *
def run(out, views, samples, size):
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = samples; sc.cycles.use_denoising = True; sc.render.resolution_x, sc.render.resolution_y = map(int, size.split('x')); sc.view_settings.view_transform = 'AgX'; sc.cycles.max_bounces = 6; sc.view_settings.look = 'AgX - Medium High Contrast'
    w = bpy.data.worlds.new('Hangar air'); sc.world = w; w.use_nodes = True; b = w.node_tree.nodes['Background']; b.inputs[0].default_value = (.5, .54, .6, 1); b.inputs[1].default_value = .10 if 'under' in views else .42
    m = mat('Floor', (.115, .112, .108), .3, tex='paint'); nt = m.node_tree
    wall, steel, win = mat('Wall', (.13, .135, .142), .8), mat('Steelwork', (.06, .062, .067), .6), mat('Windows', (.92, .96, 1), .5, emit=5); strip = mat('Strip light', (.97, .98, 1), .5, emit=16)
    def box(n, p, s, mm): plate(n, [(p[0] - s[0] / 2, p[1] - s[1] / 2), (p[0] + s[0] / 2, p[1] - s[1] / 2), (p[0] + s[0] / 2, p[1] + s[1] / 2), (p[0] - s[0] / 2, p[1] + s[1] / 2)], 'z', p[2] - s[2] / 2, p[2] + s[2] / 2, mm, 'Studio', mir=False, bevel=0)
    under = 'under' in views
    if not under: box('Floor', (0, 0, -.05), (80, 80, .1), 'Floor')
    for k, (p, s) in enumerate((((0, -20, 6), (60, .3, 12)), ((0, 20, 6), (60, .3, 12)), ((-20, 0, 6), (.3, 60, 12)), ((20, 0, 6), (.3, 60, 12)))):
        box(f'Wall {k}', p, s, 'Wall'); f = 1 if s[0] > 1 else 0; d = .96
        box(f'Window band {k}', (p[0] * d, p[1] * d, 4.6), (56 if f else .1, .1 if f else 56, 1.3), 'Windows'); box(f'Doorway {k}', (p[0] * d + (3 if f else 0), p[1] * d + (0 if f else .3), 1.2), (1.7 if f else .1, .1 if f else 1.7, 2.4), 'Windows')
        for j in range(-4, 5): box(f'Column {k} {j}', (p[0] * .95 + (j * 6 if f else 0), p[1] * .95 + (0 if f else j * 6), 6), (.5, .5, 12), 'Steelwork')
    for k in range(-20, 21):   # mullions across the window bands
        for s in (1, -1): box(f'Mullion a{k} {s}', (k * 1.35, s * 19.1, 4.6), (.10 if k % 4 else .8, .1, 1.35), 'Steelwork'); box(f'Mullion b{k} {s}', (s * 19.1, k * 1.35, 4.6), (.1, .10 if k % 4 else .8, 1.35), 'Steelwork')
    for x in (-6, -2, 2, 6):
        for y in (-5, 0, 5): box(f'Strip {x} {y}', (x, y, -4.5 if under else 7.5), (.5, 3.2, .08), 'Strip light')
    cam = bpy.data.objects.new('Camera', bpy.data.cameras.new('Camera')); sc.collection.objects.link(cam); sc.camera = cam
    V = {'side': ((.20, 11.5, .80), (.20, 0, .66), 70), 'right': ((.1, -11.5, .80), (.1, 0, .66), 70), 'top': ((.20, .001, 12.3), (.20, 0, 0), 80), 'front': ((9.2, 0, .95), (0, 0, .60), 85), 'rear': ((-9.2, 0, .85), (0, 0, .60), 85), 'under': ((.2, .001, -12), (.2, 0, 0), 80),
         'explode': ((7.2, -6.2, 3.6), (.1, .1, .75), 40), 'open': ((4.9, 4.4, 2.5), (-.25, 0, .72), 42), '34': ((6.1, -3.75, 1.62), (.12, .02, .50), 44), 'r34': ((-5.6, 3.9, 1.9), (0, 0, .5), 42), 'pipes': ((-.4, 3.6, 1.0), (.05, .6, .42), 50), 'nose': ((4.6, 1.5, .75), (2.1, .25, .32), 60), 'cabin': ((1.2, 2.3, 1.9), (.45, 0, .8), 50)}
    for v in views:
        p, t, f = V[v]; cam.location = p; cam.data.lens = f; d = Vector(t) - Vector(p); cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
        if v in ('top', 'under'): cam.rotation_euler = (0 if v == 'top' else math.pi, 0, math.pi if v == 'top' and False else 0)
        if v not in ('top', 'under'):
            soft = bpy.data.objects.get('Soft box') or bpy.data.objects.new('Soft box', bpy.data.lights.new('Soft box', 'AREA'))
            if not soft.users_collection: sc.collection.objects.link(soft)
            soft.data.size = 5; soft.data.energy = 420; soft.location = (p[0] * .75 + p[1] * .18, p[1] * .75 - p[0] * .18, 4.6); soft.rotation_euler = (Vector((0, 0, .5)) - soft.location).to_track_quat('-Z', 'Y').to_euler()
        sc.render.filepath = f'{out}_{v}.png'; bpy.ops.render.render(write_still=True)
