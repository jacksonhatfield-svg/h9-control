"""Product render of black first-generation over-ear headphones, built from scratch in Blender.

Needs Blender 5.x as a Python module (pip install bpy numpy pillow). Everything is
modelled and lit in code: no external assets, no logos, no baked ground or shadow.

    python render.py                      both views at final quality, next to this file (about 7 minutes on 4 cores)
    python render.py --view hero          one view only
    python render.py --quick --out /tmp/x one-minute drafts into another folder

Units: 1 Blender unit = 1 cm. X is across the head, Y is front (-) to back (+), Z is up.
"""
import argparse, math, os
import bpy
import numpy as np
from mathutils import Matrix, Vector
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
rng = np.random.default_rng(9)


# ------------------------------------------------------------------ geometry helpers
def smooth(a, b, x):
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def fillet(points, n=6):
    """Round a polyline. Each point is (u, v) or (u, v, radius)."""
    out = []
    for i, p in enumerate(points):
        q = np.array(p[:2], float)
        r = p[2] if len(p) > 2 else 0
        if r == 0 or i in (0, len(points) - 1):
            out.append(q)
            continue
        a = np.array(points[i - 1][:2], float) - q
        b = np.array(points[i + 1][:2], float) - q
        la, lb = np.linalg.norm(a), np.linalg.norm(b)
        a, b = a / la, b / lb
        half = math.acos(np.clip(a @ b, -1, 1)) / 2
        d = min(r / math.tan(half), la * .49, lb * .49)
        p0, p1 = q + a * d, q + b * d
        for t in np.linspace(0, 1, n + 1):   # near-circular quadratic blend
            out.append((1 - t) ** 2 * p0 + 2 * t * (1 - t) * q + t * t * p1)
    return np.array(out)


def resample(poly, step):
    """Subdivide long straight runs so displaced or curved surfaces stay smooth."""
    out = [poly[0]]
    for a, b in zip(poly[:-1], poly[1:]):
        k = max(1, int(np.linalg.norm(b - a) / step))
        out += [a + (b - a) * (j / k) for j in range(1, k + 1)]
    return np.array(out)


def catmull(ctrl, n):
    """Centripetal-ish smooth curve through control points, evenly spaced by arc length."""
    c = np.array(ctrl, float)
    c = np.vstack([2 * c[0] - c[1], c, 2 * c[-1] - c[-2]])
    pts = []
    for i in range(1, len(c) - 2):
        p0, p1, p2, p3 = c[i - 1:i + 3]
        for t in np.linspace(0, 1, 40, endpoint=False):
            pts.append(.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t ** 2
                             + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3))
    pts.append(c[-2])
    pts = np.array(pts)
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]
    si = np.linspace(0, s[-1], n)
    return np.stack([np.interp(si, s, pts[:, k]) for k in range(3)], 1), si


def periodic_noise(theta, octaves):
    """Sum of random-phase harmonics, seamless around a loop. octaves = [(freq, amp), ...]"""
    out = np.zeros_like(theta)
    for f, a in octaves:
        for df in range(-3, 4):
            out += a / 2.6 * np.sin((f + df) * theta + rng.uniform(0, 6.283)) * rng.uniform(.4, 1)
    return out


def grid(name, P, mats, close_v=True, close_u=False, uv=None, matrix=None,
         mat_index=None, sharp=32, caps=False, flip=False):
    """Mesh from an (nu, nv, 3) array of positions."""
    nu, nv = P.shape[:2]
    iu = np.arange(nu if close_u else nu - 1)
    iv = np.arange(nv if close_v else nv - 1)
    U, V = np.meshgrid(iu, iv, indexing='ij')
    U2, V2 = (U + 1) % nu, (V + 1) % nv
    F = np.stack([U * nv + V, U2 * nv + V, U2 * nv + V2, U * nv + V2], -1).reshape(-1, 4)
    if flip:
        F = F[:, ::-1]
    faces = F.tolist()
    if caps:
        a, b = list(range(nv)), list(range((nu - 1) * nv, nu * nv))
        faces += [a[::-1] if flip else a, b if flip else b[::-1]]
    me = bpy.data.meshes.new(name)
    me.from_pydata(P.reshape(-1, 3).tolist(), [], faces)
    for m in mats:
        me.materials.append(m)
    if mat_index is not None:
        idx = np.array([mat_index(u, v) for u, v in zip(U.ravel(), V.ravel())] + [0] * (len(faces) - len(F)))
        me.polygons.foreach_set('material_index', idx.astype('i4'))
    if uv is not None:
        lay = me.uv_layers.new(name='UVMap')
        us, vs = uv                       # real-world lengths along and around
        cu = np.stack([us[U], us[U + 1 if not close_u else np.minimum(U + 1, len(us) - 1)]], -1)
        co = np.zeros((len(F), 4, 2))
        u0, u1 = cu[..., 0].ravel(), cu[..., 1].ravel()
        v0, v1 = vs[V].ravel(), vs[V + 1].ravel()
        order = [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]
        if flip:
            order = order[::-1]
        for k, (a, b) in enumerate(order):
            co[:, k, 0], co[:, k, 1] = a, b
        flat = np.zeros(len(me.loops) * 2)
        flat[:co.size] = co.ravel()
        lay.data.foreach_set('uv', flat)
    me.shade_smooth()
    if sharp:
        me.set_sharp_from_angle(angle=math.radians(sharp))
    me.validate()
    me.update()
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    if matrix is not None:
        ob.matrix_world = matrix
    return ob


