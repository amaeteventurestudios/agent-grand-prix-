# The racer of the Detroit track, built headless in Blender (python with bpy 5, numpy, scikit-image):
#   python art/people/racer.py OUT_DIR
# A person in a race suit and full-face helmet, 1.8 m tall. The body is one smooth shape made from distance
# fields (so cloth runs over the joints without seams), cut down to a light mesh with the detail kept in a
# normal map. x is forward, y the left, z up. Writes racer.glb (one skinned mesh), racer_mask.png,
# racer_normal.png and racer.blend.
#   mask: red = the team's main colour, green = its second colour, blue = what is left, as a plain grey
#   vertex colour red: how glossy (the visor and the helmet shell)
import sys, os, math
import numpy as np
import bpy
from skimage import measure

OUT = sys.argv[1] if len(sys.argv) > 1 else '.'
os.makedirs(OUT, exist_ok=True)
A = lambda *v: np.array(v, float)

# ---- the skeleton: name, parent, head, tail (the left side; the right is its mirror)
ARM = A(0, math.sin(math.radians(38)), -math.cos(math.radians(38)))
SHO = A(-0.012, 0.178, 1.452); ELB = SHO + ARM * 0.285 + A(-0.008, 0, 0); WRI = ELB + ARM * 0.262 + A(0.02, 0, 0); TIP = WRI + ARM * 0.18
HIP = A(0, 0.092, 0.935); KNE = A(0.018, 0.108, 0.505); ANK = A(-0.022, 0.116, 0.095); TOE = A(0.125, 0.128, 0.035)
BONES = [('pelvis', None, A(0, 0, 0.95), A(0, 0, 1.08)), ('chest', 'pelvis', A(0, 0, 1.1), A(0, 0, 1.46)), ('head', 'chest', A(-0.005, 0, 1.53), A(0, 0, 1.8))]
for s, n in ((1, 'L'), (-1, 'R')):
    m = A(1, s, 1)
    BONES += [('thigh' + n, 'pelvis', HIP * m, KNE * m), ('shin' + n, 'thigh' + n, KNE * m, ANK * m), ('foot' + n, 'shin' + n, ANK * m, TOE * m),
              ('upper' + n, 'chest', SHO * m, ELB * m), ('fore' + n, 'upper' + n, ELB * m, WRI * m), ('hand' + n, 'fore' + n, WRI * m, TIP * m)]
IX = {b[0]: i for i, b in enumerate(BONES)}

# ---- distance fields
def cone(p, a, b, ra, rb, sq=(1, 1, 1)):
    q, a, b = p / sq, a / A(*sq), b / A(*sq); d = b - a; t = np.clip(((q - a) @ d) / (d @ d), 0, 1)
    return (np.linalg.norm(q - a - t[:, None] * d, axis=1) - (ra + (rb - ra) * t)) * min(sq)
def ell(p, c, r):
    q = (p - c) / A(*r); k = np.linalg.norm(q, axis=1); return (k - 1) * min(r)
def box(p, c, h, r, yaw=0.0, tilt=0.0):
    q = p - c
    if yaw: cy, sy = math.cos(yaw), math.sin(yaw); q = np.stack([q[:, 0] * cy + q[:, 1] * sy, -q[:, 0] * sy + q[:, 1] * cy, q[:, 2]], 1)
    if tilt: cy, sy = math.cos(tilt), math.sin(tilt); q = np.stack([q[:, 0] * cy + q[:, 2] * sy, q[:, 1], -q[:, 0] * sy + q[:, 2] * cy], 1)
    d = np.abs(q) - (A(*h) - r); return np.linalg.norm(np.maximum(d, 0), axis=1) + np.minimum(d.max(1), 0) - r
def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)

