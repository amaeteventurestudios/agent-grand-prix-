# Builds the race boat: python build.py [--render PREFIX --views left34,front,...] [--samples N] [--set prop=v,...] [--save FILE.blend]
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
import hull, parts, rig
A = sys.argv; opt = lambda k, d=None: A[A.index(k) + 1] if k in A else d
reset(); materials(); B = hull.build(); parts.outside(B); parts.drive(); parts.cockpit(); parts.cradle(); C = rig.build()
for kv in (opt('--set', '') or '').split(','):
    if kv: k, v = kv.split('='); C[k] = float(v)
C.update_tag(); bpy.context.view_layer.update(); print('REPORT objects', len(bpy.data.objects))
if '--save' in A: bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(opt('--save')), compress=True)
if '--render' in A:
    import studio
    if 'under' in opt('--views', ''): COL['Stand'].hide_render = True
    studio.run(opt('--render'), opt('--views', 'left34').split(','), int(opt('--samples', 24)), opt('--size', '1254x706'))
