# Surface-modelling kit shared with the car and the boat: control cages with creased edge loops, subdivision, thickness and
# mirror, all left live in the .blend so every panel can still be pulled about by hand in Blender.
# X forward, Y left, Z up, metres. Only the left half is drawn; the mirror modifier makes the right.
import bpy, bmesh, math
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
MAT, COL = {}, {}
FLAT = ('Rotor left', 'Rotor right', 'Rotor nose', 'Interior', 'Rig', 'Studio')
def warp(p):
    """The drawing was laid out long and low; this gives every part the height and length of the pictures."""
    x, y, z = p; w = max(0, min(1, (3.1 - x) / 2.9)); return Vector((x * .87 if x > 0 else x, y, z + .16 * max(0, min(1, (z - .5) / 1.0)) * w))

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); MAT.clear(); COL.clear()
    bpy.context.scene.unit_settings.system = 'METRIC'; bpy.context.scene.unit_settings.length_unit = 'MILLIMETERS'

def mat(name, c, rough, metal=0, emit=0, coat=0, alpha=1, tex=None):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    I = b.inputs; I['Base Color'].default_value = (*c, 1); I['Roughness'].default_value = rough; I['Metallic'].default_value = metal
    if coat: I['Coat Weight'].default_value = coat; I['Coat Roughness'].default_value = .12
    if emit: I['Emission Color'].default_value = (*c, 1); I['Emission Strength'].default_value = emit
    if alpha < 1: I['Transmission Weight'].default_value = 1 - alpha; I['IOR'].default_value = 1.12
    N, L = nt.nodes, nt.links; new = N.new
    if tex:
        co = new('ShaderNodeTexCoord'); mp = new('ShaderNodeMapping'); L.new(co.outputs['Object'], mp.inputs[0])
    if tex == 'paint':     # satin paint with a fine flake and slow handling marks
        n = new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 5; n.inputs['Detail'].default_value = 8; L.new(mp.outputs[0], n.inputs[0])
        r = new('ShaderNodeMapRange'); r.inputs[3].default_value = rough - .05; r.inputs[4].default_value = rough + .09; L.new(n.outputs[0], r.inputs[0]); L.new(r.outputs[0], I['Roughness'])
    if tex == 'weave':     # carbon twill
        mp.inputs['Rotation'].default_value = (.6, .6, .785); w = new('ShaderNodeTexChecker'); w.inputs['Scale'].default_value = 260; L.new(mp.outputs[0], w.inputs[0])
        r = new('ShaderNodeMapRange'); r.inputs[3].default_value = rough - .10; r.inputs[4].default_value = rough + .14; L.new(w.outputs[1], r.inputs[0]); L.new(r.outputs[0], I['Roughness'])
    if tex == 'brushed':
        mp.inputs['Scale'].default_value = (3, 220, 220); n = new('ShaderNodeTexNoise'); L.new(mp.outputs[0], n.inputs[0]); r = new('ShaderNodeMapRange'); r.inputs[3].default_value = rough - .06; r.inputs[4].default_value = rough + .12; L.new(n.outputs[0], r.inputs[0]); L.new(r.outputs[0], I['Roughness'])
    m.diffuse_color = (*c, 1); MAT[name] = m; return m

def materials():
    mat('Burgundy satin', (.150, .0090, .0200), .40, .10, tex='paint')
    mat('Black satin', (.009, .009, .010), .52)
    mat('Carbon', (.017, .017, .019), .42, tex='weave', coat=.06)
    mat('Black', (.003, .003, .0035), .75).node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = .12
    mat('Rubber', (.011, .011, .012), .78)
    mat('Wheel black', (.010, .010, .012), .30, .4)
    mat('Steel', (.50, .49, .47), .20, 1, tex='brushed')
    mat('Dark metal', (.055, .055, .062), .32, .9)
    mat('Disc', (.17, .165, .16), .34, 1)
    mat('Red anodised', (.27, .007, .010), .34, .7)
    mat('Copper', (.55, .20, .05), .28, 1); mat('Cable orange', (.75, .16, .02), .5)
    mat('Dark glass', (.006, .006, .007), .03, coat=.5)
    mat('Hose', (.016, .016, .018), .5)
    mat('Glass', (.13, .14, .15), .015, 0, alpha=.12)
    mat('Lamp', (1, .98, .94), .3, emit=11); mat('Tail lamp', (1, .02, .015), .3, emit=6); mat('Marker', (.8, .82, .85), .3, emit=.6)
    mat('Screen', (.10, .22, .28), .3, emit=1.6); mat('Seat', (.02, .02, .023), .85); mat('Title', (.55, .55, .56), .5)