# ------------------------------------------------------------------ materials
def material(name, **inputs):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes['Principled BSDF']
    for k, v in inputs.items():
        k = k.replace('_', ' ')
        b.inputs[k].default_value = (v, v, v, 1) if k in ('Base Color', 'Sheen Tint') and np.isscalar(v) else v
    return m, nt, b


def node(nt, kind, inputs=None, **attrs):
    n = nt.nodes.new(kind)
    for k, v in attrs.items():
        setattr(n, k, v)
    for k, v in (inputs or {}).items():
        if isinstance(v, bpy.types.NodeSocket):
            nt.links.new(v, n.inputs[k])
        else:
            n.inputs[k].default_value = v
    return n


def make_materials():
    M = {}

    # Lambskin and cowhide: pebbled grain broken up by a slower noise, soft sheen.
    for name, scale, bump, rough, base in (('lambskin', 28, .11, .43, .011), ('cowhide', 36, .13, .46, .012)):
        m, nt, b = material(name, Base_Color=base, Roughness=rough, Specular_IOR_Level=.42,
                            Sheen_Weight=.10, Sheen_Roughness=.45, Sheen_Tint=.8)
        co = node(nt, 'ShaderNodeTexCoord').outputs['Object']
        warp = node(nt, 'ShaderNodeTexNoise', {'Vector': co, 'Scale': 6.0, 'Detail': 3})
        mix = node(nt, 'ShaderNodeMixRGB', {'Fac': .05, 'Color1': co, 'Color2': warp.outputs['Color']})
        vor = node(nt, 'ShaderNodeTexVoronoi', {'Vector': mix.outputs[0], 'Scale': scale, 'Smoothness': .55},
                   feature='SMOOTH_F1')
        fine = node(nt, 'ShaderNodeTexNoise', {'Vector': co, 'Scale': 45.0, 'Detail': 3})
        h = node(nt, 'ShaderNodeMath', {0: vor.outputs['Distance'], 1: -1.0}, operation='MULTIPLY')
        h2 = node(nt, 'ShaderNodeMath', {0: fine.outputs[0], 1: .25, 2: h.outputs[0]}, operation='MULTIPLY_ADD')
        bp = node(nt, 'ShaderNodeBump', {'Height': h2.outputs[0], 'Strength': bump, 'Distance': .03})
        nt.links.new(bp.outputs[0], b.inputs['Normal'])
        slow = node(nt, 'ShaderNodeTexNoise', {'Vector': co, 'Scale': 1.1, 'Detail': 4})
        rr = node(nt, 'ShaderNodeMapRange', {'Value': slow.outputs[0], 'From Min': .3, 'From Max': .7,
                                             'To Min': rough - .03, 'To Max': rough + .035})
        nt.links.new(rr.outputs[0], b.inputs['Roughness'])
        M[name] = m

    # Spun, black-anodised aluminium: circular tangent plus faint concentric tool marks.
    m, nt, b = material('spun', Base_Color=.105, Metallic=1.0, Roughness=.30, Anisotropic=.78)
    tan = node(nt, 'ShaderNodeTangent', direction_type='RADIAL', axis='X')
    nt.links.new(tan.outputs[0], b.inputs['Tangent'])
    co = node(nt, 'ShaderNodeTexCoord').outputs['Object']
    sep = node(nt, 'ShaderNodeSeparateXYZ', {'Vector': co})
    y2 = node(nt, 'ShaderNodeMath', {0: sep.outputs[1], 1: sep.outputs[1]}, operation='MULTIPLY')
    r2 = node(nt, 'ShaderNodeMath', {0: sep.outputs[2], 1: sep.outputs[2], 2: y2.outputs[0]}, operation='MULTIPLY_ADD')
    r = node(nt, 'ShaderNodeMath', {0: r2.outputs[0]}, operation='SQRT')
    tool = node(nt, 'ShaderNodeTexNoise', {'W': r.outputs[0], 'Scale': 42.0, 'Detail': 6, 'Roughness': .75},
                noise_dimensions='1D')
    rr = node(nt, 'ShaderNodeMapRange', {'Value': tool.outputs[0], 'From Min': .25, 'From Max': .75,
                                         'To Min': .23, 'To Max': .37})
    nt.links.new(rr.outputs[0], b.inputs['Roughness'])
    bp = node(nt, 'ShaderNodeBump', {'Height': tool.outputs[0], 'Strength': .05, 'Distance': .01})
    nt.links.new(bp.outputs[0], b.inputs['Normal'])
    M['spun'] = m

    M['edge'] = material('edge', Base_Color=.34, Metallic=1.0, Roughness=.18)[0]      # diamond-cut edges

    # Bead-blasted anodised aluminium for the arms and sleeves.
    m, nt, b = material('anodised', Base_Color=.055, Metallic=1.0, Roughness=.27)
    co = node(nt, 'ShaderNodeTexCoord').outputs['Object']
    n = node(nt, 'ShaderNodeTexNoise', {'Vector': co, 'Scale': 120.0, 'Detail': 2})
    bp = node(nt, 'ShaderNodeBump', {'Height': n.outputs[0], 'Strength': .06, 'Distance': .01})
    nt.links.new(bp.outputs[0], b.inputs['Normal'])
    M['anodised'] = m

    # Matt body.
    m, nt, b = material('body', Base_Color=.014, Roughness=.46, Specular_IOR_Level=.45)
    co = node(nt, 'ShaderNodeTexCoord').outputs['Object']
    n = node(nt, 'ShaderNodeTexNoise', {'Vector': co, 'Scale': 90.0, 'Detail': 2})
    bp = node(nt, 'ShaderNodeBump', {'Height': n.outputs[0], 'Strength': .08, 'Distance': .01})
    nt.links.new(bp.outputs[0], b.inputs['Normal'])
    M['body'] = m

    M['void'] = material('void', Base_Color=.003, Roughness=.9, Specular_IOR_Level=.1)[0]
    M['thread'] = material('thread', Base_Color=.05, Roughness=.6, Sheen_Weight=.3)[0]

    # Woven textile (UV in cm) and braided cable share a crossing-thread bump.
    for name, su, sv, diag, base, strength in (('textile', 11.0, 11.0, False, .022, .16), ('braid', 5.0, 9.5, True, .02, .7)):
        m, nt, b = material(name, Base_Color=base, Roughness=.82, Specular_IOR_Level=.25,
                            Sheen_Weight=.35, Sheen_Roughness=.4, Sheen_Tint=.7)
        uv = node(nt, 'ShaderNodeTexCoord').outputs['UV']
        s = node(nt, 'ShaderNodeSeparateXYZ', {'Vector': uv})
        def wave(a, b_, op):
            au = node(nt, 'ShaderNodeMath', {0: s.outputs[0], 1: a}, operation='MULTIPLY')
            bv = node(nt, 'ShaderNodeMath', {0: s.outputs[1], 1: b_, 2: au.outputs[0]}, operation='MULTIPLY_ADD')
            t = node(nt, 'ShaderNodeMath', {0: bv.outputs[0], 1: 2 * math.pi}, operation='MULTIPLY')
            return node(nt, 'ShaderNodeMath', {0: t.outputs[0]}, operation='SINE').outputs[0]
        w1, w2 = (wave(su, sv, 0), wave(su, -sv, 0)) if diag else (wave(su, sv * .5, 0), wave(su * .5, -sv, 0))
        h = node(nt, 'ShaderNodeMath', {0: w1, 1: w2}, operation='MULTIPLY')
        bp = node(nt, 'ShaderNodeBump', {'Height': h.outputs[0], 'Strength': strength, 'Distance': .02})
        nt.links.new(bp.outputs[0], b.inputs['Normal'])
        cr = node(nt, 'ShaderNodeMapRange', {'Value': h.outputs[0], 'From Min': -1.0, 'From Max': 1.0,
                                             'To Min': base * .8, 'To Max': base * 1.2})
        nt.links.new(cr.outputs[0], b.inputs['Base Color'])
        M[name] = m
    return M


