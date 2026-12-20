"""Ashvale - grounded realistic direction (Blender 5.x, built by script).

    python3 blender/ashvale_real.py chars|env|samples

Realistic proportions (people ~1.75 m, heads ~1/7.5 of height), smooth subdivided forms,
procedural materials (cloth weave, bark, stone, moss, plaster), leaf cards on trees.
Reuses the helpers in ashvale_models.py.
"""
import bpy, bmesh, math, random, sys, os
from mathutils import Vector, Matrix, Euler
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import ashvale_models as B
from ashvale_models import lin, link, new_obj, apply_all, prim, place, subsurf, decimate, displace, join, regions, camera

R = random.Random(11)

# ---------------------------------------------------------------- materials with texture
_X = {}
def shade_smooth(o):
    for p in o.data.polygons: p.use_smooth = True
    return o

def matx(name, base, rough=.7, var=.18, scale=40., bump=.2, kind='noise', metal=0., sss=0., moss=None, grad=None, alpha_img=None, emit=None):
    """Principled material driven by procedural texture: colour variation + bump.
    kind: noise | weave (cloth) | bark | stone | wood | plaster. moss: hex colour blended onto up-facing faces.
    grad: (dark_hex, light_hex) blended by object height (grass blades)."""
    key = (name, base, kind, moss, grad)
    if key in _X: return _X[key]
    m = bpy.data.materials.new(name); nt = m.node_tree; N, L = nt.nodes, nt.links
    bs = N['Principled BSDF']; bs.inputs['Roughness'].default_value = rough; bs.inputs['Metallic'].default_value = metal
    if sss: bs.inputs['Subsurface Weight'].default_value = sss; bs.inputs['Subsurface Radius'].default_value = (1, .4, .25); bs.inputs['Subsurface Scale'].default_value = .02
    tc = N.new('ShaderNodeTexCoord')
    if kind == 'weave':
        t = N.new('ShaderNodeTexWave'); t.inputs['Scale'].default_value = scale; t.inputs['Distortion'].default_value = 2; t.inputs['Detail'].default_value = 3
        n2 = N.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = scale / 6; L.new(tc.outputs['Object'], n2.inputs['Vector'])
    elif kind == 'bark':
        t = N.new('ShaderNodeTexWave'); t.wave_type = 'BANDS'; t.bands_direction = 'Z'; t.inputs['Scale'].default_value = scale; t.inputs['Distortion'].default_value = 8; t.inputs['Detail'].default_value = 6
        n2 = N.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = 6; L.new(tc.outputs['Object'], n2.inputs['Vector'])
    elif kind == 'wood':
        t = N.new('ShaderNodeTexWave'); t.wave_type = 'BANDS'; t.inputs['Scale'].default_value = scale; t.inputs['Distortion'].default_value = 4
        n2 = N.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = 20; L.new(tc.outputs['Object'], n2.inputs['Vector'])
    elif kind == 'stone':
        t = N.new('ShaderNodeTexVoronoi'); t.inputs['Scale'].default_value = scale
        n2 = N.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = scale * 2; n2.inputs['Detail'].default_value = 8; L.new(tc.outputs['Object'], n2.inputs['Vector'])
    else:
        t = N.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = scale; t.inputs['Detail'].default_value = 6; n2 = None
    L.new(tc.outputs['Object'], t.inputs['Vector'])
    fac = t.outputs['Distance'] if kind == 'stone' else t.outputs['Factor']
    ramp = N.new('ShaderNodeValToRGB'); el = ramp.color_ramp.elements
    c = lin(base); dark = [x * (1 - var) for x in c[:3]] + [1]; light = [min(1, x * (1 + var * .7)) for x in c[:3]] + [1]
    el[0].color = dark; el[1].color = light
    if n2:  # mix pattern and noise for less regular look
        mx = N.new('ShaderNodeMath'); mx.operation = 'MULTIPLY_ADD'; mx.inputs[1].default_value = .6
        L.new(fac, mx.inputs[0]); L.new(n2.outputs['Factor'], mx.inputs[2]); fac = mx.outputs[0]
    L.new(fac, ramp.inputs['Factor'])
    col = ramp.outputs['Color']
    geo = N.new('ShaderNodeNewGeometry')
    if moss or grad:
        sep = N.new('ShaderNodeSeparateXYZ'); mr = N.new('ShaderNodeMapRange'); mix = N.new('ShaderNodeMix'); mix.data_type = 'RGBA'
        if moss:
            L.new(geo.outputs['Normal'], sep.inputs['Vector']); mr.inputs['From Min'].default_value = .55; mr.inputs['From Max'].default_value = .85
            mn = N.new('ShaderNodeTexNoise'); mn.inputs['Scale'].default_value = 9; L.new(tc.outputs['Object'], mn.inputs['Vector'])
            mm = N.new('ShaderNodeMath'); mm.operation = 'MULTIPLY'; L.new(sep.outputs['Z'], mr.inputs['Value']); L.new(mr.outputs['Result'], mm.inputs[0]); L.new(mn.outputs['Factor'], mm.inputs[1])
            mm2 = N.new('ShaderNodeMath'); mm2.operation = 'MULTIPLY'; mm2.inputs[1].default_value = 1.8; mm2.use_clamp = True; L.new(mm.outputs[0], mm2.inputs[0])
            L.new(mm2.outputs[0], mix.inputs[0]); L.new(col, mix.inputs[6]); mix.inputs[7].default_value = lin(moss)
        else:
            to = N.new('ShaderNodeTexCoord'); L.new(to.outputs['Generated'], sep.inputs['Vector'])
            L.new(sep.outputs['Z'], mix.inputs[0]); mix.inputs[6].default_value = lin(grad[0]); mix.inputs[7].default_value = lin(grad[1])
        col = mix.outputs[2]
    L.new(col, bs.inputs['Base Color'])
    if bump:
        bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = .02
        L.new(fac, bp.inputs['Height']); L.new(bp.outputs['Normal'], bs.inputs['Normal'])
    if alpha_img:
        it = N.new('ShaderNodeTexImage'); it.image = alpha_img; L.new(tc.outputs['UV'], it.inputs['Vector'])
        L.new(it.outputs['Alpha'], bs.inputs['Alpha'])
        mx2 = N.new('ShaderNodeMix'); mx2.data_type = 'RGBA'; mx2.blend_type = 'MULTIPLY'; mx2.inputs[0].default_value = 1
        L.new(col, mx2.inputs[6]); L.new(it.outputs['Color'], mx2.inputs[7]); L.new(mx2.outputs[2], bs.inputs['Base Color'])
    if emit:
        bs.inputs['Emission Color'].default_value = lin(emit); bs.inputs['Emission Strength'].default_value = 2
    m.diffuse_color = lin(base); _X[key] = m
    return m

