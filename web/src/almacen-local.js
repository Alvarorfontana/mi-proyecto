// Entrada directa, sin cuenta ni clave: los libros se guardan en este navegador (IndexedDB).
// Nada sale del aparato. Tiene los mismos métodos que SupabaseAlmacen y GitHub.
import { SupabaseAlmacen } from './almacen-supabase.js';

let base = null;
const abrir = () => (base ||= new Promise((ok, mal) => {
  const r = indexedDB.open('taller-editorial', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('archivos');
  r.onsuccess = () => ok(r.result);
  r.onerror = () => mal(new Error('Este navegador no deja guardar. Si estás en una ventana privada, abrí una común.'));
}));
async function operar(modo, accion) {
  const db = await abrir();
  return new Promise((ok, mal) => {
    const t = db.transaction('archivos', modo), r = accion(t.objectStore('archivos'));
    t.oncomplete = () => ok(r?.result);
    t.onerror = t.onabort = () => mal(new Error(t.error?.name === 'QuotaExceededError' ? 'No queda lugar en este navegador. Bajá una copia del libro y borrá los que no uses.' : 'No se pudo guardar en este navegador.'));
  });
}

export class AlmacenLocal extends SupabaseAlmacen {
  constructor() { super({ user: { id: 'local' } }); this.esLocal = true; try { navigator.storage?.persist?.(); } catch {} }
  async usuario() { return { login: 'Este navegador', name: '', avatar_url: '' }; }
  async listar() { return ((await operar('readonly', (s) => s.getAllKeys())) || []).map((path) => ({ path, type: 'blob' })); }
  async bajar(p) {
    if (p.startsWith('plantilla/')) return super.bajar(p);
    const b = await operar('readonly', (s) => s.get(p));
    if (b === undefined) { const e = new Error(`No encuentro ${p}.`); e.status = 404; throw e; }
    return new Blob([b]);
  }
  async guardar(p, contenido) { await this.commitVarios({ [p]: contenido }); return { content: { sha: String(Date.now()) } }; }
  // todo junto en una sola operación: o se guarda completo o no se guarda nada
  async commitVarios(archivos) { await operar('readwrite', (s) => { for (const [p, c] of Object.entries(archivos)) s.put(c, p); }); return 'ok'; }
  async borrar(p) { await this.borrarVarios([p]); }
  async borrarVarios(rutas) { await operar('readwrite', (s) => { for (const p of rutas) s.delete(p); }); }
}

// Copia de un libro en un solo archivo, para guardarla o abrirla en otro aparato.
const aB64 = (bytes) => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s); };
export async function armarCopia(gh, slug) {
  const pre = `libros/${slug}/`, archivos = {};
  for (const e of (await gh.arbol()).filter((x) => x.path.startsWith(pre))) archivos[e.path.slice(pre.length)] = aB64(await gh.bytes(e.path));
  return new Blob([JSON.stringify({ formato: 'taller-editorial', version: 1, slug, archivos })], { type: 'application/json' });
}
export async function leerCopia(archivo) {
  let j; try { j = JSON.parse(await archivo.text()); } catch { j = null; }
  if (j?.formato !== 'taller-editorial' || !j.archivos?.['libro.toml']) throw new Error('Ese archivo no es una copia de un libro del taller.');
  const archivos = {};
  for (const [p, b] of Object.entries(j.archivos)) {
    if (p.startsWith('/') || p.split('/').includes('..')) continue;
    const x = Uint8Array.from(atob(b), (c) => c.charCodeAt(0));
    archivos[p] = x;
  }
  return { slug: String(j.slug || 'libro').toLowerCase().replace(/[^a-z0-9-]+/g, '-').slice(0, 40) || 'libro', archivos };
}