def coll(name):
    if name not in COL:
        c = bpy.data.collections.new(name); bpy.context.scene.collection.children.link(c); COL[name] = c
    return COL[name]

def obj(name, bm, m, group='Body', smooth=True, sharp=None, laid=False):
    if not laid and group not in FLAT:
        for v in bm.verts: v.co = warp(v.co)
    bm.normal_update(); me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(name, me); coll(group).objects.link(ob); me.materials.append(MAT[m])
    for p in me.polygons: p.use_smooth = smooth
    if sharp: me.set_sharp_from_angle(angle=math.radians(sharp))
    return ob

def mirror(ob):
    m = ob.modifiers.new('Mirror', 'MIRROR'); m.use_axis = (False, True, False); m.use_clip = False; m.merge_threshold = .0006; return ob

def surface(name, grid, m, group='Body', cols={}, rows={}, skip=(), sub=3, thick=.008, bevel=.0022, mir=True, inward=None, edge=None, crease=()):
    """A body panel from a control grid [row][column]. cols/rows give the crease of whole edge loops (0 soft,
    1 a hard fold); skip leaves quads out as openings; crease lists single edges ((r, c), (r, c), weight)."""
    bm = bmesh.new(); V = [[bm.verts.new(p) if p else None for p in r] for r in grid]
    cr = bm.edges.layers.float.new('crease_edge')
    for i in range(len(V) - 1):
        for j in range(len(V[i]) - 1):
            q = [V[i][j], V[i][j + 1], V[i + 1][j + 1], V[i + 1][j]]
            if (i, j) in skip or None in q: continue
            bm.faces.new(q)
    def e(a, b, w):
        x = a and b and bm.edges.get((a, b))
        if x: x[cr] = w
    for j, w in cols.items():
        for i in range(len(V) - 1): e(V[i][j], V[i + 1][j], w)
    for i, w in rows.items():
        for j in range(len(V[i]) - 1): e(V[i][j], V[i][j + 1], w)
    for a, b, w in crease: e(V[a[0]][a[1]], V[b[0]][b[1]], w)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.normal_update()
    # make the panel face away from the middle of the car
    c = Vector(inward or (0, 0, .35)); s = sum((f.normal.dot(f.calc_center_median() - Vector((f.calc_center_median().x * .8, c.y, c.z))) * f.calc_area()) for f in bm.faces)
    if s < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)
    ob = obj(name, bm, m, group)
    if mir: mirror(ob).modifiers[0].use_mirror_merge = True
    if sub: x = ob.modifiers.new('Subdivision', 'SUBSURF'); x.levels = min(sub, 2); x.render_levels = sub; x.boundary_smooth = 'PRESERVE_CORNERS'
    if thick: x = ob.modifiers.new('Thickness', 'SOLIDIFY'); x.thickness = thick; x.offset = -1; x.use_even_offset = False
    if thick and m == 'Burgundy satin': ob.data.materials.append(MAT['Carbon']); x.material_offset = 1; x.material_offset_rim = 0
    if bevel and thick: x = ob.modifiers.new('Edge', 'BEVEL'); x.width = bevel; x.segments = 2; x.limit_method = 'ANGLE'; x.angle_limit = math.radians(55); x.harden_normals = False
    return ob

def solid(name, a, b, m, group='Body', bevel=.003, mir=True, smooth=False):
    """A plate or blade: two matching outlines joined."""
    bm = bmesh.new(); A = [bm.verts.new(p) for p in a]; B = [bm.verts.new(p) for p in b]; n = len(a)
    for i in range(n): bm.faces.new((A[i], A[(i + 1) % n], B[(i + 1) % n], B[i]))
    bm.faces.new(A[::-1]); bm.faces.new(B); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = obj(name, bm, m, group, True, 30)
    if bevel: x = ob.modifiers.new('Edge', 'BEVEL'); x.width = bevel; x.segments = 2; x.limit_method = 'ANGLE'
    return mirror(ob) if mir else ob

def plate(name, pts, axis, lo, hi, m, group='Body', **k):
    f = {'x': lambda p, t: (t, *p), 'y': lambda p, t: (p[0], t, p[1]), 'z': lambda p, t: (*p, t)}[axis]
    return solid(name, [f(p, lo) for p in pts], [f(p, hi) for p in pts], m, group, **k)

