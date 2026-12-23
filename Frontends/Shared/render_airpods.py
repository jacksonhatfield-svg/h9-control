"""Product render of first-generation AirPods Pro, built from scratch in Blender as a sibling of render.py.

Needs Blender 5.x as a Python module (pip install bpy numpy pillow) and render.py in the same folder,
which supplies the softboxes, mesh helpers, framing and alpha-safe resizing. No external assets, logos,
baked ground or shadow. The likeness comes from general knowledge, not from reference photos.

    python render_airpods.py                       both views at final quality, next to this file (about 12 minutes on 4 cores)
    python render_airpods.py --view top            only the pair seen from above, airpods-top-small.webp
    python render_airpods.py --quick --out DIR     rough draft into another folder

The body is one signed distance field (head, stem and nozzle blended, details carved in), meshed with
surface nets and snapped back to the exact surface, so there are no joins to hide.
Units: modelled in mm, then scaled by S. +X faces away from the head, -Y is forward, Z is up.
"""
import argparse, math, os, sys
import bpy
import numpy as np
from mathutils import Matrix, Vector
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.dont_write_bytecode = True
from render import catmull, fit, grid, material, node, resize, softbox  # noqa: E402

S = .40                      # Blender units per mm: puts the pair at the size render.py lights
SS = 1.6
SIZE = (1280, 1600)


def unit(v):
    v = np.array(v, float)
    return v / np.linalg.norm(v)


# ------------------------------------------------------------------ the body as a distance field
STEM_BOTTOM = -17.0
HEAD = np.array([-5.0, 2.6, 6.6])
CANAL = unit((-.80, -.50, .16))           # the way the tip points: inward, forward, slightly up
TIP_BASE = HEAD + CANAL * 8.3


def frame(n, up):
    """Axes (u across, v along) in the plane facing n."""
    n = unit(n)
    v = np.array(up, float)
    v = unit(v - n * (v @ n))
    return np.cross(v, n), v, n


VENT = dict(c=(0.4, 1.9, 10.2), n=(.80, .02, .60), up=(-.45, .30, 1), half=(1.28, 3.3), depth=.30, edge=.10)
INNER = dict(c=None, n=(-.34, -.86, .56), up=(-.35, .3, 1), half=(.62, 1.75), depth=.28, edge=.09)
PRESS = dict(c=(0, 0, -6.6), n=(.90, -.44, 0), up=(0, 0, 1), half=(1.55, 5.6), depth=.32, edge=1.0, back=0)


def pill(p, d):
    u, v, n = frame(d['n'], d['up'])
    q = p - np.array(d['c'])
    a, b = q @ u, q @ v
    r, h = d['half']
    dist = np.hypot(a, np.maximum(np.abs(b) - (h - r), 0)) - r
    return np.where(q @ n > d.get('back', -2.6), dist, 9.0), a, b


def ellipsoid(p, c, r, axes=None):
    q = p - c
    if axes is not None:
        q = q @ axes.T
    k0 = np.linalg.norm(q / r, axis=1)
    k1 = np.linalg.norm(q / np.square(r), axis=1)
    return k0 * (k0 - 1) / np.maximum(k1, 1e-6)


