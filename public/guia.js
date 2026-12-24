// Une los movimientos con quien los dibuja: el maniquí (por fuera) o el corte de la boca (por dentro).
import { MOVIMIENTOS, PORTADA } from "./movimientos.js";

const quieto = matchMedia("(prefers-reduced-motion: reduce)");
const motores = {}; // se crean una vez y se reutilizan: iPhone limita cuántos lienzos 3D hay abiertos
function motor(tipo) {
  return motores[tipo] ??= (async () => {
    const lienzo = document.createElement("canvas");
    lienzo.addEventListener("webglcontextlost", () => { delete motores[tipo]; });
    const m = tipo === "corte" ? (await import("./corte.js")).crearCorte(lienzo) : await (await import("./maniqui.js")).crear(lienzo);
    return { ...m, lienzo };
  })().catch((e) => { delete motores[tipo]; throw e; });
}
const tipoDe = (id) => (MOVIMIENTOS[id][0](0).corte ? "corte" : "maniqui");

/** Dibuja el paso en bucle dentro de `marco`. `momento()` da { paso, t }; `alCambiar(fase)` avisa de cada fase. */
export async function animar(marco, id, momento, alCambiar) {
  let m = await motor(tipoDe(id)), fase, antes = 0;
  marco.replaceChildren(m.lienzo);
  const cuadro = (ahora) => {
    if (!marco.isConnected) return;
    requestAnimationFrame(cuadro);
    if (ahora - antes < 30) return; // unas 30 imágenes por segundo: suficiente y gasta menos batería
    antes = ahora;
    if (!motores[tipoDe(id)]) { motor(tipoDe(id)).then((n) => { m = n; marco.replaceChildren(n.lienzo); }).catch(() => {}); return; }
    const { paso, t } = momento(), e = MOVIMIENTOS[id][paso](t);
    m.tamano(); m.pinta({ ...(quieto.matches ? MOVIMIENTOS[id][paso](2.6) : e), reloj: quieto.matches ? 0 : ahora / 1000 });
    if (e.fase !== fase) alCambiar(fase = e.fase);
  };
  requestAnimationFrame(cuadro);
}

/** Imagen fija del ejercicio para la lista. */
export async function miniatura(destino, id) {
  const m = await motor(tipoDe(id)), [paso, t] = PORTADA[id], lado = 264;
  m.lienzo.width = m.lienzo.height = destino.width = destino.height = lado;
  m.pinta(MOVIMIENTOS[id][paso](t));
  destino.getContext("2d").drawImage(m.lienzo, 0, 0);
}
