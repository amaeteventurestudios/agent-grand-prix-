# Everything on and inside the shell: the three double rotors, their arms, the cooling pack in the open nose bay,
# the electric drive, panels and fasteners, the skids, the mast and the single-seat cockpit.
from kit import *
import body
V = Vector; M, D = 'Mechanical', 'Details'
AT = {'left': (-1.35, 1.70, 1.345), 'nose': (2.10, 0, .660)}       # middle of each motor pair, on the drawing
ROT = {k: tuple(warp(p)) for k, p in AT.items()}                  # and in the finished aircraft
GAP = {'left': .235, 'nose': .160}; RADS = {'left': .92, 'nose': .86}; FAT = 1.6

def turn(name, prof, m, group, at, seg=48):
    if name.startswith('Motor') or name.endswith('hub'): prof = [(r * FAT, h) for r, h in prof]
    o = lathe(name, prof, m, group, seg, 'x', 30); o.data.transform(Matrix.Translation(at) @ Matrix.Rotation(-math.pi / 2, 4, 'Y')); return o

def blades(name, at, spin, phase, group):
    RAD = RADS['nose' if 'nose' in name else 'left']
    hub = bpy.data.objects.new(name, None); hub.empty_display_size = .12; coll(group).objects.link(hub); hub.location = at
    for m, lo, hi in (('Carbon', .155, RAD - .065), ('Red anodised', RAD - .065, RAD)):
        bm = bmesh.new()
        for k in (0, 1):
            L = None; n = 14 if m == 'Carbon' else 3
            for i in range(n + 1):
                r = lo + (hi - lo) * i / n; u = r / RAD; c = .050 + .085 * max(0, min(1, (u - .13) / .22)) - .108 * max(0, (u - .35) / .65) ** 1.4; tw = math.radians(26 - 21 * u) * spin; th = .020 - .014 * u; sw = -.020 * math.sin(u * math.pi) * spin
                a = phase + k * math.pi; X, Y = V((math.cos(a), math.sin(a), 0)), V((-math.sin(a), math.cos(a), 0)); R = []
                for s, t in ((-.5, 0), (-.25, .85), (.10, 1), (.5, .1), (.10, -.6), (-.25, -.5)): q = Y * (c * s * math.cos(tw) + sw) + V((0, 0, c * s * math.sin(tw) + th * t * .5)); R.append(bm.verts.new(X * r + q))
                if L: [bm.faces.new((L[j], L[(j + 1) % 6], R[(j + 1) % 6], R[j])) for j in range(6)]
                else: bm.faces.new(R)
                L = R
            bm.faces.new(L[::-1])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces); obj(f'{name} {"blades" if m == "Carbon" else "tips"}', bm, m, group, True, 45).parent = hub
    for k in (0, 1):
        a = phase + k * math.pi; d = V((math.cos(a), math.sin(a), 0)); rod(f'{name} root {k}', d * .08, d * .20, .024, 'Black satin', group, 14, mir=False).parent = hub
    o = turn(f'{name} hub', [(0, .022), (.066, .022), (.072, .012), (.072, -.014), (.060, -.024), (0, -.024)], 'Dark metal', group, (0, 0, 0)); o.parent = hub; return hub

