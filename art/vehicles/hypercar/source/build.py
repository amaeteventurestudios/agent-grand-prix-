# Builds the hypercar: python build.py [--render PREFIX --views side,top,...] [--samples N] [--save FILE.blend]
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
import body, details
A = sys.argv; opt = lambda k, d=None: A[A.index(k) + 1] if k in A else d
reset(); materials(); B = body.build(); W = details.wheels(); details.front_end(B); details.flank_pipes(); details.mirrors(); details.tail(); details.body_details(B); details.underbody(); details.suspension(W)
if os.path.exists(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'cockpit.py')): import cockpit; cockpit.build(B, W)
import rig; C = rig.build(W)
for kv in (opt('--set', '') or '').split(','):
    if kv: k, v = kv.split('='); C[k] = float(v)
C.update_tag(); bpy.context.view_layer.update()
def tris():
    dg = bpy.context.evaluated_depsgraph_get(); n = 0
    for o in bpy.data.objects:
        if o.type == 'MESH' and not o.hide_render: e = o.evaluated_get(dg); me = e.to_mesh(); n += sum(len(p.vertices) - 2 for p in me.polygons); e.to_mesh_clear()
    return n
print('REPORT objects', len(bpy.data.objects), 'triangles in view', tris())
if '--save' in A: bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(opt('--save')), compress=True)
if '--render' in A:
    import studio; studio.run(opt('--render'), opt('--views', 'side').split(','), int(opt('--samples', 24)), opt('--size', '1254x706'))