def body(p):
    """distance to the suit, gloves and boots; and to each bone's own part, for the weights"""
    q = p * A(1, 1, 1); q = np.stack([p[:, 0], np.abs(p[:, 1]), p[:, 2]], 1); part = {}
    torso = ell(q, A(-0.004, 0, 1.31), (0.122, 0.178, 0.205)); torso = smin(torso, ell(q, A(0.028, 0.07, 1.37), (0.092, 0.1, 0.1)), 0.05)
    torso = smin(torso, cone(q, A(-0.02, 0.05, 1.455), A(-0.014, 0.165, 1.45), 0.075, 0.074), 0.05)
    torso = smin(torso, cone(q, A(-0.01, 0, 1.44), A(-0.004, 0, 1.55), 0.074, 0.062), 0.04)
    waist = ell(q, A(0, 0, 1.12), (0.112, 0.148, 0.13))
    hips = smin(ell(q, A(-0.012, 0, 0.985), (0.118, 0.165, 0.105)), ell(q, A(-0.055, 0.07, 0.95), (0.08, 0.085, 0.09)), 0.05)
    th = smin(cone(q, HIP + A(0, 0.004, 0), KNE, 0.09, 0.06), cone(q, HIP + A(0.02, 0, -0.1), KNE + A(0.012, 0, 0.12), 0.068, 0.055), 0.04)
    sh = smin(cone(q, KNE, ANK + A(0, 0, 0.03), 0.057, 0.046), ell(q, KNE + A(-0.028, 0.002, -0.13), (0.052, 0.052, 0.115)), 0.035)
    kneepad = ell(q, KNE + A(0.03, 0, 0.004), (0.042, 0.05, 0.075)); sh = smin(sh, kneepad, 0.014)
    up = smin(cone(q, SHO, ELB, 0.066, 0.048), ell(q, SHO + A(0, 0.018, -0.02), (0.066, 0.062, 0.075)), 0.03)
    fo = smin(cone(q, ELB, WRI, 0.049, 0.034), ell(q, ELB + ARM * 0.075, (0.047, 0.05, 0.07)), 0.03)
    # cloth: folds where it bunches, at the elbows, knees, waist, crotch and over the boots
    def folds(c, r, f, amp, ax): t = q @ ax; w = np.exp(-(np.linalg.norm(q - c, axis=1) / r) ** 2); return amp * w * np.sin(f * t + 5 * q[:, 0] * 6 + 3 * np.sin(q[:, 1] * 38))
    cloth = smin(smin(torso, waist, 0.07), hips, 0.06); cloth = smin(cloth, th, 0.035); legs = smin(th, sh, 0.02); cloth = np.minimum(cloth, legs); arms = smin(up, fo, 0.02); cloth = smin(cloth, arms, 0.03)
    z = A(0, 0, 1)
    cloth = cloth + folds(ELB, 0.075, 210, 0.0034, ARM) + folds(KNE + A(-0.03, 0, 0), 0.1, 170, 0.0038, z) + folds(ANK + A(0, 0, 0.13), 0.075, 190, 0.0042, z) + folds(A(0, 0.06, 1.09), 0.11, 150, 0.0036, z) + folds(HIP + A(0.06, -0.02, -0.03), 0.09, 150, 0.003, A(0.3, 0.5, 0.8)) + folds(SHO + A(0.03, -0.06, -0.09), 0.08, 160, 0.0026, A(0, 0.7, 0.7)) + folds(WRI - ARM * 0.05, 0.05, 230, 0.002, ARM)
    # boots: ankle shaft, foot and a flat sole
    boot = smin(cone(q, ANK + A(0, 0, 0.115), ANK + A(0.004, 0, 0.0), 0.054, 0.05), cone(q, ANK + A(0.0, 0, -0.035), TOE + A(-0.005, 0, 0.012), 0.05, 0.043, (1, 1, 0.92)), 0.035)
    boot = np.maximum(boot, 0.012 - q[:, 2]); sole = np.maximum(cone(q, ANK * A(1, 1, 0) + A(-0.012, 0, 0.012), TOE * A(1, 1, 0) + A(0.002, 0, 0.012), 0.047, 0.05), np.abs(q[:, 2] - 0.013) - 0.013)
    cuff = np.maximum(np.abs(cone(q, ANK + A(0, 0, 0.13), ANK + A(0.001, 0, 0.1), 0.055, 0.055)) - 0.004, np.abs(q[:, 2] - ANK[2] - 0.113) - 0.009)
    foot = np.minimum(np.minimum(boot, sole), cuff)
    # gloves: a gauntlet, a palm, four curled fingers and a thumb
    U = ARM; F = A(1, 0, 0); N = np.cross(U, F)   # along the arm, the thumb side (forward), the back of the hand
    gaunt = cone(q, WRI - U * 0.055, WRI + U * 0.005, 0.045, 0.037); palm = WRI + U * 0.062
    fr = np.stack([(q - palm) @ U, (q - palm) @ F, (q - palm) @ N], 1); d = np.abs(fr) - (A(0.046, 0.041, 0.017) - 0.014)
    pal = np.linalg.norm(np.maximum(d, 0), axis=1) + np.minimum(d.max(1), 0) - 0.015; hand = smin(gaunt, pal, 0.02)
    for k in range(4):
        off = F * (0.031 - 0.0205 * k); L = [1.0, 1.08, 1.02, 0.84][k]; a = palm + U * 0.042 + off; b = a + U * 0.034 * L - N * 0.008; c = b + U * 0.02 * L - N * 0.026 * L; e = c - U * 0.006 - N * 0.018 * L
        f = np.minimum(np.minimum(cone(q, a, b, 0.0115, 0.011), cone(q, b, c, 0.011, 0.0102)), cone(q, c, e, 0.0102, 0.0095)); hand = smin(hand, f, 0.005)
    ta = palm + F * 0.034 - U * 0.026; tb = ta + F * 0.024 + U * 0.03 - N * 0.012; tc = tb + U * 0.03 - N * 0.014; hand = smin(hand, np.minimum(cone(q, ta, tb, 0.0145, 0.0125), cone(q, tb, tc, 0.0125, 0.0105)), 0.008)
    strap = np.maximum(np.abs(cone(q, WRI - U * 0.055, WRI + U * 0.005, 0.047, 0.039)) - 0.003, np.abs((q - WRI) @ U + 0.012) - 0.009); hand = np.minimum(hand, strap)
    # a belt, a high collar, and the yoke that ties the helmet to the shoulders
    belt = np.maximum(np.abs(smin(waist, hips, 0.06) - 0.008) - 0.005, np.abs(q[:, 2] - 1.052) - 0.021); buckle = box(p, A(0.122, 0, 1.052), (0.011, 0.034, 0.025), 0.006)
    collar = np.maximum(np.abs(cone(q, A(-0.012, 0, 1.47), A(-0.004, 0, 1.56), 0.078, 0.07)) - 0.006, np.abs(q[:, 2] - 1.525) - 0.028)
    yoke = np.maximum(np.abs(torso - 0.012) - 0.011, np.maximum(np.maximum(q[:, 1] - 0.118, 0.06 - q[:, 1]), np.maximum(1.335 - q[:, 2], q[:, 0] * 0 - 1))); yoke = np.maximum(yoke, q[:, 2] - 1.56)
    neckback = box(p, A(-0.098, 0, 1.5), (0.024, 0.085, 0.062), 0.02, 0, 0.18); yoke = smin(yoke, neckback, 0.02)
    gear = np.minimum(np.minimum(np.minimum(belt, buckle), collar), yoke)
    full = np.minimum(np.minimum(np.minimum(cloth, foot), hand), gear)
    lr = lambda d, s: np.where(p[:, 1] * s >= -0.004, d, 9.0)
    W = [None] * len(BONES); W[IX['pelvis']] = hips; W[IX['chest']] = np.minimum(torso, waist + 0.012); W[IX['head']] = np.full(len(p), 9.0)
    for s, n in ((1, 'L'), (-1, 'R')):
        W[IX['thigh' + n]] = lr(th, s); W[IX['shin' + n]] = lr(sh, s); W[IX['foot' + n]] = lr(foot, s); W[IX['upper' + n]] = lr(up, s); W[IX['fore' + n]] = lr(fo, s); W[IX['hand' + n]] = lr(hand, s)
    ids = np.argmin(np.stack([cloth, foot, hand, gear], 1), 1)
    return full, W, dict(ids=ids, belt=belt, buckle=buckle, collar=collar, yoke=yoke, kneepad=kneepad, sole=sole, strap=strap, th=th, sh=sh, up=up, fo=fo, torso=torso, q=q, cuff=cuff)

