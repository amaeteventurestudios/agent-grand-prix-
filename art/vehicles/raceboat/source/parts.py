# Everything bolted to the shell: lamps, intakes, shut lines and fasteners, the drive leg, the electric drive
# inside, the cockpit, and the steel cradle the boat stands on in the workshop.
from kit import *
import hull
V = Vector; M = 'Mechanical'

def outside(B):
    dg = bpy.context.evaluated_depsgraph_get(); D = 'Details'
    # lamp slots: a dark box behind the opening, and eight bright segments in a line
    S = {r[0]: r for r in hull.PON}; ins = lambda p, d, z=0: (p[0] - d, p[1] + z)
    surface('Lamp slot', [[(x, *ins(S[x][4], .004, .002)), (x, *ins(S[x][4], d, .0)), (x, *ins(S[x][5], d, 0)), (x, *ins(S[x][5], .004, -.002))] for x, d in zip([q[0] for q in hull.PON], (.012, .055, .075, .03))], 'Black', D, cols={1: 1, 2: 1}, sub=2, thick=.003, bevel=0, inward=(0, 3, .7))
    def at(x):
        a, b = [(p, q) for p, q in zip(hull.PON, hull.PON[1:]) if q[0] <= x <= p[0]][0]; t = (a[0] - x) / (a[0] - b[0]); f = lambda j: V((x, *(a[j][i] + (b[j][i] - a[j][i]) * t for i in (0, 1)))); return f(4), f(5)
    for k in range(8):
        x0 = 3.10 - k * .108; q = []
        for x in (x0, x0 - .096): u, l = at(x); m = (u + l) / 2; h = .0135 + .004 * k / 8; q += [m + V((0, -.020, h)), m + V((0, -.020, -h))]
        solid(f'Lamp {k}', [q[0], q[1], q[3], q[2]], [p + V((-.004, -.014, 0)) for p in (q[0], q[1], q[3], q[2])], 'Lamp', D, bevel=.002)
    tp, tb, ts, th = tree(B['pontoon']), tree(B['bow']), tree(B['spine']), tree(B['hull'], B['cuff'])
    Y = lambda P: [(p[0], p[1] * 1.2, *p[2:]) for p in P]
    # openings: the long side intakes by the canopy, the shoulder ports, the stern grilles, the carbon flank inlay
    well('Side intake', tp, Y([(.62, .575), (.40, .665), (-.62, .700), (-.90, .640), (-.55, .575)]), r=.02); surface('Side intake vane', [[(.42, .72, .945), (.42, .77, .962)], [(-.10, .72, 1.004), (-.10, .79, 1.022)], [(-.72, .72, 1.045), (-.72, .78, 1.062)]], 'Carbon', D, sub=1, thick=.006, inward=(0, .6, 0))
    well('Bow intake', tp, Y([(1.75, .52), (1.68, .72), (1.0, .80), (.85, .59)]), r=.03); plate('Bow intake lip', Y([(1.70, .53), (1.63, .71), (1.66, .71), (1.73, .53)]), 'z', .905, .918, 'Black satin', D, bevel=.002)
    well('Shoulder port', tp, Y([(-1.50, .60), (-1.62, .74), (-1.95, .70), (-1.86, .58)]), r=.03); well('Stern grille outer', tp, Y([(-3.36, .50), (-3.32, .70), (-3.68, .65), (-3.71, .46)]), r=.012); well('Stern grille inner', ts, [(-3.12, .08), (-3.12, .36), (-3.62, .33), (-3.62, .09)], r=.012); well('Spine intake', ts, [(-1.30, .33), (-1.42, .41), (-2.30, .37), (-2.05, .30)], r=.02)
    for k in range(4): plate(f'Stern slat {k}', [(-3.27 - .1 * k, .09), (-3.27 - .1 * k, .33), (-3.29 - .1 * k, .33), (-3.29 - .1 * k, .09)], 'z', 1.108 - .012 * k, 1.150 - .015 * k, 'Carbon', D, bevel=.001)
    well('Flank inlay', tp, [(-1.25, .975), (-1.45, .895), (-2.85, .925), (-3.10, .985), (-2.1, 1.02)], 'Carbon', 'y', r=.03)
    # shut lines and fasteners
    seams('Deck shut lines', tb, [[(2.35, 0, 0), (2.2, .26, 0), (1.6, .37, 0)], [(1.62, 0, 0), (1.62, .20, 0), (1.30, .30, 0)], [(3.1, 0, 0), (3.02, .15, 0)]]); seams('Pontoon shut lines', tp, [Y(q) for q in [[(1.62, .52, 0), (1.70, .90, 0)], [(.05, .72, 0), (-.02, 1.02, 0)], [(-1.15, .62, 0), (-1.25, .96, 0)], [(-2.35, .52, 0), (-2.42, .84, 0)], [(-1.25, .72, 0), (-2.35, .66, 0)]]])
    seams('Pontoon side lines', tp, [[(1.72, 0, .90), (1.62, 0, .66)], [(.05, 0, .98), (.12, 0, .74)], [(-1.2, 0, .99), (-1.1, 0, .80)]], up='y'); seams('Spine shut lines', ts, [[(-1.62, 0, 0), (-1.72, .42, 0)], [(-2.7, 0, 0), (-2.8, .36, 0)], [(-1.68, .27, 0), (-2.76, .21, 0)]])
    seams('Hull plate lines', th, [[(1.75, .02, 0), (1.75, .74, 0)], [(-1.75, .02, 0), (-1.75, .86, 0)], [(-1.75, .24, 0), (-3.1, .24, 0)]], up='-z')
    bolts('Bow fasteners', tb, [(x, y, 0) for x, y in ((3.35, .05), (2.9, .10), (2.6, .15), (2.42, .04), (2.28, .20), (2.0, .27), (1.75, .10), (1.72, .34), (1.45, .37), (1.15, .42), (.8, .46), (.4, .49), (0, .515), (-.4, .52), (-.8, .50))], r=.0075, m='Steel')
    bolts('Pontoon fasteners', tp, Y([(x, y, 0) for x, y in Y(((2.6, .56), (2.2, .70), (1.8, .82), (1.55, .60), (1.4, .90), (.8, .66), (.9, .95), (.4, .97), (-.1, .98), (-.5, .97), (-1.05, .68), (-1.05, .92), (-1.4, .82), (-2.2, .60), (-2.25, .80), (-2.6, .58), (-2.6, .75), (-3.2, .52), (-3.2, .70), (-3.74, .45), (-3.74, .64)))]), r=.0075, m='Steel')
    bolts('Side fasteners', tp, [(x, 0, z) for x, z in ((1.2, .70), (.8, .735), (.3, .77), (-.3, .80), (-1.0, .85), (-1.5, .875), (-2.3, .90), (-3.2, .925))], 'y', .0075, 'Steel'); bolts('Spine fasteners', ts, [(x, y, 0) for x, y in ((-1.7, .10), (-1.75, .30), (-2.3, .10), (-2.75, .06), (-2.78, .26), (-3.70, .16))], r=.0075, m='Steel')
    bolts('Hull fasteners', th, [(x, y, 0) for x, y in ((1.52, 1.12), (.04, 1.12), (1.35, 1.18), (.2, 1.18), (-1.85, .10), (-1.85, .40), (-2.9, .10), (-2.9, .38))], '-z', .008, 'Steel')