def rotor(side):
    x, y, z = c = ROT[side]; g = GAP[side]; G = f'Rotor {side}'; at = lambda dz: (x, y, z + dz)
    turn(f'Motor core {side}', [(0, g - .02), (.075, g - .02), (.075, -g + .02), (0, -g + .02)], 'Black satin', G, c); turn(f'Motor joint {side}', [(.076, .062), (.105, .058), (.112, .045), (.112, -.045), (.105, -.058), (.076, -.062)], 'Dark metal', G, c)
    for s, n in ((1, 'upper'), (-1, 'lower')):
        k = lambda P: [(r, s * h) for r, h in P]; b = g * .5
        turn(f'Motor can {side} {n}', k([(.076, b - .040), (.100, b - .036), (.108, b - .026), (.108, b + .020), (.100, b + .030), (.076, b + .034)]), 'Steel', G, c); turn(f'Motor windings {side} {n}', k([(.076, b + .035), (.092, b + .037), (.092, b + .055), (.076, b + .057)]), 'Copper', G, c); turn(f'Motor flange {side} {n}', k([(.05, g + .024), (.088, g + .026), (.094, g + .034), (.094, g + .046), (.086, g + .054), (0, g + .056)]), 'Steel', G, c)
        turn(f'Motor cap {side} {n}', k([(0, g + .080), (.020, g + .080), (.024, g + .072), (.024, g + .054), (0, g + .054)]), 'Dark metal', G, c)
        blades(f'Prop {side} {n}', at(s * g), s, math.radians({'upper': 14, 'lower': 24}[n] + (0 if side == 'left' else 68)), G)
    bm = bmesh.new()
    for i in range(10):
        a = 2 * math.pi * i / 10; m = Matrix.Translation(V(c) + V((math.cos(a) * .165, math.sin(a) * .165, 0))) @ Matrix.Rotation(a, 4, 'Z'); bmesh.ops.create_cube(bm, size=1, matrix=m @ Matrix.Diagonal((.024, .020, g * 1.10, 1)))
    obj(f'Motor ribs {side}', bm, 'Black satin', G, False); tube(f'Phase cable {side}', [at(.05), (x + (.02 if y else -.12), y - (.13 if y else 0), z + .035), (x + (.05 if y else -.30), y - (.30 if y else -.06), z + .01), (x + (.06 if y else -.62), y - (.62 if y else -.10), z - .02)], .009, 'Cable orange', G if y else M, mir=False)

def outside(B):
    dg = bpy.context.evaluated_depsgraph_get(); dg.update(); ts, tp, tn, tc = tree(B['shell']), tree(B['side']), tree(B['nose']), tree(B['cover'])
    for k in range(3): well(f'Panel slot {k}', tp, [(.60 + k * .115, .985 - k * .035), (.665 + k * .115, .970 - k * .035), (.545 + k * .115, .775 - k * .030), (.480 + k * .115, .790 - k * .030)], up='y', r=.006, cell=.02)
    well('Lamp frame', tp, [(.66, .725), (1.10, .665), (1.14, .600), (1.10, .555), (.80, .590), (.69, .650)], 'Burgundy satin', up='y', r=.012, cell=.02); well('Lamp', tp, [(.76, .672), (1.05, .632), (1.07, .604), (.80, .640)], 'Lamp', up='y', off=.004, r=.005, cell=.02)
    well('Belly vent', ts, [(.40, .14), (.40, .40), (.92, .36), (.96, .16)], up='-z', r=.03, cell=.03)
    seams('Side shut lines', ts, [[(-.42, 0, 1.33), (-.52, 0, 1.08), (-.40, 0, .66)], [(-1.25, 0, 1.38), (-1.05, 0, .82)], [(.10, 0, .47), (-.52, 0, .56)]], up='y'); seams('Belly shut lines', ts, [[(.98, 0, 0), (.98, .40, 0)], [(.30, 0, 0), (.30, .40, 0)], [(.30, .33, 0), (-.40, .33, 0), (-.40, 0, 0)], [(-.75, 0, 0), (-.75, .32, 0)], [(.16, 0, 0), (.16, .16, 0), (-.28, .16, 0), (-.28, 0, 0)]], up='-z')
    well('Rear window', tc, [(-1.57, -.0), (-1.57, .30), (-1.80, .315), (-1.99, .24), (-1.99, 0)], 'Dark glass', r=0, off=.003, cell=.03); seams('Cover shut lines', tc, [[(-1.70, 0, 0), (-1.72, .40, 0)]]); bolts('Belly fasteners', ts, [(x, y, 0) for x in (.92, .36, .24, -.34, -.46, -.70) for y in (.06, .28)], '-z', .008, 'Steel')
    bolts('Rail fasteners', ts, [(x, y, 0) for x, y in ((2.6, .15), (2.0, .165), (1.4, .20), (.8, .29), (.3, .37), (-.2, .43), (-.7, .49), (-1.2, .50), (-1.7, .54))], r=.0075, m='Steel'); bolts('Side fasteners', ts, [(x, 0, z) for x, z in ((-.15, .90), (-.6, .98), (-1.3, 1.02), (-.2, .55), (-.8, .62), (.6, .33), (1.5, .31), (2.3, .33))], 'y', .0075, 'Steel')
    bolts('Panel fasteners', tp, [(x, 0, z) for x, z in ((.24, 1.09), (.24, .60), (.60, 1.08), (.98, .97), (1.12, .52), (.5, .56))], 'y', .008, 'Steel'); bolts('Nose panel fasteners', tn, [(x, y, 0) for x, y in ((.27, .06), (.27, .24), (.62, .20), (1.00, .06), (1.00, .15))], r=.0075, m='Steel')

