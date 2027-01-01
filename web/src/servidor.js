// Entrada con contraseña: el navegador no guarda ninguna clave de GitHub ni de IA.
// Todas las llamadas a GitHub, Gemini y Groq pasan por el servidor del taller (carpeta /api),
// que agrega las claves guardadas en Vercel.
const BINARIO = /\.(png|jpe?g|webp|gif|tiff?|otf|ttf|woff2?|pdf|zip)$/i;

// cabeceras: función que devuelve la credencial ({ 'X-Taller-Clave': … } o { 'X-Supabase-Token': … })
// soloIA: con base propia, GitHub no se usa; solo pasa la IA por el servidor.
export function instalarPasamanos(cabeceras, { soloIA = false } = {}) {
  if (window.__pasamanos) return;
  window.__pasamanos = true;
  const original = window.fetch.bind(window);
  window.fetch = (entrada, init = {}) => {
    const url = typeof entrada === 'string' ? entrada : entrada instanceof URL ? entrada.href : entrada.url;
    let nuevo = null;
    if (url.startsWith('https://api.github.com/') && !soloIA) {
      // imágenes y fuentes del repo
      const m = url.match(/^https:\/\/api\.github\.com\/repos\/([^/]+)\/([^/]+)\/contents\/([^?]+)\?ref=([^&]+)/);
      if (m && (!init.method || init.method === 'GET') && BINARIO.test(decodeURIComponent(m[3]))) {
// en dos pasos, porque el código es privado: el servidor da un enlace firmado y el archivo baja directo de GitHub
        const ficha = '/api/gh/' + url.slice('https://api.github.com/'.length);
        return original(ficha, { headers: { ...cabeceras(), Accept: 'application/vnd.github.object+json' }, cache: 'no-store' })
          .then(async (r) => { if (!r.ok) return r; const { download_url: enlace } = await r.json(); return enlace ? original(enlace, { cache: 'no-store' }) : new Response('{}', { status: 404 }); });
      }
      nuevo = '/api/gh/' + url.slice('https://api.github.com/'.length);
    } else if (url.startsWith('https://api.groq.com/openai/v1/')) nuevo = '/api/ia/groq/' + url.slice('https://api.groq.com/openai/v1/'.length);
    else if (url.startsWith('https://generativelanguage.googleapis.com/')) nuevo = '/api/ia/gemini/' + url.slice('https://generativelanguage.googleapis.com/'.length).replace(/([?&])key=[^&]*&?/, '$1').replace(/[?&]$/, '');
    if (!nuevo) return original(entrada, init);
    const headers = new Headers(init.headers || (typeof entrada === 'object' && 'headers' in entrada ? entrada.headers : undefined));
    headers.delete('Authorization');
    headers.delete('x-goog-api-key');
    for (const [k, v] of Object.entries(cabeceras())) headers.set(k, v);
    return original(nuevo, { ...init, headers });
  };
}

export async function entrarConClave(clave) {
  const r = await fetch('/api/entrar', { method: 'POST', headers: { 'X-Taller-Clave': clave } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'No se pudo entrar.');
  return j; // { nombre, owner, repo, ia: { gemini, groq } }
}

// ¿La publicación tiene claves de IA en el servidor para este usuario?
export async function iaDelServidor(cabeceras) {
  try {
    const r = await fetch('/api/ia?prov=estado', { headers: cabeceras });
    if (!r.ok) return {};
    return await r.json();
  } catch { return {}; }
}