# ------------------------------------------------------------------ ear cup (local: +X points outwards)
OVAL = .40              # the cup is this much narrower than it is tall, per side
_u = np.linspace(0, 2 * np.pi, 20001)
_density = 1 + 16 * np.exp(-((np.abs(_u - np.pi / 2) - math.radians(10)) / math.radians(2.6)) ** 2)   # finer at the arm pocket
_cum = np.r_[0, np.cumsum((_density[1:] + _density[:-1]) / 2)]
N_THETA = 1100
TH = np.interp(np.linspace(0, _cum[-1], N_THETA, endpoint=False), _cum, _u)
ARM_X, ARM_W, ARM_T = 1.43, 1.16, .20


def lathe(profile, oval):
    """Sweep an (r, x) profile round the cup. oval(r) is the side-to-side reduction at that radius."""
    r, x = profile[:, 0], profile[:, 1]
    ry = r - oval(r)
    P = np.zeros((len(r), N_THETA, 3))
    P[..., 0] = x[:, None]
    P[..., 1] = ry[:, None] * np.cos(TH)
    P[..., 2] = r[:, None] * np.sin(TH)
    return P


def build_cup(M, side, matrix, microphone):
    tag = 'R' if side > 0 else 'L'
    round_to_oval = lambda r: OVAL * smooth(3.16, 3.85, r)

    # Housing: soft shoulder falling away from a flat rim, with a hairline split line.
    a = np.linspace(0, np.pi / 2, 26)
    shoulder = np.stack([3.34 + .66 * np.cos(a) ** .82, .62 + .86 * np.sin(a) ** .92], 1)
    prof = fillet([(3.2, .10), (3.90, .10, .07), (3.985, .30, .1), (4.0, .44), (4.0, .47, .008), (3.965, .475, .006),
                   (3.965, .505, .006), (4.0, .51, .008), (4.0, .56)], 4)
    inner = fillet([(3.30, 1.48), (3.135, 1.48, .03), (3.135, 1.05, .02), (2.5, 1.05)], 5)
    prof = resample(np.vstack([prof, shoulder, inner]), .035)
    P = lathe(prof, round_to_oval)
    # Pocket that the arm drops into.
    gap = .045
    y, z = P[..., 1], P[..., 2]
    inside = (1 - smooth(ARM_W / 2 + gap - .008, ARM_W / 2 + gap + .008, np.abs(y))) * (z > 0)
    floor = ARM_X - ARM_T / 2 - .03
    P[..., 0] = np.where(P[..., 0] > floor, P[..., 0] + (floor - P[..., 0]) * inside, P[..., 0])
    grid(f'housing{tag}', P, [M['body']], matrix=matrix, sharp=40, flip=True)

    # Spun disc: outer wall, diamond-cut chamfer, narrow land, inner cut, shallow dish.
    f = np.linspace(0, 1, 40)[1:]
    wall = fillet([(3.055, 1.2), (3.055, 1.60, .012), (2.965, 1.685, .022), (2.915, 1.685, .012), (2.885, 1.670, .012),
                   (2.86, 1.6665)], 3)
    dish = np.stack([2.86 * (1 - f), 1.6665 - .075 * (1 - (1 - f) ** 2.0)], 1)
    prof = np.vstack([wall, dish])
    P = lathe(prof, lambda r: 0 * r)
    rr = prof[:, 0]
    bright = lambda u, v: 1 if 2.955 < (rr[u] + rr[u + 1]) / 2 < 3.05 else 0
    grid(f'disc{tag}', P, [M['spun'], M['edge']], matrix=matrix, sharp=25, mat_index=bright, flip=True)

    # Cushion mount, seen only as a shadow line between leather and housing.
    prof = fillet([(2.2, .12), (3.86, .12), (3.86, -.2), (2.2, -.2)])
    grid(f'mount{tag}', lathe(prof, lambda r: 0 * r + OVAL), [M['void']], matrix=matrix, flip=True)

    # Cushion: a full pillow section, seam where face meets side, leather gathered towards it.
    ns = 200
    s = np.linspace(0, 2 * np.pi, ns, endpoint=False)
    c, n = np.cos(s), np.sin(s)                        # c: outwards from the ear, n: towards the housing
    p = np.where(n > 0, 2 / 4.2, 2 / 2.55)             # fuller at the back so it sits against the housing
    R = 2.93 + 1.05 * np.sign(c) * np.abs(c) ** p
    X = -.93 + 1.0 * np.sign(n) * np.abs(n) ** p
    R -= .07 * smooth(-.30, .07, X) * (R > 2.93)         # tuck in at the housing
    d_seam = (s - math.radians(318) + np.pi) % (2 * np.pi) - np.pi
    d_root = (s - math.radians(52) + np.pi) % (2 * np.pi) - np.pi
    groove = -.050 * np.exp(-(d_seam / .030) ** 2) + .020 * np.exp(-(np.abs(d_seam) / .10 - 1.2) ** 2 * 3)
    pucker = .005 * np.exp(-(d_seam / .20) ** 2)[:, None] * periodic_noise(TH, [(58, .6), (91, .5), (133, .3)])
    pucker += .003 * np.exp(-(d_root / .30) ** 2)[:, None] * periodic_noise(TH, [(34, .6), (57, .5), (88, .3)])
    slow = .016 * np.stack([periodic_noise(TH, [(5, .6), (8, .35), (12, .12)]) for _ in range(4)])
    w = np.stack([np.sin(s + k * 1.57) for k in range(4)])
    disp = groove[:, None] + pucker + np.einsum('ks,kt->st', w, slow)
    ex, er = np.sign(n) * np.abs(n) ** .8, np.sign(c) * np.abs(c) ** .8
    ln = np.hypot(ex, er)
    Rg = R[:, None] + disp * (er / ln)[:, None]
    P = np.zeros((ns, N_THETA, 3))
    P[..., 0] = X[:, None] + disp * (ex / ln)[:, None]
    P[..., 1] = (Rg - OVAL) * np.cos(TH)
    P[..., 2] = Rg * np.sin(TH)
    grid(f'cushion{tag}', P, [M['lambskin']], close_u=True, matrix=matrix, sharp=0)

    # Acoustic cloth inside the cushion.
    r = np.linspace(2.5, .001, 12)
    prof = np.stack([r, -.55 - .12 * (1 - (r / 2.5) ** 2)], 1)
    grid(f'cloth{tag}', lathe(prof, lambda r: OVAL * r / 2.5), [M['textile']], matrix=matrix,
         uv=(r, np.linspace(0, 14, N_THETA + 1)), sharp=0)

    # Microphone slot on the front of the left cup.
    if microphone and side < 0:
        pill('microphone', M['void'], matrix, math.radians(-22), .80, .62, .05, .004)