def arms():
    A = 'Arms'; x, y, z = AT['left']
    body.beam('Rotor arm', [(-1.33, .56, 1.300), (-1.35, y - .16, z + .004)], ((.18, .130), (.13, .100)), 'Carbon', A); body.beam('Rotor arm brace', [(-.92, .64, 1.215), (-1.27, y - .17, z - .032)], ((.10, .055), (.055, .040)), 'Carbon', A); plate('Rotor arm plate', round_poly([(-1.50, .600), (-1.50, .72), (-1.40, .86), (-1.28, .86), (-1.18, .72), (-1.18, .600)], .02), 'z', 1.352, 1.366, 'Dark metal', A, bevel=.002)
    bm = bmesh.new()
    for a in (-1.46, -1.34, -1.22): bmesh.ops.create_cone(bm, segments=6, radius1=.011, radius2=.011, depth=.010, cap_ends=True, matrix=Matrix.Translation((a, .69, 1.370)))
    obj('Arm bolts', bm, 'Steel', A, False); mirror(bpy.data.objects['Arm bolts']); rod('Rotor post', (x, y, z - .27), (x, y, .665), .040, 'Black satin', A, 20)
    # the nose motor hangs in a carbon cradle between the rails
    nx, _, nz = AT['nose']; body.beam('Nose cradle', [(1.18, .24, .330), (1.62, .20, .340), (nx - .09, .055, .370)], ((.07, .055), (.05, .045)), 'Carbon', A, r=.06, fwd=(0, 1, 0)); body.beam('Nose cradle front', [(3.06, .11, .330), (nx + .09, .045, .370)], (.045, .040), 'Carbon', A, fwd=(0, 1, 0)); turn('Nose motor foot', [(0, .02), (.075, .02), (.085, .008), (.085, -.02), (0, -.02)], 'Black satin', A, (nx, 0, .385))
    body.beam('Nose cradle top', [(1.10, .10, 1.050), (1.45, .06, .800), (nx - .11, .040, .662)], ((.06, .045), (.045, .035)), 'Carbon', A, r=.08, fwd=(0, 1, 0))

def bay():
    # the cooling pack that fills the opening behind the nose rotor
    plate('Radiator', [(-.40, .34), (.40, .34), (.40, .72), (.22, 1.08), (-.22, 1.08), (-.40, .72)], 'x', .93, 1.01, 'Black', M, mir=False)
    bm = bmesh.new()
    for k in range(27):
        y = -.39 + k * .03; h = .72 + min(1, (.40 - abs(y)) / .18) * .36; bmesh.ops.create_cube(bm, size=1, matrix=Matrix.Translation((1.035, y, (.35 + h) / 2)) @ Matrix.Diagonal((.055, .006, h - .35, 1)))
    obj('Radiator fins', bm, 'Dark metal', M, False); bm = bmesh.new()
    for k in range(12): bmesh.ops.create_cube(bm, size=1, matrix=Matrix.Translation((1.055, 0, .38 + k * .036)) @ Matrix.Diagonal((.020, .78, .005, 1)))
    obj('Radiator cross fins', bm, 'Copper', M, False); bm = bmesh.new()
    for k in range(20): bmesh.ops.create_cone(bm, segments=16, radius1=.034, radius2=.034, depth=.012, cap_ends=True, matrix=Matrix.Translation((1.115, .435, .40 + k * .018)))
    mirror(obj('Coil stack', bm, 'Copper', M, True, 40)); rod('Coil core', (1.115, .435, .37), (1.115, .435, .77), .022, 'Dark metal', M)
    plate('Bay frame', [(1.06, .33), (1.20, .33), (1.20, .37), (1.06, .37)], 'y', -.50, .50, 'Carbon', M, mir=False); tube('Coolant hose', [(1.02, .30, .50), (1.22, .30, .44), (1.40, .24, .40), (1.62, .10, .42), (1.96, .07, .46)], .016, 'Hose', M, rib=.003); tube('Power cable', [(1.02, .16, .62), (1.25, .18, .52), (1.55, .10, .50), (1.98, .05, .56)], .010, 'Cable orange', M)
    # battery, inverters and the joints of the frame behind it
    plate('Battery pack', round_poly([(-.36, .34), (.36, .34), (.50, .52), (.50, .78), (-.50, .78), (-.50, .52)], .03), 'x', .02, .86, 'Dark metal', M, mir=False)
    for k in range(6): plate(f'Battery module {k}', round_poly([(-.40, .78), (.40, .78), (.40, .85), (-.40, .85)], .012), 'x', .06 + k * .133, .17 + k * .133, 'Black satin', M, mir=False); plate(f'Battery bus {k}', [(.07 + k * .133, .24), (.07 + k * .133, .28), (.16 + k * .133, .28), (.16 + k * .133, .24)], 'z', .851, .860, 'Copper', M)
    for s in (0, 1): plate(f'Inverter {s}', round_poly([(-.98 + s * .36, .08), (-.98 + s * .36, .34), (-.68 + s * .36, .34), (-.68 + s * .36, .08)], .02), 'z', .60, .76, 'Steel', M)
    for x, w, z0, z1 in ((.88, .37, .28, 1.02), (-.05, .58, .32, .90), (-1.02, .55, .52, .98)): plate(f'Frame {x}', [(-w * .7, z0), (w * .7, z0), (w, z0 + .2), (w * .96, z1), (-w * .96, z1), (-w, z0 + .2)], 'x', x - .010, x + .010, 'Carbon', M, mir=False)