def plain(name, base, rough=.5, metal=0., emit=None, strength=2., sss=0.):
    return matx(name, base, rough, var=.0, bump=0, metal=metal, emit=emit, sss=sss)

def part(kind, m, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), smooth=True, **kw):
    o = place(prim(kind, 'p', **kw), loc, rot, scale); B.setmat(o, m)
    return shade_smooth(o) if smooth else o

def limb(a, b, r1, r2, m, seg=12):
    o = B.limb(a, b, r1, r2, m, seg); return shade_smooth(o)

def blobs(name, balls, m, res=.012, threshold=.6):
    mb = bpy.data.metaballs.new(name); mb.resolution = res; mb.render_resolution = res; mb.threshold = threshold
    for (x, y, z, r, *sc) in balls:
        e = mb.elements.new(type='ELLIPSOID' if sc else 'BALL'); e.co = (x, y, z); e.radius = r
        if sc: e.size_x, e.size_y, e.size_z = sc
    o = link(bpy.data.objects.new(name, mb)); o = apply_all(o); B.setmat(o, m)
    decimate(o, .5); o = apply_all(o); return shade_smooth(o)

def reset():
    _X.clear(); B.reset()

# ---------------------------------------------------------------- people
def body(spec, name):
    V, Rr, E = spec
    me = bpy.data.meshes.new(name); me.from_pydata(V, E, []); o = new_obj(name, me)
    o.modifiers.new('skin', 'SKIN'); sv = me.skin_vertices[0].data
    for i, r in enumerate(Rr): sv[i].radius = r
    sv[0].use_root = True
    subsurf(o, 2); o = apply_all(o)
    sm = o.modifiers.new('sm', 'SMOOTH'); sm.factor = .6; sm.iterations = 4; o = apply_all(o)
    return shade_smooth(o)

def human_spec(H=1.75):
    k = H / 1.75
    V = [(0, 0, .98), (0, .005, 1.08), (0, .0, 1.2), (0, -.005, 1.34), (0, .0, 1.44), (0, .01, 1.52)]
    Rr = [(.16, .11), (.14, .095), (.15, .1), (.17, .11), (.13, .09), (.052, .052)]
    E = [(0, 1), (1, 2), (2, 3), (3, 4), (4, 5)]
    for s in (-1, 1):
        b = len(V)
        V += [(s*.095, 0, .95), (s*.1, -.005, .72), (s*.105, 0, .5), (s*.105, .01, .27), (s*.11, .015, .07), (s*.11, -.11, .03)]
        Rr += [(.088, .088), (.075, .075), (.055, .055), (.058, .06), (.038, .042), (.04, .03)]
        E += [(0, b), (b, b+1), (b+1, b+2), (b+2, b+3), (b+3, b+4), (b+4, b+5)]
        a = len(V)
        V += [(s*.19, 0, 1.42), (s*.215, .0, 1.3), (s*.25, .0, 1.12), (s*.275, -.01, .92), (s*.29, -.02, .82), (s*.295, -.03, .74)]
        Rr += [(.055, .055), (.052, .05), (.04, .04), (.033, .03), (.028, .022), (.03, .014)]
        E += [(4, a), (a, a+1), (a+1, a+2), (a+2, a+3), (a+3, a+4), (a+4, a+5)]
    V = [(x*k, y*k, z*k) for x, y, z in V]; Rr = [(a*k, b*k) for a, b in Rr]
    return V, Rr, E