def pill(name, mat, matrix, ang, x0, length, wid, lift):
    """A small rounded bar lying along the housing rim."""
    nu, nv = 40, 16
    half = length / 2
    u = -np.cos(np.linspace(0, np.pi, nu)) * half
    core = half - wid
    P = np.zeros((nu, nv, 3))
    sh_a = math.asin(min(1, ((x0 - .62) / .86) ** (1 / .92)))
    r0 = 3.34 + .66 * math.cos(sh_a) ** .82
    for i, uu in enumerate(u):
        k = max(0, abs(uu) - core) / wid
        rad = wid * math.sqrt(max(1e-6, 1 - min(k, 1) ** 2))
        th = ang + uu / 3.8
        ov = OVAL * smooth(3.16, 3.85, r0)
        base = np.array([x0, (r0 - ov) * math.cos(th), r0 * math.sin(th)])
        out = np.array([.42, math.cos(th) * .9, math.sin(th) * .9])
        out /= np.linalg.norm(out)
        tang = np.array([0, -math.sin(th) * (r0 - ov), math.cos(th) * r0])
        tang /= np.linalg.norm(tang)
        cross = np.cross(out, tang)
        for j in range(nv):
            q = 2 * math.pi * j / nv
            P[i, j] = base + cross * rad * math.cos(q) + out * (lift * math.copysign(abs(math.sin(q)) ** .6, math.sin(q)))
    grid(name, P, [mat], matrix=matrix, sharp=50)


