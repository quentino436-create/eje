// Servidor de archivos de la app. Solo entrega lo que hay en public/.
//   node servidor.mjs           solo este ordenador
//   node servidor.mjs --movil   también el iPhone, en la misma wifi
import { createServer } from "node:http";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { networkInterfaces } from "node:os";
import { extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = join(fileURLToPath(new URL(".", import.meta.url)), "public");
const PUERTO = Number(process.env.PORT) || 4791;
const MOVIL = process.argv.includes("--movil");
const TIPOS = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json", ".webmanifest": "application/manifest+json",
  ".wasm": "application/wasm", ".woff2": "font/woff2", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml",
};
// connect-src 'self' es lo que impide que MediaPipe mande datos de uso a Google.
export const CSP = [
  "default-src 'none'", "script-src 'self' 'wasm-unsafe-eval'", "style-src 'self'",
  "img-src 'self' blob:", "font-src 'self'", "connect-src 'self'", "manifest-src 'self'",
  "worker-src 'self'", "base-uri 'none'", "form-action 'none'", "frame-ancestors 'none'",
].join("; ");

const servidor = createServer(async (req, res) => {
  const cabeceras = {
    "Content-Security-Policy": CSP, "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer", "Cache-Control": "no-cache",
  };
  const falla = (codigo) => res.writeHead(codigo, cabeceras).end();
  if (req.method !== "GET" && req.method !== "HEAD") return falla(405);
  try {
    const ruta = decodeURIComponent(new URL(req.url, "http://x").pathname);
    const archivo = normalize(join(RAIZ, ruta.endsWith("/") ? ruta + "index.html" : ruta));
    if (!archivo.startsWith(RAIZ + sep) || ruta.includes("\0")) return falla(403);
    const info = await stat(archivo);
    if (!info.isFile()) return falla(404);
    res.writeHead(200, {
      ...cabeceras, "Content-Length": info.size,
      "Content-Type": TIPOS[extname(archivo).toLowerCase()] ?? "application/octet-stream",
    });
    if (req.method === "HEAD") return res.end();
    createReadStream(archivo).on("error", () => res.destroy()).pipe(res);
  } catch { falla(404); }
});

servidor.listen(PUERTO, MOVIL ? "0.0.0.0" : "127.0.0.1", () => {
  console.log(`En este ordenador: http://localhost:${PUERTO}`);
  if (!MOVIL) return;
  for (const [nombre, redes] of Object.entries(networkInterfaces()))
    for (const r of redes) if (r.family === "IPv4" && !r.internal && !/vEthernet|WSL|Docker/i.test(nombre))
      console.log(`En el iPhone (misma wifi): http://${r.address}:${PUERTO}`);
});
