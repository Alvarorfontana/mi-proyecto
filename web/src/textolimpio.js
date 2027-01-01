// Vista simple: el texto se ve como en Word. Las marcas de Markdown (#, *, :::, \) se ocultan
// salvo en el renglón donde está el cursor, para poder corregirlas si hace falta.
import { ViewPlugin, Decoration, WidgetType } from '@codemirror/view';
import { syntaxTree } from '@codemirror/language';
import { StateEffect } from '@codemirror/state';

export const refrescarTexto = StateEffect.define();

const NOMBRES = { epigrafe: 'Epígrafe', recuadro: 'Recuadro', cita: 'Cita', leyenda: 'Leyenda', centrado: 'Centrado', bibliografia: 'Bibliografía', tabla: 'Tabla', glosario: 'Glosario' };
class Etiqueta extends WidgetType {
  constructor(t, clase) { super(); this.t = t; this.clase = clase; }
  eq(o) { return o.t === this.t && o.clase === this.clase; }
  toDOM() { const s = document.createElement(this.clase === 'nota-num' ? 'sup' : 'span'); s.className = this.clase; s.textContent = this.t; return s; }
  ignoreEvent() { return false; }
}
const oculto = Decoration.replace({});
const etiqueta = (t, c) => Decoration.replace({ widget: new Etiqueta(t, c) });

function calcular(view, activo) {
  if (!activo()) return Decoration.none;
  const { state } = view, marcas = [];
  const conCursor = new Set();
  if (view.hasFocus) for (const r of state.selection.ranges) for (let n = state.doc.lineAt(r.from).number; n <= state.doc.lineAt(r.to).number; n++) conCursor.add(n);
  const libre = (pos) => !conCursor.has(state.doc.lineAt(pos).number);
  for (const { from, to } of view.visibleRanges) {
    const saltar = new Set();
    for (let p = from; p <= to;) {
      const l = state.doc.lineAt(p); p = l.to + 1;
      const m = l.text.match(/^:{3,}\s*\{?\.?([\wáéíóú-]*)[^}]*\}?\s*$/);
      if (m) { saltar.add(l.number); if (libre(l.from) && l.to > l.from) marcas.push((m[1] ? etiqueta(NOMBRES[m[1]] || m[1], 'marca-bloque') : oculto).range(l.from, l.to)); continue; }
      if (!libre(l.from)) continue;
      const def = l.text.match(/^\[\^([^\]]+)\]:\s*/);
      if (def) marcas.push(etiqueta(`Nota ${def[1]}`, 'marca-bloque').range(l.from, l.from + def[0].length));
      for (const r of l.text.matchAll(/\[\^([^\]]+)\](?!:)/g)) marcas.push(etiqueta(r[1], 'nota-num').range(l.from + r.index, l.from + r.index + r[0].length));
      for (const r of l.text.matchAll(/\\(?=[[\]*_#.])/g)) marcas.push(oculto.range(l.from + r.index, l.from + r.index + 1));
      if (/[^\\]\\$/.test(l.text)) marcas.push(oculto.range(l.to - 1, l.to));
    }
    syntaxTree(state).iterate({ from, to, enter: (n) => {
      if (!['HeaderMark', 'EmphasisMark', 'QuoteMark'].includes(n.name) || n.to <= n.from) return;
      const l = state.doc.lineAt(n.from);
      if (saltar.has(l.number) || !libre(n.from) || n.to > l.to) return;
      const fin = n.name !== 'EmphasisMark' && state.sliceDoc(n.to, n.to + 1) === ' ' ? n.to + 1 : n.to;
      marcas.push(oculto.range(n.from, fin));
    } });
  }
  // sin superposiciones
  marcas.sort((a, b) => a.from - b.from || b.to - a.to);
  let hasta = -1; const limpias = marcas.filter((m) => { if (m.from < hasta) return false; hasta = m.to; return true; });
  return Decoration.set(limpias);
}
export const textoLimpio = (activo) => ViewPlugin.fromClass(class {
  constructor(v) { this.decorations = calcular(v, activo); this.arbol = syntaxTree(v.state); }
  update(u) {
    const arbol = syntaxTree(u.state);
    if (u.docChanged || u.viewportChanged || u.selectionSet || u.focusChanged || arbol !== this.arbol || u.transactions.some((t) => t.effects.some((e) => e.is(refrescarTexto)))) { this.arbol = arbol; this.decorations = calcular(u.view, activo); }
  }
}, { decorations: (p) => p.decorations });
