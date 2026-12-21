"""Ashvale rigging and animation (Blender 5.x, by script).

    python3 blender/ashvale_rig.py preview   # animated preview GIF of every animation
    python3 blender/ashvale_rig.py export    # skinned, animated .glb files into assets/models

Low-poly characters use near-rigid skinning (each vertex follows its nearest one or two bones),
like old-school games. Animations are hand-keyed poses with simple easing.
Blender: Z up, character faces -Y. Bone local X: negative swings a hanging limb forward.
"""
import bpy, bmesh, math, random, sys, os, colorsys
from mathutils import Vector, Matrix, Euler
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import ashvale_classic as C
import ashvale_heroes as Hh
from ashvale_heroes import Sculpt, hexrgb, srgb2lin, vc_material

R = random.Random(9)
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = math.radians

# ---------------------------------------------------------------- skeleton (matches heroes.body_spec)
def bone_table(k, female=False):
    sh = .2 if not female else .18
    B = {'hips': ((0, 0, .98), (0, 0, 1.08), None), 'spine': ((0, 0, 1.08), (0, 0, 1.22), 'hips'), 'chest': ((0, 0, 1.22), (0, 0, 1.44), 'spine'),
         'neck': ((0, 0, 1.44), (0, 0, 1.53), 'chest'), 'head': ((0, 0, 1.53), (0, 0, 1.76), 'neck')}
    for side, s in (('L', 1), ('R', -1)):
        B['thigh.' + side] = ((s*.095, 0, .95), (s*.105, 0, .5), 'hips')
        B['shin.' + side] = ((s*.105, 0, .5), (s*.11, .015, .075), 'thigh.' + side)
        B['foot.' + side] = ((s*.11, .015, .075), (s*.11, -.13, .05), 'shin.' + side)
        B['upper_arm.' + side] = ((s*sh, 0, 1.43), (s*(sh + .055), 0, 1.12), 'chest')
        B['forearm.' + side] = ((s*(sh + .055), 0, 1.12), (s*(sh + .085), -.02, .83), 'upper_arm.' + side)
        B['hand.' + side] = ((s*(sh + .085), -.02, .83), (s*(sh + .09), -.035, .7), 'forearm.' + side)
    return {n: (Vector(h) * k, Vector(t) * k, p) for n, (h, t, p) in B.items()}

def seg_dist(p, a, b):
    ab = b - a; t = max(0, min(1, (p - a).dot(ab) / max(1e-9, ab.length_squared))); return (p - (a + ab * t)).length

# ---------------------------------------------------------------- build a skinned character
def build_rigged(c, name):
    """Build the character's parts (see heroes.character) and keep each vertex's bone hint."""
    items = []
    orig_build = Hh.build
    Hh.build = lambda nm, its: items.extend(its) or None
    try: Hh.character(dict(c, axe=False))
    finally: Hh.build = orig_build
    k = c.get('H', 1.6) / 1.75
    bm = bmesh.new(); cols = []; hint = {}
    def add_face(verts, col, jit):
        try: f = bm.faces.new(verts)
        except ValueError: return
        h, l, s = colorsys.rgb_to_hls(*hexrgb(col)); l = max(0, min(1, l + R.uniform(-jit, jit) * (.6 + l)))
        cols.append((f, colorsys.hls_to_rgb(h, l, s)))
    for it in items:
        bone = getattr(it, 'bone', None)
        if bone == 'prop': continue
        if isinstance(it, Sculpt):
            o = it.obj; me = o.data; mw = o.matrix_world
            vm = [bm.verts.new(mw @ v.co) for v in me.vertices]
            for v in vm: hint[v] = bone
            for p in me.polygons: add_face([vm[i] for i in p.vertices], it.colfn(mw @ p.center), it.jit)
            bpy.data.objects.remove(o)
        else:
            sub = bmesh.new(); it.build(sub); sub.transform(it.mw); m = {v: bm.verts.new(v.co) for v in sub.verts}
            for v in m.values(): hint[v] = bone
            for f in sub.faces: add_face([m[v] for v in f.verts], it.col, it.jit)
            sub.free()
    bm.verts.index_update(); bm.faces.index_update()
    vhint = [hint.get(v) for v in bm.verts]; fc = {f.index: col for f, col in cols}
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
    for p in me.polygons:
        col = fc.get(p.index, (1, 0, 1)); p.use_smooth = False
        for li in p.loop_indices: ca.data[li].color = (srgb2lin(col[0]), srgb2lin(col[1]), srgb2lin(col[2]), 1)
    me.materials.append(vc_material())
    mesh = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(mesh)
    # armature
    bones = bone_table(k, c.get('female'))
    ad = bpy.data.armatures.new(name + '_rig'); arm = bpy.data.objects.new(name + '_rig', ad); bpy.context.scene.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm; bpy.ops.object.mode_set(mode='EDIT')
    for n, (h, t, p) in bones.items():
        eb = ad.edit_bones.new(n); eb.head, eb.tail = h, t; eb.roll = 0
    for n, (h, t, p) in bones.items():
        if p: ad.edit_bones[n].parent = ad.edit_bones[p]; ad.edit_bones[n].use_connect = False
    bpy.ops.object.mode_set(mode='OBJECT')
    # weights: hinted parts follow one bone; the rest blend their two nearest bones (arms/legs only near joints)
    groups = {n: mesh.vertex_groups.new(name=n) for n in bones}
    body_bones = [n for n in bones if n not in ('head', 'neck')]
    for v in me.vertices:
        hb = vhint[v.index]
        if hb in bones: groups[hb].add([v.index], 1.0, 'REPLACE'); continue
        p = v.co; ds = sorted((seg_dist(p, bones[n][0], bones[n][1]), n) for n in (bones if p.z > 1.47 * k else body_bones))
        (d1, n1), (d2, n2) = ds[0], ds[1]
        w1 = 1 / (d1 ** 4 + 1e-12); w2 = 1 / (d2 ** 4 + 1e-12); tot = w1 + w2
        if d2 - d1 > .04 * k: groups[n1].add([v.index], 1.0, 'REPLACE')
        else: groups[n1].add([v.index], w1 / tot, 'REPLACE'); groups[n2].add([v.index], w2 / tot, 'REPLACE')
    mod = mesh.modifiers.new('rig', 'ARMATURE'); mod.object = arm; mesh.parent = arm
    for pb in arm.pose.bones: pb.rotation_mode = 'XYZ'
    return arm, mesh, k