def smin(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * h * k / 6


def step(x):
    t = np.clip(x, 0, 1)
    return t * t * t * (t * (6 * t - 15) + 10)


CANAL_AXES = np.stack(frame(CANAL, (0, .25, 1)))      # rows: across, along the oval, outwards


def stem(p):
    top = 6.5
    z = p[:, 2]
    f = np.clip((z - STEM_BOTTOM) / (top - STEM_BOTTOM), 0, 1)
    hx, hy = 2.72 + .30 * f, 2.62 + .35 * f              # opens very slightly towards the head
    x, y = p[:, 0] + .1 * f, p[:, 1] - .5 * f * f
    e = 2.5
    d = (np.abs(x / hx) ** e + np.abs(y / hy) ** e) ** (1 / e)
    d = (d - 1) * np.minimum(hx, hy)
    return -smin(smin(-d, z - STEM_BOTTOM, 1.0), top + 1.5 - z, 6.0)


def smooth_body(p):
    head = ellipsoid(p, HEAD, np.array([7.6, 8.7, 7.3]))
    neck = ellipsoid(p, HEAD + CANAL * 3.6, np.array([4.9, 5.7, 5.6]), CANAL_AXES)
    q = (p - HEAD) @ CANAL_AXES.T
    noz = np.maximum((np.hypot(q[:, 0] / 2.7, q[:, 1] / 3.5) - 1) * 2.7, np.abs(q[:, 2] - 5) - 5.2)
    f = smin(head, neck, 5.0)
    f = smin(f, stem(p), 6.0)
    return smin(f, noz, 1.6)


def seam(p):
    """Parting line between the outer shell and the ear side."""
    q = (p - HEAD) @ CANAL_AXES.T
    return q[:, 2] - 2.2 - .020 * q[:, 1] ** 2


RING_TOP = STEM_BOTTOM + 1.25


def settle(d):
    """Put a vent's centre on the skin of the head, along its own facing direction."""
    n, t = unit(d['n']), np.linspace(3, 14, 2000)
    pts = HEAD + t[:, None] * n
    d['c'] = pts[np.argmax(smooth_body(pts) > 0)]


settle(INNER)


def body(p):
    f = smooth_body(p)
    for d in (VENT, INNER, PRESS):
        f = f + d['depth'] * step(-pill(p, d)[0] / d['edge'])
    f = f + .055 * np.exp(-(seam(p) / .055) ** 2)
    f = f + .06 * np.exp(-((p[:, 2] - RING_TOP) / .06) ** 2)
    end = np.hypot(p[:, 0] / 1.75, p[:, 1] / 1.65) - 1
    return f + .35 * step(-end / .10) * (p[:, 2] < STEM_BOTTOM + 1)


def chunked(fn, p, n=400_000):
    return np.concatenate([fn(p[i:i + n]) for i in range(0, len(p), n)])


def gradient(p, e=.012):
    return np.stack([chunked(body, p + e * a) - chunked(body, p - e * a) for a in np.eye(3)], 1) / (2 * e)


def mesh_body(h):
    """Surface nets on a sparse lattice, then Newton steps onto the true surface."""
    B = 8
    lo, hi = np.array([-16.5, -8.0, -18.0]), np.array([4.5, 12.6, 15.5])
    nb = np.ceil((hi - lo) / (h * B)).astype(int)
    n = nb * B
    F = np.full(n, 1.0, np.float32)
    I = np.stack(np.meshgrid(*[np.arange(k) for k in nb], indexing='ij'), -1).reshape(-1, 3)
    d = chunked(smooth_body, lo + (I * B + B / 2) * h)
    live = np.abs(d) < h * B * 1.9 + .5
    for i in I[(d < 0) & ~live]:
        F[tuple(slice(k * B, k * B + B) for k in i)] = -1
    o = np.stack(np.meshgrid(*[np.arange(B)] * 3, indexing='ij'), -1).reshape(-1, 3)
    act = I[live]
    for i in range(0, len(act), 800):
        g = (act[i:i + 800, None] * B + o[None]).reshape(-1, 3)
        F[g[:, 0], g[:, 1], g[:, 2]] = body(lo + g * h)
    neg = F < 0
    cnt = np.zeros(n - 1, np.int8)
    for a in (0, 1):
        for b in (0, 1):
            for e in (0, 1):
                cnt += neg[a:n[0] - 1 + a, b:n[1] - 1 + b, e:n[2] - 1 + e]
    cells = np.argwhere((cnt > 0) & (cnt < 8))
    index = np.full(n - 1, -1, np.int32)
    index[tuple(cells.T)] = np.arange(len(cells))
    faces = []
    for ax in range(3):
        b, e = (ax + 1) % 3, (ax + 2) % 3
        s0, s1 = [slice(None)] * 3, [slice(None)] * 3
        s0[ax], s1[ax] = slice(0, -1), slice(1, None)
        A, C = neg[tuple(s0)], neg[tuple(s1)]
        k = np.argwhere(A != C)
        k = k[(k[:, b] > 0) & (k[:, e] > 0) & (k[:, b] < n[b] - 1) & (k[:, e] < n[e] - 1)]
        inside = A[tuple(k.T)]
        ob, oe = np.eye(3, dtype=int)[b], np.eye(3, dtype=int)[e]
        q = np.stack([index[tuple((k - x).T)] for x in (ob + oe, oe, 0 * ob, ob)], 1)
        q[~inside] = q[~inside][:, ::-1]
        faces.append(q)
    P = lo + (cells + .5) * h
    for _ in range(6):
        g = gradient(P)
        P -= np.clip(chunked(body, P)[:, None] * g / np.maximum((g * g).sum(1), .25)[:, None], -h, h)
    return P, np.vstack(faces), gradient(P)


def add_body(name, mat, geo, mirror):
    P, F, N = (x.copy() for x in geo)
    att = {'press': pill(P, PRESS)[0], 'ring': P[:, 2] - RING_TOP,
           'end': np.where(P[:, 2] < STEM_BOTTOM + 1, np.hypot(P[:, 0] / 1.75, P[:, 1] / 1.65) - 1, 1)}
    v1, a1, b1 = pill(P, VENT)
    v2, a2, b2 = pill(P, INNER)
    near = v1 < v2
    att['vent'] = np.minimum(v1, v2)
    hole = np.stack([np.where(near, a1, a2), np.where(near, b1, b2), 0 * a1], 1)
    lower = P[:, 2] < STEM_BOTTOM + 1
    hole[lower] = P[lower] * [1, 1, 0]
    att['seam'] = np.abs(seam(P))
    if mirror:
        P[:, 1] *= -1
        N[:, 1] *= -1
        F = F[:, ::-1]
    me = bpy.data.meshes.new(name)
    me.vertices.add(len(P))
    me.vertices.foreach_set('co', (P * S).ravel())
    me.loops.add(F.size)
    me.loops.foreach_set('vertex_index', F.ravel().astype('i4'))
    me.polygons.add(len(F))
    me.polygons.foreach_set('loop_start', np.arange(0, F.size, 4, dtype='i4'))
    me.materials.append(mat)
    me.update(calc_edges=True)
    me.shade_smooth()
    me.normals_split_custom_set_from_vertices(N / np.linalg.norm(N, axis=1)[:, None])
    for k, v in att.items():
        me.attributes.new(k, 'FLOAT', 'POINT').data.foreach_set('value', v.astype('f4'))
    me.attributes.new('hole', 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', hole.astype('f4').ravel())
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    return ob


# ------------------------------------------------------------------ silicone tip
def add_tip(name, M, mirror):
    """Oval mushroom: rolled opening, dome, thin skirt, and the tube that grips the nozzle."""
    #        radius, distance out from TIP_BASE along the canal
    outer = catmull([(2.15, 4.2, 0), (2.10, 5.5, 0), (2.32, 6.35, 0), (2.85, 6.60, 0), (3.55, 6.15, 0), (4.45, 4.7, 0), (5.10, 2.9, 0),
                     (5.42, 1.1, 0), (5.45, -.1, 0), (5.36, -.62, 0), (5.17, -.72, 0), (5.02, -.45, 0), (4.95, .9, 0),
                     (4.45, 2.7, 0), (3.6, 4.2, 0), (3.0, 4.5, 0), (2.85, 3.6, 0), (2.8, 0, 0), (2.8, -1.2, 0)], 220)[0][:, :2]
    th = np.linspace(0, 2 * np.pi, 220, endpoint=False)

    def sweep(prof):
        r, t = prof[:, 0], prof[:, 1]
        oval = 1.0 + .20 * np.clip(r / 5, 0, 1)
        P = (np.outer(r * .93, np.cos(th))[..., None] * CANAL_AXES[0] + np.outer(r * oval, np.sin(th))[..., None] * CANAL_AXES[1]
             + t[:, None, None] * CANAL_AXES[2] + TIP_BASE)
        return P * (S, -S if mirror else S, S)
    r = np.linspace(2.25, .02, 40)
    disc = grid(name + '_mesh', sweep(np.stack([r, 4.85 + .12 * (1 - (r / 2.25) ** 2)], 1)), [M['mesh']], sharp=0, flip=mirror)
    a = np.stack([np.outer(r, np.cos(th)), np.outer(r, np.sin(th)), np.zeros((40, 220))], -1)
    disc.data.attributes.new('hole', 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', a.astype('f4').ravel())
    return [grid(name, sweep(outer), [M['silicone']], sharp=0, flip=mirror), disc]


# ------------------------------------------------------------------ materials
def math_node(nt, op, a, b):
    return node(nt, 'ShaderNodeMath', {0: a, 1: b}, operation=op).outputs[0]


def mix_colour(nt, fac, a, b):
    m = nt.nodes.new('ShaderNodeMix')
    m.data_type = 'RGBA'
    nt.links.new(fac, m.inputs[0])
    ins = [s for s in m.inputs if s.type == 'RGBA']
    ins[0].default_value, ins[1].default_value = a, b
    return next(o for o in m.outputs if o.type == 'RGBA')


def perforation(nt, pitch):
    """Hexagonal grid of holes: 1 on the metal, 0 in a hole."""
    v = node(nt, 'ShaderNodeAttribute', attribute_name='hole').outputs['Vector']
    x = node(nt, 'ShaderNodeSeparateXYZ', {0: v})
    out = []
    for off in (0, .5):
        d = []
        for k, period in ((0, pitch), (1, pitch * 3 ** .5)):
            f = math_node(nt, 'FLOORED_MODULO', math_node(nt, 'ADD', x.outputs[k], 50 * period + off * period), period)
            d.append(math_node(nt, 'SUBTRACT', f, period / 2))
        d = [math_node(nt, 'MULTIPLY', q, q) for q in d]
        out.append(math_node(nt, 'SQRT', math_node(nt, 'ADD', *d), 0))
    d = math_node(nt, 'MINIMUM', *out)
    return node(nt, 'ShaderNodeMapRange', {'Value': d, 'From Min': .27 * pitch, 'From Max': .39 * pitch}).outputs[0]


def grille(nt, pitch):
    b = nt.nodes.new('ShaderNodeBsdfPrincipled')
    h = perforation(nt, pitch)
    nt.links.new(mix_colour(nt, h, (.0015, .0015, .0016, 1), (.012, .012, .013, 1)), b.inputs['Base Color'])
    b.inputs['Specular IOR Level'].default_value = .18
    b.inputs['Roughness'].default_value = .42
    bump = node(nt, 'ShaderNodeBump', {'Height': h, 'Strength': .5, 'Distance': .02})
    nt.links.new(bump.outputs[0], b.inputs['Normal'])
    return b


def edge_shade(nt, colour, socket, depth, start=.20):
    """Darken towards grazing angles, as black flags beside a white product do, so its outline holds on a pale page."""
    f = node(nt, 'ShaderNodeLayerWeight', {'Blend': .5}).outputs['Facing']
    k = node(nt, 'ShaderNodeMapRange', {'Value': f, 'From Min': start, 'From Max': 1.0, 'To Min': 1.0, 'To Max': depth},
             interpolation_type='SMOOTHSTEP').outputs[0]
    m = node(nt, 'ShaderNodeVectorMath', {0: colour, 3: k}, operation='SCALE').outputs[0]
    nt.links.new(m, socket)


WHITE = (.80, .80, .795, 1)


def make_materials():
    M = {}
    M['shell'] = m = bpy.data.materials.new('shell')
    m.use_nodes = True
    nt = m.node_tree
    white = nt.nodes['Principled BSDF']
    for k, v in {'Roughness': .09, 'IOR': 1.52, 'Subsurface Weight': .12,
                 'Subsurface Radius': (.5, .45, .4), 'Subsurface Scale': .35}.items():
        white.inputs[k].default_value = v
    chrome = nt.nodes.new('ShaderNodeBsdfPrincipled')
    chrome.inputs['Base Color'].default_value = (.90, .90, .91, 1)
    chrome.inputs['Metallic'].default_value = 1
    chrome.inputs['Roughness'].default_value = .20
    black = grille(nt, .235)

    def att(n):
        return node(nt, 'ShaderNodeAttribute', attribute_name=n).outputs['Fac']
    # A dark hairline inside the parting line; the groove itself is modelled.
    line = node(nt, 'ShaderNodeMapRange', {'Value': att('seam'), 'From Min': .02, 'From Max': .075, 'To Min': .45, 'To Max': 1.0}).outputs[0]
    edge_shade(nt, mix_colour(nt, line, (.12, .12, .12, 1), WHITE), white.inputs['Base Color'], .30)
    s = white.outputs[0]
    for name, t, sh in (('ring', 0, chrome), ('end', -.02, black), ('vent', -.015, black)):
        s = node(nt, 'ShaderNodeMixShader', {0: math_node(nt, 'LESS_THAN', att(name), t), 1: s, 2: sh.outputs[0]}).outputs[0]
    nt.links.new(s, nt.nodes['Material Output'].inputs['Surface'])

    M['silicone'], nt, b = material('silicone', Base_Color=(.80, .80, .79, 1), Roughness=.30, IOR=1.41, Subsurface_Weight=.85,
                             Subsurface_Radius=(1.0, .95, .9), Subsurface_Scale=.55, Transmission_Weight=.35)
    tint = nt.nodes.new('ShaderNodeRGB')
    tint.outputs[0].default_value = (.90, .90, .895, 1)
    edge_shade(nt, tint.outputs[0], b.inputs['Base Color'], .38)
    M['mesh'] = m = bpy.data.materials.new('mesh')
    m.use_nodes = True
    m.node_tree.links.new(grille(m.node_tree, .30).outputs[0], m.node_tree.nodes['Material Output'].inputs['Surface'])
    return M


# ------------------------------------------------------------------ scene
# Camera looks along +Y from slightly above. Turn is about Z (0 shows the outer face), then pitch and roll as seen in frame.
PAIR = [
    dict(name='outer', mirror=False, turn=28, pitch=4, roll=-16, at=(3.5, 2.0, 2.8)),
    dict(name='inner', mirror=True, turn=235, pitch=-4, roll=14, at=(-3.7, -2.0, -2.8)),
]


def light():
    c = (0, 0, 0)
    softbox('key', (46, -26, 40), c, 28, 32, 40, .8)          # broad and high, from the right as on the H9
    softbox('strip', (-46, -36, 10), c, 8, 72, 21, .75)        # one long window reflection down the left of each form
    softbox('top', (-10, 12, 56), c, 40, 20, 10)
    softbox('low', (10, -44, -34), c, 40, 12, 14, .6)          # lifts the chrome rings
    w = bpy.data.worlds.new('w')
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (.05, .05, .05, 1)
    w.node_tree.nodes['Background'].inputs[1].default_value = 1
    bpy.context.scene.world = w


def add_bud(name, M, geo, mirror, matrix):
    obs = [add_body(name, M['shell'], geo, mirror)] + add_tip(name + '_tip', M, mirror)
    for ob in obs:
        ob.matrix_world = matrix
    return obs


def build_hero(M, geo):
    centre = Matrix.Translation(Vector((4.5, 0, 1.5)) * S)
    for p in PAIR:
        add_bud(p['name'], M, geo, p['mirror'],
                Matrix.Translation(p['at']) @ Matrix.Rotation(math.radians(p['roll']), 4, 'Y')
                @ Matrix.Rotation(math.radians(p['pitch']), 4, 'X') @ Matrix.Rotation(math.radians(p['turn'] - 90), 4, 'Z') @ centre)
    light()


GAP = 3.0                    # space between the tips in the top view, in bud widths


def build_top(M, geo):
    """Both buds as worn, seen from above with the nose (-Y) up the picture. The unmirrored bud is the left one."""
    x = np.concatenate([geo[0][:, 0], [(TIP_BASE + CANAL * 6.6)[0] - 2.6]])
    shift = -x.min() + GAP / 2 * np.ptp(x)
    add_bud('left', M, geo, False, Matrix.Translation((shift * S, 0, 0)))
    add_bud('right', M, geo, True, Matrix.Translation((-shift * S, 0, 0)) @ Matrix.Rotation(math.pi, 4, 'Z'))
    light()
    turn = Matrix.Rotation(math.pi, 4, 'Z') @ Matrix.Rotation(-math.pi / 2, 4, 'X')     # keep the hero's light relative to the camera
    for ob in bpy.context.scene.objects:
        if ob.type == 'LIGHT':
            ob.matrix_world = turn @ Matrix.LocRotScale(ob.location, ob.rotation_euler, None)


def render(view, size, samples, out, cell):
    """Render at `size`; the caller reduces it."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    geo = mesh_body(cell)
    print('body vertices', len(geo[0]), flush=True)
    (build_hero if view == 'hero' else build_top)(make_materials(), geo)
    sc = bpy.context.scene
    cam = bpy.data.cameras.new('cam')
    cam.lens, cam.sensor_width, cam.sensor_height, cam.clip_end, cam.sensor_fit = 135, 36, 36, 1000, 'VERTICAL'
    ob = bpy.data.objects.new('cam', cam)
    bpy.context.collection.objects.link(ob)
    if view == 'hero':
        e = math.radians(9)
        ob.location = 79 * Vector((0, -math.cos(e), math.sin(e)))
        ob.rotation_euler = (-ob.location).to_track_quat('-Z', 'Y').to_euler()
    else:
        ob.location, ob.rotation_euler = (0, 0, 79), (0, 0, math.pi)
    sc.camera = ob
    sc.render.resolution_x, sc.render.resolution_y = size
    sc.render.engine = 'CYCLES'
    cy = sc.cycles
    cy.samples, cy.use_adaptive_sampling, cy.adaptive_threshold = samples, True, .01
    cy.use_denoising, cy.denoiser = True, 'OPENIMAGEDENOISE'
    cy.max_bounces, cy.sample_clamp_indirect = 8, 4
    cy.caustics_reflective = cy.caustics_refractive = False
    sc.render.film_transparent = True
    sc.view_settings.view_transform = 'AgX'
    sc.view_settings.look = 'AgX - Medium High Contrast'
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGBA'
    path = os.path.join(out, f'airpods-{view}.png')
    sc.render.filepath = path
    sc.view_settings.exposure = .15 if view == 'hero' else -.55      # small on a pale page: outline before sparkle
    fit(sc, ob, margin=.024, ortho=view == 'top')
    bpy.ops.render.render(write_still=True)
    return path


def save_webp(im, out, limit):
    for q in (92, 90, 86, 82, 78, 72):
        im.save(out, 'WEBP', quality=q, alpha_quality=95, method=6)
        if os.path.getsize(out) < limit:
            break


def hero(out, scale, ss, samples, cell):
    path = render('hero', [round(k * scale * ss) for k in SIZE], samples, out, cell)
    im = resize(Image.open(path), [round(k * scale) for k in SIZE])
    im.save(path, optimize=True)
    save_webp(resize(im, (720, 900)), os.path.join(out, 'airpods-hero-small.webp'), 90_000)


def top(out, samples, cell):
    path = render('top', (1440, 400), samples, out, cell)
    im = Image.open(path)
    im.load()
    os.remove(path)
    x0, y0, x1, y1 = im.getchannel('A').point(lambda a: 255 * (a > 8)).getbbox()
    im = im.crop((x0 - 12, y0 - 12, x1 + 12, y1 + 12))
    save_webp(resize(im, (480, round(480 * im.height / im.width))), os.path.join(out, 'airpods-top-small.webp'), 40_000)


if __name__ == '__main__':
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--view', choices=['hero', 'top', 'both'], default='both')
    ap.add_argument('--quick', action='store_true')
    ap.add_argument('--scale', type=float)
    ap.add_argument('--samples', type=int)
    ap.add_argument('--cell', type=float, help='body mesh cell in mm')
    ap.add_argument('--out', default=HERE)
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    samples, cell = a.samples or (24 if a.quick else 80), a.cell or (.13 if a.quick else .055)
    if a.view != 'top':
        hero(a.out, a.scale or (.32 if a.quick else 1), 1.0 if a.quick else SS, samples, cell)
    if a.view != 'hero':
        top(a.out, samples, cell)