def head(skin_m, hair_m=None, brow_hex='#5a3a22', eye_hex='#4a6070', hair='short', beard_m=None, hood_m=None, age=0.):
    """Proportioned head (~0.23 m tall) with sculpted jaw, brow, nose, sockets, ears."""
    P = []; HZ = 1.63
    h = prim('uv', 'head', u=40, v=30, r=1); bm = bmesh.new(); bm.from_mesh(h.data)
    for v in bm.verts:
        x, y, z = v.co
        sx, sy, sz = .078, .098, .118
        taper = 1 - max(0, -z) * .32                      # narrower jaw
        x *= taper; y *= (1 - max(0, -z) * .12)
        if z < -.55: y -= (z + .55) * .12                 # chin forward
        if y < -.6 and .05 < z < .38: y -= .05            # brow ridge
        if y < -.55 and -.05 < z < .2 and abs(x) > .18 and abs(x) < .62: y += .07   # eye sockets
        if y < -.7 and abs(x) < .14 and -.42 < z < .12: y -= .13 * (1 - abs(x) / .14) * (1 - abs(z + .15) / .3)  # nose
        if y > .3 and z > -.2: y += .08                   # back of skull
        v.co = (x * sx, y * sy, z * sz)
    bm.to_mesh(h.data); bm.free(); h.location = (0, 0, HZ); B.setmat(h, skin_m); shade_smooth(h); subsurf(h, 1); h = apply_all(h); P.append(shade_smooth(h))
    for s in (-1, 1):
        P.append(part('uv', plain('eyew', '#eee8e0', .2), (s*.031, -.072, HZ + .012), scale=(1, .8, .85), u=16, v=12, r=.0125))
        P.append(part('uv', plain('iris' + eye_hex, eye_hex, .15), (s*.031, -.082, HZ + .012), u=12, v=8, r=.0068))
        P.append(part('uv', plain('lid', '#e0b090' if age < .5 else '#d8a888', .6, sss=.2), (s*.031, -.074, HZ + .02), scale=(1.1, .7, .45), u=12, v=8, r=.014))
        bw = limb((s*.016, -.087, HZ + .032), (s*.047, -.083, HZ + .03 - .002*age), .004, .003, plain('brow' + brow_hex, brow_hex, .9), seg=6); P.append(bw)
        P.append(part('uv', skin_m, (s*.08, .0, HZ + .0), (0, 0, s*.2), (.25, .55, .9), u=14, v=10, r=.032))   # ears
    P.append(part('uv', plain('lip', '#b87868', .5, sss=.2), (0, -.093, HZ - .053), scale=(1, .35, .28), u=14, v=8, r=.02))
    if hair == 'short' and hair_m:
        balls = [(0, .008, HZ + .04, .118, .84, 1.02, .76), (0, .03, HZ + .005, .112, .86, .95, .9), (0, -.04, HZ + .075, .06, 1.4, .7, .45)]
        o = blobs('hair', balls, hair_m, res=.006, threshold=.5)
        bm = bmesh.new(); bm.from_mesh(o.data)
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.calc_center_median().z < HZ - .005 and f.calc_center_median().y < -.02 or f.calc_center_median().z < HZ - .06], context='FACES')
        bm.to_mesh(o.data); bm.free(); P.append(o)
    if beard_m:
        bl = [(0, -.07, HZ - .075, .06, 1.2, .7, 1.3), (0, -.08, HZ - .15, .05, 1., .6, 1.5), (0, -.075, HZ - .23, .035, .9, .6, 1.6),
              (-.045, -.06, HZ - .05, .04, .8, .9, 1.1), (.045, -.06, HZ - .05, .04, .8, .9, 1.1), (-.02, -.092, HZ - .035, .022, 1.6, .7, .5), (.02, -.092, HZ - .035, .022, 1.6, .7, .5)]
        P.append(blobs('beard', bl, beard_m, res=.006, threshold=.55))
    if hood_m:
        hd = prim('uv', 'hood', u=32, v=24, r=.15); hd.location = (0, .012, HZ + .01); hd.scale = (.95, 1.02, 1.12)
        bm = bmesh.new(); bm.from_mesh(hd.data)
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.calc_center_median().y < -.07 and f.calc_center_median().z > -.1], context='FACES')
        for v in bm.verts:
            if v.co.z > .12: v.co.y += (v.co.z - .12) * .8   # peak falls back
        bm.to_mesh(hd.data); bm.free(); B.setmat(hd, hood_m); s_ = hd.modifiers.new('sol', 'SOLIDIFY'); s_.thickness = .012; subsurf(hd, 1); P.append(shade_smooth(apply_all(hd)))
    return P

def clothes_shell(src, keep, offset, m, thick=.008, name='shell'):
    o = src.copy(); o.data = src.data.copy(); link(o); bm = bmesh.new(); bm.from_mesh(o.data)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if not keep(f.calc_center_median())], context='FACES')
    for v in bm.verts: v.co += v.normal * offset
    bm.to_mesh(o.data); bm.free(); B.setmat(o, m)
    s = o.modifiers.new('sol', 'SOLIDIFY'); s.thickness = thick; return shade_smooth(apply_all(o))

