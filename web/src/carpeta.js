// Guardar el libro en la computadora de cada persona.
// 1) Carpeta elegida (Chrome y Edge de escritorio): el taller la actualiza solo con cada guardado.
// 2) Un archivo .zip con todo, en cualquier navegador y en el celular.
const abrir = () => new Promise((ok, mal) => { const r = indexedDB.open('taller-carpetas', 1); r.onupgradeneeded = () => r.result.createObjectStore('c'); r.onsuccess = () => ok(r.result); r.onerror = () => mal(r.error); });
async function op(modo, f) { const db = await abrir(); return new Promise((ok, mal) => { const t = db.transaction('c', modo), r = f(t.objectStore('c')); t.oncomplete = () => { db.close(); ok(r.result); }; t.onerror = () => { db.close(); mal(t.error); }; }); }

export const hayCarpetas = () => 'showDirectoryPicker' in window;
export async function elegirCarpeta(slug) {
  const c = await window.showDirectoryPicker({ id: 'taller', mode: 'readwrite', startIn: 'documents' });
  await op('readwrite', (s) => s.put(c, slug)); return c;
}
export const olvidarCarpeta = (slug) => op('readwrite', (s) => s.delete(slug));
export async function carpetaDe(slug) { try { return (await op('readonly', (s) => s.get(slug))) || null; } catch { return null; } }
// El navegador puede volver a pedir permiso al reabrir; solo se puede preguntar después de un clic.
export async function permiso(c, preguntar = false) {
  const m = { mode: 'readwrite' };
  if ((await c.queryPermission(m)) === 'granted') return true;
  return preguntar ? (await c.requestPermission(m)) === 'granted' : false;
}
export async function escribirEn(c, archivos) {
  for (const [ruta, datos] of Object.entries(archivos)) {
    const partes = ruta.split('/'); const nombre = partes.pop(); let d = c;
    for (const p of partes) d = await d.getDirectoryHandle(p, { create: true });
    const w = await (await d.getFileHandle(nombre, { create: true })).createWritable();
    await w.write(datos); await w.close();
  }
}
export async function hacerZip(archivos) {
  const JSZip = (await import('jszip')).default; const z = new JSZip();
  for (const [p, d] of Object.entries(archivos)) z.file(p, d);
  return z.generateAsync({ type: 'blob', compression: 'DEFLATE' });
}
