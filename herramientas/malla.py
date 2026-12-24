"""Saca del modelo de Google la malla de referencia: 468 vértices (cm) y sus triángulos."""
import struct, zipfile
import numpy as np

def cara(ruta):
    b = zipfile.ZipFile(ruta).read("geometry_pipeline_metadata_landmarks.binarypb")
    i, floats, ints = 0, {}, {}
    def varint(i):
        r = s = 0
        while True:
            c = b[i]; i += 1; r |= (c & 127) << s; s += 7
            if c < 128: return r, i
    def lee(i, fin, ruta=()):
        while i < fin:
            t, i = varint(i); campo, tipo = t >> 3, t & 7; r = ruta + (campo,)
            if tipo == 0: v, i = varint(i); ints.setdefault(r, []).append(v)
            elif tipo == 5: floats.setdefault(r, []).append(struct.unpack_from("<f", b, i)[0]); i += 4
            elif tipo == 2: n, i = varint(i); lee(i, i + n, r) if n > 1000 else None; i += n
            elif tipo == 1: i += 8
            else: raise ValueError(tipo)
        return i
    lee(0, len(b))
    v = next(np.array(x) for x in floats.values() if len(x) == 468 * 5).reshape(468, 5)[:, :3]
    t = next(np.array(x) for x in ints.values() if len(x) == 898 * 3).reshape(-1, 3)
    return v, t