def adventurer_real():
    SK = matx('skin', '#d9a07e', .55, var=.06, scale=80, bump=.03, sss=.25)
    LIN = matx('linen', '#d8cfb8', .85, var=.12, scale=160, bump=.15, kind='weave')
    WOOL = matx('vest', '#4a5a6e', .9, var=.15, scale=140, bump=.25, kind='weave')
    TR = matx('trousers', '#5a5046', .85, var=.12, scale=120, bump=.2, kind='weave')
    LE = matx('leather', '#5e3e26', .55, var=.2, scale=30, bump=.15)
    LE2 = matx('leather2', '#3e2818', .5, var=.2, scale=30, bump=.15)
    HAIR = matx('hair', '#6a4228', .55, var=.3, scale=220, bump=.35, kind='bark')
    b = body(human_spec(), 'adv_body')
    regions(b, [(LE2, lambda c: c.z < .3), (TR, lambda c: c.z < 1.0 and abs(c.x) < .2), (LE, lambda c: abs(c.x) > .26 and c.z < .95),
                (SK, lambda c: c.z > 1.47 or (abs(c.x) > .24 and c.z < 1.0)), (LIN, lambda c: True)])
    P = [b]
    P.append(clothes_shell(b, lambda c: 1.0 < c.z < 1.45 and abs(c.x) < .19 and not (c.y < -.03 and abs(c.x) < .045), .012, WOOL, .01, 'vest'))
    P.append(clothes_shell(b, lambda c: .22 < c.z < .34 and abs(c.x) < .2, .006, LE2, .006, 'bootcuff'))
    belt = part('torus', LE2, (0, 0, 1.0), scale=(1, .72, 1), R=.162, r=.018, u=40, v=8); P.append(belt)
    P.append(part('cube', plain('brass', '#b8902c', .35, .9), (0, -.118, 1.0), scale=(.04, .012, .035)))
    P.append(part('cube', LE, (.14, -.06, .93), (0, 0, .4), (.07, .045, .09), smooth=False))
    P.append(limb((-.16, -.1, 1.43), (.16, -.1, 1.02), .009, .009, LE2, 6))
    sat = part('cube', LE, (.2, .04, .9), (0, 0, -.3), (.06, .2, .17), smooth=False); B.bevel(sat, .015, 2); P.append(apply_all(sat))
    P.append(part('torus', matx('scarf', '#8a3a2e', .9, .15, 120, .2, 'weave'), (0, .005, 1.49), scale=(1, .95, 1), R=.064, r=.022, u=32, v=10))
    P += head(SK, HAIR, '#4a2e1a', '#4a6070')
    # wood axe held at the side
    ax = [limb((0, 0, -.35), (0, 0, .4), .018, .014, matx('haft', '#7a5a38', .6, .15, 40, .1, 'wood'))]
    me = bpy.data.meshes.new('blade'); bm = bmesh.new(); pts = [(0, .045), (.05, .055), (.11, .09), (.15, .04), (.16, 0), (.15, -.04), (.11, -.09), (.05, -.055), (0, -.045)]
    vs = [bm.verts.new((x, 0, .33 + z)) for x, z in pts]; bm.faces.new(vs); bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=.016); bm.to_mesh(me); bm.free()
    bl = new_obj('blade', me); bl.location = (0, .008, 0); B.setmat(bl, plain('steel', '#9a9ea4', .35, 1.0)); ax.append(bl)
    axo = join(ax, 'axe'); axo.location = (.3, -.04, .95); axo.rotation_euler = (math.radians(12), 0, 0); P.append(shade_smooth(axo))
    o = join(P, 'adventurer'); return shade_smooth(o)

def fennick_real():
    SK = matx('skin_old', '#d4a084', .6, var=.08, scale=60, bump=.06, sss=.2)
    ROBE = matx('robe', '#3f3a5a', .95, var=.15, scale=110, bump=.25, kind='weave')
    HOOD = matx('hood', '#34304c', .95, var=.15, scale=110, bump=.25, kind='weave')
    BEARD = matx('beard', '#d8d6d0', .6, var=.18, scale=260, bump=.45, kind='bark')
    ROPE = matx('rope', '#9a7a48', .8, var=.2, scale=300, bump=.3, kind='bark')
    b = body(human_spec(1.7), 'fen_body')
    regions(b, [(SK, lambda c: c.z > 1.43 or (abs(c.x) > .27 and c.z < .86)), (ROBE, lambda c: True)])
    P = [b]
    # robe: lathe profile with vertical folds
    prof = [(.31, 0, 0), (.29, 0, .2), (.24, 0, .5), (.2, 0, .8), (.19, 0, 1.0), (.21, 0, 1.2), (.22, 0, 1.36), (.15, 0, 1.45), (.07, 0, 1.49)]
    me = bpy.data.meshes.new('robe'); me.from_pydata(prof, [(i, i+1) for i in range(len(prof)-1)], []); robe = new_obj('robe', me)
    sc = robe.modifiers.new('scr', 'SCREW'); sc.steps = 48; sc.render_steps = 48
    robe = apply_all(robe); bm = bmesh.new(); bm.from_mesh(robe.data)
    for v in bm.verts:
        a = math.atan2(v.co.y, v.co.x); fold = math.sin(a * 11) * .012 * (1 - v.co.z / 1.5) ** 1.5
        rr = math.hypot(v.co.x, v.co.y) + fold; v.co.x, v.co.y = math.cos(a) * rr, math.sin(a) * rr * .82
    bm.to_mesh(robe.data); bm.free(); B.setmat(robe, ROBE); robe.modifiers.new('sol', 'SOLIDIFY').thickness = .01; subsurf(robe, 1); P.append(shade_smooth(apply_all(robe)))
    for s in (-1, 1):
        sl = limb((s*.2, 0, 1.42), (s*.285, -.02, .9), .06, .11, ROBE, 24); P.append(sl)
    P.append(part('torus', ROPE, (0, 0, 1.0), scale=(1, .8, 1), R=.2, r=.012, u=40, v=8))
    P.append(limb((.09, -.17, .99), (.12, -.19, .7), .01, .009, ROPE, 8)); P.append(limb((.06, -.17, .99), (.07, -.19, .74), .01, .009, ROPE, 8))
    P += head(SK, None, '#cfcac0', '#5a6a7a', beard_m=BEARD, hood_m=HOOD, age=1)
    st = [limb((-.33, -.06, -.0), (-.36, -.07, 1.85), .016, .022, matx('staff', '#5a3e24', .6, .25, 30, .3, 'bark')),
          part('uv', plain('crystal', '#9ee6f8', .05, emit='#40c0e8', strength=2), (-.36, -.07, 1.89), scale=(.8, .8, 1.6), u=6, v=4, r=.03, smooth=False)]
    P += st
    return shade_smooth(join(P, 'fennick'))