# ------------------------------------------------------------------ headband, arms, cables
TOP, BAND_A, BAND_END = 13.75, 8.12, 6.25


def band_curve(n):
    """Centre line in XZ: round at the crown, straightening towards the ears."""
    q = np.linspace(-1, 1, 2001) * 1.36
    x = BAND_A * np.sin(q) * (1 + .035 * np.sin(2 * q) ** 2)      # a touch squarer than an ellipse
    z = 4.6 + (TOP - 4.6) * np.cos(q) * (1 + .035 * np.sin(2 * q) ** 2)
    keep = z >= BAND_END
    x, z = x[keep], z[keep]
    s = np.r_[0, np.cumsum(np.hypot(np.diff(x), np.diff(z)))]
    si = np.linspace(0, s[-1], n)
    C = np.stack([np.interp(si, s, x), 0 * si, np.interp(si, s, z)], 1)
    T = np.gradient(C, axis=0)
    T /= np.linalg.norm(T, axis=1)[:, None]
    N = np.stack([-T[:, 2], 0 * si, T[:, 0]], 1)      # away from the head
    return C, T, N, si, np.linspace(-1, 1, n)


def band_width(t):
    return 1.74 + 1.0 * (1 - smooth(.10, 1.0, np.abs(t)))


def section(C, N, half, up, down, power, m=96, offset=0.0):
    """Superelliptical section swept along the band; up/down are the outer and inner half heights."""
    q = np.linspace(0, 2 * np.pi, m, endpoint=False)
    cy = np.sign(np.cos(q)) * np.abs(np.cos(q)) ** (2 / power)
    cn = np.sign(np.sin(q)) * np.abs(np.sin(q)) ** (2 / power)
    h = np.where(cn > 0, np.asarray(up)[:, None], np.asarray(down)[:, None]) * cn + np.asarray(offset)[..., None]
    P = C[:, None, :] + N[:, None, :] * h[..., None]
    P[..., 1] += np.asarray(half)[:, None] * cy
    return P, q


def build_band(M):
    n = 560
    C, T, N, si, t = band_curve(n)
    w = band_width(t)
    # Leather: thin, slightly crowned, pulled down along the stitch line.
    near_end = 1 - smooth(.55, 1.35, np.minimum(si, si[-1] - si))     # thins out before the sleeve
    P, q = section(C, N, w / 2 - .03 * near_end, .20 - .05 * near_end, .13 - .02 * near_end, 3.4, m=140)
    y = (P[..., 1]) / (w / 2)[:, None]
    line = 1 - .20 / (w / 2)
    dip = .022 * np.exp(-((np.abs(y) - line[:, None]) / .035) ** 2) * (np.sin(q) > 0)
    crown = .055 * (1 - near_end)[:, None] * (1 - y ** 2) * (np.sin(q) > 0)
    P += N[:, None, :] * (crown - dip)[..., None]
    grid('band_leather', P, [M['cowhide']], sharp=0, caps=True)

    # Stitches, laid in the dip.
    rows = []
    pitch = .235
    for sgn in (-1, 1):
        for sc in np.arange(1.0, si[-1] - 1.0, pitch):
            rows.append((sgn, sc))
    verts, faces = [], []
    for sgn, sc in rows:
        c = np.array([np.interp(sc, si, C[:, k]) for k in range(3)])
        tt = np.array([np.interp(sc, si, T[:, k]) for k in range(3)])
        nn = np.array([np.interp(sc, si, N[:, k]) for k in range(3)])
        ww = np.interp(sc, si, w) / 2
        yv = np.array([0, 1.0, 0])
        end = 1 - smooth(.55, 1.35, min(sc, si[-1] - sc))
        ly = 1 - .20 / ww
        lie = (.20 - .05 * end) * (1 - ly ** 3.4) ** (1 / 3.4) + .055 * (1 - end) * (1 - ly ** 2) - .022
        c = c + yv * sgn * (ww - .20) + nn * (lie + .005)
        d = tt + yv * .10 * sgn
        base = len(verts)
        for i, (a, r) in enumerate(((-.085, .003), (-.070, .013), (-.03, .018), (.03, .018), (.070, .013), (.085, .003))):
            for j in range(8):
                g = 2 * math.pi * j / 8
                verts.append(c + d * a + (yv * math.cos(g) + nn * math.sin(g)) * r - nn * (.012 * abs(a) / .1))
            if i:
                for j in range(8):
                    k = base + (i - 1) * 8
                    faces.append((k + j, k + (j + 1) % 8, k + 8 + (j + 1) % 8, k + 8 + j))
    me = bpy.data.meshes.new('stitches')
    me.from_pydata([tuple(v) for v in verts], [], faces)
    me.materials.append(M['thread'])
    me.shade_smooth()
    bpy.context.collection.objects.link(bpy.data.objects.new('stitches', me))

    # Woven pad under the crown.
    k = np.abs(t) < .965
    tp = t[k] / .965
    swell = (1 - smooth(.15, 1.0, np.abs(tp))) ** .9
    half = (w[k] / 2 - .10) * (.90 + .10 * swell)
    P, q = section(C[k], N[k], half, 0 * tp + .05, .045 + .49 * swell, 2.2, m=140, offset=0 * tp - .12)
    seg = np.r_[0, np.cumsum(np.full(140, 6.4 / 140))]
    grid('band_textile', P, [M['textile']], sharp=0, caps=True, uv=(si[k], seg))

    for sgn in (-1, 1):
        build_sleeve(M, C, T, N, si, sgn)


