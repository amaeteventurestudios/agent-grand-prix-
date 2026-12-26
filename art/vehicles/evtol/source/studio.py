# The hangar and the camera positions that match the five reference pictures.
from kit import *
def run(out, views, samples, size):
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = samples; sc.cycles.use_denoising = True; sc.render.resolution_x, sc.render.resolution_y = map(int, size.split('x')); sc.view_settings.view_transform = 'AgX'; sc.cycles.max_bounces = 6; sc.view_settings.look = 'AgX - Medium High Contrast'
    w = bpy.data.worlds.new('Hangar air'); sc.world = w; w.use_nodes = True; b = w.node_tree.nodes['Background']; b.inputs[0].default_value = (.5, .54, .6, 1); b.inputs[1].default_value = .5 if 'under' in views else .24
    m = mat('Floor', (.05, .049, .048), .16, tex='paint'); nt = m.node_tree
    wall, steel, win = mat('Wall', (.13, .135, .142), .8), mat('Steelwork', (.06, .062, .067), .6), mat('Windows', (.92, .96, 1), .5, emit=.5); strip = mat('Strip light', (.97, .98, 1), .5, emit=16)
    def box(n, p, s, mm): plate(n, [(p[0] - s[0] / 2, p[1] - s[1] / 2), (p[0] + s[0] / 2, p[1] - s[1] / 2), (p[0] + s[0] / 2, p[1] + s[1] / 2), (p[0] - s[0] / 2, p[1] + s[1] / 2)], 'z', p[2] - s[2] / 2, p[2] + s[2] / 2, mm, 'Studio', mir=False, bevel=0)
    under = 'under' in views
    if not under: box('Floor', (0, 0, -.052), (80, 80, .1), 'Floor')
    for k, (p, s) in enumerate((((0, -20, 6), (60, .3, 12)), ((0, 20, 6), (60, .3, 12)), ((-20, 0, 6), (.3, 60, 12)), ((20, 0, 6), (.3, 60, 12)))):
        box(f'Wall {k}', p, s, 'Wall'); f = 1 if s[0] > 1 else 0; d = .96
        box(f'Window band {k}', (p[0] * d, p[1] * d, 3.6), (56 if f else .1, .1 if f else 56, 4.6), 'Windows'); [box(f'Transom bar {k} {h}', (p[0] * .955, p[1] * .955, h), (56 if f else .1, .1 if f else 56, .10), 'Steelwork') for h in (2.6, 4.2)]
        for j in range(-4, 5): box(f'Column {k} {j}', (p[0] * .95 + (j * 6 if f else 0), p[1] * .95 + (0 if f else j * 6), 6), (.5, .5, 12), 'Steelwork')
    for k in range(-20, 21):   # mullions across the window bands
        for s in (1, -1): box(f'Mullion a{k} {s}', (k * 1.35, s * 19.1, 3.6), (.10 if k % 4 else .5, .1, 4.7), 'Steelwork'); box(f'Mullion b{k} {s}', (s * 19.1, k * 1.35, 3.6), (.1, .10 if k % 4 else .5, 4.7), 'Steelwork')
    for x in (-6, -2, 2, 6):
        for y in (-5, 0, 5): box(f'Strip {x} {y}', (x, y * (1.6 if under else 1), -16 if under else 18 if 'top' in views else 7.5), (.5, 3.2, .08), 'Strip light')
    cam = bpy.data.objects.new('Camera', bpy.data.cameras.new('Camera')); sc.collection.objects.link(cam); sc.camera = cam
    V = {'side': ((0, 14, 1.1), (-.1, 0, 1.0), 66), 'top': ((-.1, .001, 15), (0, 0, 0), 62), 'under': ((-.1, .001, -15), (0, 0, 0), 62), 'front': ((12, 0, 1.95), (0, 0, 1.05), 72), 'frontlow': ((11, 0, 1.45), (0, 0, .98), 70), 'rear': ((-14, 0, 1.25), (0, 0, 1.05), 74),
         'left': ((8.8, 9.8, 1.35), (-.3, 0, 1.05), 68), 'right34': ((8.8, -9.8, 1.35), (-.2, 0, 1.05), 68), 'hero': ((8.2, -6.0, 2.5), (.1, 0, .85), 48), 'r34': ((-7.6, 6.2, 2.8), (-.1, 0, .95), 46), 'open': ((5.2, 6.4, 3.5), (-.2, 0, .95), 40), 'explode': ((8.8, -8.6, 4.6), (0, 0, 1.2), 38), 'bay': ((4.6, 2.6, 1.5), (1.4, 0, .7), 50), 'motor': ((.6, 4.4, 2.2), (-1.35, 1.7, 1.35), 60)}
    for v in views:
        p, t, f = V[v]; cam.location = p; cam.data.lens = f; d = Vector(t) - Vector(p); cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
        if v in ('top', 'under'): cam.rotation_euler = (0 if v == 'top' else math.pi, 0, math.pi if v == 'top' and False else 0)
        if v not in ('top', 'under'):
            soft = bpy.data.objects.get('Soft box') or bpy.data.objects.new('Soft box', bpy.data.lights.new('Soft box', 'AREA'))
            if not soft.users_collection: sc.collection.objects.link(soft)
            soft.data.size = 5; soft.data.energy = 420; soft.location = (p[0] * .75 + p[1] * .18, p[1] * .75 - p[0] * .18, 4.6); soft.rotation_euler = (Vector((0, 0, .7)) - soft.location).to_track_quat('-Z', 'Y').to_euler()
        sc.render.filepath = f'{out}_{v}.png'; bpy.ops.render.render(write_still=True)