def drive():
    # the leg, its pod, the wing that carries the stern, and the propeller behind
    hull.loft('Drive leg', [((-3.02, 0, .74), .56, .20), ((-3.04, 0, .58), .44, .165), ((-3.10, 0, .46), .30, .115), ((-3.13, 0, .37), .26, .085)], 'Black satin', 'Drive', mir=False)
    plate('Leg mount', round_poly([(-2.60, -.15), (-2.60, .15), (-3.38, .17), (-3.38, -.17)], .03), 'z', .505, .575, 'Black satin', 'Drive', mir=False)
    for k, z in enumerate((.435, .460, .485)): plate(f'Leg collar {k}', round_poly([(-2.98 + .01 * k, -.055), (-2.98 + .01 * k, .055), (-3.27, .050), (-3.27, -.050)], .02), 'z', z - .006, z + .006, 'Dark metal', 'Drive', mir=False)
    pf = [(.0, .40), (.030, .385), (.055, .33), (.068, .24), (.072, .05), (.070, -.18), (.060, -.30), (.050, -.36), (0, -.36)]; o = lathe('Drive pod', pf, 'Black satin', 'Drive', 36, 'x'); o.location = (-3.14, 0, .345)
    o = lathe('Pod ring', [(.0735, .02), (.077, .015), (.077, -.045), (.0735, -.05)], 'Steel', 'Drive', 36, 'x'); o.location = (-3.24, 0, .345)
    hull.loft('Stern wing', [((-3.05, .03, .345), .27, .040), ((-3.06, .20, .343), .245, .032), ((-3.09, .38, .337), .18, .022), ((-3.12, .52, .326), .07, .008)], 'Carbon', 'Drive')
    hub = bpy.data.objects.new('Propeller', None); hub.empty_display_size = .1; coll('Drive').objects.link(hub); hub.location = (-3.54, 0, .345)
    hub.scale = (.72, .72, .72)
    solid('Leg fairing', [(-3.52, -.19, .90), (-3.52, .19, .90), (-3.30, .10, .56), (-3.30, -.10, .56)], [(-3.80, -.12, .88), (-3.80, .12, .88), (-3.42, .075, .54), (-3.42, -.075, .54)], 'Dark metal', 'Hull', bevel=.012, mir=False)
    h = lathe('Propeller hub', [(0, .04), (.046, .04), (.045, -.02), (.028, -.075), (0, -.095)], 'Dark metal', 'Drive', 28, 'x'); h.parent = hub; bm = bmesh.new()
    for k in range(5):
        a = 2 * math.pi * k / 5; L = None
        for r, c, tw, sk in ((.038, .055, 1.0, 0), (.075, .085, .80, .06), (.115, .095, .60, .16), (.145, .070, .50, .30), (.160, .020, .45, .42)):
            row = []
            for s, t in ((-.5, 0), (0, .006), (.5, 0), (0, -.006)):
                u = c * s; ang = a + sk + u * math.cos(tw) / r; row.append(bm.verts.new((u * math.sin(tw) + t * .6, r * math.cos(ang), r * math.sin(ang))))
            if L: [bm.faces.new((L[i], L[(i + 1) % 4], row[(i + 1) % 4], row[i])) for i in range(4)]
            else: bm.faces.new(row)
            L = row
        bm.faces.new(L[::-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); obj('Propeller blades', bm, 'Steel', 'Drive', True, 40).parent = hub
    # under the spine cover: battery, inverter, motor, shaft down the leg, and the cooling loop
    plate('Battery pack', round_poly([(-.20, .55), (.20, .55), (.33, .68), (.33, .78), (-.33, .78), (-.33, .68)], .03), 'x', -2.20, -1.12, 'Dark metal', M, mir=False)
    for k in range(6): plate(f'Battery module {k}', round_poly([(-.27, .78), (.27, .78), (.27, .855), (-.27, .855)], .012), 'x', -1.32 - .15 * k, -1.18 - .15 * k, 'Black satin', M, mir=False); plate(f'Battery bus {k}', [(-1.31 - .15 * k, .16), (-1.31 - .15 * k, .20), (-1.19 - .15 * k, .20), (-1.19 - .15 * k, .16)], 'z', .856, .864, 'Red anodised', M)
    plate('Inverter', round_poly([(-2.62, -.17), (-2.62, .17), (-2.30, .17), (-2.30, -.17)], .02), 'z', .74, .90, 'Steel', M, mir=False); [plate(f'Inverter fin {k}', [(-2.60, -.15 + k * .03), (-2.60, -.145 + k * .03), (-2.32, -.145 + k * .03), (-2.32, -.15 + k * .03)], 'z', .90, .93, 'Steel', M, mir=False, bevel=0) for k in range(11)]
    o = lathe('Drive motor', [(0, .16), (.13, .16), (.145, .14), (.145, -.12), (.13, -.15), (.06, -.15), (.06, -.20), (0, -.20)], 'Dark metal', M, 44, 'x'); o.location = (-2.88, 0, .72)
    for k in range(5): o = lathe(f'Motor rib {k}', [(.146, .006), (.155, .006), (.155, -.006), (.146, -.006)], 'Steel', M, 44, 'x'); o.location = (-2.79 - k * .042, 0, .72)
    rod('Drive shaft', (-3.10, 0, .72), (-3.12, 0, .36), .022, 'Steel', M, mir=False); tube('Coolant hose', [(-2.35, .20, .80), (-2.55, .30, .84), (-2.85, .27, .86), (-2.95, .14, .80)], .020, 'Hose', M, rib=.003); tube('Power cable', [(-2.20, .10, .70), (-2.35, .08, .66), (-2.60, .09, .66), (-2.74, .07, .70)], .014, 'Red anodised', M)
    # frames and tanks forward, so the bow is not an empty shell
    for x, w, z0, z1 in ((1.75, .52, .33, .74), (.95, .62, .24, .80), (-1.05, .60, .33, .93), (-2.25, .50, .52, .98)): plate(f'Frame {x}', [(-.22, z0), (.22, z0), (w, (z0 + z1) / 2), (w * .9, z1), (-w * .9, z1), (-w, (z0 + z1) / 2)], 'x', x - .012, x + .012, 'Carbon', M, mir=False)
    plate('Foil box', round_poly([(.15, .02), (.15, .95), (1.45, .95), (1.45, .02)], .03), 'z', .72, .80, 'Carbon', M); rod('Foil ram', (1.3, .52, .70), (1.82, .30, .52), .024, 'Steel', M); rod('Foil ram body', (1.58, .40, .602), (1.82, .30, .52), .036, 'Dark metal', M)

def cockpit():
    # the same reclined seat, belts, dash, yoke and pedals as the car, set lower in the boat's tub
    import os; src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'seat.py')).read(); had = set(bpy.data.objects); exec(compile(src, 'seat.py', 'exec'), {**globals()})
    for o in [o for o in bpy.data.objects if o not in had]:
        if o.type == 'MESH' and not o.parent: o.data.transform(Matrix.Translation((-.80, 0, .385)))
        elif not o.parent: o.location += V((-.80, 0, .385))
    tub = [[(1.10, 0, .55), (1.10, .20, .56), (1.10, .27, .78), (1.10, .235, .975)], [(.55, 0, .48), (.55, .30, .50), (.55, .40, .75), (.55, .372, .998)], [(-.15, 0, .46), (-.15, .34, .48), (-.15, .45, .78), (-.15, .430, 1.035)], [(-.98, 0, .48), (-.98, .33, .50), (-.98, .44, .82), (-.98, .420, 1.09)]]
    surface('Cockpit tub', tub, 'Black satin', 'Interior', cols={1: .7}, thick=.010, inward=(0, 0, 3)); solid('Cockpit bulkhead', [(-.98, 0, .47), (-.98, .36, .50), (-.98, .44, .82), (-.98, .41, 1.15), (-.98, .30, 1.36), (-.98, 0, 1.46)], [(-1.0, 0, .47), (-1.0, .36, .50), (-1.0, .44, .82), (-1.0, .41, 1.15), (-1.0, .30, 1.36), (-1.0, 0, 1.46)], 'Black satin', 'Interior')

