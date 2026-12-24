import { juntar, ordenar, cambio, PARES, ZONAS } from "./simetria.js";
import { EJERCICIOS, duracion, rutina } from "./ejercicios.js";
import * as datos from "./datos.js";
import { animar, miniatura } from "./guia.js";

const DIA = 864e5, ESPERA = 14 * DIA;
const NOMBRES = { cejas: "Cejas", ojos: "Ojos", nariz: "Nariz", boca: "Boca", mandibula: "Mandíbula" };
const vista = document.getElementById("vista"), aviso = document.getElementById("aviso");

function h(etiqueta, props = {}, ...hijos) {
  const e = document.createElement(etiqueta);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (k === "class") e.className = v;
    else if (v !== false && v != null) e.setAttribute(k, v === true ? "" : v);
  }
  e.append(...hijos.flat().filter((x) => x != null && x !== false));
  return e;
}
const svg = (etiqueta, props) => {
  const e = document.createElementNS("http://www.w3.org/2000/svg", etiqueta);
  for (const [k, v] of Object.entries(props)) e.setAttribute(k, v);
  return e;
};
const num = (v) => v.toLocaleString("es-ES", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const fecha = (t) => new Date(t).toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric" });
const hoy = () => new Date().toLocaleDateString("sv-SE");
const minutos = (s) => `${Math.max(1, Math.round(s / 60))} min`;

let reloj, enPantalla = [], nuevas = []; // direcciones de las fotos, para liberar memoria
function pinta(...nodos) {
  clearInterval(reloj); despierto(false);
  enPantalla.forEach((u) => URL.revokeObjectURL(u)); enPantalla = nuevas; nuevas = [];
  vista.replaceChildren(...nodos.filter(Boolean));
  scrollTo(0, 0);
}
const verFoto = (blob, alt) => { const u = URL.createObjectURL(blob); nuevas.push(u); return h("img", { src: u, alt }); };
let tAviso;
function avisa(texto) {
  aviso.textContent = texto; aviso.hidden = false;
  clearTimeout(tAviso); tAviso = setTimeout(() => { aviso.hidden = true; }, 5000);
}
let candado;
async function despierto(si) {
  try { if (si) candado = await navigator.wakeLock?.request("screen"); else { await candado?.release(); candado = null; } } catch { /* sin permiso: la pantalla se apagará sola */ }
}

// Todas las medidas usan el mismo ancho de cara, para que el historial sea comparable.
const escala = (lista) => {
  const a = lista.map((s) => s.resultado.anchoMm).sort((x, y) => x - y);
  return a[a.length >> 1] / 100;
};

/* ---------- Cara ---------- */
async function dibujaMalla(canvas, puntos) {
  const { MALLA } = await import("./detector.js");
  const f = Math.min(3, devicePixelRatio || 1);
  const [an, al] = [canvas.clientWidth * f, canvas.clientHeight * f].map(Math.round);
  if (!an || !al) return;
  canvas.width = an; canvas.height = al;
  const c = canvas.getContext("2d");
  const xs = puntos.map((p) => p[0]), ys = puntos.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const e = 0.98 * Math.min(an / (x1 - x0), al / (y1 - y0));
  const q = puntos.map(([x, y]) => [an / 2 + (x - (x0 + x1) / 2) * e, al / 2 + (y - (y0 + y1) / 2) * e]);
  c.strokeStyle = "#fff"; c.lineWidth = f; c.beginPath();
  for (const { start, end } of MALLA) if (q[start] && q[end]) { c.moveTo(...q[start]); c.lineTo(...q[end]); }
  c.stroke();
}

async function verCara() {
  const lista = await datos.sesiones(), ultima = lista.at(-1);
  const canvas = h("canvas", { role: "img", "aria-label": "Malla de una cara" });
  const espera = ultima && ultima.id + ESPERA > Date.now();
  pinta(h("section", { class: "portada" },
    h("h1", { class: "gigante" }, "EJE"), canvas,
    h("div", { class: "frente" },
      h("button", { class: "boton", onclick: verPreparar }, ultima ? "Medir otra vez" : "Medir mi cara"),
      ultima
        ? h("p", { class: "menor" }, `Última: ${num(ultima.resultado.general * escala(lista))} mm. `, espera ? `Repite a partir del ${fecha(ultima.id + ESPERA)}.` : "Ya toca repetir.")
        : h("p", { class: "menor" }, "Las fotos se analizan en tu móvil y no se envían."))));
  try {
    const puntos = ultima
      ? ultima.puntos.map(([x, y]) => [x * ultima.proporcion, y])
      : await (await fetch("cara-base.json")).json();
    await dibujaMalla(canvas, puntos);
  } catch { /* la portada funciona sin el dibujo */ }
}

function verPreparar() {
  const boton = h("span", {}, "Elegir las fotos");
  const etiqueta = h("label", { class: "boton" }, boton,
    h("input", { type: "file", accept: "image/*", multiple: true, onchange: (e) => medirFotos([...e.target.files], etiqueta, boton, e.target) }));
  const paso = (t, d) => h("li", {}, h("strong", {}, t), h("span", {}, d));
  pinta(h("section", { class: "pagina" },
    h("p", { class: "gigante", "aria-hidden": true }, "3"),
    h("h1", { class: "menor" }, "fotos seguidas, siempre igual"),
    h("ul", { class: "pasos" },
      paso("Móvil a 1,5 metros", "Apoyado a la altura de los ojos, cámara de atrás y temporizador. De cerca, la lente deforma la cara."),
      paso("Mira de frente", "Boca cerrada, cara relajada, sin sonreír y sin gafas."),
      paso("Luz de frente", "Una ventana delante. Si la luz viene de un lado, engaña."),
      paso("Mismo sitio y misma hora", "La cara cambia de hinchazón durante el día.")),
    etiqueta));
  import("./detector.js").then((d) => d.cargar()).catch(() => {});
}

async function medirFotos(archivos, etiqueta, boton, entrada) {
  if (!archivos.length) return;
  archivos = archivos.slice(0, 6);
  etiqueta.setAttribute("aria-disabled", "true"); entrada.disabled = true;
  const buenas = [], malas = [];
  try {
    boton.textContent = "Preparando…";
    const { analizar, cargar } = await import("./detector.js");
    await cargar();
    for (const [i, a] of archivos.entries()) {
      boton.textContent = `Midiendo foto ${i + 1} de ${archivos.length}`;
      await new Promise((r) => setTimeout(r, 30)); // deja pintar el texto
      let r;
      try { r = await analizar(a); } catch (e) { r = { ok: false, motivos: [e.message] }; }
      (r.ok ? buenas : malas).push({ ...r, i: i + 1 });
    }
  } catch {
    avisa("No he podido cargar el lector de caras. Recarga la página.");
    return verPreparar();
  }
  const notas = malas.map((m) => `Foto ${m.i} descartada. ${m.motivos.join(" ")}`);
  if (!buenas.length) return verFallo(notas);
  const resultado = juntar(buenas.map((b) => b.medida));
  // Se guarda la foto más parecida a la media.
  const b = buenas.reduce((a, c) => (Math.abs(c.medida.general - resultado.general) < Math.abs(a.medida.general - resultado.general) ? c : a));
  if (buenas.some((x) => x.avisos.length)) notas.push(buenas.find((x) => x.avisos.length).avisos[0]);
  if (buenas.length < 3) notas.push("Con tres fotos buenas la medida es más fiable.");
  const sesion = { id: Date.now(), resultado, notas, foto: b.foto, puntos: b.puntos, proporcion: b.proporcion, eje: b.medida.eje };
  try { await datos.guardarSesion(sesion); } catch { avisa("No he podido guardar esta medida en el móvil."); }
  verResultado(sesion);
}

const verFallo = (notas) => pinta(h("section", { class: "pagina" },
  h("p", { class: "gigante", "aria-hidden": true }, "0"),
  h("h1", { class: "menor" }, "fotos válidas"),
  h("ul", { class: "pasos" }, notas.map((n) => h("li", {}, n))),
  h("button", { class: "boton", onclick: verPreparar }, "Probar con otras")));

function lectura(z, mm) {
  const { alto, lado } = z, mayor = Math.abs(alto) >= Math.abs(lado) ? "alto" : "lado";
  const v = z[mayor] * mm;
  if (Math.abs(v) < 0.8) return "Sin un lado claro"; // por debajo, el signo cambia de una foto a otra
  const cual = v > 0 ? "derecho" : "izquierdo";
  return mayor === "alto" ? `Lado ${cual} más alto` : `Lado ${cual} más ancho`;
}

async function verResultado(s) {
  const lista = await datos.sesiones();
  const mm = escala(lista.length ? lista : [s]), r = s.resultado, orden = ordenar(r.zonas);
  const p = s.proporcion;
  const dibujo = svg("svg", { viewBox: `0 0 ${p} 1`, "aria-hidden": "true" });
  const [dx, dy] = s.eje.direccion, [cx, cy] = [s.eje.centro[0] * p, s.eje.centro[1]];
  dibujo.append(svg("line", { class: "eje", x1: cx - dx, y1: cy - dy, x2: cx + dx, y2: cy + dy }));
  for (const z of ZONAS) for (const i of PARES[z].flat())
    dibujo.append(svg("circle", { "data-zona": z, cx: s.puntos[i][0] * p, cy: s.puntos[i][1], r: 0.0045 }));
  const botones = orden.map((z) => h("button", { "aria-pressed": "false", onclick: () => marca(z) },
    h("b", {}, NOMBRES[z]), h("b", {}, `${num(r.zonas[z].total * mm)} mm`), h("small", {}, lectura(r.zonas[z], mm))));
  const marca = (z) => {
    botones.forEach((b, i) => b.setAttribute("aria-pressed", String(orden[i] === z)));
    dibujo.querySelectorAll("circle").forEach((c) => c.classList.toggle("viva", c.dataset.zona === z));
  };
  marca(orden[0]);
  pinta(
    h("div", { class: "retrato" }, verFoto(s.foto, "Tu foto con el eje central de la cara"), dibujo),
    h("div", { class: "cifra" }, h("p", { class: "gigante" }, num(r.general * mm))),
    h("div", { class: "cuerpo" },
      h("div", {},
        h("h1", {}, "mm de diferencia entre tus dos lados"),
        h("p", { class: "menor" }, `${fecha(s.id)}. ${r.margen == null ? "Una sola foto, sin margen de error." : `Media de ${r.fotos} fotos, ±${num(Math.max(0.1, r.margen * mm))} mm.`} Todas las caras tienen diferencia: esto solo sirve para compararte contigo.`)),
      h("ul", { class: "zonas" }, botones.map((b) => h("li", {}, b))),
      s.notas?.length ? h("ul", { class: "avisos menor" }, s.notas.map((n) => h("li", {}, n))) : null,
      h("a", { class: "boton", href: "#rutina" }, "Ver mi rutina"),
      h("p", { class: "menor" }, "Derecho e izquierdo son los tuyos, no los de la foto. Si un lado de la cara se te cae de golpe, te falla un brazo o hablas raro, llama al 112."),
      h("button", { class: "texto", onclick: async () => {
        if (!confirm("¿Borrar esta medida y su foto? No se puede recuperar.")) return;
        await datos.borrarSesion(s.id); location.hash = "#historial"; pantalla();
      } }, "Borrar esta medida")));
}

/* ---------- Rutina ---------- */
async function verRutina() {
  const [lista, dias] = await Promise.all([datos.sesiones(), datos.dias()]);
  const ultima = lista.at(-1), ids = rutina(ultima && ordenar(ultima.resultado.zonas));
  const hechos = dias.find((d) => d.dia === hoy())?.hechos ?? [];
  const semana = dias.filter((d) => Date.now() - new Date(`${d.dia}T12:00`) < 7 * DIA && d.hechos.length).length;
  const pendiente = ids.find((id) => !hechos.includes(id)), fotos = [];
  pinta(h("section", { class: "pagina" },
    h("p", { class: "gigante" }, String(Math.round(ids.reduce((s, id) => s + duracion(id), 0) / 60))),
    h("h1", { class: "menor" }, `minutos hoy. Esta semana llevas ${semana} ${semana === 1 ? "día" : "días"}.`),
    h("p", {}, ultima ? `Elegida por tus dos zonas con más diferencia: ${ids.slice(0, 2).map((z) => NOMBRES[z].toLowerCase()).join(" y ")}.` : "Rutina general. Mide tu cara y la ajusto a tus zonas."),
    h("ul", { class: "lista" }, ids.map((id) => {
      const e = EJERCICIOS[id], si = hechos.includes(id);
      const foto = h("canvas", { class: "mini", "aria-hidden": "true" }); fotos.push([foto, id]);
      return h("li", { class: si ? "fila hecho" : "fila" }, foto,
        h("h2", {}, e.nombre), h("span", { class: "menor" }, si ? "Hecho" : minutos(duracion(id))),
        h("p", { class: "menor" }, e.resumen, e.para ? ` ${e.para}` : ""),
        h("button", { class: "texto", "aria-label": `Abrir ${e.nombre}`, onclick: () => verEjercicio(id) }, "Abrir"));
    })),
    h("p", { class: "menor aparte" }, "Ningún ejercicio ha demostrado igualar la cara de un adulto. Tus fotos dirán si a ti te cambia algo."),
    pendiente ? h("button", { class: "boton", onclick: () => verEjercicio(pendiente) }, hechos.length ? "Seguir" : "Empezar") : null));
  for (const [foto, id] of fotos) { if (!foto.isConnected) return; await miniatura(foto, id).catch(() => foto.remove()); }
}

function verEjercicio(id) {
  const e = EJERCICIOS[id];
  let paso = 0, queda = e.pasos[0][1], corre = false, fin = 0, empezado = false, desde = performance.now();
  const cifra = h("p", { class: "gigante", role: "timer" }), texto = h("p", { class: "paso", "aria-live": "polite" });
  const marco = h("div", { class: "marco", role: "img" }), fase = h("p", { class: "fase", "aria-hidden": "true" });
  const cuenta = h("p", { class: "menor" }), boton = h("button", { class: "boton" }, "Empezar");
  const muestra = () => {
    cifra.textContent = queda; texto.textContent = e.pasos[paso][0]; cuenta.textContent = `${e.nombre}. Paso ${paso + 1} de ${e.pasos.length}`;
    marco.setAttribute("aria-label", `Cómo se hace: ${e.pasos[paso][0]}`);
  };
  const pon = (si) => {
    corre = si; empezado = true; boton.textContent = si ? "Pausa" : "Seguir"; clearInterval(reloj); despierto(si);
    if (si) { fin = Date.now() + queda * 1000; reloj = setInterval(tic, 200); }
  };
  // El maniquí va con la cuenta atrás; antes de empezar enseña el paso en bucle.
  const momento = () => ({ paso, t: corre ? Math.max(0, e.pasos[paso][1] - (fin - Date.now()) / 1000) : empezado ? e.pasos[paso][1] - queda : (performance.now() - desde) / 1000 });
  const tic = () => { queda = Math.max(0, Math.ceil((fin - Date.now()) / 1000)); if (queda) muestra(); else siguiente(); };
  const siguiente = async () => {
    if (paso + 1 < e.pasos.length) { queda = e.pasos[++paso][1]; muestra(); if (corre) pon(true); else { empezado = false; desde = performance.now(); boton.textContent = "Empezar"; } return; }
    clearInterval(reloj);
    const d = (await datos.dias()).find((x) => x.dia === hoy()) ?? { dia: hoy(), hechos: [] };
    if (!d.hechos.includes(id)) d.hechos.push(id);
    await datos.guardarDia(d); avisa(`${e.nombre}, hecho.`); verRutina();
  };
  boton.addEventListener("click", () => pon(!corre));
  muestra();
  const seccion = h("section", { class: "pagina crono" }, cuenta, cifra, marco, fase, texto,
    h("div", { class: "pie" }, boton,
      h("button", { class: "texto", onclick: siguiente }, "Siguiente paso"),
      h("button", { class: "texto", onclick: verRutina }, "Volver a la rutina")),
    e.sabe || e.para ? h("p", { class: "menor" }, [e.sabe, e.para].filter(Boolean).join(" ")) : null);
  pinta(seccion);
  animar(marco, id, momento, (f) => { fase.textContent = f; }).catch(() => seccion.classList.add("sin-imagen"));
}

/* ---------- Historial ---------- */
async function verHistorial() {
  const lista = await datos.sesiones();
  const copias = h("div", { class: "copias" },
    h("p", { class: "menor" }, "Todo está solo en este dispositivo. Guarda una copia de vez en cuando: lleva tus fotos dentro."),
    lista.length ? h("button", { class: "texto", onclick: guardarCopia }, "Guardar copia") : null, " ",
    h("label", { class: "texto" }, "Recuperar copia", h("input", { type: "file", accept: ".json,application/json", onchange: async (e) => {
      try { const n = await datos.importar(e.target.files[0]); avisa(`${n} medidas recuperadas.`); verHistorial(); } catch (x) { avisa(x.message); }
    } })));
  if (!lista.length) return pinta(h("section", { class: "pagina" },
    h("p", { class: "gigante", "aria-hidden": true }, "0"), h("h1", { class: "menor" }, "medidas"),
    h("p", {}, "Mide tu cara hoy y otra vez dentro de dos semanas. Aquí verás si algo cambia."),
    h("a", { class: "boton aparte", href: "#cara" }, "Ir a medir"), copias));
  const mm = escala(lista), a = lista[0], b = lista.at(-1);
  const c = lista.length > 1 ? cambio(a.resultado, b.resultado) : null;
  const frase = !c ? "Primera medida. Repite dentro de dos semanas para poder comparar."
    : !c.real ? `Entre la primera y la última hay ${num(Math.abs(c.delta * mm))} mm, y eso entra en el margen de error (${num(c.margen * mm)} mm).`
      : `Tus dos lados son ${num(Math.abs(c.delta * mm))} mm ${c.delta < 0 ? "más parecidos" : "menos parecidos"} que en la primera medida.`;
  const ficha = (s, t) => h("figure", {}, verFoto(s.foto, `Foto del ${fecha(s.id)}`), h("figcaption", {}, `${t}, ${fecha(s.id)}`));
  pinta(h("section", { class: "pagina" },
    h("p", { class: "gigante" }, !c ? num(a.resultado.general * mm) : c.real ? `${c.delta > 0 ? "+" : "−"}${num(Math.abs(c.delta * mm))}` : "="),
    h("h1", { class: "menor" }, !c ? "mm de diferencia" : c.real ? "mm desde la primera medida" : "sin cambio real"),
    h("p", {}, frase),
    c ? h("div", { class: "pareja" }, ficha(a, "Primera"), ficha(b, "Última")) : null,
    h("ul", { class: "zonas sesiones" }, [...lista].reverse().map((s) => h("li", {}, h("button", { onclick: () => verResultado(s) },
      h("b", {}, fecha(s.id)), h("b", {}, `${num(s.resultado.general * mm)} mm`), h("small", {}, `${s.resultado.fotos} ${s.resultado.fotos === 1 ? "foto" : "fotos"}`))))),
    copias));
}
async function guardarCopia() {
  const nombre = `eje-copia-${hoy()}.json`, archivo = new File([await datos.exportar()], nombre, { type: "application/json" });
  if (navigator.canShare?.({ files: [archivo] })) { try { await navigator.share({ files: [archivo] }); } catch { /* cancelado */ } return; }
  const u = URL.createObjectURL(archivo); h("a", { href: u, download: nombre }).click(); setTimeout(() => URL.revokeObjectURL(u), 60000);
}

/* ---------- Navegación ---------- */
const PANTALLAS = { "#cara": verCara, "#rutina": verRutina, "#historial": verHistorial };
async function pantalla() {
  const ruta = PANTALLAS[location.hash] ? location.hash : "#cara";
  document.querySelectorAll("#menu a").forEach((a) => (a.hash === ruta ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
  try { await PANTALLAS[ruta](); }
  catch { pinta(h("section", { class: "pagina" }, h("p", {}, "No puedo abrir el historial guardado. Si estás en modo privado, abre la app en una pestaña normal."))); }
}
addEventListener("hashchange", pantalla);
document.querySelectorAll("#menu a").forEach((a) => a.addEventListener("click", () => { if (a.hash === location.hash) pantalla(); }));
pantalla();
navigator.storage?.persist?.().catch(() => {});
if ("serviceWorker" in navigator && isSecureContext) navigator.serviceWorker.register("sw.js").catch(() => {});
