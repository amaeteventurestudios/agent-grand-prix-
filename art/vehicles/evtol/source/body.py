# The aircraft's shell: a wedge of a body carried on two upper rails that run forward past an open bay to the
# nose, the glass canopy, the red rear cover, the raked tail with its grille, and the wings. Height 0 is the floor.
from kit import *
V = Vector; RED, CF = 'Burgundy satin', 'Carbon'
# rows from nose to tail; each: rail inner edge, rail outer edge, widest point, lower rail top, lower rail bottom, belly
S = [[(3.10, .100, .735), (3.10, .190, .640), (3.12, .200, .560), (3.12, .200, .400), (3.10, .185, .290), (3.10, .100, .285)],
     [(2.50, .110, .910), (2.50, .205, .795), (2.50, .260, .640), (2.50, .285, .390), (2.50, .245, .270), (2.50, .170, .265)],
     [(1.60, .135, 1.105), (1.60, .255, .975), (1.60, .430, .740), (1.60, .470, .385), (1.60, .400, .235), (1.60, .300, .225)],
     [(1.05, .185, 1.225), (1.05, .340, 1.075), (1.05, .570, .840), (1.05, .585, .425), (1.05, .465, .215), (1.05, 0, .205)],
     [(.20, .315, 1.375), (.02, .500, 1.255), (-.34, .725, .985), (.26, .640, .500), (.20, .465, .245), (.20, 0, .235)],
     [(-.40, .405, 1.440), (-.44, .555, 1.360), (-.66, .745, 1.040), (-.36, .650, .590), (-.30, .440, .325), (-.30, 0, .315)],
     [(-1.10, .425, 1.505), (-1.10, .580, 1.420), (-1.00, .760, 1.080), (-.85, .640, .680), (-.65, .400, .400), (-.65, 0, .390)],
     [(-1.55, .430, 1.530), (-1.55, .610, 1.420), (-1.42, .770, 1.070), (-1.08, .610, .730), (-.86, .380, .455), (-.86, 0, .445)],
     [(-2.10, .520, 1.340), (-2.10, .640, 1.265), (-1.92, .740, 1.060), (-1.42, .600, .770), (-1.08, .360, .520), (-1.08, 0, .510)]]
GLASS = [(-.06, (0, 1.398), (.050, 1.397), (.090, 1.393), (.120, 1.386)), (-.40, (0, 1.605), (.145, 1.575), (.255, 1.500), (.300, 1.420)), (-.80, (0, 1.790), (.195, 1.745), (.325, 1.615), (.375, 1.475)), (-1.20, (0, 1.885), (.215, 1.830), (.355, 1.680), (.400, 1.520)), (-1.52, (0, 1.900), (.210, 1.842), (.350, 1.680), (.415, 1.540))]
COVER = [[(-1.52, 0, 1.902), (-1.52, .210, 1.845), (-1.52, .352, 1.683), (-1.55, .424, 1.534)], [(-1.82, 0, 1.715), (-1.82, .215, 1.672), (-1.84, .390, 1.590), (-1.84, .480, 1.480)], [(-2.13, 0, 1.460), (-2.13, .230, 1.447), (-2.12, .420, 1.396), (-2.10, .515, 1.342)]]
row = lambda r: [(r[0], *p) for p in r[1:]]

def path(pts, r=.10, n=5):
    P = [V(p) for p in pts]; out = [P[0]]
    for a, p, b in zip(P, P[1:], P[2:]):
        u, v = a - p, b - p; d = min(r, u.length * .45, v.length * .45); s, e = p + u.normalized() * d, p + v.normalized() * d
        out += [s * (1 - t) ** 2 + p * 2 * t * (1 - t) + e * t * t for t in (k / n for k in range(n + 1))]
    return out + [P[-1]]

