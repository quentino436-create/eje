// Historial guardado solo en este dispositivo (IndexedDB).
const abrir = () => new Promise((si, no) => {
  const p = indexedDB.open("eje", 1);
  p.onupgradeneeded = () => {
    p.result.createObjectStore("sesiones", { keyPath: "id" });
    p.result.createObjectStore("rutina", { keyPath: "dia" });
  };
  p.onsuccess = () => si(p.result);
  p.onerror = () => no(p.error);
});
let base;
async function usar(almacen, modo, accion) {
  const db = await (base ??= abrir().catch((e) => { base = null; throw e; }));
  return new Promise((si, no) => {
    const t = db.transaction(almacen, modo);
    const p = accion(t.objectStore(almacen));
    t.oncomplete = () => si(p?.result);
    t.onerror = t.onabort = () => no(t.error);
  });
}
export const sesiones = async () => (await usar("sesiones", "readonly", (a) => a.getAll())).sort((a, b) => a.id - b.id);
export const guardarSesion = (s) => usar("sesiones", "readwrite", (a) => a.put(s));
export const borrarSesion = (id) => usar("sesiones", "readwrite", (a) => a.delete(id));
export const dias = () => usar("rutina", "readonly", (a) => a.getAll());
export const guardarDia = (d) => usar("rutina", "readwrite", (a) => a.put(d));

const aTexto = (blob) => new Promise((si, no) => {
  const l = new FileReader(); l.onload = () => si(l.result); l.onerror = () => no(l.error); l.readAsDataURL(blob);
});
function aFoto(texto) {
  const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(texto);
  if (!m) throw new Error("La copia trae una foto que no es válida.");
  return new Blob([Uint8Array.from(atob(m[1]), (c) => c.charCodeAt(0))], { type: "image/jpeg" });
}
export async function exportar() {
  const s = await Promise.all((await sesiones()).map(async (x) => ({ ...x, foto: await aTexto(x.foto) })));
  return new Blob([JSON.stringify({ app: "eje", version: 1, sesiones: s, rutina: await dias() })], { type: "application/json" });
}
export async function importar(archivo) {
  let d;
  try { d = JSON.parse(await archivo.text()); } catch { throw new Error("Ese archivo no es una copia de Eje."); }
  if (d?.app !== "eje" || !Array.isArray(d.sesiones) || !Array.isArray(d.rutina)) throw new Error("Ese archivo no es una copia de Eje.");
  const lista = d.sesiones.map((x) => ({ ...x, foto: aFoto(x.foto) }));
  for (const x of lista) await guardarSesion(x);
  for (const x of d.rutina) await guardarDia(x);
  return lista.length;
}