# ---------------------------------------------------------------- props (separate meshes; the game attaches them to hand.R)
def prop(kind):
    P = []
    if kind == 'axe':  # blade edge points along prop +Z, parallel to the handle (prop -Y)
        P += [C.limb('#6a4a2c', (0, .2, -.005), (0, -.64, .0), .017, .014, seg=6),
              C.poly('#8e9094', [(.045, .015), (.055, .08), (.085, .145), (-.085, .145), (-.06, .08), (-.035, .015)], .018, .05, loc=(0, -.58, 0), rot=(0, 0, math.pi/2)),
              C.box('#4a3a2a', (0, -.58, -.01), (.034, .07, .05))]
    elif kind == 'pickaxe':
        P += [C.limb('#6a4a2c', (0, .19, -.005), (0, -.55, 0), .018, .015, seg=6),
              C.limb('#8e9094', (0, -.52, 0), (0, -.5, .2), .02, .004, seg=5), C.limb('#8e9094', (0, -.52, 0), (0, -.5, -.2), .02, .004, seg=5), C.box('#4a3a2a', (0, -.52, 0), (.035, .04, .05))]
    elif kind == 'net':
        P += [C.limb('#6a4a2c', (0, 0, -.06), (0, -.5, .05), .014, .012, seg=6), C.cyl('#b8a880', (0, -.6, .06), .12, .12, .02, seg=10, rot=(D(80), 0, 0)),
              C.cyl('#c8bc98', (0, -.6, -.04), .11, .03, .18, seg=8, jit=.1)]
    elif kind == 'rod':
        P += [C.limb('#7a5a32', (0, 0, -.1), (0, -1.1, .6), .016, .006, seg=5), C.cyl('#555555', (0, -.05, .0), .03, .03, .03, seg=8, rot=(0, D(90), 0))]
    elif kind == 'pan':
        P += [C.limb('#3a3a3c', (0, 0, 0), (0, -.25, .0), .012, .012, seg=5), C.cyl('#2e2e30', (0, -.38, .0), .13, .11, .04, seg=10), C.cyl('#c8784a', (0, -.38, .02), .09, .09, .01, seg=8)]
    elif kind == 'pot':
        P += [C.cyl('#7a5a32', (0, -.28, -.05), .16, .16, .34, seg=8, rot=(0, D(90), 0), jit=.1), C.box('#5a4026', (0, -.28, -.2), (.34, .3, .03)), C.limb('#c8b890', (0, -.06, 0), (0, -.22, .1), .008, .008, seg=4)]
    elif kind == 'hammer':  # striking face along prop +Z
        P += [C.limb('#6a4a2c', (0, .03, 0), (0, -.32, 0), .013, .012, seg=6), C.box('#4a4b4f', (0, -.3, .0), (.05, .05, .13), jit=.02),
              C.box('#5a5c60', (0, -.3, .07), (.055, .055, .02), jit=0)]
    elif kind == 'knife':
        P += [C.box('#4a3020', (0, -.02, 0), (.025, .1, .03), jit=0), C.poly('#c8c8cc', [(-.02, 0), (.0, .1), (.02, 0)], .006, 0, loc=(0, -.07, 0), rot=(D(-90), 0, 0))]
    elif kind == 'tinderbox':
        P += [C.box('#5a4a3a', (0, -.04, 0), (.06, .04, .04))]
    return C.model('prop_' + kind, P)

