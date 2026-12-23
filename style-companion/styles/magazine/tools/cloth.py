"""布料高度场渲染：用路径描述衣片，叠出高度图，再算法线、遮蔽和投影。只依赖 numpy 与 Pillow。"""
import numpy as np, re
from PIL import Image, ImageDraw

def fftblur(a, s):
    if s < .3: return a
    p = int(min(max(8, s*3), 400)); b = np.pad(a, p, mode='edge')
    fy = np.fft.fftfreq(b.shape[0])[:, None]; fx = np.fft.rfftfreq(b.shape[1])[None]
    g = np.exp(-2*(np.pi*s)**2*(fx*fx+fy*fy))
    return np.fft.irfft2(np.fft.rfft2(b)*g, s=b.shape)[p:-p, p:-p].astype(np.float32)

def aniso(rng, shape, sx, sy, ang=0):
    n = rng.standard_normal(shape).astype(np.float32)
    fy = np.fft.fftfreq(shape[0])[:, None]; fx = np.fft.rfftfreq(shape[1])[None]
    c, s = np.cos(ang), np.sin(ang); u = fx*c+fy*s; v = -fx*s+fy*c
    r = np.fft.irfft2(np.fft.rfft2(n)*np.exp(-2*np.pi**2*((u*sx)**2+(v*sy)**2)), s=shape)
    return (r/(r.std()+1e-9)).astype(np.float32)

def parse(d, n=28):
    t = re.findall(r'[MLCQZ]|-?\d*\.?\d+', d); i = 0; cur = None; subs = []; pts = []
    while i < len(t):
        if t[i] in 'MLCQZ': cmd = t[i]; i += 1
        if cmd == 'Z':
            continue
        k = {'M': 2, 'L': 2, 'C': 6, 'Q': 4}[cmd]; v = np.array([float(x) for x in t[i:i+k]]).reshape(-1, 2); i += k
        if cmd == 'M':
            if pts: subs.append(np.array(pts))
            pts = [v[0]]; cmd = 'L'
        elif cmd == 'L': pts.append(v[0])
        else:
            p0 = pts[-1]
            for u in np.linspace(0, 1, n)[1:]:
                pts.append(p0*(1-u)**3+3*v[0]*u*(1-u)**2+3*v[1]*u*u*(1-u)+v[2]*u**3 if cmd == 'C' else p0*(1-u)**2+2*v[0]*u*(1-u)+v[1]*u*u)
    subs.append(np.array(pts)); return subs

