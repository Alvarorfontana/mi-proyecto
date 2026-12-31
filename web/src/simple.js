// Modo simple: escribir o subir un texto, elegir estilo y tamaño, y bajar el libro.
// Todo pasa en el navegador: el texto no se manda a ningún lado. El borrador queda en este dispositivo.
import './estilo.css';
import './simple.css';
import { parse as tomlParse } from 'smol-toml';
import { convertir, marcarFaltantes } from './md2typ.js';
import { principal, nombreTyp, lomoMm, contarPaginasPdf } from './armado.js';
import { importarTexto, tipoSugerido } from './importar.js';
import { leerManuscrito, TIPOS_MANUSCRITO } from './leerarchivo.js';
import { iniciarMotor, cargarTextos, cargarBinarios, yaCargado, compilar } from './motor.js';
import { abrirPdf, dibujarPagina } from './compaginar.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const ESTILOS = [
  { id: 'clasico', nombre: 'Clásico', fuente: 'EB Garamond', titulos: 'EB Garamond', cuerpo: 12, inter: 16.5, apertura: 'clasica', color: '#000000' },
  { id: 'periodistico', nombre: 'Periodístico', fuente: 'Merriweather', titulos: 'Fraunces', cuerpo: 10, inter: 15, apertura: 'numero', color: '#B3261E' },
  { id: 'academico', nombre: 'Académico', fuente: 'Libertinus Serif', titulos: 'Libertinus Serif', cuerpo: 11, inter: 14.5, apertura: 'clasica', color: '#000000' },
  { id: 'novela', nombre: 'Novela', fuente: 'EB Garamond', titulos: 'EB Garamond', cuerpo: 12, inter: 16.5, apertura: 'novela', color: '#000000' },
];
const TAMANOS = [['13x20', 'Chico', '13 × 20 cm'], ['15x23', 'Mediano', '15 × 23 cm'], ['17x24', 'Grande', '17 × 24 cm']];
const FAMILIAS = ['EB Garamond', 'Merriweather', 'Fraunces', 'Libertinus Serif', 'Inter'];
const SOLAPA = 80, SANGRADO = 5; // mm
const BASE = '/libros/simple/';
const CAMPOS = ['titulo', 'autor', 'texto', 'sub', 'contra', 'solapa1', 'solapa2'];

const E = { estilo: 'clasico', tamano: '15x23', parte: 'texto', doc: null, bytes: null, tapa: null, paginas: 0, hoja: 1, demora: 500, nFoto: 0, imgTapa: null };
let presets = null;

/* ── borrador en este dispositivo ── */
try {
  const b = JSON.parse(localStorage.getItem('imprenta.borrador') || '{}');
  CAMPOS.forEach((c) => { if (b[c]) $('#' + c).value = b[c]; });
  if (ESTILOS.some((x) => x.id === b.estilo)) E.estilo = b.estilo;
  if (TAMANOS.some((x) => x[0] === b.tamano)) E.tamano = b.tamano;
} catch {}
function guardar() {
  try { localStorage.setItem('imprenta.borrador', JSON.stringify({ ...Object.fromEntries(CAMPOS.map((c) => [c, $('#' + c).value])), estilo: E.estilo, tamano: E.tamano })); } catch {}
}
const avisar = (t) => { $('#aviso').textContent = t || ''; };