def attach(obj, arm, bone):
    """Glue a prop to a bone at the rest pose (Child Of constraint, for preview renders)."""
    pb = arm.pose.bones[bone]; bpy.context.view_layer.update()
    tail = arm.matrix_world @ pb.bone.tail_local          # rest pose, not the current animated pose
    obj.matrix_world = Matrix.Translation(tail) @ arm.matrix_world.to_3x3().to_4x4() @ obj.matrix_world
    con = obj.constraints.new('CHILD_OF'); con.target = arm; con.subtarget = bone
    con.inverse_matrix = (arm.matrix_world @ pb.bone.matrix_local).inverted()
    return obj

# ---------------------------------------------------------------- animation library
# each pose: {bone: (x, y, z) degrees}; root height offset via 'hips' location z (metres) under key '_z'
def P(**kw): return kw

def mirror(pose):
    out = {}
    for b, v in pose.items():
        if b.endswith('.L'): out[b[:-2] + '.R'] = (v[0], -v[1], -v[2])
        elif b.endswith('.R'): out[b[:-2] + '.L'] = (v[0], -v[1], -v[2])
        else: out[b] = v
    return out

def ANIMS():
    # arms hang close to the body: upper arms in against the ribs, elbows soft, forearms angled back in toward the thighs
    relax = {'upper_arm.L': (4, 0, 3), 'upper_arm.R': (4, 0, -3), 'forearm.L': (-14, 0, 7), 'forearm.R': (-14, 0, -7),
             'hand.L': (6, 0, 4), 'hand.R': (6, 0, -4)}
    # jog (14 frames): contact, down (weight absorbed), push-off, flight; mirrored for the other foot.
    # Arms swing opposite the legs with bent elbows; shoulders counter-twist (Y) a little. No sideways lean.
    jc = {'thigh.L': (-26, 0, -2), 'shin.L': (10, 0, 0), 'foot.L': (6, 0, 0), 'thigh.R': (20, 0, 2), 'shin.R': (48, 0, 0), 'foot.R': (-8, 0, 0),
          'upper_arm.L': (26, 0, -9), 'forearm.L': (-55, 0, 0), 'upper_arm.R': (-22, 0, 9), 'forearm.R': (-70, 0, 0), 'hand.L': (10, 0, 0), 'hand.R': (10, 0, 0),
          'hips': (0, -4, 0), 'spine': (10, 3, 0), 'chest': (4, 4, 0), 'head': (-6, -5, 0), '_z': -.012}
    jd = {'thigh.L': (-10, 0, -2), 'shin.L': (28, 0, 0), 'foot.L': (-12, 0, 0), 'thigh.R': (-16, 0, 2), 'shin.R': (95, 0, 0), 'foot.R': (-10, 0, 0),
          'upper_arm.L': (10, 0, -9), 'forearm.L': (-60, 0, 0), 'upper_arm.R': (-8, 0, 9), 'forearm.R': (-72, 0, 0), 'hand.L': (10, 0, 0), 'hand.R': (10, 0, 0),
          'hips': (0, -1, 0), 'spine': (12, 1, 0), 'chest': (4, 1, 0), 'head': (-7, -1, 0), '_z': -.032}
    jp = {'thigh.L': (16, 0, -2), 'shin.L': (16, 0, 0), 'foot.L': (-24, 0, 0), 'thigh.R': (-36, 0, 2), 'shin.R': (60, 0, 0), 'foot.R': (0, 0, 0),
          'upper_arm.L': (-18, 0, -9), 'forearm.L': (-72, 0, 0), 'upper_arm.R': (14, 0, 9), 'forearm.R': (-60, 0, 0), 'hand.L': (10, 0, 0), 'hand.R': (10, 0, 0),
          'hips': (0, 3, 0), 'spine': (11, -2, 0), 'chest': (4, -3, 0), 'head': (-7, 4, 0), '_z': .0}
    jf = dict(mirror(jc), **{'thigh.R': (-30, 0, 2), 'shin.R': (30, 0, 0), 'foot.R': (4, 0, 0), 'thigh.L': (24, 0, -2), 'shin.L': (55, 0, 0), '_z': .028})
    A = {}
    def rx(**kw): return dict(relax, **{k.replace('_L', '.L').replace('_R', '.R'): v for k, v in kw.items()})
    A['idle'] = (72, [(0, rx(hips=(0, 0, 0), chest=(0, 0, 0), head=(0, 0, 0))),
                      (24, rx(hips=(0, 2, 0), spine=(0, -2, 0), chest=(-1, 0, 0), head=(2, 6, 0), upper_arm_L=(6, 0, 2), upper_arm_R=(2, 0, -4))),
                      (48, rx(hips=(0, -2, 0), spine=(0, 2, 0), chest=(-1, 0, 0), head=(0, -5, 0), upper_arm_L=(2, 0, 4), upper_arm_R=(6, 0, -2))),
                      (72, rx(hips=(0, 0, 0), chest=(0, 0, 0), head=(0, 0, 0)))])
    # stroll: an unhurried walk used for auto-travel (24 frames)
    wc_ = {'thigh.L': (-22, 0, -2), 'shin.L': (4, 0, 0), 'foot.L': (12, 0, 0), 'thigh.R': (16, 0, 2), 'shin.R': (18, 0, 0), 'foot.R': (-14, 0, 0),
           'upper_arm.L': (14, 0, 3), 'forearm.L': (-12, 0, 7), 'upper_arm.R': (-16, 0, -3), 'forearm.R': (-22, 0, -7), 'hand.L': (6, 0, 4), 'hand.R': (6, 0, -4),
           'hips': (0, -4, 0), 'spine': (3, 2, 0), 'chest': (1, 3, 0), 'head': (-2, -4, 0), '_z': -.012}
    wd_ = dict(wc_, **{'thigh.L': (-12, 0, -2), 'shin.L': (14, 0, 0), 'foot.L': (-2, 0, 0), 'thigh.R': (8, 0, 2), 'shin.R': (34, 0, 0), 'foot.R': (-18, 0, 0), '_z': -.02})
    wp_ = {'thigh.L': (2, 0, -2), 'shin.L': (6, 0, 0), 'foot.L': (-6, 0, 0), 'thigh.R': (-16, 0, 2), 'shin.R': (50, 0, 0), 'foot.R': (-12, 0, 0),
           'upper_arm.L': (2, 0, 3), 'forearm.L': (-14, 0, 7), 'upper_arm.R': (-2, 0, -3), 'forearm.R': (-16, 0, -7), 'hand.L': (6, 0, 4), 'hand.R': (6, 0, -4),
           'hips': (0, 0, 0), 'spine': (3, 0, 0), 'chest': (1, 0, 0), 'head': (-2, 0, 0), '_z': .008}
    A['stroll'] = (24, [(0, wc_), (3, wd_), (6, wp_), (12, mirror(wc_)), (15, mirror(wd_)), (18, mirror(wp_)), (24, wc_)])
    # fletch: whittling at waist height, head down, knife hand drawing strokes along the work
    fl_ = {'upper_arm.L': (-26, 0, -4), 'forearm.L': (-78, 0, 24), 'hand.L': (0, 0, 10), 'upper_arm.R': (-22, 0, 10), 'forearm.R': (-80, 0, -26), 'hand.R': (-10, 0, 0),
           'spine': (8, 0, 0), 'chest': (4, 0, 0), 'head': (20, 0, 0), 'thigh.L': (-4, 0, -3), 'thigh.R': (2, 0, 3)}
    fl2 = dict(fl_, **{'upper_arm.R': (-30, 0, 14), 'forearm.R': (-66, 0, -34), 'hand.R': (16, 0, 0)})
    A['fletch'] = (24, [(0, fl_), (6, fl2), (10, fl_), (16, fl2), (20, fl_), (24, fl_)])
    A['walk'] = (14, [(0, jc), (2, jd), (4, jp), (5, jf), (7, mirror(jc)), (9, mirror(jd)), (11, mirror(jp)), (12, mirror(jf)), (14, jc)])
    fa = {'upper_arm.R': (-62, 0, 6), 'forearm.R': (-30, 0, 0), 'hand.R': (95, 0, 0), 'upper_arm.L': (-48, 0, -20), 'forearm.L': (-50, 0, 0), 'spine': (8, 0, 0), 'chest': (6, 0, 0), 'head': (8, 0, 0),
          'thigh.L': (-10, 0, 0), 'shin.L': (12, 0, 0), 'thigh.R': (6, 0, 0), 'shin.R': (6, 0, 0)}
    fb = dict(fa, **{'upper_arm.R': (-54, 0, 6), 'hand.R': (105, 0, 0), 'upper_arm.L': (-40, 0, -20), 'spine': (12, 0, 0)})
    fscoop = dict(fa, **{'upper_arm.R': (-68, 0, 6), 'hand.R': (88, 0, 0), 'spine': (2, 0, 0), 'chest': (0, 0, 0)})
    A['fish'] = (60, [(0, fa), (18, fb), (34, fa), (44, fscoop), (52, fscoop), (60, fa)])
    ca = {'upper_arm.R': (-52, 0, 10), 'forearm.R': (-48, 0, 0), 'hand.R': (62, 0, 0), 'upper_arm.L': (-40, 0, -14), 'forearm.L': (-60, 0, 0), 'spine': (14, 0, 0), 'chest': (8, 0, 0), 'head': (16, 0, 0),
          'thigh.L': (-22, 0, 0), 'shin.L': (30, 0, 0), 'thigh.R': (-22, 0, 0), 'shin.R': (30, 0, 0), '_z': -.04}
    cb = dict(ca, **{'upper_arm.R': (-46, 0, 14), 'forearm.R': (-54, 0, 0), 'hand.R': (68, 0, 0)})
    flip = dict(ca, **{'upper_arm.R': (-66, 0, 10), 'forearm.R': (-62, 0, 0), 'hand.R': (50, 0, 0), 'head': (8, 0, 0)})
    A['cook'] = (36, [(0, ca), (6, cb), (12, ca), (18, cb), (24, flip), (28, ca), (36, ca)])
    ka = {'thigh.L': (-85, 0, 0), 'shin.L': (82, 0, 0), 'foot.L': (4, 0, 0), 'thigh.R': (-8, 0, 0), 'shin.R': (96, 0, 0), 'foot.R': (-40, 0, 0),
          'spine': (14, 0, 0), 'chest': (10, 0, 0), 'head': (18, 0, 0), 'upper_arm.R': (-46, 0, 8), 'forearm.R': (-56, 0, 0), 'upper_arm.L': (-46, 0, -8), 'forearm.L': (-56, 0, 0), '_z': -.44}
    kb = dict(ka, **{'upper_arm.R': (-30, 0, 2), 'forearm.R': (-40, 0, 0), 'upper_arm.L': (-50, 0, -10)})
    A['firemaking'] = (24, [(0, ka), (4, kb), (8, ka), (12, kb), (24, ka)])
    return A

