// Plantilla técnica de la tapa (solo guías y medidas) para trabajarla en un programa de diseño.
// g es la geometría de la tapa en milímetros (ver geometriaTapa en main.js).
export function plantillaTypst(g, titulo) {
  const n = (v) => +v.toFixed(2) + 'mm';
  const rect = (x, y, w, h, trazo) => `#place(top + left, dx: ${n(x)}, dy: ${n(y)}, rect(width: ${n(w)}, height: ${n(h)}, fill: none, stroke: ${trazo}))`;
  const texto = (x, y, w, t) => `#place(top + left, dx: ${n(x)}, dy: ${n(y)}, box(width: ${n(w)}, align(center, text(size: 6pt, ${JSON.stringify(t)}))))`;
  const rojo = '0.5pt + rgb("#e0245e")', azul = '(paint: rgb("#0a7ea4"), thickness: 0.5pt, dash: "dashed")', verde = '(paint: rgb("#1a7f37"), thickness: 0.4pt, dash: "dotted")';
  const nombres = { 'solapa-tras': 'Solapa trasera', contratapa: 'Contratapa', lomo: 'Lomo', tapa: 'Tapa', 'solapa-del': 'Solapa delantera' };
  const out = [`#set page(width: ${n(g.total)}, height: ${n(g.alto)}, margin: 0pt)`, rect(g.sg, g.sg, g.total - 2 * g.sg, g.H, rojo)];
  for (const [k, [x, w]] of Object.entries(g.caras)) {
    if (!(w > 0)) continue;
    out.push(rect(x, g.sg, w, g.H, azul));
    if (w > 14) out.push(rect(x + 6, g.sg + 6, w - 12, g.H - 12, verde));
    if (w > 14) out.push(texto(x, g.sg + g.H / 2, w, `${nombres[k]} ${n(w)} × ${n(g.H)}`));
    else out.push(`#place(top + left, dx: ${n(x)}, dy: ${n(g.sg + g.H / 2)}, rotate(90deg, text(size: 5pt, ${JSON.stringify(`Lomo ${n(w)}`)})))`);
  }
  out.push(texto(0, g.sg + 9, g.total, `${titulo} · hoja ${n(g.total)} × ${n(g.alto)} · sangrado ${n(g.sg)} · rojo: corte · azul: pliegues · verde: zona segura`));
  return out.join('\n') + '\n';
}
