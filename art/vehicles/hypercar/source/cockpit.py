# The inside: survival cell, one seat on the centre line, yoke, dash and pedals; engine, gearbox and
# firewall behind; and the rig that moves the parts.
from kit import *
from body import FW, RW
V = Vector

def build(B, W):
    I = 'Interior'; M = 'Mechanical'
    # carbon survival cell: a tub with raised sides, open at the top under the canopy
    cell = [[(1.62, 0, .16), (1.62, .24, .17), (1.62, .31, .40), (1.62, .25, .56)], [(1.15, 0, .13), (1.15, .32, .14), (1.15, .42, .42), (1.15, .38, .69)], [(.60, 0, .12), (.60, .36, .13), (.60, .47, .42), (.60, .405, .765)], [(.05, 0, .12), (.05, .36, .13), (.05, .47, .44), (.05, .345, .83)], [(-.12, 0, .14), (-.12, .34, .15), (-.12, .44, .45), (-.12, .335, .86)]]
    surface('Survival cell', cell, 'Carbon', M, cols={1: .7, 2: .5}, thick=.018)
    solid('Firewall', [(-.12, 0, .13), (-.12, .42, .13), (-.12, .47, .45), (-.12, .32, .90), (-.12, .24, 1.00), (-.12, .18, 1.065), (-.12, 0, 1.072)], [(-.14, 0, .13), (-.14, .42, .13), (-.14, .47, .45), (-.14, .32, .90), (-.14, .24, 1.00), (-.14, .18, 1.065), (-.14, 0, 1.072)], 'Carbon', M)
    solid('Front bulkhead', [(1.62, 0, .14), (1.62, .26, .15), (1.62, .33, .40), (1.62, .28, .60), (1.62, 0, .62)], [(1.65, 0, .14), (1.65, .26, .15), (1.65, .33, .40), (1.65, .28, .60), (1.65, 0, .62)], 'Carbon', M)
    plate('Crash structure', round_poly([(-.17, .20), (.17, .20), (.17, .36), (-.17, .36)], .04), 'x', 1.65, 2.18, 'Carbon', M, mir=False)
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
    # engine bay: a narrow V8 hybrid block, plenum, turbos, gearbox with the rear crash box, electric motor
    plate('Engine block', round_poly([(-.17, .15), (.17, .15), (.24, .52), (.10, .60), (-.10, .60), (-.24, .52)], .03), 'x', -.78, -.24, 'Dark metal', M, mir=False)
    pod('Plenum', (-.50, 0, .70), (.25, .13, .075), 'Carbon', M, 3.6, mir=False); solid('Cam cover', [(-.24, .13, .60), (-.24, .28, .50), (-.24, .31, .55), (-.24, .17, .66)], [(-.76, .13, .60), (-.76, .28, .50), (-.76, .31, .55), (-.76, .17, .66)], 'Red anodised', M)
    for k in range(4): tube(f'Intake runner {k}', [(-.34 - .115 * k, .09, .69), (-.34 - .115 * k, .17, .69), (-.34 - .115 * k, .19, .62)], .022, 'Steel', M); tube(f'Exhaust header {k}', [(-.31 - .115 * k, .24, .42), (-.33 - .115 * k, .34, .38), (-.50 - .08 * k, .39, .32), (-.90, .38, .30)], .019, 'Steel', M)
    pod('Turbo', (-.98, .38, .33), (.085, .06, .085), 'Dark metal', M, 2.3); tube('Tailpipe', [(-1.04, .38, .33), (-1.25, .34, .34), (-1.55, .38, .33), (-1.84, .408, .325)], .042, 'Steel', M, 24)
    plate('Gearbox', round_poly([(-.15, .16), (.15, .16), (.17, .44), (-.17, .44)], .04), 'x', -1.62, -.78, 'Dark metal', M, mir=False); rod('Electric motor', (-1.20, 0, .52), (-.86, 0, .52), .11, 'Steel', M, 40, mir=False); plate('Rear crash box', round_poly([(-.11, .24), (.11, .24), (.11, .40), (-.11, .40)], .03), 'x', -1.84, -1.62, 'Carbon', M, mir=False)
    plate('Battery case', round_poly([(.33, -.16), (.80, -.16), (.80, .16), (.33, .16)], .02), 'z', .075, .118, 'Dark metal', M, mir=False)
    for z0, z1, x0, x1 in ((.24, .24, -.78, -1.60), (.50, .56, -.78, -1.60)): rod(f'Rear subframe {z0}', (x0, .20, z0), (x1, .36, z1), .016, 'Steel', M)
    rod('Rear subframe brace', (-.80, .20, .50), (-1.60, .36, .24), .013, 'Steel', M); rod('Front subframe', (1.65, .28, .22), (2.12, .22, .20), .016, 'Steel', M); rod('Front subframe upper', (1.65, .27, .52), (2.12, .22, .38), .016, 'Steel', M)
    plate('Inner wheelhouse front', [(1.86, .10), (1.86, .52), (1.62, .64), (1.0, .56), (1.0, .10)], 'y', .435, .445, 'Black', M); plate('Inner wheelhouse rear', [(-.80, .10), (-.80, .80), (-1.35, .82), (-1.88, .58), (-1.88, .20)], 'y', .50, .51, 'Black', M)