def skids():
    K = 'Skids'; tube('Skid runner', body.path([(1.02, .93, .215), (.76, .95, .036), (-1.28, .98, .036), (-1.42, .98, .058)], .12), .030, 'Black satin', K, 18, curved=False); pod('Skid foot', (-1.43, .98, .062), (.055, .038, .036), 'Rubber', K)
    for n, a, b in (('front', (.05, .47, .345), (.30, .945, .040)), ('rear', (-.70, .42, .455), (-1.06, .972, .040))): body.beam(f'Skid leg {n}', [a, b], ((.115, .060), (.075, .042)), 'Black satin', K); q = V(b); plate(f'Skid clamp {n}', round_poly([(q.x - .075, q.y - .040), (q.x - .075, q.y + .040), (q.x + .075, q.y + .040), (q.x + .075, q.y - .040)], .015), 'z', .030, .078, 'Dark metal', K); rod(f'Skid pin {n}', (q.x, q.y - .046, .062), (q.x, q.y + .046, .062), .012, 'Steel', K)
    plate('Skid keel', [(-.80, .30), (-.80, .46), (.16, .50), (.16, .33)], 'z', .275, .330, 'Black satin', K) if 0 else None

def mast():
    rod('Mast', (-1.62, 0, 1.84), (-1.63, 0, 2.125), .024, 'Black satin', D, 16, mir=False); turn('Mast disc', [(0, .020), (.030, .018), (.105, .006), (.115, 0), (.105, -.008), (0, -.012)], 'Black satin', D, (-1.63, 0, 2.125)); turn('Mast cap', [(0, .022), (.022, .020), (.024, 0), (0, 0)], 'Steel', D, (-1.63, 0, 2.140))

def cockpit():
    import os; src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'seat.py')).read(); had = set(bpy.data.objects); exec(compile(src, 'seat.py', 'exec'), {**globals()}); T = V((-1.40, 0, .905))
    for o in [o for o in bpy.data.objects if o not in had]:
        if o.type == 'MESH' and not o.parent: o.data.transform(Matrix.Translation(T))
        elif not o.parent: o.location += T
    tub = [[(.18, 0, .90), (.18, .24, .91), (.18, .33, 1.10), (.18, .29, 1.32)], [(-.40, 0, .88), (-.40, .32, .89), (-.40, .42, 1.12), (-.40, .385, 1.40)], [(-1.48, 0, .92), (-1.48, .34, .94), (-1.48, .45, 1.20), (-1.48, .405, 1.50)]]
    surface('Cockpit tub', [[warp(p) for p in r] for r in tub], 'Black satin', 'Interior', cols={1: .7}, thick=.010, inward=(-.6, 0, 3)); b = [(0, .90), (.34, .93), (.45, 1.20), (.40, 1.53), (.33, 1.68), (.19, 1.83), (0, 1.885)]; solid('Cockpit bulkhead', [warp((-1.50, *p)) for p in b], [warp((-1.512, *p)) for p in b], 'Black satin', 'Interior')