/* ── controles ── */
function marcarOpciones() {
  $$('#estilos button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === E.estilo)));
  $$('#tamanos button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === E.tamano)));
}
for (const x of ESTILOS) {
  const b = document.createElement('button'); b.dataset.id = x.id;
  b.innerHTML = `<b style="font-family:'${x.titulos}',serif">Aa</b>${x.nombre}`;
  b.onclick = () => { E.estilo = x.id; marcarOpciones(); cambio(); };
  $('#estilos').append(b);
}
for (const [id, n, m] of TAMANOS) {
  const b = document.createElement('button'); b.dataset.id = id; b.innerHTML = `${n}<small>${m}</small>`;
  b.onclick = () => { E.tamano = id; marcarOpciones(); cambio(); };
  $('#tamanos').append(b);
}
marcarOpciones();
$('#archivo').accept = TIPOS_MANUSCRITO;
$$('.s-cambio button').forEach((b) => (b.onclick = () => {
  $('.s-main').dataset.panel = b.dataset.panel;
  $$('.s-cambio button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  if (b.dataset.panel === 'ver') pintar();
}));
$$('.s-solapas button').forEach((b) => (b.onclick = () => {
  E.parte = b.dataset.parte;
  $$('.s-solapas button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  $('#p-texto').hidden = E.parte !== 'texto'; $('#p-tapa').hidden = E.parte !== 'tapa';
  $('#bajar').textContent = E.parte === 'tapa' ? 'Bajar la tapa (PDF)' : 'Bajar el libro (PDF)';
  E.parte === 'tapa' && !E.tapa ? cambio(0) : pintar();
}));
CAMPOS.forEach((c) => ($('#' + c).oninput = () => cambio()));

/* ── insertar ── */
const ta = $('#texto');
function reemplazar(desde, hasta, nuevo, cursor) {
  ta.focus(); ta.setRangeText(nuevo, desde, hasta, 'end');
  if (cursor) ta.setSelectionRange(cursor[0], cursor[1]);
  cambio();
}
const aire = (pos) => { const a = ta.value.slice(0, pos); return !a ? '' : a.endsWith('\n\n') ? '' : a.endsWith('\n') ? '\n' : '\n\n'; };
function bloque(marca, ejemplo) {
  const { selectionStart: d, selectionEnd: h } = ta;
  const t = ta.value.slice(d, h).trim() || ejemplo, a = aire(d);
  const ini = d + a.length + marca.length;
  reemplazar(d, h, a + marca + t + '\n\n', [ini, ini + t.length]);
}
$$('[data-ins]').forEach((b) => (b.onclick = () => {
  const q = b.dataset.ins;
  if (q === 'titulo') bloque('# ', 'Título del capítulo');
  if (q === 'subtitulo') bloque('## ', 'Subtítulo');
  if (q === 'cita') bloque('> ', 'Texto de la cita');
  if (q === 'foto') $('#foto').click();
  if (q === 'nota') {
    const n = Math.max(0, ...[...ta.value.matchAll(/\[\^(\d+)\]/g)].map((m) => +m[1])) + 1;
    const p = ta.selectionEnd, resto = ta.value.slice(p);
    const corte = resto.search(/\n\s*\n/), fin = corte < 0 ? ta.value.length : p + corte;
    const def = `\n\n[^${n}]: `, ej = 'Texto de la nota';
    ta.setRangeText(def + ej, fin, fin, 'end');
    ta.setRangeText(`[^${n}]`, p, p, 'end');
    const i = fin + `[^${n}]`.length + def.length;
    ta.focus(); ta.setSelectionRange(i, i + ej.length); cambio();
  }
}));
$('#foto').onchange = async (e) => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  const ruta = `foto-${Date.now()}-${++E.nFoto}.${f.type === 'image/png' ? 'png' : 'jpg'}`;
  await cargarBinarios({ [BASE + ruta]: new Uint8Array(await f.arrayBuffer()) });
  const p = ta.selectionEnd, a = aire(p), pie = 'Pie de foto';
  reemplazar(p, p, `${a}![${pie}](${ruta})\n\n`, [p + a.length + 2, p + a.length + 2 + pie.length]);
};
$('#archivo').onchange = async (e) => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  if (ta.value.trim() && !confirm('Esto reemplaza el texto que ya tenés escrito. ¿Seguimos?')) return;
  $('#subir-txt').textContent = 'Leyendo el archivo…'; avisar('');
  try {
    const { texto, tipo, imagenes } = await leerManuscrito(f);
    ta.value = texto; E.hoja = 1; ta.setSelectionRange(0, 0);
    if (imagenes) avisar(`El Word tiene ${imagenes} ${imagenes === 1 ? 'foto, que no pasa sola. Agregala' : 'fotos, que no pasan solas. Agregalas'} con el botón Foto.`);
    else if (tipo === 'PDF') avisar('El PDF no guarda los títulos ni las notas. Revisalos, o subí el Word si lo tenés.');
    cambio(0);
  } catch (err) { avisar(err.message); }
  $('#subir-txt').textContent = 'Subir Word o PDF';
};

/* ── tapa ── */
const mm = (x) => +x.toFixed(1);
function medidas() {
  const f = presets.formatos[E.tamano], W = parseFloat(f.ancho), A = parseFloat(f.alto);
  const L = lomoMm({ tapa: { papel: 'obra-80' } }, presets, E.paginas || 200);
  return { W, A, L, total: 2 * W + 2 * SOLAPA + L };
}
$('#pedido').onclick = async () => {
  if (!presets) await motor;
  const { W, A, L, total } = medidas();
  const px = (x) => Math.round(x / 25.4 * 300);
  const an = total + 2 * SANGRADO, al = A + 2 * SANGRADO;
  const conLetras = !$('#con-textos').checked;
  const partes = [['solapa izquierda', SANGRADO + SOLAPA], ['contratapa', W], ['lomo', L], ['tapa', W], ['solapa derecha', SOLAPA + SANGRADO]].map(([n, x]) => `${n} ${(x / an * 100).toFixed(1)} %`).join(', ');
  const t = `Diseñá la tapa completa y desplegada de un libro, en una sola imagen plana y horizontal.
Título: «${$('#titulo').value || 'Sin título'}». Autor: ${$('#autor').value || '(sin autor)'}.
Medida: ${px(an)} × ${px(al)} píxeles (${mm(an)} × ${mm(al)} mm, con ${SANGRADO} mm de sangrado incluidos). Proporción ${(an / al).toFixed(2)} a 1.
De izquierda a derecha, en porcentaje del ancho: ${partes}.
La imagen principal va en la tapa. Contratapa, lomo y solapas, en fondos lisos o suaves que combinen.
Tiene que ser el diseño plano, no una foto de un libro: sin perspectiva, sombras, pliegues, bordes ni líneas de corte.
${conLetras ? 'Poné el título y el autor en la tapa y en el lomo. No inventes citas de prensa, código de barras, precio ni editorial.' : 'Sin ninguna letra, número, logo ni código de barras: los textos se agregan después. Dejá calmo el tercio superior de la tapa, donde va el título.'}
Tema del libro: (contá acá de qué trata y qué clima querés).`;
  try { await navigator.clipboard.writeText(t); $('#pedido').textContent = 'Copiado. Pegalo en la otra IA'; } catch { prompt('Copiá este pedido:', t); }
  setTimeout(() => ($('#pedido').textContent = 'Copiar el pedido para otra IA'), 3500);
};
$('#con-textos').onchange = () => { $('#tapa-textos').hidden = !$('#con-textos').checked; cambio(0); };
$('#tapa-img').onchange = async (e) => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  const bmp = await createImageBitmap(f);
  // color de fondo para lomo, contratapa y solapas: el promedio de la imagen, oscurecido
  const c = document.createElement('canvas'); c.width = c.height = 1;
  const x = c.getContext('2d'); x.drawImage(bmp, 0, 0, 1, 1);
  const p = [...x.getImageData(0, 0, 1, 1).data].slice(0, 3), k = Math.min(1, 52 / (Math.max(...p) || 1));
  const ruta = `tapa-${Date.now()}.${f.type === 'image/png' ? 'png' : 'jpg'}`;
  await cargarBinarios({ [BASE + ruta]: new Uint8Array(await f.arrayBuffer()) });
  E.imgTapa = { ruta, ancha: bmp.width > bmp.height * 1.2, alto: bmp.height, fondo: '#' + p.map((v) => Math.round(v * k).toString(16).padStart(2, '0')).join('') };
  $('#tapa-txt').textContent = 'Cambiar la imagen de tapa'; $('#tapa-quitar').hidden = false;
  cambio(0);
};
$('#tapa-quitar').onclick = () => { E.imgTapa = null; $('#tapa-quitar').hidden = true; $('#tapa-txt').textContent = 'Subir la imagen de tapa'; cambio(0); };

const q = (s) => '"' + String(s ?? '').replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\s*\n\s*/g, ' ') + '"';
const parrafos = (t) => '(' + t.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean).map((x) => q(x) + ',').join(' ') + ')';
function tapaTyp(guias) {
  const { W, A, L } = medidas(), st = ESTILOS.find((x) => x.id === E.estilo), im = E.imgTapa, B = SANGRADO;
  const an = 2 * W + 2 * SOLAPA + L + 2 * B, al = A + 2 * B, xL = B + SOLAPA + W, xT = xL + L, fondo = im?.fondo || '#1b2a38';
  const o = [`#set page(width: ${an}mm, height: ${al}mm, margin: 0mm, fill: rgb("${fondo}"))`,
    `#set text(font: ${q(st.titulos)}, fill: rgb("#f5eddd"), lang: "es", region: "AR", hyphenate: false)`, '#set par(justify: false, leading: 0.62em, spacing: 1.2em)',
    '#let en(x, y, w, b) = place(top + left, dx: x, dy: y, block(width: w, b))',
    // achica el texto hasta que entra en su caja
    '#let entra(alto, tope, piso, f) = layout(t => { let s = tope; while s > piso and measure(block(width: t.width, f(s * 1pt))).height > alto { s -= 0.5 }; f(s * 1pt) })'];
  if (im) o.push(im.ancha
    ? `#place(top + left, image(${q(BASE + im.ruta)}, width: ${an}mm, height: ${al}mm, fit: "cover"))`
    : `#place(top + left, dx: ${xT}mm, image(${q(BASE + im.ruta)}, width: ${W}mm, height: ${al}mm, fit: "cover"))`);
  if ($('#con-textos').checked) {
    const ti = $('#titulo').value.trim() || 'Título', au = $('#autor').value.trim(), m = 16;
    const larga = Math.max(...ti.split(/\s+/).map((w) => w.length));
    const tam = Math.min(ti.length < 12 ? 90 : 54, (W - 2 * m) / larga / 0.3528 / 0.66);
    if (im) o.push(`#place(top + left, dx: ${xT}mm, rect(width: ${W}mm, height: ${al * 0.5}mm, stroke: none, fill: gradient.linear(rgb("#00000099"), rgb("#00000000"), angle: 90deg)))`);
    o.push(`#en(${xT + m}mm, ${B + 20}mm, ${W - 2 * m}mm, align(center)[#text(size: 15pt, tracking: 0.08em, ${q(au)})\n#v(5mm)\n#entra(${A * 0.42}mm, ${tam.toFixed(1)}, 20, s => text(size: s, weight: 700, ${q(ti)}))\n#v(3mm)\n#text(size: 16pt, style: "italic", ${q($('#sub').value.trim())})])`);
    if (L >= 6) o.push(`#place(top + left, dx: ${xL}mm, dy: ${B}mm, box(width: ${L}mm, height: ${A}mm, align(center + horizon, rotate(90deg, reflow: true, box(width: ${A - 30}mm, grid(columns: (1fr, auto), align: left + horizon, text(size: ${Math.min(26, L * 1.45).toFixed(1)}pt, weight: 700, ${q(ti)}), text(size: ${Math.min(12, L * 0.95).toFixed(1)}pt, ${q(au)})))))))`);
    const caja = (x, y, w, alto, t, tope) => t.trim() && o.push(`#en(${x}mm, ${y}mm, ${w}mm, entra(${alto}mm, ${tope}, 7, s => { set text(size: s, font: ${q(st.fuente)}); for p in ${parrafos(t)} { par(p) } }))`);
    caja(B + SOLAPA + 20, B + 28, W - 40, A - 85, $('#contra').value, 13);
    caja(xT + W + 11, B + 28, SOLAPA - 22, A - 50, $('#solapa1').value, 11);
    caja(B + 11, B + 28, SOLAPA - 22, A - 50, $('#solapa2').value, 11);
    o.push(`#en(${B + SOLAPA + 20}mm, ${B + A - 42}mm, 40mm, rect(width: 40mm, height: 25mm, stroke: none, fill: white, align(center + horizon, text(font: "Inter", size: 7pt, fill: black)[Lugar para el código \\ de barras (ISBN)])))`);
  }
  if (guias) for (const x of [B + SOLAPA, xL, xT, xT + W]) o.push(`#place(top + left, dx: ${x}mm, line(angle: 90deg, length: ${al}mm, stroke: (paint: rgb("#ffffffaa"), thickness: 0.6pt, dash: "dashed")))`);
  return o.join('\n');
}

