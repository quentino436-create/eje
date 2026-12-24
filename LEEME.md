# Eje

App web para el móvil. Mide la diferencia entre los dos lados de la cara con fotos, guarda el historial en el propio móvil y propone una rutina: ejercicios por zona, mewing y masaje para deshinchar.

No es una app médica. Toda cara es asimétrica y ningún ejercicio ha demostrado igualar la de un adulto.

## Usarla en local
- `node servidor.mjs` y abrir `http://localhost:4791`. No hay nada que instalar.
- `node servidor.mjs --movil` la abre también a la red local. Solo en redes de confianza.
- Pruebas: `npm test`.

## Publicarla
`git subtree push --prefix public origin gh-pages`

## Cómo mide
- `public/simetria.js` refleja la cara, la encaja sobre el original en 3D y mide lo que no coincide. Girar un poco la cabeza no cuenta. La profundidad se usa para encajar, pero no se suma, porque una sola foto la estima mal.
- Los milímetros salen del tamaño medio del iris (11,7 mm): son aproximados.
- Sin que nada cambie, el 95 % de las sesiones de 3 fotos se separa menos de 0,7 % del ancho de la cara (278 fotogramas de vídeo de una persona). Por eso solo se da por real un cambio mayor.

## Imágenes de los ejercicios
- Se dibujan en directo en 3D, sin librerías ni vídeos. `movimientos.js` dice qué pasa en cada paso, `maniqui.js` lo pinta por fuera, `corte.js` por dentro de la boca (mewing) y `guia.js` lo une con la cuenta atrás.
- En `movimientos.js`, los puntos de la piel son `[s, y]` en cm: `s` va de la nariz (0) a la oreja (16,7) y `y` es la altura. Cada paso puede mover dos gestos de la cara a la vez como mucho.
- La mitad con músculos es la izquierda de la persona. En rojo, el músculo que trabaja en ese momento.
- El muñeco (`public/modelo/muneco.bin` y sus imágenes) sale de `herramientas/muneco`, con Python, numpy, scipy, Pillow y OpenCV. Desde una carpeta de trabajo vacía y en este orden: `lector.py <originales>`, `brazo.py <originales>`, `musculos.py <carpeta>`, `texturas.py <carpeta> public/modelo` y `modelo.py public/modelo`. Los originales son los `.obj` de ICT-FaceKit y MakeHuman, que no están en este repositorio.
- Al añadir o quitar un paso en `ejercicios.js` hay que añadir o quitar su movimiento: `npm test` avisa si falta.
- Al cambiar cualquier archivo de `public/modelo`, `vendor` o `fuentes`, subir el número de `CACHE` en `sw.js`.

## Privacidad
- Las fotos se analizan en el dispositivo y no se envían. La política de contenido (`connect-src 'self'`) impide conectar con otros sitios, incluida la telemetría de MediaPipe. No quitarla.
- El historial está en IndexedDB, ligado a la dirección de la app.

## Piezas de terceros
- MediaPipe Tasks Vision 1.5.0 y modelo Face Landmarker, de Google, con licencia Apache 2.0: `public/vendor/LICENSE` y `public/vendor/NOTICE`. `public/cara-base.json` se ha sacado de la malla que trae ese modelo.
- Cabeza y gestos del muñeco: ICT-FaceKit, Copyright (c) 2020 USC Institute for Creative Technologies, licencia MIT: `public/modelo/LICENCIA-ICT.txt`. Los músculos se han pintado aparte.
- Manos y antebrazos: malla base de MakeHuman, CC0. Gracias a su comunidad.
- Letras Barlow Condensed y Geist, con SIL Open Font License 1.1: `public/fuentes/OFL.txt`.