# ---------------------------------------------------------------- nature
def leaf_image():
    if 'leaf' in bpy.data.images: return bpy.data.images['leaf']
    W = 64; img = bpy.data.images.new('leaf', W, W, alpha=True); px = [0.] * (W * W * 4)
    for y in range(W):
        for x in range(W):
            u, v = (x + .5) / W * 2 - 1, (y + .5) / W
            w = math.sin(v * math.pi) * .55 * (1 - v * .3)
            inside = abs(u) < w and .04 < v < .98
            vein = abs(u) < .03
            k = (y * W + x) * 4
            g = .85 + .15 * (1 - abs(u) / max(w, .01)) if inside else 0
            px[k:k+4] = [g * (.9 if vein else 1), g, g * (.85 if vein else 1), 1. if inside else 0.]
    img.pixels = px; img.pack(); return img

def leaf_cards(canopy_obj, n, m, size=.16):
    """Scatter leaf quads over a canopy surface: the realistic way to do foliage in real time."""
    me = bpy.data.meshes.new('leaves'); bm = bmesh.new(); uv = bm.loops.layers.uv.new()
    src = canopy_obj.data; polys = list(src.polygons); mw = canopy_obj.matrix_world
    for k in range(n):
        p = polys[R.randrange(len(polys))]; c = mw @ p.center; nrm = (mw.to_3x3() @ p.normal).normalized()
        c = c + nrm * R.uniform(-.06, .05)
        t = nrm.orthogonal().normalized(); t.rotate(Matrix.Rotation(R.uniform(0, math.tau), 3, nrm)); bi = nrm.cross(t)
        s = size * R.uniform(.7, 1.3); tilt = R.uniform(-.6, .6)
        d = (t * math.cos(tilt) + nrm * math.sin(tilt)) * s
        corners = [c - bi * s * .5, c + bi * s * .5, c + bi * s * .5 + d, c - bi * s * .5 + d]
        vs = [bm.verts.new(q) for q in corners]; f = bm.faces.new(vs)
        for l, (a, b) in zip(f.loops, [(0, 0), (1, 0), (1, 1), (0, 1)]): l[uv].uv = (a, b)
    bm.to_mesh(me); bm.free(); o = new_obj('leaves', me); B.setmat(o, m); return shade_smooth(o)

def tree_real(kind='tree', h=5.0):
    BARK = matx('bark' + kind, {'tree': '#5a4632', 'oak': '#4e4030', 'pine': '#4a3426'}[kind], .9, .3, 12, .6, 'bark')
    LEAFM = matx('leaf' + kind, {'tree': '#4a7a2e', 'oak': '#3f6424', 'pine': '#2c5228'}[kind], .6, .25, 8, .05, alpha_img=leaf_image())
    if kind == 'pine':
        P = [limb((0, 0, -.1), (0, 0, h), .2, .03, BARK, 12)]
        for i in range(14):
            z = 1.0 + i * (h - 1.2) / 14; L = (h - z) * .38 + .2
            for k in range(7):
                a = k / 7 * math.tau + i * .4 + R.uniform(-.2, .2); tip = (math.cos(a) * L, math.sin(a) * L, z - L * .35)
                P.append(limb((0, 0, z), tip, .025, .006, BARK, 5))
                br = prim('cyl', 'needles', seg=6, r1=.0, r2=L * .32, h=L * 1.05); br.location = ((math.cos(a) * L) / 2, (math.sin(a) * L) / 2, z - L * .2)
                br.rotation_euler = (0, math.radians(100), a); br.scale = (1, 1, .35); B.setmat(br, matx('needle', '#2c5228', .7, .3, 60, .4)); P.append(shade_smooth(br))
        return shade_smooth(join(P, 'pine'))
    s = h / 5
    if kind == 'oak':
        pts = [(0, 0, 0), (.08*s, 0, 1.1*s), (-.05*s, .06*s, 2.0*s), (0, 0, 2.6*s)]; rad = [.34*s, .26*s, .2*s, .14*s]
        br = [(2, (1.5*s, .2*s, 3.0*s), .08*s), (2, (-1.3*s, .8*s, 2.9*s), .08*s), (3, (.2*s, -1.4*s, 3.3*s), .07*s), (3, (-.5*s, -.6*s, 3.6*s), .06*s), (3, (.6*s, .9*s, 3.7*s), .06*s)]
        clumps = [(0, 0, 3.9*s, 1.15*s), (1.5*s, .2*s, 3.35*s, .85*s), (-1.3*s, .8*s, 3.25*s, .85*s), (.2*s, -1.4*s, 3.6*s, .8*s), (-.5*s, -.6*s, 4.2*s, .75*s), (.6*s, .9*s, 4.2*s, .75*s)]
    else:
        pts = [(0, 0, 0), (.05*s, 0, 1.3*s), (-.03*s, .04*s, 2.4*s), (0, 0, 3.1*s)]; rad = [.22*s, .17*s, .13*s, .09*s]
        br = [(2, (1.0*s, .2*s, 3.2*s), .055*s), (2, (-.9*s, .6*s, 3.1*s), .055*s), (3, (.1*s, -.9*s, 3.5*s), .05*s)]
        clumps = [(0, 0, 3.9*s, .95*s), (1.0*s, .2*s, 3.45*s, .7*s), (-.9*s, .6*s, 3.35*s, .7*s), (.1*s, -.9*s, 3.65*s, .65*s), (0, .1*s, 4.5*s, .6*s)]
    V, Rr, E = [], [], []
    for p, r in zip(pts, rad): V.append(p); Rr.append((r, r))
    E = [(i, i+1) for i in range(len(pts)-1)]
    for (fi, tip, r) in br: V.append(tip); Rr.append((r, r)); E.append((fi, len(V)-1))
    for k in range(5):
        a = k / 5 * math.tau + R.random()*.5; V.append((math.cos(a)*rad[0]*2.6, math.sin(a)*rad[0]*2.6, -.06)); Rr.append((rad[0]*.38,)*2); E.append((0, len(V)-1))
    me = bpy.data.meshes.new('trunk'); me.from_pydata(V, E, []); t = new_obj('trunk', me); t.modifiers.new('skin', 'SKIN'); sv = me.skin_vertices[0].data
    for i, r in enumerate(Rr): sv[i].radius = r
    sv[0].use_root = True; subsurf(t, 2); t = apply_all(t); B.setmat(t, BARK); shade_smooth(t)
    balls = []
    for (x, y, z, r) in clumps:
        balls.append((x, y, z, r))
        for k in range(5):
            a = R.random()*math.tau; balls.append((x + math.cos(a)*r*.6, y + math.sin(a)*r*.6, z + R.uniform(-.3, .3)*r, r*.55))
    can = blobs('canopy', balls, matx('canopy' + kind, {'tree': '#2f5520', 'oak': '#2a4a1a'}[kind], .8, .2, 6, .2), res=.12, threshold=.6)
    cards = leaf_cards(can, 2600 if kind == 'oak' else 2000, LEAFM, .2 * s)
    return shade_smooth(join([t, can, cards], kind))