def apply_anim(arm, k, name, length, keys):
    """Create an action from key poses; un-keyed bones return to rest."""
    act = bpy.data.actions.new(name); act.use_fake_user = True
    arm.animation_data_create(); arm.animation_data.action = act
    allb = set(b for _, pose in keys for b in pose if b != '_z') | {'hips'}
    for f, pose in keys:
        for b in allb:
            pb = arm.pose.bones[b]; x, y, z = pose.get(b, (0, 0, 0)); pb.rotation_euler = (D(x), D(y), D(z))
            pb.keyframe_insert('rotation_euler', frame=f + 1)
        hz = pose.get('_z', 0.0) * k
        arm.pose.bones['hips'].location = (0, hz, 0)  # bone-local Y is world up for the vertical hips bone
        arm.pose.bones['hips'].keyframe_insert('location', frame=f + 1)
    return act

# ---------------------------------------------------------------- tool animations (two-handed swings)
# Each key: (frame, body pose, grip, head, edge). grip = right hand on the handle, head = where the tool head goes,
# edge = which way the blade or pick points (prop +Z). Blender units for the adventurer (faces -Y, k ~ .91).
# The right hand is solved to hold the tool there (IK with rotation), the left hand grips further up the handle.
V = Vector
LEGS_A = {'thigh.L': (-14, 0, 0), 'shin.L': (12, 0, 0), 'foot.L': (2, 0, 0), 'thigh.R': (10, 0, 0), 'shin.R': (10, 0, 0), 'foot.R': (-6, 0, 0)}
def TOOL_ANIMS():
    T = {}
    seed_up = {'upper_arm.R': (-150, 0, 10), 'forearm.R': (-40, 0, 0), 'upper_arm.L': (-150, 0, -10), 'forearm.L': (-40, 0, 0)}
    seed_fwd = {'upper_arm.R': (-60, 0, 8), 'forearm.R': (-20, 0, 0), 'upper_arm.L': (-60, 0, -8), 'forearm.L': (-20, 0, 0)}
    seed_side = {'upper_arm.R': (-70, 0, 30), 'forearm.R': (-70, 0, 0), 'upper_arm.L': (-70, 0, -10), 'forearm.L': (-80, 0, 0)}
    # felling: a level swing from over the right shoulder into the side of the trunk at the cut height
    # (game cuts at y .48 = ~.57 here; trunk centre ~1.18 in front, so its face is at ~1.0)
    bend = {'thigh.L': (-24, 0, -4), 'shin.L': (30, 0, 0), 'foot.L': (-8, 0, 0), 'thigh.R': (2, 0, 5), 'shin.R': (24, 0, 0), 'foot.R': (-16, 0, 0)}
    low = {'thigh.L': (-30, 0, -4), 'shin.L': (40, 0, 0), 'foot.L': (-12, 0, 0), 'thigh.R': (4, 0, 5), 'shin.R': (32, 0, 0), 'foot.R': (-22, 0, 0)}
    wind = dict(bend, **seed_side, spine=(8, -24, 0), chest=(2, -20, 0), neck=(0, 14, 0), head=(4, 18, 0), _z=-.045)
    wind2 = dict(wind, spine=(7, -30, 0), chest=(0, -24, 0), neck=(0, 18, 0), head=(4, 22, 0))
    hit = dict(low, **seed_fwd, spine=(18, 7, 0), chest=(6, 6, 0), neck=(0, -6, 0), head=(6, -6, 0), _z=-.075)
    stuck = dict(hit, spine=(19, 8, 0), chest=(7, 7, 0))
    swing = dict(low, **seed_fwd, spine=(13, 0, 0), chest=(4, 0, 0), neck=(0, 2, 0), head=(4, 2, 0), _z=-.065)
    back = dict(bend, **seed_side, spine=(10, -8, 0), chest=(2, -8, 0), neck=(0, 6, 0), head=(2, 6, 0), _z=-.05)
    T['chop'] = (29, 'axe', [
        (0, wind, V((-.36, -.14, 1.05)), V((-.62, .30, 1.12)), V((.35, -1, 0))),
        (9, wind2, V((-.38, -.10, 1.07)), V((-.64, .36, 1.14)), V((.4, -1, 0))),
        (12, swing, V((-.30, -.36, .82)), V((-.82, -.62, .72)), V((.8, -.6, 0))),
        (14, hit, V((-.07, -.43, .72)), V((-.14, -1.00, .57)), V((.6, -.8, 0))),
        (17, stuck, V((-.07, -.44, .71)), V((-.13, -1.01, .56)), V((.6, -.8, 0))),
        (20, dict(back, spine=(14, 4, 0), chest=(4, 4, 0), _z=-.065), V((-.24, -.46, .84)), V((-.70, -.66, .92)), V((.4, -1, .1))),
        (24, back, V((-.32, -.30, .98)), V((-.70, .02, 1.10)), V((.3, -1, .1))),
        (29, wind, V((-.36, -.14, 1.05)), V((-.62, .30, 1.12)), V((.35, -1, 0)))])
    # overhead two-handed swings: bucking a felled trunk (low, ~1 in front) and mining (rock face, ~.8 in front)
    def overhead(target, low):
        def lg(fl, fr, kl, kr): return {'thigh.L': (fl, 0, -5), 'shin.L': (kl, 0, 0), 'foot.L': (-fl - kl * .2 + 4, 0, 0), 'thigh.R': (fr, 0, 5), 'shin.R': (kr, 0, 0), 'foot.R': (-fr - kr * .6, 0, 0)}
        stand = lg(-16, 8, 16, 14); crouch = lg(-30, -4, 42, 36)
        top = dict(stand, **seed_up, spine=(-5, 0, 0), chest=(-6, 0, 0), head=(2, 0, 0))
        cock = dict(top, spine=(-8, 0, 0), chest=(-9, 0, 0), head=(4, 0, 0), _z=.005)
        mid = dict(lg(-22, 2, 26, 22), **seed_up, spine=(6, 0, 0), chest=(2, 0, 0), head=(-2, 0, 0), _z=-.03)
        strike = dict(crouch, **seed_fwd, spine=(20 + low * 6, 0, 0), chest=(9 + low * 3, 0, 0), head=(-16, 0, 0), _z=-.07 - low * .02)
        hold = dict(strike, spine=(22 + low * 6, 0, 0))
        rise = dict(lg(-24, 0, 30, 26), **seed_fwd, spine=(10, 0, 0), chest=(4, 0, 0), head=(-8, 0, 0), _z=-.04)
        g_hit = V((-.05, -.42 - low * .08, .80 - low * .08)); x = -.06
        def at(gy, gz, dy, dz):  # grip position and handle direction in the swing plane
            d = V((0, dy, dz)).normalized(); g = V((x, gy, gz)); return g, g + d * .5, V((0, -d.z, d.y))
        dh = (target - g_hit).normalized(); e_hit = V((0, -dh.z, dh.y))
        return [(0, top, *at(-.04, 1.77, .9, -.04)),
                (8, cock, *at(-.01, 1.83, .9, -.18)),
                (11, mid, *at(-.22, 1.80, .55, .6)),
                (12, mid, *at(-.40, 1.58, -.15, 1)),
                (13, strike, *at(-.50, 1.20, -1, .2)),
                (14, strike, g_hit, target, e_hit),
                (17, hold, g_hit + V((0, -.01, -.01)), target + V((0, -.01, -.01)), e_hit),
                (20, rise, *at(-.44, 1.0, -.6, .55)),
                (23, rise, *at(-.30, 1.40, -.1, 1)),
                (26, top, *at(-.15, 1.66, .5, .65)),
                (29, top, *at(-.04, 1.77, .9, -.04))]
    T['buck'] = (29, 'axe', overhead(V((-.05, -.98, .36)), 1))
    # smithing: one-handed hammer blows on an anvil face ~.7 up and ~.8 in front (the game steps the player in a little); left hand steadies the work with tongs
    sm = {'thigh.L': (-16, 0, -5), 'shin.L': (18, 0, 0), 'foot.L': (-2, 0, 0), 'thigh.R': (6, 0, 5), 'shin.R': (14, 0, 0), 'foot.R': (-10, 0, 0),
          'upper_arm.L': (-34, 0, -2), 'forearm.L': (-58, 0, 14), 'hand.L': (14, 0, 0), 'upper_arm.R': (-120, 0, 12), 'forearm.R': (-60, 0, 0)}
    s_up = dict(sm, spine=(10, -4, 0), chest=(4, -6, 0), head=(14, 6, 0), _z=-.03)
    s_hit = dict(sm, spine=(17, 2, 0), chest=(7, 2, 0), head=(12, 0, 0), _z=-.05, **{'upper_arm.R': (-60, 0, 8), 'forearm.R': (-30, 0, 0)})
    def hm(gy, gz, dy, dz):
        d = V((0, dy, dz)).normalized(); g = V((-.16, gy, gz)); return g, g + d * .3, V((0, -d.z, d.y))
    T['smith'] = (29, 'hammer', [(0, s_up, *hm(-.36, 1.24, .45, .9)), (8, s_up, *hm(-.34, 1.30, .35, .95)),
                                 (11, s_hit, *hm(-.48, 1.08, -.6, .5)), (13, s_hit, *hm(-.52, .86, -.95, -.22)),
                                 (16, s_hit, *hm(-.50, .94, -.85, .3)), (22, s_up, *hm(-.40, 1.16, -.1, 1)), (29, s_up, *hm(-.36, 1.24, .45, .9))])
    # smelting: shovel ore into the furnace mouth (no tool), reuse cook-like reach

    T['mine'] = (29, 'pickaxe', overhead(V((-.05, -.80, .44)), 0))
    return T

