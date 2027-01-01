// Contador de uso, sin nombres ni datos de las personas: solo suma 1.
// El número vive en Abacus (servicio gratuito). El pedido sale de este servidor, no del aparato de quien usa el taller.
import { json } from './_comun.js';
const ESPACIO = 'taller-editorial-df-8q3v', CUALES = ['personas', 'word', 'pdf', 'guardados'];
const API = 'https://abacus.jasoncameron.dev';

export async function POST(request) {
  const que = new URL(request.url).searchParams.get('que');
  if (!CUALES.includes(que)) return json({ error: 'No existe ese contador.' }, 400);
  try { await fetch(`${API}/hit/${ESPACIO}/${que}`, { signal: AbortSignal.timeout(4000) }); } catch {}
  return json({ ok: true });
}
export async function GET() {
  const pares = await Promise.all(CUALES.map(async (k) => {
    try {
      const r = await fetch(`${API}/get/${ESPACIO}/${k}`, { signal: AbortSignal.timeout(5000), cache: 'no-store' });
      return [k, r.status === 404 ? 0 : r.ok ? (await r.json()).value : null];
    } catch { return [k, null]; }
  }));
  return json(Object.fromEntries(pares));
}
