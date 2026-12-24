// Lee los puntos de la cara con MediaPipe, dentro del móvil. La foto no se envía.
import { FaceLandmarker, FilesetResolver } from "./vendor/vision_bundle.mjs";
import { medir, pose, problemas } from "./simetria.js";

export const MALLA = FaceLandmarker.FACE_LANDMARKS_TESSELATION;
const aqui = (r) => new URL(r, import.meta.url).href;
let carga;

export function cargar() {
  carga ??= (async () => FaceLandmarker.createFromOptions(
    await FilesetResolver.forVisionTasks(aqui("./vendor/wasm")),
    {
      baseOptions: { modelAssetPath: aqui("./modelo/face_landmarker.task"), delegate: "CPU" },
      runningMode: "IMAGE", numFaces: 2,
      outputFaceBlendshapes: true, outputFacialTransformationMatrixes: true,
    },
  ))().catch((e) => { carga = null; throw e; });
  return carga;
}

async function abrir(archivo) {
  const url = URL.createObjectURL(archivo);
  try {
    const img = new Image();
    img.src = url;
    await img.decode(); // el navegador ya aplica la orientación de la foto
    return img;
  } catch { throw new Error("No puedo abrir esta foto."); }
  finally { setTimeout(() => URL.revokeObjectURL(url), 30000); }
}

function recorte(img, x, y, w, h, maximo) {
  const e = Math.min(1, maximo / Math.max(w, h));
  const c = document.createElement("canvas");
  c.width = Math.round(w * e); c.height = Math.round(h * e);
  c.getContext("2d", { willReadFrequently: true }).drawImage(img, x, y, w, h, 0, 0, c.width, c.height);
  return c;
}

const caja = (pts) => {
  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  return { x0, y0, w: x1 - x0, h: y1 - y0 };
};

/** Analiza una foto. Devuelve { ok, motivos, avisos, medida, puntos, foto }. */
export async function analizar(archivo) {
  const lector = await cargar();
  const img = await abrir(archivo);
  const W = img.naturalWidth, H = img.naturalHeight;

  // Primera pasada: encontrar la cara. A 1,5 m sale pequeña, así que si no
  // aparece se prueba también con el centro de la foto ampliado.
  let zona = { x: 0, y: 0, w: W, h: H };
  let caras = lector.detect(recorte(img, 0, 0, W, H, 1280)).faceLandmarks;
  if (!caras.length) {
    zona = { x: W * 0.2, y: H * 0.15, w: W * 0.6, h: H * 0.6 };
    caras = lector.detect(recorte(img, zona.x, zona.y, zona.w, zona.h, 1280)).faceLandmarks;
  }
  if (!caras.length) return { ok: false, motivos: problemas({ caras: 0 }), avisos: [] };

  const cajas = caras.map((pts) => {
    const c = caja(pts);
    return { x: zona.x + c.x0 * zona.w, y: zona.y + c.y0 * zona.h, w: c.w * zona.w, h: c.h * zona.h };
  }).sort((a, b) => b.w - a.w);
  if (cajas[1] && cajas[1].w > cajas[0].w * 0.5) return { ok: false, motivos: ["Sale más de una cara."], avisos: [] };

  // Segunda pasada: la misma cara recortada con toda su resolución.
  const b = cajas[0], lado = 1.9 * Math.max(b.w, b.h), cx = b.x + b.w / 2, cy = b.y + b.h * 0.46;
  const x = Math.max(0, cx - lado / 2), y = Math.max(0, cy - lado / 2);
  const lienzo = recorte(img, x, y, Math.min(W, cx + lado / 2) - x, Math.min(H, cy + lado / 2) - y, 1024);
  const r = lector.detect(lienzo);
  if (!r.faceLandmarks.length) return { ok: false, motivos: problemas({ caras: 0 }), avisos: [] };
  const n = r.faceLandmarks.map((p, i) => [caja(p).w, i]).sort((a, c) => c[0] - a[0])[0][1];
  const puntos = r.faceLandmarks[n];

  const postura = pose(r.facialTransformationMatrixes[n].data);
  const gestos = Object.fromEntries(r.faceBlendshapes[n].categories.map((g) => [g.categoryName, g.score]));
  const motivos = problemas({ ...postura, gestos });
  if (b.w < 160) motivos.push("La cara sale muy pequeña. Acércate un poco o usa el zoom 2x.");
  const avisos = b.w / W > 0.42 ? ["Parece hecha de cerca: la lente deforma la cara."] : [];

  return {
    ok: !motivos.length, motivos, avisos, postura,
    medida: medir(puntos, lienzo.width, lienzo.height),
    puntos: puntos.map((p) => [+p.x.toFixed(4), +p.y.toFixed(4)]),
    proporcion: lienzo.width / lienzo.height,
    foto: await new Promise((si, no) => lienzo.toBlob((f) => (f ? si(f) : no(new Error("No puedo guardar la foto."))), "image/jpeg", 0.85)),
  };
}
