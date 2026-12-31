"""Takes the grain out of a light map, patch by patch, with the Open Image Denoise that comes with Blender."""
import ctypes, glob, sys, numpy as np, bpy
L = ctypes.CDLL([f for d in sys.path for f in glob.glob(d + '/bpy/lib/libOpenImageDenoise.so*')][0]); P, S, I = ctypes.c_void_p, ctypes.c_size_t, ctypes.c_int
for n, r, a in (('oidnNewDevice', P, [I]), ('oidnCommitDevice', None, [P]), ('oidnNewFilter', P, [P, ctypes.c_char_p]), ('oidnSetSharedFilterImage', None, [P, ctypes.c_char_p, P, I, S, S, S, S, S]), ('oidnCommitFilter', None, [P]), ('oidnExecuteFilter', None, [P]), ('oidnReleaseFilter', None, [P]), ('oidnSetFilterBool', None, [P, ctypes.c_char_p, ctypes.c_bool]), ('oidnGetDeviceError', I, [P, P])): f = getattr(L, n); f.restype = r; f.argtypes = a
dev = L.oidnNewDevice(1); L.oidnCommitDevice(dev)
def clean(a):
    h, w = a.shape[:2]; m = 12; q = np.ascontiguousarray(np.pad(a, ((min(m, h - 1),) * 2, (min(m, w - 1),) * 2, (0, 0)), 'reflect').astype(np.float32)); o = np.zeros_like(q); f = L.oidnNewFilter(dev, b'RT')
    for n, b in ((b'color', q), (b'output', o)): L.oidnSetSharedFilterImage(f, n, b.ctypes.data, 3, q.shape[1], q.shape[0], 0, 0, 0)
    L.oidnSetFilterBool(f, b'hdr', True); L.oidnCommitFilter(f); L.oidnExecuteFilter(f); w_ = ctypes.c_char_p(); e = L.oidnGetDeviceError(dev, ctypes.byref(w_)); L.oidnReleaseFilter(f)
    if e: raise RuntimeError(f'denoise {e} {w_.value}')
    y, x = min(m, h - 1), min(m, w - 1); return o[y:y + h, x:x + w]
