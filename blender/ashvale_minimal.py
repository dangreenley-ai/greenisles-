"""Ashvale - minimalist direction: clean geometric shapes, flat colours, one signature detail per character.

    python3 blender/ashvale_minimal.py chars|env|samples

Built on the classic module's part/model system (one vertex-coloured material for everything).
"""
import bpy, bmesh, math, random, sys, os
from mathutils import Vector, Matrix, Euler
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import ashvale_classic as C
from ashvale_classic import Part, T, box, cyl, limb, model, reset, camera, at, hexrgb, srgb2lin, vc_material

R = random.Random(3)
J = 0  # no per-face colour jitter: flat, clean colour blocks

def ball(col, loc, r, sc=(1, 1, 1), sub=2, rot=(0, 0, 0)):
    return Part(lambda bm: bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r), col, J, T(loc, rot, sc))

def cap(col, loc, r, keep_above=-.1, sc=(1, 1, 1), front_cut=None, rot=(0, 0, 0), seg=14, rings=10):
    """A sphere with its lower part removed: hair, hoods, headscarves."""
    def b(bm):
        bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=r)
        kill = [v for v in bm.verts if v.co.z < keep_above * r or (front_cut is not None and v.co.y < -front_cut * r and v.co.z < .35 * r)]
        bmesh.ops.delete(bm, geom=kill, context='VERTS')
        bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=r * .08)
    return Part(b, col, J, T(loc, rot, sc))

def c(col, loc, r1, r2, h, seg=8, rot=(0, 0, 0), sc=(1, 1, 1)):
    return cyl(col, loc, r1, r2, h, seg=seg, rot=rot, sc=sc, jit=J)

def b_(col, loc, sc, rot=(0, 0, 0)):
    return box(col, loc, sc, rot=rot, jit=J)

def l_(col, a, b, r1, r2, seg=8):
    return limb(col, a, b, r1, r2, seg=seg, jit=J)

# ---------------------------------------------------------------- characters (~1.45 tall, head ~1/4.5)
def figure(o):
    P = []; sk = o['skin']
    for s in (-1, 1):
        x = s * .085
        if not o.get('robe'):
            P.append(c(o['legs'], (x, 0, .25), .07, .08, .42))
        P.append(c(o['shoes'], (x, -.025, .035), .085, .085, .07, sc=(1, 1.35, 1)))
    if o.get('robe'):
        P.append(c(o['body'], (0, 0, .42), .27, .19, .84, seg=10, sc=(1, .85, 1)))
    torso = o.get('vest') or o['body']
    P += [c(torso, (0, 0, .67), .175, .195, .44, sc=(1, .78, 1)), ball(torso, (0, 0, .88), .195, sc=(1, .78, .42))]
    if o.get('vest'): P.append(b_(o['body'], (0, -.148, .7), (.075, .02, .38)))
    if o.get('apron'): P.append(b_(o['apron'], (0, -.155, .55), (.25, .02, .42)))
    if o.get('belt'): P.append(c(o['belt'], (0, 0, .48), .182, .182, .05, sc=(1, .8, 1)))
    if o.get('sash'): P.append(l_(o['sash'], (-.13, -.15, .92), (.15, -.15, .5), .02, .02, 6))
    for s in (-1, 1):
        sleeve = o.get('sleeve', o['body'])
        P += [l_(sleeve, (s*.215, 0, .88), (s*.245, -.01, .5), .055, .05), ball(o.get('hands', sk), (s*.25, -.015, .45), .055)]
        if o.get('robe'): P.append(c(o['body'], (s*.245, -.01, .56), .09, .06, .14, seg=8))
    if o.get('scarf'): P += [c(o['scarf'], (0, 0, .955), .11, .12, .06, seg=10), b_(o['scarf'], (.06, -.1, .86), (.06, .02, .14), rot=(0, .25, 0))]
    P.append(ball(sk, (0, 0, 1.15), .175, sc=(1, 1, 1.04)))
    for s in (-1, 1): P.append(ball('#2a2420', (s*.058, -.16, 1.16), .02, sub=1))
    if o.get('hood'):
        P += [cap(o['hood'], (0, .025, 1.16), .2, keep_above=-.55, front_cut=.45), c(o['hood'], (0, .06, 1.42), .13, .0, .3, seg=10, rot=(-.35, 0, 0))]
    if o.get('hair'):
        P.append(cap(o['hair'], (0, .012, 1.17), .185, keep_above=.05, front_cut=.62 if not o.get('fringe') else None))
        if o.get('bun'): P.append(ball(o['hair'], (0, .15, 1.24), .07))
    if o.get('headscarf'): P += [cap(o['headscarf'], (0, .01, 1.18), .19, keep_above=.15), ball(o['headscarf'], (0, .19, 1.15), .045)]
    if o.get('beard'): P.append(c(o['beard'], (0, -.11, .93), .1, .0, .28, seg=10, rot=(math.pi, 0, 0), sc=(1, .65, 1)))
    if o.get('staff'):
        P += [l_('#6a4a2a', (-.3, -.05, 0), (-.32, -.05, 1.6), .018, .02, 6), Part(lambda bm: bmesh.ops.create_cone(bm, cap_ends=True, segments=4, radius1=.05, radius2=0, depth=.12), '#6fd0f0', J, T((-.32, -.05, 1.69))),
              Part(lambda bm: bmesh.ops.create_cone(bm, cap_ends=True, segments=4, radius1=.05, radius2=0, depth=.08), '#6fd0f0', J, T((-.32, -.05, 1.6), (math.pi, 0, 0)))]
    if o.get('axe'):
        P += [l_('#7a5430', (.27, -.12, .38), (.27, .0, .98), .016, .016, 6), b_('#a8acb0', (.27, .02, .9), (.025, .14, .12))]
    return P