def cut_rect(hw, hh, chamfer):
    """Rectangle section with cut corners."""
    c = chamfer
    pts = [(-hw + c, hh), (hw - c, hh), (hw, hh - c), (hw, -hh + c), (hw - c, -hh), (-hw + c, -hh), (-hw, -hh + c), (-hw, hh - c)]
    return np.array(pts[::-1])


def sweep_bar(name, path, hw, hh, chamfer, mats):
    n = len(path)
    T = np.gradient(path, axis=0)
    T /= np.linalg.norm(T, axis=1)[:, None]
    Y = np.array([0, 1.0, 0])
    N = np.cross(T, Y)
    N /= np.linalg.norm(N, axis=1)[:, None]
    P = np.zeros((n, 8, 3))
    q = cut_rect(hw, hh, chamfer)
    for i in range(n):
        P[i] = path[i] + q[:, :1] * Y + q[:, 1:] * N[i]
    # The cut corners are the 45-degree segments; they take the bright edge material.
    is_cut = [abs(abs((q[(j + 1) % 8] - q[j])[0]) - abs((q[(j + 1) % 8] - q[j])[1])) < 1e-6 for j in range(8)]
    return grid(name, P, mats, sharp=20, caps=True, mat_index=lambda u, v: int(is_cut[v]))


def build_sleeve(M, C, T, N, si, sgn):
    """Aluminium sleeve that closes the headband end and lets the arm slide out."""
    i = 0 if sgn < 0 else len(C) - 1
    inward = 1 if sgn < 0 else -1
    end = C[i]
    d = T[i] * -inward                               # pointing down, out of the band
    L = .92
    prof = np.array([(-L, .955), (-L + .028, .99)] + [(-L + .028 + (L + .10) * f, .99 - .05 * f ** 2) for f in np.linspace(.05, 1, 14)]
                    + [(.120, .915), (.120, .72)])
    q = np.linspace(0, 2 * np.pi, 120, endpoint=False)
    p = 2 / 4.6
    hw, hh = .935, .240
    P = np.zeros((len(prof), 120, 3))
    for a, (dist, sc) in enumerate(prof):
        inset = (1 - sc) * .8
        s_here = np.clip(-dist, 0, None)
        # follow the band's own curve so the sleeve wraps it
        ss = s_here if sgn < 0 else si[-1] - s_here
        c = np.array([np.interp(ss, si, C[:, k]) for k in range(3)]) + (d * dist if dist > 0 else 0)
        nn = np.array([np.interp(ss, si, N[:, k]) for k in range(3)])
        P[a] = (c + np.outer((hw - inset) * np.sign(np.cos(q)) * np.abs(np.cos(q)) ** p, [0, 1, 0])
                + np.outer((hh - inset) * np.sign(np.sin(q)) * np.abs(np.sin(q)) ** p + .03, nn))
    for a in range(len(prof) - 3, len(prof)):         # square the open end to the arm
        P[a] += d * ((P[a][:, 2].mean() - P[a][:, 2]) / d[2])[:, None]
    grid(f'sleeve{sgn}', P, [M['anodised'], M['edge']], sharp=20, caps=True, flip=sgn > 0,
         mat_index=lambda u, v: 1 if u in (0, len(prof) - 3) else 0)
    return end, d


def build_arm(M, sgn, cup_matrix):
    C, T, N, si, t = band_curve(560)
    i, j = (0, 40) if sgn < 0 else (len(C) - 1, len(C) - 41)
    d = (C[i] - C[j]) / np.linalg.norm(C[i] - C[j])
    loc = lambda x, y, z: np.array(cup_matrix @ Vector((x, y, z)))
    ctrl = [C[j], C[i], C[i] + d * .5, loc(ARM_X + .015, 0, 4.15), loc(ARM_X, 0, 3.3), loc(ARM_X, 0, 1.5), loc(ARM_X, 0, 0)]
    path, s = catmull(ctrl, 160)
    sweep_bar(f'arm{sgn}', path, ARM_W / 2, ARM_T / 2, .028, [M['anodised'], M['edge']])

    # Braided cable: leaves the sleeve behind the arm, bows back and drops into the cup.
    back = 1
    s0 = C[i] + d * .10 + np.array([0, .73 * back, 0])
    end = loc(.86, 1.62 * back * sgn, 3.30)
    into = (loc(.86, 1.30 * sgn, 2.55) - end)
    into /= np.linalg.norm(into)
    p1, p2 = s0 + d * 1.15 + np.array([0, .10, 0]), end - into * 1.55 + np.array([0, .42, 0])
    f = np.linspace(0, 1, 60)[:, None]
    bez = (1 - f) ** 3 * s0 + 3 * f * (1 - f) ** 2 * p1 + 3 * f ** 2 * (1 - f) * p2 + f ** 3 * end
    path, s = catmull(bez, 260)
    tube(f'cable{sgn}', path, s, .088, M['braid'])
    # Collars where the cable leaves the sleeve and enters the housing.
    q = (path - np.array(cup_matrix.translation)) @ np.array(cup_matrix.to_3x3())
    k = int(np.argmax((q[:, 1] / 3.52) ** 2 + (q[:, 2] / 3.92) ** 2 < 1))
    a, b = np.searchsorted(s, [s[k] - .20, s[k] + .10])
    tube(f'collar{sgn}', path[a:b], s[a:b], .112, M['body'])
    g, gs = catmull([s0 - d * .05, s0 + d * .03, s0 + d * .16], 12)
    tube(f'grommetA{sgn}', g, gs, .118, M['body'])