HC = A(0.012, 0, 1.665)
def shell(p, g=0.0): q = np.stack([p[:, 0], np.abs(p[:, 1]), p[:, 2]], 1); return smin(ell(q, HC + A(-0.012, 0, 0.012), (0.139 + g, 0.122 + g, 0.136 + g)), ell(q, HC + A(0.034, 0, -0.068), (0.115 + g, 0.098 + g, 0.072 + g)), 0.06)
def slot(p):   # the opening for the eyes: wraps round to the ears
    q = p - HC; ang = np.abs(np.arctan2(p[:, 1], q[:, 0])); z = q[:, 2] - 0.012 - 0.012 * np.cos(ang); return np.maximum((np.abs(z) - 0.04 + 0.012 * np.clip(ang - 0.6, 0, 1)), (ang - 1.28) * 0.12)
def helmet(p):
    sh_ = shell(p); s = slot(p); cut = np.maximum(0.004 - p[:, 0] * 0, 1.553 + 0.12 * np.clip(-(p[:, 0] + 0.02), 0, 0.2) * 0 - p[:, 2])
    lip = np.maximum(np.abs(sh_) - 0.0055, np.abs(s) - 0.0035)
    h = np.maximum(sh_, np.maximum(-(s), -(sh_ + 0.012))) if False else np.maximum(sh_, -s)
    core = sh_ + 0.012; h = np.minimum(h, core); h = np.minimum(h, lip); h = np.maximum(h, 1.558 - p[:, 2])
    q = np.stack([p[:, 0], np.abs(p[:, 1]), p[:, 2]], 1)
    # a spoiler at the back, a vent at the chin and two on the crown, and the visor's pivots
    sp = box(p, HC + A(-0.142, 0, 0.052), (0.03, 0.062, 0.008), 0.006, 0, 0.45); h = smin(h, sp, 0.018)
    chin = box(p, HC + A(0.148, 0, -0.075), (0.012, 0.034, 0.009), 0.004); h = np.maximum(h, -chin)
    for k in (-1, 1): h = np.maximum(h, -box(p, HC + A(0.088, 0.034 * k, 0.117), (0.018, 0.012, 0.012), 0.004, 0, 0.7))
    piv = np.maximum(np.linalg.norm((q - HC - A(0.008, 0.118, 0.012)) * A(1, 0, 1), axis=1) - 0.019, np.abs(sh_ - 0.002) - 0.005); return np.minimum(h, np.where(q[:, 1] > 0.05, piv, 9))