ADV = dict(body='#ece2cc', vest='#2f5a9a', legs='#4e443a', shoes='#3a2a1e', skin='#e0a882', hair='#7a4422', scarf='#c0392b', hands='#7a5030', belt='#3a2a1e', axe=True)
FEN = dict(body='#4a4080', robe=True, shoes='#2e2620', skin='#e0a882', hood='#3a3268', beard='#f0f0ec', staff=True, sash='#d0a840')
MARA = dict(body='#4e8a4a', legs='#4e443a', shoes='#3a2a1e', skin='#d8a078', hair='#c88a30', headscarf='#e0b040', apron='#f2ead8')

# ---------------------------------------------------------------- environment (simplified)
def tree_min(kind='tree'):
    if kind == 'pine':
        return [c('#5a4030', (0, 0, .4), .1, .08, .8, 6)] + [c(col, (0, 0, z), r, 0, h, 8) for col, r, h, z in [('#2f6a3a', .8, 1.1, 1.1), ('#357440', .62, .95, 1.6), ('#3c7e46', .42, .8, 2.05)]]
    if kind == 'willow':
        P = [c('#6a5434', (0, 0, .8), .13, .1, 1.6, 6), cap('#7aa04a', (0, 0, 1.55), .75, keep_above=-.2, sc=(1, 1, .8))]
        for k in range(10):
            a = k / 10 * math.tau; P.append(c('#86ac52', (math.cos(a)*.68, math.sin(a)*.68, 1.12), .07, .04, .9, 5))
        return P
    trunk = '#6a4a2e'
    if kind == 'oak':
        return [c(trunk, (0, 0, .65), .2, .15, 1.3, 7), ball('#3f6a2a', (0, 0, 1.85), .85, sc=(1, 1, .8)), ball('#4a7a32', (.5, .2, 1.65), .5), ball('#3f6a2a', (-.45, -.25, 1.7), .5)]
    return [c(trunk, (0, 0, .6), .13, .1, 1.2, 7), ball('#4e8a34', (0, 0, 1.65), .62, sc=(1, 1, .9))]

def rock_min(kind=None):
    P = [ball('#8a8680', (0, 0, .22), 1, sc=(.48, .42, .32), sub=1, rot=(.2, .3, .5)), ball('#7e7a74', (.33, .2, .13), 1, sc=(.24, .22, .18), sub=1, rot=(.5, .1, 1))]
    if kind:
        col = C.ORE[kind]
        for k in range(4):
            a = k * 1.6 + .3; P.append(ball(col, (math.cos(a)*.36, math.sin(a)*.3, .26 + (k % 2)*.08), .065, sub=1))
    return P

def cottage_min():
    W, D, H = 3.0, 3.0, 1.8; top = .2 + H; ridge = top + 1.35; P = []
    P += [b_('#b8b0a0', (0, 0, .1), (W + .1, D + .1, .2)), b_('#f0e8d8', (0, 0, .2 + H/2), (W, D, H))]
    P.append(C.gable_prism('#f0e8d8', W, D, top, ridge, J))
    ang = math.atan2(ridge - top, W/2); L = math.hypot(W/2 + .3, (ridge - top) * (W/2 + .3) / (W/2))
    for s in (-1, 1): P.append(b_('#c0573c', (s*(W/2 + .3)/2, 0, (top + ridge)/2 + .08), (L, D + .4, .14), rot=(0, s*ang, 0)))
    P += [b_('#9a948a', (.75, .55, ridge - .1), (.36, .36, 1.2)), b_('#6a4a30', (0, -D/2 - .01, .2 + .6), (.6, .04, 1.2))]
    for (x, y, rz) in [(.85, -D/2, 0), (-.85, -D/2, 0), (W/2, -.4, math.pi/2)]:
        p = b_('#3a4a5a', (0, 0, 0), (.5, .04, .5)); p.mw = T((x, y - .01 if rz == 0 else y, 1.25), (0, 0, rz)) @ p.mw; P.append(p)
    return P