def tube(name, path, s, r, mat, m=28):
    T = np.gradient(path, axis=0)
    T /= np.linalg.norm(T, axis=1)[:, None]
    ref = np.array([0, 1.0, 0]) if abs(T[0][1]) < .8 else np.array([1.0, 0, 0])
    P = np.zeros((len(path), m, 3))
    q = np.linspace(0, 2 * np.pi, m, endpoint=False)
    for i in range(len(path)):
        ref = ref - T[i] * (ref @ T[i])
        ref /= np.linalg.norm(ref)
        b = np.cross(T[i], ref)
        P[i] = path[i] + r * (np.outer(np.cos(q), ref) + np.outer(np.sin(q), b))
    grid(name, P, [mat], sharp=0, caps=True, uv=(s, np.linspace(0, 8 / 9.5, m + 1)))


# ------------------------------------------------------------------ light, camera, render
def softbox(name, loc, target, w, h, radiance, falloff=.85, spread=180):
    li = bpy.data.lights.new(name, 'AREA')
    li.shape, li.size, li.size_y = 'RECTANGLE', w, h
    li.energy = radiance * math.pi * w * h
    li.spread = math.radians(spread)
    if falloff:                                       # hot centre fading to the frame, like diffusion cloth
        li.use_nodes = True
        nt = li.node_tree
        em = next(n for n in nt.nodes if n.type == 'EMISSION')
        uv = node(nt, 'ShaderNodeNewGeometry').outputs['Parametric']
        c = node(nt, 'ShaderNodeVectorMath', {0: uv, 1: (.5, .5, 0)}, operation='SUBTRACT')
        c = node(nt, 'ShaderNodeVectorMath', {0: c.outputs[0], 1: (1, 1, 0)}, operation='MULTIPLY')
        d = node(nt, 'ShaderNodeVectorMath', {0: c.outputs[0]}, operation='LENGTH')
        m = node(nt, 'ShaderNodeMapRange', {'Value': d.outputs['Value'], 'From Min': 0.0, 'From Max': .62,
                                            'To Min': 1.35, 'To Max': 1.35 * (1 - falloff)}, interpolation_type='SMOOTHSTEP')
        nt.links.new(m.outputs[0], em.inputs['Strength'])
    ob = bpy.data.objects.new(name, li)
    ob.location = loc
    ob.visible_camera = False
    ob.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.collection.objects.link(ob)
    return ob


SS = 1.6      # render larger, then reduce: keeps hairline highlights on the cut edges clean

VIEWS = {
    #          azimuth from the cup axis, elevation, lens, look-at, canvas (final), margin
    'hero': dict(az=-41, el=9, lens=135, at=(0, 0, 4.9), size=(1280, 1600)),
    'side': dict(az=0, el=0, lens=200, ortho=True, at=(0, 0, 4.9), size=(508, 1200)),
    # From straight above, nose up the picture. A small image for the Stage diagram.
    'top': dict(az=90, el=89.5, lens=200, ortho=True, at=(0, 0, 4.9), size=(800, 420)),
}


def light(view):
    c = (0, 0, 5)
    if view in ('hero', 'top'):
        softbox('key', (46, -26, 34), c, 36, 46, 4.4, .97)            # broad source raking the near disc
        softbox('left', (-14, -60, 6), c, 20, 60, 1.7)           # shapes the cushions and shoulder
        softbox('top', (16, 0, 58), c, 50, 24, 4.0)
        softbox('under', (4, 14, -50), (4, 0, 0), 50, 40, 2.0)
        softbox('rim_near', (-54, -32, 0), (6, 0, 0), 14, 60, 9, .4)
        softbox('rim_l', (-50, 26, 4), c, 14, 52, 13, .5)
        softbox('rim_r', (34, 48, 10), c, 16, 56, 13, .5)
    else:
        softbox('key', (60, -24, 12), c, 26, 26, 13, .97)
        softbox('low', (60, 22, -30), c, 22, 22, 7, .97)
        softbox('top', (10, 0, 60), c, 40, 50, 4)
        softbox('side_l', (8, -55, 8), c, 30, 60, 2.0)
        softbox('side_r', (8, 55, 8), c, 30, 60, 2.0)
        softbox('rim_l', (-18, -52, 6), c, 12, 56, 13, .4)
        softbox('rim_r', (-18, 52, 6), c, 12, 56, 13, .4)
        softbox('under', (-8, 0, -50), c, 24, 60, 7, .5)
    w = bpy.data.worlds.new('w')
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (.05, .05, .05, 1)
    w.node_tree.nodes['Background'].inputs[1].default_value = 1
    bpy.context.scene.world = w