def visor(p): s = slot(p); sh_ = shell(p); return np.maximum(np.abs(sh_ + 0.003) - 0.0035, s - 0.001)

def surface(f, lo, hi, h):
    ax = [np.arange(lo[i], hi[i] + h, h) for i in range(3)]; n = [len(a) for a in ax]; V = np.full(n, 1.0, np.float32)
    # a coarse pass says where the surface can be, so the fine one skips empty space
    st = 8; g = [np.arange(0, k, st) for k in n]; C = np.stack(np.meshgrid(*[ax[i][g[i]] + h * (st - 1) / 2 for i in range(3)], indexing='ij'), -1).reshape(-1, 3); near = np.abs(f(C)) < h * st * 1.25 + 0.02
    X = np.stack(np.meshgrid(*g, indexing='ij'), -1).reshape(-1, 3)
    sign = f(C) < 0
    for (i, j, k), v, sg in zip(X, near, sign):
        if not v: V[i:i + st, j:j + st, k:k + st] = -1 if sg else 1; continue
    todo = X[near]
    for c in range(0, len(todo), 400):
        blk = todo[c:c + 400]; idx = np.concatenate([np.stack(np.meshgrid(*[np.arange(b[i], min(b[i] + st, n[i])) for i in range(3)], indexing='ij'), -1).reshape(-1, 3) for b in blk])
        P = np.stack([ax[i][idx[:, i]] for i in range(3)], 1); V[idx[:, 0], idx[:, 1], idx[:, 2]] = f(P)
    v, t, _, _ = measure.marching_cubes(V, 0, spacing=(h, h, h)); return v + A(*[a[0] for a in ax]), t[:, ::-1]