def spline(P, step):
    P = [Vector(p) for p in P]; P = [P[0] * 2 - P[1]] + P + [P[-1] * 2 - P[-2]]; out = []
    for i in range(1, len(P) - 2):
        a, b, c, d = P[i - 1:i + 3]; k = max(2, int((c - b).length / step))
        out += [.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3) for t in (j / k for j in range(k))]
    return out + [P[-2]]

def tube(name, pts, r, m, group='Mechanical', n=20, step=.012, rib=0, every=4, mir=True, curved=True, cap=True, oval=1):
    """A pipe swept along a curve; rib makes it a hose with clamped rings; r may be a function of 0..1."""
    c = spline(pts, step) if curved else [Vector(p) for p in pts]; bm = bmesh.new(); R = []; u = None
    for i, p in enumerate(c):
        d = (c[min(i + 1, len(c) - 1)] - c[max(i - 1, 0)]).normalized()
        u = (d.cross(Vector((0, 0, 1))) if abs(d.z) < .95 else Vector((0, 1, 0))).normalized() if u is None else (u - d * u.dot(d)).normalized()
        v = d.cross(u); q = r(i / (len(c) - 1)) if callable(r) else r
        if rib and i % every == 0: q += rib
        R.append([bm.verts.new(p + (u * math.cos(2 * math.pi * k / n) * oval + v * math.sin(2 * math.pi * k / n)) * q) for k in range(n)])
    for a, b in zip(R, R[1:]):
        for k in range(n): bm.faces.new((a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]))
    if cap: bm.faces.new(R[0][::-1]); bm.faces.new(R[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = obj(name, bm, m, group, True, 40); return mirror(ob) if mir else ob

def rod(name, a, b, r, m, group='Mechanical', n=14, mir=True): return tube(name, [a, b], r, m, group, n, mir=mir, curved=False)

def lathe(name, prof, m, group='Wheels', seg=64, axis='y', sharp=32):
    """Turn a profile of (radius, along) round an axis, centred on the origin."""
    bm = bmesh.new(); R = []
    for k in range(seg):
        a = 2 * math.pi * k / seg; c, s = math.cos(a), math.sin(a)
        R.append([bm.verts.new((r * c, y, r * s) if axis == 'y' else (y, r * c, r * s)) for r, y in prof])
    for k in range(seg):
        a, b = R[k], R[(k + 1) % seg]
        for i in range(len(prof) - 1): bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return obj(name, bm, m, group, True, sharp)

def tree(*obs):
    """What the finished panels look like, for laying lines and fasteners on them."""
    dg = bpy.context.evaluated_depsgraph_get(); V, F = [], []
    for o in obs:
        for md in o.modifiers:
            if md.type == 'SUBSURF': md.levels = 3
        dg.update(); e = o.evaluated_get(dg); me = e.to_mesh(); k = len(V)
        V += [o.matrix_world @ v.co for v in me.vertices]; F += [[i + k for i in p.vertices] for p in me.polygons]; e.to_mesh_clear()
        for md in o.modifiers:
            if md.type == 'SUBSURF': md.levels = 2
    return BVHTree.FromPolygons(V, F)

AX = {'z': Vector((0, 0, 1)), 'y': Vector((0, 1, 0)), 'x': Vector((1, 0, 0)), '-x': Vector((-1, 0, 0)), '-z': Vector((0, 0, -1))}
def hit(t, p, up):
    d = AX[up]; q = warp(p); q = q + d * (3 - q.dot(d)); h = t.ray_cast(q, -d); return (h[0], h[1]) if h[0] else None

def seams(name, t, lines, up='z', w=.0045, m='Black', group='Details', step=.012, off=.0007, mir=True):
    """Shut lines laid on the panels, all in one object."""
    bm = bmesh.new()
    for L in lines:
        P = [Vector(p) for p in L]; pts = []
        for a, b in zip(P, P[1:]):
            k = max(1, int((b - a).length / step)); pts += [a.lerp(b, i / k) for i in range(k)]
        pts.append(P[-1]); H = [hit(t, p, up) for p in pts]; last = None
        for i, h in enumerate(H):
            n2 = H[i + 1] if i + 1 < len(H) else None; n1 = H[i - 1] if i else None
            ref = n2 or n1
            if not h or not ref or h[1].dot(AX[up]) < .08: last = None; continue
            d = (n2[0] - h[0]) if n2 else (h[0] - n1[0])
            if d.length > .1: last = None; continue
            s = d.cross(h[1]).normalized() * w / 2; o = h[0] + h[1] * off; v = (bm.verts.new(o + s), bm.verts.new(o - s))
            if last: bm.faces.new((last[0], v[0], v[1], last[1]))
            last = v
    ob = obj(name, bm, m, group, laid=True); return mirror(ob) if mir else ob

def bolts(name, t, pts, up='z', r=.0062, m='Dark metal', group='Details', mir=True):
    bm = bmesh.new()
    for p in pts:
        h = hit(t, p, up)
        if not h: continue
        n = h[1]; u = n.orthogonal().normalized(); v = n.cross(u)
        for rr, z0, z1 in ((r, -.002, .0016), (r * .5, .0016, .0004)):
            a = [bm.verts.new(h[0] + (u * math.cos(k * math.pi / 5) + v * math.sin(k * math.pi / 5)) * rr + n * z1) for k in range(10)]; bm.faces.new(a)
            if rr == r:
                b = [bm.verts.new(q.co - n * .004) for q in a]
                for k in range(10): bm.faces.new((b[k], b[(k + 1) % 10], a[(k + 1) % 10], a[k]))
    ob = obj(name, bm, m, group, laid=True); return mirror(ob) if mir else ob

def pod(name, c, size, m, group='Details', sq=2.6, tip=None, mir=True, n=28):
    """A smooth closed pod (mirror shells, housings): a squared-off ellipsoid; tip(u) moves and scales it along its width."""
    bm = bmesh.new(); R = []; f = lambda v: math.copysign(abs(v) ** (2 / sq), v)
    for i in range(1, 14):
        a = math.pi * i / 14; u = -math.cos(a); r = abs(math.sin(a)) ** (2 / sq); s, dx, dz = tip(u) if tip else (1, 0, 0)
        R.append([bm.verts.new((c[0] + dx + f(math.cos(t)) * r * s * size[0], c[1] + u * size[1], c[2] + dz + f(math.sin(t)) * r * s * size[2])) for t in [2 * math.pi * k / n for k in range(n)]])
    for p, q in zip(R, R[1:]):
        for k in range(n): bm.faces.new((p[k], p[(k + 1) % n], q[(k + 1) % n], q[k]))
    bm.faces.new(R[0]); bm.faces.new(R[-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); ob = obj(name, bm, m, group, True, 50); return mirror(ob) if mir else ob

def well(name, t, pts, m='Black', up='z', off=.0014, group='Details', r=.010, cell=.014):
    """A dark opening that follows the panel it sits on."""
    P = round_poly(pts, r) if r else pts; bm = bmesh.new(); f = bm.faces.new([bm.verts.new((*p, 0)) for p in P]); lo = [min(p[i] for p in P) for i in (0, 1)]; hi = [max(p[i] for p in P) for i in (0, 1)]
    for i in (0, 1):
        k = 1
        while lo[i] + k * cell < hi[i]:
            n = Vector((1 - i, i, 0)); bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=n * (lo[i] + k * cell), plane_no=n); k += 1
    dead = []
    for v in bm.verts:
        a, b = v.co.x, v.co.y; h = hit(t, (a, b, 0) if up in ('z', '-z') else (a, 0, b) if up == 'y' else (0, a, b), up)
        if h: v.co = h[0] + h[1] * off
        else: dead.append(v)
    bmesh.ops.delete(bm, geom=dead, context='VERTS'); return mirror(obj(name, bm, m, group, laid=True))

def round_poly(pts, r, n=5):
    out = []; m = len(pts)
    for i in range(m):
        p, a, b = Vector(pts[i]), Vector(pts[i - 1]), Vector(pts[(i + 1) % m]); u, v = a - p, b - p; d = min(r, u.length * .45, v.length * .45)
        s, e = p + u.normalized() * d, p + v.normalized() * d
        out += [tuple(s * (1 - t) ** 2 + p * 2 * t * (1 - t) + e * t * t) for t in (k / n for k in range(n + 1))]
    return out

def cutout(ob, name, pts, up, lo, hi, r=.015):
    """An opening cut through a panel by a hidden cutter, before its thickness is made."""
    ax = up; c = plate(name, round_poly(pts, r), ax, lo, hi, 'Black', 'Cutters', bevel=0, mir=False); c.hide_render = True; c.hide_viewport = False; c.display_type = 'WIRE'
    m = ob.modifiers.new('Opening ' + name, 'BOOLEAN'); m.object = c; m.solver = 'EXACT'; m.operation = 'DIFFERENCE'
    names = [q.name for q in ob.modifiers]; ob.modifiers.move(len(names) - 1, next((i for i, q in enumerate(ob.modifiers) if q.type == 'BEVEL'), len(names) - 1)); return c