TOOL_LEN = {'hammer': .3, 'axe': .58, 'pickaxe': .52}
GRIP2 = {'axe': V((0, .16, -.005)), 'pickaxe': V((0, .15, -.005))}  # left hand at the butt, prop local (right hand is at 0)

def tool_matrix(grip, head, edge):
    u = (head - grip).normalized(); e = (edge - u * edge.dot(u)).normalized()
    Y = -u; Z = e; X = Y.cross(Z)
    M = Matrix((X, Y, Z)).transposed().to_4x4(); M.translation = grip; return M

def apply_tool_anim(arm, k, name, length, tool, keys):
    """Key the body, key the tool's path, let IK put both hands on it, then bake to bone rotations."""
    apply_anim(arm, k, name, length, [(f, pose) for f, pose, *_ in keys])
    sc = bpy.context.scene; arm.data.pose_position = 'POSE'
    hb = arm.data.bones['hand.R']; Mh = hb.matrix_local; Tt = Matrix.Translation(hb.tail_local); L = hb.length
    rel = Tt.inverted() @ Mh @ Matrix.Translation((0, L, 0))       # tool frame -> hand tail frame
    tR = bpy.data.objects.new('ikR', None); sc.collection.objects.link(tR); tR.rotation_mode = 'QUATERNION'
    tL = bpy.data.objects.new('ikL', None); sc.collection.objects.link(tL); tL.parent = tR
    tL.matrix_parent_inverse = Matrix.Identity(4); tL.location = rel.inverted() @ (GRIP2.get(tool) or V((0, 0, 0)))
    prev = None
    for f, pose, grip, head, edge in keys:
        M = arm.matrix_world @ tool_matrix(grip, grip + (head - grip).normalized() * TOOL_LEN[tool], edge) @ rel
        loc, q, _ = M.decompose()
        if prev is not None and q.dot(prev) < 0: q = -q
        prev = q; tR.location = loc; tR.rotation_quaternion = q
        tR.keyframe_insert('location', frame=f + 1); tR.keyframe_insert('rotation_quaternion', frame=f + 1)
    ikr = arm.pose.bones['hand.R'].constraints.new('IK'); ikr.target = tR; ikr.chain_count = 3; ikr.use_rotation = True; ikr.orient_weight = 1.0
    if GRIP2.get(tool) is not None: ikl = arm.pose.bones['forearm.L'].constraints.new('IK'); ikl.target = tL; ikl.chain_count = 2
    for o in sc.objects: o.select_set(o == arm)
    bpy.context.view_layer.objects.active = arm; bpy.ops.object.mode_set(mode='POSE')
    bpy.ops.pose.select_all(action='SELECT')
    bpy.ops.nla.bake(frame_start=1, frame_end=length + 1, only_selected=True, visual_keying=True, clear_constraints=True,
                     use_current_action=True, bake_types={'POSE'})
    bpy.ops.object.mode_set(mode='OBJECT')
    for o in (tL, tR): bpy.data.objects.remove(o)
    act = arm.animation_data.action; act.name = name; act.use_fake_user = True
    return act