def paint(p, kind):
    """mask colour at points on the surface"""
    n = len(p); C = np.zeros((n, 3)); MAIN, SECOND = A(1, 0, 0), A(0, 1, 0); g = lambda v: A(0, 0, v)
    q = np.stack([p[:, 0], np.abs(p[:, 1]), p[:, 2]], 1)
    if kind == 'visor': C[:] = g(0.02); return C
    if kind == 'helmet':
        C[:] = g(0.86); d = p - HC; s = slot(p)
        C[(np.abs(p[:, 1]) < 0.026) & (d[:, 2] > 0.02)] = MAIN; C[(np.abs(np.abs(p[:, 1]) - 0.034) < 0.0035) & (d[:, 2] > 0.02)] = g(0.03)
        side = (d[:, 2] < 0.045 - 0.35 * d[:, 0]) & (d[:, 2] > -0.02 - 0.35 * d[:, 0]) & (d[:, 0] < 0.03); C[side] = SECOND; C[(d[:, 2] < -0.028 - 0.35 * d[:, 0]) & (d[:, 0] < 0.05)] = MAIN
        C[(s < 0.0065)] = g(0.03); C[shell(p) < -0.004] = g(0.03); C[p[:, 2] < 1.572] = g(0.04); C[(np.linalg.norm((q - HC - A(0.008, 0.118, 0.012)) * A(1, 0, 1), axis=1) < 0.019) & (q[:, 1] > 0.05)] = g(0.25)
        return C
    f, W, m = body(p); ids = m['ids']; z = p[:, 2]
    C[:] = MAIN
    # a panel of the second colour from the armpit down the side of the leg to the boot, edged in white
    leg = z < 0.94; ax = np.where(z > KNE[2], 1.0, 0.0); t = np.clip((HIP[2] - z) / (HIP[2] - KNE[2]), 0, 1); t2 = np.clip((KNE[2] - z) / (KNE[2] - ANK[2]), 0, 1)
    cx = np.where(z > KNE[2], HIP[0] + (KNE[0] - HIP[0]) * t, KNE[0] + (ANK[0] - KNE[0]) * t2); half = np.where(z > 1.0, 0.052 + 0.03 * np.clip((z - 1.0) / 0.35, 0, 1), 0.034)
    outer = np.where(z > KNE[2], HIP[1] + (KNE[1] - HIP[1]) * t, KNE[1] + (ANK[1] - KNE[1]) * t2); side = (np.abs(q[:, 0] - np.where(leg, cx, -0.004)) < half) & (q[:, 1] > np.where(leg, outer + 0.01, 0.075)) & (z < 1.4); edge = (np.abs(q[:, 0] - np.where(leg, cx, -0.004)) < half + 0.007) & (q[:, 1] > np.where(leg, outer + 0.01, 0.075)) & (z < 1.4)
    arm = np.minimum(m['up'], m['fo']) < np.minimum(m['torso'], m['th']) - 0.004; side &= ~arm; edge &= ~arm; C[edge] = g(0.85); C[side] = SECOND
    # sleeves: a stripe along the top; the shoulder in the second colour; a chest band
    al = (q - SHO) @ ARM; N = np.cross(ARM, A(1, 0, 0)); N = N if N[1] > 0 else -N; top = (q - SHO) @ N; fr = q[:, 0] + 0.012
    st = arm & (top > 0.012) & (al > 0.075); C[st & (np.abs(fr) < 0.026)] = g(0.85); C[st & (np.abs(fr) < 0.02)] = SECOND; C[arm & (np.abs(al - 0.07) < 0.004)] = g(0.85); C[arm & (al < 0.066)] = SECOND
    front = (p[:, 0] > 0.02) & ~arm; band = 1.3 + 0.35 * (q[:, 1] - 0.0); C[front & (z > band) & (z < band + 0.05) & (q[:, 1] < 0.14)] = g(0.85); C[front & (z > band + 0.006) & (z < band + 0.044) & (q[:, 1] < 0.14)] = SECOND
    C[front & (np.abs(p[:, 1]) < 0.0045) & (z > 1.07)] = g(0.1)      # the zip
    C[(m['kneepad'] < 0.004) & (q[:, 0] > KNE[0] + 0.03)] = g(0.06); hatch = (np.abs(((z - KNE[2]) * 55) % 1 - 0.5) < 0.09) & (m['kneepad'] < 0.004) & (q[:, 0] > KNE[0] + 0.03); C[hatch] = g(0.2)
    # gear
    C[(m['collar'] < 0.003)] = g(0.05); C[m['yoke'] < 0.003] = g(0.035); C[m['belt'] < 0.003] = g(0.04); C[m['buckle'] < 0.004] = g(0.6)
    b = ids == 1; C[b] = g(0.045); C[b & (np.abs(q[:, 0] - 0.03) < 0.018) & (z > 0.05) & (z < 0.19)] = SECOND; C[b & (z < 0.027)] = g(0.8); C[b & (np.abs(z - 0.031) < 0.005)] = MAIN; C[(m['cuff'] < 0.003)] = SECOND
    h = ids == 2; hl = (q - WRI) @ ARM; C[h] = g(0.05); C[h & (top - 0 > 0.0) & (hl > 0.03) & (hl < 0.095) & (((q - WRI) @ N) > 0.012)] = SECOND; C[h & (hl < -0.042)] = g(0.85); C[m['strap'] < 0.002] = g(0.3)
    return C