def cradle():
    S = 'Stand'
    plate('Cradle beam', [(-1.12, -.27), (1.12, -.27), (1.12, -.15), (-1.12, -.15)], 'x', -.10, .06, 'Steel', S, mir=False); plate('Cradle beam top', [(-1.12, -.145), (1.12, -.145), (1.12, -.085), (-1.12, -.085)], 'x', .08, .22, 'Steel', S, mir=False)
    solid('Cradle foot', [(.22, .98, -.325), (.22, 1.30, -.325), (-.10, 1.30, -.325), (-.10, .98, -.325)], [(.14, 1.06, -.10), (.14, 1.22, -.10), (-.02, 1.22, -.10), (-.02, 1.06, -.10)], 'Steel', S, bevel=.006); plate('Cradle pad', round_poly([(.27, .95), (.27, 1.33), (-.15, 1.33), (-.15, .95)], .03), 'z', -.36, -.322, 'Rubber', S); rod('Foil rest', (.06, 1.10, -.10), (.06, 1.10, .012), .055, 'Black satin', S, 24)
    plate('Cradle post', [(.34, -.15), (.42, -.15), (.42, .16), (.34, .16)], 'x', -.10, .04, 'Steel', S); solid('Cradle brace', [(.03, .42, -.14), (.03, .66, -.14), (.03, .60, -.14), (.03, .42, .10)], [(-.09, .42, -.14), (-.09, .66, -.14), (-.09, .60, -.14), (-.09, .42, .10)], 'Steel', S); plate('Cradle shoe', round_poly([(-.12, .32), (-.12, .47), (.06, .47), (.06, .32)], .02), 'z', .16, .330, 'Black satin', S)
    for o in coll(S).objects: o.data.transform(Matrix.Translation((.65, 0, 0)))