def rock_real(kind='copper'):
    ROCK = matx('rock', '#7a756c', .85, .25, 3, .8, 'stone', moss='#5a6e36')
    P = []
    for (x, y, z, sx, sy, sz) in [(0, 0, .25, .55, .48, .38), (.36, .22, .14, .3, .26, .22), (-.34, .2, .1, .22, .2, .15)]:
        r = prim('ico', 'rock', sub=4, r=1); place(r, (x, y, z), (R.random(), R.random(), R.random()*6), (sx, sy, sz))
        displace(r, .25, .6); displace(r, .06, .12); B.setmat(r, ROCK); P.append(shade_smooth(apply_all(r)))
    ore = {'copper': ('#b8642e', .4, .8), 'tin': ('#c8ccc8', .3, .9), 'iron': ('#7a3a24', .6, .5), 'coal': ('#141416', .9, 0)}[kind]
    om = plain('ore' + kind, ore[0], ore[1], ore[2])
    for k in range(14):
        a = k * .45 + R.random()*.3; z = .08 + R.random()*.32; rr = (.55 - z*.5) * R.uniform(.92, 1.0)
        o = prim('ico', 'ore', sub=0 if kind != 'coal' else 1, r=1); place(o, (math.cos(a)*rr, math.sin(a)*rr*.9, z), (R.random(), R.random(), a), (.035, .035, .07) if kind != 'coal' else (.05, .045, .04))
        B.setmat(o, om); P.append(o)
    return shade_smooth(join(P, 'rock_' + kind))