/* ── armar ── */
function armarArchivos() {
  const st = ESTILOS.find((x) => x.id === E.estilo);
  let items = importarTexto(ta.value, {});
  let titulo = $('#titulo').value.trim();
  // «Título del libro» suelto antes del primer capítulo: no es un capítulo
  const vacio = (x) => x?.tipo === 'capitulo' && !x.md.replace(/^# .*$/m, '').trim();
  if (items.length > 1 && vacio(items[0])) { if (!titulo) titulo = items[0].titulo; items = items.slice(1); }
  const contenido = [], arch = {};
  items.forEach((x, i) => {
    if (x.tipo === 'parte') { contenido.push({ tipo: 'parte', titulo: x.titulo }); return; }
    contenido.push({ tipo: tipoSugerido(x.titulo, contenido.some((c) => c.tipo === 'capitulo')), archivo: `c${i}.md`, md: x.md });
  });
  const md = contenido.map((c) => c.md || '').join('\n');
  const cfg = { estilo: { capitulo_en_impar: true, indice_analitico: false, colofon: false }, preliminares: { portadilla: false, indice: contenido.length > 1 ? 'inicio' : 'no' }, contenido };
  contenido.forEach((c, i) => { if (c.md) arch[BASE + '_build/' + nombreTyp(i, c.archivo)] = marcarFaltantes(convertir(c.md, { sinNumero: c.tipo !== 'capitulo', base: BASE }), yaCargado); });
  arch[BASE + '_build/libro.typ'] = principal(cfg);
  arch[BASE + 'indice.toml'] = '# sin términos\n';
  arch[BASE + 'libro.toml'] = `[libro]
titulo = ${q(titulo || 'Sin título')}
subtitulo = ${q($('#sub').value.trim())}
autor = ${q($('#autor').value.trim())}
editorial = ""
ciudad = ""
anio = ${new Date().getFullYear()}
isbn = ""
[creditos]
ficha = false
[formato]
preset = "${E.tamano}"
[tipografia]
fuente = "${st.fuente}"
fuente_titulos = "${st.titulos}"
fuente_apoyo = "Inter"
cuerpo = "${st.cuerpo}pt"
interlineado = "${st.inter}pt"
notas = "9pt"
sangria = "1.2em"
justificado = true
guiones = true
idioma = "es"
[estilo]
columnas = 1
capitulo_en_impar = true
cornisa_par = "autor"
cornisa_impar = "capitulo"
folio = "abajo-afuera"
apertura = "${st.apertura}"
color_acento = "${st.color}"
secciones_color = false
numerar_secciones = ${E.estilo === 'academico'}
capitular = true
capitular_lineas = 3
indice_analitico = false
colofon = false
`;
  const n = (r) => (md.match(r) || []).length, p = ta.value.split(/\s+/).filter(Boolean).length;
  const dice = (x, u, v) => `${x.toLocaleString('es-AR')} ${x === 1 ? u : v}`;
  $('#cuenta').textContent = [dice(p, 'palabra', 'palabras'), dice(contenido.filter((c) => c.archivo).length, 'capítulo', 'capítulos'), dice(n(/^#{2,3} /gm), 'subtítulo', 'subtítulos'), dice(n(/^\[\^[^\]]+\]:/gm), 'nota al pie', 'notas al pie')].join(' · ');
  return arch;
}

const motor = (async () => {
  presets = tomlParse(await (await fetch('/plantilla/presets.toml')).text());
  const lista = (await (await fetch('/plantilla/lista.json')).json()).filter((r) => /\.(typ|toml)$/.test(r));
  const cat = await iniciarMotor(FAMILIAS);
  const css = document.createElement('style');
  css.textContent = cat.filter((c) => FAMILIAS.includes(c.familia) && !/it(alic)?\./i.test(c.archivo)).map((c) => `@font-face{font-family:"${c.familia}";src:url("/fuentes/${c.archivo}");font-weight:${c.peso};font-display:swap}`).join('');
  document.head.append(css);
  await cargarTextos(Object.fromEntries(await Promise.all(lista.map(async (r) => ['/' + r, await (await fetch('/' + r)).text()]))));
})();

let reloj = null, ocupado = false, otra = false;
function cambio(ms = E.demora) { guardar(); clearTimeout(reloj); reloj = setTimeout(armar, ms); $('#bajar').disabled = true; }
async function armar() {
  if (ocupado) { otra = true; return; }
  if (!ta.value.trim() && E.parte === 'texto') { E.doc = null; E.bytes = null; E.paginas = 0; $('#cuenta').textContent = ''; pintar(); return; }
  ocupado = true; otra = false;
  $('#pag').textContent = presets ? 'Armando…' : 'Preparando la imprenta…';
  const t0 = performance.now();
  try {
    await motor;
    if (ta.value.trim()) {
      await cargarTextos(armarArchivos());
      const r = await compilar(BASE + '_build/libro.typ', { libro: 'simple' }, 'pdf');
      if (!r.ok) throw new Error(r.errores.join('\n'));
      E.bytes = r.bytes; E.paginas = contarPaginasPdf(r.bytes);
      const viejo = E.doc; E.doc = await abrirPdf(r.bytes); viejo?.destroy();
      if (document.activeElement === ta) await seguirCursor();
    }
    if (E.parte === 'tapa') await armarTapa(); else E.tapa = null;
    vacio.textContent = 'Acá vas a ver el libro abierto a medida que escribís.';
  } catch (e) {
    console.error(e); E.doc = E.bytes = E.tapa = null;
    vacio.textContent = 'Algo del texto no se pudo armar. Probá deshacer el último cambio. Detalle: ' + String(e.message).slice(0, 200);
  }
  // cuanto más largo el libro, más espera antes de rearmar mientras se escribe
  E.demora = Math.min(6000, Math.max(500, (performance.now() - t0) * 1.2));
  ocupado = false;
  if (otra) return armar();
  await pintar();
}
async function armarTapa() {
  await cargarTextos({ [BASE + 'tapa-v.typ']: tapaTyp(true), [BASE + 'tapa.typ']: tapaTyp(false) });
  const v = await compilar(BASE + 'tapa-v.typ', {}, 'pdf'), f = await compilar(BASE + 'tapa.typ', {}, 'pdf');
  if (!v.ok || !f.ok) throw new Error((v.errores || f.errores).join('\n'));
  E.tapa = { doc: await abrirPdf(v.bytes), bytes: f.bytes };
}

// Lleva la vista a la página donde está el cursor.
const pelar = (t) => t.replace(/\[\^\d+\]:?|[\s\u00ad\-*#>_]/g, '').toLowerCase();
async function seguirCursor() {
  const antes = ta.value.slice(0, ta.selectionEnd), doc = E.doc;
  const aguja = pelar(antes.slice(antes.lastIndexOf('\n') + 1)).slice(-24);
  if (aguja.length < 8) return;
  const orden = Array.from({ length: E.paginas }, (_, i) => i + 1).sort((a, b) => Math.abs(a - E.hoja) - Math.abs(b - E.hoja) || b - a);
  for (const n of orden) {
    const c = await (await doc.getPage(n)).getTextContent();
    if (pelar(c.items.map((x) => x.str).join('')).includes(aguja)) { E.hoja = n; return; }
  }
}

/* ── vista: páginas enfrentadas; la tapa, en una sola lámina ── */
let turno = 0;
const celular = () => matchMedia('(max-width: 820px)').matches;
async function pintar() {
  const yo = ++turno, mesa = $('#mesa'), esTapa = E.parte === 'tapa', doc = esTapa ? E.tapa?.doc : E.doc;
  $('#bajar').disabled = !(esTapa ? E.tapa : E.bytes) || ocupado;
  $('.s-pasar').classList.toggle('tapa', esTapa); $('#ant').hidden = $('#sig').hidden = esTapa;
  if (!mesa.offsetParent) return;
  if (!doc) { mesa.replaceChildren(vacio); $('#pag').textContent = ocupado ? 'Armando…' : 'Sin páginas'; return; }
  const lupa = E.lupa ? 2.2 : 1; // tocar una página la agranda
  const ancho = (mesa.clientWidth - (celular() ? 20 : 40)) * lupa, alto = (mesa.clientHeight - 40) * lupa;
  mesa.classList.toggle('lupa', !!E.lupa);
  const v = (await doc.getPage(1)).getViewport({ scale: 1 }), prop = v.width / v.height;
  const lienzos = [];
  if (esTapa) {
    const c = document.createElement('canvas'); await dibujarPagina(doc, 1, c, Math.min(ancho, alto * prop)); lienzos.push(c);
    const { L } = medidas(); $('#pag').textContent = `Solapa, contratapa, lomo (${L.toFixed(1).replace('.', ',')} mm), tapa y solapa`;
  } else {
    E.hoja = Math.max(1, Math.min(E.paginas, E.hoja));
    const izq = E.hoja - (E.hoja % 2); // par a la izquierda, impar a la derecha
    const w = Math.min(ancho / 2, alto * prop);
    for (const n of [izq, izq + 1]) {
      if (n < 1 || n > E.paginas) { const d = document.createElement('div'); d.className = 'hueco'; d.style.width = w + 'px'; lienzos.push(d); continue; }
      const c = document.createElement('canvas'); await dibujarPagina(doc, n, c, w); lienzos.push(c);
    }
    const der = Math.min(E.paginas, izq + 1);
    $('#pag').textContent = izq < 1 ? `Página 1 de ${E.paginas}` : izq === der ? `Página ${izq} de ${E.paginas}` : `Páginas ${izq} y ${der} de ${E.paginas}`;
    $('#ant').disabled = izq < 1; $('#sig').disabled = der >= E.paginas;
  }
  if (yo === turno) mesa.replaceChildren(...lienzos);
  mesa.title = E.lupa ? 'Tocá para achicar' : 'Tocá para agrandar';
}
const vacio = $('#vacio');
$('#mesa').onclick = async (e) => {
  if (e.target.tagName !== 'CANVAS') return;
  const m = $('#mesa'), r = m.getBoundingClientRect(), fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height;
  E.lupa = !E.lupa; await pintar();
  if (E.lupa) m.scrollTo(m.scrollWidth * fx - r.width / 2, m.scrollHeight * fy - r.height / 2);
};
$('#ant').onclick = () => { E.hoja -= 2; pintar(); };
$('#sig').onclick = () => { E.hoja += E.hoja === 1 ? 1 : 2; pintar(); };
let tRed; addEventListener('resize', () => { clearTimeout(tRed); tRed = setTimeout(pintar, 150); });

$('#bajar').onclick = () => {
  const esTapa = E.parte === 'tapa', bytes = esTapa ? E.tapa.bytes : E.bytes;
  const nombre = ($('#titulo').value.trim() || 'Libro').replace(/[^\p{L}\p{N} ._-]/gu, '');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
  a.download = `${nombre} - ${esTapa ? 'tapa' : 'interior'}.pdf`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
};
$('#tapa-textos').hidden = !$('#con-textos').checked;
if (ta.value.trim()) cambio(0);
