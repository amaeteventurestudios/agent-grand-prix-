from kit import *
from body import FW, RW, arc
V = Vector
def wheel(name, c, r, w, rim):
    """A tyre with tread grooves, a ten-spoke forged rim, a drilled disc and a red caliper. Hub empty at the centre."""
    G = 'Wheels'; h = w / 2; obs = []
    tread = [(-h + .045, 0), (-h * .42, 0), (-h * .42 + .001, .006), (-h * .42 + .009, .006), (-h * .42 + .010, 0), (-.005, 0), (-.004, .006), (.004, .006), (.005, 0), (h * .42 - .010, 0), (h * .42 - .009, .006), (h * .42 - .001, .006), (h * .42, 0), (h - .045, 0)]
    prof = [(rim - .012, -h + .020), (rim + .010, -h + .006), (rim + .03, -h), (r - .045, -h + .004), (r - .012, -h + .020)] + [(r - d, y) for y, d in tread] + [(r - .012, h - .020), (r - .045, h - .004), (rim + .03, h), (rim + .010, h - .006), (rim - .012, h - .020)]
    obs.append(lathe('tyre', prof, 'Rubber', seg=96))
    # shoulder sipes
    bm = bmesh.new()
    for k in range(48):
        a = 2 * math.pi * k / 48
        for s in (1, -1):
            q = []
            for (y, dr, da) in ((h - .012, -.014, 0), (h - .040, .0006, .01), (h * .46, .0006, .05), (h * .46, .0006, .058), (h - .040, .0006, .018), (h - .012, -.014, .008)): q.append(bm.verts.new(((r + dr) * math.cos(a + da * s), y * s, (r + dr) * math.sin(a + da * s))))
            bm.faces.new(q)
    obs.append(obj('sipes', bm, 'Black', G))
    obs.append(lathe('barrel', [(rim - .002, h - .010), (rim + .004, h - .002), (rim - .012, h), (rim - .020, h - .012), (rim - .026, h - .05), (rim - .034, .02), (rim - .030, -h + .03), (rim + .002, -h + .012)], 'Wheel black', seg=96))
    # spokes: pairs that meet at the hub, dished, with a chamfered face
    bm = bmesh.new(); n = 10
    for k in range(n):
        a = 2 * math.pi * k / n + .1; rad, tan = V((math.cos(a), 0, math.sin(a))), V((-math.sin(a), 0, math.cos(a))); R = []
        for q, y, wd, dp in ((.030, h - .062, .017, .030), (.075, h - .058, .010, .030), (.15, h - .040, .0075, .028), (rim - .045, h - .018, .0085, .026), (rim - .012, h - .008, .017, .022)):
            c0 = rad * q; R.append([bm.verts.new(c0 + tan * t + V((0, yy, 0))) for t, yy in ((-wd, y - dp), (-wd, y - .006), (-wd * .55, y), (wd * .55, y), (wd, y - .006), (wd, y - dp))])
        for p, q in zip(R, R[1:]):
            for i in range(6): bm.faces.new((p[i], p[(i + 1) % 6], q[(i + 1) % 6], q[i]))
        bm.faces.new(R[0]); bm.faces.new(R[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); obs.append(obj('spokes', bm, 'Wheel black', G, True, 28))
    obs.append(lathe('hub', [(0, h - .034), (.026, h - .034), (.030, h - .038), (.030, h - .046), (.062, h - .050), (.066, h - .06), (.066, h - .10), (0, h - .10)], 'Wheel black', seg=40))
    nut = lathe('nut', [(0, h - .026), (.018, h - .026), (.021, h - .030), (.021, h - .05)], 'Dark metal', seg=6, sharp=20); obs.append(nut)
    hub = bpy.data.objects.new(name, None); hub.empty_display_size = .12; coll(G).objects.link(hub); hub.location = c
    disc = lathe('disc', [(.075, -.012), (rim - .062, -.012), (rim - .060, -.010), (rim - .060, .010), (rim - .062, .012), (.075, .012), (.075, -.012)], 'Disc', seg=80)
    bm = bmesh.new()
    for ring in range(4):
        for k in range(36):
            a = 2 * math.pi * (k + ring * .3) / 36; q = .115 + ring * (rim - .195) / 3
            bm.faces.new([bm.verts.new((q * math.cos(a) + .0032 * math.cos(b), .0126, q * math.sin(a) + .0032 * math.sin(b))) for b in [i * math.pi / 3 for i in range(6)]])
    holes = obj('disc holes', bm, 'Black', G); bell = lathe('bell', [(.03, .03), (.07, .026), (.085, .014), (.085, -.01)], 'Dark metal', seg=40); obs += [disc, holes, bell]
    for o in obs: o.name = f'{name} {o.name}'; o.parent = hub
    # the caliper stays still while the wheel turns
    s0 = 150 if c.x > 0 else 30; bm = bmesh.new(); R = []
    for i in range(9):
        a = math.radians(s0 - 24 + 48 * i / 8); d = V((math.cos(a), 0, math.sin(a))); e = min(i, 8 - i); t = .036 if e > 0 else .028
        R.append([bm.verts.new(d * q + V((0, y, 0))) for q, y in ((rim - .125, t), (rim - .052, t), (rim - .040, t - .012), (rim - .040, -t + .012), (rim - .052, -t), (rim - .125, -t))])
    for p, q in zip(R, R[1:]):
        for i in range(6): bm.faces.new((p[i], p[(i + 1) % 6], q[(i + 1) % 6], q[i]))
    bm.faces.new(R[0]); bm.faces.new(R[-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    cal = obj(f'{name} caliper', bm, 'Red anodised', 'Mechanical', True, 35)
    up = bpy.data.objects.new(f'{name} upright', None); up.empty_display_size = .16; up.location = c; coll('Mechanical').objects.link(up); cal.parent = up; hub.parent = up; hub.location = (0, 0, 0)
    return up, hub

def wheels():
    out = {}
    for k, c, r, w, rim in (('Front', FW, .340, .285, .254), ('Rear', RW, .360, .345, .267)):
        for s, side in ((1, 'left'), (-1, 'right')):
            up, hub = wheel(f'{k} {side}', V((c.x, c.y * s, c.z)), r, w, rim)
            if s < 0: up.scale = (1, -1, 1)
            out[f'{k} {side}'] = (up, hub)
    return out

def front_end(B):
    G = 'Details'
    # splitter: floor, raised lip that dips each side of the middle, and leaning end plates
    floor = [(1.80, .98), (1.98, 1.045), (2.20, .985), (2.42, .82), (2.535, .56), (2.594, .40), (2.594, 0)]
    plate('Splitter floor', floor + [(1.80, 0)], 'z', .040, .056, 'Carbon', G)
    path = [(2.583, 0, .078), (2.583, .37, .078), (2.555, .50, .056), (2.44, .80, .066), (2.22, .985, .090), (2.02, 1.050, .110)]
    grid = [[(x - .012, y, .040), (x + .004, y, z - .012), (x - .008, y, z + .006), (x - .085, y * .965, z + .022), (x - .12, y * .955, z + .010)] for x, y, z in path]
    surface('Splitter lip', grid, 'Black satin', G, rows={1: .9, 2: .9, 3: .7, 4: .6}, cols={1: .9, 2: .9, 3: .8}, thick=.008)
    a = [(2.30, .955, .045), (2.10, 1.045, .045), (1.80, 1.052, .045), (1.80, 1.058, .165), (1.86, 1.060, .185), (2.13, 1.050, .165), (2.27, .985, .115)]
    solid('Splitter end plate', a, [(x, y + .010, z) for x, y, z in a], 'Black satin', G)
    a = [(1.99, 1.005, .42), (1.945, 1.02, .455), (1.875, 1.035, .455), (1.895, 1.04, .33), (1.955, 1.035, .235), (2.045, 1.01, .215), (2.02, 1.01, .30)]
    solid('Front canard', a, [(x, y + .014, z) for x, y, z in a], 'Black satin', G)
    # the dark space behind the mouth
    surface('Mouth liner', [[(2.0, 0, .395), (1.98, .45, .43), (1.86, .90, .47)], [(1.93, 0, .24), (1.92, .45, .24), (1.80, .92, .28)], [(1.95, 0, .06), (1.95, .45, .06), (1.82, .92, .06)]], 'Black', G, thick=.004, bevel=0, sub=1)
    # radiator with real fins, in a frame
    R = lambda y0, y1, z0, z1, x0, x1, n, m, mir=False: plate(n, [(y0, z0), (y1, z0), (y1, z1), (y0, z1)], 'x', x0, x1, m, 'Mechanical', mir=mir, bevel=.003)
    R(-.258, .258, .140, .372, 2.20, 2.255, 'Radiator core', 'Black'); R(-.262, .262, .358, .384, 2.20, 2.300, 'Radiator top tank', 'Black satin'); R(-.262, .262, .128, .148, 2.20, 2.290, 'Radiator bottom tank', 'Black satin'); R(.212, .262, .140, .372, 2.20, 2.290, 'Radiator side tank', 'Black satin', True)
    bm = bmesh.new()
    for k in range(22):
        z = .155 + k * .0094
        q = [bm.verts.new(p) for p in ((2.262, -.212, z), (2.284, -.212, z + .002), (2.284, .212, z + .002), (2.262, .212, z))]; bm.faces.new(q)
        q = [bm.verts.new(p) for p in ((2.284, -.212, z + .002), (2.284, -.212, z - .0012), (2.284, .212, z - .0012), (2.284, .212, z + .002))]; bm.faces.new(q)
    obj('Radiator fins', bm, 'Dark metal', 'Mechanical', False)
    # the lamp row: six lenses in a slim pod
    pod = lambda y: 2.165 - max(0, y - .35) ** 2 * .80
    L = [(pod(y), y, .428 + (y - .56) * .085) for y in (.590, .636, .682, .728, .774, .820)]
    tube('Lamp pod', [V((x - .030, y, z)) for x, y, z in [(pod(.55), .55, .427)] + L + [(pod(.86), .86, .456)]], .026, 'Black satin', G, 16)
    for i, p in enumerate(L):
        p = V(p); d = V((1, .20, 0)).normalized(); rod(f'Lamp bezel {i + 1}', p - d * .03, p + d * .002, .0175, 'Dark metal', G, 24); rod(f'Lamp {i + 1}', p, p + d * .005, .0128, 'Lamp', 'Lights', 24)
    # twin low lamps: stepped barrels with a dark lens
    for i, (y, x) in enumerate(((.655, 2.255), (.790, 2.185))):
        z = .125
        for q, x0, x1, m in ((.058, -.10, -.004, 'Black satin'), (.060, -.012, .000, 'Dark metal'), (.047, -.02, .004, 'Black'), (.040, 0, .008, 'Disc'), (.034, 0, .010, 'Black'), (.014, 0, .013, 'Glass')): rod(f'Low lamp {i + 1} ring {q}', (x + x0, y, z), (x + x1, y, z), q, m, G, 36)
    # charge pipe: steel with red clamps, out of the radiator and away behind the lamp
    path = [(2.20, .262, .275), (2.235, .33, .285), (2.23, .42, .288), (2.205, .52, .300), (2.15, .62, .322), (2.06, .70, .350), (1.93, .75, .375)]
    tube('Charge pipe', path, lambda t: .031 + .010 * math.sin(math.pi * min(1, t * 1.4)), 'Steel'); s = spline(path, .012)
    for k, m, r in ((8, 'Dark metal', .038), (16, 'Dark metal', .042), (24, 'Red anodised', .0455), (26, 'Black satin', .0455), (28, 'Red anodised', .0455), (30, 'Black satin', .046), (32, 'Red anodised', .0455), (39, 'Dark metal', .045)):
        if k + 1 < len(s): d = (s[k + 1] - s[k]).normalized(); rod(f'Charge pipe clamp {k}', s[k], s[k] + d * .010, r, m, 'Mechanical', 28)
    # the red adjustable stays that hold the splitter
    a, b = V((2.36, .318, .366)), V((2.50, .318, .080)); d = b - a
    rod('Splitter stay rod', a, b, .0048, 'Steel', G); rod('Splitter stay upper', a + d * .20, a + d * .42, .0095, 'Red anodised', G); rod('Splitter stay lower', a + d * .48, a + d * .78, .0105, 'Red anodised', G); rod('Splitter stay collar', a + d * .43, a + d * .47, .011, 'Dark metal', G)
    rod('Splitter stay foot', b, b + V((0, 0, -.012)), .018, 'Dark metal', G); rod('Tow eye', (2.52, 0, .06), (2.52, 0, .105), .012, 'Dark metal', G, mir=False)

def flank_pipes():
    M = 'Mechanical'
    surface('Pipe bay back', [[(.93, .60, .56), (.3, .56, .56), (-.8, .56, .80)], [(.93, .60, .10), (.3, .56, .10), (-.8, .56, .10)]], 'Black', M, sub=0, thick=.003, bevel=0)
    plate('Pipe bay floor', [(.80, .55), (.80, .785), (-.75, .785), (-.75, .55)], 'z', .06, .075, 'Black', M)
    y = .835
    pipes = [('upper', [(.98, .80, .372), (.70, .80, .372), (.42, .80, .372), (.34, .80, .366), (.26, .80, .345), (.10, .80, .338), (-.02, .80, .338)], .0205), ('middle', [(1.0, y, .305), (.5, y, .305), (.0, y, .305)], .0300), ('lower', [(1.0, y, .240), (.5, y, .240), (.0, y, .240)], .0265)]
    for n, p, r in pipes: tube(f'Side pipe {n}', p, r, 'Steel', n=28)
    for x in (.62, .30, .26):
        for z, r in ((.305, .0345), (.240, .031)): rod(f'Side pipe clamp {x} {z}', (x, y, z), (x - .014, y, z), r, 'Dark metal', M, 28)
    for x in (-.02, -.055, -.10, -.135):
        plate(f'Pipe bundle clamp {x}', round_poly([(.785, .20), (.885, .20), (.885, .372), (.785, .372)], .03), 'x', x - .014, x, 'Dark metal' if x in (-.055, -.10) else 'Steel', M, bevel=.002)
    # the big elbow that comes down out of the engine
    elbow = [(-.30, .62, .690), (-.40, .72, .700), (-.52, .79, .655), (-.565, .825, .560), (-.52, .84, .440), (-.42, .845, .352), (-.28, .845, .318), (-.12, .84, .314)]
    tube('Intake elbow', elbow, lambda t: .070 - .024 * max(0, t - .45) / .55, 'Hose', n=32); s = spline(elbow, .012)
    for k in (12, 22, 32, 44, 46, 58, 70):
        if k + 1 < len(s): d = (s[k + 1] - s[k]).normalized(); q = .070 - .024 * max(0, k / len(s) - .45) / .55; rod(f'Elbow band {k}', s[k], s[k] + d * (.012 if k in (44, 46) else .004), q + .003, 'Steel' if k in (44, 46) else 'Black satin', M, 32)
    spiral = [(-.60, .80, .770), (-.70, .87, .735), (-.70, .90, .660), (-.625, .912, .550), (-.53, .912, .430), (-.42, .905, .320), (-.30, .885, .262), (-.12, .85, .245)]
    tube('Segmented hose', spiral, .0255, 'Hose', n=24, step=.010); s = spline(spiral, .010)
    for k in range(3, len(s) - 2, 7): d = (s[k + 1] - s[k]).normalized(); rod(f'Hose ring {k}', s[k] - d * .004, s[k] + d * .004, .0315, 'Steel' if k % 2 else 'Disc', M, 24)
    tube('Upper hose', [(-.30, .66, .76), (-.45, .74, .775), (-.60, .80, .752), (-.72, .84, .70)], .022, 'Hose', step=.008, rib=.004, every=3)
    plate('Oil cooler', round_poly([(-.10, .420), (.06, .420), (.06, .510), (-.12, .510)], .02), 'y', .62, .76, 'Dark metal', M); plate('Pump cover', round_poly([(-.14, .44), (-.02, .44), (-.02, .49), (-.14, .49)], .01), 'y', .76, .775, 'Steel', M)
    tube('Throat hose', [(1.30, .52, .60), (1.15, .56, .62), (1.0, .58, .58)], .046, 'Dark metal', step=.008, rib=.005, every=3)

def mirrors():
    G = 'Details'; tube('Mirror stalk', [(.86, .50, .775), (.83, .555, .795), (.80, .60, .842)], .0085, 'Black satin', G, 12, oval=2.2)
    pod('Mirror shell', (.795, .655, .884), (.062, .100, .030), 'Black satin', G, 2.9, lambda u: (1 - .22 * u, -.020 * u, .006 * u))
    pod('Mirror glass', (.742, .655, .884), (.012, .086, .022), 'Disc', G, 3.2, lambda u: (1 - .15 * u, -.020 * u, .006 * u))

def tail():
    G = 'Details'
    # wing: main plane and flap, dropped a little in the middle, on two swan necks, between leaning blades
    def foil(n, x, z, c, t, pitch, half, m):
        prof = [(0, 0), (.012, .30), (.06, .58), (.18, .92), (.35, 1), (.6, .74), (.85, .30), (1, .04), (1, -.02), (.7, -.10), (.3, -.22), (.05, -.20)]; a = math.radians(pitch)
        grid = [[(x - (u * c * math.cos(a) - v * t * math.sin(a)), y, z + dz + u * c * math.sin(a) + v * t * math.cos(a)) for u, v in prof + prof[:1]] for y, dz in ((0, -.010), (.292, -.010), (.300, 0), (half, 0))]
        return surface(n, grid, m, G, sub=2, thick=0, rows={1: .8, 2: .8, 3: 1}, cols={0: .3, 7: 1, 8: 1}, inward=(0, 0, z))
    foil('Rear wing', -1.93, .960, .265, .028, 5, .895, 'Carbon'); foil('Rear wing flap', -2.150, 1.005, .108, .014, 16, .892, 'Carbon')
    b0 = [(-1.632, .822, .872), (-1.835, .846, .800), (-2.005, .902, .935), (-2.10, .914, .985), (-2.242, .982, 1.308), (-2.060, .955, 1.308), (-1.825, .882, 1.005)]
    solid('Wing blade', b0, [(x, y + .012, z) for x, y, z in b0], 'Black satin', G)
    neck = [(-1.52, .800), (-1.68, .735), (-1.86, .915), (-1.98, .985), (-2.05, .990), (-2.05, 1.005), (-1.93, 1.012), (-1.80, .955)]
    plate('Wing neck', neck, 'y', .285, .301, 'Black satin', G)
    # tail face: recess, light bars, mesh panels, frame, exhausts
    surface('Tail recess', [[(-1.90, 0, .610), (-1.90, .45, .605), (-1.88, .84, .600)], [(-1.84, 0, .42), (-1.84, .45, .42), (-1.85, .83, .42)], [(-1.86, 0, .20), (-1.86, .45, .20), (-1.86, .82, .22)]], 'Black', G, sub=1, thick=.004, bevel=0)
    grid = [[(-1.955, .40, .585), (-1.955, .84, .588), (-1.930, .955, .560)], [(-1.970, .43, .562), (-1.968, .84, .562), (-1.93, .965, .530)], [(-1.945, .46, .530), (-1.945, .82, .528), (-1.92, .93, .512)]]
    surface('Tail lamp housing', grid, 'Black satin', G, cols={1: .8}, rows={1: .7})
    tube('Tail lamp', [(-1.974, .445, .574), (-1.975, .64, .576), (-1.970, .835, .575)], .0062, 'Tail lamp', 'Lights', 10)
    def hexes(name, inside, x, y0, y1, z0, z1, s, mir=True):
        bm = bmesh.new(); h = s * math.sqrt(3)
        for i in range(int((y1 - y0) / (1.5 * s)) + 2):
            for j in range(int((z1 - z0) / h) + 2):
                cy, cz = y0 + i * 1.5 * s, z0 + (j + (i % 2) * .5) * h
                if not inside(cy, cz): continue
                o = [(cy + s * 1.02 * math.cos(k * math.pi / 3), cz + s * 1.02 * math.sin(k * math.pi / 3)) for k in range(6)]; q = [(cy + s * .80 * math.cos(k * math.pi / 3), cz + s * .80 * math.sin(k * math.pi / 3)) for k in range(6)]
                O = [bm.verts.new((x, *p)) for p in o]; I = [bm.verts.new((x, *p)) for p in q]; D = [bm.verts.new((x + .008, *p)) for p in q]
                for k in range(6): l = (k + 1) % 6; bm.faces.new((O[k], O[l], I[l], I[k])); bm.faces.new((I[k], I[l], D[l], D[k]))
        ob = obj(name, bm, 'Black satin', G, False); return mirror(ob) if mir else ob
    def frame(name, pts, x, w, mir=True):
        c = sum((V(p) for p in pts), V((0, 0))) / len(pts); inn = [tuple(c + (V(p) - c) * (1 - w / (V(p) - c).length)) for p in pts]; bm = bmesh.new(); n = len(pts)
        F = [[bm.verts.new((xx, *p)) for p in q] for q, xx in ((pts, x + .02), (pts, x - .004), (inn, x - .004), (inn, x + .02))]
        for a, b in zip(F, F[1:]):
            for i in range(n): bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
        ob = obj(name, bm, 'Black satin', G, True, 30); m = ob.modifiers.new('Edge', 'BEVEL'); m.width = .003; m.limit_method = 'ANGLE'; return mirror(ob) if mir else ob
    q = [(.795, .505), (.795, .285), (.675, .280), (.485, .505)]; frame('Side mesh frame', q, -1.952, .028)
    hexes('Side honeycomb', lambda y, z: .295 < z < .495 and y < .78 and (y - .50) * .225 + (z - .495) * .19 > .004, -1.935, .50, .79, .28, .50, .0115)
    q = [(-.232, .325), (.232, .325), (.232, .530), (-.232, .530)]; frame('Centre mesh frame', q, -1.962, .026, False); hexes('Centre honeycomb', lambda y, z: abs(y) < .215 and .338 < z < .515, -1.950, -.215, .216, .335, .52, .0062, False)
    for a, b in (((.232, .505), (.345, .445)), ((.345, .445), (.455, .445)), ((.345, .445), (.250, .345)), ((.455, .445), (.555, .505)), ((.232, .330), (.30, .285)), ((.30, .285), (.33, .235))): solid(f'Tail brace {a}', [(-1.945, a[0], a[1] - .011), (-1.945, b[0], b[1] - .011), (-1.945, b[0], b[1] + .011), (-1.945, a[0], a[1] + .011)], [(-1.965, a[0], a[1] - .009), (-1.965, b[0], b[1] - .009), (-1.965, b[0], b[1] + .009), (-1.965, a[0], a[1] + .009)], 'Black satin', G)
    st = lambda hw, hh, n=48: [(hw * math.copysign(abs(math.cos(t)) ** .55, math.cos(t)), hh * math.copysign(abs(math.sin(t)) ** .75, math.sin(t))) for t in [2 * math.pi * k / n for k in range(n)]]
    def loop(name, rings, m, grp):
        bm = bmesh.new(); R = [[bm.verts.new((x, .408 + y, .325 + z)) for y, z in st(a, b)] for x, a, b in rings]
        for p, q in zip(R, R[1:]):
            for i in range(48): bm.faces.new((p[i], p[(i + 1) % 48], q[(i + 1) % 48], q[i]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces); return mirror(obj(name, bm, m, grp, True, 40))
    loop('Exhaust shroud', [(-1.84, .090, .062), (-1.975, .094, .064), (-1.985, .090, .060), (-1.985, .080, .051), (-1.95, .078, .049)], 'Dark metal', G); loop('Exhaust tip', [(-1.80, .070, .041), (-1.995, .076, .046), (-2.000, .073, .043), (-1.995, .069, .040), (-1.82, .064, .036), (-1.82, .001, .001)], 'Steel', G)
    # diffuser: swept floor, clipped corners, six strakes, rain light
    grid = [[(-1.55, 0, .055), (-1.55, .60, .055), (-1.55, .70, .055)], [(-1.80, 0, .095), (-1.80, .63, .095), (-1.80, .76, .060)], [(-2.00, 0, .185), (-2.00, .655, .185), (-2.00, .800, .060)], [(-2.075, 0, .215), (-2.075, .670, .215), (-2.075, .825, .060)]]
    surface('Diffuser', grid, 'Carbon', G, cols={1: 1}, rows={3: 1}, thick=.010, inward=(0, 0, 1))
    solid('Diffuser upper', [(-1.90, 0, .245), (-1.90, .66, .245), (-1.90, .82, .10), (-1.90, 0, .10)], [(-2.070, 0, .232), (-2.070, .672, .232), (-2.070, .815, .085), (-2.070, 0, .085)], 'Carbon', G)
    for y in (.115, .290, .590): plate(f'Diffuser strake {y}', [(-1.62, .035), (-2.085, .035), (-2.105, .060), (-2.095, .218), (-2.0, .200), (-1.80, .105)], 'y', y - .004, y + .004, 'Carbon', G)
    a = [(-1.80, .035), (-2.075, .040), (-2.140, .235), (-2.120, .265), (-2.0, .290), (-1.86, .275)]; plate('Diffuser end box', a, 'y', .835, .850, 'Black satin', G)
    plate('Rain light frame', [(-.028, .110), (.028, .110), (.028, .185), (-.028, .185)], 'x', -2.098, -2.06, 'Black satin', G, mir=False); plate('Rain light', [(-.016, .125), (.016, .125), (.016, .165), (-.016, .165)], 'x', -2.103, -2.09, 'Dark metal', G, mir=False); plate('Rain light lens', [(-.005, .148), (.005, .148), (.005, .158), (-.005, .158)], 'x', -2.105, -2.10, 'Tail lamp', 'Lights', mir=False, bevel=0)

def body_details(B):
    G = 'Details'; F, T, D, H = tree(B['front'], B['jaw'], B['leg']), tree(B['tub']), tree(B['deck']), tree(B['haunch'], B['flank'], B['corner'])
    seams('Bonnet shut lines', F, [[(2.41, .262, 0), (2.34, .30, 0), (2.0, .355, 0), (1.62, .405, 0)], [(2.425, 0, 0), (2.42, .20, 0), (2.40, .262, 0)], [(1.66, 0, 0), (1.655, .24, 0), (1.62, .405, 0)], [(1.60, 0, 0), (1.595, .25, 0), (1.40, .30, 0)]])
    seams('Fender shut lines', F, [[(1.99, .73, 0), (1.90, .905, 0), (1.84, .975, 0)], [(2.12, .86, 0), (1.80, .93, 0), (1.55, .95, 0), (1.0, .93, 0)], [(1.80, .69, 0), (1.50, .69, 0)]])
    seams('Fender hatch', F, [[(1.44, .725, 0), (1.44, .895, 0)], [(1.70, .735, 0), (1.70, .885, 0)], [(1.44, .725, 0), (1.70, .735, 0)], [(1.44, .895, 0), (1.70, .885, 0)]], w=.007)
    seams('Fender louvre', F, [[(1.405, .725, 0), (1.405, .895, 0)]], w=.026)
    seams('Bonnet latches', F, [[(1.655, .150, 0), (1.655, .225, 0)]], w=.013); seams('Bonnet vent', F, [[(1.545, 0, 0), (1.545, .042, 0)]], w=.026)
    bolts('Front fasteners', F, [(2.38, .10, 0), (2.36, .24, 0), (2.15, .33, 0), (1.95, .365, 0), (1.70, .39, 0), (1.62, .12, 0), (1.63, .30, 0), (1.92, .24, 0), (1.80, .25, 0), (2.2, .62, 0), (2.10, .74, 0), (1.95, .71, 0), (1.80, .71, 0), (1.73, .745, 0), (1.73, .875, 0), (1.42, .710, 0), (1.42, .91, 0), (1.62, .67, 0), (1.10, .73, 0), (1.10, .87, 0), (.95, .73, 0), (.95, .87, 0)])
    seams('Deck shut lines', T, [[(.75, .39, 0), (.75, .62, 0)], [(.75, .42, 0), (.30, .44, 0), (-.10, .43, 0)], [(-.10, .41, 0), (-.10, .70, 0)]]); seams('Deck latches', T, [[(.30, .50, 0), (.17, .50, 0)], [(.95, .47, 0), (.85, .47, 0)]], w=.014)
    well('Shoulder intake', D, [(-.08, .955), (-.19, .990), (-.34, .994), (-.47, .965), (-.28, .955)], up='y', r=.004); seams('Door shut lines', T, [[(.182, 0, .67), (.182, 0, .39)], [(.86, 0, .575), (.70, 0, .585)]], up='y'); seams('Flank intake', T, [[(.79, 0, .560), (.63, 0, .572)]], up='y', w=.040); seams('Door vent', T, [[(.13, 0, .50), (.02, 0, .515)]], up='y', w=.055)
    bolts('Flank fasteners', T, [(.15, 0, .655), (.15, 0, .42), (.21, 0, .42), (-.02, 0, .47), (.60, 0, .42), (.80, 0, .44)], up='y')
    seams('Engine cover lines', D, [[(-.30, 0, 0), (-.30, .34, 0)], [(-.55, .10, 0), (-1.20, .05, 0)], [(-1.20, 0, 0), (-1.20, .05, 0)], [(-.85, .30, 0), (-1.32, .31, 0), (-1.60, .36, 0)], [(-1.76, 0, 0), (-1.76, .55, 0)]])
    # vents: dark wells with blades, seated on the panels
    well('Deck triangle intake', D, [(-.90, .392), (-1.17, .372), (-1.03, .505)], r=.004)
    well('Haunch slot', H, [(-1.13, .590), (-1.72, .590), (-1.72, .665), (-1.13, .605)])
    seams('Haunch shut lines', H, [[(-1.10, .62, 0), (-1.10, .97, 0)], [(-1.68, .68, 0), (-1.70, 1.0, 0)], [(-1.10, .97, 0), (-1.40, 1.0, 0), (-1.70, 1.0, 0)], [(-1.12, .675, 0), (-1.68, .675, 0)]])
    bolts('Haunch fasteners', H, [(-1.13, .70, 0), (-1.13, .93, 0), (-1.65, .70, 0), (-1.65, .94, 0), (-.90, .75, 0), (-.90, .90, 0), (-1.85, .60, 0), (-1.85, .95, 0)]); bolts('Flank bolts', H, [(-.72, 0, .60), (-.60, 0, .40), (-.48, 0, .20), (-.95, 0, .58), (-.95, 0, .35), (-.92, 0, .08), (-.45, 0, .07)], up='y'); bolts('Corner bolts', H, [(0, .86, .47), (0, .86, .29), (0, .945, .47), (0, .92, .28)], up='-x')
    seams('Flank lines', H, [[(-.60, 0, .455), (-1.0, 0, .47)], [(-.44, 0, .20), (-1.02, 0, .205)]], up='y'); seams('Flank gills', H, [[(-.80, 0, .565), (-.98, 0, .572)], [(-.79, 0, .530), (-.98, 0, .537)], [(-.78, 0, .495), (-.98, 0, .502)]], up='y', w=.013)
    seams('Side marker', F, [[(1.99, 0, .468), (1.86, 0, .452)]], up='y', w=.011, m='Marker', group='Lights')
    # louvres down the back of the engine cover
    well('Rear louvre well', D, [(-1.355, -.001), (-1.355, .162), (-1.70, .298), (-1.70, -.001)])
    for k in range(5):
        x = -1.385 - k * .066; w = .165 + k * .030; h0, h1 = hit(D, (x, 0, 0), 'z')[0], hit(D, (x - .05, 0, 0), 'z')[0]
        solid(f'Engine louvre {k + 1}', [h0 + V((0, 0, .004)), h0 + V((0, w, .002)), h1 + V((0, w + .016, .026)), h1 + V((0, 0, .030))], [h0 + V((0, 0, -.004)), h0 + V((0, w, -.006)), h1 + V((0, w + .016, .018)), h1 + V((0, 0, .022))], 'Black satin', G, bevel=.002)
    # the intake box behind the roof
    for i, (x0, x1, y, z, m) in enumerate(((-.03, -.30, .150, .022, 'Black satin'),)):
        a, b = hit(D, (x0 - .03, 0, 0), 'z')[0].z, hit(D, (x1, 0, 0), 'z')[0].z
        solid('Roof scoop', [(x0, 0, a - .02), (x0, y, a - .02), (x0, y * .9, a + z), (x0, 0, a + z + .004)], [(x1, 0, b - .02), (x1, y * .8, b - .02), (x1, y * .7, b + .002), (x1, 0, b + .004)], P0, G)
        plate('Scoop mouth', [(0, a - .004), (y * .92, a - .004), (y * .86, a + z - .005), (0, a + z - .002)], 'x', x0 - .002, x0 + .001, 'Black', G, bevel=0)
    for k in range(6): x = -.33 - .028 * k; z = hit(D, (x, 0, 0), 'z')[0].z; plate(f'Top grille {k}', [(x, z - .01), (x - .018, z - .01), (x - .018, z + .007), (x, z + .003)], 'y', -.145, .145, 'Black satin', G, mir=False, bevel=.0015)
    rod('Aerial', (-.42, 0, 1.06), (-.46, 0, 1.14), .003, 'Black satin', G, 8, mir=False)
    # flush fillers on the shoulder and the round intake beside the engine cover
    for x, y, r, m in ((-.33, .625, .040, 'Dark metal'), (-.62, .60, .036, 'Black')):
        h, n = hit(T, (x, y, 0), 'z'); rod(f'Shoulder port {x}', h - n * .01, h + n * .003, r, 'Black satin', G, 36); rod(f'Shoulder port face {x}', h + n * .002, h + n * .0045, r * .78, m, G, 36)
    # blank nose plate, where a badge would sit
    pts = []
    for p in round_poly([(2.225, -.055), (2.225, .055), (2.165, .062), (2.165, -.062)], .02): h = hit(F, (p[0], abs(p[1]), 0), 'z'); pts.append(V((h[0].x, p[1], h[0].z)) )
    solid('Nose plate (blank)', [p + V((.001, 0, .001)) for p in pts], [p + V((.001, 0, .0045)) for p in pts], 'Black satin', G, mir=False, bevel=.001)
P0 = 'Burgundy satin'

def underbody():
    M = 'Mechanical'
    # the floor: a flat keel, and each side a tunnel that opens and deepens towards the diffuser
    F = [(1.08, (0, .20, .27, .33, .43, .49, .52), 0), (.72, (0, .20, .27, .355, .50, .60, .88), .010), (.45, (0, .20, .265, .36, .53, .64, .795), .034), (.05, (0, .20, .26, .355, .55, .67, .795), .068),
         (-.30, (0, .20, .255, .345, .57, .70, .80), .098), (-.62, (0, .195, .25, .335, .56, .70, .88), .128), (-.98, (0, .185, .235, .31, .48, .56, .60), .165)]
    fl = surface('Floor', [[(x, y, .052 + (d if j in (3, 4) else 0)) for j, y in enumerate(Y)] for x, Y, d in F], 'Carbon', M, cols={2: .9, 3: .6, 4: .6, 5: .9}, thick=.007, inward=(0, 0, 3))
    nose = plate('Floor nose', [(2.12, 0), (2.12, .585), (1.88, .64), (1.70, .47), (1.09, .515), (1.09, 0)], 'z', .050, .060, 'Carbon', M)
    plate('Floor tail', [(-.99, 0), (-.99, .18), (-1.22, .15), (-1.22, 0)], 'z', .052, .062, 'Carbon', M); plate('Floor rail', [(-.99, .47), (-.99, .59), (-1.20, .52), (-1.56, .56), (-1.56, .44), (-1.20, .43)], 'z', .056, .070, 'Carbon', M)
    plate('Brake duct', [(2.07, .36), (2.07, .56), (1.90, .58), (1.88, .36)], 'z', .0485, .052, 'Black', M, bevel=0)
    for k in range(9): plate(f'Brake duct bar {k}', [(1.90 + k * .019, .365), (1.904 + k * .019, .365), (1.904 + k * .019, .565), (1.90 + k * .019, .565)], 'z', .0465, .050, 'Dark metal', M, bevel=0)
    for n, y0, y1, h0 in (('inner', .262, .243, .030), ('outer', .625, .600, .022)):   # curved fences beside each tunnel
        a = [(.62 - 1.55 * k / 12, y0 + (.055 if n == 'outer' else -.004) * math.sin(math.pi * k / 12) + (y1 - y0) * k / 12) for k in range(13)]; bm = bmesh.new(); L = None
        for k, (x, y) in enumerate(a):
            h = h0 * min(1, k / 4); v = [bm.verts.new(p) for p in ((x, y, .058), (x, y, .052 - h * .9), (x, y + .006, .052 - h * .9), (x, y + .006, .058))]
            if L: [bm.faces.new((L[i], v[i], v[(i + 1) % 4], L[(i + 1) % 4])) for i in range(4)]
            L = v
        mirror(obj(f'Floor fence {n}', bm, 'Black satin', M, True, 30))
    t = tree(fl, nose); bolts('Floor fasteners', t, [(x, y, 0) for x in (.95, .55, .15, -.25, -.65) for y in (.05, .175)] + [(2.0, .10, 0), (2.0, .30, 0), (1.75, .10, 0), (1.75, .40, 0), (1.45, .10, 0), (1.45, .44, 0), (1.15, .10, 0), (1.15, .46, 0), (.70, .82, 0), (.40, .74, 0), (0, .74, 0), (-.3, .75, 0), (-.62, .80, 0), (-.9, .53, 0)], up='-z', m='Steel')
    seams('Floor panel lines', t, [[(x, 0, 0), (x, .19, 0)] for x in (.80, .25, -.35)] + [[(1.70, 0, 0), (1.70, .46, 0)], [(1.40, 0, 0), (1.40, .49, 0)], [(.62, .20, 0), (-.95, .185, 0)], [(.60, .70, 0), (.60, .86, 0)]] + [[(.10, .06, 0), (.10, .15, 0), (-.05, .15, 0), (-.05, .06, 0), (.10, .06, 0)]], up='-z')
def suspension(W):
    M = 'Mechanical'
    for k, c, r in (('Front', FW, .34), ('Rear', RW, .36)):
        for z, dz in ((c.z + .115, .02), (c.z - .135, .015)):
            o = V((c.x, c.y - .10, z)); 
            for dx in (.16, -.16): rod(f'{k} wishbone {z:.2f} {dx}', o, (c.x + dx, .40, z + dz), .0125, 'Dark metal', M)
            rod(f'{k} ball joint {z:.2f}', o - V((0, 0, .018)), o + V((0, 0, .018)), .022, 'Steel', M)
        a, b = V((c.x + .02, c.y - .16, c.z - .11)), V((c.x + .02, .42, c.z + .27)); d = b - a
        rod(f'{k} damper body', a + d * .45, b, .024, 'Dark metal', M); rod(f'{k} damper rod', a, a + d * .5, .010, 'Steel', M)
        ax = d.normalized(); u = ax.orthogonal().normalized(); v = ax.cross(u)
        tube(f'{k} spring', [a + d * (.18 + .62 * t / 72) + (u * math.cos(t * 2 * math.pi / 9) + v * math.sin(t * 2 * math.pi / 9)) * .036 for t in range(73)], .0055, 'Red anodised', M, 8, curved=False)
        rod(f'{k} drive shaft', (c.x, .22, c.z), (c.x, c.y - .06, c.z), .017, 'Steel', M); rod(f'{k} toe link', (c.x + .11, .40, c.z - .02), (c.x + .11, c.y - .09, c.z - .02), .008, 'Steel', M)
        plate(f'{k} upright', round_poly([(c.x - .07, c.z - .16), (c.x + .07, c.z - .16), (c.x + .05, c.z + .14), (c.x - .05, c.z + .14)], .03), 'y', c.y - .115, c.y - .075, 'Dark metal', M)
        # inner wheel arch liner
        bm = bmesh.new(); R = []
        for i in range(25): a_ = math.radians(-20 + 220 * i / 24); R.append([bm.verts.new((c.x + (r + .045) * math.cos(a_), y, c.z + (r + .045) * math.sin(a_))) for y in (c.y + .10, c.y - .20)])
        for p, q in zip(R, R[1:]): bm.faces.new((p[0], q[0], q[1], p[1]))
        mirror(obj(f'{k} arch liner', bm, 'Black', M))