def build(view):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    global rng
    rng = np.random.default_rng(9)
    M = make_materials()
    build_band(M)
    for sgn in (1, -1):
        mat = (Matrix.Translation((sgn * 6.45, 0, 0)) @ Matrix.Rotation(0 if sgn > 0 else math.pi, 4, 'Z')
               @ Matrix.Rotation(math.radians(5.5), 4, 'Y'))
        build_cup(M, sgn, mat, microphone=view == 'hero')     # hidden behind the near cup side-on
        build_arm(M, sgn, mat)
    light(view)


def render(view, scale, samples, out):
    build(view)
    v = VIEWS[view]
    sc = bpy.context.scene
    cam = bpy.data.cameras.new('cam')
    cam.lens, cam.sensor_width, cam.clip_end = v['lens'], 36, 1000
    cam.sensor_fit = 'VERTICAL'
    cam.sensor_height = 36
    ob = bpy.data.objects.new('cam', cam)
    bpy.context.collection.objects.link(ob)
    dist = 21.0 * v['lens'] / 36
    a, e = math.radians(v['az']), math.radians(v['el'])
    at = Vector(v['at'])
    ob.location = at + dist * Vector((math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e)))
    ob.rotation_euler = (at - ob.location).to_track_quat('-Z', 'Y').to_euler()
    sc.camera = ob
    W, H = v['size']
    sc.render.resolution_x, sc.render.resolution_y = round(W * scale * SS), round(H * scale * SS)
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = samples
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.adaptive_threshold = .01
    sc.cycles.use_denoising = True
    sc.cycles.denoiser = 'OPENIMAGEDENOISE'
    sc.cycles.max_bounces = 6
    sc.cycles.sample_clamp_indirect = 4
    sc.cycles.caustics_reflective = sc.cycles.caustics_refractive = False
    sc.render.film_transparent = True
    sc.view_settings.view_transform = 'AgX'
    sc.view_settings.look = 'AgX - Medium High Contrast'
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGBA'
    path = os.path.join(out, f'h9-{view}.png')
    sc.render.filepath = path
    # Fit the object to the canvas with an even margin.
    fit(sc, ob, margin=.022, ortho=v.get('ortho', False))
    bpy.ops.render.render(write_still=True)
    resize(Image.open(path), (round(W * scale), round(H * scale))).save(path, optimize=True)
    return path


def fit(sc, cam_ob, margin, ortho):
    """Shift and zoom the camera so the silhouette fills the frame exactly."""
    bpy.context.view_layer.update()
    pts = []
    for o in sc.objects:
        if o.type == 'MESH':
            v = np.empty(len(o.data.vertices) * 3)
            o.data.vertices.foreach_get('co', v)
            v = v.reshape(-1, 3)[::3]
            m = np.array(o.matrix_world)
            pts.append(v @ m[:3, :3].T + m[:3, 3])
    inv = np.array(cam_ob.matrix_world.inverted())
    q = np.vstack(pts) @ inv[:3, :3].T + inv[:3, 3]
    cam = cam_ob.data
    depth = 1 if ortho else -q[:, 2]
    x, y = q[:, 0] / depth, q[:, 1] / depth
    aspect = sc.render.resolution_x / sc.render.resolution_y
    k = min((aspect - 2 * margin) / np.ptp(x), (1 - 2 * margin) / np.ptp(y))      # frame heights per unit
    if ortho:
        cam.type, cam.ortho_scale = 'ORTHO', 1 / k
    else:
        cam.lens = k * cam.sensor_height
    cam.shift_x = (x.max() + x.min()) / 2 * k
    cam.shift_y = (y.max() + y.min()) / 2 * k
    print(f'silhouette aspect {np.ptp(x) / np.ptp(y):.4f}, canvas aspect {aspect:.4f}', flush=True)


def resize(im, size):
    """Resize with premultiplied alpha so no dark or light fringe appears."""
    return im.convert('RGBA').convert('RGBa').resize(size, Image.LANCZOS).convert('RGBA')


def small(path, out, long_side):
    im = Image.open(path)
    k = long_side / max(im.size)
    im = resize(im, (round(im.width * k), round(im.height * k)))
    for q in (90, 86, 82, 78, 72):
        im.save(out, 'WEBP', quality=q, alpha_quality=95, method=6)
        if os.path.getsize(out) < 145_000:
            break


if __name__ == '__main__':
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--view', choices=['hero', 'side', 'top', 'both'], default='both')
    ap.add_argument('--quick', action='store_true')
    ap.add_argument('--scale', type=float)
    ap.add_argument('--samples', type=int)
    ap.add_argument('--out', default=HERE)
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    for view in ('hero', 'side') if a.view == 'both' else (a.view,):
        p = render(view, a.scale or (.45 if a.quick else 1), a.samples or (48 if a.quick else 64), a.out)
        small(p, os.path.join(a.out, f'h9-{view}-small.webp'), 480 if view == 'top' else 900)