def all_anims(arm, k, names=None):
    A = ANIMS(); T = TOOL_ANIMS()
    for nm, (L, keys) in A.items():
        if names is None or nm in names: apply_anim(arm, k, nm, L, keys)
    for nm, (L, tool, keys) in T.items():
        if names is None or nm in names: apply_tool_anim(arm, k, nm, L, tool, keys)

# ---------------------------------------------------------------- preview
def preview(out_gif):
    from PIL import Image, ImageDraw, ImageFont
    names = ['idle', 'walk', 'chop', 'buck', 'mine', 'fish', 'cook', 'firemaking']
    labels = {'walk': 'Run', 'chop': 'Fell', 'buck': 'Chop up'}
    tools = {'chop': 'axe', 'buck': 'axe', 'mine': 'pickaxe', 'fish': 'net', 'cook': 'pan', 'firemaking': 'tinderbox'}
    frames_dir = '/tmp/ashvale-anim'; os.makedirs(frames_dir, exist_ok=True)
    A = dict(ANIMS()); A.update({n: (L, keys) for n, (L, t, keys) in TOOL_ANIMS().items()}); FR = 12  # frames per animation in the preview
    for nm in names:
        C.reset(); Hh.light(); C.terrain(4)
        arm, mesh, k = build_rigged(Hh.ADVENTURER, 'adv'); arm.rotation_euler = (0, 0, D(-10))
        all_anims(arm, k, [nm]); L = A[nm][0]; arm.animation_data.action = bpy.data.actions[nm]
        if nm == 'chop': C.model('trunk', [C.cyl('#6b4423', (0, -1.18, .9), .15, .15, 1.8, seg=8)])
        if nm == 'buck': C.model('log', [C.cyl('#6b4423', (0, -1.18, .18), .16, .16, 2.4, seg=8, rot=(0, math.pi/2, 0))])
        if nm == 'mine': C.model('rock', [C.ico('#7a7570', (0, -1.15, .28), (.45, .45, .34), 1)])
        if nm in tools:
            pr = prop(tools[nm]); attach(pr, arm, 'hand.R')
        if nm == 'firemaking':
            lg = C.model('logs', [C.limb('#5a3a22', (-.2, -.55, .05), (.2, -.45, .05), .045, .045, seg=6), C.limb('#4a3020', (-.15, -.4, .1), (.15, -.62, .1), .04, .04, seg=6)]); lg.parent = None
            lg.location = (0, 0, 0); lg.rotation_euler = (0, 0, D(-10))
        C.camera((2.6, -2.6, 1.5), (0, -.35, .8), 45)
        s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = 8; s.cycles.max_bounces = 1; s.view_settings.view_transform = 'Standard'
        try: s.cycles.use_denoising = True
        except Exception: pass
        s.render.resolution_x = s.render.resolution_y = 360
        for i in range(FR):
            s.frame_set(1 + round(i * L / FR)); s.render.filepath = f'{frames_dir}/{nm}_{i:02d}.png'; bpy.ops.render.render(write_still=True)
        print('anim done', nm, flush=True)
    # grid gif: 4 x 2, labelled
    cell = 360; W, H = cell * 4, cell * 2
    try: font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 22)
    except Exception: font = ImageFont.load_default()
    frames = []
    for i in range(FR):
        g = Image.new('RGB', (W, H), (40, 34, 28))
        for n, nm in enumerate(names):
            im = Image.open(f'{frames_dir}/{nm}_{i:02d}.png').convert('RGB'); x, y = (n % 4) * cell, (n // 4) * cell
            g.paste(im, (x, y)); d = ImageDraw.Draw(g); lb = labels.get(nm, nm.capitalize()); d.rectangle((x + 8, y + 8, x + 8 + 13 * len(lb) + 16, y + 40), fill=(20, 16, 12)); d.text((x + 16, y + 11), lb, fill=(255, 216, 74), font=font)
        frames.append(g)
    frames[0].save(out_gif, save_all=True, append_images=frames[1:], duration=90, loop=0)
    print('gif', out_gif, flush=True)

if __name__ == '__main__':
    what = sys.argv[1] if len(sys.argv) > 1 else 'preview'
    if what == 'preview': preview('/tmp/ashvale-samples/animations.gif')
    if what == 'test':
        C.reset(); arm, mesh, k = build_rigged(Hh.ADVENTURER, 'adv'); A = ANIMS()
        for nm, (L, keys) in A.items(): apply_anim(arm, k, nm, L, keys)
        print('ok', len(mesh.data.polygons), 'faces', len(arm.data.bones), 'bones', len(bpy.data.actions), 'actions')