def mesh(name, v, t, cols=None):
    me = bpy.data.meshes.new(name); me.vertices.add(len(v)); me.vertices.foreach_set('co', v.astype(np.float32).ravel())
    me.loops.add(len(t) * 3); me.loops.foreach_set('vertex_index', t.astype(np.int32).ravel()); me.polygons.add(len(t)); me.polygons.foreach_set('loop_start', np.arange(0, len(t) * 3, 3, dtype=np.int32))
    me.polygons.foreach_set('use_smooth', np.ones(len(t), bool)); me.update(calc_edges=True); me.validate(); o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    if cols is not None: a = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.concatenate([cols, np.ones((len(cols), 1))], 1).astype(np.float32).ravel())
    return o
co = lambda o: np.array([v.co[:] for v in o.data.vertices])
def pick(o): bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o

def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    his, los = [], []
    for kind, f, lo, hi, h, tris in (('body', lambda p: body(p)[0], (-0.21, -0.63, -0.02), (0.24, 0.63, 1.6), 0.0042, 9000), ('helmet', helmet, (-0.22, -0.16, 1.54), (0.21, 0.16, 1.84), 0.0024, 2600), ('visor', visor, (-0.05, -0.15, 1.6), (0.2, 0.15, 1.76), 0.0022, 500)):
        v, t = surface(f, lo, hi, h); H = mesh('hi_' + kind, v, t, paint(v, kind)); L = mesh(kind, v, t); pick(L)
        md = L.modifiers.new('d', 'DECIMATE'); md.ratio = tris / len(t); bpy.ops.object.modifier_apply(modifier='d'); print(kind, len(t), '->', len(L.data.polygons))
        n = len(L.data.vertices); a = L.data.color_attributes.new('Gloss', 'FLOAT_COLOR', 'POINT'); gl = {'body': 0.0, 'helmet': 0.75, 'visor': 1.0}[kind]; a.data.foreach_set('color', np.tile([gl, gl, gl, 1.0], n).astype(np.float32))
        P = co(L); W = np.zeros((n, len(BONES)))
        if kind == 'body':
            D = np.stack(body(P)[1], 1); D = D - D.min(1, keepdims=True); W = np.exp(-D / 0.013); W[W < 0.03] = 0
        else: W[:, IX['head']] = 1
        W /= W.sum(1, keepdims=True)
        for i, b in enumerate(BONES):
            g = L.vertex_groups.new(name=b[0]); nz = np.nonzero(W[:, i])[0]
            for j in nz: g.add([int(j)], float(W[j, i]), 'REPLACE')
        his.append(H); los.append(L)
    for grp in (los, his): pick(grp[0]); [o.select_set(True) for o in grp]; bpy.ops.object.join()
    L, H = los[0], his[0]; L.name = 'racer'; H.name = 'hi'
    pick(L); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(62), island_margin=0.006, area_weight=0.3); bpy.ops.object.mode_set(mode='OBJECT')
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 4; sc.cycles.use_denoising = False
    m = bpy.data.materials.new('hi'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); o = nt.nodes.new('ShaderNodeOutputMaterial'); e = nt.nodes.new('ShaderNodeEmission'); c = nt.nodes.new('ShaderNodeVertexColor'); c.layer_name = 'Col'; nt.links.new(c.outputs[0], e.inputs[0]); nt.links.new(e.outputs[0], o.inputs[0]); H.data.materials.clear(); H.data.materials.append(m)
    lm = bpy.data.materials.new('racer'); lm.use_nodes = True; L.data.materials.clear(); L.data.materials.append(lm); tex = lm.node_tree.nodes.new('ShaderNodeTexImage')
    for name, typ in (('mask', 'EMIT'), ('normal', 'NORMAL')):
        im = bpy.data.images.new('racer_' + name, 1024, 1024, float_buffer=False); im.colorspace_settings.name = 'Non-Color'; tex.image = im; lm.node_tree.nodes.active = tex
        pick(L); H.select_set(True); bpy.context.view_layer.objects.active = L
        bpy.ops.object.bake(type=typ, use_selected_to_active=True, cage_extrusion=0.012, max_ray_distance=0.03, margin=10); im.filepath_raw = os.path.join(OUT, f'racer_{name}.png'); im.file_format = 'PNG'; im.save()
    # the skeleton
    ad = bpy.data.armatures.new('rig'); ar = bpy.data.objects.new('rig', ad); bpy.context.collection.objects.link(ar); pick(ar); bpy.ops.object.mode_set(mode='EDIT')
    for n, par, h, t in BONES: b = ad.edit_bones.new(n); b.head = h; b.tail = t; b.parent = ad.edit_bones[par] if par else None
    bpy.ops.object.mode_set(mode='OBJECT'); L.parent = ar; md = L.modifiers.new('rig', 'ARMATURE'); md.object = ar
    H.hide_render = True; bpy.data.objects.remove(H)
    lm.node_tree.nodes.remove(tex); bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'racer.blend'))
    pick(L); ar.select_set(True); bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'racer.glb'), use_selection=True, export_animations=False, export_materials='NONE', export_vertex_color='ACTIVE', export_active_vertex_color_when_no_material=True, export_influence_nb=4)
build()