def cottage_real():
    PL = matx('plaster', '#e2d8c2', .9, .1, 25, .15)
    TIM = matx('timber', '#4a3220', .7, .25, 18, .3, 'wood')
    ST = matx('footing', '#857e72', .85, .3, 6, .6, 'stone', moss='#5a6e36')
    ROOF = matx('roof', '#8a4630', .75, .3, 30, .4, 'stone')
    W, D, Hh = 4.2, 4.2, 2.5; P = []
    f = part('cube', ST, (0, 0, .2), scale=(W + .2, D + .2, .4), smooth=False); B.bevel(f, .04, 2); P.append(apply_all(f))
    w = part('cube', PL, (0, 0, .4 + Hh/2), scale=(W, D, Hh), smooth=False); P.append(w)
    for x, y in [(-W/2, -D/2), (W/2, -D/2), (-W/2, D/2), (W/2, D/2)]:
        p = part('cube', TIM, (x, y, .4 + Hh/2), scale=(.18, .18, Hh + .05), smooth=False); P.append(p)
    for y in (-D/2 - .01, D/2 + .01):
        for z in (.45, .4 + Hh*.5, .4 + Hh):
            P.append(part('cube', TIM, (0, y, z), scale=(W + .1, .12, .14), smooth=False))
        for xx in (-1.2, 1.2):
            P.append(part('cube', TIM, (xx, y, .4 + Hh*.75), (0, math.radians(35), 0), (.1, .12, 1.4), smooth=False))
    for x in (-W/2 - .01, W/2 + .01):
        for z in (.45, .4 + Hh):
            P.append(part('cube', TIM, (x, 0, z), scale=(.12, D + .1, .14), smooth=False))
    top = .4 + Hh; ridge = top + 2.0
    for y in (-D/2, D/2):
        me = bpy.data.meshes.new('g'); me.from_pydata([(-W/2, y, top), (W/2, y, top), (0, y, ridge)], [], [(0, 1, 2)]); g = new_obj('g', me)
        g.modifiers.new('sol', 'SOLIDIFY').thickness = .1; B.setmat(g, PL); P.append(apply_all(g))
    ang = math.atan2(ridge - top, W/2); L = math.hypot(W/2 + .45, (ridge - top) * (W/2 + .45) / (W/2))
    rows = 10
    for s in (-1, 1):
        for r in range(rows):
            t = (r + .5) / rows
            for q in range(14):
                P.append(part('cube', ROOF, (s*t*(W/2 + .45), -D/2 - .35 + (q + .5) * (D + .7)/14 + (r % 2)*.08, ridge + .08 - t*(W/2 + .45)*math.tan(ang) + r*.01), (0, s*ang, R.uniform(-.03, .03)), (L/rows + .07, (D + .7)/14 - .015, .06), smooth=False))
    P.append(limb((0, -D/2 - .4, ridge + .1), (0, D/2 + .4, ridge + .1), .1, .1, ROOF, 10))
    for k in range(10):
        P.append(part('cube', ST, (1.1, .9, top + .2 + k*.28), (0, 0, R.uniform(-.06, .06)), (.6, .6, .28), smooth=False))
    P.append(part('cube', ST, (1.1, .9, top + 3.1), scale=(.72, .72, .12), smooth=False))
    # door
    P.append(part('cube', TIM, (0, -D/2 - .02, .4 + 1.0), scale=(1.05, .08, 2.05), smooth=False))
    for k in range(5): P.append(part('cube', matx('door', '#5e3e22', .7, .25, 14, .4, 'wood'), (-.36 + k*.18, -D/2 - .05, 1.38), scale=(.17, .06, 1.9), smooth=False))
    for z in (.8, 1.9): P.append(part('cube', plain('iron', '#2a2a2c', .5, .8), (0, -D/2 - .09, z), scale=(.8, .02, .06), smooth=False))
    P.append(part('cube', ST, (0, -D/2 - .45, .08), scale=(1.4, .6, .16), smooth=False))
    for (x, y, rz) in [(1.3, -D/2, 0), (-1.3, -D/2, 0), (W/2, -.6, math.pi/2), (-W/2, .6, -math.pi/2)]:
        M = Matrix.Translation((x, y, 1.7)) @ Matrix.Rotation(rz, 4, 'Z')
        for loc, sc, m in [((0, -.02, 0), (.8, .04, .9), plain('glass', '#c8d8e0', .05, emit='#d8a860', strength=.4)), ((0, -.06, .47), (.95, .1, .1), TIM), ((0, -.06, -.47), (.95, .14, .1), TIM),
                           ((.45, -.06, 0), (.1, .1, 1.0), TIM), ((-.45, -.06, 0), (.1, .1, 1.0), TIM), ((0, -.07, 0), (.05, .06, .9), TIM), ((0, -.07, 0), (.8, .06, .05), TIM),
                           ((0, -.16, -.56), (.95, .26, .18), matx('box', '#5a3e24', .7, .2, 14, .3, 'wood'))]:
            o = part('cube', m, smooth=False); o.matrix_world = M @ Matrix.LocRotScale(Vector(loc), Euler((0, 0, 0)), Vector(sc)); P.append(o)
        for k in range(9):
            o = part('uv', plain('fl%d' % (k % 4), ['#c04060', '#e8c030', '#f0f0f0', '#8a60c0'][k % 4], .6), u=8, v=6, r=.05)
            o.matrix_world = M @ Matrix.Translation((-.38 + k*.095, -.2, -.42)); P.append(o)
            g = part('uv', matx('foliage', '#3f6a2a', .7, .2, 30, .2), u=8, v=6, r=.07); g.matrix_world = M @ Matrix.Translation((-.38 + k*.095, -.17, -.47)); P.append(g)
    return join(P, 'cottage')

# ---------------------------------------------------------------- scene
def sky(strength=1.0):
    w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; nt = w.node_tree
    bg = nt.nodes['Background']; bg.inputs['Color'].default_value = lin('#b4d2ec'); bg.inputs['Strength'].default_value = strength
    s = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); s.data.energy = 4.2; s.data.angle = math.radians(1.5); s.data.color = (1, .92, .8)
    s.rotation_euler = (math.radians(55), 0, math.radians(35)); link(s)

def ground(r, col='#5e7a3a'):
    g = prim('cyl', 'ground', seg=96, r1=r, r2=r, h=.2); g.location = (0, 0, -.1)
    B.setmat(g, matx('soil' if col != '#5e7a3a' else 'turf', col, .95, .25, 4, .5)); shade_smooth(g)
    s = prim('cyl', 'side', seg=96, r1=r*1.002, r2=r*.94, h=.6); s.location = (0, 0, -.5); B.setmat(s, matx('dirt', '#5a4430', .95, .3, 8, .6))
    return g