class Scene:
    def __init__(s, w, h, scale=1., seed=7):
        s.k = scale; s.w, s.h = int(w*scale), int(h*scale); s.rng = np.random.default_rng(seed)
        z = lambda v=0.: np.full((s.h, s.w), v, np.float32)
        s.H, s.A, s.alb, s.sec, s.gloss, s.rough = z(), z(), z(1), z(), z(), z()
        s.yy, s.xx = np.mgrid[0:s.h, 0:s.w].astype(np.float32)/scale
    def mask(s, d, holes=None):
        q = 3; im = Image.new('L', (s.w*q, s.h*q)); dr = ImageDraw.Draw(im)
        for d_, f in [(d, 255)]+[(x, 0) for x in (holes or [])]:
            for p in parse(d_): dr.polygon([tuple(x) for x in p*s.k*q], fill=f)
        return np.asarray(im.resize((s.w, s.h), Image.BOX), np.float32)/255
    def stroke(s, d, w, wt=None, pw=2, taper=(0.35, 0.35), wob=0):
        """沿曲线的脊，w/wt 为两侧宽度，taper 为两端渐隐比例。"""
        wt = wt or w; P = parse(d, 14)[0]; f = 2 if min(w, wt)*s.k > 5 else 1
        x, y = s.xx[::f, ::f], s.yy[::f, ::f]; seg = np.linalg.norm(np.diff(P, axis=0), axis=1); L = np.r_[0, np.cumsum(seg)]
        m = 3*max(w, wt); lo, hi = P.min(0)-m, P.max(0)+m
        jx = slice(max(0, int(lo[0]*s.k/f)), max(1, int(hi[0]*s.k/f)+2)); jy = slice(max(0, int(lo[1]*s.k/f)), max(1, int(hi[1]*s.k/f)+2))
        X, Y = x[jy, jx], y[jy, jx]; out = np.zeros_like(x)
        if X.size == 0: return np.zeros((s.h, s.w), np.float32)
        if wob:
            n = aniso(np.random.default_rng(int(P[0][0]*7+P[0][1])), X.shape, 26*s.k/f, 26*s.k/f); X = X+n*wob; Y = Y+n[::-1, ::-1]*wob
        best = np.full(X.shape, 1e9, np.float32); sg = np.zeros_like(best); tt = np.zeros_like(best)
        for a, b, l0, ln in zip(P[:-1], P[1:], L[:-1], seg):
            if ln < 1e-6: continue
            t = np.clip(((X-a[0])*(b[0]-a[0])+(Y-a[1])*(b[1]-a[1]))/ln**2, 0, 1)
            dx, dy = X-a[0]-t*(b[0]-a[0]), Y-a[1]-t*(b[1]-a[1]); q = dx*dx+dy*dy; c = q < best
            best = np.where(c, q, best); sg = np.where(c, np.sign(dx*(b[1]-a[1])-dy*(b[0]-a[0])), sg); tt = np.where(c, (l0+t*ln)/L[-1], tt)
        D = np.sqrt(best); W = np.where(sg > 0, w, wt); r = np.exp(-(D/W)**pw)
        for e, u in ((taper[0], tt), (taper[1], 1-tt)):
            if e: q = np.clip(u/e, 0, 1); r = r*q*q*(3-2*q)
        out[jy, jx] = r
        if f == 1: return out
        return np.asarray(Image.fromarray(out).resize((s.w, s.h), Image.BICUBIC), np.float32)
    def fabric(s, kind, p=1.):
        x, y, k, r = s.xx, s.yy, s.k, s.rng; sh = (s.h, s.w); one = np.ones(sh, np.float32); g = 0
        if kind == 'wool':
            h = .12*aniso(r, sh, .8, .8)+.09*aniso(r, sh, .7, 4*k, .5)+.09*aniso(r, sh, .7, 4*k, -.7)+.28*aniso(r, sh, 9*k, 9*k)
            a = 1+.022*aniso(r, sh, 1, 1)+.02*aniso(r, sh, .8, 5*k, .3)+.012*aniso(r, sh, 14*k, 14*k)
        elif kind == 'cotton':
            h = .14*aniso(r, sh, .6, 2)+.14*aniso(r, sh, 2, .6)+.2*aniso(r, sh, 12*k, 16*k); a = 1+.012*aniso(r, sh, .7, .7)
        elif kind == 'denim':
            t = np.sin((x*.8+y)*2.4/p); h = .3*t+.35*aniso(r, sh, .8, .8); a = 1+.07*t+.06*aniso(r, sh, .7, 7*k)+.05*aniso(r, sh, 22*k, 40*k)
        elif kind == 'rib':
            c = np.sin(x*2*np.pi/(11*p)+.25*aniso(r, sh, 30*k, 60*k)); st = np.sin(y*2*np.pi/(7*p)+np.abs(c)*2.2)
            h = 2.6*p*np.sign(c)*np.abs(c)**.7+.6*p*st*(c > 0)+.3*aniso(r, sh, .8, .8); a = 1+.06*np.minimum(c, 0)+.02*aniso(r, sh, 1, 1)
        elif kind == 'knit':
            px, py = 9*p, 7.5*p; u = (x/px) % 1-.5; v = (y/py+np.abs(u)*1.5) % 1-.5
            leg = np.exp(-((np.abs(u)-.24)/.17)**2)*np.exp(-(v/.42)**4); h = 2.7*p*leg+.3*aniso(r, sh, .8, .8); a = .84+.18*leg+.02*aniso(r, sh, 1, 1)
        elif kind == 'leather':
            h = .1*aniso(r, sh, 1.5*k, 1.5*k)+.22*aniso(r, sh, 22*k, 22*k); a = 1+.03*aniso(r, sh, 16*k, 16*k); g = .42
        elif kind == 'satin':
            h = .9*aniso(r, sh, 12*k, 60*k)+.05*aniso(r, sh, .6, 3); a = one; g = .35
        elif kind == 'crepe':
            h = .8*aniso(r, sh, 12*k, 60*k)+.12*aniso(r, sh, .8, .8); a = 1+.015*aniso(r, sh, .8, .8); g = .1
        elif kind == 'nylon':
            h = .25*aniso(r, sh, 12*k, 12*k)+.07*aniso(r, sh, .7, .7); a = one; g = .24
        else: h = 0*x; a = one; g = p if kind == 'metal' else 0
        return h, a, g
    def piece(s, d, fab='wool', p=1., base=6., inflate=((7, 9), (8, 34)), folds=(), drape=0, sec=0, shade=1., holes=None, seams=(), warp=None):
        m = s.mask(d, holes) if isinstance(d, str) else d; k = s.k
        h = np.zeros_like(m)
        for a, sig in inflate: h += a*np.clip(2*fftblur(m, sig*k)-1, 0, 1)**.8
        for f in folds:
            d_, a, w = f[:3]; h += a*s.stroke(d_, w, f[3] if len(f) > 3 else w*2.2, taper=f[4] if len(f) > 4 else (.4, .5), wob=2.5)
        if drape: h += drape*aniso(s.rng, m.shape, 26*k, 130*k)
        fh, fa, g = s.fabric(fab, p)
        al = np.full_like(m, shade)*fa
        for sd in seams:
            d_, kind = sd[:2]; l = s.stroke(d_, 1.7, 1.7, taper=(0, 0)); h -= 2.6*l; al *= 1-.16*l
            if kind == 'st':
                o = sd[2] if len(sd) > 2 else 6
                P = parse(d_, 14)[0]; t = np.gradient(P, axis=0); nrm = np.c_[-t[:, 1], t[:, 0]]/(np.linalg.norm(t, axis=1)[:, None]+1e-6)
                q = P+nrm*o; dd = 'M'+' L'.join('%f %f' % tuple(v) for v in q); l = s.stroke(dd, 1.1, 1.1, taper=(0, 0))
                dash = (np.sin((s.xx+s.yy)*1.05) > -.35); h += .9*l*dash; al *= 1+.1*l*dash
        H = s.H*0+h*k+fh*max(k, .6)+fftblur(s.H, 5*k)*.72+base*k
        s.H = s.H*(1-m)+H*m; s.alb = s.alb*(1-m)+al*m; s.sec = s.sec*(1-m)+sec*m; s.gloss = s.gloss*(1-m)+g*m; s.A = np.maximum(s.A, m)
        return m
    def shade(s, bump=1., shadow=1.):
        H = s.H*bump; k = s.k
        gy, gx = np.gradient(H); nz = 1/np.sqrt(1+gx*gx+gy*gy); L = np.array([-.46, -.62, .64]); L /= np.linalg.norm(L)
        nd = (-gx*L[0]-gy*L[1]+L[2])*nz; dif = np.clip(nd/L[2], 0, 2)
        ao = 1.
        for sig, a in ((4, .05), (12, .034), (40, .013)): ao = ao*np.clip(1-a/k*np.clip(fftblur(H, sig*k)-H, -2*k, 60), .25, 1.08)
        occ = np.zeros_like(H); st = 1.6*k
        for i in range(1, 26):
            dx, dy = int(round(i*st*.6)), int(round(i*st*.8)); q = np.zeros_like(H); q[dy:, dx:] = H[:H.shape[0]-dy, :H.shape[1]-dx]
            occ = np.maximum(occ, np.clip((q-H-i*st*.78)/(5*k), 0, 1))
        occ = fftblur(occ, 1.6*k)
        sh = (.36*ao+.64*dif*(1-.72*occ))*np.clip(ao, .5, 1.05)
        hv = L+np.array([0, 0, 1]); hv /= np.linalg.norm(hv); sp = np.clip((-gx*hv[0]-gy*hv[1]+hv[2])*nz, 0, 1)
        spec = s.gloss*(sp**38*.55+sp**9*.16-.10)
        # 落在背景上的影子
        A = s.A; gs = 0
        for o, sig, a in ((5, 4, .34), (20, 17, .26), (46, 44, .17)):
            o_ = int(o*k); q = np.zeros_like(A); q[o_:, int(o_*.7):] = A[:A.shape[0]-o_, :A.shape[1]-int(o_*.7)]; gs = gs+(1-gs)*a*fftblur(q, sig*k)
        e = 26*k; X = np.minimum(s.xx, s.xx[0, -1]-s.xx)*k; Y = np.minimum(s.yy, s.yy[-1, 0]-s.yy)*k; q = np.clip(np.minimum(X, Y)/e, 0, 1)
        return sh*s.alb, spec, gs*shadow*q*q*(3-2*q)
    def bake(s, c1, c2=(60, 44, 32), **kw):
        sh, sp, gs = s.shade(**kw); lin = lambda c: (np.array(c)/255.)**2.2
        col = lin(c1)[None, None]*(1-s.sec[..., None])+lin(c2)[None, None]*s.sec[..., None]
        rgb = col*np.clip(sh, 0, 2.2)[..., None]**1.12+np.clip(sp, 0, 1)[..., None]*.5
        rgb = np.clip(rgb, 0, 1)**(1/2.2)
        a = s.A+(1-s.A)*gs; rgb = rgb*(s.A/np.maximum(a, 1e-4))[..., None]
        rgb += np.random.default_rng(1).normal(0, .004, rgb.shape)
        return Image.fromarray((np.clip(np.dstack([rgb, a]), 0, 1)*255).astype(np.uint8), 'RGBA')

def pack(s):
    sh, sp, gs = s.shade(); a = np.clip(s.A+(1-s.A)*gs, 0, 1); own = s.A/np.maximum(a, 1e-4)
    g = lambda v: (np.clip(v, 0, 1)*255).astype(np.uint8)
    L = np.hstack([g((np.clip(sh, 0, 2.2)/2.2)**(1/2.2)*own), g(s.sec*own), g(np.clip(sp, 0, 1)*own)]); al = np.hstack([g(a), np.full_like(L[:, :2*s.w], 255)])
    return Image.merge('RGBA', [Image.fromarray(L)]*3+[Image.fromarray(al)])

def mirror(d, cx=500):
    """把左半边路径镜像成右半边，路径方向不变。"""
    i = [0]
    def f(m): i[0] += 1; return ('%g' % (2*cx-float(m.group()))) if i[0] % 2 else m.group()
    return re.sub(r'-?\d*\.?\d+', f, d)