def beam(name, pts, size, m, group, r=.10, fwd=(1, 0, 0), mir=True, n=5):
    """A faceted carbon beam along a cranked line; size gives (chord, thickness) at each end or one pair."""
    P = path(pts, r, n); L = [0]
    for a, b in zip(P, P[1:]): L.append(L[-1] + (b - a).length)
    s0, s1 = size if isinstance(size[0], tuple) else (size, size); bm = bmesh.new(); R = []; f = V(fwd)
    for i, p in enumerate(P):
        t = (P[min(i + 1, len(P) - 1)] - P[max(0, i - 1)]).normalized(); c = (f - t * f.dot(t)).normalized(); q = t.cross(c); w = L[i] / L[-1]; a, h = (s0[j] + (s1[j] - s0[j]) * w for j in (0, 1))
        R.append([bm.verts.new(p + c * a * u + q * h * v) for u, v in ((.5, -.10), (.5, .14), (.30, .5), (-.32, .5), (-.5, .10), (-.5, -.16), (-.32, -.5), (.30, -.5))])
    for a, b in zip(R, R[1:]):
        for j in range(8): bm.faces.new((a[j], a[(j + 1) % 8], b[(j + 1) % 8], b[j]))
    bm.faces.new(R[0]); bm.faces.new(R[-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); o = obj(name, bm, m, group, True, 28); x = o.modifiers.new('Edge', 'BEVEL'); x.width = .006; x.segments = 2; x.limit_method = 'ANGLE'; x.angle_limit = math.radians(28); return mirror(o) if mir else o

def tail_x(z):
    E = [(p[2], p[0]) for p in S[-1]]
    for a, b in zip(E, E[1:]):
        if b[0] <= z <= a[0]: return a[1] + (b[1] - a[1]) * (a[0] - z) / max(1e-6, a[0] - b[0])
    return E[0][1] if z > E[0][0] else E[-1][1]

def build():
    B = {}
    B['shell'] = surface('Body shell', S, RED, 'Shell', cols={0: .9, 1: .95, 2: .95, 3: .95, 4: .95, 5: 0}, rows={0: 1, 4: .5, 5: .4, 6: .4, 7: .5, 8: 1}, skip=[(i, j) for i in range(4) for j in (1, 2)], thick=.014, inward=(0, 0, .75))
    # a carbon liner inside the two rails, so they read as beams from every side
    for n, a, b, w in (('Upper rail liner', 0, 1, -.050), ('Lower rail liner', 3, 4, .045)):
        P = [(V(r[a]) + V(r[b])) / 2 + V((0, -.035, w)) for r in S[:5]]; beam(n, P, (.075, .075), CF, 'Frame', r=.02, fwd=(0, 1, 0))
    B['glass'] = surface('Canopy glass', [row(r) for r in GLASS], 'Glass', 'Canopy', thick=.006, bevel=0, inward=(-.8, 0, 1.2))
    B['cover'] = surface('Rear cover', COVER, RED, 'Cover', cols={2: .5}, rows={0: 0}, inward=(-1.6, 0, 1.2))
    B['sill'] = surface('Canopy surround', [[(.20, 0, 1.352), (.20, .14, 1.352), (.20, .315, 1.373)], [(-.06, 0, 1.392), (-.06, .125, 1.384), (-.10, .355, 1.406)], [None, (-.40, .303, 1.418), (-.40, .404, 1.438)], [None, (-.80, .378, 1.473), (-.80, .417, 1.480)], [None, (-1.52, .418, 1.538), (-1.55, .428, 1.530)]], RED, 'Shell', cols={2: .5}, inward=(-.8, 0, .9))
    e = [(r[0], *r[4]) for r in GLASS]; tube('Canopy frame', [(-.045, 0, 1.396), (-.05, .08, 1.392)] + e, .014, 'Black satin', 'Canopy', 12)
    tube('Canopy hoop', [(-1.52, *p) for p in [(0, 1.900), (.110, 1.888), (.210, 1.843), (.300, 1.763), (.352, 1.680), (.388, 1.610), (.415, 1.540)]], .015, 'Black satin', 'Canopy', 12)
    # the carbon panel between the rails, ahead of the canopy
    B['nose'] = surface('Nose panel', [[(.21, 0, 1.335), (.21, .18, 1.338), (.21, .315, 1.355)], [(.62, 0, 1.262), (.62, .14, 1.262), (.62, .245, 1.275)], [(1.05, 0, 1.165), (1.05, .10, 1.168), (1.05, .185, 1.195)]], CF, 'Shell', cols={1: .6}, rows={0: 1, 2: 1}, inward=(.6, 0, .6))
    # the angled carbon panels in the side openings
    B['side'] = surface('Side panel', [[(.03, .480, 1.225), (-.32, .695, .985), (.24, .615, .515)], [(.62, .385, 1.130), (.52, .610, .925), (.66, .575, .490)], [(1.02, .290, 1.050), (1.22, .470, .800), (1.12, .500, .440)]], CF, 'Shell', cols={1: 1}, rows={1: .4}, thick=.010, inward=(.6, 0, .8))
    # raked tail: a red ring, a black grille and a carbon plate under it
    ring = lambda k, dx: [(tail_x(z) + dx, y * k, z) for y, z in ((0, 1.445), (.50, 1.350), (.64, 1.265), (.74, 1.060), (.60, .770), (.36, .520), (0, .510))]
    inner = [(0, 1.130), (.300, 1.130), (.345, 1.060), (.330, .860), (.270, .800), (.15, .800), (0, .800)]
    surface('Tail ring', [ring(1, 0), [(tail_x(z) + .03, y * .72, z + (1.0 - z) * .22) for _, y, z in ring(1, 0)], [(tail_x(z) + .05, y, z) for y, z in inner]], RED, 'Shell', cols={1: .8, 2: 1, 3: 1, 4: 1}, rows={0: 1, 1: 1, 2: 1}, thick=.012, inward=(-1, 0, .95))
    back = [(tail_x(z) + .13, y * 1.05, z) for y, z in inner]; solid('Grille back', back, [(x + .03, y, z) for x, y, z in back], 'Black', 'Details', bevel=0)
    for k in range(6):
        y = .028 + k * .053; solid(f'Grille bar {k}', [(tail_x(z) + .055, y + s * .006, z) for z, s in ((1.12, -1), (1.12, 1), (.81, 1), (.81, -1))], [(tail_x(z) + .115, y + s * .006, z) for z, s in ((1.12, -1), (1.12, 1), (.81, 1), (.81, -1))], 'Steel', 'Details', bevel=.001)
    plug = [(0, .715), (.42, .715), (.46, .675), (.33, .555), (0, .552)]; solid('Tail plate', [(tail_x(z) - .012, y, z) for y, z in plug], [(tail_x(z) + .03, y, z) for y, z in plug], CF, 'Shell', bevel=.004)
    lamp = [(.375, .985), (.655, .985), (.655, 1.010), (.375, 1.010)]; solid('Tail lamp', [(tail_x(z) - .014 + .03 * (y < .5), y, z) for y, z in lamp], [(tail_x(z) + .05, y, z) for y, z in lamp], 'Tail lamp', 'Details', bevel=.004)
    wings(); return B

def tipplate(name, a, b, w, group, lamp=True):
    """A red winglet from a to b, with a lit strip down its back edge."""
    a, b = V(a), V(b); f = V((1, 0, 0)); t = (b - a).normalized(); q = t.cross(f).normalized() * .022; k = (b - a)
    P = [a + f * w * .62, a - f * w * .52, b - f * w * .40, b + f * w * .18]; solid(name, [p - q for p in P], [p + q * (1 if i < 2 else .7) for i, p in enumerate(P)], RED, group, bevel=.008)
    if lamp: L = [a + k * .12 - f * w * .505, a + k * .92 - f * w * .415]; solid(name + ' strip', [L[0] - q * .5, L[0] + q * .5, L[1] + q * .4, L[1] - q * .4], [p - f * .014 for p in (L[0] - q * .5, L[0] + q * .5, L[1] + q * .4, L[1] - q * .4)], 'Tail lamp', group, bevel=.002)

def wings():
    W = 'Wings'
    # upper pair: out of the tail behind the rotors, up over them and forward to the tip
    beam('Upper wing', [(-1.95, .42, 1.390), (-2.42, .72, 1.520), (-2.62, 1.22, 1.960), (-2.42, 1.95, 1.990), (-2.05, 2.56, 1.930)], ((.24, .160), (.19, .100)), CF, W, r=.13)
    tipplate('Upper wing tip', (-2.02, 2.54, 1.955), (-1.98, 2.70, 1.640), .24, W)
    # lower pair: a red shoulder out of the flank, then cranked down and out below the rotors
    beam('Lower wing root', [(-.72, .60, .895), (-.80, .82, .855), (-.88, 1.02, .800)], ((.46, .30), (.225, .150)), RED, W, r=.1)
    beam('Lower wing', [(-.875, 1.00, .806), (-.98, 1.24, .670), (-1.35, 1.80, .640), (-1.72, 2.46, .705)], ((.21, .140), (.17, .090)), CF, W, r=.12)
    tipplate('Lower wing tip', (-1.72, 2.44, .690), (-1.88, 2.64, .985), .23, W)
    # nose: a two-plane wing across the end of the rails
    beam('Nose wing front', [(3.13, 0, .285), (3.13, .24, .285), (3.20, .50, .205), (3.06, 1.14, .230)], ((.15, .060), (.12, .042)), CF, W, r=.08); beam('Nose wing rear', [(2.80, .22, .400), (2.84, .52, .330), (2.80, .82, .265), (2.84, 1.14, .268)], ((.10, .045), (.09, .034)), CF, W, r=.08)
    beam('Nose leg', [(3.06, .150, .700), (3.27, .165, .300)], ((.105, .085), (.085, .070)), RED, 'Shell', r=.02); plate('Nose wing bridge', [(3.02, 0), (3.02, .235), (3.20, .235), (3.22, 0)], 'z', .300, .325, RED, W, bevel=.005)
    p = [(3.16, .175), (2.74, .205), (2.70, .270), (2.68, .545), (2.76, .550), (2.92, .285), (3.18, .245)]; solid('Nose wing tip', [(x, 1.135, z) for x, z in p], [(x, 1.165 + .03 * (z > .4), z) for x, z in p], RED, W, bevel=.007)
