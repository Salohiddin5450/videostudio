import cv2, numpy as np, sys
casc = cv2.CascadeClassifier(cv2.data.haarcascades + 'haarcascade_frontalface_default.xml')
class Tracker:
    def __init__(s): s.box=None; s.miss=0
    def update(s, img):
        sm = cv2.resize(img, None, fx=0.25, fy=0.25)
        g = cv2.cvtColor(sm, cv2.COLOR_BGR2GRAY)
        f = casc.detectMultiScale(g, 1.1, 5, minSize=(35, 35))
        if len(f):
            x,y,w,h = max(f, key=lambda r: r[2]*r[3]); b = np.array([x,y,w,h], float)*4
            if s.box is None or np.abs(b[:2]-s.box[:2]).max() > 0.5*s.box[2]: s.box = b
            else: s.box = 0.75*s.box + 0.25*b
            s.miss = 0
        else: s.miss += 1
        return s.box if s.miss < 15 else None

def ell(shape, cx, cy, rx, ry, val, m):
    cv2.ellipse(m, (int(cx), int(cy)), (max(1,int(rx)), max(1,int(ry))), 0, 0, 360, val, -1)

def retouch(img, box, strength=1.0):
    x,y,w,h = box
    H,W = img.shape[:2]
    # working region (face + neck/ears margin)
    x0=int(max(0,x-0.35*w)); x1=int(min(W,x+1.35*w)); y0=int(max(0,y-0.2*h)); y1=int(min(H,y+1.45*h))
    roi = img[y0:y1, x0:x1].astype(np.float32)
    fx, fy = x-x0, y-y0
    ycc = cv2.cvtColor(roi.astype(np.uint8), cv2.COLOR_BGR2YCrCb).astype(np.float32)
    Y, Cr, Cb = ycc[...,0], ycc[...,1], ycc[...,2]
    skin = ((Cr>135)&(Cr<180)&(Cb>80)&(Cb<130)&(Y>60)).astype(np.float32)
    # geometric face mask (ellipse) minus eyes, brows, mouth
    geo = np.zeros(skin.shape, np.float32)
    ell(geo.shape, fx+0.5*w, fy+0.58*h, 0.52*w, 0.72*h, 1.0, geo)
    for ex in (0.31, 0.69):
        ell(geo.shape, fx+ex*w, fy+0.40*h, 0.13*w, 0.07*h, 0.0, geo)   # eyes
        ell(geo.shape, fx+ex*w, fy+0.30*h, 0.15*w, 0.045*h, 0.0, geo)  # brows
    ell(geo.shape, fx+0.5*w, fy+0.80*h, 0.17*w, 0.085*h, 0.0, geo)      # lips
    k = int(w*0.06)|1
    mask = cv2.GaussianBlur(skin*geo, (0,0), w*0.025)
    mask = cv2.GaussianBlur(cv2.erode(mask, np.ones((3,3))), (k,k), 0) * strength
    # normalized blur over skin (local skin tone)
    sig = w*0.07
    wsum = cv2.GaussianBlur(skin*geo, (0,0), sig) + 1e-4
    def nblur(c): return cv2.GaussianBlur(c*skin*geo, (0,0), sig)/wsum
    Crb, Yb, Cbb = nblur(Cr), nblur(Y), nblur(Cb)
    # 1) red spot removal: clip chroma bumps above local tone
    Cr2 = np.minimum(Cr, Crb + 1.5)
    Cb2 = np.maximum(Cb, Cbb - 1.5)
    # spots also darker in luma -> lift dark bumps
    spot = np.clip((Cr - Crb - 2.0)/6.0, 0, 1)
    spot = cv2.GaussianBlur(spot, (0,0), w*0.01)
    Y2 = Y + spot*np.clip(Yb - Y, 0, 30)*0.9
    # 2) skin smoothing (edge-preserving) on luma
    Y8 = np.clip(Y2,0,255).astype(np.uint8)
    d = int(max(5, w*0.035))
    Ys = cv2.bilateralFilter(Y8, d, 30, d*1.5).astype(np.float32)
    Ys = cv2.bilateralFilter(Ys.astype(np.uint8), d, 26, d*1.5).astype(np.float32)
    Ys = cv2.bilateralFilter(Ys.astype(np.uint8), d, 20, d*1.5).astype(np.float32)
    Ym = cv2.GaussianBlur(Ys, (0,0), w*0.03)
    Ys = Ys + 0.3*(Ym - Ys)
    # keep a bit of texture
    Yt = 0.86*Ys + 0.14*Y2
    # 3) tone: slight brighten, reduce redness overall
    Yt = Yt + 3
    Cr3 = cv2.GaussianBlur(Crb,(0,0),w*0.05) + (Cr2 - Crb)*0.3 + 2.0
    Cb3 = cv2.GaussianBlur(Cbb,(0,0),w*0.05) + (Cb2 - Cbb)*0.3 - 1.8
    out = np.dstack([Yt, Cr3, Cb3])
    out = cv2.cvtColor(np.clip(out,0,255).astype(np.uint8), cv2.COLOR_YCrCb2BGR).astype(np.float32)
    m = mask[...,None]
    img[y0:y1, x0:x1] = np.clip(roi*(1-m) + out*m, 0, 255).astype(np.uint8)
    return img

if __name__ == '__main__':
    W,H = 1080,1920; n = int(sys.argv[1]) if len(sys.argv)>1 else 10**9
    tr = Tracker(); fs = W*H*3; i = 0; lastseg = None
    while True:
        buf = sys.stdin.buffer.read(fs)
        if len(buf) < fs: break
        img = np.frombuffer(buf, np.uint8).reshape(H,W,3).copy()
        if i < n:
            b = tr.update(img)
            if b is not None: img = retouch(img, b)
        sys.stdout.buffer.write(img.tobytes()); i += 1