def grass_field(r, n, avoid=()):
    me = bpy.data.meshes.new('grass'); bm = bmesh.new()
    for k in range(n):
        a = R.random()*math.tau; d = math.sqrt(R.random())*r; x, y = math.cos(a)*d, math.sin(a)*d
        if any(math.hypot(x-ax, y-ay) < ar for ax, ay, ar in avoid): continue
        h = R.uniform(.12, .32); w = R.uniform(.006, .011); ang = R.random()*math.tau; bend = R.uniform(.03, .12)
        dx, dy = math.cos(ang), math.sin(ang); px, py = -dy, dx
        pts = [(x + px*w - dx*0, y + py*w, 0), (x - px*w, y - py*w, 0), (x - px*w*.6 + dx*bend*.3, y - py*w*.6 + dy*bend*.3, h*.5), (x + px*w*.6 + dx*bend*.3, y + py*w*.6 + dy*bend*.3, h*.5), (x + dx*bend, y + dy*bend, h)]
        vs = [bm.verts.new(p) for p in pts]; bm.faces.new((vs[0], vs[1], vs[2], vs[3])); bm.faces.new((vs[3], vs[2], vs[4]))
    bm.to_mesh(me); bm.free(); o = new_obj('grass', me)
    B.setmat(o, matx('blade', '#4a6e2a', .6, .25, 30, .0, grad=('#2e4a1a', '#8aa848'))); return shade_smooth(o)

def render(path, w=1400, h=950, samples=64):
    B.render(path, w, h, samples)

def sample_chars(out):
    reset(); sky(); ground(2.6); grass_field(2.5, 9000)
    for i, (x, rz) in enumerate([(-1.0, -15), (0, -55), (1.0, 180)]):
        a = adventurer_real(); a.location = (x, 0, 0); a.rotation_euler = (0, 0, math.radians(rz))
    camera((0, -5.2, 1.3), (0, 0, .95), 50); render(out + '/real-1-adventurer.png')
    reset(); sky(); ground(2.6); grass_field(2.5, 9000)
    f1 = fennick_real(); f1.location = (-.55, 0, 0); f1.rotation_euler = (0, 0, math.radians(-10))
    f2 = fennick_real(); f2.location = (.6, .1, 0); f2.rotation_euler = (0, 0, math.radians(-55))
    camera((0, -4.4, 1.45), (0, 0, 1.0), 50); render(out + '/real-2-old-fennick.png')

def sample_env(out):
    reset(); sky(); ground(9)
    pond = prim('cyl', 'pond', seg=64, r1=2.2, r2=2.2, h=.02); pond.location = (3.4, 1.6, .03); B.setmat(pond, plain('water', '#2a5a7a', .04)); shade_smooth(pond)
    sand = prim('cyl', 'shore', seg=64, r1=2.7, r2=2.7, h=.02); sand.location = (3.4, 1.6, .005); B.setmat(sand, matx('sand', '#b8a47a', .95, .2, 20, .3))
    for k in range(70):
        a = R.random()*math.tau; rr = R.uniform(2.1, 2.5); x, y = 3.4 + math.cos(a)*rr, 1.6 + math.sin(a)*rr
        limb((x, y, 0), (x + R.uniform(-.06, .06), y + R.uniform(-.06, .06), R.uniform(.6, 1.1)), .008, .004, matx('reed', '#6a7a3a', .7, .2, 30, .1), 5)
    path = prim('cube', 'path', ); place(path, (-.6, .2, .012), (0, 0, .45), (1.4, 18, .02)); B.setmat(path, matx('path', '#7a6448', .95, .3, 6, .6, 'stone'))
    c = cottage_real(); c.location = (-3.6, 3.2, 0); c.rotation_euler = (0, 0, math.radians(-25))
    for kind, loc, rz, h in [('tree', (1.6, 4.6, 0), .3, 5.2), ('oak', (5.6, -1.4, 0), 1, 5.5), ('tree', (-6.6, -.8, 0), 2, 4.8), ('pine', (-1.2, 7.2, 0), 0, 7)]:
        t = tree_real(kind, h); t.location = loc; t.rotation_euler = (0, 0, rz)
    r1 = rock_real('copper'); r1.location = (-2.4, -2.6, 0); r2 = rock_real('tin'); r2.location = (-.6, -4.0, 0); r2.rotation_euler = (0, 0, 2)
    p = adventurer_real(); p.location = (.9, 2.4, 0); p.rotation_euler = (0, 0, math.radians(200))
    grass_field(8.8, 40000, avoid=[(3.4, 1.6, 2.75), (-3.6, 3.2, 3.1)])
    camera((12, -13.5, 11.5), (0, .5, .6), 35); render(out + '/real-3-environment.png', 1400, 1000, 48)
    camera((-1.0, -8.0, 1.8), (-1.6, -3.0, .6), 45); render(out + '/real-4-resources.png', 1400, 950, 48)

if __name__ == '__main__':
    what = sys.argv[1] if len(sys.argv) > 1 else 'samples'; out = '/tmp/ashvale-samples'; os.makedirs(out, exist_ok=True)
    if what in ('chars', 'samples'): sample_chars(out)
    if what in ('env', 'samples'): sample_env(out)
    if what == 'test':
        for f in (adventurer_real, fennick_real, lambda: tree_real('tree'), lambda: tree_real('oak'), lambda: tree_real('pine'), rock_real, cottage_real):
            reset(); o = f(); print(o.name, sum(len(p.vertices) - 2 for p in o.data.polygons), 'tris', flush=True)
