# Seat, belts, dash, yoke and pedals, in the car's own coordinates (parts.cockpit moves them into the boat).
I = 'Interior'
# the seat: a reclined single shell with bolsters, belts and headrest
seat = [[(.92, 0, .235), (.92, .15, .24), (.92, .20, .29)], [(.70, 0, .205), (.70, .165, .215), (.70, .235, .33)], [(.48, 0, .185), (.48, .175, .200), (.48, .255, .36)], [(.33, 0, .215), (.33, .180, .235), (.37, .262, .40)],
        [(.21, 0, .36), (.21, .185, .375), (.29, .265, .47)], [(.09, 0, .60), (.09, .195, .605), (.18, .275, .63)], [(.02, 0, .76), (.02, .175, .76), (.08, .215, .765)], [(-.03, 0, .93), (-.03, .105, .93), (.01, .130, .925)]]
surface('Seat shell', seat, 'Carbon', I, cols={1: .3}, thick=.012, inward=(.8, 0, .9))
pad = [[(x + .012, y * .82, z + .022) for x, y, z in r] for r in seat[1:7]]; surface('Seat pad', pad, 'Seat', I, thick=.016, bevel=.004, inward=(.8, 0, .9))
pod('Headrest', (.012, 0, .885), (.030, .092, .055), 'Seat', I, 3.4, mir=False)
for n, p in (('Shoulder belt', [(.02, .075, .80), (.10, .085, .66), (.20, .080, .50), (.33, .055, .36), (.42, .02, .30)]), ('Lap belt', [(.40, .24, .33), (.44, .14, .315), (.45, .03, .30)])):
    c = spline(p, .02); bm = bmesh.new(); L = None
    for i, q in enumerate(c):
        d = (c[min(i + 1, len(c) - 1)] - c[max(0, i - 1)]).normalized(); w = V((0, 1, 0)) if n[0] == 'S' else V((.8, 0, -.5)).normalized(); w = (w - d * w.dot(d)).normalized() * .024; u = d.cross(w).normalized() * .022; u = u if u.z > 0 else -u; v = (bm.verts.new(q + w + u), bm.verts.new(q - w + u))
        if L: bm.faces.new((L[0], v[0], v[1], L[1]))
        L = v
    o = obj(n, bm, 'Red anodised', I); x = o.modifiers.new('Thickness', 'SOLIDIFY'); x.thickness = .003; mirror(o)
rod('Belt buckle', (.435, 0, .305), (.448, 0, .345), .030, 'Steel', I, 20, mir=False)
# dash: a carbon arch with one wide display and two side ones
dash = [[(1.10, 0, .765), (1.10, .20, .752), (1.09, .31, .70), (1.07, .36, .60)], [(1.00, 0, .772), (1.00, .20, .758), (.99, .32, .70), (.98, .375, .58)], [(.985, 0, .735), (.985, .20, .722), (.975, .30, .67), (.965, .35, .56)]]
surface('Dash', dash, 'Black satin', I, rows={1: .8}, thick=.012)
face = [(.992, 0, .725), (.992, .19, .712), (1.05, .19, .60), (1.05, 0, .60)]; solid('Dash face', face, [(x + .012, y, z) for x, y, z in face], 'Carbon', I)
scr = [(.985, 0, .714), (.985, .135, .706), (1.026, .125, .625), (1.028, 0, .628)]; solid('Main display', scr, [(x + .006, y, z) for x, y, z in scr], 'Screen', I, bevel=.002)
scr = [(.98, .225, .690), (.955, .315, .655), (.985, .315, .585), (1.01, .225, .612)]; solid('Side display', scr, [(x + .006, y, z) for x, y, z in scr], 'Screen', I, bevel=.002)
# the yoke turns with the front wheels
y = bpy.data.objects.new('Steering yoke', None); y.empty_display_size = .1; coll(I).objects.link(y); y.location = (.80, 0, .60); y.rotation_euler = (0, math.radians(20), 0); parts = []
parts.append(tube('Yoke rim', [(0, -.105, .062), (0, -.135, .040), (0, -.142, -.02), (0, -.120, -.070), (0, -.06, -.082), (0, 0, -.084), (0, .06, -.082), (0, .120, -.070), (0, .142, -.02), (0, .135, .040), (0, .105, .062)], .0145, 'Seat', I, 14, mir=False))
parts.append(plate('Yoke hub', round_poly([(-.10, -.055), (.10, -.055), (.105, .045), (-.105, .045)], .02), 'x', -.012, .014, 'Carbon', I, mir=False)); parts.append(plate('Yoke screen', [(-.045, -.012), (.045, -.012), (.045, .034), (-.045, .034)], 'x', -.0135, -.010, 'Screen', I, mir=False))
for k, (a, b, m) in enumerate(((-.075, .02, 'Red anodised'), (.075, .02, 'Red anodised'), (-.075, -.015, 'Steel'), (.075, -.015, 'Steel'), (-.03, -.035, 'Steel'), (.03, -.035, 'Steel'))): parts.append(rod(f'Yoke button {k}', (-.020, a, b), (-.010, a, b), .008, m, I, 12, mir=False))
parts.append(rod('Steering column', (.014, 0, 0), (.24, 0, 0), .017, 'Dark metal', I, mir=False))
for o in parts: o.parent = y
for i, (a, w) in enumerate(((.085, .032), (-.085, .045))): plate(f'Pedal {i}', [(1.42, .22), (1.44, .22), (1.50, .37), (1.48, .37)], 'y', a - w, a + w, 'Steel', I, mir=False); rod(f'Pedal arm {i}', (1.49, a, .30), (1.58, a, .20), .010, 'Dark metal', I, mir=False)