def terrain_min(n, path=(), water=(), sand=()):
    """Flat tile colours with a gentle gradient; clean edges."""
    bm = bmesh.new(); fc = []
    H = {(i, j): .03 * math.sin(i * .45) * math.cos(j * .4) for i in range(n + 1) for j in range(n + 1)}
    for (i, j) in water:
        for a in (0, 1):
            for b in (0, 1): H[i+a, j+b] = -.2
    V = {k: bm.verts.new((k[0] - n/2, k[1] - n/2, v)) for k, v in H.items()}
    for j in range(n):
        for i in range(n):
            f = bm.faces.new([V[i, j], V[i+1, j], V[i+1, j+1], V[i, j+1]])
            col = '#9a7c56' if (i, j) in path else '#3e6a8a' if (i, j) in water else '#dccb98' if (i, j) in sand else ('#6aa548' if (i + j) % 2 else '#66a044')
            fc.append((f, col))
    bm.faces.index_update(); idx = {f.index: col for f, col in fc}
    me = bpy.data.meshes.new('terrain'); bm.to_mesh(me); bm.free()
    ca = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
    for p in me.polygons:
        cc = hexrgb(idx[p.index])
        for li in p.loop_indices: ca.data[li].color = tuple(srgb2lin(x) for x in cc) + (1,)
    me.materials.append(vc_material()); bpy.context.scene.collection.objects.link(bpy.data.objects.new('terrain', me))
    if water:
        model('water', [b_('#4a90c8', (i - n/2 + .5, j - n/2 + .5, -.05), (1.0, 1.0, .02)) for (i, j) in water])
    model('skirt', [b_('#5a4430', (0, 0, -.55), (n, n, .6))])

def light(shadows=True, sky='#a8cce8'):
    C.classic_light(sky)
    s = bpy.data.objects['sun']; s.data.use_shadow = shadows; s.data.angle = math.radians(6); s.data.energy = 3.0
    bpy.context.scene.world.node_tree.nodes['Background'].inputs['Strength'].default_value = 1.0

def sample_chars(out):
    reset(); light(); terrain_min(8)
    for nm, o, x, rz in [('adv', ADV, -2.0, -10), ('adv34', ADV, -1.0, -55), ('advback', ADV, 0, 180), ('fen', FEN, 1.05, -15), ('mara', MARA, 2.1, -25)]:
        at(model(nm, figure(o)), (x, 0, .03), math.radians(rz))
    camera((0, -6.2, 1.35), (0, 0, .7), 42); C.render(out + '/minimal-1-characters.png', 1400, 900, 32)

def sample_env(out, minimal_env=True):
    reset(); light()
    path = {(i, 6) for i in range(14)} | {(i, 7) for i in range(3, 9)} | {(6, j) for j in range(0, 6)}
    water = {(i, j) for i in range(9, 13) for j in range(8, 12) if (i - 10.5) ** 2 + (j - 9.5) ** 2 < 4.2}
    sand = {(i, j) for i in range(8, 14) for j in range(7, 13) if (i - 10.5) ** 2 + (j - 9.5) ** 2 < 7.5} - water
    if minimal_env:
        terrain_min(14, path, water, sand); at(model('cottage', cottage_min()), (-3.2, 3.0, .05))
        trees, rocks = tree_min, rock_min
    else:
        C.terrain(14, path, water, sand); at(model('cottage', C.cottage()), (-3.2, 3.0, .08))
        trees, rocks = (lambda k: C.tree(k)), (lambda k: C.rock(k))
    for kind, loc, rz in [('tree', (-5.2, -2.2, .03), .3), ('oak', (2.3, -4.0, .03), 1), ('tree', (-.6, 4.8, .03), 2), ('pine', (-5.6, 5.4, .03), 0), ('willow', (2.0, 3.4, .03), 0), ('tree', (5.5, -1.2, .03), 1.5)]:
        at(model(kind, trees(kind)), loc, rz)
    for kind, loc in [('copper', (-2.2, -3.6, .03)), ('tin', (-1.0, -4.8, .03)), ('iron', (-3.4, -4.9, .03))]:
        r = at(model('rock_' + kind, rocks(kind)), loc, R.random() * 6)
        if not minimal_env: C.color_ore(r, kind)
    at(model('player', figure(ADV)), (.2, -1.2, .05), math.radians(150))
    at(model('fennick', figure(FEN)), (-1.3, .9, .05), math.radians(-30))
    at(model('mara', figure(MARA)), (1.4, -.5, .05), math.radians(120))
    tag = 'minimal' if minimal_env else 'classic-env'
    camera((10.5, -11.5, 10.0), (-.3, .2, .3), 38); C.render(out + f'/{tag}-2-environment.png', 1400, 1000, 32)

if __name__ == '__main__':
    what = sys.argv[1] if len(sys.argv) > 1 else 'samples'; out = '/tmp/ashvale-samples'; os.makedirs(out, exist_ok=True)
    if what in ('chars', 'samples'): sample_chars(out)
    if what in ('env', 'samples'): sample_env(out, True); sample_env(out, False)
    if what == 'test':
        reset()
        for nm, o in [('adv', ADV), ('fen', FEN), ('mara', MARA)]:
            m = model(nm, figure(o)); print(nm, sum(len(p.vertices) - 2 for p in m.data.polygons), 'tris')
