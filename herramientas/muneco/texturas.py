"""Pasa las texturas de musculos.py a lo que carga la app. Uso: texturas.py <carpeta con los PNG> <carpeta de salida>
musculo_color lleva en el azul el identificador del musculo (x20): va aparte, sin perdida, en grupos.png."""
import sys, numpy as np
from pathlib import Path
from PIL import Image
ENT, SAL = Path(sys.argv[1]), Path(sys.argv[2]); lee = lambda n: np.array(Image.open(ENT / f'{n}.png').convert('RGB')); jpg = lambda a, n: Image.fromarray(a).save(SAL / n, quality=86, subsampling=0, optimize=True)
c = lee('musculo_color'); Image.fromarray(np.round(c[..., 2] / 20).astype('u1')).save(SAL / 'grupos.png', optimize=True); c[..., 2] = c[..., 1]; jpg(c, 'musculo-color.jpg')
jpg(lee('musculo_relieve'), 'musculo-relieve.jpg'); jpg(lee('piel_color'), 'piel-color.jpg'); r = lee('piel_relieve'); r[..., 2] = 128; jpg(r, 'piel-relieve.jpg')
