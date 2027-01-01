// Tapa ya diseñada afuera (Gemini, ChatGPT, un diseñador): medidas, pedido para pegar y encaje exacto.
const PROPORCIONES = [['9:16', 9 / 16], ['2:3', 2 / 3], ['3:4', 3 / 4], ['4:5', 4 / 5], ['1:1', 1], ['5:4', 5 / 4], ['4:3', 4 / 3], ['3:2', 3 / 2], ['16:9', 16 / 9], ['21:9', 21 / 9]];
export const proporcion = (ancho, alto) => PROPORCIONES.reduce((a, b) => (Math.abs(Math.log(b[1] / (ancho / alto))) < Math.abs(Math.log(a[1] / (ancho / alto))) ? b : a));
export const pixeles = (mm, ppp = 300) => Math.round(mm / 25.4 * ppp);

// Cuánto hay que alejar los textos del borde: lo que se recorta al encajar + sangrado + zona segura.
function margenes(m) {
  const r = proporcion(m.ancho, m.alto)[1], real = m.ancho / m.alto;
  const sobraX = r > real ? (1 - real / r) / 2 : 0, sobraY = r < real ? (1 - r / real) / 2 : 0;
  const pct = (sobra, mm, total) => Math.ceil((sobra + (m.sangre + 8) / total * (1 - 2 * sobra)) * 100);
  return Math.max(pct(sobraX, 8, m.ancho), pct(sobraY, 8, m.alto), 8);
}
export function pedidoTapa(m, { titulo, subtitulo, autor, editorial, tema, estilo }) {
  const [nombre] = proporcion(m.ancho, m.alto), borde = margenes(m);
  const textos = [`Título (lo más grande): «${titulo}»`, subtitulo && `Subtítulo: «${subtitulo}»`, autor && `Autor: «${autor}»`, editorial && `Editorial (chico, abajo): «${editorial}»`].filter(Boolean).join('\n');
  const comun = `MEDIDA\nImagen ${m.ancho > m.alto ? 'horizontal' : 'vertical'}, proporción ${nombre}, en la mayor resolución posible (ideal ${pixeles(m.ancho)} × ${pixeles(m.alto)} píxeles).`;
  const textosRegla = `TEXTOS (en castellano, con estos acentos y sin agregar ninguna otra palabra)\n${textos}`;
  const reglas = `CUIDADOS\n- El fondo llega hasta los cuatro bordes: sin marco, sin margen blanco.\n- Ningún texto ni nada importante a menos del ${borde} % del borde, porque ahí corta la imprenta.\n- Entregá la imagen plana de la tapa, de frente: no un libro en 3D, ni sobre una mesa, ni con sombra.\n- Letras nítidas, bien legibles y con buen contraste.\n- Sin código de barras, precio ni logos inventados.`;
  const pieza = m.entera
    ? `Diseñá la cubierta completa y abierta de un libro, en una sola imagen horizontal, con calidad de editorial profesional. De izquierda a derecha: contratapa (${m.partes[0]} % del ancho), lomo (${m.partes[1]} %) y tapa (${m.partes[2]} %). La contratapa y el lomo llevan solo el fondo, tranquilo y sin ningún texto: esos textos los pongo yo después. El título y los demás textos van únicamente en la tapa, a la derecha.`
    : 'Diseñá el frente de la tapa de un libro, con calidad de editorial profesional.';
  return [pieza, `TEMA DEL LIBRO\n${tema}`, estilo && `ESTILO\n${estilo}`, textosRegla, comun, reglas].filter(Boolean).join('\n\n');
}

// Encaja la imagen en la medida exacta. modo: recortar | completar. pos: 0 a 1 (qué parte se conserva al recortar).
export function encajar(bmp, m, { modo, pos = 0.5, ppp = 300 }) {
  const real = m.ancho / m.alto, r = bmp.width / bmp.height;
  const c = document.createElement('canvas');
  const lleno = modo === 'recortar' ? Math.min(bmp.width, bmp.height * real) : Math.max(bmp.width, bmp.height * real);
  c.width = Math.round(Math.min(lleno, pixeles(m.ancho, ppp))); c.height = Math.round(c.width / real);
  const x = c.getContext('2d'); x.imageSmoothingQuality = 'high';
  const pintar = (k, px, py) => x.drawImage(bmp, (c.width - bmp.width * k) * px, (c.height - bmp.height * k) * py, bmp.width * k, bmp.height * k);
  const cubrir = Math.max(c.width / bmp.width, c.height / bmp.height), caber = Math.min(c.width / bmp.width, c.height / bmp.height);
  if (modo === 'recortar') { pintar(cubrir, pos, pos); return c; }
  // completar: se estiran los renglones del borde hasta llenar lo que falta, sin tocar el diseño
  const w = Math.round(bmp.width * caber), a = Math.round(bmp.height * caber), dx = Math.round((c.width - w) / 2), dy = Math.round((c.height - a) / 2);
  if (r > real) { x.drawImage(bmp, 0, 0, bmp.width, 2, 0, 0, c.width, dy + 1); x.drawImage(bmp, 0, bmp.height - 2, bmp.width, 2, 0, dy + a - 1, c.width, c.height - dy - a + 1); }
  else { x.drawImage(bmp, 0, 0, 2, bmp.height, 0, 0, dx + 1, c.height); x.drawImage(bmp, bmp.width - 2, 0, 2, bmp.height, dx + w - 1, 0, c.width - dx - w + 1, c.height); }
  x.drawImage(bmp, dx, dy, w, a);
  return c;
}
// Parte de la imagen que se pierde al recortar (0 a 1).
export const perdida = (bmp, m) => { const r = bmp.width / bmp.height, real = m.ancho / m.alto; return 1 - Math.min(r / real, real / r); };

// Color del borde izquierdo (el que toca el lomo), para pintar lomo, contratapa y solapas a tono.
export function coloresBorde(c) {
  const chico = document.createElement('canvas'); chico.width = 1; chico.height = 24;
  chico.getContext('2d').drawImage(c, 0, 0, Math.max(1, c.width * 0.04), c.height, 0, 0, 1, 24);
  const d = chico.getContext('2d').getImageData(0, 0, 1, 24).data; const s = [0, 0, 0];
  for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) s[k] += d[i + k] / 24;
  const fondo = '#' + s.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
  const lin = s.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  const luz = 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
  return { fondo, color_texto: luz > 0.18 ? '#1b1b1b' : '#f7f4ee' };
}
